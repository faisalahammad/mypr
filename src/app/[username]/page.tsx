import { notFound } from 'next/navigation'
import { unstable_cache } from 'next/cache'
import {
  createSupabasePublicClient,
  createSupabaseServerClient,
  getPublicActiveRepositoriesForUsers,
  getUserProfile,
} from '@/lib/supabase'
import { ProfileHeader } from '@/components/profile/ProfileHeader'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import ScrollToTop from '@/components/ui/ScrollToTop'
import { AppShell } from '@/components/layout/AppShell'
import type { PullRequestWithProfile } from '@/types'
import { buildActiveRepoLookup, filterPRsByActiveRepos } from '@/lib/repo-visibility'
import {
  buildProfileResultsModel,
  getProfileResultsTag,
  toProfileResultsClientModel,
  PROFILE_RESULTS_REVALIDATE_SECONDS,
} from '@/lib/profile-results'
import { ProfileResults } from '@/components/profile/ProfileResults'

interface ProfilePageProps {
  params: Promise<{
    username: string
  }>
}

export const dynamic = 'force-dynamic'

async function getProfileByUsername(username: string) {
  const supabase = createSupabasePublicClient()
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, github_username, github_avatar_url, display_name, created_at')
    .eq('github_username', username)
    .single()

  if (error || !profile) {
    return null
  }

  return profile as {
    id: string
    github_username: string
    github_avatar_url: string | null
    display_name: string | null
  }
}

async function getPublicProfileResultsData(username: string) {
  const typedProfile = await getProfileByUsername(username)

  if (!typedProfile) {
    return null
  }

  const supabase = createSupabasePublicClient()
  const activeRepoList = await getPublicActiveRepositoriesForUsers(supabase, [typedProfile.id])

  const { data: prs } = await supabase
    .from('pull_requests')
    .select('*')
    .eq('user_id', typedProfile.id)
    .order('merged_at', { ascending: false })

  const repoAvatarLookup = new Map<string, string | null>(
    activeRepoList.map((repo) => [repo.repo_full_name, repo.owner_avatar_url])
  )

  const typedPRs = filterPRsByActiveRepos(
    ((prs || []) as Array<{
      id: string
      user_id: string
      repo_full_name: string
      pr_number: number
      title: string
      body_summary: string | null
      pr_url: string
      merged_at: string
      additions: number
      deletions: number
      commits_count: number
      upstream_ref?: string | null
      synced_at: string
    }>),
    buildActiveRepoLookup(activeRepoList.map(({ user_id, repo_full_name }) => ({ user_id, repo_full_name })))
  )

  const prsWithProfile: PullRequestWithProfile[] = typedPRs.map((pr) => ({
    ...pr,
    profile: {
      github_username: typedProfile.github_username,
      github_avatar_url: typedProfile.github_avatar_url,
      display_name: typedProfile.display_name,
    },
    repo_owner_avatar_url: repoAvatarLookup.get(pr.repo_full_name) ?? null,
  }))

  return {
    profile: typedProfile,
    contributedRepos: activeRepoList.length,
    model: buildProfileResultsModel({
      profile: typedProfile,
      prs: prsWithProfile,
      contributedRepos: activeRepoList.length,
    }),
  }
}

// GitHub logins: letters, digits and single hyphens, max 39 chars
const GITHUB_LOGIN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i

async function getCachedPublicProfileResultsData(username: string) {
  // Skip the DB for paths like /wp-login.php that can't be a profile
  if (!GITHUB_LOGIN.test(username)) return null

  return unstable_cache(
    async () => getPublicProfileResultsData(username),
    // Bump the version when the model shape changes: entries outlive deploys.
    ['profile-results-v2', username],
    {
      revalidate: PROFILE_RESULTS_REVALIDATE_SECONDS,
      tags: [getProfileResultsTag(username)],
    }
  )()
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { username } = await params
  const publicProfileResults = await getCachedPublicProfileResultsData(username)

  if (!publicProfileResults) {
    notFound()
  }
  const currentUserProfile = await getUserProfile() as { id: string; github_username: string; github_avatar_url: string | null } | null
  const profileId = publicProfileResults.profile.id
  const isOwner = currentUserProfile?.id === profileId
  let isFollowing = false

  if (currentUserProfile && !isOwner) {
    const supabase = await createSupabaseServerClient()
    const { data: follow } = await supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', currentUserProfile.id)
      .eq('following_id', profileId)
      .maybeSingle()
    isFollowing = Boolean(follow)
  }

  const { identity, counts } = publicProfileResults.model
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://mypr.pro.bd'
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: `${appUrl}/${identity.username}`,
    mainEntity: {
      '@type': 'Person',
      name: identity.displayName,
      alternateName: identity.username,
      image: identity.avatarUrl ?? undefined,
      sameAs: [`https://github.com/${identity.username}`],
      description: `${counts.mergedPRs} merged pull requests across ${counts.repos} repositories.`,
    },
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <script
        type="application/ld+json"
        // Escape "<" so user-controlled names cannot close the script tag
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <Header
        username={currentUserProfile?.github_username ?? null}
        avatarUrl={currentUserProfile?.github_avatar_url ?? null}
      />

      <main className="flex-1 py-10">
        <AppShell>
          <ProfileHeader
            model={publicProfileResults.model}
            profileId={profileId}
            viewer={currentUserProfile ? { id: currentUserProfile.id, isOwner, isFollowing } : null}
          />
          <ProfileResults model={toProfileResultsClientModel(publicProfileResults.model)} isOwner={isOwner} />
        </AppShell>
      </main>

      <Footer />
      <ScrollToTop />
    </div>
  )
}

export async function generateMetadata({ params }: ProfilePageProps) {
  const { username } = await params
  const profileResults = await getCachedPublicProfileResultsData(username)
  const profile = profileResults?.profile

  if (!profile) {
    return {
      title: 'User Not Found',
      robots: { index: false },
    }
  }

  const displayName = profile.display_name || profile.github_username
  const title = `${displayName} (@${profile.github_username}) | MyPR`
  const { mergedPRs, repos } = profileResults.model.counts
  const count = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`
  const description = `${displayName} has ${count(mergedPRs, 'merged pull request', 'merged pull requests')} across ${count(repos, 'repository', 'repositories')}. See the full timeline on MyPR.`

  // GitHub caps avatars at 460x460; fall back to the site OG image when a
  // profile has no avatar so social platforms never render a blank card.
  const avatar = profile.github_avatar_url
  const image = avatar ?? '/og-mypr.jpg'
  const imageDimensions = avatar ? { width: 460, height: 460 } : { width: 1200, height: 630 }

  return {
    // absolute: the root layout template would add a second "| MyPR"
    title: { absolute: title },
    description,
    alternates: { canonical: `/${profile.github_username}` },
    openGraph: {
      title,
      description,
      type: 'profile',
      url: `/${profile.github_username}`,
      images: [
        {
          url: image,
          ...imageDimensions,
          alt: avatar ? `${displayName}'s GitHub avatar` : 'MyPR — pull request portfolios for developers',
        },
      ],
    },
    twitter: {
      // Square avatars render best as a square thumbnail; the 1200x630 site
      // fallback suits the wide card instead.
      card: avatar ? 'summary' : 'summary_large_image',
      title,
      description,
      images: [image],
    },
  }
}

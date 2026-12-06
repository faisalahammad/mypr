import { unstable_cache } from 'next/cache'
import { createSupabasePublicClient, getPublicActiveRepositoriesForUsers } from '@/lib/supabase'
import { buildActiveRepoLookup, filterPRsByActiveRepos } from '@/lib/repo-visibility'
import { safePullRequestUrl } from '@/lib/utils'

export interface ShowcasePR {
  repo: string
  title: string
  url: string
  additions: number
  deletions: number
  landedInCore: boolean
}

interface ShowcaseRow {
  user_id: string
  repo_full_name: string
  pr_number: number
  title: string
  pr_url: string
  additions: number | null
  deletions: number | null
  merged_via: string | null
}

export interface ShowcaseProfile {
  username: string
  displayName: string
  avatarUrl: string | null
  year: number
  mergedThisYear: number
  reposThisYear: number
  landedInCore: number
  recent: ShowcasePR[]
}

/** Real numbers for one public profile, used as proof on the homepage. */
async function loadShowcaseProfile(username: string): Promise<ShowcaseProfile | null> {
  const supabase = createSupabasePublicClient()
  const { data } = await supabase
    .from('profiles')
    .select('id, github_username, display_name, github_avatar_url')
    .eq('github_username', username)
    .maybeSingle()

  const profile = data as {
    id: string
    github_username: string
    display_name: string | null
    github_avatar_url: string | null
  } | null
  if (!profile) return null

  const year = new Date().getUTCFullYear()
  const [activeRepos, { data: prs }] = await Promise.all([
    getPublicActiveRepositoriesForUsers(supabase, [profile.id]),
    supabase
      .from('pull_requests')
      .select('user_id, repo_full_name, pr_number, title, pr_url, additions, deletions, merged_at, merged_via')
      .eq('user_id', profile.id)
      .gte('merged_at', `${year}-01-01T00:00:00Z`)
      .order('merged_at', { ascending: false }),
  ])

  const visible = filterPRsByActiveRepos((prs ?? []) as ShowcaseRow[], buildActiveRepoLookup(activeRepos))
  const toCard = (pr: ShowcaseRow): ShowcasePR => ({
    repo: pr.repo_full_name,
    title: pr.title,
    url: safePullRequestUrl(pr.pr_url, pr.repo_full_name, pr.pr_number),
    additions: pr.additions ?? 0,
    deletions: pr.deletions ?? 0,
    landedInCore: pr.merged_via === 'upstream_changeset',
  })

  // Lead with a core-landed PR when there is one, so the badge is visible
  const core = visible.find((pr) => pr.merged_via === 'upstream_changeset')
  const recent = [core, ...visible.filter((pr) => pr !== core)].filter((pr) => pr !== undefined).slice(0, 3)

  return {
    username: profile.github_username,
    displayName: profile.display_name ?? profile.github_username,
    avatarUrl: profile.github_avatar_url,
    year,
    mergedThisYear: visible.length,
    reposThisYear: new Set(visible.map((pr) => pr.repo_full_name)).size,
    landedInCore: visible.filter((pr) => pr.merged_via === 'upstream_changeset').length,
    recent: recent.map(toCard),
  }
}

export const getShowcaseProfile = unstable_cache(loadShowcaseProfile, ['showcase-profile'], { revalidate: 3600 })

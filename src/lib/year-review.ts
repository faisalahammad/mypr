import { unstable_cache } from 'next/cache'
import { createSupabasePublicClient, getPublicActiveRepositoriesForUsers } from '@/lib/supabase'
import { buildActiveRepoLookup, filterPRsByActiveRepos } from '@/lib/repo-visibility'
import { buildYearReview, type YearReview, type YearReviewPR } from '@/lib/year-review-stats'

export * from '@/lib/year-review-stats'

const PAGE_SIZE = 1000

export interface YearReviewPage {
  username: string
  displayName: string
  avatarUrl: string | null
  review: YearReview
}

/** Years a review page can exist for: GitHub's first year up to this year. */
export function isReviewYear(value: string): boolean {
  if (!/^\d{4}$/.test(value)) return false
  const year = Number(value)
  return year >= 2008 && year <= new Date().getUTCFullYear()
}

async function loadYearReview(username: string, year: number): Promise<YearReviewPage | null> {
  const supabase = createSupabasePublicClient()
  const { data } = await supabase
    .from('profiles')
    .select('id, github_username, display_name, github_avatar_url')
    .eq('github_username', username)
    .maybeSingle()

  const profile = data as { id: string; github_username: string; display_name: string | null; github_avatar_url: string | null } | null
  if (!profile) return null

  // PostgREST returns at most 1000 rows per request, so page through the year
  const loadPrs = async () => {
    const rows: YearReviewPR[] = []
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data: page } = await supabase
        .from('pull_requests')
        .select('user_id, repo_full_name, pr_number, title, pr_url, merged_at, additions, deletions, merged_via')
        .eq('user_id', profile.id)
        .gte('merged_at', `${year}-01-01T00:00:00Z`)
        .lt('merged_at', `${year + 1}-01-01T00:00:00Z`)
        .order('merged_at', { ascending: true })
        .range(from, from + PAGE_SIZE - 1)
      rows.push(...((page ?? []) as YearReviewPR[]))
      if (!page || page.length < PAGE_SIZE) return rows
    }
  }

  const [activeRepos, prs] = await Promise.all([
    getPublicActiveRepositoriesForUsers(supabase, [profile.id]),
    loadPrs(),
  ])

  const visible = filterPRsByActiveRepos(prs, buildActiveRepoLookup(activeRepos))

  return {
    username: profile.github_username,
    displayName: profile.display_name || profile.github_username,
    avatarUrl: profile.github_avatar_url,
    review: buildYearReview(visible, year),
  }
}

export const getYearReview = unstable_cache(loadYearReview, ['year-review'], { revalidate: 3600 })

jest.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }))
jest.mock('@/lib/supabase', () => ({}))

import { buildYearReview, getReviewYear, isReviewYear, type YearReviewPR } from '@/lib/year-review'

const pr = (mergedAt: string, repo: string, extra: Partial<YearReviewPR> = {}): YearReviewPR => ({
  user_id: 'u1',
  repo_full_name: repo,
  pr_number: 1,
  title: `PR ${mergedAt}`,
  pr_url: `https://github.com/${repo}/pull/1`,
  merged_at: mergedAt,
  additions: 10,
  deletions: 2,
  merged_via: 'github',
  ...extra,
})

describe('buildYearReview', () => {
  const prs = [
    pr('2025-12-31T23:00:00Z', 'a/old'), // other year, ignored
    pr('2026-03-02T10:00:00Z', 'wp/core', { merged_via: 'upstream_changeset' }), // Monday
    pr('2026-03-03T10:00:00Z', 'wp/core'), // Tuesday
    pr('2026-03-03T12:00:00Z', 'wp/gutenberg', { additions: 500, deletions: 100, title: 'Big one' }),
    pr('2026-03-04T10:00:00Z', 'me/tool'), // Wednesday, 3-day streak
    pr('2026-11-20T10:00:00Z', 'me/tool'),
  ]
  const review = buildYearReview(prs, 2026)

  it('counts only the requested year', () => {
    expect(review.total).toBe(5)
    expect(review.firstPR?.mergedAt).toBe('2026-03-02T10:00:00Z')
  })

  it('finds the best month, weekday, day and streak', () => {
    expect(review.months[2]).toBe(4)
    expect(review.bestMonth).toBe(2)
    expect(review.bestWeekday).toBe(1) // Tuesday
    expect(review.biggestDay).toEqual({ date: '2026-03-03', count: 2 })
    expect(review.longestStreak).toBe(3)
    expect(review.activeDays).toBe(4)
  })

  it('totals repos, orgs, core PRs and lines', () => {
    expect(review.repos).toBe(3)
    expect(review.orgs).toBe(2)
    expect(review.topRepos.slice(0, 2)).toEqual([{ name: 'tool', count: 2 }, { name: 'core', count: 2 }]) // ties sort by full name
    expect(review.topOrgs[0]).toEqual({ name: 'wp', count: 3 })
    expect(review.landedInCore).toBe(1)
    expect(review.linesAdded).toBe(540)
    expect(review.biggestPR?.title).toBe('Big one')
  })

  it('handles a year with no PRs', () => {
    const empty = buildYearReview([], 2026)
    expect(empty.total).toBe(0)
    expect(empty.biggestDay).toBeNull()
    expect(empty.longestStreak).toBe(0)
  })
})

describe('isReviewYear', () => {
  it('accepts four-digit years from 2008 to now', () => {
    expect(isReviewYear('2026')).toBe(true)
    expect(isReviewYear('2007')).toBe(false)
    expect(isReviewYear('3000')).toBe(false)
    expect(isReviewYear('20x6')).toBe(false)
  })
})

describe('getReviewYear', () => {
  it('stays on last year until December', () => {
    expect(getReviewYear(new Date('2027-01-01T00:00:00Z'))).toBe(2026)
    expect(getReviewYear(new Date('2027-11-30T23:59:59Z'))).toBe(2026)
    expect(getReviewYear(new Date('2027-12-01T00:00:00Z'))).toBe(2027)
    expect(getReviewYear(new Date('2028-01-01T00:00:00Z'))).toBe(2027)
  })
})

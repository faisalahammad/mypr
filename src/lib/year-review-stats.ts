// Pure year-in-review stats: safe to import from client components
import { safePullRequestUrl } from '@/lib/utils'

export interface YearReviewPR {
  user_id: string
  repo_full_name: string
  pr_number: number
  title: string
  pr_url: string
  merged_at: string
  additions: number | null
  deletions: number | null
  merged_via: string | null
}

export interface YearReviewPRCard {
  repo: string
  number: number
  title: string
  url: string
  mergedAt: string
  additions: number
  deletions: number
}

export interface YearReview {
  year: number
  total: number
  /** Merged PRs per month, Jan..Dec */
  months: number[]
  /** Merged PRs per weekday, Mon..Sun */
  weekdays: number[]
  bestMonth: number
  bestWeekday: number
  biggestDay: { date: string; count: number } | null
  longestStreak: number
  activeDays: number
  repos: number
  orgs: number
  topRepos: Array<{ name: string; count: number }>
  topOrgs: Array<{ name: string; count: number }>
  landedInCore: number
  linesAdded: number
  linesRemoved: number
  biggestPR: YearReviewPRCard | null
  firstPR: YearReviewPRCard | null
  /** Merged PRs per UTC day (YYYY-MM-DD) */
  daily: Record<string, number>
}

export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const DAY_MS = 24 * 60 * 60 * 1000

function indexOfMax(values: number[]): number {
  return values.reduce((best, value, index) => (value > values[best] ? index : best), 0)
}

function topCounts(counts: Map<string, number>, limit: number) {
  return Array.from(counts, ([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit)
}

function toCard(pr: YearReviewPR): YearReviewPRCard {
  return {
    repo: pr.repo_full_name,
    number: pr.pr_number,
    title: pr.title,
    url: safePullRequestUrl(pr.pr_url, pr.repo_full_name, pr.pr_number),
    mergedAt: pr.merged_at,
    additions: pr.additions ?? 0,
    deletions: pr.deletions ?? 0,
  }
}

/** The year a review is promoted for: last year until December, when the current year's recap opens. */
export function getReviewYear(now = new Date()): number {
  const year = now.getUTCFullYear()
  return now.getUTCMonth() === 11 ? year : year - 1
}

/** Year stats from merged PRs. PRs outside the year are ignored; all dates are UTC. */
export function buildYearReview(allPrs: YearReviewPR[], year: number): YearReview {
  const prs = allPrs
    .filter((pr) => new Date(pr.merged_at).getUTCFullYear() === year)
    .sort((a, b) => a.merged_at.localeCompare(b.merged_at))

  const months = new Array<number>(12).fill(0)
  const weekdays = new Array<number>(7).fill(0)
  const daily: Record<string, number> = {}
  const repoCounts = new Map<string, number>()
  const orgCounts = new Map<string, number>()
  let linesAdded = 0
  let linesRemoved = 0
  let landedInCore = 0
  let biggest: YearReviewPR | null = null

  for (const pr of prs) {
    const date = new Date(pr.merged_at)
    months[date.getUTCMonth()] += 1
    weekdays[(date.getUTCDay() + 6) % 7] += 1
    const day = pr.merged_at.slice(0, 10)
    daily[day] = (daily[day] ?? 0) + 1

    const [org] = pr.repo_full_name.split('/')
    repoCounts.set(pr.repo_full_name, (repoCounts.get(pr.repo_full_name) ?? 0) + 1)
    orgCounts.set(org, (orgCounts.get(org) ?? 0) + 1)

    linesAdded += pr.additions ?? 0
    linesRemoved += pr.deletions ?? 0
    if (pr.merged_via === 'upstream_changeset') landedInCore += 1

    const size = (pr.additions ?? 0) + (pr.deletions ?? 0)
    if (!biggest || size > (biggest.additions ?? 0) + (biggest.deletions ?? 0)) biggest = pr
  }

  const days = Object.keys(daily).sort()
  let longestStreak = 0
  let streak = 0
  days.forEach((day, i) => {
    const consecutive = i > 0 && Date.parse(day) - Date.parse(days[i - 1]) === DAY_MS
    streak = consecutive ? streak + 1 : 1
    longestStreak = Math.max(longestStreak, streak)
  })

  const biggestDay = days.reduce<{ date: string; count: number } | null>(
    (best, day) => (!best || daily[day] > best.count ? { date: day, count: daily[day] } : best),
    null
  )

  return {
    year,
    total: prs.length,
    months,
    weekdays,
    bestMonth: indexOfMax(months),
    bestWeekday: indexOfMax(weekdays),
    biggestDay,
    longestStreak,
    activeDays: days.length,
    repos: repoCounts.size,
    orgs: orgCounts.size,
    topRepos: topCounts(repoCounts, 3).map(({ name, count }) => ({ name: name.split('/')[1] ?? name, count })),
    topOrgs: topCounts(orgCounts, 3),
    landedInCore,
    linesAdded,
    linesRemoved,
    biggestPR: biggest ? toCard(biggest) : null,
    firstPR: prs[0] ? toCard(prs[0]) : null,
    daily,
  }
}

export const heatLevel = (count: number) => (count >= 8 ? 4 : count >= 4 ? 3 : count >= 2 ? 2 : count >= 1 ? 1 : 0)

/** 7-row columns (Sun..Sat) for every week of the year; null pads days outside it */
export function heatColumns(year: number, daily: Record<string, number>) {
  const columns: Array<Array<number | null>> = []
  const day = new Date(Date.UTC(year, 0, 1))
  let column: Array<number | null> = new Array(day.getUTCDay()).fill(null)
  while (day.getUTCFullYear() === year) {
    column.push(daily[day.toISOString().slice(0, 10)] ?? 0)
    if (column.length === 7) {
      columns.push(column)
      column = []
    }
    day.setUTCDate(day.getUTCDate() + 1)
  }
  if (column.length) columns.push([...column, ...new Array(7 - column.length).fill(null)])
  return columns
}

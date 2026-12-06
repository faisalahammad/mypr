import { unstable_cache } from 'next/cache'
import { createSupabasePublicClient } from './supabase'

export interface ExploreDeveloper {
  id: string
  github_username: string
  github_avatar_url: string | null
  display_name: string | null
  visible_prs: number
  repos: number
  last_merged_at: string | null
}

export const EXPLORE_PAGE_SIZE = 24

export const EXPLORE_SORTS = {
  name: 'Name A–Z',
  name_desc: 'Name Z–A',
  prs: 'Most merged PRs',
  recent: 'Recently active',
  newest: 'Newest members',
} as const
export type ExploreSort = keyof typeof EXPLORE_SORTS

export const EXPLORE_FILTERS = {
  all: 'All',
  has_prs: 'Has PRs',
  active_month: 'Active this month',
  following: 'Following',
} as const
export type ExploreFilter = keyof typeof EXPLORE_FILTERS

export const EXPLORE_RANGES = ['a-e', 'f-j', 'k-o', 'p-t', 'u-z', '#'] as const
export type ExploreRange = (typeof EXPLORE_RANGES)[number] | ''

export interface ExploreParams {
  query: string
  sort: ExploreSort
  filter: ExploreFilter
  range: ExploreRange
  page: number
}

export interface ExploreResult {
  developers: ExploreDeveloper[]
  total: number
}

type RawSearchParams = Record<string, string | string[] | undefined>

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? ''
}

/** Turns untrusted URL params into known values, falling back to defaults */
export function parseExploreParams(params: RawSearchParams): ExploreParams {
  const sort = first(params.sort)
  const filter = first(params.filter)
  const range = first(params.range).toLowerCase()
  const page = Number.parseInt(first(params.page), 10)

  return {
    query: first(params.q).trim().slice(0, 39),
    sort: sort in EXPLORE_SORTS ? (sort as ExploreSort) : 'name',
    filter: filter in EXPLORE_FILTERS ? (filter as ExploreFilter) : 'all',
    range: (EXPLORE_RANGES as readonly string[]).includes(range) ? (range as ExploreRange) : '',
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 10_000) : 1,
  }
}

/** Builds an /explore URL, dropping default values so links stay short */
export function exploreHref(params: ExploreParams, changes: Partial<ExploreParams> = {}): string {
  const next = { ...params, page: 1, ...changes }
  const search = new URLSearchParams()
  if (next.query) search.set('q', next.query)
  if (next.sort !== 'name') search.set('sort', next.sort)
  if (next.filter !== 'all') search.set('filter', next.filter)
  if (next.range) search.set('range', next.range)
  if (next.page > 1) search.set('page', String(next.page))
  const qs = search.toString()
  return qs ? `/explore?${qs}` : '/explore'
}

/** Escapes LIKE wildcards so a search for "a_b" matches literally */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`)
}

interface ExploreRow extends ExploreDeveloper {
  total_count: number
}

async function loadDevelopers(params: ExploreParams, onlyIds: string[] | null): Promise<ExploreResult> {
  // The hand-written Database type has no Functions block, so type this one RPC call locally
  const supabase = createSupabasePublicClient() as unknown as {
    rpc: (fn: 'get_explore_developers', args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>
  }
  const { data, error } = await supabase.rpc('get_explore_developers', {
    p_query: escapeLike(params.query),
    p_range: params.range,
    p_filter: params.filter === 'following' ? 'all' : params.filter,
    p_sort: params.sort,
    p_only_ids: onlyIds,
    p_limit: EXPLORE_PAGE_SIZE,
    p_offset: (params.page - 1) * EXPLORE_PAGE_SIZE,
  })

  if (error) {
    console.error('Error loading explore developers. Is migration 008_explore_developers_rpc.sql applied?', error)
    return { developers: [], total: 0 }
  }

  const rows = (data ?? []) as ExploreRow[]
  return {
    developers: rows.map((row) => ({
      id: row.id,
      github_username: row.github_username,
      github_avatar_url: row.github_avatar_url,
      display_name: row.display_name,
      last_merged_at: row.last_merged_at,
      visible_prs: Number(row.visible_prs),
      repos: Number(row.repos),
    })),
    total: Number(rows[0]?.total_count ?? 0),
  }
}

/**
 * One page of developers. `followingIds` is only used by the Following filter,
 * which is per viewer and so skips the shared cache.
 */
export function getExploreDevelopers(params: ExploreParams, followingIds: string[] = []): Promise<ExploreResult> {
  const normalized = { ...params, query: params.query.toLowerCase() }
  if (normalized.filter === 'following') {
    return loadDevelopers(normalized, followingIds)
  }

  return unstable_cache(
    () => loadDevelopers(normalized, null),
    ['explore-developers', normalized.query, normalized.sort, normalized.filter, normalized.range, String(normalized.page)],
    { revalidate: 300 }
  )()
}

/** Page numbers to show: first, last, and the current page with one neighbor each side */
export function getPageItems(current: number, totalPages: number): Array<number | 'gap'> {
  const pages = new Set([1, totalPages, current - 1, current, current + 1])
  const sorted = [...pages].filter((page) => page >= 1 && page <= totalPages).sort((a, b) => a - b)
  const items: Array<number | 'gap'> = []
  for (const page of sorted) {
    const previous = items[items.length - 1]
    if (typeof previous === 'number' && page - previous > 1) items.push('gap')
    items.push(page)
  }
  return items
}

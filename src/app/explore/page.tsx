import Link from 'next/link'
import type { Metadata } from 'next'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import { AppShell } from '@/components/layout/AppShell'
import { FollowButton } from '@/components/FollowButton'
import { ExploreSortSelect } from '@/components/explore/ExploreSortSelect'
import {
  EXPLORE_FILTERS,
  EXPLORE_PAGE_SIZE,
  EXPLORE_RANGES,
  EXPLORE_SORTS,
  exploreHref,
  getExploreDevelopers,
  getPageItems,
  parseExploreParams,
  type ExploreFilter,
} from '@/lib/explore'
import { getFollowingIds } from '@/lib/feed'
import { cn } from '@/lib/utils'
import { createSupabaseServerClient, getUserProfile } from '@/lib/supabase'

export const metadata: Metadata = {
  title: 'Explore developers | MyPR',
  description: 'Find developers on MyPR and browse their merged pull requests.',
  alternates: { canonical: '/explore' },
}

interface ExplorePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function formatLastMerged(iso: string | null): string {
  if (!iso) return '—'
  const days = Math.round((Date.parse(iso) - Date.now()) / 86400000)
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  if (Math.abs(days) < 30) return rtf.format(days, 'day')
  if (Math.abs(days) < 365) return rtf.format(Math.round(days / 30), 'month')
  return rtf.format(Math.round(days / 365), 'year')
}

const chipClass = 'rounded-full border px-3 py-1 text-xs font-medium transition-colors'

export default async function ExplorePage({ searchParams }: ExplorePageProps) {
  const params = parseExploreParams(await searchParams)
  const viewer = (await getUserProfile()) as { id: string; github_username: string; github_avatar_url: string | null } | null
  const followingIds = viewer ? await getFollowingIds(await createSupabaseServerClient(), viewer.id) : []
  const followingSet = new Set(followingIds)
  const { developers, total } = await getExploreDevelopers(params, followingIds)

  const totalPages = Math.max(1, Math.ceil(total / EXPLORE_PAGE_SIZE))
  const firstShown = (params.page - 1) * EXPLORE_PAGE_SIZE + 1
  const lastShown = firstShown + developers.length - 1
  const isNarrowed = Boolean(params.query || params.range || params.filter !== 'all')
  const filters = (Object.keys(EXPLORE_FILTERS) as ExploreFilter[]).filter((key) => key !== 'following' || viewer)

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header username={viewer?.github_username ?? null} avatarUrl={viewer?.github_avatar_url ?? null} />

      <main className="flex-1 py-10">
        <AppShell className="max-w-5xl">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="text-3xl font-bold tracking-tight">Explore developers</h1>
            <p className="text-sm text-muted-foreground">
              {total.toLocaleString('en-US')} developer{total === 1 ? '' : 's'}
            </p>
          </div>

          <form action="/explore" method="get" role="search" className="mt-6 flex flex-wrap gap-2">
            {params.filter !== 'all' && <input type="hidden" name="filter" value={params.filter} />}
            {params.range && <input type="hidden" name="range" value={params.range} />}
            <label className="relative min-w-[200px] flex-1">
              <span className="sr-only">Search by name or username</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                id="explore-search"
                type="search"
                name="q"
                defaultValue={params.query}
                maxLength={39}
                placeholder="Search by name or username"
                className="h-10 w-full rounded-xl border border-border bg-card pl-9 pr-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </label>
            <ExploreSortSelect value={params.sort} options={EXPLORE_SORTS} />
            <button
              type="submit"
              className="h-10 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Search
            </button>
          </form>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="Filter developers" className="flex flex-wrap gap-2">
              {filters.map((key) => (
                <Link
                  key={key}
                  href={exploreHref(params, { filter: key })}
                  aria-current={params.filter === key ? 'page' : undefined}
                  className={cn(
                    chipClass,
                    params.filter === key
                      ? 'border-primary/40 bg-primary/10 text-primary'
                      : 'border-border text-muted-foreground hover:bg-muted'
                  )}
                >
                  {EXPLORE_FILTERS[key]}
                </Link>
              ))}
            </nav>

            <nav aria-label="Filter by first letter" className="inline-flex overflow-hidden rounded-lg border border-border">
              {(['', ...EXPLORE_RANGES] as const).map((range) => (
                <Link
                  key={range || 'all'}
                  href={exploreHref(params, { range })}
                  aria-current={params.range === range ? 'page' : undefined}
                  aria-label={range === '#' ? 'Names not starting with a letter' : undefined}
                  className={cn(
                    'border-l border-border px-2.5 py-1 text-xs font-medium first:border-l-0',
                    params.range === range ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted/60'
                  )}
                >
                  {range ? range.toUpperCase().replace('-', '–') : 'All'}
                </Link>
              ))}
            </nav>
          </div>

          {developers.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
              <p className="font-medium text-foreground">
                {params.page > 1 && total > 0
                  ? 'This page is past the end of the list.'
                  : isNarrowed
                    ? 'No developers match these filters.'
                    : 'No developers have joined yet.'}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {isNarrowed || params.page > 1 ? (
                  <Link href={params.page > 1 && total > 0 ? exploreHref(params) : '/explore'} className="text-primary hover:underline">
                    {params.page > 1 && total > 0 ? 'Go to the first page' : 'Clear search and filters'}
                  </Link>
                ) : (
                  'Sign in with GitHub to be the first.'
                )}
              </p>
            </div>
          ) : (
            <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-card">
              <div className="hidden grid-cols-[40px_minmax(0,1fr)_80px_64px_110px_96px] gap-3 border-b border-border px-4 py-2 text-xs text-muted-foreground sm:grid">
                <span />
                <span>Developer</span>
                <span>Merged</span>
                <span>Repos</span>
                <span>Last merge</span>
                <span />
              </div>
              <ul>
                {developers.map((developer) => (
                  <li
                    key={developer.id}
                    className="flex items-center gap-3 border-t border-border px-4 py-3 first:border-t-0 sm:grid sm:grid-cols-[40px_minmax(0,1fr)_80px_64px_110px_96px]"
                  >
                    {developer.github_avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- GitHub avatar CDN, sized by query param
                      <img
                        src={`${developer.github_avatar_url}${developer.github_avatar_url.includes('?') ? '&' : '?'}s=80`}
                        alt=""
                        width={40}
                        height={40}
                        loading="lazy"
                        className="h-10 w-10 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium" aria-hidden="true">
                        {developer.github_username.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <Link href={`/${developer.github_username}`} className="block truncate font-medium text-foreground hover:underline">
                        {developer.display_name || developer.github_username}
                      </Link>
                      <p className="truncate text-sm text-muted-foreground">
                        @{developer.github_username}
                        <span className="sm:hidden">
                          {' · '}
                          {developer.visible_prs} PR{developer.visible_prs === 1 ? '' : 's'} · {developer.repos} repo{developer.repos === 1 ? '' : 's'}
                        </span>
                      </p>
                    </div>
                    <span className="hidden text-sm sm:block">{developer.visible_prs.toLocaleString('en-US')}</span>
                    <span className="hidden text-sm sm:block">{developer.repos}</span>
                    <span className="hidden text-sm text-muted-foreground sm:block">{formatLastMerged(developer.last_merged_at)}</span>
                    <div className="flex shrink-0 justify-end">
                      {viewer && viewer.id !== developer.id ? (
                        <FollowButton targetUserId={developer.id} initialIsFollowing={followingSet.has(developer.id)} />
                      ) : !viewer ? (
                        <Link
                          href={`/${developer.github_username}`}
                          className="rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted"
                        >
                          View
                        </Link>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {developers.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
              <span>
                Showing {firstShown.toLocaleString('en-US')}–{lastShown.toLocaleString('en-US')} of {total.toLocaleString('en-US')}
              </span>
              {totalPages > 1 && (
                <nav aria-label="Pagination" className="flex items-center gap-1">
                  {params.page > 1 ? (
                    <Link href={exploreHref(params, { page: params.page - 1 })} aria-label="Previous page" className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-muted">
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  ) : null}
                  {getPageItems(params.page, totalPages).map((item, index) =>
                    item === 'gap' ? (
                      <span key={`gap-${index}`} className="px-1" aria-hidden="true">
                        …
                      </span>
                    ) : (
                      <Link
                        key={item}
                        href={exploreHref(params, { page: item })}
                        aria-current={item === params.page ? 'page' : undefined}
                        className={cn(
                          'flex h-8 min-w-8 items-center justify-center rounded-lg px-2',
                          item === params.page ? 'bg-muted font-medium text-foreground' : 'hover:bg-muted'
                        )}
                      >
                        {item}
                      </Link>
                    )
                  )}
                  {params.page < totalPages ? (
                    <Link href={exploreHref(params, { page: params.page + 1 })} aria-label="Next page" className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-muted">
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  ) : null}
                </nav>
              )}
            </div>
          )}
        </AppShell>
      </main>

      <Footer />
    </div>
  )
}

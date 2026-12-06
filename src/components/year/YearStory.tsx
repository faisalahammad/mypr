'use client'

import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Download, Share2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MONTH_NAMES, WEEKDAY_NAMES, type YearReview, type YearReviewPRCard } from '@/lib/year-review-stats'

interface YearStoryProps {
  username: string
  displayName: string
  avatarUrl: string | null
  review: YearReview
}

type Theme = 'blue' | 'purple' | 'green' | 'red'

const THEME: Record<Theme, { bg: string; glowA: string; glowB: string; ticker: string }> = {
  blue: { bg: 'bg-[#1b2a8c]', glowA: 'bg-[#ffaa50]/45', glowB: 'bg-[#5a8cff]/55', ticker: 'bg-[#f8c847] text-[#1b2a8c]' },
  purple: { bg: 'bg-[#2a1466]', glowA: 'bg-[#ff5aa0]/45', glowB: 'bg-[#8c64ff]/55', ticker: 'bg-[#ff6fb1] text-[#2a1466]' },
  green: { bg: 'bg-[#0d3b2e]', glowA: 'bg-[#c8ff5a]/35', glowB: 'bg-[#28c8a0]/45', ticker: 'bg-[#c8f560] text-[#0d3b2e]' },
  red: { bg: 'bg-[#5a1a10]', glowA: 'bg-[#ffc850]/45', glowB: 'bg-[#ff5a3c]/50', ticker: 'bg-[#f8c847] text-[#5a1a10]' },
}

// Literal class names so Tailwind can see them
const BAR_DELAY = [
  '[animation-delay:0ms]', '[animation-delay:50ms]', '[animation-delay:100ms]', '[animation-delay:150ms]',
  '[animation-delay:200ms]', '[animation-delay:250ms]', '[animation-delay:300ms]', '[animation-delay:350ms]',
  '[animation-delay:400ms]', '[animation-delay:450ms]', '[animation-delay:500ms]', '[animation-delay:550ms]',
]
const MINI_BAR_HEIGHT = ['h-1', 'h-2', 'h-3', 'h-4', 'h-5', 'h-6', 'h-8', 'h-9', 'h-10']

const BIG = 'text-[104px] font-extrabold leading-[0.9] tracking-tighter'
const HEADLINE = 'text-[44px] font-extrabold leading-none tracking-tight'

const fmt = (n: number) => n.toLocaleString('en-US')
const compact = (n: number) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
const plural = (n: number, word: string) => `${fmt(n)} ${word}${n === 1 ? '' : 's'}`

function formatDay(isoDay: string, withWeekday = false) {
  return new Date(`${isoDay}T00:00:00Z`).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    ...(withWeekday ? { weekday: 'long' } : {}),
  })
}

/** Bar chart drawn with SVG so heights need no inline styles */
function Bars({ values, labels, highlight, highlightClass }: { values: number[]; labels: string[]; highlight: number; highlightClass: string }) {
  const max = Math.max(1, ...values)
  const width = 100 / values.length
  return (
    <div>
      <svg viewBox="0 0 100 60" preserveAspectRatio="none" className="h-56 w-full" aria-hidden="true">
        {values.map((value, i) => {
          const h = Math.max(1.5, (value / max) * 60)
          return (
            <rect
              key={i}
              x={i * width + width * 0.12}
              y={60 - h}
              width={width * 0.76}
              height={h}
              rx={1.2}
              className={cn('story-bar', BAR_DELAY[i] ?? '', i === highlight ? highlightClass : 'fill-white/30')}
            />
          )
        })}
      </svg>
      <div className="mt-2 flex">
        {labels.map((label, i) => (
          <span key={i} className="flex-1 text-center text-[11px] text-white/70">
            {label}
          </span>
        ))}
      </div>
    </div>
  )
}

function Ticker({ text, theme }: { text: string; theme: Theme }) {
  const run = `${text} ✦ `.repeat(6)
  return (
    <div aria-hidden="true" className={cn('-mx-12 mt-8 -rotate-[5deg] overflow-hidden py-2.5 text-lg font-extrabold', THEME[theme].ticker)}>
      <div className="story-ticker flex w-max whitespace-nowrap">
        <span>{run}</span>
        <span>{run}</span>
      </div>
    </div>
  )
}

function PRCard({ pr, showLines = false }: { pr: YearReviewPRCard; showLines?: boolean }) {
  return (
    <a href={pr.url} target="_blank" rel="noopener noreferrer" className="block rounded-2xl border border-white/20 bg-black/25 p-4 hover:bg-black/35">
      <p className="mb-1.5 font-mono text-xs text-white/70">
        {pr.repo} #{pr.number}
      </p>
      <p className="text-lg font-bold leading-tight">{pr.title}</p>
      {showLines ? (
        <p className="mt-2 font-mono text-sm">
          <span className="text-[#7dff9b]">+{fmt(pr.additions)}</span> <span className="text-[#ff8a8a]">−{fmt(pr.deletions)}</span>
        </p>
      ) : null}
    </a>
  )
}

const Eyebrow = ({ children, className }: { children: ReactNode; className?: string }) => (
  <p className={cn('text-xs uppercase tracking-[0.16em] text-white/70', className)}>{children}</p>
)

function BentoTile({ label, value, className }: { label: string; value: string; className: string }) {
  return (
    <div className={cn('flex min-w-0 flex-col justify-between rounded-2xl p-3', className)}>
      <span className="text-[9px] uppercase tracking-[0.14em] opacity-70">{label}</span>
      <span className="truncate text-[26px] font-extrabold leading-none tracking-tight">{value}</span>
    </div>
  )
}

/** The final card, built from real elements so it fits any screen */
function BentoCard({ username, avatarUrl, review }: YearStoryProps) {
  const topRepo = review.topRepos[0]
  const peak = Math.max(1, ...review.months)
  const linesTotal = Math.max(1, review.linesAdded + review.linesRemoved)
  const addedWidth = (review.linesAdded / linesTotal) * 100
  const net = review.linesAdded - review.linesRemoved

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto">
      <div className="flex items-center gap-3">
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" width={48} height={48} className="h-12 w-12 rounded-2xl border-2 border-white/80 object-cover" />
        ) : null}
        <div className="min-w-0">
          <p className="truncate text-[28px] font-extrabold leading-none tracking-tight">My {review.year}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-white/75">
            <span className="truncate">@{username}</span>
            {review.landedInCore > 0 ? <span className="shrink-0 rounded-full bg-white/90 px-1.5 py-px text-[10px] font-semibold text-[#111]">{review.landedInCore} in WP core</span> : null}
          </p>
        </div>
      </div>

      <div className="flex flex-col rounded-2xl bg-[#dff35a] p-3 text-[#111]">
        <span className="text-[9px] uppercase tracking-[0.14em] opacity-70">Merged PRs</span>
        <span className="story-pop mt-1 text-[64px] font-extrabold leading-[0.85] tracking-tighter" aria-label={`${fmt(review.total)} merged pull requests in ${review.year}`}>
          {fmt(review.total)}
        </span>
        <div className="mt-2 flex h-10 items-end gap-1 [@media(max-height:620px)]:hidden" aria-hidden="true">
          {review.months.map((value, i) => (
            <i key={i} className={cn('flex-1 rounded-sm', MINI_BAR_HEIGHT[Math.round((value / peak) * 8)], i === review.bestMonth ? 'bg-[#111]' : 'bg-[#111]/30')} />
          ))}
        </div>
      </div>

      <div className="grid min-h-36 flex-1 grid-cols-2 grid-rows-2 gap-2.5">
        <BentoTile label="Streak" value={`${review.longestStreak}d`} className="bg-[#ee66b4] text-[#111]" />
        <BentoTile label="Best month" value={MONTH_NAMES[review.bestMonth].slice(0, 3)} className="bg-[#c9b6ff] text-[#111]" />
        <BentoTile label="Best day" value={WEEKDAY_NAMES[review.bestWeekday].slice(0, 3)} className="bg-[#f07a30] text-[#111]" />
        <BentoTile label="Repos" value={fmt(review.repos)} className="bg-[#3a3cff] text-white" />
      </div>

      <div className="rounded-2xl border border-white/30 p-2.5">
        <div className="flex items-baseline justify-between text-[9px] uppercase tracking-[0.14em] text-white/70">
          <span>Lines</span>
          <span className="text-sm font-bold normal-case tracking-normal text-white">
            {net >= 0 ? '+' : '−'}
            {compact(Math.abs(net))} net
          </span>
        </div>
        <svg viewBox="0 0 100 2" preserveAspectRatio="none" className="mt-2 h-1.5 w-full" aria-hidden="true">
          <rect width="100" height="2" rx="1" className="fill-[#ff5a5a]" />
          <rect width={addedWidth} height="2" rx="1" className="fill-[#4ade5a]" />
        </svg>
        <div className="mt-1.5 flex justify-between text-[10px]">
          <span className="text-[#7dff9b]">+{fmt(review.linesAdded)}</span>
          <span className="text-[#ff8a8a]">−{fmt(review.linesRemoved)}</span>
        </div>
      </div>

      {topRepo ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/30 px-3 py-2.5 [@media(max-height:660px)]:hidden">
          <span className="text-[9px] uppercase tracking-[0.14em] text-white/70">Top repo</span>
          <span className="truncate text-sm font-bold">
            {topRepo.name} · {topRepo.count}
          </span>
        </div>
      ) : null}
    </div>
  )
}

export function YearStory({ username, displayName, avatarUrl, review }: YearStoryProps) {
  const firstName = displayName.split(' ')[0]
  const { year } = review
  const [copied, setCopied] = useState(false)
  const [held, setHeld] = useState(false)
  const downAt = useRef(0)

  const imageUrl = `/${username}/${year}/opengraph-image`

  const handleShare = async () => {
    const pageUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? window.location.origin}/${username}/${year}`
    const text = `My ${year} in pull requests: ${fmt(review.total)} merged across ${plural(review.repos, 'repo')}.`
    try {
      if (navigator.share) {
        await navigator.share({ title: `${firstName}'s ${year} on MyPR`, text, url: pageUrl })
        return
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
    try {
      await navigator.clipboard.writeText(`${text} ${pageUrl}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this link', pageUrl)
    }
  }

  const slides: Array<{ key: string; theme: Theme; content: ReactNode }> = []

  slides.push({
    key: 'cover',
    theme: 'blue',
    content: (
      <>
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" width={104} height={104} className="story-pop h-26 w-26 rounded-3xl border-[3px] border-white object-cover" />
        ) : null}
        <Eyebrow className="mt-8">MyPR year in review</Eyebrow>
        <h1 className={cn(HEADLINE, 'mt-3 text-[52px]')}>
          {firstName}&apos;s {year},<br />
          <span className="text-[#f8c847]">merged.</span>
        </h1>
        <p className="mt-4 text-lg leading-snug text-white/85">A year of pull requests, counted properly.</p>
      </>
    ),
  })

  if (review.total === 0) {
    slides.push({
      key: 'empty',
      theme: 'blue',
      content: (
        <>
          <Eyebrow>In {year}</Eyebrow>
          <p className={cn(HEADLINE, 'mt-3')}>No merged PRs yet.</p>
          <p className="mt-4 text-lg text-white/85">Once PRs are synced for {year}, this page fills in.</p>
          <Link href={`/${username}`} className="mt-8 rounded-full bg-white px-4 py-3.5 text-center font-bold text-[#111]">
            Back to profile
          </Link>
        </>
      ),
    })
  } else {
    const perDay = review.activeDays ? (review.total / review.activeDays).toFixed(1) : '0'
    const best = review.months[review.bestMonth]

    slides.push({
      key: 'total',
      theme: 'blue',
      content: (
        <>
          <Eyebrow>In {year} you merged</Eyebrow>
          <p className={cn(BIG, 'story-pop mt-4 text-[#f8c847]')}>{fmt(review.total)}</p>
          <p className={cn(HEADLINE, 'mt-1')}>pull request{review.total === 1 ? '' : 's'}</p>
          <p className="mt-4 text-lg text-white/85">
            That&apos;s <span className="text-[#ff8a5c]">{perDay}</span> for every day you showed up.
          </p>
          <Ticker text={`${fmt(review.total)} MERGED`} theme="blue" />
        </>
      ),
    })

    slides.push({
      key: 'months',
      theme: 'blue',
      content: (
        <>
          <Eyebrow>Your year by month</Eyebrow>
          <p className="mt-3 text-[30px] font-bold leading-tight">
            {MONTH_NAMES[review.bestMonth]} was your peak:<br />
            <span className="text-[#f8c847]">{plural(best, 'PR')}</span>.
          </p>
          <div className="mt-10">
            <Bars values={review.months} labels={MONTH_NAMES.map((m) => m[0])} highlight={review.bestMonth} highlightClass="fill-[#f8c847]" />
          </div>
        </>
      ),
    })

    if (review.biggestDay) {
      slides.push({
        key: 'day',
        theme: 'purple',
        content: (
          <>
            <Eyebrow>Your biggest day</Eyebrow>
            <p className={cn(HEADLINE, 'mt-3 whitespace-pre-line')}>{formatDay(review.biggestDay.date, true).replace(', ', ',\n')}</p>
            <p className={cn(BIG, 'story-pop mt-6 text-[#ff6fb1]')}>{review.biggestDay.count}</p>
            <p className="mt-2 text-[28px] font-bold leading-tight">{review.biggestDay.count === 1 ? 'PR' : 'PRs'} merged in one day.</p>
            <Ticker text={`${review.biggestDay.count} IN A DAY`} theme="purple" />
          </>
        ),
      })
    }

    slides.push({
      key: 'rhythm',
      theme: 'purple',
      content: (
        <>
          <Eyebrow>Your rhythm</Eyebrow>
          <p className="mt-3 text-[30px] font-bold leading-tight">
            {WEEKDAY_NAMES[review.bestWeekday]} is your day.<br />
            <span className="text-[#ff6fb1]">{plural(review.weekdays[review.bestWeekday], 'PR')}</span> merged on {WEEKDAY_NAMES[review.bestWeekday]}s.
          </p>
          <div className="mt-8">
            <Bars values={review.weekdays} labels={['M', 'T', 'W', 'T', 'F', 'S', 'S']} highlight={review.bestWeekday} highlightClass="fill-[#ff6fb1]" />
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-white/10 p-3.5">
              <dt className="text-[10px] uppercase tracking-[0.12em] text-white/70">Longest streak</dt>
              <dd className="mt-1 text-2xl font-extrabold">{plural(review.longestStreak, 'day')}</dd>
            </div>
            <div className="rounded-2xl bg-white/10 p-3.5">
              <dt className="text-[10px] uppercase tracking-[0.12em] text-white/70">Active days</dt>
              <dd className="mt-1 text-2xl font-extrabold">{fmt(review.activeDays)}</dd>
            </div>
          </dl>
        </>
      ),
    })

    slides.push({
      key: 'repos',
      theme: 'green',
      content: (
        <>
          <Eyebrow>Where you shipped</Eyebrow>
          <p className={cn(HEADLINE, 'mt-3')}>
            <span className="text-[#c8f560]">{fmt(review.repos)}</span> repo{review.repos === 1 ? '' : 's'}
            <br />across {plural(review.orgs, 'org')}
          </p>
          <ul className="mt-8">
            {review.topRepos.map((repo) => (
              <li key={repo.name} className="flex items-baseline justify-between gap-3 border-b border-white/15 py-3 text-base">
                <span className="truncate font-mono">{repo.name}</span>
                <b className="text-2xl font-extrabold text-[#c8f560]">{repo.count}</b>
              </li>
            ))}
          </ul>
          <Eyebrow className="mb-2.5 mt-8">Top orgs</Eyebrow>
          <div>
            {review.topOrgs.map((org) => (
              <span key={org.name} className="mb-2 mr-2 inline-block rounded-full bg-white/15 px-3 py-1.5 text-sm">
                {org.name} · {org.count}
              </span>
            ))}
          </div>
        </>
      ),
    })

    if (review.landedInCore > 0) {
      slides.push({
        key: 'core',
        theme: 'green',
        content: (
          <>
            <Eyebrow>The ones GitHub missed</Eyebrow>
            <p className={cn(BIG, 'story-pop mt-4 text-[#c8f560]')}>{review.landedInCore}</p>
            <p className="mt-2 text-[28px] font-bold leading-tight">PR{review.landedInCore === 1 ? '' : 's'} landed in WordPress core through SVN.</p>
            <p className="mt-4 text-base text-white/85">GitHub marks them &quot;closed&quot;. MyPR counts them as merged, because they are.</p>
          </>
        ),
      })
    }

    slides.push({
      key: 'lines',
      theme: 'red',
      content: (
        <>
          <Eyebrow>Code you moved</Eyebrow>
          <p className="mt-4 text-[64px] font-extrabold leading-none tracking-tight text-[#7dff9b]">+{fmt(review.linesAdded)}</p>
          <p className="text-[64px] font-extrabold leading-none tracking-tight text-[#ff8a8a]">−{fmt(review.linesRemoved)}</p>
          <p className="mt-3 text-lg text-white/85">lines changed in merged PRs.</p>
          {review.biggestPR ? (
            <div className="mt-8">
              <Eyebrow className="mb-2.5">Your biggest PR</Eyebrow>
              <PRCard pr={review.biggestPR} showLines />
            </div>
          ) : null}
        </>
      ),
    })

    if (review.firstPR) {
      const first = review.firstPR
      slides.push({
        key: 'first',
        theme: 'red',
        content: (
          <>
            <Eyebrow>Where it all started</Eyebrow>
            <p className={cn(HEADLINE, 'mt-3')}>{formatDay(first.mergedAt.slice(0, 10))}</p>
            <p className="mt-2 text-lg text-white/85">Your first merged PR of {year}.</p>
            <div className="mt-6">
              <PRCard pr={first} />
            </div>
            {review.total > 1 ? <p className="mt-5 text-base text-white/85">{fmt(review.total - 1)} more followed.</p> : null}
          </>
        ),
      })
    }

    slides.push({
      key: 'share',
      theme: 'blue',
      content: (
        <>
          <BentoCard username={username} displayName={displayName} avatarUrl={avatarUrl} review={review} />
          <div className="grid shrink-0 grid-cols-[1fr_auto] gap-2">
            <button type="button" onClick={handleShare} className="flex items-center justify-center gap-2 rounded-full bg-white py-3.5 font-bold text-[#111]">
              <Share2 className="h-4 w-4" aria-hidden="true" />
              {copied ? 'Link copied' : 'Share my year'}
            </button>
            <a href={imageUrl} download={`mypr-${username}-${year}.png`} className="flex items-center justify-center gap-2 rounded-full border border-white/40 px-5 py-3.5 font-bold">
              <Download className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">PNG</span>
            </a>
          </div>
        </>
      ),
    })
  }

  const [index, setIndex] = useState(0)
  const last = slides.length - 1
  const go = useCallback((step: number) => setIndex((i) => Math.min(last, Math.max(0, i + step))), [last])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') go(1)
      if (event.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  const slide = slides[index]
  const theme = THEME[slide.theme]
  const isShare = slide.key === 'share'

  // Hold to pause, quick tap on the left side goes back and on the right side goes forward
  const onPointerDown = () => {
    downAt.current = Date.now()
    setHeld(true)
  }
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    setHeld(false)
    if ((event.target as HTMLElement).closest('a,button')) return
    if (Date.now() - downAt.current > 250) return
    const { left, width } = event.currentTarget.getBoundingClientRect()
    go(event.clientX - left < width * 0.35 ? -1 : 1)
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#111] sm:p-6">
      <section
        aria-roledescription="carousel"
        aria-label={`${displayName}'s ${year} in review`}
        className={cn(
          'relative isolate flex h-dvh w-full flex-col overflow-hidden px-6 pb-6 pt-7 text-white transition-colors duration-500 sm:h-[min(92dvh,800px)] sm:w-[calc(min(92dvh,800px)_*_9_/_16)] sm:rounded-[28px]',
          theme.bg,
          held && 'story-paused'
        )}
      >
        <div aria-hidden="true" className={cn('animate-blob absolute -left-16 bottom-16 -z-10 h-64 w-64 rounded-full blur-[60px]', theme.glowA)} />
        <div aria-hidden="true" className={cn('animate-blob-delay-4 absolute -right-24 -top-16 -z-10 h-72 w-72 rounded-full blur-[60px]', theme.glowB)} />

        <div className="mb-5 flex gap-1" aria-hidden="true">
          {slides.map((s, i) => (
            <i key={s.key} className="relative h-[3px] flex-1 overflow-hidden rounded-sm bg-white/25">
              {i < index || (i === index && i === last) ? <b className="absolute inset-0 bg-white" /> : null}
              {i === index && i !== last ? <b key={index} onAnimationEnd={() => go(1)} className="story-fill absolute inset-0 bg-white" /> : null}
            </i>
          ))}
        </div>

        <Link href={`/${username}`} aria-label="Close and go to profile" className="absolute right-4 top-10 z-10 rounded-full p-1.5 text-white/70 hover:bg-white/15 hover:text-white">
          <X className="h-5 w-5" />
        </Link>

        <div
          key={slide.key}
          role="group"
          aria-roledescription="slide"
          aria-label={`${index + 1} of ${slides.length}`}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => setHeld(false)}
          onPointerLeave={() => setHeld(false)}
          className={cn('story-in flex min-h-0 flex-1 select-none flex-col', isShare ? 'gap-3' : 'justify-center')}
        >
          {slide.content}
        </div>

        <div className="mt-4 flex items-center justify-between text-[11px] text-white/60">
          <span className="font-mono">mypr.pro.bd</span>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => go(-1)} disabled={index === 0} aria-label="Previous slide" className="grid h-9 w-9 place-items-center rounded-full bg-white/15 disabled:opacity-40">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => go(1)} disabled={index === last} aria-label="Next slide" className="grid h-9 w-9 place-items-center rounded-full bg-white/15 disabled:opacity-40">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

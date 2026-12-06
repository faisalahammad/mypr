'use client'

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Download, Share2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MONTH_NAMES, WEEKDAY_NAMES, type YearReview, type YearReviewPRCard } from '@/lib/year-review-stats'

interface YearStoryProps {
  username: string
  displayName: string
  avatarUrl: string | null
  review: YearReview
  shareImageUrl: string
}

type Theme = 'blue' | 'purple' | 'green' | 'red'

const THEME: Record<Theme, { bg: string; accent: string; glowA: string; glowB: string; ticker: string }> = {
  blue: { bg: 'bg-[#1b2a8c]', accent: 'text-[#f8c847]', glowA: 'bg-[#ffaa50]/45', glowB: 'bg-[#5a8cff]/55', ticker: 'bg-[#f8c847] text-[#1b2a8c]' },
  purple: { bg: 'bg-[#2a1466]', accent: 'text-[#ff6fb1]', glowA: 'bg-[#ff5aa0]/45', glowB: 'bg-[#8c64ff]/55', ticker: 'bg-[#ff6fb1] text-[#2a1466]' },
  green: { bg: 'bg-[#0d3b2e]', accent: 'text-[#c8f560]', glowA: 'bg-[#c8ff5a]/35', glowB: 'bg-[#28c8a0]/45', ticker: 'bg-[#c8f560] text-[#0d3b2e]' },
  red: { bg: 'bg-[#5a1a10]', accent: 'text-[#f8c847]', glowA: 'bg-[#ffc850]/45', glowB: 'bg-[#ff5a3c]/50', ticker: 'bg-[#f8c847] text-[#5a1a10]' },
}

const fmt = (n: number) => n.toLocaleString('en-US')
const plural = (n: number, word: string) => `${fmt(n)} ${word}${n === 1 ? '' : 's'}`

function formatDay(isoDay: string, withWeekday = false) {
  return new Date(`${isoDay}T00:00:00Z`).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    ...(withWeekday ? { weekday: 'long' } : {}),
  })
}

/** Simple bar chart drawn with SVG so heights need no inline styles */
function Bars({ values, labels, highlight, highlightClass }: { values: number[]; labels: string[]; highlight: number; highlightClass: string }) {
  const max = Math.max(1, ...values)
  const width = 100 / values.length
  return (
    <div>
      <svg viewBox="0 0 100 60" preserveAspectRatio="none" className="h-36 w-full" aria-hidden="true">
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
              className={i === highlight ? highlightClass : 'fill-white/30'}
            />
          )
        })}
      </svg>
      <div className="mt-1.5 flex">
        {labels.map((label, i) => (
          <span key={i} className="flex-1 text-center text-[10px] text-white/60">
            {label}
          </span>
        ))}
      </div>
    </div>
  )
}

function Ticker({ text, theme }: { text: string; theme: Theme }) {
  return (
    <div aria-hidden="true" className={cn('-mx-10 my-4 -rotate-[5deg] overflow-hidden whitespace-nowrap py-2 text-[17px] font-extrabold', THEME[theme].ticker)}>
      {`${text} ✦ `.repeat(4)}
    </div>
  )
}

function PRCard({ pr, showLines = false }: { pr: YearReviewPRCard; showLines?: boolean }) {
  return (
    <a href={pr.url} target="_blank" rel="noopener noreferrer" className="block rounded-2xl border border-white/20 bg-black/25 p-3.5 hover:bg-black/35">
      <p className="mb-1.5 font-mono text-[11px] text-white/60">
        {pr.repo} #{pr.number}
      </p>
      <p className="text-base font-bold leading-tight">{pr.title}</p>
      {showLines ? (
        <p className="mt-2 font-mono text-xs">
          <span className="text-[#7dff9b]">+{fmt(pr.additions)}</span> <span className="text-[#ff8a8a]">−{fmt(pr.deletions)}</span>
        </p>
      ) : null}
    </a>
  )
}

const Eyebrow = ({ children, className }: { children: ReactNode; className?: string }) => (
  <p className={cn('text-xs uppercase tracking-[0.16em] text-white/70', className)}>{children}</p>
)

export function YearStory({ username, displayName, avatarUrl, review, shareImageUrl }: YearStoryProps) {
  const firstName = displayName.split(' ')[0]
  const { year } = review
  const [copied, setCopied] = useState(false)

  const handleShare = async () => {
    const shareUrl = window.location.href
    const text = `My ${year} in pull requests: ${fmt(review.total)} merged across ${plural(review.repos, 'repo')}.`
    if (navigator.share) {
      await navigator.share({ title: `${firstName}'s ${year} on MyPR`, text, url: shareUrl }).catch(() => undefined)
      return
    }
    await navigator.clipboard.writeText(`${text} ${shareUrl}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const slides: Array<{ key: string; theme: Theme; content: ReactNode }> = []

  slides.push({
    key: 'cover',
    theme: 'blue',
    content: (
      <>
        <div className="flex-1" />
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" width={84} height={84} className="h-21 w-21 rounded-3xl border-[3px] border-white object-cover" />
        ) : null}
        <Eyebrow className="mt-6">MyPR year in review</Eyebrow>
        <h1 className="mt-2 text-[38px] font-extrabold leading-none tracking-tight">
          {firstName}&apos;s {year},<br />
          <span className="text-[#f8c847]">merged.</span>
        </h1>
        <p className="mt-3 text-base leading-snug text-white/85">A year of pull requests, counted properly.</p>
        <div className="flex-1" />
      </>
    ),
  })

  if (review.total === 0) {
    slides.push({
      key: 'empty',
      theme: 'blue',
      content: (
        <>
          <div className="flex-1" />
          <Eyebrow>In {year}</Eyebrow>
          <p className="mt-3 text-[38px] font-extrabold leading-none">No merged PRs yet.</p>
          <p className="mt-3 text-base text-white/85">Once PRs are synced for {year}, this page fills in.</p>
          <Link href={`/${username}`} className="mt-6 rounded-full bg-white px-4 py-3 text-center font-bold text-[#111]">
            Back to profile
          </Link>
          <div className="flex-1" />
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
          <div className="flex-1" />
          <Eyebrow>In {year} you merged</Eyebrow>
          <p className="mt-3 text-[96px] font-extrabold leading-[0.9] tracking-tighter text-[#f8c847]">{fmt(review.total)}</p>
          <p className="text-[38px] font-extrabold leading-none">pull request{review.total === 1 ? '' : 's'}</p>
          <p className="mt-3.5 text-base text-white/85">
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
          <p className="mt-2.5 text-2xl font-bold leading-tight">
            {MONTH_NAMES[review.bestMonth]} was your peak:<br />
            <span className="text-[#f8c847]">{plural(best, 'PR')}</span>.
          </p>
          <div className="flex-1" />
          <Bars values={review.months} labels={MONTH_NAMES.map((m) => m[0])} highlight={review.bestMonth} highlightClass="fill-[#f8c847]" />
          <div className="flex-1" />
        </>
      ),
    })

    if (review.biggestDay) {
      slides.push({
        key: 'day',
        theme: 'purple',
        content: (
          <>
            <div className="flex-1" />
            <Eyebrow>Your biggest day</Eyebrow>
            <p className="mt-3 whitespace-pre-line text-[38px] font-extrabold leading-none">{formatDay(review.biggestDay.date, true).replace(', ', ',\n')}</p>
            <p className="mt-4 text-[96px] font-extrabold leading-[0.9] text-[#ff6fb1]">{review.biggestDay.count}</p>
            <p className="text-2xl font-bold">{review.biggestDay.count === 1 ? 'PR' : 'PRs'} merged in one day.</p>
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
          <p className="mt-2.5 text-2xl font-bold leading-tight">
            {WEEKDAY_NAMES[review.bestWeekday]} is your day.<br />
            <span className="text-[#ff6fb1]">{plural(review.weekdays[review.bestWeekday], 'PR')}</span> merged on {WEEKDAY_NAMES[review.bestWeekday]}s.
          </p>
          <div className="flex-1" />
          <Bars values={review.weekdays} labels={['M', 'T', 'W', 'T', 'F', 'S', 'S']} highlight={review.bestWeekday} highlightClass="fill-[#ff6fb1]" />
          <dl className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-white/10 p-2.5">
              <dt className="text-[10px] uppercase tracking-[0.12em] text-white/60">Longest streak</dt>
              <dd className="text-[22px] font-extrabold">{plural(review.longestStreak, 'day')}</dd>
            </div>
            <div className="rounded-2xl bg-white/10 p-2.5">
              <dt className="text-[10px] uppercase tracking-[0.12em] text-white/60">Active days</dt>
              <dd className="text-[22px] font-extrabold">{fmt(review.activeDays)}</dd>
            </div>
          </dl>
          <div className="flex-1" />
        </>
      ),
    })

    slides.push({
      key: 'repos',
      theme: 'green',
      content: (
        <>
          <Eyebrow>Where you shipped</Eyebrow>
          <p className="mt-2.5 text-[38px] font-extrabold leading-none">
            <span className="text-[#c8f560]">{fmt(review.repos)}</span> repo{review.repos === 1 ? '' : 's'}
            <br />across {plural(review.orgs, 'org')}
          </p>
          <ul className="mt-4">
            {review.topRepos.map((repo) => (
              <li key={repo.name} className="flex items-baseline justify-between border-b border-white/15 py-2 text-sm">
                <span className="font-mono">{repo.name}</span>
                <b className="text-xl font-extrabold text-[#c8f560]">{repo.count}</b>
              </li>
            ))}
          </ul>
          <div className="flex-1" />
          <Eyebrow className="mb-2">Top orgs</Eyebrow>
          <div>
            {review.topOrgs.map((org) => (
              <span key={org.name} className="mb-1.5 mr-1.5 inline-block rounded-full bg-white/15 px-2.5 py-1 text-xs">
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
            <div className="flex-1" />
            <Eyebrow>The ones GitHub missed</Eyebrow>
            <p className="mt-3 text-[96px] font-extrabold leading-[0.9] text-[#c8f560]">{review.landedInCore}</p>
            <p className="text-2xl font-bold">PR{review.landedInCore === 1 ? '' : 's'} landed in WordPress core through SVN.</p>
            <p className="mt-3 text-sm text-white/85">GitHub marks them &quot;closed&quot;. MyPR counts them as merged, because they are.</p>
            <div className="flex-1" />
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
          <p className="mt-3 text-[38px] font-extrabold leading-none text-[#7dff9b]">+{fmt(review.linesAdded)}</p>
          <p className="text-[38px] font-extrabold leading-none text-[#ff8a8a]">−{fmt(review.linesRemoved)}</p>
          <p className="mt-2.5 text-base text-white/85">lines changed in merged PRs.</p>
          <div className="flex-1" />
          {review.biggestPR ? (
            <>
              <Eyebrow className="mb-2">Your biggest PR</Eyebrow>
              <PRCard pr={review.biggestPR} showLines />
            </>
          ) : null}
          <div className="flex-1" />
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
            <div className="flex-1" />
            <Eyebrow>Where it all started</Eyebrow>
            <p className="mt-3 text-[38px] font-extrabold leading-none">{formatDay(first.mergedAt.slice(0, 10))}</p>
            <p className="mt-1.5 text-base text-white/85">Your first merged PR of {year}.</p>
            <div className="mt-4">
              <PRCard pr={first} />
            </div>
            {review.total > 1 ? <p className="mt-4 text-sm text-white/85">{fmt(review.total - 1)} more followed.</p> : null}
            <div className="flex-1" />
          </>
        ),
      })
    }

    slides.push({
      key: 'share',
      theme: 'blue',
      content: (
        <>
          <Eyebrow>Your card</Eyebrow>
          <p className="mt-2 text-2xl font-bold">My {year}, one image.</p>
          <div className="flex-1" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={shareImageUrl}
            alt={`${displayName}'s ${year} on MyPR: ${fmt(review.total)} merged pull requests`}
            width={1200}
            height={630}
            className="w-full rounded-xl"
          />
          <div className="flex-1" />
          <button type="button" onClick={handleShare} className="flex items-center justify-center gap-2 rounded-full bg-white py-3 font-bold text-[#111]">
            <Share2 className="h-4 w-4" aria-hidden="true" />
            {copied ? 'Link copied' : 'Share my year'}
          </button>
          <a
            href={shareImageUrl}
            download={`mypr-${username}-${year}.png`}
            className="mt-2 flex items-center justify-center gap-2 rounded-full border border-white/40 py-3 font-bold"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download PNG
          </a>
          <p className="mt-2.5 text-center font-mono text-[11px] text-white/60">
            Get yours at <Link href="/" className="underline">mypr.pro.bd</Link>
          </p>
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

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#111] p-0 sm:p-6">
      <section
        aria-roledescription="carousel"
        aria-label={`${displayName}'s ${year} in review`}
        className={cn(
          'relative isolate flex h-dvh w-full flex-col overflow-hidden px-[22px] pb-[22px] pt-[26px] text-white transition-colors sm:aspect-[9/16] sm:h-auto sm:max-h-[92dvh] sm:w-auto sm:rounded-[26px]',
          theme.bg
        )}
      >
        <div aria-hidden="true" className={cn('absolute -left-16 bottom-16 -z-10 h-56 w-56 rounded-full blur-[50px]', theme.glowA)} />
        <div aria-hidden="true" className={cn('absolute -right-24 -top-16 -z-10 h-64 w-64 rounded-full blur-[50px]', theme.glowB)} />

        <div className="mb-[22px] flex gap-1" aria-hidden="true">
          {slides.map((s, i) => (
            <i key={s.key} className={cn('h-[3px] flex-1 rounded-sm', i <= index ? 'bg-white' : 'bg-white/25')} />
          ))}
        </div>

        <Link href={`/${username}`} aria-label="Close and go to profile" className="absolute right-4 top-9 rounded-full p-1.5 text-white/70 hover:bg-white/15 hover:text-white">
          <X className="h-5 w-5" />
        </Link>

        <div
          key={slide.key}
          role="group"
          aria-roledescription="slide"
          aria-label={`${index + 1} of ${slides.length}`}
          className="flex flex-1 flex-col animate-in fade-in duration-300"
        >
          {slide.content}
        </div>

        <div className="mt-3 flex items-center justify-between text-[11px] text-white/60">
          <span className="font-mono">mypr.pro.bd</span>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => go(-1)} disabled={index === 0} aria-label="Previous slide" className="grid h-8 w-8 place-items-center rounded-full bg-white/15 disabled:opacity-40">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => go(1)} disabled={index === last} aria-label="Next slide" className="grid h-8 w-8 place-items-center rounded-full bg-white/15 disabled:opacity-40">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

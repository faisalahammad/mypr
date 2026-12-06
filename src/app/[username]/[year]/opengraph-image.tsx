import { ImageResponse } from 'next/og'
import { getYearReview, isReviewYear, MONTH_NAMES, WEEKDAY_NAMES } from '@/lib/year-review'

// next/og (Satori) only understands style objects, so this file is the one
// place in the app that uses inline styles.

export const alt = 'MyPR year in review card'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

type OgFont = { name: string; data: ArrayBuffer; weight: 400 | 800; style: 'normal' }

/** Inter 400 and 800; falls back to the default font if Google Fonts is down */
async function loadFonts(): Promise<OgFont[]> {
  try {
    const css = await (await fetch('https://fonts.googleapis.com/css2?family=Inter:wght@400;800', { cache: 'force-cache' })).text()
    const faces = Array.from(css.matchAll(/font-weight: (\d+);[^}]*?src: url\((.+?)\) format\('(?:truetype|opentype)'\)/g))
    return await Promise.all(
      faces.map(async ([, weight, url]) => ({
        name: 'Inter',
        data: await (await fetch(url, { cache: 'force-cache' })).arrayBuffer(),
        weight: (weight === '800' ? 800 : 400) as OgFont['weight'],
        style: 'normal' as const,
      }))
    )
  } catch {
    return []
  }
}

const fmt = (n: number) => n.toLocaleString('en-US')
const compact = (n: number) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n)

const HEAT = ['#1a2a1d', '#1f6b33', '#2fa84b', '#3ddc58', '#b6ff8a']
const heatLevel = (count: number) => (count >= 8 ? 4 : count >= 4 ? 3 : count >= 2 ? 2 : count >= 1 ? 1 : 0)

/** 7-row columns (Sun..Sat) for every week of the year; null pads days outside it */
function heatColumns(year: number, daily: Record<string, number>) {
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

function Tile({ bg, color = '#111', label, value, valueSize = 34 }: { bg: string; color?: string; label: string; value: string; valueSize?: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flex: 1, height: 128, borderRadius: 20, padding: 16, background: bg, color }}>
      <div style={{ display: 'flex', fontSize: 13, letterSpacing: 2 }}>{label}</div>
      <div style={{ display: 'flex', fontSize: valueSize, fontWeight: 800, letterSpacing: -1 }}>{value}</div>
    </div>
  )
}

export default async function Image({ params }: { params: Promise<{ username: string; year: string }> }) {
  const { username, year } = await params
  const page = isReviewYear(year) ? await getYearReview(username, Number(year)) : null

  if (!page) {
    return new ImageResponse(
      <div style={{ display: 'flex', width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', background: '#0a0a0a', color: '#fff', fontSize: 48 }}>
        MyPR year in review
      </div>,
      size
    )
  }

  const { review } = page
  const fonts = await loadFonts()
  const maxMonth = Math.max(1, ...review.months)
  const net = review.linesAdded - review.linesRemoved
  const linesTotal = Math.max(1, review.linesAdded + review.linesRemoved)
  const topRepo = review.topRepos[0]

  return new ImageResponse(
    <div style={{ display: 'flex', position: 'relative', width: '100%', height: '100%', background: '#0a0a0a', color: '#fff' }}>
      <div style={{ display: 'flex', position: 'absolute', right: -20, bottom: -90, fontSize: 380, fontWeight: 800, letterSpacing: -20, color: '#0f2516' }}>
        {String(review.year)}
      </div>
      <div style={{ display: 'flex', position: 'absolute', left: 56, top: 48, width: 1104, height: 550, borderRadius: 30, background: '#3ddc58' }} />

      <div style={{ display: 'flex', position: 'absolute', left: 40, top: 32, width: 1104, height: 550, gap: 20, padding: 26, borderRadius: 30, background: '#0d0d0d', border: '1.5px solid #2a2a2a' }}>
        {/* Left column */}
        <div style={{ display: 'flex', flexDirection: 'column', width: 400, gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            {page.avatarUrl ? (
              <img src={page.avatarUrl} width={86} height={86} alt="" style={{ borderRadius: 20 }} />
            ) : null}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', fontSize: 50, fontWeight: 800, letterSpacing: -1.5, lineHeight: 1 }}>My {review.year}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, fontSize: 18 }}>
                <span>@{page.username}</span>
                {review.landedInCore > 0 ? (
                  <span style={{ display: 'flex', background: '#fff', color: '#111', borderRadius: 99, padding: '3px 10px', fontSize: 14 }}>
                    {review.landedInCore} in WP core
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, borderRadius: 20, padding: 18, background: '#d4f53c', color: '#111' }}>
            <div style={{ display: 'flex', fontSize: 14, letterSpacing: 2 }}>MERGED PRS</div>
            <div style={{ display: 'flex', fontSize: 120, fontWeight: 800, letterSpacing: -5, lineHeight: 1, marginTop: 14 }}>{fmt(review.total)}</div>
            <div style={{ display: 'flex', flex: 1 }} />
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 5, height: 90 }}>
              {review.months.map((count, i) => (
                <div
                  key={i}
                  style={{ display: 'flex', flex: 1, height: Math.max(6, (count / maxMonth) * 90), borderRadius: 3, background: '#111', opacity: i === review.bestMonth ? 1 : 0.25 }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Right column */}
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 12 }}>
          <div style={{ display: 'flex', gap: 10 }}>
            <Tile bg="#ff5cb3" label="STREAK" value={`${review.longestStreak}d`} valueSize={44} />
            <Tile bg="#c9b6ff" label="BEST MONTH" value={MONTH_NAMES[review.bestMonth].slice(0, 3)} valueSize={44} />
            <Tile bg="#ff6a1f" label="BEST DAY" value={WEEKDAY_NAMES[review.bestWeekday].slice(0, 3)} valueSize={44} />
            <Tile bg="#2b3cff" color="#fff" label="REPOS" value={fmt(review.repos)} valueSize={44} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', border: '1.5px solid #fff', borderRadius: 16, padding: '12px 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 14, letterSpacing: 2 }}>
              <span>LINES</span>
              <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: 0 }}>{net >= 0 ? '+' : '−'}{compact(Math.abs(net))} net</span>
            </div>
            <div style={{ display: 'flex', height: 12, borderRadius: 6, overflow: 'hidden', marginTop: 8 }}>
              <div style={{ display: 'flex', width: `${(review.linesAdded / linesTotal) * 100}%`, background: '#3ddc58' }} />
              <div style={{ display: 'flex', flex: 1, background: '#ff4d5e' }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, marginTop: 6 }}>
              <span style={{ color: '#3ddc58' }}>+{fmt(review.linesAdded)}</span>
              <span style={{ color: '#ff4d5e' }}>−{fmt(review.linesRemoved)}</span>
            </div>
          </div>

          {topRepo ? (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1.5px solid #fff', borderRadius: 16, padding: '12px 16px' }}>
              <span style={{ fontSize: 14, letterSpacing: 2 }}>TOP REPO</span>
              <span style={{ fontSize: 24, fontWeight: 800 }}>{topRepo.name} · {topRepo.count}</span>
            </div>
          ) : null}

          <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'space-between' }}>
            {heatColumns(review.year, review.daily).map((column, c) => (
              <div key={c} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {column.map((count, r) => (
                  <div key={r} style={{ display: 'flex', width: 9, height: 9, borderRadius: 2, background: count === null ? 'transparent' : HEAT[heatLevel(count)] }} />
                ))}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 17, color: '#bbb' }}>
            <span>mypr.pro.bd/{page.username}</span>
            <span>{review.year}</span>
          </div>
        </div>
      </div>
    </div>,
    { ...size, fonts }
  )
}

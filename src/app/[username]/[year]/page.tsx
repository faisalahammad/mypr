import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { YearStory } from '@/components/year/YearStory'
import { getYearReview, isReviewYear } from '@/lib/year-review'

interface YearPageProps {
  params: Promise<{ username: string; year: string }>
}

export const dynamic = 'force-dynamic'

async function loadPage(params: YearPageProps['params']) {
  const { username, year } = await params
  if (!isReviewYear(year)) return null
  return getYearReview(username, Number(year))
}

export default async function YearInReviewPage({ params }: YearPageProps) {
  const page = await loadPage(params)
  if (!page) notFound()

  return (
    <YearStory
      username={page.username}
      displayName={page.displayName}
      avatarUrl={page.avatarUrl}
      review={page.review}
      shareImageUrl={`/${page.username}/${page.review.year}/opengraph-image`}
    />
  )
}

export async function generateMetadata({ params }: YearPageProps): Promise<Metadata> {
  const page = await loadPage(params)
  if (!page) return { title: 'Not found', robots: { index: false } }

  const { review, displayName, username } = page
  const title = `${displayName}'s ${review.year} in pull requests | MyPR`
  const description =
    review.total === 0
      ? `${displayName}'s ${review.year} year in review on MyPR.`
      : `${review.total.toLocaleString('en-US')} merged PRs across ${review.repos} repos, a ${review.longestStreak}-day streak${
          review.landedInCore ? `, and ${review.landedInCore} landed in WordPress core` : ''
        }. See ${displayName}'s ${review.year} on MyPR.`

  // The OG image comes from opengraph-image.tsx in this folder
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `/${username}/${review.year}` },
    openGraph: { title, description, type: 'profile', url: `/${username}/${review.year}` },
    twitter: { card: 'summary_large_image', title, description },
  }
}

import type { MetadataRoute } from 'next'
import { createSupabaseServiceClient } from '@/lib/supabase'
import { getReviewYear } from '@/lib/year-review-stats'

const SITE_URL = 'https://mypr.pro.bd'

// Render on request: the build has no database access (preview env has no Supabase vars)
export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { data } = await createSupabaseServiceClient()
    .from('profiles')
    .select('github_username')
    .order('github_username')

  const profiles = (data ?? []) as Array<{ github_username: string }>
  const year = getReviewYear()

  return [
    { url: SITE_URL, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/explore`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${SITE_URL}/about`, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${SITE_URL}/changelog`, changeFrequency: 'weekly', priority: 0.4 },
    ...profiles.map((profile) => ({
      url: `${SITE_URL}/${profile.github_username}`,
      changeFrequency: 'daily' as const,
      priority: 0.7,
    })),
    ...profiles.map((profile) => ({
      url: `${SITE_URL}/${profile.github_username}/${year}`,
      changeFrequency: 'weekly' as const,
      priority: 0.5,
    })),
  ]
}

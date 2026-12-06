import type { MetadataRoute } from 'next'
import { createSupabaseServiceClient } from '@/lib/supabase'

const SITE_URL = 'https://mypr.pro.bd'

// Rebuild at most once an hour; new profiles show up on the next rebuild
export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { data } = await createSupabaseServiceClient()
    .from('profiles')
    .select('github_username')
    .order('github_username')

  const profiles = (data ?? []) as Array<{ github_username: string }>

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
  ]
}

import { unstable_cache } from 'next/cache'
import { createSupabaseServiceClient } from '@/lib/supabase'

export interface SiteStats {
  pullRequests: number
  developers: number
  landedInCore: number
}

async function loadSiteStats(): Promise<SiteStats> {
  const supabase = createSupabaseServiceClient()
  const [prs, developers, core] = await Promise.all([
    supabase.from('pull_requests').select('id', { count: 'exact', head: true }),
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase
      .from('pull_requests')
      .select('id', { count: 'exact', head: true })
      .eq('merged_via', 'upstream_changeset'),
  ])

  return {
    pullRequests: prs.count ?? 0,
    developers: developers.count ?? 0,
    landedInCore: core.count ?? 0,
  }
}

/** Real totals for the homepage, cached for an hour. */
export const getSiteStats = unstable_cache(loadSiteStats, ['site-stats'], { revalidate: 3600 })

const syncUserPRs = jest.fn()
let lastSyncedAt: string | null = null

// jest.setup replaces Request/Response for jsdom, so stub NextResponse.json
jest.mock('next/server', () => ({
  NextResponse: {
    json: (body: unknown, init?: { status?: number; headers?: Record<string, string> }) => ({
      status: init?.status ?? 200,
      body,
      headers: new Headers(init?.headers),
    }),
  },
}))
jest.mock('@/lib/sync-user', () => ({ syncUserPRs: (...args: unknown[]) => syncUserPRs(...args) }))
jest.mock('@/lib/supabase', () => {
  const chain = (table: string) => ({
    select: () => ({
      eq: () => ({
        maybeSingle: async () => ({ data: table === 'sync_metadata' && lastSyncedAt ? { updated_at: lastSyncedAt } : null }),
        single: async () => ({ data: { github_username: 'alice', github_access_token: 'token' }, error: null }),
      }),
    }),
  })
  return {
    createSupabaseRouteHandlerClient: jest.fn(),
    getVerifiedSession: jest.fn().mockResolvedValue({ data: { session: { user: { id: 'user-1' } } }, error: null }),
    createSupabaseServiceClient: () => ({ from: chain }),
  }
})

import type { NextRequest } from 'next/server'
import { POST } from '@/app/api/sync-prs/route'

// The route only reads headers; jest.setup replaces Request, so a stub is enough
const request = () => ({ headers: new Headers() }) as unknown as NextRequest

describe('POST /api/sync-prs cooldown', () => {
  beforeEach(() => {
    syncUserPRs.mockReset().mockResolvedValue({ synced: 0, repos_found: 1 })
  })

  it('returns 429 when the user synced less than a minute ago', async () => {
    lastSyncedAt = new Date(Date.now() - 10_000).toISOString()
    const response = await POST(request())

    expect(response.status).toBe(429)
    expect(response.headers.get('Retry-After')).toBe('50')
    expect(syncUserPRs).not.toHaveBeenCalled()
  })

  it('syncs when the last sync is older than a minute', async () => {
    lastSyncedAt = new Date(Date.now() - 120_000).toISOString()
    const response = await POST(request())

    expect(response.status).toBe(200)
    expect(syncUserPRs).toHaveBeenCalledTimes(1)
  })
})

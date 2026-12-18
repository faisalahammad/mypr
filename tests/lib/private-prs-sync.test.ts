/**
 * Private PRs must never reach the public tables, and only sync for users who
 * opted in. Public sync behaviour stays the same.
 */

const mockSearch = jest.fn()
const upserts: Array<{ table: string; rows: unknown }> = []
let privateEnabled = false

jest.mock('octokit', () => ({ Octokit: jest.fn() }))

jest.mock('next/cache', () => ({ revalidatePath: jest.fn(), revalidateTag: jest.fn() }))

jest.mock('@/lib/github', () => ({
  ...jest.requireActual('@/lib/github'),
  searchMergedPRs: (...args: unknown[]) => mockSearch(...args),
}))

jest.mock('@/lib/supabase', () => ({
  createSupabaseServiceClient: () => ({
    from: (table: string) => {
      const builder: Record<string, unknown> = {}
      const chain = () => builder
      Object.assign(builder, {
        select: chain,
        eq: chain,
        in: chain,
        delete: chain,
        update: chain,
        upsert: (rows: unknown) => {
          upserts.push({ table, rows })
          return Promise.resolve({ error: null })
        },
        maybeSingle: () =>
          Promise.resolve({ data: table === 'sync_metadata' ? { private_sync_enabled: privateEnabled } : null, error: null }),
        then: (resolve: (value: unknown) => void) => resolve({ data: [], error: null, count: 0 }),
      })
      return builder
    },
  }),
}))

import { syncUserPRs } from '@/lib/sync-user'

const profile = { id: 'u1', github_username: 'octocat', github_access_token: 'tok' }

const repo = (name: string) => ({
  repo_full_name: name,
  description: null,
  owner_avatar_url: null,
  prs: [{
    pr_number: 1, title: 'T', body: null, html_url: 'u', merged_at: '2026-10-01T00:00:00Z',
    repo_full_name: name, additions: 1, deletions: 1, commits: 1,
  }],
})

beforeEach(() => {
  upserts.length = 0
  mockSearch.mockReset()
  privateEnabled = false
  mockSearch.mockImplementation(async (...args: unknown[]) =>
    args[4] === 'private' ? [repo('acme/secret')] : [repo('acme/open')]
  )
})

const tablesWritten = () => upserts.map((u) => u.table)

describe('syncUserPRs private split', () => {
  it('does not search private repos when the user has not opted in', async () => {
    await syncUserPRs(profile)

    expect(mockSearch.mock.calls.map((c) => c[4])).not.toContain('private')
    expect(tablesWritten()).not.toContain('private_pull_requests')
  })

  it('stores private PRs only in private_pull_requests when opted in', async () => {
    privateEnabled = true
    await syncUserPRs(profile)

    const privateWrite = upserts.find((u) => u.table === 'private_pull_requests')
    expect(privateWrite).toBeDefined()
    expect(JSON.stringify(privateWrite?.rows)).toContain('acme/secret')

    const publicWrites = upserts.filter((u) => u.table === 'pull_requests' || u.table === 'repositories')
    expect(JSON.stringify(publicWrites)).not.toContain('acme/secret')
    expect(JSON.stringify(publicWrites)).toContain('acme/open')
  })

  it('keeps the public result when the private sync fails', async () => {
    privateEnabled = true
    mockSearch.mockImplementation(async (...args: unknown[]) => {
      if (args[4] === 'private') throw new Error('boom')
      return [repo('acme/open')]
    })
    jest.spyOn(console, 'error').mockImplementation(() => undefined)

    const result = await syncUserPRs(profile)

    expect(result.error).toBeUndefined()
    expect(result.synced).toBe(1)
  })
})

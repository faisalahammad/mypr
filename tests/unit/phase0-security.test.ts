jest.mock('next/headers', () => ({ cookies: jest.fn() }))
jest.mock('next/navigation', () => ({ redirect: jest.fn() }))

import { getVerifiedSession } from '@/lib/supabase'
import { safePullRequestUrl } from '@/lib/utils'

type AuthStub = Parameters<typeof getVerifiedSession>[0]

function stubAuth(sub: string | null, sessionUserId: string | null): AuthStub {
  return {
    auth: {
      getClaims: jest.fn().mockResolvedValue({
        data: sub ? { claims: { sub } } : null,
        error: null,
      }),
      getSession: jest.fn().mockResolvedValue({
        data: { session: sessionUserId ? { user: { id: sessionUserId } } : null },
        error: null,
      }),
    },
  } as unknown as AuthStub
}

describe('getVerifiedSession', () => {
  it('returns the session when the JWT verifies for the same user', async () => {
    const { data } = await getVerifiedSession(stubAuth('user-1', 'user-1'))
    expect(data.session?.user.id).toBe('user-1')
  })

  it('returns no session when the JWT does not verify', async () => {
    const { data } = await getVerifiedSession(stubAuth(null, 'user-1'))
    expect(data.session).toBeNull()
  })

  it('returns no session when the cookie user does not match the verified user', async () => {
    const { data } = await getVerifiedSession(stubAuth('user-1', 'someone-else'))
    expect(data.session).toBeNull()
  })
})

describe('safePullRequestUrl', () => {
  it('keeps github.com pull request links', () => {
    expect(safePullRequestUrl('https://github.com/a/b/pull/1', 'a/b', 1)).toBe('https://github.com/a/b/pull/1')
  })

  it('rebuilds any other link from repo and number', () => {
    expect(safePullRequestUrl('https://evil.example/phish', 'a/b', 7)).toBe('https://github.com/a/b/pull/7')
    expect(safePullRequestUrl('javascript:alert(1)', 'a/b', 7)).toBe('https://github.com/a/b/pull/7')
  })
})

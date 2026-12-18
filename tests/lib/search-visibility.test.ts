const mockRequest = jest.fn()

jest.mock('octokit', () => ({
  Octokit: jest.fn().mockImplementation(() => ({ request: mockRequest })),
}))

import { searchMergedPRs } from '@/lib/github'

beforeEach(() => {
  mockRequest.mockReset()
  mockRequest.mockResolvedValue({ data: { items: [] } })
})

const queries = () =>
  mockRequest.mock.calls.filter(([route]) => route === 'GET /search/issues').map(([, params]) => params.q as string)

describe('searchMergedPRs visibility', () => {
  it('only searches public repos by default', async () => {
    await searchMergedPRs('token', 'octocat')
    const mergedQueries = queries().filter((q) => q.includes('is:merged'))
    expect(mergedQueries.length).toBeGreaterThan(0)
    expect(mergedQueries.every((q) => q.includes('is:public'))).toBe(true)
    expect(queries().some((q) => q.includes('is:private'))).toBe(false)
  })

  it('searches private repos only, and skips upstream mirror lookups', async () => {
    await searchMergedPRs('token', 'octocat', new Set(), undefined, 'private')
    expect(queries()).toEqual(['type:pr author:octocat is:merged is:private'])
  })
})

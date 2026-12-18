/**
 * searchMergedPRs searches a user's whole merged-PR history and must skip PRs the
 * caller already has cached, so each sync only fetches details for new PRs
 * instead of every PR ever merged.
 */

const mockRequest = jest.fn()

jest.mock('octokit', () => ({
  Octokit: jest.fn().mockImplementation(() => ({ request: mockRequest })),
}))

import { getPRKey, searchMergedPRs } from '@/lib/github'

const DETAIL_ROUTE = 'GET /repos/{owner}/{repo}/pulls/{pull_number}'

const searchItem = (repo: string, number: number) => ({
  number,
  title: `PR ${number}`,
  body: null,
  html_url: `https://github.com/${repo}/pull/${number}`,
  pull_request: { merged_at: '2026-10-01T00:00:00Z' },
  repository_url: `https://api.github.com/repos/${repo}`,
  state: 'closed',
  created_at: '2026-09-01T00:00:00Z',
  user: { login: 'octocat', avatar_url: '' },
})

beforeEach(() => {
  mockRequest.mockReset()
  mockRequest.mockImplementation(async (route: string) => {
    if (route === 'GET /search/issues') {
      return { data: { items: [searchItem('a/one', 1), searchItem('a/one', 2), searchItem('b/two', 3)] } }
    }
    if (route === DETAIL_ROUTE) {
      return { data: { additions: 1, deletions: 2, commits: 3 } }
    }
    return { data: { description: null, owner: { avatar_url: null } } }
  })
})

const detailCalls = () => mockRequest.mock.calls.filter(([route]) => route === DETAIL_ROUTE)

describe('searchMergedPRs', () => {
  it('fetches every merged PR when nothing is cached', async () => {
    const repos = await searchMergedPRs('token', 'octocat')

    expect(repos.map((r) => r.repo_full_name).sort()).toEqual(['a/one', 'b/two'])
    expect(detailCalls()).toHaveLength(3)
  })

  it('searches the whole history with no date window', async () => {
    await searchMergedPRs('token', 'octocat')

    const searchCall = mockRequest.mock.calls.find(([route]) => route === 'GET /search/issues')
    expect(searchCall?.[1].q).toBe('type:pr author:octocat is:merged is:public')
  })

  it('skips cached PRs and drops repos with nothing new', async () => {
    const cached = new Set([getPRKey('a/one', 1), getPRKey('b/two', 3)])

    const repos = await searchMergedPRs('token', 'octocat', cached)

    expect(repos).toHaveLength(1)
    expect(repos[0].repo_full_name).toBe('a/one')
    expect(repos[0].prs.map((pr) => pr.pr_number)).toEqual([2])
    expect(detailCalls()).toHaveLength(1)
  })

  it('reports search and detail progress', async () => {
    const events: unknown[] = []

    await searchMergedPRs('token', 'octocat', new Set(), (event) => events.push(event))

    expect(events).toEqual([
      { stage: 'searching' },
      { stage: 'details', done: 3, total: 3 },
    ])
  })

  it('searches older PRs again after the 1000-result search cap', async () => {
    // First query returns 10 full pages; the next window returns one older PR
    mockRequest.mockImplementation(async (route: string, params: { q: string; page: number }) => {
      if (route === 'GET /search/issues') {
        if (params.q.includes('created:<')) {
          return { data: { items: [{ ...searchItem('old/repo', 1), created_at: '2015-01-01T00:00:00Z' }] } }
        }
        const items = Array.from({ length: 100 }, (_, i) => ({
          ...searchItem('new/repo', params.page * 1000 + i),
          created_at: `2026-0${(10 - params.page) % 9 + 1}-01T00:00:00Z`,
        }))
        return { data: { items } }
      }
      if (route === DETAIL_ROUTE) return { data: { additions: 0, deletions: 0, commits: 0 } }
      return { data: { description: null, owner: { avatar_url: null } } }
    })

    const repos = await searchMergedPRs('token', 'octocat')

    const searchQueries = mockRequest.mock.calls
      .filter(([route]) => route === 'GET /search/issues')
      .map(([, params]) => params.q as string)
      .filter((q) => !q.includes('is:unmerged')) // upstream-landed lookup is covered in upstream-landed-prs.test.ts
    expect(searchQueries).toHaveLength(11)
    expect(searchQueries[10]).toMatch(/created:</)
    expect(repos.map((r) => r.repo_full_name).sort()).toEqual(['new/repo', 'old/repo'])
  })
})

/**
 * WordPress core PRs are closed (never merged) on GitHub once a committer lands them in SVN.
 * searchMergedPRs must count those as merged, using the changeset link in a maintainer
 * comment first and a commit message that references the PR second.
 */

const mockRequest = jest.fn()

jest.mock('octokit', () => ({
  Octokit: jest.fn().mockImplementation(() => ({ request: mockRequest })),
}))

import { searchMergedPRs } from '@/lib/github'

const MIRROR = 'WordPress/wordpress-develop'
const COMMENTS_ROUTE = 'GET /repos/{owner}/{repo}/issues/{issue_number}/comments'

const closedItem = (number: number) => ({
  number,
  title: `PR ${number}`,
  body: null,
  html_url: `https://github.com/${MIRROR}/pull/${number}`,
  pull_request: { merged_at: null },
  repository_url: `https://api.github.com/repos/${MIRROR}`,
  state: 'closed',
  created_at: '2026-09-01T00:00:00Z',
  user: { login: 'octocat', avatar_url: '' },
})

const comment = (body: string, author_association: string) => ({
  body,
  author_association,
  created_at: '2026-11-20T16:55:05Z',
})

let comments: Record<number, unknown[]>
let commits: Array<{ html_url: string; commit: { message: string; committer: { date: string } } }>

beforeEach(() => {
  mockRequest.mockReset()
  comments = {}
  commits = []
  mockRequest.mockImplementation(async (route: string, params: { q?: string; issue_number?: number }) => {
    if (route === 'GET /search/issues') {
      const items = params.q?.includes('is:unmerged') ? [closedItem(1), closedItem(2), closedItem(3)] : []
      return { data: { items } }
    }
    if (route === COMMENTS_ROUTE) return { data: comments[params.issue_number!] ?? [] }
    if (route === 'GET /search/commits') return { data: { items: commits } }
    if (route === 'GET /repos/{owner}/{repo}/pulls/{pull_number}') {
      return { data: { additions: 4, deletions: 5, commits: 1 } }
    }
    return { data: { description: null, owner: { avatar_url: null } } }
  })
})

describe('upstream landed PRs', () => {
  it('counts a PR as merged when a maintainer comment links the changeset', async () => {
    comments[1] = [comment('PR #1 landed in https://core.trac.wordpress.org/changeset/65731', 'MEMBER')]

    const repos = await searchMergedPRs('token', 'octocat')

    expect(repos).toHaveLength(1)
    expect(repos[0].prs).toEqual([
      expect.objectContaining({
        pr_number: 1,
        merged_at: '2026-11-20T16:55:05Z',
        merged_via: 'upstream_changeset',
        upstream_ref: 'https://core.trac.wordpress.org/changeset/65731',
        additions: 4,
      }),
    ])
  })

  it('ignores changeset links from people without write access', async () => {
    comments[1] = [comment('see https://core.trac.wordpress.org/changeset/1', 'NONE')]

    expect(await searchMergedPRs('token', 'octocat')).toEqual([])
  })

  it('falls back to a commit message that references the PR', async () => {
    commits = [
      {
        html_url: 'https://github.com/x/commit/abc',
        commit: {
          message: `Tests: add coverage.\n\nMerges https://github.com/${MIRROR}/pull/2 to /trunk.\nBuilt from https://develop.svn.wordpress.org/trunk@65800`,
          committer: { date: '2026-10-02T00:00:00Z' },
        },
      },
    ]

    const [repo] = await searchMergedPRs('token', 'octocat')

    expect(repo.prs).toEqual([
      expect.objectContaining({
        pr_number: 2,
        merged_at: '2026-10-02T00:00:00Z',
        upstream_ref: 'https://core.trac.wordpress.org/changeset/65800',
      }),
    ])
  })

  it('does not match a commit that references a longer PR number', async () => {
    commits = [
      {
        html_url: 'https://github.com/x/commit/abc',
        commit: {
          message: `Merges https://github.com/${MIRROR}/pull/21 to /trunk.`,
          committer: { date: '2026-10-02T00:00:00Z' },
        },
      },
    ]

    const repos = await searchMergedPRs('token', 'octocat')

    expect(repos).toEqual([])
  })
})

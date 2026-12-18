import { Octokit } from 'octokit'

// Types for GitHub API responses
export interface GitHubUser {
  id: number
  login: string
  avatar_url: string
  name: string | null
  bio: string | null
  public_repos: number
}

export interface GitHubRepo {
  id: number
  name: string
  full_name: string
  description: string | null
  language: string | null
  stargazers_count: number
  visibility: string
  updated_at: string
  is_active?: boolean
  pr_count?: number
}

// Represents a PR returned from GitHub's search API
export interface GitHubSearchPR {
  number: number
  title: string
  body: string | null
  html_url: string
  pull_request: {
    merged_at: string | null
  }
  repository_url: string
  state: string
  created_at: string
  user: {
    login: string
    avatar_url: string
  }
}

export interface GitHubPRListItem {
  id: number
  number: number
  title: string
  body: string | null
  html_url: string
  merged_at: string | null
  additions?: number
  deletions?: number
  commits?: number
  user: {
    login: string
    avatar_url: string
  }
  base: {
    repo: {
      full_name: string
    }
  }
}

export interface GitHubPR extends GitHubPRListItem {
  additions: number
  deletions: number
  commits: number
}

interface GitHubPRDetail {
  additions?: number
  deletions?: number
  commits?: number
}

// Create authenticated Octokit instance
export const createOctokit = (accessToken: string) => {
  return new Octokit({
    auth: accessToken
  })
}

// Fetch authenticated user
export const getGitHubUser = async (accessToken: string): Promise<GitHubUser> => {
  const octokit = createOctokit(accessToken)
  const { data } = await octokit.request('GET /user', {
    headers: {
      'X-GitHub-Api-Version': '2022-11-28'
    }
  })
  return data as GitHubUser
}

// Fetch user's public repositories
export const getUserRepos = async (
  accessToken: string,
  username: string
): Promise<GitHubRepo[]> => {
  const octokit = createOctokit(accessToken)
  const { data } = await octokit.request('GET /users/{username}/repos', {
    username,
    type: 'all' as const,
    sort: 'updated',
    per_page: 100,
    headers: {
      'X-GitHub-Api-Version': '2022-11-28'
    }
  })
  return data as GitHubRepo[]
}

// Fetch merged pull requests for a repository
export const getMergedPRs = async (
  accessToken: string,
  repoFullName: string,
  username: string
): Promise<GitHubPR[]> => {
  const octokit = createOctokit(accessToken)
  const [owner, repo] = repoFullName.split('/')

  const { data } = await octokit.request('GET /repos/{owner}/{repo}/pulls', {
    owner,
    repo,
    state: 'closed',
    sort: 'updated',
    direction: 'desc',
    per_page: 100,
    headers: {
      'X-GitHub-Api-Version': '2022-11-28'
    }
  })

  // Filter for merged PRs by this user
  const mergedPRs = (data as GitHubPRListItem[]).filter(
    pr => pr.merged_at && pr.user.login === username
  )

  // Ensure all PRs have the required fields (set defaults if missing)
  return mergedPRs.map(pr => ({
    ...pr,
    additions: pr.additions ?? 0,
    deletions: pr.deletions ?? 0,
    commits: pr.commits ?? 0
  })) as GitHubPR[]
}

// Fetch PR body summary (first 150 characters)
export const getPRSummary = (body: string | null): string => {
  if (!body) return ''
  return body.substring(0, 150) + (body.length > 150 ? '...' : '')
}

// Fetch all merged PRs across multiple repositories (used for legacy/fallback)
export const getAllMergedPRs = async (
  accessToken: string,
  repos: string[],
  username: string
): Promise<GitHubPR[]> => {
  const allPRs: GitHubPR[] = []

  for (const repoFullName of repos) {
    try {
      const prs = await getMergedPRs(accessToken, repoFullName, username)
      allPRs.push(...prs)
    } catch (error) {
      console.error(`Error fetching PRs for ${repoFullName}:`, error)
      // Continue with other repos even if one fails
    }
  }

  // Sort by merged date descending
  return allPRs.sort((a, b) =>
    new Date(b.merged_at!).getTime() - new Date(a.merged_at!).getTime()
  )
}

/**
 * Search for PRs that the user authored and that were merged.
 * Uses GitHub's Search API — much more efficient than iterating over repos.
 * Returns structured PR data grouped by repository.
 */
export interface MergedPR {
  pr_number: number
  title: string
  body: string | null
  html_url: string
  merged_at: string
  repo_full_name: string
  additions: number
  deletions: number
  commits: number
  /** Set for PRs that landed outside GitHub (e.g. WordPress core via SVN) */
  merged_via?: 'upstream_changeset'
  upstream_ref?: string
}

export interface RepoWithPRs {
  repo_full_name: string
  description: string | null
  owner_avatar_url: string | null
  prs: MergedPR[]
}

// Identifies a PR across repos, e.g. "owner/repo#123"
export const getPRKey = (repoFullName: string, prNumber: number) => `${repoFullName}#${prNumber}`

// Repos that mirror an SVN upstream: PRs there are closed, never merged, once a committer lands them
export const UPSTREAM_MIRROR_REPOS = ['WordPress/wordpress-develop']

interface UpstreamLanding {
  merged_at: string
  upstream_ref: string
}

const CHANGESET_URL_RE = /https:\/\/core\.trac\.wordpress\.org\/changeset\/(\d+)/
const MAINTAINER_ASSOCIATIONS = new Set(['OWNER', 'MEMBER', 'COLLABORATOR'])

const changesetUrl = (rev: string) => `https://core.trac.wordpress.org/changeset/${rev}`

// Tier 1: a maintainer's comment on the PR links the changeset it landed in
const findLandingInComments = async (
  octokit: Octokit,
  owner: string,
  repo: string,
  prNumber: number
): Promise<UpstreamLanding | null> => {
  const { data } = await octokit.request('GET /repos/{owner}/{repo}/issues/{issue_number}/comments', {
    owner,
    repo,
    issue_number: prNumber,
    per_page: 100,
    headers: { 'X-GitHub-Api-Version': '2022-11-28' }
  })
  const comments = data as Array<{ body?: string; created_at: string; author_association: string }>
  for (const comment of comments) {
    if (!MAINTAINER_ASSOCIATIONS.has(comment.author_association)) continue
    const match = comment.body?.match(CHANGESET_URL_RE)
    if (match) return { merged_at: comment.created_at, upstream_ref: changesetUrl(match[1]) }
  }
  return null
}

// Tier 2: a commit message in the mirror references the PR URL ("Merges .../pull/N to /trunk")
const findLandingInCommits = async (
  octokit: Octokit,
  owner: string,
  repo: string,
  prNumber: number
): Promise<UpstreamLanding | null> => {
  const { data } = await octokit.request('GET /search/commits', {
    q: `repo:${owner}/${repo} "pull/${prNumber}"`,
    per_page: 10,
    headers: { 'X-GitHub-Api-Version': '2022-11-28' }
  })
  const items = (data as { items?: Array<{
    html_url: string
    commit: { message: string; committer?: { date?: string } | null }
  }> }).items ?? []
  const prUrlRe = new RegExp(`/${owner}/${repo}/pull/${prNumber}(?!\\d)`, 'i')
  for (const item of items) {
    if (!prUrlRe.test(item.commit.message)) continue
    const date = item.commit.committer?.date
    if (!date) continue
    const rev = item.commit.message.match(/(?:trunk|branches\/[^@\s]+)@(\d+)/)?.[1]
    return { merged_at: date, upstream_ref: rev ? changesetUrl(rev) : item.html_url }
  }
  return null
}

// Never throws: a failed lookup just leaves the PR as closed
const findUpstreamLanding = async (
  octokit: Octokit,
  repoFullName: string,
  prNumber: number
): Promise<UpstreamLanding | null> => {
  const [owner, repo] = repoFullName.split('/')
  try {
    const fromComment = await findLandingInComments(octokit, owner, repo, prNumber)
    if (fromComment) return fromComment
  } catch {
    // fall through to the commit search
  }
  try {
    return await findLandingInCommits(octokit, owner, repo, prNumber)
  } catch {
    return null
  }
}

// Closed-but-unmerged PRs by the user in mirror repos that were not cached yet
const searchUpstreamLandedPRs = async (
  octokit: Octokit,
  username: string,
  skipPRs: ReadonlySet<string>
): Promise<Array<{ item: GitHubSearchPR; landing: UpstreamLanding }>> => {
  const found: Array<{ item: GitHubSearchPR; landing: UpstreamLanding }> = []
  for (const mirror of UPSTREAM_MIRROR_REPOS) {
    // ponytail: first 100 closed PRs per mirror only, raise if a user has more
    const { data } = await octokit.request('GET /search/issues', {
      q: `type:pr author:${username} is:closed is:unmerged repo:${mirror}`,
      sort: 'created',
      order: 'desc',
      per_page: 100,
      headers: { 'X-GitHub-Api-Version': '2022-11-28' }
    })
    const items = (data.items as GitHubSearchPR[]).filter(
      (item) => !item.pull_request?.merged_at && !skipPRs.has(getPRKey(mirror, item.number))
    )
    for (const item of items) {
      const landing = await findUpstreamLanding(octokit, mirror, item.number)
      if (landing) found.push({ item, landing })
    }
  }
  return found
}

/**
 * PRs whose getPRKey is in skipPRs are left out before their details are
 * fetched, and repos with no remaining PRs are dropped from the result.
 */
export type SyncProgressEvent =
  | { stage: 'searching' }
  | { stage: 'details'; done: number; total: number }
  | { stage: 'saving'; repo: string; prs: number; done: number; total: number }

export type SyncProgressHandler = (event: SyncProgressEvent) => void

export type PRVisibility = 'public' | 'private'

export const searchMergedPRs = async (
  accessToken: string,
  username: string,
  skipPRs: ReadonlySet<string> = new Set(),
  onProgress?: SyncProgressHandler,
  // 'public' keeps private-repo PRs out of the public tables even if the token can see them
  visibility: PRVisibility = 'public'
): Promise<RepoWithPRs[]> => {
  const octokit = createOctokit(accessToken)

  // Every PR the user authored and merged, no date window
  const baseQuery = `type:pr author:${username} is:merged is:${visibility}`

  onProgress?.({ stage: 'searching' })

  const allItems: GitHubSearchPR[] = []
  const seen = new Set<string>()
  const perPage = 100
  // GitHub search returns at most 1000 results per query, so once a query is
  // exhausted we search again for PRs created before the oldest one seen
  const MAX_SEARCH_PAGES = 10
  let createdBefore: string | null = null

  while (true) {
    const q: string = createdBefore ? `${baseQuery} created:<${createdBefore}` : baseQuery
    let oldestCreatedAt: string | null = null
    let hitCap = false

    for (let page = 1; page <= MAX_SEARCH_PAGES; page++) {
      const { data } = await octokit.request('GET /search/issues', {
        q,
        sort: 'created',
        order: 'desc',
        per_page: perPage,
        page,
        headers: { 'X-GitHub-Api-Version': '2022-11-28' }
      })

      const items = data.items as GitHubSearchPR[]
      for (const item of items) {
        const key = `${item.repository_url}#${item.number}`
        if (seen.has(key)) continue
        seen.add(key)
        allItems.push(item)
      }
      if (items.length > 0) oldestCreatedAt = items[items.length - 1].created_at

      if (items.length < perPage) break
      if (page === MAX_SEARCH_PAGES) hitCap = true
    }

    if (!hitCap || !oldestCreatedAt || oldestCreatedAt === createdBefore) break
    createdBefore = oldestCreatedAt
  }

  // Extract repo full name from repository_url
  // e.g. https://api.github.com/repos/owner/repo → owner/repo
  const extractRepoName = (url: string) => url.replace('https://api.github.com/repos/', '')

  // Filter to only truly merged PRs (search returns closed too sometimes)
  // that the caller doesn't already have
  const mergedItems = allItems.filter(item =>
    item.pull_request?.merged_at &&
    !skipPRs.has(getPRKey(extractRepoName(item.repository_url), item.number))
  )

  // PRs closed on GitHub but landed upstream count as merged on their landing date
  const upstreamRefs = new Map<string, string>()
  try {
    // Mirror repos are public, so upstream detection only belongs to the public sync
    const landed = visibility === 'public' ? await searchUpstreamLandedPRs(octokit, username, skipPRs) : []
    for (const { item, landing } of landed) {
      const repoName = extractRepoName(item.repository_url)
      upstreamRefs.set(getPRKey(repoName, item.number), landing.upstream_ref)
      mergedItems.push({ ...item, pull_request: { merged_at: landing.merged_at } })
    }
  } catch {
    // upstream detection is best effort, the GitHub-merged PRs still sync
  }
  const upstreamFields = (repoFullName: string, prNumber: number) => {
    const upstream_ref = upstreamRefs.get(getPRKey(repoFullName, prNumber))
    return upstream_ref ? { merged_via: 'upstream_changeset' as const, upstream_ref } : {}
  }

  // Fetch PR details (additions/deletions/commits) in parallel batches
  // We batch to avoid flooding the API
  const BATCH_SIZE = 10
  const detailedPRs: MergedPR[] = []

  for (let i = 0; i < mergedItems.length; i += BATCH_SIZE) {
    const batch = mergedItems.slice(i, i + BATCH_SIZE)
    const batchResults = await Promise.all(
      batch.map(async (item) => {
        const repoFullName = extractRepoName(item.repository_url)
        const [owner, repo] = repoFullName.split('/')
        try {
          const { data: prDetail } = await octokit.request(
            'GET /repos/{owner}/{repo}/pulls/{pull_number}',
            {
              owner,
              repo,
              pull_number: item.number,
              headers: { 'X-GitHub-Api-Version': '2022-11-28' }
            }
          )
          return {
            pr_number: item.number,
            title: item.title,
            body: item.body,
            html_url: item.html_url,
            merged_at: item.pull_request.merged_at!,
            repo_full_name: repoFullName,
            additions: (prDetail as GitHubPRDetail).additions ?? 0,
            deletions: (prDetail as GitHubPRDetail).deletions ?? 0,
            commits: (prDetail as GitHubPRDetail).commits ?? 0,
            ...upstreamFields(repoFullName, item.number),
          } as MergedPR
        } catch {
          // If detail fetch fails, still include the PR with 0 stats
          return {
            pr_number: item.number,
            title: item.title,
            body: item.body,
            html_url: item.html_url,
            merged_at: item.pull_request.merged_at!,
            repo_full_name: repoFullName,
            additions: 0,
            deletions: 0,
            commits: 0,
            ...upstreamFields(repoFullName, item.number),
          } as MergedPR
        }
      })
    )
    detailedPRs.push(...batchResults)
    onProgress?.({ stage: 'details', done: detailedPRs.length, total: mergedItems.length })
  }

  // Group by repository
  const repoMap = new Map<string, MergedPR[]>()
  for (const pr of detailedPRs) {
    if (!repoMap.has(pr.repo_full_name)) {
      repoMap.set(pr.repo_full_name, [])
    }
    repoMap.get(pr.repo_full_name)!.push(pr)
  }

  const reposWithMetadata = await Promise.all(
    Array.from(repoMap.entries()).map(async ([repo_full_name, prs]) => {
      const [owner, repo] = repo_full_name.split('/')
      let description: string | null = null
      let owner_avatar_url: string | null = null

      try {
        const { data: repoData } = await octokit.request('GET /repos/{owner}/{repo}', {
          owner,
          repo,
          headers: { 'X-GitHub-Api-Version': '2022-11-28' }
        })
        const typed = repoData as { description?: string | null; owner?: { avatar_url?: string | null } }
        description = typed.description ?? null
        owner_avatar_url = typed.owner?.avatar_url ?? null
      } catch {
        description = null
      }

      return {
        repo_full_name,
        description,
        owner_avatar_url,
        prs: prs.sort((a, b) => new Date(b.merged_at).getTime() - new Date(a.merged_at).getTime())
      } as RepoWithPRs
    })
  )

  return reposWithMetadata
}

// Fetch users that the authenticated user is following on GitHub
export const getGitHubFollowing = async (accessToken: string): Promise<string[]> => {
  const octokit = createOctokit(accessToken)
  const logins: string[] = []
  let page = 1

  while (true) {
    const { data } = await octokit.request('GET /user/following', {
      per_page: 100,
      page,
      headers: { 'X-GitHub-Api-Version': '2022-11-28' }
    })
    if (!data.length) break
    data.forEach((u: { login: string }) => logins.push(u.login))
    if (data.length < 100) break
    page++
  }

  return logins
}

// True when the token carries the repo scope, which private PR access needs
export const hasRepoScope = async (accessToken: string): Promise<boolean> => {
  try {
    const response = await createOctokit(accessToken).request('GET /user', {
      headers: { 'X-GitHub-Api-Version': '2022-11-28' }
    })
    const scopes = String(response.headers['x-oauth-scopes'] ?? '')
      .split(',')
      .map((scope) => scope.trim())
    return scopes.includes('repo')
  } catch {
    return false
  }
}

// Validate GitHub access token
export const validateToken = async (accessToken: string): Promise<boolean> => {
  try {
    const octokit = createOctokit(accessToken)
    await octokit.request('GET /user', {
      headers: {
        'X-GitHub-Api-Version': '2022-11-28'
      }
    })
    return true
  } catch {
    return false
  }
}

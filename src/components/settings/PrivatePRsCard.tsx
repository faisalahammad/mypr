'use client'

import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, ExternalLink, Lock } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { startPrivateAccessOAuth } from '@/components/auth/GitHubLoginButton'

interface PrivatePR {
  id: string
  repo_full_name: string
  pr_number: number
  title: string
  pr_url: string
  merged_at: string
}

interface PrivatePRsResponse {
  enabled: boolean
  prs: PrivatePR[]
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

export function PrivatePRsCard() {
  const [data, setData] = useState<PrivatePRsResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  useEffect(() => {
    let active = true
    fetch('/api/private-prs')
      .then((response) => {
        if (!response.ok) throw new Error('Could not load your private pull requests.')
        return response.json() as Promise<PrivatePRsResponse>
      })
      .then((json) => {
        if (active) setData(json)
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load your private pull requests.')
      })
    return () => {
      active = false
    }
  }, [])

  const handleConnect = async () => {
    setIsBusy(true)
    setError(null)
    try {
      await startPrivateAccessOAuth('/settings')
    } catch {
      setError('Could not start the GitHub connection. Try again.')
      setIsBusy(false)
    }
  }

  const handleDisconnect = async () => {
    setIsBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/private-prs', { method: 'DELETE' })
      if (!response.ok) throw new Error('Could not disconnect. Try again.')
      setData({ enabled: false, prs: [] })
    } catch (disconnectError) {
      setError(disconnectError instanceof Error ? disconnectError.message : 'Could not disconnect. Try again.')
    } finally {
      setIsBusy(false)
    }
  }

  const byRepo = useMemo(() => {
    const groups = new Map<string, PrivatePR[]>()
    for (const pr of data?.prs ?? []) {
      groups.set(pr.repo_full_name, [...(groups.get(pr.repo_full_name) ?? []), pr])
    }
    return Array.from(groups.entries())
  }, [data])

  if (!data && !error) return null

  return (
    <Card id="private-prs" className="scroll-mt-20 border-white/60 bg-white/80 p-6 shadow-lg shadow-primary/5 backdrop-blur">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-semibold text-foreground">
            <Lock className="h-5 w-5" aria-hidden="true" />
            Private pull requests
          </h2>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            See your merged PRs from private repos here. They are only visible to you. They never show on your profile, feed, explore or year in review.
          </p>
        </div>
        {data?.enabled ? (
          <Button variant="outline" size="sm" onClick={handleDisconnect} disabled={isBusy}>
            Disconnect
          </Button>
        ) : (
          <Button size="sm" onClick={handleConnect} disabled={isBusy || !data}>
            Connect private repos
          </Button>
        )}
      </div>

      {!data?.enabled && data ? (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          GitHub only offers one permission for private repos, called <code>repo</code>. It lets this app read and write your private repos, but MyPR only reads merged PRs. Org repos may need the org owner to approve MyPR first.
        </p>
      ) : null}

      {error ? (
        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {data?.enabled && data.prs.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          No private PRs yet. Press Sync above to fetch them. This can take a minute.
        </p>
      ) : null}

      {data?.enabled && byRepo.length > 0 ? (
        <ul className="mt-4 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-background" aria-label="Private repositories">
          {byRepo.map(([repo, prs]) => (
            <li key={repo} className="px-4 py-3">
              <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                {repo}
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">Only you</span>
              </p>
              <ul className="mt-2 space-y-1">
                {prs.map((pr) => (
                  <li key={pr.id} className="flex items-baseline justify-between gap-3 text-sm">
                    <a
                      href={pr.pr_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-w-0 items-center gap-1 text-foreground underline-offset-2 hover:underline"
                    >
                      <span className="truncate">#{pr.pr_number} {pr.title}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </a>
                    <time className="shrink-0 text-xs text-muted-foreground" dateTime={pr.merged_at}>{formatDate(pr.merged_at)}</time>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      ) : null}

      {data?.enabled ? (
        <p className="mt-4 text-xs text-muted-foreground">
          Disconnect stops private syncing and erases the stored private PRs. To fully remove the permission, revoke MyPR at github.com/settings/applications.
        </p>
      ) : null}
    </Card>
  )
}

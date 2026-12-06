-- Migration 009: PRs that landed upstream outside GitHub (e.g. WordPress core via SVN).
-- merged_via: 'github' (default) or 'upstream_changeset'.
-- upstream_ref: the changeset URL for upstream-landed PRs.

ALTER TABLE public.pull_requests
  ADD COLUMN IF NOT EXISTS merged_via TEXT NOT NULL DEFAULT 'github'
    CHECK (merged_via IN ('github', 'upstream_changeset')),
  ADD COLUMN IF NOT EXISTS upstream_ref TEXT;

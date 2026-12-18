-- Migration 013: Owner-only storage for merged PRs from private repositories.
--
-- pull_requests is readable by anyone with the anon key, so private PRs must never
-- be stored there. This table is separate: no anon access, and a signed-in user can
-- only read their own rows. Rows are written by the server (service role) during sync.

CREATE TABLE IF NOT EXISTS public.private_pull_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  repo_full_name text NOT NULL,
  pr_number integer NOT NULL,
  title text NOT NULL,
  body_summary text,
  pr_url text NOT NULL,
  merged_at timestamptz NOT NULL,
  additions integer NOT NULL DEFAULT 0,
  deletions integer NOT NULL DEFAULT 0,
  commits_count integer NOT NULL DEFAULT 0,
  repo_description text,
  owner_avatar_url text,
  synced_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, repo_full_name, pr_number)
);

CREATE INDEX IF NOT EXISTS idx_private_pull_requests_user_merged
  ON public.private_pull_requests (user_id, merged_at DESC);

ALTER TABLE public.private_pull_requests ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.private_pull_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.private_pull_requests TO authenticated;

DROP POLICY IF EXISTS "Users can view their own private pull requests" ON public.private_pull_requests;
CREATE POLICY "Users can view their own private pull requests" ON public.private_pull_requests
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

-- Set only after the server confirms the stored token really has the repo scope.
ALTER TABLE public.sync_metadata
  ADD COLUMN IF NOT EXISTS private_sync_enabled boolean NOT NULL DEFAULT false;

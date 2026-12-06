-- Lock down what the public anon key and signed-in users can do through PostgREST.
--
-- Before this migration anon and authenticated had ALL privileges on every table,
-- so anyone with the public anon key could read profiles.github_access_token, and
-- signed-in users could insert or edit their own PRs, repos and profile.
--
-- After it:
--   * profiles: readable without the token column, written only by the server.
--   * pull_requests, repositories, sync_metadata: read-only for clients, written
--     only by the server (service role) during sync.
--   * follows, reactions, github_follows, feed_cache: owner writes stay allowed
--     for signed-in users (RLS still limits them to their own rows).

-- profiles -------------------------------------------------------------------
REVOKE ALL ON public.profiles FROM anon, authenticated;
GRANT SELECT (id, github_username, github_avatar_url, display_name, created_at)
  ON public.profiles TO anon, authenticated;

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;

-- synced data ------------------------------------------------------------------
REVOKE ALL ON public.pull_requests, public.repositories, public.sync_metadata
  FROM anon, authenticated;
GRANT SELECT ON public.pull_requests, public.repositories TO anon, authenticated;
GRANT SELECT ON public.sync_metadata TO authenticated;

DROP POLICY IF EXISTS "Users can insert their own pull requests" ON public.pull_requests;
DROP POLICY IF EXISTS "Users can update their own pull requests" ON public.pull_requests;
DROP POLICY IF EXISTS "Users can delete their own pull requests" ON public.pull_requests;
DROP POLICY IF EXISTS "Users can insert their own repositories" ON public.repositories;
DROP POLICY IF EXISTS "Users can update their own repositories" ON public.repositories;
DROP POLICY IF EXISTS "Users can delete their own repositories" ON public.repositories;
DROP POLICY IF EXISTS "Users can insert their own sync metadata" ON public.sync_metadata;
DROP POLICY IF EXISTS "Users can update their own sync metadata" ON public.sync_metadata;

-- social tables ------------------------------------------------------------------
REVOKE ALL ON public.follows, public.reactions, public.github_follows, public.feed_cache
  FROM anon, authenticated;
GRANT SELECT ON public.follows, public.reactions TO anon;
GRANT SELECT, INSERT, DELETE ON public.follows TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.reactions, public.github_follows, public.feed_cache TO authenticated;

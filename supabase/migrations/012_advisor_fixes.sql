-- Supabase advisor fixes.
--
-- * Pin search_path on SECURITY DEFINER trigger functions.
-- * Trigger and event-trigger functions are not meant to be called over
--   /rest/v1/rpc, so revoke EXECUTE from API roles. Triggers still fire.
--   get_explore_developers and get_public_active_repositories stay callable:
--   the public Explore and profile pages use them and they return public data.
-- * Use (select auth.uid()) in policies so it runs once per query, not per row.
-- * One permissive policy per role and action.

ALTER FUNCTION public.handle_new_user() SET search_path = '';
ALTER FUNCTION public.update_reaction_counts() SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_reaction_counts() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;

-- follows -----------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can insert their own follows" ON public.follows;
DROP POLICY IF EXISTS "Users can delete their own follows" ON public.follows;
CREATE POLICY "Users can insert their own follows" ON public.follows
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = follower_id);
CREATE POLICY "Users can delete their own follows" ON public.follows
  FOR DELETE TO authenticated USING ((select auth.uid()) = follower_id);

-- repositories, sync_metadata ---------------------------------------------------
DROP POLICY IF EXISTS "Users can view their own repositories" ON public.repositories;
CREATE POLICY "Users can view their own repositories" ON public.repositories
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can view their own sync metadata" ON public.sync_metadata;
CREATE POLICY "Users can view their own sync metadata" ON public.sync_metadata
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

-- reactions: public read, owner writes ------------------------------------------
DROP POLICY IF EXISTS "Anyone can read reactions" ON public.reactions;
DROP POLICY IF EXISTS "Users can manage their own reactions" ON public.reactions;
DROP POLICY IF EXISTS "Users can add their own reactions" ON public.reactions;
DROP POLICY IF EXISTS "Users can change their own reactions" ON public.reactions;
DROP POLICY IF EXISTS "Users can remove their own reactions" ON public.reactions;
CREATE POLICY "Anyone can read reactions" ON public.reactions
  FOR SELECT USING (true);
CREATE POLICY "Users can add their own reactions" ON public.reactions
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Users can change their own reactions" ON public.reactions
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Users can remove their own reactions" ON public.reactions
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- feed_cache, github_follows: owner only ----------------------------------------
DROP POLICY IF EXISTS "Users can only access their own feed cache" ON public.feed_cache;
CREATE POLICY "Users can only access their own feed cache" ON public.feed_cache
  FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can read their own github follows" ON public.github_follows;
DROP POLICY IF EXISTS "Users can manage their own github follows" ON public.github_follows;
CREATE POLICY "Users can manage their own github follows" ON public.github_follows
  FOR ALL TO authenticated
  USING ((select auth.uid()) = follower_id) WITH CHECK ((select auth.uid()) = follower_id);

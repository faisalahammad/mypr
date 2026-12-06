-- Baseline for tables that were created in the Supabase dashboard and never
-- had a migration: reactions, feed_cache, github_follows, plus the reaction
-- count trigger. Written to match production; every statement is a no-op
-- there. Policies, grants and function hardening live in 012.

CREATE TABLE IF NOT EXISTS public.reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pr_id uuid NOT NULL REFERENCES public.pull_requests(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reaction_type text NOT NULL
    CHECK (reaction_type = ANY (ARRAY['love', 'thumbsup', 'informative', 'support', 'funny'])),
  created_at timestamptz DEFAULT now(),
  UNIQUE (pr_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_reactions_pr_id ON public.reactions (pr_id);
CREATE INDEX IF NOT EXISTS idx_reactions_user_id ON public.reactions (user_id);

CREATE TABLE IF NOT EXISTS public.feed_cache (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  feed_json jsonb NOT NULL,
  generated_at timestamptz DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_feed_cache_expires_at ON public.feed_cache (expires_at);

CREATE TABLE IF NOT EXISTS public.github_follows (
  follower_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (follower_id, following_id),
  CHECK (follower_id <> following_id)
);
CREATE INDEX IF NOT EXISTS idx_github_follows_follower_id ON public.github_follows (follower_id);
CREATE INDEX IF NOT EXISTS idx_github_follows_following_id ON public.github_follows (following_id);

ALTER TABLE public.reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feed_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.github_follows ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.pull_requests
  ADD COLUMN IF NOT EXISTS reaction_counts jsonb NOT NULL
  DEFAULT '{"love":0,"thumbsup":0,"informative":0,"support":0,"funny":0}'::jsonb;

-- Keeps pull_requests.reaction_counts in step with the reactions table
CREATE OR REPLACE FUNCTION public.update_reaction_counts()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  pr_id_val uuid;
BEGIN
  pr_id_val := coalesce(new.pr_id, old.pr_id);

  UPDATE public.pull_requests
  SET reaction_counts = coalesce(
    (
      SELECT jsonb_object_agg(reaction_type, count)
      FROM (
        SELECT reaction_type, count(*)::int
        FROM public.reactions
        WHERE pr_id = pr_id_val
        GROUP BY reaction_type
      ) counts
    ),
    '{"love":0,"thumbsup":0,"informative":0,"support":0,"funny":0}'::jsonb
  )
  WHERE id = pr_id_val;

  RETURN null;
END;
$$;

DROP TRIGGER IF EXISTS reactions_count_trigger ON public.reactions;
CREATE TRIGGER reactions_count_trigger
  AFTER INSERT OR DELETE OR UPDATE ON public.reactions
  FOR EACH ROW EXECUTE FUNCTION public.update_reaction_counts();

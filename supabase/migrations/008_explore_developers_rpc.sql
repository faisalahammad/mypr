-- Migration 008: One paged, sortable, filterable query for the Explore page.
-- Replaces two queries per developer with a single aggregate, and returns only public profile fields.

CREATE OR REPLACE FUNCTION public.get_explore_developers(
  p_query text DEFAULT '',          -- already LIKE-escaped substring of username or display name
  p_range text DEFAULT '',          -- '' = all, 'a-e' style letter range, '#' = not a letter
  p_filter text DEFAULT 'all',      -- all | has_prs | active_month
  p_sort text DEFAULT 'name',       -- name | name_desc | prs | recent | newest
  p_only_ids uuid[] DEFAULT NULL,   -- limit to these profiles (the viewer's follows)
  p_limit integer DEFAULT 24,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  github_username text,
  github_avatar_url text,
  display_name text,
  visible_prs bigint,
  repos bigint,
  last_merged_at timestamptz,
  total_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH active_repos AS (
    SELECT r.user_id, count(*) AS repos
    FROM public.repositories AS r
    WHERE r.is_active
    GROUP BY r.user_id
  ),
  pr_stats AS (
    SELECT pr.user_id, count(*) AS visible_prs, max(pr.merged_at) AS last_merged_at
    FROM public.pull_requests AS pr
    JOIN public.repositories AS r
      ON r.user_id = pr.user_id AND r.repo_full_name = pr.repo_full_name AND r.is_active
    GROUP BY pr.user_id
  ),
  developers AS (
    SELECT
      p.id,
      p.github_username,
      p.github_avatar_url,
      p.display_name,
      p.created_at,
      lower(coalesce(nullif(btrim(p.display_name), ''), p.github_username)) AS sort_name,
      coalesce(s.visible_prs, 0) AS visible_prs,
      coalesce(a.repos, 0) AS repos,
      s.last_merged_at
    FROM public.profiles AS p
    LEFT JOIN active_repos AS a ON a.user_id = p.id
    LEFT JOIN pr_stats AS s ON s.user_id = p.id
  ),
  filtered AS (
    SELECT d.*
    FROM developers AS d
    WHERE (coalesce(p_query, '') = ''
        OR d.github_username ILIKE '%' || p_query || '%'
        OR d.display_name ILIKE '%' || p_query || '%')
      AND (coalesce(p_range, '') = ''
        OR (p_range = '#' AND left(d.sort_name, 1) !~ '^[a-z]$')
        OR (p_range ~ '^[a-z]-[a-z]$'
          AND left(d.sort_name, 1) BETWEEN left(p_range, 1) AND right(p_range, 1)
          AND left(d.sort_name, 1) ~ '^[a-z]$'))
      AND (p_filter IS DISTINCT FROM 'has_prs' OR d.visible_prs > 0)
      AND (p_filter IS DISTINCT FROM 'active_month' OR d.last_merged_at >= now() - interval '30 days')
      AND (p_only_ids IS NULL OR d.id = ANY(p_only_ids))
  )
  SELECT
    f.id,
    f.github_username,
    f.github_avatar_url,
    f.display_name,
    f.visible_prs,
    f.repos,
    f.last_merged_at,
    count(*) OVER () AS total_count
  FROM filtered AS f
  ORDER BY
    CASE WHEN p_sort = 'prs' THEN f.visible_prs END DESC NULLS LAST,
    CASE WHEN p_sort = 'recent' THEN f.last_merged_at END DESC NULLS LAST,
    CASE WHEN p_sort = 'newest' THEN f.created_at END DESC NULLS LAST,
    CASE WHEN p_sort = 'name_desc' THEN f.sort_name END DESC,
    f.sort_name ASC,
    f.github_username ASC
  LIMIT least(greatest(coalesce(p_limit, 24), 1), 100)
  OFFSET greatest(coalesce(p_offset, 0), 0);
$$;

REVOKE ALL ON FUNCTION public.get_explore_developers(text, text, text, text, uuid[], integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_explore_developers(text, text, text, text, uuid[], integer, integer) TO anon;
GRANT EXECUTE ON FUNCTION public.get_explore_developers(text, text, text, text, uuid[], integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_explore_developers(text, text, text, text, uuid[], integer, integer) TO service_role;

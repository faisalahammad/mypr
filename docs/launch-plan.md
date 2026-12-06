# MyPR launch readiness plan (2026-12-06, v2)

Sources: code review of `src/` and `supabase/migrations`, live checks on mypr.pro.bd, Supabase advisors and grants (project mypr-pro-bd), Lighthouse mobile, a Chrome performance trace, Mobbin references, and a competitor scan.

v2 changes after owner review: profile share button and download card dropped, homepage positioning plan added, Phase 3 narrowed to the year in review (story plus bento share card, approved).

## Phase 0: Blockers. Fix before any public promotion (approved)

| # | Issue | Fix |
|---|---|---|
| 0.1 | **GitHub tokens are publicly readable.** `anon` has SELECT on `profiles.github_access_token`, RLS is `USING (true)`, 23 tokens stored. | Revoke table SELECT from anon/authenticated and grant only safe columns (or move tokens to a service-only table). Switch `api/sync-prs/route.ts` to the service client. Then revoke all user tokens in the GitHub OAuth app and make users sign in again. |
| 0.2 | **Users can write their own PR, repo and profile rows** through PostgREST. | Revoke INSERT/UPDATE/DELETE on pull_requests, repositories, profiles, feed_cache. Keep reactions and follows owner-writable. Render `pr_url` only when it starts with `https://github.com/`. |
| 0.3 | **Cron route fails open** when `CRON_SECRET` is unset (`api/cron/auto-sync/route.ts:35`). | Return 401 when the secret is missing. Confirm the env var in Vercel. |
| 0.4 | **`/api/repos` trusts `getSession()`** then writes as service role. | Use `getClaims()` in every API route and in `requireAuth`. |
| 0.5 | **Homepage shows fake stats** (12K+ PRs, 3.2K developers, 800+ repos) and a fake CLI box. | Live cached counts, or remove. Replace the CLI box with a real profile preview. |
| 0.6 | **Every profile canonicalizes to the homepage** (`src/app/layout.tsx:41`). | Remove from layout, set `alternates.canonical` per page. |
| 0.7 | **`/robots.txt` and `/sitemap.xml` return profile HTML.** | Add `src/app/robots.ts` and `src/app/sitemap.ts`. 404 for invalid GitHub logins. |
| 0.8 | **Profile header breaks on mobile.** | Stack on mobile: avatar and name, meta on one line, buttons below. |

## Phase 1: Launch polish (week 1)

**1. Profile OG image (share preview)**
- Today the link preview is the bare GitHub avatar.
- Plan: generated 1200x630 image per profile via `[username]/opengraph-image.tsx`: avatar, name, merged PR count, top 3 repos. No share button, no download card.
- Decision: keep the plain avatar (owner, v1 review). No generated card for now.

**2. Accessibility (approved)**
- Darken `text-muted-foreground` so it passes 4.5:1 on #f5f5f7.
- Add `aria-label="MyPR home"` to the logo link.
- Make the 27 "Show all N" aria-labels include their visible text.
- Make the heatmap scroll horizontally on mobile, starting at the latest month.

**3. Homepage spacing (approved)**
- Remove the ~300px gap above the hero on mobile.

**4. Positioning: lead with the edge**
- Hero headline: "Every PR you shipped. Even the ones GitHub calls closed."
- Subline: "MyPR finds merged pull requests across all your repos, plus WordPress core work that landed through SVN, and turns them into one public timeline."
- Proof under the hero: one real profile preview (faisalahammad: 385 merged PRs in 2026 across 56 repos) instead of fake numbers.
- "Landed in core" badge: show it on the homepage example card so the SVN feature is visible in the first screen.
- New section "Built for WordPress contributors": 3 points (counts Trac/SVN landed PRs, groups by repo, public link for job applications), with links to 3 real profiles.
- SEO: title "MyPR: your merged pull requests, one public timeline"; add a short FAQ ("Does it count WordPress core commits?") for search and AI answers.
- Launch posts focus on the WordPress community first (Make WordPress Slack, WP Tavern, r/wordpress), then general dev channels.

**5. SEO metadata**
- Make sure title and description land in `<head>` for bots (not streamed into body).
- Person/ProfilePage JSON-LD on profiles, plus `llms.txt`.

## Phase 2: Performance and hardening (week 1-2, approved)

1. Cache public pages: ISR (`revalidate = 300`) on home, profile and explore, `revalidatePath('/<user>')` after a sync.
2. Paginate the profile timeline: first 50 PRs, then "Load more" (profile HTML is 460 KB today).
3. Hardening: security headers (CSP, HSTS with includeSubDomains, frame-ancestors, Referrer-Policy, Permissions-Policy, nosniff), rate limits on `/api/*` and a sync cooldown, Supabase advisor fixes (wrap `auth.uid()`, merge duplicate policies, set `search_path`, revoke EXECUTE on definer functions), input validation, missing migrations for reactions/feed_cache/github_follows, and Vercel Analytics plus Speed Insights.

## Phase 3: Year in review card

Page at `/<username>/2026` plus its own OG image, so the shared link shows the card.

Data (all from `pull_requests`, no new sync needed): merged PR count, repos, lines added/removed, best month, best weekday, longest daily streak, active days, top 3 repos, monthly bars.

Example with real data (faisalahammad, 2026): 385 merged PRs, 56 repos, +159,927 / -52,551 lines, best month November (124), best day Tuesday, 16-day streak, 139 active days.

Design (approved): both, see `docs/design/year-in-review.html`.
- **Story (option B):** 10 tap-through 9:16 slides at `/<username>/2026`: cover, big number, months, biggest day, rhythm (weekday, streak, active days), where you shipped (repos, orgs), landed in core, lines and biggest PR, first PR, then the share card.
- **Share card (option A v2):** bento poster in the git-wrapped style (black, neon tiles, offset green block, real contribution grid). It is the last slide of the story, the OG image of `/<username>/2026`, and a downloadable PNG.

References: git-wrapped.com and Git Passport (owner screenshots), Mobbin: [Duolingo year in review](https://mobbin.com/screens/81b67776-4a5d-40d9-860e-9b3b4122357a), [Strava recap](https://mobbin.com/screens/02cd5c88-9922-4d47-8da3-bba089b6eecf), [Oura achievements](https://mobbin.com/screens/f2dfd1b5-f040-4ff4-a241-abdf48b5f7ae), [Apple Music Replay](https://mobbin.com/screens/920b2af5-cd88-482d-b480-4f0a6c1a288b).

No fake ranks ("Top 0.5%") until there is enough user data to compute a real one.

## Status (2026-12-06)

- Phase 1 done, except the generated OG card (owner chose the plain avatar).
- Phase 2 done, except per-route rate limits beyond the sync cooldown (use a Vercel Firewall rate limit rule on `/api/*`) and a nonce-based `script-src` in the CSP. Pages stay dynamic because they read the signed-in user; their data is cached.
- Phase 3 done. Story numbers respect hidden repos, so they can be lower than the mockup.

## Launch checklist

- [x] Phase 0 done and verified on production
- [x] GitHub tokens rotated (all user tokens revoked in the OAuth app)
- [ ] OG card tested in X, LinkedIn and Slack debuggers
- [ ] Search Console set up, sitemap submitted
- [x] Analytics on (code shipped; enable Web Analytics and Speed Insights in the Vercel project)
- [x] Year in review page built (`/<username>/<year>`, OG card at `/<username>/<year>/opengraph-image`)
- [ ] Launch posts: Make WordPress Slack, WP Tavern, r/wordpress first, then Show HN, r/opensource, X, LinkedIn, Product Hunt

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerUser } from "@/lib/supabase";
import { getSiteStats } from "@/lib/site-stats";
import { getShowcaseProfile, type ShowcaseProfile } from "@/lib/showcase";
import Link from "next/link";
import { buildAuthCallbackPath } from "@/lib/auth-redirect";
import { GitHubLoginButton } from "@/components/auth/GitHubLoginButton";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import ScrollToTop from "@/components/ui/ScrollToTop";
import {
  Activity,
  BookOpen,
  Code2,
  Filter,
  GitPullRequestArrow,
  Sparkles,
  UserPlus,
  Users,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import AnimatedTimeline from "@/components/home/AnimatedTimeline";
import { FadeUp } from "@/components/home/FadeUp";

// ─── Shared ───────────────────────────────────────────────────────────────────

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
    </svg>
  );
}

// ─── Real profile preview ─────────────────────────────────────────────────────

function ProfilePreview({ profile }: { profile: ShowcaseProfile }) {
  const formatCount = (value: number) => value.toLocaleString("en-US");
  return (
    <div className="mt-12 mx-auto max-w-2xl rounded-2xl gradient-border bg-card shadow-xl overflow-hidden text-left">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3 bg-secondary/60">
        <span className="font-mono text-[11px] text-muted-foreground">
          mypr.pro.bd/{profile.username}
        </span>
      </div>

      <div className="p-5">
        <div className="flex items-center gap-3">
          {profile.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.avatarUrl} alt="" width={44} height={44} className="h-11 w-11 rounded-full" />
          ) : null}
          <div>
            <p className="font-semibold text-foreground">{profile.displayName}</p>
            <p className="text-sm text-muted-foreground">
              {formatCount(profile.mergedThisYear)} merged PRs in {profile.year} across {formatCount(profile.reposThisYear)} repos
            </p>
          </div>
        </div>

        <ul className="mt-5 space-y-3">
          {profile.recent.map((pr) => (
            <li key={pr.url} className="rounded-xl border border-border p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-mono text-[11px] text-muted-foreground">{pr.repo}</p>
                {pr.landedInCore ? (
                  <Badge variant="secondary" className="text-[10px]">Landed in core</Badge>
                ) : null}
              </div>
              <a href={pr.url} target="_blank" rel="noopener noreferrer" className="mt-1 block text-sm font-semibold text-foreground hover:underline">
                {pr.title}
              </a>
              <p className="mt-1.5 font-mono text-xs">
                <span className="text-[hsl(152,60%,32%)]">+{formatCount(pr.additions)}</span>{" "}
                <span className="text-destructive">−{formatCount(pr.deletions)}</span>
              </p>
            </li>
          ))}
        </ul>
      </div>

      <div className="px-5 pb-5">
        <Link href={`/${profile.username}`} className={cn(buttonVariants({ variant: "outline" }), "w-full")}>
          See the full profile
        </Link>
      </div>
    </div>
  );
}

// ─── Marquee Strip ────────────────────────────────────────────────────────────

const MARQUEE_ITEMS = [
  "Counts WordPress core work that landed through SVN",
  "Public profile for every developer",
  "Follow your favourite contributors",
  "Synced from GitHub automatically",
  "No AI — deterministic and fast",
];

function MarqueeStrip() {
  const doubled = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS];
  return (
    <div className="overflow-hidden border-y border-border bg-muted/50 py-3">
      <div
        className="flex whitespace-nowrap"
        style={{ animation: "marquee 30s linear infinite" }}
      >
        {doubled.map((item, i) => (
          <span
            key={i}
            className="flex items-center font-mono text-xs font-medium tracking-wide text-muted-foreground"
          >
            <span className="mx-6 text-primary">◆</span>
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

// Canonical is set per page, not in the root layout, so profiles don't point here
export const metadata: Metadata = {
  title: { absolute: "MyPR: your merged pull requests, one public timeline" },
  description:
    "MyPR finds merged pull requests across all your repos, plus WordPress core work that landed through SVN, and turns them into one public timeline.",
  alternates: { canonical: "/" },
};

const SHOWCASE_USERNAME = "faisalahammad";

const WP_PROFILES = ["huzaifaalmesbah", "faisalahammad", "akramulhasan"];

const FAQ = [
  {
    q: "Does it count WordPress core commits?",
    a: "Yes. WordPress core PRs on GitHub are closed, not merged, because the change lands through SVN. MyPR matches the Trac changeset and counts the PR as landed in core.",
  },
  {
    q: "Which repos does it read?",
    a: "Your public repos and the public repos you contributed to. You can hide any repo from your profile in Settings.",
  },
  {
    q: "Is it free?",
    a: "Yes. Sign in with GitHub and your timeline is public in about a minute.",
  },
];

// Force dynamic rendering - don't statically generate during build
export const dynamic = 'force-dynamic'

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string | string[]; next?: string | string[] }>
}) {
  const { code, next } = await searchParams
  const authCode = Array.isArray(code) ? code[0] : code

  if (authCode) {
    return redirect(buildAuthCallbackPath(authCode, next))
  }

  const user = await getServerUser();
  if (user) redirect("/feed");

  const [stats, showcase] = await Promise.all([
    getSiteStats(),
    getShowcaseProfile(SHOWCASE_USERNAME),
  ]);
  const formatCount = (value: number) => value.toLocaleString("en-US");

  return (
    <>
      <Header isLandingPage />

      <main className="overflow-x-hidden bg-background text-foreground">

        {/* ── Hero ─────────────────────────────────────────────────────────── */}
        {/* Exact structure from Lovable source (lC component) */}
        <section className="relative flex items-center overflow-hidden lg:min-h-screen">
          {/* Blob backgrounds — exact positions/sizes/colours from source */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
            <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full bg-[hsl(262,83%,58%,0.08)] blur-3xl animate-blob" />
            <div className="absolute top-1/3 -right-32 w-80 h-80 rounded-full bg-[hsl(330,80%,60%,0.08)] blur-3xl animate-blob-delay-2" />
            <div className="absolute -bottom-20 left-1/3 w-72 h-72 rounded-full bg-[hsl(172,66%,50%,0.06)] blur-3xl animate-blob-delay-4" />
          </div>

          <div className="relative mx-auto grid max-w-[1320px] grid-cols-1 gap-12 px-6 pt-10 pb-16 lg:grid-cols-2 lg:gap-16 lg:py-24">

            {/* Left: copy + CTA */}
            <div className="flex flex-col justify-center">

              {/* Badge — exact from source */}
              <div className="inline-flex items-center gap-2 w-fit rounded-full border border-border bg-card px-4 py-1.5 mb-6 shadow-sm">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                <span className="font-mono text-xs text-muted-foreground">
                  Built for open source contributors
                </span>
              </div>

              {/* Headline — "Login with GitHub, " plain + gradient-text span */}
              <h1 className="font-heading text-4xl font-bold leading-tight text-foreground sm:text-5xl lg:text-[3.5rem] xl:text-[4rem] xl:leading-[1.1]">
                Every PR you shipped.{" "}
                <span className="gradient-text">
                  Even the ones GitHub calls closed.
                </span>
              </h1>

              {/* Subtitle */}
              <p className="mt-6 max-w-lg text-base leading-relaxed text-muted-foreground">
                MyPR finds merged pull requests across all your repos, plus WordPress core work that landed through SVN, and turns them into one public timeline.
              </p>

              {/* CTA — gradient-bg button exact from source */}
              <div className="mt-8 flex items-center gap-4">
                <GitHubLoginButton
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "gap-2 gradient-bg text-primary-foreground border-0 hover:opacity-90 rounded-xl px-7 shadow-lg shadow-[hsl(262,83%,58%,0.25)]"
                  )}
                >
                  <GitPullRequestArrow className="h-5 w-5" />
                  Get Started Free
                  <span aria-hidden="true" className="ml-0.5">→</span>
                </GitHubLoginButton>
                <span className="text-xs text-muted-foreground font-mono">
                  No setup required
                </span>
              </div>

              {/* Live totals, cached for an hour */}
              <div className="mt-10 flex items-center gap-8">
                {[
                  { value: formatCount(stats.pullRequests), label: "Merged PRs tracked" },
                  { value: formatCount(stats.developers), label: "Developers" },
                  { value: formatCount(stats.landedInCore), label: "Landed in WordPress core" },
                ].map(({ value, label }) => (
                  <div key={label}>
                    <p className="text-xl font-bold text-foreground font-heading sm:text-2xl xl:text-3xl">
                      {value}
                    </p>
                    <p className="text-xs text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: PR cards — desktop only */}
            <div className="hidden lg:block">
              <AnimatedTimeline />
            </div>
          </div>
        </section>

        {/* ── Marquee ───────────────────────────────────────────────────────── */}
        <MarqueeStrip />

        {/* ── Stats ─────────────────────────────────────────────────────────── */}
        <section id="features" className="border-b border-border py-20">
          <div className="mx-auto max-w-[1320px] px-6">
            <div className="grid grid-cols-1 gap-8 sm:grid-cols-3">
              {[
                {
                  value: formatCount(stats.pullRequests),
                  label: "Merged PRs documented",
                  accent: "text-primary",
                },
                {
                  value: "100%",
                  label: "From your GitHub — no manual entry",
                  accent: "text-[hsl(152,69%,45%)]",
                },
                {
                  value: "1 min",
                  label: "From signup to public timeline",
                  accent: "text-[hsl(25,95%,60%)]",
                },
              ].map(({ value, label, accent }) => (
                <FadeUp key={label}>
                  <div className="flex flex-col gap-2">
                    <p className={`text-4xl sm:text-5xl font-bold ${accent}`}>{value}</p>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {label}
                    </p>
                  </div>
                </FadeUp>
              ))}
            </div>
          </div>
        </section>

        {/* ── Who Is It For ─────────────────────────────────────────────────── */}
        <section id="how-it-works" className="border-b border-border py-28">
          <div className="mx-auto max-w-[1320px] px-6">
            <FadeUp>
              <div className="mb-16 text-center">
                <Badge className="gradient-bg text-primary-foreground border-0 font-mono text-xs px-3 py-1 mb-5 inline-flex items-center gap-1">
                  <Zap className="h-3 w-3" />
                  WHO IS IT FOR
                </Badge>
                <h2 className="text-3xl font-bold tracking-tight lg:text-4xl xl:text-5xl">
                  Built for developers who{" "}
                  <span className="gradient-text">ship.</span>
                </h2>
              </div>
            </FadeUp>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
              {[
                {
                  icon: <Code2 className="h-5 w-5" />,
                  label: "Open source contributors",
                  body: "You ship PRs to public repos and want a single place to show what you have built.",
                  topBorder: "border-t-primary",
                  iconBg: "bg-primary/10 text-primary",
                  delay: 0,
                },
                {
                  icon: <BookOpen className="h-5 w-5" />,
                  label: "Developers documenting their work",
                  body: "No more losing track of contributions across dozens of repos. Your timeline captures all of it.",
                  topBorder: "border-t-[hsl(152,69%,45%)]",
                  iconBg: "bg-[hsl(152,69%,45%)]/10 text-[hsl(152,69%,45%)]",
                  delay: 0.1,
                },
                {
                  icon: <Users className="h-5 w-5" />,
                  label: "Community-driven builders",
                  body: "Follow other contributors, see what they are working on, and stay connected to projects you care about.",
                  topBorder: "border-t-[hsl(25,95%,60%)]",
                  iconBg: "bg-[hsl(25,95%,60%)]/10 text-[hsl(25,95%,60%)]",
                  delay: 0.2,
                },
              ].map(({ icon, label, body, topBorder, iconBg, delay }) => (
                <FadeUp key={label} delay={delay}>
                  <div
                    className={`flex h-full flex-col gap-5 rounded-xl border-t-2 border border-border bg-card p-6 shadow-sm ${topBorder}`}
                  >
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-lg ${iconBg}`}
                    >
                      {icon}
                    </div>
                    <div>
                      <p className="mb-2 text-base font-semibold text-foreground">
                        {label}
                      </p>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {body}
                      </p>
                    </div>
                  </div>
                </FadeUp>
              ))}
            </div>
          </div>
        </section>

        {/* ── Features ──────────────────────────────────────────────────────── */}
        <section className="border-b border-border py-28">
          <div className="mx-auto max-w-[1320px] px-6">
            <FadeUp>
              <div className="mb-16 text-center">
                <Badge className="gradient-bg text-primary-foreground border-0 font-mono text-xs px-3 py-1 mb-5 inline-flex items-center gap-1">
                  <Sparkles className="h-3 w-3" />
                  FEATURES
                </Badge>
                <h2 className="text-3xl font-bold tracking-tight lg:text-4xl xl:text-5xl">
                  Everything your timeline{" "}
                  <span className="gradient-text">needs.</span>
                </h2>
              </div>
            </FadeUp>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                {
                  icon: <Activity className="h-6 w-6" />,
                  name: "Timeline Feed",
                  body: "Your merged PRs ordered by date, filtered by repo. See your full contribution history at a glance.",
                  accent: "text-primary",
                  iconBg: "bg-primary/10",
                  delay: 0,
                },
                {
                  icon: <Filter className="h-6 w-6" />,
                  name: "Repo Filter",
                  body: "Choose exactly which repos appear on your public timeline. Keep it focused on the work that matters.",
                  accent: "text-[hsl(213,94%,58%)]",
                  iconBg: "bg-[hsl(213,94%,58%)]/10",
                  delay: 0.1,
                },
                {
                  icon: <GitPullRequestArrow className="h-6 w-6" />,
                  name: "PR Card with Stats",
                  body: "Every PR shows its title, body summary, additions, deletions, and commit count in one sharp card.",
                  accent: "text-[hsl(152,69%,45%)]",
                  iconBg: "bg-[hsl(152,69%,45%)]/10",
                  delay: 0.2,
                },
                {
                  icon: <UserPlus className="h-6 w-6" />,
                  name: "Follow System",
                  body: "Follow contributors inside the app. Your home feed shows their merged PRs as they happen, synced from GitHub.",
                  accent: "text-[hsl(25,95%,60%)]",
                  iconBg: "bg-[hsl(25,95%,60%)]/10",
                  delay: 0.3,
                },
              ].map(({ icon, name, body, accent, iconBg, delay }) => (
                <FadeUp key={name} delay={delay}>
                  <div className="group flex h-full flex-col gap-5 rounded-xl border border-border bg-card p-7 shadow-sm transition-shadow duration-300 hover:shadow-md">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconBg} ${accent}`}
                    >
                      {icon}
                    </div>
                    <div>
                      <p className="mb-2 text-base font-semibold text-foreground">
                        {name}
                      </p>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {body}
                      </p>
                    </div>
                  </div>
                </FadeUp>
              ))}
            </div>
          </div>
        </section>

        {/* ── Real profile ──────────────────────────────────────────────────── */}
        {showcase ? (
          <section id="example" className="py-28 bg-secondary/80">
            <div className="mx-auto max-w-4xl px-6 text-center">
              <FadeUp>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-foreground">
                  A real profile,{" "}
                  <span className="gradient-text">not a mockup</span>
                </h2>
                <p className="mt-4 text-muted-foreground max-w-md mx-auto">
                  Live numbers from a MyPR profile, updated every hour.
                </p>
              </FadeUp>
              <FadeUp delay={0.2}>
                <ProfilePreview profile={showcase} />
              </FadeUp>
            </div>
          </section>
        ) : null}

        {/* ── WordPress ─────────────────────────────────────────────────────── */}
        <section id="wordpress" className="border-b border-border py-28">
          <div className="mx-auto max-w-[1320px] px-6">
            <FadeUp>
              <h2 className="mb-12 text-center text-3xl font-bold tracking-tight lg:text-4xl">
                Built for <span className="gradient-text">WordPress contributors</span>
              </h2>
            </FadeUp>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
              {[
                {
                  label: "Counts work that landed through SVN",
                  body: "Core PRs close on GitHub when a committer lands them in SVN. MyPR matches the Trac changeset and counts them as merged.",
                },
                {
                  label: "Grouped by repo",
                  body: "Core, Gutenberg, WooCommerce and your plugins, each with its own count, so people see where you put your time.",
                },
                {
                  label: "One public link",
                  body: "Add it to a job application or a Make WordPress profile. It stays up to date on its own.",
                },
              ].map(({ label, body }) => (
                <div key={label} className="rounded-xl border border-border bg-card p-6 shadow-sm">
                  <p className="mb-2 text-base font-semibold text-foreground">{label}</p>
                  <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
                </div>
              ))}
            </div>
            <p className="mt-10 text-center text-sm text-muted-foreground">
              See it on real profiles:{" "}
              {WP_PROFILES.map((name, i) => (
                <span key={name}>
                  {i > 0 ? ", " : null}
                  <Link href={`/${name}`} className="font-medium text-foreground underline underline-offset-4">
                    {name}
                  </Link>
                </span>
              ))}
            </p>
          </div>
        </section>

        {/* ── FAQ ───────────────────────────────────────────────────────────── */}
        <section id="faq" className="border-b border-border py-28">
          <div className="mx-auto max-w-3xl px-6">
            <h2 className="mb-10 text-center text-3xl font-bold tracking-tight">Questions</h2>
            <dl className="space-y-8">
              {FAQ.map(({ q, a }) => (
                <div key={q}>
                  <dt className="text-base font-semibold text-foreground">{q}</dt>
                  <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">{a}</dd>
                </div>
              ))}
            </dl>
          </div>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "FAQPage",
                mainEntity: FAQ.map(({ q, a }) => ({
                  "@type": "Question",
                  name: q,
                  acceptedAnswer: { "@type": "Answer", text: a },
                })),
              }),
            }}
          />
        </section>

        {/* ── Final CTA ─────────────────────────────────────────────────────── */}
        <section className="relative overflow-hidden py-36">
          <div
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
          >
            <div
              className="absolute left-1/2 top-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/15 blur-[120px]"
              style={{ animation: "glow-pulse 5s ease-in-out infinite" }}
            />
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-[hsl(330,80%,60%)]/5" />
          </div>

          <div className="relative mx-auto max-w-[1320px] px-6">
            <FadeUp>
              <div className="flex flex-col items-center gap-8 text-center">
                <Badge className="gradient-bg text-primary-foreground border-0 font-mono text-xs px-3 py-1 inline-flex items-center gap-1">
                  <GitPullRequestArrow className="h-3 w-3" />
                  GET STARTED
                </Badge>
                <h2 className="text-4xl font-bold tracking-tight lg:text-6xl xl:text-7xl">
                  Your contributions
                  <br />
                  deserve a{" "}
                  <span className="bg-gradient-to-r from-[hsl(262,83%,58%)] to-[hsl(330,80%,60%)] bg-clip-text text-transparent">
                    better home.
                  </span>
                </h2>
                <p className="max-w-md text-base leading-relaxed text-muted-foreground">
                  Connect your GitHub account and your timeline is live in under
                  a minute. No setup, no configuration.
                </p>
                <GitHubLoginButton
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "gap-2.5 rounded-xl bg-primary px-8 py-4 text-lg text-primary-foreground shadow-2xl shadow-primary/30 hover:bg-primary/90"
                  )}
                >
                  <GitHubIcon className="h-5 w-5" />
                  Login with GitHub
                  <span aria-hidden="true" className="ml-0.5">→</span>
                </GitHubLoginButton>
                <p className="font-mono text-xs text-muted-foreground">
                  No credit card · Public repos only · Delete anytime
                </p>
              </div>
            </FadeUp>
          </div>
        </section>

      </main>

      <Footer isLandingPage />
      <ScrollToTop />
    </>
  );
}

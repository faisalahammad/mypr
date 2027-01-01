import type { Metadata } from 'next'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import ScrollToTop from '@/components/ui/ScrollToTop'
import { AppShell } from '@/components/layout/AppShell'

export const metadata: Metadata = {
  title: 'Changelog — MyPR',
  description: 'Recent updates, features, and fixes shipped to mypr.pro.bd.',
  alternates: {
    canonical: 'https://mypr.pro.bd/changelog',
  },
}

interface ChangelogEntry {
  date: string
  items: string[]
}

const CHANGELOG: ChangelogEntry[] = [
  {
    date: 'January 1, 2027',
    items: [
      'Profiles keep showing "2026 in review" through the year. The 2027 review takes its place in December 2027',
    ],
  },
  {
    date: 'December 19, 2026',
    items: [
      'New: private pull requests. In Settings, connect your private repos to see your merged PRs from them. They are visible only to you and never show on your profile, feed, explore or year in review. You can disconnect any time to erase them',
    ],
  },
  {
    date: 'December 6, 2026',
    items: [
      'New: your year in review. Open "2026 in review" on any profile for a story of your year that moves on its own (tap the sides to skip, hold to pause): total PRs, best month, biggest day, streak, top repos, PRs landed in WordPress core, lines changed, and your first PR. The last slide is a card with all your numbers that fits any screen, with a button that saves it as an image',
      'Profile page titles no longer say "MyPR" twice',
      'Big profiles load faster: repo cards now show 24 at a time with a Show more button, and the activity grid sends much less code',
      'The Sync button can be used once a minute, and it tells you how long to wait',
      'Security: the site now sends standard browser security headers and rejects malformed requests',
      'The homepage has a new headline and shows a real, live MyPR profile instead of a mockup, plus a section for WordPress contributors and a short FAQ',
      'Gray text is a little darker and easier to read, and buttons for screen readers now say what they show',
      'On phones, the activity grid opens at the latest weeks, and the homepage no longer starts with a big empty gap',
      'Link previews in Slack, LinkedIn, Discord and AI tools now always get the page title and description, and profile previews say how many PRs you merged',
      'Security: your GitHub sign-in token is no longer readable from outside the app, and profiles, PRs and repos can only be changed by MyPR\'s own sync. Please sign in again',
      'The homepage now shows real totals for merged PRs, developers and PRs landed in WordPress core',
      'Profile pages now show up properly in search engines, and the site has a real robots.txt and sitemap',
      'On phones, the profile header keeps your full name visible, with the buttons on their own row',
      'WordPress core PRs that were closed on GitHub but committed to core now count as merged. They show up on your profile on the date they landed, with a "Landed in core" tag',
      'Explore now lists every developer A-Z by name, with sorting by most PRs, recent activity or newest, filters for Has PRs, Active this month and Following, letter-range filters (A–E, F–J and so on), and numbered pages',
      'Repo cards on profiles have a new look: the owner\'s avatar, merged PR count, last merge month, and lines added and removed for that repo',
      'Settings sorts repositories by owner name first, then repo name',
      'Every repository you contribute to is now shown on your profile by default. Repos you turn off in Settings stay off',
      'New accounts get their whole PR history synced right after signing in, and people with more than 1,000 merged PRs now get all of them, not just the newest 1,000',
      'Settings lists enabled repositories first and disabled ones at the bottom, each in A-Z order, so hidden repos are easy to find and turn back on',
      'Timeline PR titles now show an external link icon, since they open on GitHub in a new tab',
      'The Tweet This, Copy URLs and Download PNG buttons are gone from profile pages',
      'Pages are now wider, up to 1320px, on large screens',
    ],
  },
  {
    date: 'November 6, 2026',
    items: [
      'Your PRs now sync automatically every hour instead of once a day, so new merges show up on your profile sooner',
      'Sharing mypr.pro.bd now shows the MyPR card as the link preview image instead of an outdated photo',
      'Profiles now show total lines removed next to total lines added',
    ],
  },
  {
    date: 'November 5, 2026',
    items: [
      'Syncing in Settings is now one button that brings in your whole PR history. The date range picker is gone, and a step-by-step tracker shows what the sync is doing, with live counts',
      'A sync now only reads PRs it has not saved yet, so repeat syncs finish much faster',
      'Pages load much faster: the app now runs next to its database in Singapore, and clicking a link shows a loading screen right away instead of freezing',
      'Profile pages with many pull requests load much faster, and the About and Changelog pages now open instantly',
      'The profile activity grid now fills the full width and shows a tooltip on hover with the PR count and titles for that day',
      'New activity stats above the grid: PRs in the last year, active days, longest streak, and your busiest day',
      'The profile timeline now opens on your latest month. Pick a year and a month from the bar chart to see that month\'s PRs, and copy all of its PR links in one click',
    ],
  },
  {
    date: 'November 4, 2026',
    items: [
      'New Explore page: search developers by GitHub username and browse who merged PRs recently',
      'Follow developers from their profile, the feed, or Explore, and switch the feed between Following and Everyone',
      'Feed cards now show a Follow button, the PR number, a link to the repository, and an additions/deletions bar',
      'Profiles open with a new header: merged PRs, repos, and lines added, your top repositories, and a GitHub-style activity grid for the last year',
      'Settings now walks new users through setup with a checklist and shows live progress while a sync runs',
      'Repositories in Settings are one searchable list; toggling a repo keeps it in place and says whether it is shown on your profile',
      'Empty profiles, feeds, and repository lists now tell you what to do next',
    ],
  },
  {
    date: 'October 10, 2026',
    items: [
      'Daily auto sync (6am Bangladesh time) runs reliably again for every user, picking up newly merged PRs',
      '"Last synced" in Settings now updates after every sync, even when no new PRs were found',
    ],
  },
  {
    date: 'August 17, 2026',
    items: [
      'Navigation between pages is noticeably faster — profile, feed, and settings now load without redundant authentication round-trips.',
    ],
  },
  {
    date: 'August 10, 2026',
    items: [
      'Timeline month headers now show the total PR count for that month',
      'Each repo card in the profile repo grid has a copy button to grab all of that repo\'s PRs at once',
      'Repo names in the profile repo grid now link to the repository on GitHub',
    ],
  },
  {
    date: 'July 11, 2026',
    items: [
      'Profile timeline now groups pull requests by month for easier browsing',
      'Added quick copy actions on the profile page',
      'Repo grid on profile and settings can now expand to show more repositories',
    ],
  },
  {
    date: 'May 5, 2026',
    items: [
      'PRs now sync automatically on a daily schedule',
      'Added a Settings toggle to turn auto-sync on or off, with a persisted sync schedule',
      'Repo cards on the About page now show the GitHub icon and pull live descriptions from GitHub',
      'Cleaned up interactive elements with proper cursor styles across the app',
    ],
  },
  {
    date: 'April 23, 2026',
    items: [
      'Improved share variants for posting your PR timeline, with a restored "Copy URLs" button',
      'Fixed a hydration bug affecting the share modal',
    ],
  },
  {
    date: 'April 10, 2026',
    items: [
      'Added a "Lifetime PRs" summary card to your profile',
      'Refreshed the About page with live GitHub contribution data',
      'Polished feed cards and profile sharing UI',
      'Site rebranded to MyPR across metadata and branding',
    ],
  },
  {
    date: 'April 9, 2026',
    items: [
      'Launched the Home Feed: browse merged PRs from people you follow, with reactions',
      'Added a public About page',
      'Fixed the settings date range selector and profile timeline marker alignment',
      'Added support for showing only active repositories on public profiles',
    ],
  },
  {
    date: 'April 8, 2026',
    items: [
      'Redesigned the profile card with contribution metrics and repo avatars on the timeline',
      'Improved PR card layout with scroll animations',
      'Fixed OAuth login redirect and session persistence issues',
      'Improved mobile responsiveness across the site',
    ],
  },
]

export default function ChangelogPage() {

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header clientSession />

      <main className="flex-1 py-10">
        <AppShell>
          <div className="space-y-10">
            <div className="space-y-2">
              <h1 className="text-3xl font-bold tracking-tight text-foreground">Changelog</h1>
              <p className="text-sm text-muted-foreground sm:text-base">
                Recent features, improvements, and fixes shipped to MyPR.
              </p>
            </div>

            <div className="space-y-10">
              {CHANGELOG.map((entry) => (
                <section key={entry.date} aria-labelledby={`changelog-${entry.date}`} className="space-y-4">
                  <h2
                    id={`changelog-${entry.date}`}
                    className="font-mono text-sm font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    {entry.date}
                  </h2>
                  <ul className="space-y-2 rounded-2xl border border-border/80 bg-card px-6 py-6">
                    {entry.items.map((item) => (
                      <li key={item} className="flex gap-3 text-sm leading-7 text-foreground sm:text-base">
                        <span className="mt-2.5 h-1.5 w-1.5 flex-none rounded-full bg-primary" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </div>
        </AppShell>
      </main>

      <Footer />
      <ScrollToTop />
    </div>
  )
}

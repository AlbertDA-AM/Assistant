# Signal — Personal Market Intelligence Platform

A free, automated market-intelligence briefing across IT Services & Technology, AI,
Healthcare, Life Sciences, Regulatory Compliance, Official News, Competitor Intelligence,
Commercial Opportunity signals, and a Research Library — built for a DataArt Healthcare &
Life Sciences BD director. No server, no database, no monthly bill beyond the one small,
deliberate exception below.

This README is written for someone without a software engineering background. It explains
what the system does, what it costs, what it can't do, and how to maintain it.

## How it works, in plain language

1. Every day at 08:00 Armenia time, a free robot (GitHub Actions) wakes up, reads over 100
   free news feeds and government/academic/community APIs, removes duplicates, groups
   articles that are covering the same event, tags each one with where it probably came
   from (official government source, peer-reviewed paper, vendor press release, community
   discussion, etc.), gives it a rough 0–100 "importance" score using simple rules (not
   AI), and saves the result as a plain JSON file in the `data/` folder. This daily job
   never calls a paid AI API.
2. That robot then commits the new JSON file back into this same GitHub repository.
3. The website (hosted for free on GitHub Pages) is just HTML/CSS/JavaScript that reads
   those JSON files and displays them. There is no backend server anywhere.
4. **Once a week**, a second robot calls Claude (Anthropic's AI) automatically to write a
   synthesized executive summary of the whole week and emails it to you — this is the one
   deliberate exception to "automation never costs money" (see "What this costs" below).
5. **Any time you want deeper AI analysis on a specific article** — an executive summary,
   "why it matters," a commercial opportunity hypothesis, a score, decision-maker titles,
   concrete action items — click **✨ Analyze with AI**. The site asks for your own
   Anthropic API key (pasted once, saved only in your browser), and your browser talks
   directly to Anthropic. This is entirely optional, per-article, per-session, and never
   touches the daily robot.

## What this costs

- **Hosting, fetching, deduplication, categorization, scoring: $0/month.** GitHub Pages
  and GitHub Actions are free for a personal repository at this scale.
- **The weekly AI executive-summary email costs a small, predictable amount automatically
  — roughly a fraction of a cent per week** (one Claude call, once a week, synthesizing
  ~30 headlines into a summary). This is billed to whichever Anthropic account's key you
  put in the `ANTHROPIC_API_KEY` GitHub Secret. This was a deliberate choice you made —
  the original design had zero automated AI cost, and this is the one place that changed.
- **Clicking "✨ Analyze with AI" on individual articles** is additional, voluntary, and
  billed the same way — directly to your Anthropic account, per call, at whatever
  Anthropic's current published rate is for the model used (`claude-sonnet-5-5` — check
  anthropic.com/pricing for current rates). Realistically a few cents to a few tens of
  cents a day even with regular use.
- If anything else in this design would cost money, it was flagged for you rather than
  built silently — nothing else here does.

## What's automatic vs. what needs your click

| | Daily (free) | Weekly (small automatic AI cost) | Click "✨ Analyze with AI" (your cost) |
|---|---|---|---|
| Fetching, deduping, grouping | ✅ | | |
| Category tag, evidence-type tag | ✅ (rule-based) | | |
| Importance score (★ number) | ✅ (source tier + recency + keywords — **not** AI judgment) | | |
| Top Picks ranking (personalized) | ✅ (your own bookmark/opportunity history, no AI) | | |
| Executive summary email | | ✅ (Mondays, 10:00 Yerevan) | |
| Per-article summary, hypothesis, score, action items | | | ✅ |

## Important limitations (read before relying on this)

- **AI click-analysis results are per-device, per-browser.** They're cached in
  `localStorage`, not synced anywhere. Analyzing an article on your laptop won't show
  that analysis on your phone. Use Settings → "Export everything" regularly as a backup,
  and before switching devices.
- **Bookmarks, notes, opportunity records, and settings** are also browser-only
  (`localStorage`), for the same reason — there is no backend database. Same backup
  advice applies. (We discussed syncing this across devices via your own GitHub token as
  a future option — not built, since you chose to keep things as they are for now.)
- **"Refresh now" reloads the latest already-committed data — it cannot trigger a brand
  new live fetch.** A static site has no way to run server code on demand. To fetch sooner
  than the next scheduled run, go to the repo's **Actions** tab and run the "Daily
  intelligence fetch" workflow manually — see SETUP.md.
- **Reddit was evaluated and deliberately not used.** During this build, Reddit's RSS
  endpoints were tested directly and found too aggressively rate-limited (roughly one
  request allowed per 15–20 seconds per IP address, with some endpoints returning
  inconsistent errors) to run reliably from a shared, automated GitHub Actions runner.
  **Hacker News's free search API** is used instead for community-discussion signal — it
  has no comparable rate limit. Community items are tagged with their own
  `community-discussion` evidence type and link to the actual Hacker News discussion
  (not a copy of the underlying article), so they're never confused with reported news.
- **Google News RSS search is used as a fallback** for several publishers that block
  automated fetching outright (Modern Healthcare, HealthLeaders, GenomeWeb, MassDevice,
  MobiHealthNews, Healthcare IT News, MedCity News, Clinical Trials Arena all returned
  HTTP 403 during testing — Cloudflare-style bot blocking). This is why some articles show
  a source name without a "normal" domain — their links still work, they're just routed
  through Google News's redirect, which does resolve to the real article in a real browser
  (verified during build).
- **Geography tagging, reading-time estimates, and regulatory status labels are all rough
  keyword heuristics**, not authoritative data — feeds only give a short snippet, not full
  text, and there's no free, reliably machine-readable calendar API covering every
  regulator. Treat these as directional, not definitive.
- **The Regulatory Compliance vs. Official News split is done by source, not by reading
  every article.** Feeds that specifically track actions (recalls, final rules, CMS/MHRA/
  EMA/HIPAA/Federal Register items, EU AI Act compliance news) are assigned to Regulatory
  Compliance; general press releases and announcements from the same official bodies (FDA
  Press Releases, NHS England, WHO, EU Digital Strategy, EU Commission press corner) are
  assigned to Official News. A handful of edge-case articles may feel like they'd fit
  either bucket — this is a reasonable, transparent simplification, not content-level AI
  classification.
- **McKinsey Insights RSS and the EU Commission Press Corner feed** are general feeds, not
  health/life-sciences-specific — both are filtered client-side (in `scripts/fetch.js`
  via each feed's `requireKeywords`) to keep only relevant items.
- **Adding a competitor or RSS/HN source is a two-step process.** The Settings page lets
  you remove a tracked competitor instantly (hides it in your browser) and "add" one
  locally — but a newly-added competitor or source only gets fetched automatically once
  it's also added to `config/sources.json` in the repo. This is a static site; it cannot
  write back to its own source code.
- **arXiv and other high-volume feeds are capped at 20 items/day** (`MAX_ITEMS_PER_FEED`
  in `scripts/fetch.js`) so one very active feed can't drown out everything else, and the
  daily JSON file stays a reasonable size (~1 MB/day as tested).
- **"Top Picks Today" personalization is a simple point-boost, not machine learning.** It
  nudges ranking toward sources/sections/competitors you've bookmarked or tracked before.
  With no history yet, it's identical to pure mechanical importance ranking.

## Repo size over time

Each day adds roughly 1 MB of JSON to `data/`. Over a year that's roughly 350 MB, still
well inside GitHub's free limits, but if you run this for several years you may eventually
want to archive old `data/YYYY-MM-DD.json` files out of the repo — the site only actually
needs `data/index.json` + the dates you want browsable in Historical Archive.

## Day-to-day maintenance (no coding required for most of this)

**Add or remove an RSS source:** open `config/sources.json`, find the right section (e.g.
`"healthcare"`), and add/remove an entry in its `"feeds"` array — `{"name": "...", "url":
"...", "type": "rss"}`. Most sites publish an RSS feed at `/feed/` or `/rss.xml`.

**Add a Hacker News community-discussion source:** add `{"name": "...", "type": "hn",
"query": "search terms", "minPoints": 3, "evidenceOverride": "community-discussion"}` to
any section's `"feeds"` array. `query` supports Algolia's search syntax (quotes for exact
phrases, `OR` for alternatives). Always keep `evidenceOverride` set so these are never
confused with reported news.

**Add or remove a tracked competitor:** add/remove an entry in the top-level
`"competitors"` array in `config/sources.json` — `{"name": "...", "query": "\"Exact
Phrase\" extra keywords"}`. The `query` is a Google News search string; keep company names
in quotes and add a qualifier (like "healthcare") for very generic names.

**Change personalization (geography/commercial priorities, watchlists):** editable right
on the site's Settings page, no file editing needed.

**Change the daily fetch schedule:** edit the `cron:` line in
`.github/workflows/daily.yml` (currently `0 4 * * *` = 04:00 UTC = 08:00 Asia/Yerevan,
which has no daylight saving time, so this stays correct year-round).

**Change the weekly summary email schedule:** edit the `cron:` line in
`.github/workflows/weekly-summary.yml` (currently `0 6 * * 1` = 06:00 UTC Mondays = 10:00
Asia/Yerevan Mondays).

## Local development

```bash
npm install
npm run fetch                # runs the real fetch/dedupe/categorize pipeline, writes to data/
npm run send-weekly-summary   # manually test the weekly AI summary email (needs the 3 env vars set locally)
npm run serve                 # serves the site at http://localhost:8080 (plain Node, no build step)
```

`npm run send-weekly-summary` will skip itself harmlessly if `ANTHROPIC_API_KEY`,
`RESEND_API_KEY`, or `RECIPIENT_EMAIL` aren't set as environment variables (they're only
set automatically inside GitHub Actions, via Secrets — see SETUP.md).

## What was tested before this was handed to you

- The real fetch/dedupe/categorize pipeline was run against the actual live internet (not
  mocked) during this build, including every newly added source: NHS England, WHO, EU
  Digital Strategy, EU Commission Press Corner, and Hacker News's search API across four
  sections — all returned real, working data with no mislabeled evidence types.
- Reddit's RSS feeds were tested directly (not assumed) and found unreliable for
  automated use — see "Important limitations" above for what was actually observed.
- A real bug was caught and fixed during this build: an earlier version of the evidence-
  type matching logic could fuzzy-match a Google News publisher's name against an
  unrelated domain's name and mislabel it — this was found, fixed, and re-verified against
  live data before being shipped.
- Every feed URL in `config/sources.json` was individually checked for a real HTTP 200 +
  valid RSS/JSON response.
- The full site was exercised in a real browser (desktop width, mobile width, light mode,
  dark mode) across every view, including the new Top Picks page.
- Both GitHub Actions workflow YAMLs were validated for correct syntax.
- **What could not be tested here:** actual scheduled execution inside GitHub Actions
  (only confirmable after you push — see SETUP.md), and the weekly AI summary email send
  (no Anthropic/Resend keys available in this environment — you've already confirmed the
  daily Resend path works from your first deploy).

## Project structure

```
index.html                    The single page (client-side router drives all views)
css/                           Design tokens + layout
js/                            All frontend logic (no build step, no framework)
  app.js                       Boot, sidebar, topbar, router
  data.js                      Loads the static JSON
  store.js                     localStorage wrapper (bookmarks, notes, settings, AI cache...)
  relevance.js                 Personalized Top Picks ranking (no AI, no server)
  ai.js                        The ONLY file that calls the Anthropic API client-side
  views/                       One file per page, including toppicks.js
config/sources.json            Every feed, every competitor, scoring weights, evidence rules
scripts/fetch.js                The daily mechanical fetch/dedupe/categorize job (no AI)
scripts/send-weekly-summary.js  Weekly AI executive summary email (the one automated AI call)
scripts/serve.js                Local-only dev server
.github/workflows/daily.yml           Daily mechanical fetch (free)
.github/workflows/weekly-summary.yml  Weekly AI summary email (small automatic cost)
data/                           Committed daily JSON output (this is the "database")
```

See [SETUP.md](SETUP.md) for the numbered steps to put this on GitHub.

# Signal — Personal Market Intelligence Platform

A free, automated daily briefing across IT Services, AI, Healthcare, Life Sciences,
HealthTech/MedTech, Competitor Intelligence, Commercial Opportunity signals, a Research
Library, and Regulatory Intelligence — built for a DataArt Healthcare & Life Sciences BD
director. No server, no database, no monthly bill unless you choose to spend one.

This README is written for someone without a software engineering background. It explains
what the system does, what it costs, what it can't do, and how to maintain it.

## How it works, in plain language

1. Every day at 08:00 Armenia time, a free robot (GitHub Actions) wakes up, reads about 95
   free news feeds and government/academic APIs, removes duplicates, groups articles that
   are covering the same event, tags each one with where it probably came from (official
   government source, peer-reviewed paper, vendor press release, etc.), gives it a rough
   0–100 "importance" score using simple rules (not AI), and saves the result as a plain
   JSON file in the `data/` folder. It then emails you a headlines-only summary.
2. That robot then commits the new JSON file back into this same GitHub repository.
3. The website (hosted for free on GitHub Pages) is just HTML/CSS/JavaScript that reads
   those JSON files and displays them. There is no backend server anywhere.
4. When you want real AI analysis — an executive summary, "why it matters," a commercial
   opportunity hypothesis, a score, discovery questions — you click **✨ Analyze with AI**
   on any article. The site asks for your own Anthropic API key (pasted once, saved only
   in your browser), and your browser talks directly to Anthropic. This never touches the
   daily robot, never costs the free automation anything, and is entirely optional,
   per-article, per-session.

## What this costs

- **Hosting, fetching, deduplication, categorization, scoring, and the daily email: $0/month.**
  GitHub Pages and GitHub Actions are free for a personal repository at this scale.
  Resend's free tier covers 100 emails/day (you'll use 1/day).
- **The only possible cost is your own, voluntary use of "✨ Analyze with AI."** You pay
  Anthropic directly, per API call, at whatever Anthropic's current published rate is for
  the model used (`claude-sonnet-5-5` — check anthropic.com/pricing for current rates).
  A single article analysis is a short request (roughly a few hundred words in, a few
  hundred out) — inexpensive, but add up your own usage if you click it often. The
  Settings page shows nothing about this cost automatically; the app deliberately does not
  guess a dollar figure since pricing can change, but you can see the exact prompts being
  sent in `js/ai.js` if you want to estimate.
- If anything else in this design would cost money, it was flagged for you rather than
  built silently — nothing else here does.

## What's automatic vs. what needs your click

| | Automatic (daily, free) | Click "✨ Analyze with AI" (your key, your cost) |
|---|---|---|
| Fetching, deduping, grouping | ✅ | |
| Category tag, evidence-type tag | ✅ (rule-based) | |
| Importance score (★ number) | ✅ (source tier + recency + keywords — **not** AI judgment) | |
| Executive summary / "why it matters" | | ✅ |
| Commercial opportunity hypothesis + score | | ✅ |
| Decision-maker titles, discovery questions | | ✅ |
| Daily headlines email | ✅ (headlines + links only, no AI) | |

**This trade-off is intentional and non-negotiable per the original brief:** the
zero-cost automated path never calls a paid AI API. Real AI judgment is always opt-in,
always at your own API cost, always computed in your browser in that session.

## Important limitations (read before relying on this)

- **AI results are per-device, per-browser.** They're cached in `localStorage`, not synced
  anywhere. Analyzing an article on your laptop won't show that analysis on your phone.
  Use Settings → "Export everything" regularly as a backup, and before switching devices.
- **Bookmarks, notes, opportunity records, and settings** are also browser-only
  (`localStorage`), for the same reason — there is no backend database. Same backup advice
  applies.
- **"Refresh now" reloads the latest already-committed data — it cannot trigger a brand
  new live fetch.** A static site has no way to run server code on demand. To fetch sooner
  than the next scheduled run, go to the repo's **Actions** tab and run the workflow
  manually ("Run workflow" button) — see SETUP.md.
- **Google News RSS search is used as a fallback** for several publishers that block
  automated fetching outright (Modern Healthcare, HealthLeaders, GenomeWeb, MassDevice,
  MobiHealthNews, Healthcare IT News, MedCity News, Clinical Trials Arena all returned
  HTTP 403 during testing — Cloudflare-style bot blocking). This is why some articles show
  a source name without a "normal" domain — their links still work, they're just routed
  through Google News's redirect, which does resolve to the real article in a real browser
  (verified during build).
- **Geography tagging is a rough keyword heuristic**, not real geolocation — it scans the
  headline/summary text for country names and a few regulator acronyms (FDA → US, MHRA →
  UK, etc.). It will miss or mis-tag some articles.
- **Reading-time estimates in the Research Library are approximate.** Feeds only provide a
  short snippet, not full article text, so the estimate is based on that snippet's length,
  not the real article.
- **Regulatory status labels** (Proposed/Finalized/Effective/Amended) are detected by
  scanning the headline for those words — there's no structured government calendar API
  that's both free and reliably machine-readable across all five regulators listed in the
  brief (FDA/CMS/HHS/EU/MHRA/NIST), so this is a simplification, not a true calendar.
  Regulatory data (FDA, NIST) is otherwise genuinely official-source-fed.
- **McKinsey Insights RSS** is a general business-insights feed, not healthcare-specific —
  it's filtered client-side (in `scripts/fetch.js`) to only keep items whose text mentions
  health/pharma/clinical/etc. keywords, to avoid unrelated items drowning out real signal.
- **Adding a competitor or source is a two-step process.** The Settings page lets you
  remove a tracked competitor instantly (hides it in your browser), and "add" one locally
  — but a newly-added competitor shows a "no data yet" message with a live Google News
  search link until you also add it to `config/sources.json` in the repo (see below) so
  the next scheduled run actually fetches it. This is a static site; it cannot write back
  to its own source code.
- **SEC EDGAR full-text search** is scoped to keyword-matched 8-K filings (healthcare
  partnership/acquisition terms) rather than every company's every filing — the generic
  "all filings" feed was tested and found too noisy (any public company's routine filing
  would appear) to be useful signal.
- **arXiv and other high-volume feeds are capped at 20 items/day** (`MAX_ITEMS_PER_FEED` in
  `scripts/fetch.js`) so one very active feed can't drown out everything else, and so the
  daily JSON file stays a reasonable size (~1 MB/day as tested; this will grow the repo by
  roughly that much per day over time — see "Repo size" below).

## Repo size over time

Each day adds roughly 1 MB of JSON to `data/`. Over a year that's roughly 350 MB, which is
still well inside GitHub's free limits, but if you run this for several years you may
eventually want to archive old `data/YYYY-MM-DD.json` files out of the repo (e.g., into a
separate archive branch or a zip you keep locally) — the site only actually needs
`data/index.json` + the dates you want browsable in Historical Archive.

## Day-to-day maintenance (no coding required for most of this)

**Add or remove an RSS source:** open `config/sources.json`, find the right section (e.g.
`"healthcare"`), and add/remove an entry in its `"feeds"` array — `{"name": "...", "url":
"...", "type": "rss"}`. Most sites publish an RSS feed at `/feed/` or `/rss.xml`.

**Add or remove a tracked competitor:** add/remove an entry in the top-level
`"competitors"` array in `config/sources.json` — `{"name": "...", "query": "\"Exact
Phrase\" extra keywords"}`. The `query` is a Google News search string; keep company names
in quotes and add a qualifier (like "healthcare") for very generic names (e.g. Accenture,
Deloitte) so results stay relevant.

**Change personalization (geography/commercial priorities):** these are editable right on
the site's Settings page, no file editing needed (saved to your browser).

**Change the email schedule:** edit the `cron:` line in
`.github/workflows/daily.yml`. It's currently `0 4 * * *` (04:00 UTC = 08:00 Asia/Yerevan,
which has no daylight saving time, so this stays correct year-round).

## Local development

```bash
npm install
npm run fetch     # runs the real fetch/dedupe/categorize pipeline, writes to data/
npm run serve     # serves the site at http://localhost:8080 (plain Node, no build step)
```

`npm run send-email` will skip itself harmlessly if `RESEND_API_KEY` / `RECIPIENT_EMAIL`
aren't set as environment variables (they're only set automatically inside GitHub Actions,
via Secrets — see SETUP.md).

## What was tested before this was handed to you

- The real fetch/dedupe/categorize pipeline was run against the actual live internet
  (not mocked) during the build: 95 sources, ~1,200 real articles with real working links,
  deduplication and same-event clustering confirmed working, evidence-type tagging
  confirmed across official/peer-reviewed/preprint/vendor/analyst/independent sources.
- Every feed URL in `config/sources.json` was individually checked for a real HTTP 200 +
  valid RSS/JSON response before being included.
- The full site was exercised in a real browser (desktop width, mobile width, light mode,
  dark mode) — Daily Briefing, all 5 industry sections, Competitor Intelligence (all 23
  companies), Opportunity Radar, Research Library, Regulatory Calendar, Search, Bookmarks,
  Settings, Historical Archive. Bookmarking, filtering, and search were click-tested and
  confirmed to persist correctly.
- The GitHub Actions workflow YAML was validated for correct syntax.
- **What could not be tested here:** actual scheduled execution inside GitHub Actions
  (only confirmable after you push this to GitHub — see SETUP.md), the Resend email send
  (no API key available in this environment), and the live "Analyze with AI" call (needs
  your own Anthropic API key, which should never be typed anywhere but your own browser).

## Project structure

```
index.html              The single page (client-side router drives all views)
css/                    Design tokens + layout (DataArt brand colors, Arial)
js/                     All frontend logic (no build step, no framework)
  app.js                Boot, sidebar, topbar, router
  data.js                Loads the static JSON
  store.js              localStorage wrapper (bookmarks, notes, settings, AI cache...)
  ai.js                 The ONLY file that calls the Anthropic API (client-side, your key)
  views/                One file per page
config/sources.json     Every feed, every competitor, scoring weights, evidence rules
scripts/fetch.js        The daily mechanical fetch/dedupe/categorize job (no AI)
scripts/send-email.js   Headlines-only daily email via Resend
scripts/serve.js        Local-only dev server
.github/workflows/      The daily GitHub Actions automation
data/                   Committed daily JSON output (this is the "database")
```

See [SETUP.md](SETUP.md) for the numbered steps to put this on GitHub.

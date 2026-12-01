# GitHub Setup Guide

Follow these in order. Nothing here was done for you automatically — per your request,
I did not create, push to, or authenticate against any GitHub repo. Everything below you
do yourself, in your own GitHub account.

Replace `YOUR_USERNAME` and `signal` (the repo name) with whatever you actually choose.

## Updating your existing deployment (do this first if you already pushed once)

If you already have this live on GitHub Pages from a first deploy, you don't need to
redo steps 1–3 below. Just:

1. In Finder, select everything in this project folder **except** `node_modules` and
   `.git` (same as your first deploy — reveal hidden files with **Cmd+Shift+.** so you
   don't miss `.github`), and drag it into your repo via **Add file → Upload files** on
   GitHub. This overwrites every changed file and adds every new one.
2. **Delete** `scripts/send-email.js` from the repo if it's still there (open the file on
   GitHub → trash-can icon → commit) — it's been replaced by
   `scripts/send-weekly-summary.js` and is no longer used by any workflow.
3. Add one new secret (**Settings → Secrets and variables → Actions → New repository
   secret**): name it exactly `ANTHROPIC_API_KEY`, value = an API key from
   console.anthropic.com (see "Using ✨ Analyze with AI" below for how to get one — this
   is the same kind of key, just also given to the automation for the weekly email).
4. In the **Actions** tab, you should now see two workflows: "Daily intelligence fetch"
   and "Weekly AI executive summary email." Run the weekly one manually once (**Run
   workflow**) to confirm it sends — check the inbox you configured.

That's the whole update. The rest of this file is the original from-scratch guide, kept
for reference.

## 1. Create the repository

1. Go to github.com → **New repository**.
2. Name it (e.g. `signal`). Keep it **Private** if you'd like — GitHub Pages works fine
   on private repos with a paid plan, or make it **Public** if you're fine with the (not
   linked-to-anywhere, "security through obscurity") URL being technically guessable. If
   unsure, Public is simpler and still free for Pages; just don't publish the URL anywhere
   public.
3. Do **not** initialize it with a README, .gitignore, or license — this project already
   has all of that; adding them on GitHub's side first would just create a conflict.

## 2. Push this code

From a terminal, inside this project folder:

```bash
git add -A
git commit -m "Initial commit: Signal intelligence platform"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/signal.git
git push -u origin main
```

If you use SSH instead of HTTPS for GitHub, use the `git@github.com:YOUR_USERNAME/signal.git`
form instead.

## 3. Enable GitHub Pages

1. In your new repo on GitHub.com, go to **Settings → Pages**.
2. Under "Build and deployment", set **Source** to **Deploy from a branch**.
3. Set **Branch** to `main` and folder to `/ (root)`. Save.
4. GitHub will give you a URL like `https://YOUR_USERNAME.github.io/signal/` — it can take
   a minute or two to go live the first time.

## 4. Add the three secrets

The weekly summary email needs a Resend account (free, 100 emails/day, no credit card
required for the free tier as of this writing — verify current terms at resend.com when
you sign up) and an Anthropic account (the weekly AI call is the one piece of automation
that costs a small, real amount — see README "What this costs").

1. Go to **resend.com**, sign up, and create an API key (Dashboard → API Keys → Create).
   Copy the key (starts with `re_`).
2. Go to **console.anthropic.com**, sign up or sign in, add a payment method under
   Settings → Billing, then create a key under Settings → API Keys. Copy it.
3. In your GitHub repo, go to **Settings → Secrets and variables → Actions → New
   repository secret**, and add all three:
   - `RESEND_API_KEY` — the Resend key from step 1
   - `RECIPIENT_EMAIL` — the email address you want the weekly summary sent to
   - `ANTHROPIC_API_KEY` — the Anthropic key from step 2
4. Resend's free tier sends from `onboarding@resend.dev` by default, which works
   immediately with no setup — mail may occasionally land in spam the first time since
   it's a shared sending domain; mark it "not spam" once. If you later want mail to come
   from your own domain, verify a domain in Resend's dashboard and add a repo variable/
   secret `RESEND_FROM` set to e.g. `Signal <signal@yourdomain.com>` — the code already
   reads that if present (`scripts/send-weekly-summary.js`).

## 5. Confirm the automation

1. In your repo, go to the **Actions** tab. You should see two workflows: "Daily
   intelligence fetch" and "Weekly AI executive summary email".
2. Click "Daily intelligence fetch", then **Run workflow** (top right) to trigger it
   manually right now, rather than waiting for 08:00 Armenia time.
3. Watch it run (takes a couple of minutes). Green check = success. If it fails, click
   into the failed step to read the error — the most common first-time issue is a typo in
   one of the secret names above.
4. Once it succeeds, check your repo's `data/` folder on GitHub — you should see a new
   `YYYY-MM-DD.json` file committed by "signal-bot", plus an updated `index.json` and
   `run-log.json`.
5. Visit your Pages URL from step 3 — you should see real data on the Daily Briefing page.
6. Click "Weekly AI executive summary email", then **Run workflow** to trigger it
   manually once too. Check the inbox you configured — you should receive one email with
   the AI-written executive summary (no raw headline list) within a minute or two.

From here on, the daily fetch repeats every day at 08:00 Asia/Yerevan time, and the AI
summary email repeats every Monday at 10:00 Asia/Yerevan, with zero further action from
you — unless GitHub Actions' free minutes are ever exhausted (very unlikely at this
scale: a public repo gets unlimited Actions minutes, and a private repo gets 2,000 free
minutes/month — these jobs use only a few minutes total per week).

## 6. Using "✨ Analyze with AI"

1. Get your own key at **console.anthropic.com** (requires your own Anthropic account and
   billing — this is the one part of this whole system that can cost real money, and only
   when you choose to click Analyze).
2. On the live site, go to **Settings → ✨ AI Analysis**, paste the key, click **Save key**.
3. It's now stored only in that browser. Click **✨ Analyze with AI** on any article.

## Troubleshooting

- **"No data available yet"** on the site: the first Actions run hasn't completed. See
  step 5 above.
- **Weekly summary email didn't arrive:** check Actions → the latest "Weekly AI executive
  summary email" run → its step logs for the actual error. Common causes: a typo'd secret
  name, a Resend account needing email verification on first signup, or an Anthropic
  account missing a payment method.
- **A specific source keeps failing** in the health check: this is expected occasionally —
  publishers sometimes rate-limit or temporarily block automated requests. The site is
  designed to keep working with partial data; see `data/run-log.json` or the sidebar
  health dot for details. If one source fails every single day, remove or replace it in
  `config/sources.json` (see README.md's maintenance section).

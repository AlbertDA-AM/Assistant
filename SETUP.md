# GitHub Setup Guide

Follow these in order. Nothing here was done for you automatically — per your request,
I did not create, push to, or authenticate against any GitHub repo. Everything below you
do yourself, in your own GitHub account.

Replace `YOUR_USERNAME` and `signal` (the repo name) with whatever you actually choose.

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

## 4. Add the two email secrets

The daily email needs a Resend account (free, 100 emails/day, no credit card required for
the free tier as of this writing — verify current terms at resend.com when you sign up).

1. Go to **resend.com**, sign up, and create an API key (Dashboard → API Keys → Create).
2. Copy the key (starts with `re_`).
3. In your GitHub repo, go to **Settings → Secrets and variables → Actions → New
   repository secret**.
4. Add a secret named exactly `RESEND_API_KEY`, value = the key you copied.
5. Add a second secret named exactly `RECIPIENT_EMAIL`, value = the email address you want
   the daily briefing sent to (this can be your own DataArt email or any inbox you check).
6. Resend's free tier sends from `onboarding@resend.dev` by default, which works
   immediately with no setup — mail may occasionally land in spam the first time since
   it's a shared sending domain; mark it "not spam" once. If you later want mail to come
   from your own domain, verify a domain in Resend's dashboard and add a third repo
   variable/secret `RESEND_FROM` set to e.g. `Signal <signal@yourdomain.com>` — the code
   already reads that if present (`scripts/send-email.js`).

## 5. Confirm the automation

1. In your repo, go to the **Actions** tab. You should see a workflow called "Daily
   intelligence fetch".
2. Click it, then click **Run workflow** (top right) to trigger it manually right now,
   rather than waiting for 08:00 Armenia time.
3. Watch it run (takes a couple of minutes). Green check = success. If it fails, click
   into the failed step to read the error — the most common first-time issue is a typo in
   one of the two secret names above.
4. Once it succeeds, check your repo's `data/` folder on GitHub — you should see a new
   `YYYY-MM-DD.json` file committed by "signal-bot", plus an updated `index.json` and
   `run-log.json`.
5. Check the email inbox you configured — you should receive the headlines-only daily
   briefing within a minute or two of the workflow finishing.
6. Visit your Pages URL from step 3 — you should see real data on the Daily Briefing page.

From here on, this repeats automatically every day at 08:00 Asia/Yerevan time with zero
further action from you — unless GitHub Actions' free minutes are ever exhausted (very
unlikely at this scale: a public repo gets unlimited Actions minutes, and a private repo
gets 2,000 free minutes/month — this job uses only a few minutes per day).

## 6. Using "✨ Analyze with AI"

1. Get your own key at **console.anthropic.com** (requires your own Anthropic account and
   billing — this is the one part of this whole system that can cost real money, and only
   when you choose to click Analyze).
2. On the live site, go to **Settings → ✨ AI Analysis**, paste the key, click **Save key**.
3. It's now stored only in that browser. Click **✨ Analyze with AI** on any article.

## Troubleshooting

- **"No data available yet"** on the site: the first Actions run hasn't completed. See
  step 5 above.
- **Email didn't arrive:** check Actions → the latest run → "Send headlines-only email"
  step's log for the actual Resend error. Common causes: typo'd secret name, or Resend
  account needing email verification on first signup.
- **A specific source keeps failing** in the health check: this is expected occasionally —
  publishers sometimes rate-limit or temporarily block automated requests. The site is
  designed to keep working with partial data; see `data/run-log.json` or the sidebar
  health dot for details. If one source fails every single day, remove or replace it in
  `config/sources.json` (see README.md's maintenance section).

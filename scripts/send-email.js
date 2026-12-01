// Sends a headlines-only daily email (source + link only, no AI summaries — the automated
// job never calls a paid AI API). Uses Resend's free tier (100 emails/day). Reads the
// RESEND_API_KEY and RECIPIENT_EMAIL from environment variables (set as GitHub Secrets in CI,
// never committed to the repo).
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const SOURCES_PATH = path.join(ROOT, 'config', 'sources.json');

const MAX_PER_SECTION = 8;
const FROM_ADDRESS = process.env.RESEND_FROM || 'Signal <onboarding@resend.dev>';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderSection(label, color, articles) {
  if (!articles || articles.length === 0) return '';
  const rows = articles
    .slice(0, MAX_PER_SECTION)
    .map(
      (a) => `
      <tr>
        <td style="padding:6px 0;border-bottom:1px solid #e2e6e9;">
          <a href="${escapeHtml(a.link)}" style="color:#1a316d;text-decoration:none;font-weight:bold;">${escapeHtml(a.title)}</a>
          <div style="font-size:12px;color:#707477;margin-top:2px;">${escapeHtml(a.source)}${a.publishedAt ? ' &middot; ' + new Date(a.publishedAt).toUTCString().slice(0, 16) : ''}</div>
        </td>
      </tr>`
    )
    .join('');
  return `
    <h2 style="font-family:Arial,Helvetica,sans-serif;font-size:16px;color:#0a1e53;border-left:4px solid ${color || '#3453ad'};padding-left:8px;margin:24px 0 8px;">${escapeHtml(label)}</h2>
    <table width="100%" cellpadding="0" cellspacing="0">${rows}</table>`;
}

export async function buildEmailHtml() {
  const sourcesCfg = JSON.parse(await fs.readFile(SOURCES_PATH, 'utf-8'));
  const index = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'index.json'), 'utf-8'));
  const date = index.latest;
  const day = JSON.parse(await fs.readFile(path.join(DATA_DIR, `${date}.json`), 'utf-8'));
  const runLog = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'run-log.json'), 'utf-8'));

  const colorMap = {
    '--c-blue-400': '#3453ad',
    '--c-purple-600': '#5c4089',
    '--c-turquoise-400': '#2bc6bf',
    '--c-sky-400': '#53cff8',
    '--c-orange-600': '#e58d00',
    '--c-yellow-600': '#ffc90f',
    '--c-turquoise-800': '#067c7a',
    '--c-blue-600': '#1a316d'
  };

  let body = `<p style="font-family:Arial,Helvetica,sans-serif;color:#2c3337;">Daily Signal briefing for ${escapeHtml(date)}. ${day.counts.totalArticles} articles from ${runLog.totalSources - runLog.failedCount}/${runLog.totalSources} sources${runLog.failedCount > 0 ? ` (${runLog.failedCount} source${runLog.failedCount === 1 ? '' : 's'} failed today — see the site's health check)` : ''}. Headlines only — click ✨ Analyze with AI on the site for summaries, scoring and commercial read.</p>`;

  body += renderSection('Top developments today', '#0a1e53', day.topDevelopments);

  for (const [key, sectionCfg] of Object.entries(sourcesCfg.sections)) {
    body += renderSection(sectionCfg.label, colorMap[sectionCfg.color], day.sections[key]);
  }

  return `<!doctype html><html><body style="margin:0;padding:16px;background:#f1f2f2;">
    <div style="max-width:640px;margin:0 auto;background:#ffffff;padding:24px;border:1px solid #e2e6e9;border-radius:6px;">
      <h1 style="font-family:Arial,Helvetica,sans-serif;font-size:20px;color:#0a1e53;margin:0 0 4px;">Signal — Daily Briefing</h1>
      ${body}
      <p style="font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#a1a4a6;margin-top:24px;">Mechanically generated — no AI judgment applied. Open the site to run AI analysis on demand with your own key.</p>
    </div>
  </body></html>`;
}

async function main() {
  const apiKey = process.env.RESEND_API_KEY;
  const recipient = process.env.RECIPIENT_EMAIL;

  if (!apiKey || !recipient) {
    console.log('RESEND_API_KEY or RECIPIENT_EMAIL not set — skipping email send (this is expected until GitHub Secrets are configured).');
    return;
  }

  const html = await buildEmailHtml();
  const index = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'index.json'), 'utf-8'));

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: FROM_ADDRESS,
      to: [recipient],
      subject: `Signal — Daily Briefing, ${index.latest}`,
      html
    })
  });

  const resBody = await res.text();
  if (!res.ok) {
    throw new Error(`Resend API error ${res.status}: ${resBody}`);
  }
  console.log('Email sent successfully:', resBody);
}

main().catch((err) => {
  console.error('send-email.js failed:', err);
  process.exit(1);
});

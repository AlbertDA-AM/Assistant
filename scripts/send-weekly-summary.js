// Weekly AI executive-summary email. Runs once a week (Monday 10:00 Asia/Yerevan), NOT
// daily — this is the one place in the whole automation that calls a paid AI API on a
// schedule rather than on your own click, a deliberate, explicit exception you asked for
// (see README "What this costs"). It reads the last 7 days of already-committed mechanical
// data, asks Claude for one synthesized executive summary (no raw headline list — just the
// narrative), and emails that via Resend. Needs three GitHub Secrets: ANTHROPIC_API_KEY,
// RESEND_API_KEY, RECIPIENT_EMAIL.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');

const ANTHROPIC_MODEL = 'claude-sonnet-5-5';
const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const DAYS_BACK = 7;
const TOP_N = 30;
const FROM_ADDRESS = process.env.RESEND_FROM || 'Signal <onboarding@resend.dev>';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function extractJson(text) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('Model did not return parseable JSON.');
  return JSON.parse(candidate.slice(start, end + 1));
}

async function loadLastWeekArticles() {
  const index = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'index.json'), 'utf-8'));
  const dates = (index.dates || []).slice(0, DAYS_BACK);
  const all = [];
  for (const date of dates) {
    try {
      const day = JSON.parse(await fs.readFile(path.join(DATA_DIR, `${date}.json`), 'utf-8'));
      all.push(...Object.values(day.sections).flat());
    } catch {
      /* a day file may be missing if the repo is brand new — skip it */
    }
  }
  return { dates, articles: all };
}

const SYSTEM_PROMPT = `You are a market-intelligence analyst producing the weekly executive briefing for a DataArt Business Development director focused on Healthcare & Life Sciences. You are given a list of this week's top headlines (title, source, section, evidence type) and must synthesize a week-in-review. Never claim a company is already a DataArt customer or confirmed buyer — commercial opportunity content is always a hypothesis. Do not invent facts beyond what the headlines state. If a category genuinely has nothing relevant this week, return an empty list for it rather than inventing content. Output ONLY one JSON object, no prose outside it.`;

function buildPrompt(dates, articles) {
  const ranked = [...articles].sort((a, b) => b.importanceScore - a.importanceScore).slice(0, TOP_N);
  const list = ranked
    .map((a, i) => `${i + 1}. [${a.section}] ${a.title} (${a.source}, evidence: ${a.evidenceType})`)
    .join('\n');
  return `Week covered: ${dates[dates.length - 1] || ''} to ${dates[0] || ''}\n\nThis week's top developments across all sections:\n${list}\n\nReturn a JSON object with exactly these keys:
{
  "executiveSummary": "4-6 sentence synthesis of the whole week, for a time-pressed BD director who did not read anything else this week",
  "emergingTrends": ["3-5 short bullet phrases"],
  "regulatoryChanges": ["0-4 short bullet phrases, only if regulatory items are present in the list"],
  "commercialOpportunities": ["3-5 short bullet phrases, framed as hypotheses"],
  "competitorActivity": ["0-4 short bullet phrases, only if competitor-relevant items are present"],
  "recommendedReading": ["titles of the 3-5 single most important items from the list above, verbatim"],
  "actionItems": ["2-4 concrete next steps a BD director could take this coming week based on the week as a whole"]
}`;
}

async function callClaude(apiKey, userPrompt) {
  const res = await fetch(ANTHROPIC_API_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: ANTHROPIC_MODEL,
      max_tokens: 16000,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userPrompt }]
    })
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`Anthropic API error: ${body?.error?.message || res.status}`);
  const text = (body.content || []).map((b) => b.text || '').join('');
  if (!text.trim()) {
  throw new Error(
    `Model did not return parseable JSON. stop_reason: ${body.stop_reason}, content block types: ${(body.content || []).map((b) => b.type).join(',') || 'none'}`
  );
}
  return extractJson(text);
}

function bulletsHtml(label, items) {
  if (!items || items.length === 0) return '';
  return `
    <h3 style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#0f172a;margin:18px 0 6px;">${escapeHtml(label)}</h3>
    <ul style="font-family:Arial,Helvetica,sans-serif;font-size:13.5px;color:#334155;margin:0;padding-left:20px;">
      ${items.map((i) => `<li style="margin-bottom:4px;">${escapeHtml(i)}</li>`).join('')}
    </ul>`;
}

function buildEmailHtml(summary, dates) {
  const range = dates.length ? `${dates[dates.length - 1]} to ${dates[0]}` : '';
  return `<!doctype html><html><body style="margin:0;padding:16px;background:#f1f5f9;">
    <div style="max-width:640px;margin:0 auto;background:#ffffff;padding:28px;border:1px solid #e2e8f0;border-radius:10px;">
      <h1 style="font-family:Arial,Helvetica,sans-serif;font-size:21px;color:#0f172a;margin:0 0 4px;">Signal — Weekly Executive Summary</h1>
      <p style="font-family:Arial,Helvetica,sans-serif;font-size:12.5px;color:#64748b;margin:0 0 18px;">Week of ${escapeHtml(range)}</p>
      <p style="font-family:Arial,Helvetica,sans-serif;font-size:14.5px;color:#1e293b;line-height:1.55;">${escapeHtml(summary.executiveSummary || '')}</p>
      ${bulletsHtml('Emerging trends', summary.emergingTrends)}
      ${bulletsHtml('Regulatory changes', summary.regulatoryChanges)}
      ${bulletsHtml('Commercial opportunities (hypotheses)', summary.commercialOpportunities)}
      ${bulletsHtml('Competitor activity', summary.competitorActivity)}
      ${bulletsHtml('Recommended reading', summary.recommendedReading)}
      ${bulletsHtml('Action items', summary.actionItems)}
      <p style="font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#94a3b8;margin-top:26px;">AI-generated interpretation (Claude, called automatically once a week with your own Anthropic API key, billed to your account) — commercial items are hypotheses, not confirmed facts. Open the site for full daily detail and per-article analysis.</p>
    </div>
  </body></html>`;
}

async function main() {
  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  const recipient = process.env.RECIPIENT_EMAIL;

  if (!anthropicKey || !resendKey || !recipient) {
    console.log('ANTHROPIC_API_KEY, RESEND_API_KEY or RECIPIENT_EMAIL not set — skipping weekly summary email.');
    return;
  }

  const { dates, articles } = await loadLastWeekArticles();
  if (articles.length === 0) {
    console.log('No data available yet for the past week — skipping weekly summary email.');
    return;
  }

  const summary = await callClaude(anthropicKey, buildPrompt(dates, articles));
  const html = buildEmailHtml(summary, dates);

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: FROM_ADDRESS,
      to: [recipient],
      subject: `Signal — Weekly Executive Summary (${dates[0] || ''})`,
      html
    })
  });
  const resBody = await res.text();
  if (!res.ok) throw new Error(`Resend API error ${res.status}: ${resBody}`);
  console.log('Weekly summary email sent successfully:', resBody);
}

main().catch((err) => {
  console.error('send-weekly-summary.js failed:', err);
  process.exit(1);
});

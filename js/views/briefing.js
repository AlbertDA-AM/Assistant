import { escapeHtml } from '../helpers.js';
import { renderArticleCard, bindArticleCardEvents } from '../article-card.js';
import { Store } from '../store.js';
import { analyzeBriefing } from '../ai.js';
import { getRunLog } from '../data.js';

function execSummaryBlock(briefingAi) {
  if (!briefingAi) return '';
  return `
    <div style="margin-top:10px;">
      <p><strong>Executive summary:</strong> ${escapeHtml(briefingAi.executiveSummary || '')}</p>
      ${renderBulletGroup('Emerging trends', briefingAi.emergingTrends)}
      ${renderBulletGroup('Regulatory changes', briefingAi.regulatoryChanges)}
      ${renderBulletGroup('Commercial opportunities (hypotheses)', briefingAi.commercialOpportunities)}
      ${renderBulletGroup('Competitor activity', briefingAi.competitorActivity)}
      ${renderBulletGroup('Recommended reading', briefingAi.recommendedReading)}
      ${renderBulletGroup('Action items', briefingAi.actionItems)}
      <p class="help-text">AI-generated interpretation, generated client-side with your own API key — treat opportunity items as hypotheses.</p>
    </div>`;
}

function renderBulletGroup(label, items) {
  if (!items || items.length === 0) return '';
  return `<div style="margin-top:8px;"><strong>${escapeHtml(label)}:</strong><ul style="margin:4px 0 0 18px;">${items.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul></div>`;
}

export async function renderBriefing(container, { day, date }) {
  const briefingCache = Store.getAiCache();
  const briefingKey = `briefing-${date}`;
  const briefingAi = briefingCache[briefingKey];
  let runLog = null;
  try { runLog = await getRunLog(); } catch { /* run-log may not exist on first ever load */ }

  const healthHtml = runLog
    ? `<div class="health-box">
        <div class="health-stat"><strong>${runLog.totalSources - runLog.failedCount}/${runLog.totalSources}</strong>sources healthy</div>
        <div class="health-stat"><strong>${day.counts.totalArticles}</strong>articles today</div>
        <div class="health-stat"><strong>${new Date(runLog.finishedAt || runLog.startedAt).toLocaleString()}</strong>last updated</div>
        <div class="health-stat"><strong>~04:00 UTC</strong>next scheduled update (08:00 Yerevan)</div>
      </div>`
    : '';

  container.innerHTML = `
    <h1 class="page-title">Daily Intelligence Briefing</h1>
    <p class="page-subtitle">${escapeHtml(date)} — mechanically fetched, deduplicated and scored. No AI judgment unless you click below.</p>
    ${healthHtml}
    <div class="card card-exec-summary">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <strong>Executive Summary</strong>
        <button class="btn btn-ai" id="briefing-ai-btn">${briefingAi ? '✨ Re-analyze today' : '✨ Analyze with AI'}</button>
      </div>
      <div id="briefing-ai-content">${execSummaryBlock(briefingAi)}</div>
      <div id="briefing-ai-status"></div>
    </div>
    <h2 class="section-heading">Top 10 developments today</h2>
    <div id="top-developments"></div>
  `;

  const articlesById = new Map(day.topDevelopments.map((a) => [a.id, a]));
  const topDiv = container.querySelector('#top-developments');
  topDiv.innerHTML = day.topDevelopments.map((a, i) => renderArticleCard(a, { index: i + 1 })).join('');
  bindArticleCardEvents(topDiv, articlesById);

  const briefBtn = container.querySelector('#briefing-ai-btn');
  briefBtn.addEventListener('click', async () => {
    const apiKey = Store.getAiKey();
    const statusEl = container.querySelector('#briefing-ai-status');
    if (!apiKey) {
      statusEl.innerHTML = `<p class="help-text" style="color:var(--accent-warn);">Add your Anthropic API key in Settings first.</p>`;
      return;
    }
    briefBtn.disabled = true;
    briefBtn.textContent = '⏳ Analyzing…';
    try {
      const result = await analyzeBriefing(apiKey, day.topDevelopments);
      Store.setAiCacheEntry(briefingKey, result);
      container.querySelector('#briefing-ai-content').innerHTML = execSummaryBlock(result);
      briefBtn.textContent = '✨ Re-analyze today';
    } catch (err) {
      statusEl.innerHTML = `<p class="help-text" style="color:#c0392b;">AI analysis failed: ${escapeHtml(err.message)}</p>`;
    } finally {
      briefBtn.disabled = false;
    }
  });
}

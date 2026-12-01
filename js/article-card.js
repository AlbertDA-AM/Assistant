import { escapeHtml, timeAgo, EVIDENCE_LABELS, SECTION_LABELS } from './helpers.js';
import { Store } from './store.js';
import { analyzeArticle } from './ai.js';

const SECTION_COLOR_VARS = {
  'it-services': '--accent-itservices',
  ai: '--accent-ai',
  healthcare: '--accent-healthcare',
  'life-sciences': '--accent-lifesciences',
  regulatory: '--accent-regulatory',
  'official-news': '--accent-official',
  opportunity: '--accent-opportunity',
  research: '--accent-research',
  competitor: '--accent-competitor'
};

function aiBlockHtml(ai) {
  if (!ai) return '';
  return `
    <div class="article-ai-block">
      ${ai.executiveSummary ? `<p class="ai-block-summary">${escapeHtml(ai.executiveSummary)}</p>` : ''}
      ${ai.whyItMatters ? `<p><span class="ai-label">Why it matters</span>${escapeHtml(ai.whyItMatters)}</p>` : ''}
      ${ai.commercialHypothesis ? `<p><span class="ai-label">Commercial hypothesis</span>${escapeHtml(ai.commercialHypothesis)}</p>` : ''}
      ${
        ai.opportunityScore
          ? `<div class="opp-breakdown" style="border-top:none;margin-top:8px;padding-top:0;">
              <span><strong>${ai.opportunityScore.total}/100</strong> opportunity score (confidence: ${escapeHtml(ai.confidence || 'n/a')})</span>
              <span>Capability fit ${ai.opportunityScore.capabilityFit}/25</span>
              <span>Signal strength ${ai.opportunityScore.signalStrength}/25</span>
              <span>Commercial potential ${ai.opportunityScore.commercialPotential}/20</span>
              <span>Urgency ${ai.opportunityScore.urgency}/15</span>
              <span>Buyer accessibility ${ai.opportunityScore.buyerAccessibility}/15</span>
            </div>`
          : ''
      }
      ${ai.decisionMakerTitles?.length ? `<div class="ai-pill-row"><span class="ai-label" style="display:block;width:100%;">Likely decision-makers</span>${ai.decisionMakerTitles.map((t) => `<span class="pill">${escapeHtml(t)}</span>`).join('')}</div>` : ''}
      ${
        ai.actionItems?.length
          ? `<div class="ai-action-items"><span class="ai-label">Action items</span><ul>${ai.actionItems.map((q) => `<li>${escapeHtml(q)}</li>`).join('')}</ul></div>`
          : ''
      }
      ${
        ai.discoveryQuestions?.length
          ? `<div style="margin-top:6px;"><span class="ai-label">Discovery questions</span><ol style="margin:2px 0 0 18px;padding:0;">${ai.discoveryQuestions.map((q) => `<li>${escapeHtml(q)}</li>`).join('')}</ol></div>`
          : ''
      }
      <div class="ai-disclaimer">✨ AI-generated interpretation — a hypothesis, not confirmed fact. Generated client-side with your own API key.</div>
    </div>`;
}

export function renderArticleCard(article, { index = null, showNoteBox = false } = {}) {
  const aiCache = Store.getAiCache();
  const ai = aiCache[article.id];
  const bookmarked = Store.isBookmarked(article.id);
  const notes = Store.getNotes();
  const note = notes[article.id] || '';
  const colorVar = SECTION_COLOR_VARS[article.section] || '--accent-itservices';
  const evidenceLabel = EVIDENCE_LABELS[article.evidenceType] || article.evidenceType;
  const sectionLabel = SECTION_LABELS[article.section] || article.section;

  const alsoReported = article.alsoReportedBy?.length
    ? `<div class="also-reported">Also reported by: ${article.alsoReportedBy.map((r) => escapeHtml(r.source)).join(', ')}</div>`
    : '';

  return `
  <div class="card article-card" data-article-id="${article.id}">
    ${index !== null ? `<div class="article-number">${index}</div>` : ''}
    <div class="article-body">
      <div class="article-meta-row">
        <span class="tag" style="background: var(${colorVar});">${escapeHtml(sectionLabel)}</span>
        <span class="badge-score" title="Heuristic importance score (source tier + recency + keyword weight) — not an AI judgment">★ ${article.importanceScore}</span>
        <span class="tag tag-evidence">${escapeHtml(evidenceLabel)}</span>
        ${article.paywalled ? '<span class="tag tag-evidence">Paywalled — headline only</span>' : ''}
        ${article.competitor ? `<span class="tag tag-evidence">${escapeHtml(article.competitor)}</span>` : ''}
      </div>
      <a class="article-title" href="${escapeHtml(article.link)}" target="_blank" rel="noopener">${escapeHtml(article.title)}</a>
      ${article.summary ? `<p class="article-summary">${escapeHtml(article.summary)}</p>` : '<p class="article-summary" style="font-style:italic;">No snippet available from this source.</p>'}
      <div id="ai-block-${article.id}">${aiBlockHtml(ai)}</div>
      ${alsoReported}
      <div class="article-footer">
        <span>${escapeHtml(article.source)}</span>
        ${article.publishedAt ? `<span>${timeAgo(article.publishedAt)}</span>` : ''}
        <a href="${escapeHtml(article.link)}" target="_blank" rel="noopener">Open source →</a>
        <button class="icon-btn bookmark-btn ${bookmarked ? 'active' : ''}" data-id="${article.id}" title="Bookmark">${bookmarked ? '★ Bookmarked' : '☆ Bookmark'}</button>
        <button class="icon-btn note-toggle-btn" data-id="${article.id}" title="Add note">${note ? '📝 Edit note' : '📝 Note'}</button>
        <button class="icon-btn analyze-btn" data-id="${article.id}" title="Analyze with AI">${ai ? '✨ Re-analyze' : '✨ Analyze with AI'}</button>
      </div>
      <div class="note-box" id="note-box-${article.id}" style="display:${showNoteBox ? 'block' : 'none'};margin-top:8px;">
        <textarea rows="2" placeholder="Your private note (saved in this browser only)">${escapeHtml(note)}</textarea>
        <button class="btn save-note-btn" data-id="${article.id}" style="margin-top:4px;">Save note</button>
      </div>
      <div class="ai-status" id="ai-status-${article.id}"></div>
    </div>
  </div>`;
}

export function bindArticleCardEvents(container, articlesById) {
  container.querySelectorAll('.bookmark-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const article = articlesById.get(btn.dataset.id);
      if (!article) return;
      const nowBookmarked = Store.toggleBookmark(article);
      btn.classList.toggle('active', nowBookmarked);
      btn.textContent = nowBookmarked ? '★ Bookmarked' : '☆ Bookmark';
    });
  });

  container.querySelectorAll('.note-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const box = container.querySelector(`#note-box-${CSS.escape(btn.dataset.id)}`);
      if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none';
    });
  });

  container.querySelectorAll('.save-note-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const box = container.querySelector(`#note-box-${CSS.escape(btn.dataset.id)}`);
      const textarea = box?.querySelector('textarea');
      Store.setNote(btn.dataset.id, textarea?.value || '');
      const noteBtn = container.querySelector(`.note-toggle-btn[data-id="${CSS.escape(btn.dataset.id)}"]`);
      if (noteBtn) noteBtn.textContent = textarea?.value ? '📝 Edit note' : '📝 Note';
      box.style.display = 'none';
    });
  });

  container.querySelectorAll('.analyze-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const article = articlesById.get(btn.dataset.id);
      if (!article) return;
      const apiKey = Store.getAiKey();
      const statusEl = container.querySelector(`#ai-status-${CSS.escape(article.id)}`);
      if (!apiKey) {
        if (statusEl) statusEl.innerHTML = `<p class="help-text" style="color:var(--accent-warn);">Add your Anthropic API key in Settings first.</p>`;
        return;
      }
      btn.disabled = true;
      btn.textContent = '⏳ Analyzing…';
      if (statusEl) statusEl.textContent = '';
      try {
        const result = await analyzeArticle(apiKey, article);
        Store.setAiCacheEntry(article.id, result);
        const block = container.querySelector(`#ai-block-${CSS.escape(article.id)}`);
        if (block) block.innerHTML = aiBlockHtml(result);
        btn.textContent = '✨ Re-analyze';
      } catch (err) {
        if (statusEl) statusEl.innerHTML = `<p class="help-text" style="color:#c0392b;">AI analysis failed: ${escapeHtml(err.message)}</p>`;
        btn.textContent = '✨ Analyze with AI';
      } finally {
        btn.disabled = false;
      }
    });
  });
}

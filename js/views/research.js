import { escapeHtml, timeAgo, EVIDENCE_LABELS } from '../helpers.js';
import { Store } from '../store.js';
import { bindArticleCardEvents } from '../article-card.js';

const READING_STATES = ['Unread', 'Reading', 'Done'];

function estimateReadingMinutes(article) {
  // We only ever have a short snippet, not full article text, so this is a rough
  // proxy (snippet length as a stand-in for likely full-length reading time).
  const words = `${article.title} ${article.summary || ''}`.split(/\s+/).length;
  return Math.max(2, Math.round((words / 25) * 3));
}

function researchCardHtml(article, readingState) {
  const evidenceLabel = EVIDENCE_LABELS[article.evidenceType] || article.evidenceType;
  return `
  <div class="card article-card" data-article-id="${article.id}">
    <div class="article-body">
      <div class="article-meta-row">
        <span class="tag tag-evidence">${escapeHtml(evidenceLabel)}</span>
        <span class="badge-score">~${estimateReadingMinutes(article)} min read (est.)</span>
        <select class="pill reading-state-select" data-id="${article.id}">
          ${READING_STATES.map((s) => `<option value="${s}" ${s === readingState ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <a class="article-title" href="${escapeHtml(article.link)}" target="_blank" rel="noopener">${escapeHtml(article.title)}</a>
      ${article.summary ? `<p class="article-summary">${escapeHtml(article.summary)}</p>` : ''}
      <div class="article-footer">
        <span>${escapeHtml(article.source)}</span>
        ${article.publishedAt ? `<span>${timeAgo(article.publishedAt)}</span>` : ''}
        <a href="${escapeHtml(article.link)}" target="_blank" rel="noopener">Open source →</a>
        <button class="icon-btn bookmark-btn ${Store.isBookmarked(article.id) ? 'active' : ''}" data-id="${article.id}">${Store.isBookmarked(article.id) ? '★ Bookmarked' : '☆ Bookmark'}</button>
      </div>
    </div>
  </div>`;
}

export async function renderResearch(container, { day, state }) {
  const articles = day.sections.research || [];
  state.readingFilter = state.readingFilter || '';

  function draw() {
    const readingStates = Store.getReadingState();
    const filtered = state.readingFilter
      ? articles.filter((a) => (readingStates[a.id] || 'Unread') === state.readingFilter)
      : articles;
    const listDiv = container.querySelector('#research-list');
    const articlesById = new Map(filtered.map((a) => [a.id, a]));
    if (filtered.length === 0) {
      listDiv.innerHTML = `<div class="empty-state">Nothing here with this filter.</div>`;
      return;
    }
    listDiv.innerHTML = filtered.map((a) => researchCardHtml(a, readingStates[a.id] || 'Unread')).join('');
    bindArticleCardEvents(listDiv, articlesById);
    listDiv.querySelectorAll('.reading-state-select').forEach((sel) => {
      sel.addEventListener('change', () => Store.setReadingState(sel.dataset.id, sel.value));
    });
  }

  container.innerHTML = `
    <h1 class="page-title">Research &amp; Knowledge Library</h1>
    <p class="page-subtitle">${escapeHtml(day.date)} — academic preprints, peer-reviewed literature, and analyst/consulting publications.</p>
    <div class="filter-bar">
      <button class="pill ${state.readingFilter === '' ? 'active' : ''}" data-rf="">All</button>
      ${READING_STATES.map((s) => `<button class="pill ${state.readingFilter === s ? 'active' : ''}" data-rf="${s}">${s}</button>`).join('')}
    </div>
    <div id="research-list"></div>
  `;

  container.querySelectorAll('[data-rf]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.readingFilter = btn.dataset.rf;
      container.querySelectorAll('[data-rf]').forEach((b) => b.classList.toggle('active', b.dataset.rf === state.readingFilter));
      draw();
    });
  });

  draw();
}

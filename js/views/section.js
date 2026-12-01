import { escapeHtml, SECTION_LABELS } from '../helpers.js';
import { renderArticleCard, bindArticleCardEvents } from '../article-card.js';
import { applyFilters, sortArticles } from '../filters.js';
import { exportArticlesCsv, exportArticlesMarkdown, copyHeadlinesToClipboard } from '../export.js';

const REGULATORY_STATUS_RULES = [
  { label: 'Proposed', re: /propos(ed|al)/i },
  { label: 'Finalized', re: /final(ized|ize|\srule)/i },
  { label: 'Effective', re: /effective/i },
  { label: 'Amended', re: /amend(ed|ment)/i }
];

function regulatoryStatusTag(article) {
  const hit = REGULATORY_STATUS_RULES.find((r) => r.re.test(article.title));
  return hit ? hit.label : null;
}

export function renderSectionView(container, { day, sectionKey, state }) {
  const label = SECTION_LABELS[sectionKey] || sectionKey;
  const allArticles = day.sections[sectionKey] || [];
  const sources = [...new Set(allArticles.map((a) => a.source))].sort();
  const isRegulatory = sectionKey === 'regulatory';

  state.filters = state.filters || { query: '', evidenceType: '', source: '', minImportance: '' };
  state.sort = state.sort || 'importance';

  function draw() {
    const filtered = sortArticles(applyFilters(allArticles, state.filters), state.sort);
    const listDiv = container.querySelector('#section-list');
    const articlesById = new Map(filtered.map((a) => [a.id, a]));
    if (filtered.length === 0) {
      listDiv.innerHTML = `<div class="empty-state">No articles match these filters.</div>`;
      return;
    }
    listDiv.innerHTML = filtered
      .map((a, i) => {
        const card = renderArticleCard(a, { index: i + 1 });
        if (!isRegulatory) return card;
        const status = regulatoryStatusTag(a);
        if (!status) return card;
        return card.replace(
          '<div class="article-meta-row">',
          `<div class="article-meta-row"><span class="tag" style="background:var(--accent-regulatory);">${status}</span>`
        );
      })
      .join('');
    bindArticleCardEvents(listDiv, articlesById);
    container.querySelector('#result-count').textContent = `${filtered.length} of ${allArticles.length} articles`;
  }

  container.innerHTML = `
    <h1 class="page-title">${escapeHtml(label)}</h1>
    <p class="page-subtitle">${escapeHtml(day.date)} · <span id="result-count"></span></p>
    <div class="filter-bar">
      <input type="text" id="section-search" placeholder="Search within this section…" style="flex:1;min-width:180px;padding:7px 10px;border:1px solid var(--border-color);border-radius:20px;background:var(--bg-card);color:var(--text-primary);">
      <select id="evidence-filter" class="pill"><option value="">All evidence types</option>
        ${['official','peer-reviewed','preprint','vendor-reported','analyst-estimate','independently-reported'].map((e) => `<option value="${e}">${e}</option>`).join('')}
      </select>
      <select id="source-filter" class="pill"><option value="">All sources</option>${sources.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('')}</select>
      <select id="sort-select" class="pill">
        <option value="importance">Sort: importance</option>
        <option value="date">Sort: newest</option>
        <option value="source">Sort: source A–Z</option>
      </select>
      <button class="btn" id="export-csv">Export CSV</button>
      <button class="btn" id="export-md">Export Markdown</button>
      <button class="btn" id="copy-headlines">Copy headlines</button>
    </div>
    <div id="section-list"></div>
  `;

  container.querySelector('#sort-select').value = state.sort;
  container.querySelector('#section-search').addEventListener('input', (e) => { state.filters.query = e.target.value; draw(); });
  container.querySelector('#evidence-filter').addEventListener('change', (e) => { state.filters.evidenceType = e.target.value; draw(); });
  container.querySelector('#source-filter').addEventListener('change', (e) => { state.filters.source = e.target.value; draw(); });
  container.querySelector('#sort-select').addEventListener('change', (e) => { state.sort = e.target.value; draw(); });
  container.querySelector('#export-csv').addEventListener('click', () => exportArticlesCsv(sortArticles(applyFilters(allArticles, state.filters), state.sort), `${sectionKey}-${day.date}`));
  container.querySelector('#export-md').addEventListener('click', () => exportArticlesMarkdown(sortArticles(applyFilters(allArticles, state.filters), state.sort), label, `${sectionKey}-${day.date}`));
  container.querySelector('#copy-headlines').addEventListener('click', async (e) => {
    const n = await copyHeadlinesToClipboard(sortArticles(applyFilters(allArticles, state.filters), state.sort));
    const original = e.target.textContent;
    e.target.textContent = `Copied ${n}!`;
    setTimeout(() => { e.target.textContent = original; }, 1500);
  });

  draw();
}

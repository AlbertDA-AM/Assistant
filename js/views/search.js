import { escapeHtml, SECTION_LABELS } from '../helpers.js';
import { renderArticleCard, bindArticleCardEvents } from '../article-card.js';
import { applyFilters, sortArticles } from '../filters.js';
import { Store } from '../store.js';
import { exportArticlesCsv, exportArticlesMarkdown } from '../export.js';

function allArticlesFlat(day) {
  const fromSections = Object.values(day.sections).flat();
  const fromCompetitors = Object.values(day.competitors).flat();
  return [...fromSections, ...fromCompetitors];
}

export async function renderSearch(container, { day, state, initialQuery }) {
  const all = allArticlesFlat(day);
  const sources = [...new Set(all.map((a) => a.source))].sort();

  state.filters = state.filters || { query: initialQuery || '', section: '', source: '', minImportance: '', geography: '' };
  if (initialQuery !== undefined && initialQuery !== null) state.filters.query = initialQuery;
  state.sort = state.sort || 'importance';

  const watchlists = Store.getWatchlists();

  function isWatchlistMatch(a) {
    const text = `${a.title} ${a.source}`.toLowerCase();
    return (
      watchlists.companies.some((c) => text.includes(c.toLowerCase())) ||
      watchlists.keywords.some((k) => text.includes(k.toLowerCase()))
    );
  }

  function draw() {
    const filtered = sortArticles(applyFilters(all, state.filters), state.sort);
    const listDiv = container.querySelector('#search-list');
    const articlesById = new Map(filtered.map((a) => [a.id, a]));
    container.querySelector('#result-count').textContent = `${filtered.length} results`;
    if (filtered.length === 0) {
      listDiv.innerHTML = `<div class="empty-state">No articles match. Try broadening your filters.</div>`;
      return;
    }
    listDiv.innerHTML = filtered
      .map((a, i) => {
        const card = renderArticleCard(a, { index: i + 1 });
        return isWatchlistMatch(a)
          ? card.replace('<div class="article-meta-row">', '<div class="article-meta-row"><span class="tag" style="background:var(--accent-regulatory);color:#fff;">⭐ Watchlist</span>')
          : card;
      })
      .join('');
    bindArticleCardEvents(listDiv, articlesById);
  }

  container.innerHTML = `
    <h1 class="page-title">Search</h1>
    <p class="page-subtitle"><span id="result-count"></span> across all sections and competitors for ${escapeHtml(day.date)}</p>
    <div class="filter-bar">
      <input type="text" id="global-search" placeholder="Search title, source, summary…" value="${escapeHtml(state.filters.query)}" style="flex:1;min-width:200px;padding:7px 10px;border:1px solid var(--border-color);border-radius:20px;background:var(--bg-card);color:var(--text-primary);">
      <select id="section-filter" class="pill"><option value="">All sections</option>${Object.entries(SECTION_LABELS).map(([k, v]) => `<option value="${k}">${escapeHtml(v)}</option>`).join('')}</select>
      <select id="source-filter" class="pill"><option value="">All sources</option>${sources.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('')}</select>
      <select id="geo-filter" class="pill"><option value="">All geographies</option>${['US', 'UK', 'EU', 'Switzerland'].map((g) => `<option value="${g}">${g}</option>`).join('')}</select>
      <select id="min-importance" class="pill">
        <option value="">Any importance</option>
        <option value="70">70+</option>
        <option value="50">50+</option>
        <option value="30">30+</option>
      </select>
      <button class="btn" id="save-search">Save search</button>
      <button class="btn" id="export-csv">Export CSV</button>
      <button class="btn" id="export-md">Export Markdown</button>
    </div>
    <div id="search-list"></div>
    <h2 class="section-heading">Saved searches</h2>
    <div id="saved-searches"></div>
  `;

  container.querySelector('#global-search').addEventListener('input', (e) => { state.filters.query = e.target.value; draw(); });
  container.querySelector('#section-filter').addEventListener('change', (e) => { state.filters.section = e.target.value; draw(); });
  container.querySelector('#source-filter').addEventListener('change', (e) => { state.filters.source = e.target.value; draw(); });
  container.querySelector('#geo-filter').addEventListener('change', (e) => { state.filters.geography = e.target.value; draw(); });
  container.querySelector('#min-importance').addEventListener('change', (e) => { state.filters.minImportance = e.target.value; draw(); });
  container.querySelector('#export-csv').addEventListener('click', () => exportArticlesCsv(sortArticles(applyFilters(all, state.filters), state.sort), `search-${day.date}`));
  container.querySelector('#export-md').addEventListener('click', () => exportArticlesMarkdown(sortArticles(applyFilters(all, state.filters), state.sort), 'Search results', `search-${day.date}`));

  function drawSavedSearches() {
    const list = Store.getSavedSearches();
    const div = container.querySelector('#saved-searches');
    if (list.length === 0) { div.innerHTML = '<p class="help-text">No saved searches yet.</p>'; return; }
    div.innerHTML = list
      .map((s, i) => `<span class="pill" style="display:inline-flex;align-items:center;gap:6px;margin:0 6px 6px 0;"><button class="icon-btn apply-saved" data-i="${i}">${escapeHtml(s.query)}</button><button class="icon-btn remove-saved" data-i="${i}" title="Remove">✕</button></span>`)
      .join('');
    div.querySelectorAll('.apply-saved').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filters.query = list[btn.dataset.i].query;
        container.querySelector('#global-search').value = state.filters.query;
        draw();
      });
    });
    div.querySelectorAll('.remove-saved').forEach((btn) => {
      btn.addEventListener('click', () => { Store.removeSavedSearch(Number(btn.dataset.i)); drawSavedSearches(); });
    });
  }

  container.querySelector('#save-search').addEventListener('click', () => {
    if (!state.filters.query) return;
    Store.addSavedSearch(state.filters.query);
    drawSavedSearches();
  });

  drawSavedSearches();
  draw();
}

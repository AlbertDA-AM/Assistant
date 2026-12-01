import { getSourcesConfig, getIndex, getDay, getLatestDay } from './data.js';
import { escapeHtml } from './helpers.js';
import { Store } from './store.js';
import { applyTheme } from './views/settings.js';
import { renderBriefing } from './views/briefing.js';
import { renderTopPicks } from './views/toppicks.js';
import { renderSectionView } from './views/section.js';
import { renderCompetitors } from './views/competitors.js';
import { renderOpportunity } from './views/opportunity.js';
import { renderResearch } from './views/research.js';
import { renderSearch } from './views/search.js';
import { renderBookmarks } from './views/bookmarks.js';
import { renderSettings } from './views/settings.js';
import { renderArchive } from './views/archive.js';

const SIDEBAR = {
  overview: [
    { key: 'briefing', label: 'Daily Briefing' },
    { key: 'top-picks', label: 'Top Picks Today' }
  ],
  industries: [
    { key: 'it-services', label: 'IT Services & Technology', color: '--accent-itservices' },
    { key: 'ai', label: 'AI', color: '--accent-ai' },
    { key: 'healthcare', label: 'Healthcare', color: '--accent-healthcare' },
    { key: 'life-sciences', label: 'Life Sciences', color: '--accent-lifesciences' },
    { key: 'regulatory', label: 'Regulatory Compliance', color: '--accent-regulatory' },
    { key: 'official-news', label: 'Official News', color: '--accent-official' }
  ],
  bd: [
    { key: 'competitors', label: 'Competitor Intelligence' },
    { key: 'opportunity', label: 'Opportunity Radar' },
    { key: 'research', label: 'Research Library' },
    { key: 'archive', label: 'Historical Archive' }
  ],
  utility: [
    { key: 'search', label: 'Search' },
    { key: 'bookmarks', label: 'Bookmarks' },
    { key: 'settings', label: 'Settings' }
  ]
};

const SECTION_KEYS = new Set(['it-services', 'ai', 'healthcare', 'life-sciences', 'regulatory', 'official-news']);

let appData = { index: null, day: null, sourcesCfg: null };
const viewState = {}; // per-route scratch state (filters, active tab, etc.) kept across re-renders within a session

function parseHash() {
  const hash = location.hash.replace(/^#\/?/, '');
  const parts = hash.split('/').filter(Boolean);
  return { route: parts[0] || 'briefing', arg: parts[1] ? decodeURIComponent(parts[1]) : null };
}

function navigate(path) {
  location.hash = path;
}

function renderSidebar(activeRoute) {
  const sidebarEl = document.getElementById('sidebar-nav');
  function linkHtml(item, groupActiveCheck) {
    const active = groupActiveCheck(item.key);
    const dot = item.color ? `<span class="sidebar-dot" style="--dot-color: var(${item.color});"></span>` : '';
    const href = SECTION_KEYS.has(item.key) ? `#/section/${item.key}` : `#/${item.key}`;
    return `<li><a class="sidebar-link ${active ? 'active' : ''}" href="${href}">${dot}${escapeHtml(item.label)}</a></li>`;
  }
  const isActive = (key) => (SECTION_KEYS.has(key) ? activeRoute.route === 'section' && activeRoute.arg === key : activeRoute.route === key);

  sidebarEl.innerHTML = `
    <div class="sidebar-group-label">Overview</div>
    <ul class="sidebar-nav">${SIDEBAR.overview.map((i) => linkHtml(i, isActive)).join('')}</ul>
    <div class="sidebar-group-label">Industries</div>
    <ul class="sidebar-nav">${SIDEBAR.industries.map((i) => linkHtml(i, isActive)).join('')}</ul>
    <div class="sidebar-group-label">Business Development</div>
    <ul class="sidebar-nav">${SIDEBAR.bd.map((i) => linkHtml(i, isActive)).join('')}</ul>
    <ul class="sidebar-nav" style="margin-top:10px;border-top:1px solid rgba(255,255,255,0.12);padding-top:10px;">${SIDEBAR.utility.map((i) => linkHtml(i, isActive)).join('')}</ul>
  `;
}

async function renderSidebarFooter() {
  const footer = document.getElementById('sidebar-footer');
  try {
    const runLogRes = await fetch('data/run-log.json', { cache: 'no-store' });
    if (!runLogRes.ok) throw new Error('no run log yet');
    const runLog = await runLogRes.json();
    const healthy = runLog.totalSources - runLog.failedCount;
    const allHealthy = runLog.failedCount === 0;
    footer.innerHTML = `<span class="status-dot ${allHealthy ? 'ok' : 'warn'}"></span>${healthy}/${runLog.totalSources} sources healthy`;
  } catch {
    footer.innerHTML = `<span class="status-dot warn"></span>No data yet — waiting for first GitHub Actions run`;
  }
}

function renderTopbar() {
  const index = appData.index;
  document.getElementById('topbar-meta').textContent = index?.latest
    ? `Last updated: ${index.latest} · Next scheduled: 08:00 Asia/Yerevan daily`
    : 'No data yet';
}

async function refreshNow() {
  const btn = document.getElementById('refresh-btn');
  btn.disabled = true;
  btn.textContent = 'Reloading…';
  try {
    appData.index = await getIndex(true);
    appData.day = await getDay(appData.index.latest);
    renderTopbar();
    await router();
  } finally {
    btn.disabled = false;
    btn.textContent = 'Refresh now';
  }
}

async function router() {
  const { route, arg } = parseHash();
  renderSidebar({ route, arg });
  const content = document.getElementById('content');

  if (!appData.day) {
    content.innerHTML = `<div class="empty-state">No data available yet. The first scheduled GitHub Actions run (daily, 08:00 Asia/Yerevan) hasn't completed, or you haven't run <code>npm run fetch</code> locally yet.</div>`;
    return;
  }

  const ctx = { day: appData.day, date: appData.day.date, sourcesCfg: appData.sourcesCfg };

  if (route === 'briefing') return renderBriefing(content, ctx);
  if (route === 'top-picks') return renderTopPicks(content, ctx);
  if (route === 'section' && SECTION_KEYS.has(arg)) {
    viewState[`section-${arg}`] = viewState[`section-${arg}`] || {};
    return renderSectionView(content, { ...ctx, sectionKey: arg, state: viewState[`section-${arg}`] });
  }
  if (route === 'competitors') {
    viewState.competitors = viewState.competitors || {};
    return renderCompetitors(content, { ...ctx, state: viewState.competitors });
  }
  if (route === 'opportunity') {
    viewState.opportunity = viewState.opportunity || {};
    return renderOpportunity(content, { ...ctx, state: viewState.opportunity });
  }
  if (route === 'research') {
    viewState.research = viewState.research || {};
    return renderResearch(content, { ...ctx, state: viewState.research });
  }
  if (route === 'search') {
    viewState.search = viewState.search || {};
    return renderSearch(content, { ...ctx, state: viewState.search, initialQuery: arg });
  }
  if (route === 'bookmarks') return renderBookmarks(content);
  if (route === 'settings') return renderSettings(content, ctx);
  if (route === 'archive') return renderArchive(content, { navigateToDate: (d) => navigate(`archive/${d}`), selectedDate: arg });

  content.innerHTML = `<div class="empty-state">Not found.</div>`;
}

function wireTopbar() {
  const searchInput = document.getElementById('global-search-input');
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && searchInput.value.trim()) {
      navigate(`search/${encodeURIComponent(searchInput.value.trim())}`);
    }
  });
  document.getElementById('refresh-btn').addEventListener('click', refreshNow);
}

async function boot() {
  applyTheme();
  try {
    appData.sourcesCfg = await getSourcesConfig();
    appData.index = await getIndex();
    appData.day = await getLatestDay();
  } catch (err) {
    console.error(err);
  }
  renderTopbar();
  renderSidebarFooter();
  wireTopbar();
  window.addEventListener('hashchange', router);
  await router();
}

boot();

import { escapeHtml } from '../helpers.js';
import { renderArticleCard, bindArticleCardEvents } from '../article-card.js';
import { Store } from '../store.js';

export async function renderCompetitors(container, { day, sourcesCfg, state }) {
  const settings = Store.getSettings();
  const baseCompetitors = sourcesCfg.competitors.filter((c) => !settings.removedCompetitors.includes(c.name));
  const allCompetitors = [...baseCompetitors, ...settings.addedCompetitors];

  state.activeCompetitor = state.activeCompetitor || allCompetitors[0]?.name;

  function draw() {
    const active = allCompetitors.find((c) => c.name === state.activeCompetitor) || allCompetitors[0];
    const articles = (day.competitors[active?.name] || []).slice();
    const fetchedToday = sourcesCfg.competitors.some((c) => c.name === active?.name);

    container.querySelector('#competitor-profile').innerHTML = `
      <h2 class="section-heading">${escapeHtml(active?.name || '')}${active?.isOwn ? ' <span class="help-text">(this is DataArt)</span>' : ''}</h2>
      ${
        !fetchedToday
          ? `<div class="card">
              <p>No fetched data yet for this competitor. It was added locally in Settings, but the automated daily job only fetches companies listed in <code>config/sources.json</code>.</p>
              <p class="help-text">To track it automatically: add <code>{ "name": "${escapeHtml(active?.name || '')}", "query": "${escapeHtml(active?.query || '')}" }</code> to the <code>competitors</code> array in <code>config/sources.json</code>, commit, and the next scheduled run (daily, 08:00 Yerevan) will pick it up.</p>
              <a class="btn btn-primary" href="https://news.google.com/search?q=${encodeURIComponent(active?.query || active?.name || '')}" target="_blank" rel="noopener">Search Google News now ↗</a>
            </div>`
          : articles.length === 0
          ? `<div class="empty-state">No recent coverage found for ${escapeHtml(active?.name || '')} in today's fetch.</div>`
          : `<div id="competitor-articles"></div>`
      }
    `;

    if (fetchedToday && articles.length > 0) {
      const listDiv = container.querySelector('#competitor-articles');
      const articlesById = new Map(articles.map((a) => [a.id, a]));
      listDiv.innerHTML = articles.map((a, i) => renderArticleCard(a, { index: i + 1 })).join('');
      bindArticleCardEvents(listDiv, articlesById);
    }

    container.querySelectorAll('.chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.name === state.activeCompetitor);
    });
  }

  container.innerHTML = `
    <h1 class="page-title">Competitor Intelligence</h1>
    <p class="page-subtitle">${escapeHtml(day.date)} — tracking ${allCompetitors.length} companies. Manage the list in Settings.</p>
    <div class="chip-strip">
      ${allCompetitors
        .map((c) => {
          const count = (day.competitors[c.name] || []).length;
          return `<button class="chip" data-name="${escapeHtml(c.name)}">${escapeHtml(c.name)}${count ? ` (${count})` : ''}</button>`;
        })
        .join('')}
    </div>
    <div id="competitor-profile"></div>
  `;

  container.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.activeCompetitor = chip.dataset.name;
      draw();
    });
  });

  draw();
}

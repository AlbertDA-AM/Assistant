import { escapeHtml } from '../helpers.js';
import { getIndex, getDay } from '../data.js';
import { renderArticleCard, bindArticleCardEvents } from '../article-card.js';

export async function renderArchive(container, { navigateToDate, selectedDate }) {
  const index = await getIndex();
  container.innerHTML = `
    <h1 class="page-title">Historical Archive</h1>
    <p class="page-subtitle">${index.dates.length} day${index.dates.length === 1 ? '' : 's'} of data committed so far.</p>
    <div class="filter-bar">
      ${index.dates.map((d) => `<button class="pill ${d === selectedDate ? 'active' : ''}" data-date="${d}">${d}</button>`).join('')}
    </div>
    <div id="archive-day"></div>
  `;

  container.querySelectorAll('[data-date]').forEach((btn) => {
    btn.addEventListener('click', () => navigateToDate(btn.dataset.date));
  });

  const date = selectedDate || index.latest;
  const day = await getDay(date);
  const div = container.querySelector('#archive-day');
  const articlesById = new Map(day.topDevelopments.map((a) => [a.id, a]));
  div.innerHTML = `<h2 class="section-heading">Top developments — ${escapeHtml(date)}</h2>` + day.topDevelopments.map((a, i) => renderArticleCard(a, { index: i + 1 })).join('');
  bindArticleCardEvents(div, articlesById);
}

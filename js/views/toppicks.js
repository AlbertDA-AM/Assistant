import { renderArticleCard, bindArticleCardEvents } from '../article-card.js';
import { rankByPersonalRelevance } from '../relevance.js';

const TOP_N = 20;

function allArticlesFlat(day) {
  const fromSections = Object.values(day.sections).flat();
  const fromCompetitors = Object.values(day.competitors).flat();
  return [...fromSections, ...fromCompetitors];
}

export async function renderTopPicks(container, { day, date }) {
  const all = allArticlesFlat(day);
  const { ranked, personalized } = rankByPersonalRelevance(all);
  const top = ranked.slice(0, TOP_N);
  const articlesById = new Map(top.map((a) => [a.id, a]));

  container.innerHTML = `
    <h1 class="page-title">Top Picks Today</h1>
    <p class="page-subtitle">${date} — the ${TOP_N} highest-ranked items across every section and competitor, in one place.</p>
    <div class="card" style="font-size:12.5px;color:var(--text-secondary);">
      ${
        personalized
          ? 'Ranking blends the mechanical importance score with a small boost toward sources, sections and competitors you’ve bookmarked or tracked before — purely from your own activity in this browser, no AI involved.'
          : 'Showing pure mechanical importance ranking for now. As you bookmark articles or add items to the Opportunity Radar, this view starts nudging similar sources/sections/competitors upward.'
      }
    </div>
    <div id="top-picks-list"></div>
  `;

  const listDiv = container.querySelector('#top-picks-list');
  listDiv.innerHTML = top.map((a, i) => renderArticleCard(a, { index: i + 1 })).join('');
  bindArticleCardEvents(listDiv, articlesById);
}

// Personalized relevance layer: a lightweight, purely client-side re-ranking on top of
// the mechanical importanceScore already computed during fetch. It never changes the
// stored score (that stays a transparent, reproducible mechanical number) — it only
// nudges *display order* in the Top Picks view, based on what you've actually bookmarked
// or added to the Opportunity Radar in this browser. No AI, no server, no extra cost.
import { Store } from './store.js';

const SOURCE_BOOST = 8;
const SECTION_BOOST = 4;
const COMPETITOR_BOOST = 10;

function buildAffinity() {
  const bookmarks = Store.getBookmarks();
  const oppRecords = Object.values(Store.getOppRecords());
  const sources = new Map();
  const sections = new Map();
  const competitors = new Map();

  const tally = (map, key) => { if (key) map.set(key, (map.get(key) || 0) + 1); };

  bookmarks.forEach((b) => { tally(sources, b.source); tally(sections, b.section); });
  oppRecords.forEach((r) => {
    tally(sources, r.article?.source);
    tally(sections, r.article?.section);
    tally(competitors, r.article?.competitor);
  });

  return { sources, sections, competitors };
}

export function relevanceScore(article, affinity) {
  let boost = 0;
  if (affinity.sources.has(article.source)) boost += SOURCE_BOOST;
  if (affinity.sections.has(article.section)) boost += SECTION_BOOST;
  if (article.competitor && affinity.competitors.has(article.competitor)) boost += COMPETITOR_BOOST;
  return article.importanceScore + boost;
}

export function rankByPersonalRelevance(articles) {
  const affinity = buildAffinity();
  const hasHistory = affinity.sources.size > 0 || affinity.sections.size > 0 || affinity.competitors.size > 0;
  const ranked = [...articles]
    .map((a) => ({ article: a, score: relevanceScore(a, affinity) }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.article);
  return { ranked, personalized: hasHistory };
}

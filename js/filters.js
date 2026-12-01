// Geography is not provided by any feed — this is a lightweight heuristic that scans
// the title/summary text for country/region names. It's best-effort, not authoritative.
const GEO_KEYWORDS = {
  US: ['united states', ' u.s.', 'usa', 'america', 'washington', 'fda', 'cms', 'hhs'],
  UK: ['united kingdom', ' u.k.', 'britain', 'london', 'nhs', 'mhra'],
  EU: ['european union', ' eu ', 'europe', 'brussels', 'ema'],
  Switzerland: ['switzerland', 'swiss', 'swissmedic', 'basel', 'zurich', 'geneva']
};

export function articleGeographies(article) {
  const text = `${article.title} ${article.summary || ''}`.toLowerCase();
  return Object.entries(GEO_KEYWORDS)
    .filter(([, keywords]) => keywords.some((k) => text.includes(k)))
    .map(([geo]) => geo);
}

export function applyFilters(articles, filters) {
  let result = articles;
  if (filters.query) {
    const q = filters.query.toLowerCase();
    result = result.filter(
      (a) => a.title.toLowerCase().includes(q) || (a.source || '').toLowerCase().includes(q) || (a.summary || '').toLowerCase().includes(q)
    );
  }
  if (filters.section) result = result.filter((a) => a.section === filters.section);
  if (filters.source) result = result.filter((a) => a.source === filters.source);
  if (filters.evidenceType) result = result.filter((a) => a.evidenceType === filters.evidenceType);
  if (filters.minImportance) result = result.filter((a) => a.importanceScore >= Number(filters.minImportance));
  if (filters.dateFrom) result = result.filter((a) => a.publishedAt && a.publishedAt.slice(0, 10) >= filters.dateFrom);
  if (filters.dateTo) result = result.filter((a) => a.publishedAt && a.publishedAt.slice(0, 10) <= filters.dateTo);
  if (filters.geography) result = result.filter((a) => articleGeographies(a).includes(filters.geography));
  if (filters.competitor) result = result.filter((a) => a.competitor === filters.competitor);
  return result;
}

export function sortArticles(articles, mode) {
  const list = [...articles];
  if (mode === 'date') return list.sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));
  if (mode === 'importance') return list.sort((a, b) => b.importanceScore - a.importanceScore);
  if (mode === 'source') return list.sort((a, b) => (a.source || '').localeCompare(b.source || ''));
  return list;
}

// Loads the static JSON the GitHub Actions job commits. Everything here is a plain
// fetch() of a relative path, so it works whether the site is served at the domain
// root or under a GitHub Pages project path (/<repo>/).
let sourcesCfgCache = null;
let indexCache = null;
const dayCache = new Map();

async function fetchJson(relPath) {
  const res = await fetch(relPath, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Failed to load ${relPath}: HTTP ${res.status}`);
  return res.json();
}

export async function getSourcesConfig() {
  if (!sourcesCfgCache) sourcesCfgCache = await fetchJson('config/sources.json');
  return sourcesCfgCache;
}

export async function getIndex(force = false) {
  if (!indexCache || force) indexCache = await fetchJson('data/index.json');
  return indexCache;
}

export async function getDay(date) {
  if (!dayCache.has(date)) {
    dayCache.set(date, await fetchJson(`data/${date}.json`));
  }
  return dayCache.get(date);
}

export async function getLatestDay(force = false) {
  const index = await getIndex(force);
  if (!index.latest) throw new Error('No data available yet — the first GitHub Actions run has not completed.');
  return getDay(index.latest);
}

export async function getRunLog() {
  return fetchJson('data/run-log.json');
}

export const SECTION_ORDER = [
  'it-services',
  'ai',
  'healthcare',
  'life-sciences',
  'healthtech-medtech',
  'regulatory',
  'opportunity',
  'research'
];

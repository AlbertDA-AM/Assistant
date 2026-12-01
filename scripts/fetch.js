// Mechanical daily fetch: pulls free RSS/API sources, dedupes, clusters same-event
// coverage, tags evidence type, applies a heuristic (NOT AI) importance score, and
// writes the result as plain JSON files under /data. No paid AI API is ever called here.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchRssFeed, fetchPubmed, fetchClinicalTrials, fetchSecEdgarFts, fetchHackerNews } from './lib/adapters.js';
import { hashId, normalizeUrl, getDomain, titleTokens, jaccard, todayISO, sleep } from './lib/util.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const SOURCES_PATH = path.join(ROOT, 'config', 'sources.json');

const FEED_DELAY_MS = 350; // be polite to free sources, spread requests out
const MAX_ITEMS_PER_FEED = 20; // arXiv/some RSS feeds list 100+ items/day; cap so one feed can't drown out a section
const CLUSTER_WINDOW_MS = 72 * 60 * 60 * 1000; // 72h: same-event coverage grouping
const CLUSTER_SIMILARITY = 0.55;

function resolveEvidenceType(cfg, feedCfg, domain) {
  // Evidence type is resolved only from an explicit per-feed override or an exact domain
  // match — never from fuzzy substring-matching a Google-News-resolved publisher name
  // against a domain's first label. That fallback used to exist here but was a real
  // mislabeling risk (e.g. the brand token for news.ycombinator.com is "news", which is
  // a substring of countless ordinary publisher names like "Healthcare IT News" — it was
  // silently tagging unrelated articles as community-discussion). Every feed that needs a
  // non-default evidence type already sets evidenceOverride explicitly in sources.json.
  if (feedCfg.evidenceOverride) return feedCfg.evidenceOverride;
  const rules = cfg.evidenceDomainRules || {};
  if (domain && rules[domain]) return rules[domain];
  return cfg.defaultEvidenceType || 'independently-reported';
}

function isPaywalled(cfg, domain, publisherName) {
  const list = cfg.paywalledOutlets || [];
  if (domain && list.some((d) => domain.includes(d))) return true;
  if (publisherName) {
    const lower = publisherName.toLowerCase();
    return list.some((d) => lower.includes(d.split('.')[0]));
  }
  return false;
}

function sourceTier(cfg, domain) {
  const tiers = cfg.importanceScoring.sourceTier;
  if (domain && tiers.tier1Domains.some((d) => domain.includes(d))) return tiers.tier1Weight;
  if (domain && tiers.tier2Domains.some((d) => domain.includes(d))) return tiers.tier2Weight;
  return tiers.tier3Weight;
}

function recencyWeight(cfg, publishedAt) {
  const r = cfg.importanceScoring.recency;
  if (!publishedAt) return 0;
  const t = new Date(publishedAt).getTime();
  if (Number.isNaN(t)) return 0;
  const ageMs = Date.now() - t;
  if (ageMs < 24 * 3600 * 1000) return r.within24hWeight;
  if (ageMs < 48 * 3600 * 1000) return r.within48hWeight;
  if (ageMs < 7 * 24 * 3600 * 1000) return r.within7dWeight;
  return r.olderWeight;
}

function keywordWeight(cfg, text, keywordList) {
  const scoring = cfg.importanceScoring;
  const lower = text.toLowerCase();
  let matches = 0;
  for (const kw of keywordList) {
    if (lower.includes(kw.toLowerCase())) matches++;
  }
  return Math.min(matches * scoring.keywordWeightPerMatch, scoring.keywordWeightCap);
}

const COMMERCIAL_KEYWORDS = [
  'healthtech',
  'medtech',
  'interoperability',
  'clinical trial',
  'workflow automation',
  'post-acquisition',
  'cloud',
  'partnership',
  'data platform',
  'AI validation',
  'medical device software',
  'client expansion'
];

async function loadSources() {
  const raw = await fs.readFile(SOURCES_PATH, 'utf-8');
  return JSON.parse(raw);
}

async function withRetry(fn, attempts = 2, delayMs = 1000) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (i < attempts - 1) await sleep(delayMs);
    }
  }
  throw lastErr;
}

function normalizeItem(raw, { section, sourceName, cfg, feedCfg, competitor }) {
  const link = normalizeUrl(raw.link);
  const domain = raw.domainOverride || getDomain(link);
  const publisherName = raw.publisherOverride || sourceName;
  const evidenceType = resolveEvidenceType(cfg, feedCfg || {}, domain);
  const paywalled = isPaywalled(cfg, domain, raw.publisherOverride);
  const publishedAt = raw.publishedAt ? new Date(raw.publishedAt).toISOString() : null;

  const tier = sourceTier(cfg, domain);
  const recency = recencyWeight(cfg, publishedAt);
  const kw = keywordWeight(cfg, `${raw.title} ${raw.rawSummary || ''}`, COMMERCIAL_KEYWORDS);
  const importanceScore = Math.min(100, tier + recency + kw);

  return {
    id: hashId(link || raw.title),
    title: raw.title,
    link,
    source: publisherName,
    sourceDomain: domain,
    publishedAt,
    section,
    competitor: competitor || null,
    evidenceType,
    paywalled,
    // Paywalled outlets: headline + link + date ONLY, never summary/content (legal requirement).
    summary: paywalled ? null : (raw.rawSummary || '').trim() || null,
    importanceScore,
    alsoReportedBy: []
  };
}

function clusterSameEvent(items) {
  // Groups near-duplicate titles published close in time ("same event, multiple outlets").
  // Highest-importance item in a cluster becomes primary; others are folded into alsoReportedBy.
  const sorted = [...items].sort((a, b) => b.importanceScore - a.importanceScore);
  const tokenCache = new Map();
  const tokensOf = (it) => {
    if (!tokenCache.has(it.id)) tokenCache.set(it.id, titleTokens(it.title));
    return tokenCache.get(it.id);
  };
  const used = new Set();
  const primaries = [];

  for (const item of sorted) {
    if (used.has(item.id)) continue;
    used.add(item.id);
    const primary = { ...item, alsoReportedBy: [] };
    const primaryTime = primary.publishedAt ? new Date(primary.publishedAt).getTime() : null;
    for (const candidate of sorted) {
      if (used.has(candidate.id)) continue;
      if (candidate.link === primary.link) {
        used.add(candidate.id);
        continue;
      }
      const candTime = candidate.publishedAt ? new Date(candidate.publishedAt).getTime() : null;
      if (primaryTime && candTime && Math.abs(primaryTime - candTime) > CLUSTER_WINDOW_MS) continue;
      const sim = jaccard(tokensOf(primary), tokensOf(candidate));
      if (sim >= CLUSTER_SIMILARITY) {
        primary.alsoReportedBy.push({ source: candidate.source, link: candidate.link, publishedAt: candidate.publishedAt });
        used.add(candidate.id);
      }
    }
    primaries.push(primary);
  }
  return primaries;
}

function dedupeExact(items) {
  const seen = new Map();
  for (const item of items) {
    const key = item.link;
    if (!seen.has(key)) seen.set(key, item);
  }
  return [...seen.values()];
}

async function fetchOneFeed(feedCfg, section, cfg, runLog) {
  const name = feedCfg.name;
  try {
    let rawItems;
    if (feedCfg.type === 'rss') {
      rawItems = await withRetry(() => fetchRssFeed(feedCfg.url));
    } else if (feedCfg.type === 'pubmed') {
      rawItems = await withRetry(() => fetchPubmed(feedCfg.query));
    } else if (feedCfg.type === 'ctgov') {
      rawItems = await withRetry(() => fetchClinicalTrials(feedCfg.query));
    } else if (feedCfg.type === 'sec-edgar-fts') {
      rawItems = await withRetry(() => fetchSecEdgarFts(feedCfg.query, { forms: feedCfg.forms || '8-K' }));
    } else if (feedCfg.type === 'hn') {
      rawItems = await withRetry(() => fetchHackerNews(feedCfg.query, { minPoints: feedCfg.minPoints || 3 }));
    } else {
      throw new Error(`Unknown feed type: ${feedCfg.type}`);
    }
    const filtered = feedCfg.requireKeywords
      ? rawItems.filter((r) => {
          const text = `${r.title} ${r.rawSummary || ''}`.toLowerCase();
          return feedCfg.requireKeywords.some((kw) => text.includes(kw.toLowerCase()));
        })
      : rawItems;
    const normalized = filtered.slice(0, MAX_ITEMS_PER_FEED).map((r) => normalizeItem(r, { section, sourceName: name, cfg, feedCfg }));
    runLog.sources.push({ section, name, status: 'ok', itemCount: normalized.length });
    return normalized;
  } catch (err) {
    runLog.sources.push({ section, name, status: 'fail', itemCount: 0, error: String(err.message || err) });
    return [];
  }
}

async function fetchCompetitor(comp, cfg, runLog) {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(comp.query)}+when:14d&hl=en-US&gl=US&ceid=US:en`;
  const feedCfg = { name: `Google News: ${comp.name}`, url, type: 'rss' };
  try {
    const rawItems = await withRetry(() => fetchRssFeed(url));
    const normalized = rawItems.slice(0, MAX_ITEMS_PER_FEED).map((r) =>
      normalizeItem(r, { section: 'competitor', sourceName: feedCfg.name, cfg, feedCfg, competitor: comp.name })
    );
    runLog.sources.push({ section: 'competitor', name: comp.name, status: 'ok', itemCount: normalized.length });
    return normalized;
  } catch (err) {
    runLog.sources.push({ section: 'competitor', name: comp.name, status: 'fail', itemCount: 0, error: String(err.message || err) });
    return [];
  }
}

async function main() {
  const cfg = await loadSources();
  const runLog = { startedAt: new Date().toISOString(), sources: [] };

  const sectionResults = {};
  for (const [sectionKey, sectionCfg] of Object.entries(cfg.sections)) {
    const allItems = [];
    for (const feedCfg of sectionCfg.feeds) {
      const items = await fetchOneFeed(feedCfg, sectionKey, cfg, runLog);
      allItems.push(...items);
      await sleep(FEED_DELAY_MS);
    }
    const deduped = dedupeExact(allItems);
    const clustered = clusterSameEvent(deduped);
    clustered.sort((a, b) => b.importanceScore - a.importanceScore || (b.publishedAt || '').localeCompare(a.publishedAt || ''));
    sectionResults[sectionKey] = clustered;
  }

  const competitorResults = {};
  for (const comp of cfg.competitors) {
    const items = await fetchCompetitor(comp, cfg, runLog);
    const deduped = dedupeExact(items);
    const clustered = clusterSameEvent(deduped);
    clustered.sort((a, b) => b.importanceScore - a.importanceScore || (b.publishedAt || '').localeCompare(a.publishedAt || ''));
    competitorResults[comp.name] = clustered;
    await sleep(FEED_DELAY_MS);
  }

  const allArticlesFlat = Object.values(sectionResults).flat();
  const topDevelopments = [...allArticlesFlat]
    .sort((a, b) => b.importanceScore - a.importanceScore)
    .slice(0, 10);

  const date = todayISO();
  const dayFile = {
    date,
    generatedAt: new Date().toISOString(),
    sections: sectionResults,
    competitors: competitorResults,
    topDevelopments,
    counts: {
      bySection: Object.fromEntries(Object.entries(sectionResults).map(([k, v]) => [k, v.length])),
      competitorMentions: Object.fromEntries(Object.entries(competitorResults).map(([k, v]) => [k, v.length])),
      totalArticles: allArticlesFlat.length + Object.values(competitorResults).flat().length
    }
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(path.join(DATA_DIR, `${date}.json`), JSON.stringify(dayFile, null, 2));

  // index.json: running list of available dates (newest first) for the archive/history view
  const indexPath = path.join(DATA_DIR, 'index.json');
  let index = { dates: [] };
  try {
    index = JSON.parse(await fs.readFile(indexPath, 'utf-8'));
  } catch {
    /* first run */
  }
  if (!index.dates.includes(date)) index.dates.unshift(date);
  index.dates.sort((a, b) => (a < b ? 1 : -1));
  index.latest = index.dates[0];
  await fs.writeFile(indexPath, JSON.stringify(index, null, 2));

  runLog.finishedAt = new Date().toISOString();
  runLog.failedCount = runLog.sources.filter((s) => s.status === 'fail').length;
  runLog.totalSources = runLog.sources.length;
  runLog.totalArticles = dayFile.counts.totalArticles;
  runLog.date = date;
  await fs.writeFile(path.join(DATA_DIR, 'run-log.json'), JSON.stringify(runLog, null, 2));

  console.log(`Done. ${runLog.totalArticles} articles from ${runLog.totalSources} sources (${runLog.failedCount} failed).`);
  if (runLog.failedCount > 0) {
    console.log('Failed sources:');
    runLog.sources.filter((s) => s.status === 'fail').forEach((s) => console.log(`  - [${s.section}] ${s.name}: ${s.error}`));
  }
}

main().catch((err) => {
  console.error('Fatal error in fetch.js:', err);
  process.exit(1);
});

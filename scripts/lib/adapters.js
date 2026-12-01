import Parser from 'rss-parser';
import { fetchText, fetchJson, getDomain } from './util.js';

const rssParser = new Parser({ timeout: 15000 });

const SEC_EDGAR_USER_AGENT = 'Signal Personal Research Tool contact@example.com';

// Google News RSS titles look like "Headline text - Publisher Name".
// We split that off so the real publisher is used for evidence-type / source display.
function splitGoogleNewsTitle(rawTitle) {
  const idx = rawTitle.lastIndexOf(' - ');
  if (idx === -1) return { title: rawTitle, publisher: null };
  return { title: rawTitle.slice(0, idx).trim(), publisher: rawTitle.slice(idx + 3).trim() };
}

function isGoogleNews(url) {
  return url.includes('news.google.com');
}

export async function fetchRssFeed(feedUrl) {
  const xml = await fetchText(feedUrl);
  const feed = await rssParser.parseString(xml);
  const googleNews = isGoogleNews(feedUrl);
  return (feed.items || []).map((item) => {
    const link = item.link || item.guid || '';
    let title = item.title || '(untitled)';
    let publisher = null;
    if (googleNews) {
      const split = splitGoogleNewsTitle(title);
      title = split.title;
      publisher = split.publisher;
    }
    return {
      title,
      link,
      publishedAt: item.isoDate || item.pubDate || null,
      rawSummary: (item.contentSnippet || item.content || '').slice(0, 500),
      publisherOverride: publisher,
      domainOverride: googleNews ? null : getDomain(link)
    };
  });
}

export async function fetchPubmed(query, retmax = 8) {
  const esearchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${encodeURIComponent(
    query
  )}&retmax=${retmax}&sort=pub+date&retmode=json`;
  const search = await fetchJson(esearchUrl);
  const ids = search?.esearchresult?.idlist || [];
  if (ids.length === 0) return [];
  const esummaryUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${ids.join(
    ','
  )}&retmode=json`;
  const summary = await fetchJson(esummaryUrl);
  const result = summary?.result || {};
  return ids
    .map((id) => {
      const doc = result[id];
      if (!doc) return null;
      return {
        title: doc.title || '(untitled PubMed record)',
        link: `https://pubmed.ncbi.nlm.nih.gov/${id}/`,
        publishedAt: doc.sortpubdate ? doc.sortpubdate.replace(' ', 'T').replace(/\//g, '-') : doc.pubdate || null,
        rawSummary: (doc.source ? `${doc.source}. ` : '') + (doc.fulljournalname || ''),
        publisherOverride: doc.fulljournalname || 'PubMed',
        domainOverride: 'pubmed.ncbi.nlm.nih.gov'
      };
    })
    .filter(Boolean);
}

export async function fetchSecEdgarFts(query, { forms = '8-K', days = 14, limit = 8 } = {}) {
  // SEC EDGAR full-text search — scoped to recent filings matching a keyword, so it
  // surfaces actual healthcare-relevant M&A/partnership filings instead of every 8-K
  // filed by every public company (the generic "latest filings" feed is pure noise).
  const end = new Date();
  const start = new Date(end.getTime() - days * 24 * 3600 * 1000);
  const fmt = (d) => d.toISOString().slice(0, 10);
  const url = `https://efts.sec.gov/LATEST/search-index?q=${encodeURIComponent(query)}&forms=${encodeURIComponent(
    forms
  )}&startdt=${fmt(start)}&enddt=${fmt(end)}`;
  // SEC requires a plain "Name contact@email" User-Agent on automated requests (no "bot"-style
  // strings — those get a 403 "Undeclared Automated Tool" response). Edit SEC_EDGAR_USER_AGENT
  // below to your own name/email if you want filings traceable back to you specifically.
  const data = await fetchJson(url, 15000, { 'User-Agent': SEC_EDGAR_USER_AGENT });
  const hits = data?.hits?.hits || [];
  return hits
    .slice(0, limit)
    .map((hit) => {
      const src = hit._source || {};
      const cik = src.ciks?.[0];
      const adsh = src.adsh;
      const filename = hit._id?.split(':')[1];
      if (!cik || !adsh || !filename) return null;
      const link = `https://www.sec.gov/Archives/edgar/data/${parseInt(cik, 10)}/${adsh.replace(/-/g, '')}/${filename}`;
      const company = (src.display_names?.[0] || 'Unknown filer').replace(/\s+/g, ' ').trim();
      return {
        title: `${company} — Form ${src.form || forms} filing`,
        link,
        publishedAt: src.file_date || null,
        rawSummary: src.items?.length ? `Items: ${src.items.join(', ')}` : '',
        publisherOverride: 'SEC EDGAR',
        domainOverride: 'sec.gov'
      };
    })
    .filter(Boolean);
}

export async function fetchHackerNews(query, { minPoints = 3, limit = 10 } = {}) {
  // Hacker News's free Algolia search API — no key needed, no meaningful rate limiting
  // (unlike Reddit's RSS, which was tested during this build and found too aggressively
  // rate-limited for reliable automated daily use). We link to the HN discussion itself,
  // not the underlying article, since the point of this source is community reaction/
  // discussion, tagged with its own 'community-discussion' evidence type.
  const url = `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(
    query
  )}&tags=story&hitsPerPage=${limit}&numericFilters=points%3E%3D${minPoints}`;
  const data = await fetchJson(url);
  const hits = data?.hits || [];
  return hits
    .map((hit) => {
      if (!hit.objectID || !hit.title) return null;
      return {
        title: hit.title,
        link: `https://news.ycombinator.com/item?id=${hit.objectID}`,
        publishedAt: hit.created_at || null,
        rawSummary: `${hit.points ?? 0} points, ${hit.num_comments ?? 0} comments on Hacker News${hit.url ? ` — discussing: ${hit.url}` : ''}`,
        publisherOverride: 'Hacker News discussion',
        domainOverride: 'news.ycombinator.com'
      };
    })
    .filter(Boolean);
}

export async function fetchClinicalTrials(query, pageSize = 8) {
  const url = `https://clinicaltrials.gov/api/v2/studies?query.term=${encodeURIComponent(
    query
  )}&pageSize=${pageSize}&sort=LastUpdatePostDate:desc`;
  const data = await fetchJson(url);
  const studies = data?.studies || [];
  return studies
    .map((s) => {
      const id = s?.protocolSection?.identificationModule?.nctId;
      const title =
        s?.protocolSection?.identificationModule?.briefTitle ||
        s?.protocolSection?.identificationModule?.officialTitle;
      const status = s?.protocolSection?.statusModule;
      const updated = status?.lastUpdatePostDateStruct?.date || status?.statusVerifiedDate;
      const org = s?.protocolSection?.identificationModule?.organization?.fullName;
      if (!id || !title) return null;
      return {
        title,
        link: `https://clinicaltrials.gov/study/${id}`,
        publishedAt: updated || null,
        rawSummary: org ? `Sponsor: ${org}. Status: ${status?.overallStatus || 'unknown'}.` : '',
        publisherOverride: 'ClinicalTrials.gov',
        domainOverride: 'clinicaltrials.gov'
      };
    })
    .filter(Boolean);
}

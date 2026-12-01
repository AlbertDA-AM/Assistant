function downloadBlob(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function csvEscape(val) {
  const s = String(val ?? '');
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function exportArticlesCsv(articles, filenameBase) {
  const headers = ['title', 'source', 'section', 'publishedAt', 'evidenceType', 'importanceScore', 'link'];
  const rows = [headers.join(',')];
  articles.forEach((a) => {
    rows.push(headers.map((h) => csvEscape(a[h])).join(','));
  });
  downloadBlob(`${filenameBase}.csv`, rows.join('\n'), 'text/csv');
}

export function exportArticlesJson(articles, filenameBase) {
  downloadBlob(`${filenameBase}.json`, JSON.stringify(articles, null, 2), 'application/json');
}

export function exportArticlesMarkdown(articles, title, filenameBase) {
  let md = `# ${title}\n\n`;
  articles.forEach((a) => {
    md += `- **[${a.title}](${a.link})** — ${a.source}${a.publishedAt ? ' · ' + a.publishedAt.slice(0, 10) : ''} _(${a.evidenceType})_\n`;
  });
  downloadBlob(`${filenameBase}.md`, md, 'text/markdown');
}

export async function copyHeadlinesToClipboard(articles) {
  const text = articles.map((a) => `${a.title} — ${a.source} (${a.link})`).join('\n');
  await navigator.clipboard.writeText(text);
  return articles.length;
}

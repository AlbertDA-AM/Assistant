import { escapeHtml, SECTION_LABELS } from '../helpers.js';
import { Store } from '../store.js';
import { exportArticlesCsv, exportArticlesMarkdown } from '../export.js';

export async function renderBookmarks(container) {
  const bookmarks = Store.getBookmarks();
  const notes = Store.getNotes();

  container.innerHTML = `
    <h1 class="page-title">Bookmarks</h1>
    <p class="page-subtitle">${bookmarks.length} saved item${bookmarks.length === 1 ? '' : 's'} — stored in this browser only.</p>
    <div class="filter-bar">
      <button class="btn" id="export-csv">Export CSV</button>
      <button class="btn" id="export-md">Export Markdown</button>
    </div>
    <div id="bookmarks-list"></div>
  `;

  const listDiv = container.querySelector('#bookmarks-list');
  if (bookmarks.length === 0) {
    listDiv.innerHTML = `<div class="empty-state">No bookmarks yet. Click ☆ Bookmark on any article.</div>`;
  } else {
    listDiv.innerHTML = bookmarks
      .map(
        (b) => `
      <div class="card">
        <div class="article-meta-row"><span class="tag" style="background:var(--c-blue-400);">${escapeHtml(SECTION_LABELS[b.section] || b.section)}</span></div>
        <a class="article-title" href="${escapeHtml(b.link)}" target="_blank" rel="noopener">${escapeHtml(b.title)}</a>
        <p class="help-text">${escapeHtml(b.source)} · saved ${new Date(b.savedAt).toLocaleDateString()}</p>
        ${notes[b.id] ? `<p class="article-summary">📝 ${escapeHtml(notes[b.id])}</p>` : ''}
        <button class="icon-btn remove-bookmark" data-id="${b.id}">Remove</button>
      </div>`
      )
      .join('');
    listDiv.querySelectorAll('.remove-bookmark').forEach((btn) => {
      btn.addEventListener('click', () => {
        const list = Store.getBookmarks().filter((x) => x.id !== btn.dataset.id);
        Store.setBookmarks(list);
        btn.closest('.card').remove();
      });
    });
  }

  container.querySelector('#export-csv').addEventListener('click', () => exportArticlesCsv(bookmarks, 'bookmarks'));
  container.querySelector('#export-md').addEventListener('click', () => exportArticlesMarkdown(bookmarks, 'Bookmarks', 'bookmarks'));
}

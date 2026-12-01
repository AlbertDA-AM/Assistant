import { escapeHtml } from '../helpers.js';
import { Store, DEFAULT_SETTINGS } from '../store.js';

const ALL_GEOS = ['US', 'UK', 'EU', 'Switzerland'];

export async function renderSettings(container, { sourcesCfg }) {
  const settings = Store.getSettings();
  const aiKey = Store.getAiKey();
  const watchlists = Store.getWatchlists();

  container.innerHTML = `
    <h1 class="page-title">Settings</h1>
    <p class="page-subtitle">Everything here lives in this browser's localStorage only — it does not sync across devices. Use Export/Import below to move it.</p>

    <h2 class="section-heading">✨ AI Analysis</h2>
    <div class="card">
      <div class="form-row">
        <label for="ai-key-input">Your Anthropic API key</label>
        <input type="password" id="ai-key-input" value="${escapeHtml(aiKey)}" placeholder="sk-ant-...">
        <p class="help-text">Stored only in this browser's localStorage. Sent directly from your browser to api.anthropic.com when you click "Analyze with AI" — never sent to any server of ours, never committed to the repo, never used by the automated daily job. You pay Anthropic directly for what you use; check current pricing at anthropic.com/pricing. Get a key at console.anthropic.com.</p>
      </div>
      <button class="btn btn-primary" id="save-ai-key">Save key</button>
      <button class="btn" id="clear-ai-key">Clear key</button>
      <span id="ai-key-status" class="help-text"></span>
    </div>

    <h2 class="section-heading">Personalization</h2>
    <div class="card">
      <div class="form-row">
        <label>Geographic priorities</label>
        ${ALL_GEOS.map(
          (g) => `<label style="display:inline-flex;align-items:center;gap:4px;margin-right:14px;font-weight:normal;"><input type="checkbox" class="geo-check" value="${g}" ${settings.geographicPriorities.includes(g) ? 'checked' : ''}> ${g}</label>`
        ).join('')}
      </div>
      <div class="form-row">
        <label for="commercial-priorities">Commercial priorities (one per line — used to weight the importance score)</label>
        <textarea id="commercial-priorities" rows="8">${escapeHtml(settings.commercialPriorities.join('\n'))}</textarea>
      </div>
      <button class="btn btn-primary" id="save-personalization">Save personalization</button>
      <span id="personalization-status" class="help-text"></span>
    </div>

    <h2 class="section-heading">Competitors tracked</h2>
    <div class="card">
      <p class="help-text">Removing a competitor here only hides it from the Competitor Intelligence page in this browser — it does not stop the daily fetch. Adding one here shows it with a "search now" link until it's added to <code>config/sources.json</code> in the repo (next scheduled run will then fetch it automatically).</p>
      <div id="competitor-list"></div>
      <div class="form-row" style="margin-top:12px;">
        <label for="new-competitor-name">Add a competitor (local only)</label>
        <input type="text" id="new-competitor-name" placeholder="Company name">
      </div>
      <button class="btn btn-primary" id="add-competitor">Add</button>
    </div>

    <h2 class="section-heading">Watchlists</h2>
    <div class="card">
      <div class="form-row">
        <label for="watch-companies">Companies to highlight (one per line)</label>
        <textarea id="watch-companies" rows="3">${escapeHtml(watchlists.companies.join('\n'))}</textarea>
      </div>
      <div class="form-row">
        <label for="watch-keywords">Keywords to highlight (one per line)</label>
        <textarea id="watch-keywords" rows="3">${escapeHtml(watchlists.keywords.join('\n'))}</textarea>
      </div>
      <button class="btn btn-primary" id="save-watchlists">Save watchlists</button>
      <span id="watchlist-status" class="help-text"></span>
    </div>

    <h2 class="section-heading">Appearance</h2>
    <div class="card">
      <div class="form-row">
        <label for="theme-select">Theme</label>
        <select id="theme-select">
          <option value="auto" ${Store.getTheme() === 'auto' ? 'selected' : ''}>Match system</option>
          <option value="light" ${Store.getTheme() === 'light' ? 'selected' : ''}>Light</option>
          <option value="dark" ${Store.getTheme() === 'dark' ? 'selected' : ''}>Dark</option>
        </select>
      </div>
    </div>

    <h2 class="section-heading">Backup &amp; transfer</h2>
    <div class="card">
      <p class="help-text">Bookmarks, notes, opportunity records, settings and watchlists live only in this browser. Export regularly, or before switching devices/browsers. Your AI API key is never included in the export.</p>
      <button class="btn btn-primary" id="export-all">Export everything (JSON)</button>
      <input type="file" id="import-file" accept="application/json" style="display:none;">
      <button class="btn" id="import-all">Import from file</button>
      <span id="backup-status" class="help-text"></span>
    </div>

    <h2 class="section-heading">Reset</h2>
    <div class="card">
      <button class="btn" id="reset-settings">Reset personalization to defaults</button>
    </div>
  `;

  function drawCompetitorList() {
    const s = Store.getSettings();
    const base = sourcesCfg.competitors.filter((c) => !s.removedCompetitors.includes(c.name));
    const added = s.addedCompetitors;
    const div = container.querySelector('#competitor-list');
    div.innerHTML = [...base.map((c) => ({ ...c, removable: true })), ...added.map((c) => ({ ...c, removable: true, isLocal: true }))]
      .map(
        (c) => `<span class="pill" style="display:inline-flex;align-items:center;gap:6px;margin:0 6px 6px 0;">${escapeHtml(c.name)}${c.isLocal ? ' (local)' : ''} <button class="icon-btn remove-competitor" data-name="${escapeHtml(c.name)}" data-local="${c.isLocal ? '1' : '0'}">✕</button></span>`
      )
      .join('');
    div.querySelectorAll('.remove-competitor').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cur = Store.getSettings();
        if (btn.dataset.local === '1') {
          Store.setSettings({ addedCompetitors: cur.addedCompetitors.filter((c) => c.name !== btn.dataset.name) });
        } else {
          Store.setSettings({ removedCompetitors: [...cur.removedCompetitors, btn.dataset.name] });
        }
        drawCompetitorList();
      });
    });
  }
  drawCompetitorList();

  container.querySelector('#save-ai-key').addEventListener('click', () => {
    Store.setAiKey(container.querySelector('#ai-key-input').value.trim());
    container.querySelector('#ai-key-status').textContent = 'Saved.';
  });
  container.querySelector('#clear-ai-key').addEventListener('click', () => {
    Store.setAiKey('');
    container.querySelector('#ai-key-input').value = '';
    container.querySelector('#ai-key-status').textContent = 'Cleared.';
  });

  container.querySelector('#save-personalization').addEventListener('click', () => {
    const geos = [...container.querySelectorAll('.geo-check:checked')].map((c) => c.value);
    const priorities = container.querySelector('#commercial-priorities').value.split('\n').map((s) => s.trim()).filter(Boolean);
    Store.setSettings({ geographicPriorities: geos, commercialPriorities: priorities });
    container.querySelector('#personalization-status').textContent = 'Saved. Re-open a section to see updated weighting.';
  });

  container.querySelector('#add-competitor').addEventListener('click', () => {
    const name = container.querySelector('#new-competitor-name').value.trim();
    if (!name) return;
    const cur = Store.getSettings();
    Store.setSettings({ addedCompetitors: [...cur.addedCompetitors, { name, query: `"${name}"` }] });
    container.querySelector('#new-competitor-name').value = '';
    drawCompetitorList();
  });

  container.querySelector('#save-watchlists').addEventListener('click', () => {
    const companies = container.querySelector('#watch-companies').value.split('\n').map((s) => s.trim()).filter(Boolean);
    const keywords = container.querySelector('#watch-keywords').value.split('\n').map((s) => s.trim()).filter(Boolean);
    Store.setWatchlists({ companies, keywords });
    container.querySelector('#watchlist-status').textContent = 'Saved.';
  });

  container.querySelector('#theme-select').addEventListener('change', (e) => {
    Store.setTheme(e.target.value);
    applyTheme();
  });

  container.querySelector('#export-all').addEventListener('click', () => {
    const data = Store.exportAll();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `signal-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });
  container.querySelector('#import-all').addEventListener('click', () => container.querySelector('#import-file').click());
  container.querySelector('#import-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      Store.importAll(JSON.parse(text));
      container.querySelector('#backup-status').textContent = 'Imported. Reload the page to see changes everywhere.';
    } catch (err) {
      container.querySelector('#backup-status').textContent = `Import failed: ${err.message}`;
    }
  });

  container.querySelector('#reset-settings').addEventListener('click', () => {
    Store.setSettings(DEFAULT_SETTINGS);
    location.reload();
  });
}

export function applyTheme() {
  const theme = Store.getTheme();
  if (theme === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', theme);
}

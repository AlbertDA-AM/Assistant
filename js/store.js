// Everything in this file is browser localStorage only. There is no backend —
// nothing here ever syncs across devices/browsers. See Settings > Export/Import
// for a manual JSON backup the user can move between devices.
const KEYS = {
  bookmarks: 'signal.bookmarks.v1',
  notes: 'signal.notes.v1',
  oppRecords: 'signal.oppRecords.v1',
  settings: 'signal.settings.v1',
  aiCache: 'signal.aiCache.v1',
  aiKey: 'signal.aiKey.v1',
  savedSearches: 'signal.savedSearches.v1',
  readingState: 'signal.readingState.v1',
  watchlists: 'signal.watchlists.v1',
  theme: 'signal.theme.v1'
};

function safeGet(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.warn('localStorage write failed (private browsing / storage full?)', e);
    return false;
  }
}

export const DEFAULT_SETTINGS = {
  geographicPriorities: ['US', 'UK', 'EU', 'Switzerland'],
  commercialPriorities: [
    'HealthTech product engineering',
    'Healthcare interoperability',
    'AI-enabled healthcare workflow automation',
    'Medical device software engineering & AI validation',
    'Life sciences data & clinical trial modernization',
    'Post-acquisition technology integration',
    'Existing client expansion',
    'Cloud & AI partnerships'
  ],
  removedCompetitors: [],
  addedCompetitors: [] // [{name, query}]
};

export const Store = {
  getBookmarks() { return safeGet(KEYS.bookmarks, []); },
  setBookmarks(list) { return safeSet(KEYS.bookmarks, list); },
  isBookmarked(id) { return this.getBookmarks().some((b) => b.id === id); },
  toggleBookmark(article) {
    const list = this.getBookmarks();
    const idx = list.findIndex((b) => b.id === article.id);
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.unshift({ id: article.id, title: article.title, link: article.link, source: article.source, section: article.section, savedAt: new Date().toISOString() });
    }
    this.setBookmarks(list);
    return idx < 0;
  },

  getNotes() { return safeGet(KEYS.notes, {}); },
  setNote(articleId, text) {
    const notes = this.getNotes();
    if (text && text.trim()) notes[articleId] = text;
    else delete notes[articleId];
    return safeSet(KEYS.notes, notes);
  },

  getOppRecords() { return safeGet(KEYS.oppRecords, {}); },
  setOppRecord(id, record) {
    const map = this.getOppRecords();
    map[id] = { ...(map[id] || {}), ...record };
    return safeSet(KEYS.oppRecords, map);
  },
  removeOppRecord(id) {
    const map = this.getOppRecords();
    delete map[id];
    return safeSet(KEYS.oppRecords, map);
  },

  getSettings() { return { ...DEFAULT_SETTINGS, ...safeGet(KEYS.settings, {}) }; },
  setSettings(partial) {
    const current = this.getSettings();
    return safeSet(KEYS.settings, { ...current, ...partial });
  },

  getAiCache() { return safeGet(KEYS.aiCache, {}); },
  setAiCacheEntry(key, value) {
    const cache = this.getAiCache();
    cache[key] = value;
    return safeSet(KEYS.aiCache, cache);
  },

  getAiKey() { return safeGet(KEYS.aiKey, ''); },
  setAiKey(key) { return safeSet(KEYS.aiKey, key || ''); },

  getSavedSearches() { return safeGet(KEYS.savedSearches, []); },
  addSavedSearch(query) {
    const list = this.getSavedSearches();
    list.unshift({ query, savedAt: new Date().toISOString() });
    return safeSet(KEYS.savedSearches, list.slice(0, 30));
  },
  removeSavedSearch(idx) {
    const list = this.getSavedSearches();
    list.splice(idx, 1);
    return safeSet(KEYS.savedSearches, list);
  },

  getReadingState() { return safeGet(KEYS.readingState, {}); },
  setReadingState(id, state) {
    const map = this.getReadingState();
    map[id] = state;
    return safeSet(KEYS.readingState, map);
  },

  getWatchlists() { return safeGet(KEYS.watchlists, { companies: [], keywords: [] }); },
  setWatchlists(w) { return safeSet(KEYS.watchlists, w); },

  getTheme() { return safeGet(KEYS.theme, 'auto'); },
  setTheme(t) { return safeSet(KEYS.theme, t); },

  exportAll() {
    const out = {};
    Object.entries(KEYS).forEach(([name, key]) => {
      if (name === 'aiKey') return; // never export the API key
      out[name] = safeGet(key, null);
    });
    return out;
  },
  importAll(data) {
    Object.entries(KEYS).forEach(([name, key]) => {
      if (name === 'aiKey') return;
      if (data[name] !== undefined && data[name] !== null) safeSet(key, data[name]);
    });
  }
};

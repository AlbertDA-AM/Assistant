export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function timeAgo(iso) {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const diffMs = Date.now() - t;
  const mins = Math.round(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export const EVIDENCE_LABELS = {
  official: 'Official',
  'peer-reviewed': 'Peer-reviewed',
  preprint: 'Preprint',
  'vendor-reported': 'Vendor-reported',
  'analyst-estimate': 'Analyst estimate',
  'independently-reported': 'Independently reported',
  'community-discussion': 'Community discussion',
  'ai-generated-interpretation': 'AI-generated interpretation'
};

export const SECTION_LABELS = {
  'it-services': 'IT Services & Technology',
  ai: 'AI',
  healthcare: 'Healthcare',
  'life-sciences': 'Life Sciences',
  regulatory: 'Regulatory Compliance',
  'official-news': 'Official News',
  opportunity: 'Commercial Opportunity Radar',
  research: 'Research & Knowledge Library',
  competitor: 'Competitor Intelligence'
};

export function qs(sel, root = document) { return root.querySelector(sel); }
export function qsa(sel, root = document) { return [...root.querySelectorAll(sel)]; }

export function debounce(fn, ms) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

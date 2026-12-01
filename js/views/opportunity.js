import { escapeHtml, timeAgo } from '../helpers.js';
import { renderArticleCard, bindArticleCardEvents } from '../article-card.js';
import { Store } from '../store.js';
import { exportArticlesJson } from '../export.js';

const STATUSES = ['New', 'Researching', 'Outreach', 'Meeting Scheduled', 'Qualified', 'Disqualified', 'Converted'];

function oppCardHtml(record) {
  const a = record.article;
  const ai = record.ai;
  const score = ai?.opportunityScore;
  return `
  <div class="card opp-card" data-opp-id="${record.id}">
    <div class="opp-score-badge" title="Capability fit + signal strength + commercial potential + urgency + buyer accessibility (AI hypothesis, not a fact)">${score?.total ?? '—'}</div>
    <div style="flex:1;min-width:0;">
      <div class="article-meta-row">
        <select class="pill status-select" data-id="${record.id}">
          ${STATUSES.map((s) => `<option value="${s}" ${s === record.status ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
        <span class="tag tag-evidence">Confidence: ${escapeHtml(ai?.confidence || 'n/a')}</span>
      </div>
      <a class="article-title" href="${escapeHtml(a.link)}" target="_blank" rel="noopener">${escapeHtml(a.title)}</a>
      <p class="article-summary">${escapeHtml(ai?.commercialHypothesis || '')}</p>
      <p class="help-text">${escapeHtml(a.source)} · ${timeAgo(a.publishedAt)} · added ${new Date(record.addedAt).toLocaleDateString()}</p>
      ${
        score
          ? `<div class="opp-breakdown">
              <span>Capability fit: ${score.capabilityFit}/25</span>
              <span>Signal strength: ${score.signalStrength}/25</span>
              <span>Commercial potential: ${score.commercialPotential}/20</span>
              <span>Urgency: ${score.urgency}/15</span>
              <span>Buyer accessibility: ${score.buyerAccessibility}/15</span>
            </div>`
          : ''
      }
      ${ai?.decisionMakerTitles?.length ? `<p class="help-text" style="margin-top:6px;"><strong>Likely decision-makers:</strong> ${ai.decisionMakerTitles.map(escapeHtml).join(', ')}</p>` : ''}
      <div style="margin-top:8px;">
        <textarea class="opp-note" data-id="${record.id}" rows="2" placeholder="Private notes…" style="width:100%;border:1px solid var(--border-color);border-radius:4px;padding:6px;background:var(--bg-page);color:var(--text-primary);">${escapeHtml(record.notes || '')}</textarea>
      </div>
      <div style="margin-top:6px;display:flex;gap:10px;">
        <button class="icon-btn save-opp-note" data-id="${record.id}">Save note</button>
        <button class="icon-btn remove-opp" data-id="${record.id}">Remove from radar</button>
      </div>
      <p class="help-text" style="margin-top:6px;">This is a hypothesis to investigate, not confirmed buying intent.</p>
    </div>
  </div>`;
}

export async function renderOpportunity(container, { day, state }) {
  state.statusFilter = state.statusFilter || '';

  function drawTracked() {
    const records = Object.values(Store.getOppRecords()).sort((a, b) => (b.ai?.opportunityScore?.total || 0) - (a.ai?.opportunityScore?.total || 0));
    const filtered = state.statusFilter ? records.filter((r) => r.status === state.statusFilter) : records;
    const trackedDiv = container.querySelector('#tracked-opps');
    if (filtered.length === 0) {
      trackedDiv.innerHTML = `<div class="empty-state">No tracked opportunities${state.statusFilter ? ` with status "${state.statusFilter}"` : ' yet'}. Analyze a candidate signal below with AI, then click "Add to Opportunity Radar".</div>`;
      return;
    }
    trackedDiv.innerHTML = filtered.map(oppCardHtml).join('');

    trackedDiv.querySelectorAll('.status-select').forEach((sel) => {
      sel.addEventListener('change', () => {
        Store.setOppRecord(sel.dataset.id, { status: sel.value });
      });
    });
    trackedDiv.querySelectorAll('.save-opp-note').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ta = trackedDiv.querySelector(`textarea.opp-note[data-id="${CSS.escape(btn.dataset.id)}"]`);
        Store.setOppRecord(btn.dataset.id, { notes: ta.value });
        btn.textContent = 'Saved ✓';
        setTimeout(() => { btn.textContent = 'Save note'; }, 1200);
      });
    });
    trackedDiv.querySelectorAll('.remove-opp').forEach((btn) => {
      btn.addEventListener('click', () => {
        Store.removeOppRecord(btn.dataset.id);
        drawTracked();
      });
    });
  }

  function drawCandidates() {
    const candidates = day.sections.opportunity || [];
    const listDiv = container.querySelector('#candidate-list');
    const articlesById = new Map(candidates.map((a) => [a.id, a]));
    listDiv.innerHTML = candidates.map((a, i) => renderArticleCard(a, { index: i + 1 })).join('');
    bindArticleCardEvents(listDiv, articlesById);

    listDiv.querySelectorAll('.analyze-btn').forEach((btn) => {
      const id = btn.dataset.id;
      const article = articlesById.get(id);
      btn.insertAdjacentHTML(
        'afterend',
        `<button class="icon-btn add-to-radar-btn" data-id="${id}" style="display:none;">+ Add to Opportunity Radar</button>`
      );
      const addBtn = listDiv.querySelector(`.add-to-radar-btn[data-id="${CSS.escape(id)}"]`);
      const maybeReveal = () => {
        const ai = Store.getAiCache()[id];
        addBtn.style.display = ai ? 'inline-block' : 'none';
      };
      maybeReveal();
      btn.addEventListener('click', () => setTimeout(maybeReveal, 50));
      addBtn.addEventListener('click', () => {
        const ai = Store.getAiCache()[id];
        if (!ai) return;
        Store.setOppRecord(id, { id, article, ai, status: 'New', addedAt: new Date().toISOString(), notes: '' });
        drawTracked();
        addBtn.textContent = 'Added ✓';
      });
    });
  }

  container.innerHTML = `
    <h1 class="page-title">Commercial Opportunity Radar</h1>
    <p class="page-subtitle">${escapeHtml(day.date)} — buying-signal hypotheses, never confirmed intent. Scoring and full fields only appear once you click Analyze with AI.</p>
    <h2 class="section-heading">Tracked opportunities</h2>
    <div class="filter-bar">
      <button class="pill ${state.statusFilter === '' ? 'active' : ''}" data-status="">All</button>
      ${STATUSES.map((s) => `<button class="pill ${state.statusFilter === s ? 'active' : ''}" data-status="${s}">${s}</button>`).join('')}
      <button class="btn" id="export-opps">Export JSON</button>
    </div>
    <div id="tracked-opps"></div>
    <h2 class="section-heading">Candidate signals (mechanically detected, today)</h2>
    <div id="candidate-list"></div>
  `;

  container.querySelectorAll('[data-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.statusFilter = btn.dataset.status;
      container.querySelectorAll('[data-status]').forEach((b) => b.classList.toggle('active', b.dataset.status === state.statusFilter));
      drawTracked();
    });
  });
  container.querySelector('#export-opps').addEventListener('click', () => {
    exportArticlesJson(Object.values(Store.getOppRecords()), `opportunity-radar-${day.date}`);
  });

  drawTracked();
  drawCandidates();
}

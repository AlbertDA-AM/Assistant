// On-demand AI analysis. This is the ONLY place in the whole app that talks to an AI
// model, and it only runs when the user clicks "Analyze with AI" and has pasted their
// own Anthropic API key (stored in localStorage only — see store.js). The key is sent
// directly from this browser to api.anthropic.com; it never touches any server of ours
// and is never committed to the repo or used inside GitHub Actions.
const ANTHROPIC_MODEL = 'claude-sonnet-5-5';
const API_URL = 'https://api.anthropic.com/v1/messages';

function extractJson(text) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('Model did not return parseable JSON.');
  return JSON.parse(candidate.slice(start, end + 1));
}

async function callClaude(apiKey, system, userPrompt, maxTokens) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true'
    },
    body: JSON.stringify({
      model: ANTHROPIC_MODEL,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: userPrompt }]
    })
  });
  const body = await res.json();
  if (!res.ok) {
    const msg = body?.error?.message || `HTTP ${res.status}`;
    throw new Error(`Anthropic API error: ${msg}`);
  }
  const text = (body.content || []).map((b) => b.text || '').join('');
  return { parsed: extractJson(text), usage: body.usage || {} };
}

const SYSTEM_PROMPT = `You are a market-intelligence analyst assisting a Business Development director at DataArt, a global IT services company, focused on Healthcare & Life Sciences. You read one news item at a time and produce a structured, honest assessment for internal BD use.

Rules you must follow:
- Never claim a company is already a DataArt customer, partner, or definitely buying anything. Commercial opportunity content is always a HYPOTHESIS to investigate, not a confirmed fact.
- Be concrete and specific to the actual article content. Do not invent facts, numbers, or quotes not present in the article text given to you.
- If the article gives too little information to respond meaningfully to a field, say so plainly rather than inventing detail.
- Output ONLY one JSON object, no prose outside it, no markdown fences needed.`;

export async function analyzeArticle(apiKey, article) {
  const prompt = `Article title: ${article.title}
Source: ${article.source}
Published: ${article.publishedAt || 'unknown'}
Section: ${article.section}
Evidence type: ${article.evidenceType}
Available summary/snippet (may be partial — this is all the text you have, do not assume more): ${article.summary || '(no snippet available, use the title only)'}

DataArt's commercial priorities to judge relevance against: HealthTech product engineering; Healthcare interoperability; AI-enabled healthcare workflow automation; Medical device software engineering & AI validation; Life sciences data & clinical trial modernization; Post-acquisition technology integration; Existing client expansion; Cloud & AI partnerships.

Return a JSON object with exactly these keys:
{
  "executiveSummary": "2-3 sentence plain-language summary of what happened",
  "whyItMatters": "1-2 sentences on why this matters for the healthcare/life sciences IT services market",
  "commercialHypothesis": "1-3 sentences framed explicitly as a hypothesis (use words like 'may suggest' / 'could indicate'), never a factual claim of buying intent",
  "opportunityScore": {
    "capabilityFit": <0-25 integer, how well this matches DataArt's listed commercial priorities>,
    "signalStrength": <0-25 integer, how strong/direct the buying signal is versus speculative>,
    "commercialPotential": <0-20 integer, rough deal-size/strategic-value potential>,
    "urgency": <0-15 integer, how time-sensitive this is>,
    "buyerAccessibility": <0-15 integer, how reachable the likely buyer/decision-maker is based on what's in the article>,
    "total": <sum of the five fields above, 0-100>
  },
  "confidence": "High | Medium | Low -- your confidence in this assessment given how much information the article actually provided",
  "decisionMakerTitles": ["likely job titles of relevant decision makers, 2-5 items"],
  "discoveryQuestions": ["2-4 discovery-call questions a BD rep could ask if they pursued this lead"],
  "actionItems": ["1-3 concrete next steps a BD director could take this week on this specific item, e.g. 'Research X's current technology vendor' or 'Flag to the healthtech practice lead' -- concrete actions, not questions"]
}`;
  const { parsed, usage } = await callClaude(apiKey, SYSTEM_PROMPT, prompt, 1024);
  return { ...parsed, _usage: usage, _model: ANTHROPIC_MODEL, _generatedAt: new Date().toISOString() };
}

const BRIEFING_SYSTEM_PROMPT = `You are a market-intelligence analyst producing the executive daily briefing for a DataArt Business Development director focused on Healthcare & Life Sciences. You are given a list of today's top headlines (title, source, section) and must synthesize an overview. Do not invent facts beyond what the headlines state. Output ONLY one JSON object.`;

export async function analyzeBriefing(apiKey, topDevelopments) {
  const list = topDevelopments
    .map((a, i) => `${i + 1}. [${a.section}] ${a.title} (${a.source}, evidence: ${a.evidenceType})`)
    .join('\n');
  const prompt = `Today's top developments:\n${list}\n\nReturn a JSON object with exactly these keys:
{
  "executiveSummary": "3-5 sentence synthesis of today across all sections, for a time-pressed BD director",
  "emergingTrends": ["2-4 short bullet phrases"],
  "regulatoryChanges": ["0-3 short bullet phrases, only if regulatory items are present in the list"],
  "commercialOpportunities": ["2-4 short bullet phrases, framed as hypotheses"],
  "competitorActivity": ["0-3 short bullet phrases, only if competitor-relevant items are present"],
  "recommendedReading": ["titles of the 3 single most important items from the list above, verbatim"],
  "actionItems": ["1-3 concrete next steps a BD director could take this week based on today's developments as a whole"]
}`;
  const { parsed, usage } = await callClaude(apiKey, BRIEFING_SYSTEM_PROMPT, prompt, 1536);
  return { ...parsed, _usage: usage, _model: ANTHROPIC_MODEL, _generatedAt: new Date().toISOString() };
}

export function cacheKeyFor(article) {
  return `${article.id}`;
}

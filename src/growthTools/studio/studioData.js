/**
 * Marketing Studio 2.0: rules and sample content (approved at gate 02, 13 Dec 2026).
 *
 * Front-end round. The strategy, angles and drafts below are written from templates and the SME's profile so the
 * screens can be reviewed with realistic content. The AI model, real evidence from My Documents and Growth Suite,
 * MOS and calendar writes, and channel analytics are connected in the backend round.
 *
 * Rules that hold now and later:
 * - Evidence. Every factual claim in a draft is matched to evidence of one of six kinds. Unsupported, expired and
 *   private claims block approval. Opinions need no proof.
 * - Confidentiality. Growth Suite figures are private until someone with approval rights releases them.
 * - Approval. The person who drafted a piece cannot approve it. A one-person business can approve its own work after
 *   the "check before publishing" list (agreed 13 Dec). Any edit after approval needs approval again.
 * - Publishing is assisted: BIG never posts on the SME's behalf. A piece is published only once its live link is
 *   confirmed.
 * - The SME's own brand colours appear only on its own outputs (graphics, covers), never in BIG's interface.
 */

export const EVIDENCE_KINDS = {
  document: "My Documents",
  growth: "Growth Suite",
  profile: "Universal Profile",
  external: "External source",
  customer: "Customer permission",
  opinion: "Opinion, no proof needed",
};

// Sample evidence for the demo company. `match` finds the claim in a draft.
export const FACTS = [
  { id: "bbbee", text: "B-BBEE Level 2 contributor", kind: "document", source: "B-BBEE certificate", status: "checked", expires: "2027-05-31", match: /b-?bbee\s*level\s*2/i },
  { id: "safety", text: "412 days without a lost-time injury", kind: "document", source: "Safety register", status: "review", note: "Confirm the date it was counted to", match: /412\s*days/i },
  { id: "fleet", text: "A fleet of 14 haul trucks and 3 excavators", kind: "growth", source: "Asset register", status: "checked", released: true, match: /14\s*haul\s*trucks/i },
  { id: "avail", text: "91% mechanical availability over the last 12 weeks", kind: "growth", source: "Engineering KPIs", status: "checked", released: false, match: /91\s*%/i },
  { id: "local", text: "68% of employees from the local community", kind: "profile", source: "Employee register", status: "checked", match: /68\s*%/i },
  { id: "iso", text: "ISO 9001 certified", kind: "document", source: "Not in My Documents", status: "missing", match: /iso\s*9001/i },
  { id: "tax", text: "Tax compliant", kind: "document", source: "Tax clearance PIN", status: "expired", expires: "2026-11-30", match: /tax[- ]compliant|tax clearance/i },
];

const numbers = (t) => (t.match(/\d[\d\s,.]*%?/g) || []).map((x) => x.replace(/[\s,.]+$/, "").replace(/\s/g, "")).filter((n) => !/^(19|20)\d\d$/.test(n) && !/^\d$/.test(n));

/**
 * The claims in a draft, each with a verdict: supported, review, private, expired or unsupported.
 * `state` carries what the SME did: confirmed review items and released Growth Suite figures.
 */
export function checkClaims(text, state = {}) {
  const out = [];
  const covered = new Set();
  FACTS.forEach((f) => {
    if (!f.match.test(text)) return;
    numbers(f.text).forEach((n) => covered.add(n));
    let verdict = "supported";
    if (f.status === "missing") verdict = "unsupported";
    else if (f.status === "expired") verdict = "expired";
    else if (f.kind === "growth" && !f.released && !(state.released || []).includes(f.id)) verdict = "private";
    else if (f.status === "review" && !(state.confirmed || []).includes(f.id)) verdict = "review";
    out.push({ id: f.id, text: f.text, source: `${EVIDENCE_KINDS[f.kind]}: ${f.source}`, verdict, note: f.note, fact: f });
  });
  numbers(text).filter((n) => !covered.has(n)).forEach((n) => out.push({ id: `n-${n}`, text: `"${n}"`, source: "No evidence found", verdict: "unsupported", note: "Add the evidence, or take the figure out" }));
  return out;
}
export const blocking = (claims) => claims.filter((c) => c.verdict !== "supported");
export const VERDICT = {
  supported: ["Supported", "good"],
  review: ["Needs review", "warn"],
  private: ["Private figure", "info"],
  expired: ["Expired", "bad"],
  unsupported: ["Unsupported", "bad"],
};

// ---------- Strategy, drafted from the profile ----------
export function strategyFor(company, services) {
  const what = services.slice(0, 3).join(", ").toLowerCase() || "your services";
  return {
    objective: `Win two new ${services[0] ? services[0].toLowerCase() : "major"} contracts in 2027`,
    job: `Get ${company} onto the shortlist before tenders are issued.`,
    positioning: "Safety-led, operationally credible mining services",
    positioningWhy: "Build confidence with mining decision-makers by showing how you run your operation, with proof.",
    audiences: [
      ["Procurement executives", "Want low-risk, compliant suppliers", "PE"],
      ["Mine managers", "Want tonnes moved safely, on plan", "MM"],
      ["Operations executives", "Want availability and fewer surprises", "OE"],
      ["Supplier development teams", "Want capable local suppliers to grow", "SD"],
    ],
    channels: [
      ["LinkedIn", "High", "Where procurement and operations leaders read and can be reached by name"],
      ["Company website", "High", "Where buyers check you out before shortlisting"],
      ["Direct email", "High", "The way to reach target mines with something specific"],
      ["Industry publications", "Medium", "Builds authority in the sector, but takes longer to arrange"],
      ["YouTube", "Medium", "Home for your capability and safety videos"],
      ["TikTok", "Low", "Your buyers are rarely there. Useful later for recruitment"],
    ],
    pillars: [
      ["Safety and credibility", "Milestones, responsible operations, compliance"],
      ["Operational capability", `Fleet, reliability, ${what}`],
      ["People and transformation", "Local jobs, skills, leadership"],
      ["Industry thought leadership", "Your view on what is changing in mining"],
    ],
    plan: [
      ["Approve brand messaging and voices", "Owner", 33],
      ["Update the website with a capability page", "Marketing", 47],
      ["Publish the safety thought-leadership article", "Owner", 40],
      ["Record the hauling capability video", "Marketing", 61],
      ["Email procurement teams at five target mines", "Sales", 75],
      ["Review campaign results at the monthly commercial review", "Executive", 108],
    ].sort((x, y) => x[2] - y[2]),
    voice: { avoid: ["world-class", "best-in-class", "synergy"], traits: ["Professional", "Credible", "Technical", "Grounded"] },
  };
}

// ---------- Ideas, angles and drafts ----------
const SAFETY = /safe|injur|lti|incident/i;
export function anglesFor(idea) {
  if (SAFETY.test(idea)) return [
    ["Safety is not a compliance metric. It's a commercial signal.", "Provocative thought leadership"],
    ["What a contractor's safety record tells you about how it runs", "Educational, for operations heads"],
    ["The cost of choosing the wrong mining contractor", "Commercial risk, for procurement"],
  ];
  const topic = idea.trim().replace(/^i want to (show|tell|write about|talk about)\s*/i, "").replace(/\.$/, "") || "what we do";
  const short = topic.length > 60 ? `${topic.slice(0, 57)}...` : topic;
  return [
    [`Why ${short} matters to your next contract`, "Commercial, for buyers"],
    [`What most people get wrong about ${short}`, "Thought leadership"],
    [`How we do it: ${short}`, "Behind the scenes"],
  ];
}

export function draftArticle({ title, idea = "", company, author, proof = [] }) {
  const usesSafety = proof.includes("safety");
  const paras = SAFETY.test(title) || SAFETY.test(idea) ? [
    "When procurement teams evaluate mining contractors, safety is usually treated as a threshold. Meet the minimum, submit the evidence, move on to price.",
    "But a safety record says more than that. It shows how a contractor plans work, maintains its machines, trains its people and handles pressure when the production schedule is tight.",
    usesSafety ? `At ${company} we have gone 412 days without a lost-time injury. That number is not luck. It comes from pre-shift checks that are never skipped and maintenance that is planned, not reactive.` : `At ${company}, safety comes from pre-shift checks that are never skipped and maintenance that is planned, not reactive.`,
    "So the next time you compare contractors, look beyond the certificate. Ask what the safety record tells you about the organisation behind it.",
  ] : [
    `${title}. It is a question buyers ask more often than they say out loud.`,
    `At ${company}, we answer it with how we work every day, not with promises.`,
    proof.length ? `Here is what we can show: ${proof.map((id) => FACTS.find((f) => f.id === id)?.text.toLowerCase()).filter(Boolean).join("; ")}.` : "[Add the proof you want to use.]",
    "If that is what you need on your next project, let's talk.",
  ];
  return { title, body: paras.join("\n\n"), byline: `By ${author}, ${company}` };
}

/** One approved idea, every channel: each output becomes its own draft and is checked on its own. */
export function repurpose(article, company) {
  const paras = article.body.split(/\n\n+/);
  const proof = paras.find((p) => /\d/.test(p)) || paras[1] || "";
  return {
    linkedin: `When you appoint a contractor, you are trusting them with more than the work: your people, your schedule and your reputation.\n\n${proof}\n\nLooking for a partner for your next project? Let's talk about what you need.`,
    carousel: [article.title.split(".")[0], "It shows how work is planned", "It shows how machines are kept", "It shows how people are trained", "Look beyond the certificate"],
    video: `Hook: "${article.title.replace(/\.$/, "")}?"\nPoint: ${paras[1] || ""}\nProof: ${proof}\nCall to action: Planning your next contract? Talk to ${company}.`,
    newsletter: `Subject: Beyond compliance\n\nThis month: ${paras[0] || ""}`,
  };
}

export const FORMATS = {
  article: ["Article", "#1F5F6E"],
  linkedin: ["LinkedIn post", "#2F7A8C"],
  carousel: ["Carousel", "#5E5A8C"],
  video: ["Video", "#8C4A2F"],
  newsletter: ["Newsletter", "#4E6B2E"],
  email: ["Email", "#4E6B2E"],
  collateral: ["Sales collateral", "#8C4A2F"],
  graphic: ["Graphic", "#7E4F7A"],
};

export const STAGES = [
  ["idea", "Ideas"], ["draft", "In production"], ["review", "Waiting for approval"], ["approved", "Ready"], ["scheduled", "Scheduled"], ["published", "Published"],
];
export const stageOf = (d) => (d.publishedUrl ? "published" : d.status === "approved" && d.scheduledFor ? "scheduled" : d.status);

/** A LinkedIn link has to look like a LinkedIn post before we call a piece published. */
export function linkOk(format, url) {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    if (["linkedin", "carousel", "article"].includes(format)) return /(^|\.)linkedin\.com$/.test(u.hostname) || format === "article";
    return true;
  } catch { return false; }
}

export const SAMPLE_IDEAS = [
  ["Procurement trends in 2027", "article"], ["Our local workforce", "linkedin"], ["Meet the team", "video"],
];

export const CAMPAIGN_TYPES = ["Credibility", "Lead generation", "Authority building", "Event", "Product launch", "Customer retention", "Employer branding"];
export const SAMPLE_CAMPAIGN = {
  id: "c1", type: "Credibility", name: "Build trust. Win mining customers.", tagline: "Safe hauling. Every shift.", days: 90,
  targets: [["Target mines reached", 5], ["Decision-makers engaged", 40], ["Leads", 20], ["Meetings", 5], ["Proposals", 2]],
  phases: [["Month 1: establish credibility", "Positioning, safety story, website"], ["Month 2: build authority", "Thought leadership, case study"], ["Month 3: convert interest", "Outreach, meetings, proposals"]],
  advice: "Finish the capability statement and the procurement email before adding more awareness posts. Meetings come from outreach, not reach.",
};

export const daysFromNow = (n) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(9, 0, 0, 0); return d.toISOString(); };

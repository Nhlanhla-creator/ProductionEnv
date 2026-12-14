/**
 * BIG Opportunities venture studio: from an idea or a demand signal to a released, founder-ready package.
 *
 * Agreed 12 Dec 2026 (BIG Opportunities developer brief v1.0, playbook v2.0 and the BIG Ideas brief):
 * - Nine gates (G0 to G8). The playbook's real-world demand test sits inside G1 Feasibility: desk research cannot
 *   prove willingness to pay, so external validation tasks stay open until evidence is uploaded.
 * - Gate outcomes: pass, conditional pass, hold, pivot, stop. A conditional pass names its scope, conditions, owner,
 *   due date and expiry, and never waives a safety, legal or security blocker. A pivot creates a new revision and
 *   marks earlier approvals stale. Stop archives without deleting evidence; reopening needs a reason and authority.
 * - Scoring (the brief's rubric): nine dimensions scored 0 to 10, unknown is blank (not zero), weighted score shown
 *   only when every required dimension is scored, coverage shown separately, an open critical blocker stops progress.
 * - No automatic publication, founder appointment or spend beyond the authorised budget. People decide.
 * - Backend: Firebase. The server enforces gates, budgets and access in the backend round.
 *
 * Sample data only. The five legacy ventures carry listing-level facts only; their packages stay out of the code.
 */
import { useStored } from "./ventures";

export const SOURCES = [
  ["idea", "BIG Ideas (public)"],
  ["network", "BIG and its network"],
  ["prism", "BIG Prism (buyer spend)"],
  ["trade", "Trade intelligence"],
  ["global", "Global research"],
  ["challenge", "Corporate challenge"],
];
export const sourceLabel = (k) => (SOURCES.find((s) => s[0] === k) || [k, k])[1];

export const GATES = [
  { n: 0, short: "Intake", owner: "Venture owner", need: ["Original idea and concept recorded", "Target users and problem", "Current alternatives", "Duplicate check", "Consent and rights check", "Scope confirmed by the owner"], out: "Owner confirms the concept" },
  { n: 1, short: "Feasibility", owner: "Research lead", need: ["Demand evidence, including interviews with people unconnected to the contributor", "Technical options", "Operational constraints", "Regulatory and safety risks", "Route chosen: new venture, existing SME, licensing or supplier match"], out: "Mandatory feasibility criteria and blockers reviewed" },
  { n: 2, short: "Competition", owner: "Analyst", need: ["Local and global competitors", "Substitutes and pricing", "Source-backed competitor matrix", "Differentiation and pivot options"], out: "Positioning accepted" },
  { n: 3, short: "Market and economics", owner: "Commercial lead", need: ["Segments", "Bottom-up market size", "Pricing and unit economics", "Cash flow, capital and scenarios", "Downside reviewed"], out: "Commercial assumptions and downside reviewed" },
  { n: 4, short: "Business model", owner: "Venture owner and BIG committee", need: ["Revenue streams and operating model", "Go-to-market and partnerships", "Founder profile", "BIG participation options", "Development scope and budget"], out: "Development scope and spend authorised" },
  { n: 5, short: "Development", owner: "Developer, then independent QA", need: ["Product requirements", "Prototype", "Financial model", "Documents and pitch", "Package", "Independent QA passed"], out: "Independent QA passes" },
  { n: 6, short: "Release", owner: "Publisher", need: ["Public and private assets approved", "Preview link", "Manifest complete"], out: "Explicit human approval to publish" },
  { n: 7, short: "Recruitment", owner: "Selection panel", need: ["Applications with consent", "Screening and interviews", "Conflicts recorded", "Decision"], out: "A person appoints the founder" },
  { n: 8, short: "Incubation", owner: "Founder and adviser", need: ["Handover", "Milestones", "Agreements", "Growth Suite linked"], out: "Acceptance and a governance rhythm" },
];

// Gate outcomes. Old records used advance, hold, return and decline.
export const DECISIONS = [
  ["PASS", "Pass"], ["CONDITIONAL_PASS", "Conditional pass"], ["HOLD", "Hold"], ["PIVOT", "Pivot"], ["STOP", "Stop"],
];
export const decisionLabel = (k) => (DECISIONS.find((d) => d[0] === k) || [k, k])[1];

// Opportunity states shown to people.
export const STATES = {
  DRAFT: "Draft", ASSESSING: "Assessing", AWAITING_DECISION: "Awaiting decision", HELD: "On hold", STOPPED: "Stopped",
  DEVELOPMENT_AUTHORISED: "Development authorised", BUILDING: "Building", QA_FAILED: "QA failed", RELEASE_READY: "Release ready",
  PUBLISHED: "Published", RECRUITING: "Recruiting", HANDED_OVER: "Handed over", ROUTED: "Routed elsewhere",
};

// The brief's rubric: score 0 to 10 (0 contradicted, 2 weak, 5 plausible, 8 strong, 10 demonstrated); unknown is blank.
export const SCALE = [[0, "0: contradicted"], [2, "2: weak"], [5, "5: plausible"], [8, "8: strong"], [10, "10: demonstrated"]];
export const CRITERIA = [
  ["demand", "Demand", 15, "Which customers have shown a real requirement at a plausible price?", true],
  ["technical", "Technical", 10, "Can the core promise be shown with accessible technology?", true],
  ["opsreg", "Operational and regulatory", 10, "Can it be delivered safely and lawfully, and recover from failures?", true],
  ["difference", "Differentiation", 15, "Why would a buyer switch from what they use now?", true],
  ["market", "Market", 15, "How big is the reachable market, sized bottom-up?", true],
  ["economics", "Economics", 15, "Does contribution stay positive in the downside case?", true],
  ["scale", "Scalability", 10, "What can be repeated without costs growing faster than revenue?", false],
  ["capital", "Capital efficiency", 5, "How much cash does it need before it pays its way?", false],
  ["fit", "BIG fit", 5, "Does it use BIG's network, data or ecosystem?", false],
];
const isSet = (v) => v !== undefined && v !== null && v !== "";
export function scoreCase(c) {
  const r = c.ratings || {};
  const rated = CRITERIA.filter(([k]) => isSet(r[k]));
  const missing = CRITERIA.filter(([k, , , , req]) => req && !isSet(r[k])).map((x) => x[1]);
  const weight = rated.reduce((a, [, , w]) => a + w, 0);
  const total = missing.length ? null : Math.round(rated.reduce((a, [k, , w]) => a + (w * Number(r[k])) / 10, 0));
  const evidenced = CRITERIA.filter(([k]) => (c.evidence?.[k] || "").trim());
  return { total, coverage: Math.round(weight), evidence: Math.round((evidenced.length / CRITERIA.length) * 100), missing, unknown: CRITERIA.filter(([k]) => !isSet(r[k])).map((x) => x[1]) };
}
export const band = (s) => (s === null ? ["No score: required dimensions missing", "warn"] : s >= 75 ? ["Pass candidate", "good"] : s >= 60 ? ["Hold or pivot candidate", "warn"] : ["Stop candidate", "bad"]);

export const CLASSES = [["verified", "Verified"], ["corroborated", "Corroborated"], ["estimated", "Estimated"], ["hypothesis", "Hypothesis"], ["unknown", "Unknown"]];
export const SEVERITIES = ["Critical", "High", "Medium", "Low"];

export const OUTCOMES = [["venture", "New venture"], ["sme", "Existing SME expansion"], ["licence", "Licensing partnership"], ["supplier", "Supplier match"], ["closed", "Closed"]];
export const outcomeLabel = (k) => (OUTCOMES.find((o) => o[0] === k) || ["", "Not decided"])[1];

// Equity: proposal only (ceiling and stages to be tested, then reviewed by counsel).
export const EQUITY_STAGES = [["Handover", 5], ["Day 90", 2], ["Month 6", 2], ["Month 12", 1]];

// ---------- Sample cases ----------
const d = (n) => { const x = new Date("2026-12-12"); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const internal = { kind: "internal", who: "BIG internal budget", status: "Approved budget", invoiced: 0, collected: 0 };
const legacyLog = (gates, note) => gates.map((g) => ({ date: "Before 12 Dec 2026", gate: g, decision: "Legacy: unverified", by: "Migration", reason: note }));
// The five ventures BIG packaged before the studio existed. Their earlier gate records are marked legacy and unverified:
// approvals are never invented during migration.
const LEGACY = [
  { id: "OPP-0001", title: "BIG Mobility", venture: "mobility", sector: "Transport and logistics", gate: 7, state: "RECRUITING", summary: "Ride service with women drivers, verified passenger profiles and journey assistance; delivery as a second opportunity. Fourways and Dainfern.", gatesDone: [1, 2, 3, 4, 5, 6], note: "Package V9 (concept, plan, operating model, competitor analysis, scenarios, pitch, developer brief, front-end simulation). Live transport for unaccompanied children needs a separate readiness review." },
  { id: "OPP-0002", title: "StrandIQ", venture: "strandiq", sector: "Consumer and beauty", gate: 7, state: "RECRUITING", summary: "Hair and grooming intelligence for Black women and men: adaptive advice, product commerce and professional services.", gatesDone: [1, 2, 3, 4, 5, 6], note: "Package with founder invitation, concept, business plan, historical feasibility, pitch and MVP." },
  { id: "OPP-0003", title: "CrownMirror", venture: "crownmirror", sector: "Consumer and beauty", gate: 6, state: "AWAITING_DECISION", summary: "AI styling and commerce for the hair industry: virtual hairstyle, colour and wig discovery with retail, influencer boutiques and services.", gatesDone: [1, 2, 3, 4, 5], note: "Its own stage-gate document records a conditional approval for a demonstration MVP only. Real photo transformation is a separate proof needing consent, provider evaluation and product-fidelity tests.", conditional: { scope: "Demonstration MVP only", conditions: "Customer and merchant interviews, supplier quotes, a real AI benchmark, and privacy and security reviews", owner: "Venture owner", due: d(60), expires: d(90) } },
  { id: "OPP-0004", title: "Fitness Buddy", venture: "fitnessbuddy", sector: "Health and fitness", gate: 7, state: "RECRUITING", released: true, summary: "Matching adults with exercise partners at two staffed gyms around Fourways and Dainfern, with women-only circles and public meeting points.", gatesDone: [1, 2, 3, 4, 5], note: "Package with listing, concept and feasibility, plan, model, pitch, developer brief and MVP. Demand is unverified." },
  { id: "OPP-0005", title: "Interior Decor", venture: "interiordecor", sector: "Home and retail", gate: 7, state: "RECRUITING", released: true, summary: "One-room makeovers for Johannesburg households within an all-in budget, combining licensed collections with local products.", gatesDone: [1, 2, 3, 4, 5], note: "Package with listing, concept and feasibility, plan, model, pitch, developer brief and MVP. Demand is unverified." },
].map((x) => ({
  ...x, source: "network", contributor: "BIG founder", status: "active", outcome: "venture", legacy: true, revision: 1, ratings: {}, evidence: {},
  owner: GATES[x.gate].owner, nextTest: x.gate === 7 ? "Panel review of scored applications" : "Re-run the release checks before publishing", due: d(x.gate === 7 ? 60 : 21),
  maxSpend: 15000, spent: 0, budget: { authorised: 60000, reserved: 0, spent: 0 }, funding: internal,
  log: legacyLog(x.gatesDone, x.note).concat(x.released ? [{ date: "2026-12-12", gate: 6, decision: "Pass: release approved for founder applications", by: "BIG Opportunities lead", reason: "Listing-level summary published; earlier gates remain legacy and unverified" }] : []).concat(x.conditional ? [{ date: "Before 12 Dec 2026", gate: 5, decision: "Conditional pass (from its own document, unverified)", by: "Migration", reason: `${x.conditional.scope}. Conditions: ${x.conditional.conditions}` }] : []),
  blockers: x.id === "OPP-0001" ? [{ id: "BLK-1", text: "Transport for unaccompanied children: licensing, insurance and safeguarding", severity: "Critical", owner: "Venture owner", mitigation: "Adult riders only until a separate readiness review passes", status: "Open" }] : [],
  claims: [], assumptions: [], links: [], conflicts: [],
}));

export const SAMPLE_CASES = [
  ...LEGACY,
  {
    id: "OPP-0007", title: "Locally made chute liners for crushing plants", source: "prism", contributor: "Buyer contact (sample mine)", gate: 3, state: "ASSESSING", status: "active", outcome: "venture", revision: 1,
    summary: "Three sample buyers import the same wear-resistant chute liner grade; lead times run 10 to 14 weeks.",
    ratings: { demand: 8, technical: 5, opsreg: 5, difference: 5, market: 5, economics: 2 }, evidence: { demand: "Buyer trial brief and acceptance criteria", technical: "Fabricator quote for one sample set" },
    owner: "Commercial lead", nextTest: "Cost one sample set and the buyer's acceptance test", due: d(9), maxSpend: 18000, spent: 11500, budget: { authorised: 30000, reserved: 6000, spent: 11500 },
    funding: { kind: "sponsor", who: "Sample mining sponsor", status: "Signed scope", invoiced: 30000, collected: 30000 },
    claims: [
      { id: "CL-1", text: "Three buyers import the same liner grade", cls: "verified", source: "Authorised spend extract from BIG Prism", publisher: "Sample buyers", date: d(-40), independent: true },
      { id: "CL-2", text: "A local fabricator can make the grade at a lower landed cost", cls: "estimated", source: "Fabricator quote", publisher: "Sample fabricator", date: d(-20), independent: false },
      { id: "CL-3", text: "Buyers will pay a 5% premium for a 4-week lead time", cls: "hypothesis", source: "", publisher: "", date: "", independent: false },
    ],
    assumptions: [{ key: "Sample set cost", unit: "R", base: 42000, down: 52000, up: 38000, source: "Fabricator quote", owner: "Commercial lead", status: "Draft" }, { key: "Liner sets a year per buyer", unit: "sets", base: 6, down: 4, up: 8, source: "Spend extract", owner: "Analyst", status: "Approved" }],
    blockers: [], log: [
      { date: d(-40), gate: 0, decision: "Pass", by: "Venture owner", reason: "Authorised spend extract; consent on file" },
      { date: d(-25), gate: 1, decision: "Pass", by: "Research lead", reason: "Buyer wrote a trial brief; second buyer confirmed the grade. Route: new venture (no local SME has the capacity)" },
      { date: d(-12), gate: 2, decision: "Pass", by: "Analyst", reason: "No local maker of this grade; two importers" },
    ],
    jobs: [{ id: "J-31", task: "Market sizing: liner demand at 12 mines", gate: 3, status: "RUNNING", cost: 180, cap: 600, retries: 0 }, { id: "J-30", task: "Competitor matrix", gate: 2, status: "SUCCEEDED", cost: 240, cap: 400, retries: 1 }],
    links: ["OPP-0011"], conflicts: [],
  },
  {
    id: "OPP-0009", title: "After-school ride sharing for working parents", source: "idea", contributor: "Registered innovator (sample)", gate: 1, state: "HELD", status: "hold", outcome: "", revision: 1,
    summary: "Parents in one suburb share school runs informally on messaging groups.",
    ratings: { demand: 2, technical: 8, opsreg: 2 }, evidence: { demand: "Six parent interviews, all from the contributor's network" },
    owner: "Research lead", nextTest: "Ten interviews with parents unrelated to the contributor", due: d(14), maxSpend: 6000, spent: 2400, budget: { authorised: 8000, reserved: 0, spent: 2400 },
    hold: { fact: "Will parents pay a monthly fee rather than per ride?", who: "Research lead", review: d(14) }, funding: internal,
    claims: [{ id: "CL-4", text: "Parents would pay a monthly fee", cls: "hypothesis", source: "", publisher: "", date: "", independent: false }],
    assumptions: [], blockers: [{ id: "BLK-2", text: "Child transport safeguarding", severity: "Critical", owner: "Research lead", mitigation: "Overlaps BIG Mobility; decide whether to link the cases", status: "Open" }],
    log: [{ date: d(-30), gate: 0, decision: "Pass", by: "Venture owner", reason: "Submitted through BIG Ideas; contributor wants credit and an operating role" }, { date: d(-4), gate: 1, decision: "Hold", by: "Research lead", reason: "All interviews so far came from the contributor's own network" }],
    jobs: [{ id: "J-28", task: "Desk research: school transport rules", gate: 1, status: "WAITING_INPUT", cost: 90, cap: 300, retries: 0 }],
    links: ["OPP-0001"], conflicts: [], contributorPrefs: { credit: true, reward: true, role: true },
  },
  {
    id: "OPP-0011", title: "Imported conveyor belt splicing kits", source: "trade", contributor: "BIG analyst", gate: 1, state: "ASSESSING", status: "active", outcome: "", revision: 1,
    summary: "High import value for one kit grade; local capacity unclear.", ratings: {}, evidence: {},
    owner: "Research lead", nextTest: "Check whether a local SME already makes this grade", due: d(5), maxSpend: 3000, spent: 600, budget: { authorised: 3000, reserved: 0, spent: 600 }, funding: internal,
    claims: [], assumptions: [], blockers: [], log: [{ date: d(-8), gate: 0, decision: "Pass", by: "Venture owner", reason: "From the localisation matrix; linked to OPP-0007 (same buyers)" }],
    jobs: [{ id: "J-29", task: "Desk research: local splicing kit makers", gate: 1, status: "FAILED", cost: 40, cap: 300, retries: 2, error: "Source site refused access" }],
    links: ["OPP-0007"], conflicts: [],
  },
  {
    id: "OPP-0006", title: "Second-hand school uniform exchange", source: "idea", contributor: "Anonymous", gate: 1, state: "STOPPED", status: "declined", outcome: "closed", revision: 1,
    summary: "Swap and resale of uniforms between parents.", ratings: { demand: 2, technical: 8, opsreg: 8, difference: 2, market: 2, economics: 0 }, evidence: {},
    owner: "Research lead", nextTest: "", due: "", maxSpend: 0, spent: 900, budget: { authorised: 1000, reserved: 0, spent: 900 }, funding: internal,
    decline: { reason: "Payer unclear and contribution negative after collection costs", resubmit: "Resubmit with a school or retailer willing to pay for the service" },
    claims: [], assumptions: [], blockers: [], jobs: [],
    log: [{ date: d(-25), gate: 0, decision: "Pass", by: "Venture owner", reason: "Anonymous submission" }, { date: d(-15), gate: 1, decision: "Stop", by: "Research lead", reason: "Payer unclear; contribution negative" }],
    links: [], conflicts: [],
  },
  ...[["OPP-0015", "Uptime as a service for SME contractors", "Sensors and AI that warn SME contractors before a machine fails."], ["OPP-0016", "Plant share", "A rental marketplace for idle yellow plant, with telematics."], ["OPP-0017", "Artisan earn-while-you-learn", "Apprentices placed with SME employers, funded through SETA learnerships."]].map(([id, title, summary]) => ({
    id, title, summary, source: "network", contributor: "BIG team", gate: 0, state: "DRAFT", status: "active", outcome: "", revision: 1, ratings: {}, evidence: {}, owner: "Venture owner", nextTest: "Confirm the concept and the scope", due: d(30), maxSpend: 2000, spent: 0, budget: { authorised: 2000, reserved: 0, spent: 0 }, funding: internal, claims: [], assumptions: [], blockers: [], jobs: [], log: [], links: [], conflicts: [],
  })),
];
SAMPLE_CASES.push(
  {
    id: "OPP-0013", title: "Surplus tomato processing for small farmers", source: "idea", route: "search", ideaRef: "BI-K7Q2MX", contributor: "Thandi M. (registered)", gate: 1, state: "ASSESSING", status: "active", outcome: "", revision: 1,
    summary: "Shared drying and sauce kitchen for small farmers' summer surplus.",
    ratings: { demand: 5, technical: 8, opsreg: 5 }, evidence: { demand: "Count from eight farmers" }, claims: [], assumptions: [], blockers: [], jobs: [], budget: { authorised: 6000, reserved: 0, spent: 1800 },
    owner: "Research lead", nextTest: "Interview ten farmers outside the contributor's network", due: d(10), maxSpend: 6000, spent: 1800,
    funding: { kind: "internal", who: "BIG internal budget", status: "Approved budget", invoiced: 0, collected: 0 },
    log: [{ date: d(-18), gate: 0, decision: "Pass", by: "Venture owner", reason: "From BI-K7Q2MX; consent and authority recorded; match mandate given" }, { date: d(-6), gate: 1, decision: "Pass", by: "Venture owner", reason: "Concept confirmed; clear user and payer" }],
    links: [], conflicts: [], contributorPrefs: { reward: true }, terms: { documented: false, comp: "involved", status: "Requested" }, contributions: [{ who: "Thandi M.", share: "Sole originator (stake and adviser role)", date: d(-20) }],
  },
  {
    id: "OPP-0014", title: "Mobile hose repair for small mines", source: "idea", route: "run", ideaRef: "BI-R4T9PA", contributor: "Registered founder (BI-R4T9PA)", gate: 1, state: "AWAITING_DECISION", status: "active", outcome: "", revision: 1,
    summary: "Van-based hose crimping and testing; the contributor will run it.",
    ratings: { demand: 5, technical: 8 }, evidence: { demand: "Two planners' current prices" }, claims: [], assumptions: [], blockers: [], jobs: [], budget: { authorised: 3000, reserved: 0, spent: 900 },
    owner: "Screening analyst", nextTest: "Contributor to accept or decline the feasibility quote", due: d(5), maxSpend: 3000, spent: 900,
    funding: { kind: "internal", who: "BIG internal budget", status: "Approved budget", invoiced: 0, collected: 0 },
    log: [{ date: d(-7), gate: 0, decision: "Pass", by: "Venture owner", reason: "Founder-led: role reserved for the contributor" }],
    links: [], conflicts: [], proposal: { deliverables: "Feasibility study and funding readiness pack", price: 18000, sponsor: 6000, status: "quoted" },
  },
);
export const useCases = () => useStored(() => "bigOpps:cases:v2", SAMPLE_CASES);

// ---------- Localisation matrix (sample figures) ----------
// Rand millions, five-year averages. Attractiveness and ease 0 to 10. Funding: alignment with a known funding programme.
export const PRODUCTS = [
  { id: "p1", name: "Chute and hopper liners (wear-resistant)", code: "Sample 7308", imports: 410, exports: 60, attract: 8, ease: 7, funding: "strong", age: "Q3 2026", smeCapacity: false, buyerTrial: true, costGap: false, source: "prism", why: "Long lead times; three buyers use one grade" },
  { id: "p2", name: "Conveyor belt splicing kits", code: "Sample 4010", imports: 290, exports: 40, attract: 6, ease: 6, funding: "some", age: "Q2 2026", smeCapacity: false, buyerTrial: false, costGap: false, source: "trade", why: "One grade imported; local capacity unclear" },
  { id: "p3", name: "Hydraulic hose assemblies (large bore)", code: "Sample 4009", imports: 520, exports: 120, attract: 7, ease: 8, funding: "strong", age: "Q3 2026", smeCapacity: true, buyerTrial: true, costGap: false, source: "trade", why: "Two local SMEs could add this line" },
  { id: "p4", name: "Mine-grade LED lighting units", code: "Sample 9405", imports: 640, exports: 90, attract: 8, ease: 3, funding: "some", age: "Q1 2026", smeCapacity: false, buyerTrial: false, costGap: false, source: "global", why: "Certification and electronics supply are the barriers" },
  { id: "p5", name: "Grinding media (forged balls)", code: "Sample 7326", imports: 220, exports: 210, attract: 3, ease: 4, funding: "none", age: "Q4 2025", smeCapacity: true, buyerTrial: false, costGap: true, source: "trade", why: "Near trade balance; imported price below local cost" },
  { id: "p6", name: "Pump impellers (high-chrome)", code: "Sample 8413", imports: 180, exports: 30, attract: 4, ease: 7, funding: "some", age: "Q2 2026", smeCapacity: true, buyerTrial: false, costGap: false, source: "prism", why: "Existing foundries could take a service contract" },
];
export const quadrant = (p) => (p.attract >= 5 ? (p.ease >= 5 ? ["Prioritise a costed sample and a buyer trial. Check existing SME capacity first.", "now"] : ["Test licensing, assembly or a joint venture. Identify technical and capital partners.", "partner"]) : p.ease >= 5 ? ["Explore an existing SME product line or service contract before creating a company.", "sme"] : ["Park. Record what change in price, scale or technology would reopen it.", "park"]);
export const gateAdvice = (p) => (p.costGap ? ["Stop: the cost gap cannot be closed on current evidence.", "closed"] : p.smeCapacity ? ["Refer to supplier matching: a qualified local SME has spare capacity.", "supplier"] : p.buyerTrial ? ["Investigate a new venture: capacity is missing and a buyer will evaluate a sample.", "venture"] : ["Find a buyer who will define a sample test before going further.", ""]);

/**
 * BIG Opportunities case register: from an idea or a demand signal to a released venture package.
 *
 * Agreed 12 Dec 2026 (playbook v2.0): run cases through named gates before commissioning a bigger platform.
 * - One record per opportunity; the original source stays attached even when submissions are merged.
 * - Each gate releases a defined amount of work. A decision records evidence, reason, owner, next test, deadline
 *   and maximum spend. A hold needs a missing fact, a person and a review date. A decline gives a reason and a way
 *   to resubmit. AI may organise and flag similarities; named reviewers decide.
 * - The opportunity score ranks cases for research time; evidence coverage is reported beside it.
 * - Commercial terms, equity stages and contributor rewards are proposals for testing, subject to legal review.
 *
 * Sample data only: every case, product and figure below is made up.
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
  { n: 0, short: "Intake", owner: "Intake coordinator", need: ["Minimum brief complete", "Consent recorded", "Source recorded", "Duplicate search done", "First rights check"], out: "Register, link related ideas, ask for missing details or reject misuse" },
  { n: 1, short: "Screening", owner: "Screening analyst", need: ["User named", "Payer named", "Current alternative described", "Reason to change", "Preliminary score"], out: "Shortlist, return for refinement or archive with reasons" },
  { n: 2, short: "Demand test", owner: "Research lead", need: ["Interviews with unrelated prospects", "Spend records, a priced response or a buyer trial brief", "Competitors checked"], out: "Approve a bounded feasibility study or pause for a named demand test" },
  { n: 3, short: "Feasibility", owner: "Commercial and technical leads", need: ["Smallest test costed", "Margin and cash needs estimated", "Execution risks named", "Route to market confirmed"], out: "Recommend a venture, an existing SME, a partner route or closure" },
  { n: 4, short: "Packaging approval", owner: "BIG committee", need: ["Independent demand evidence", "Costed test", "Credible operator profile", "Permission to develop the assets", "Funded work plan (signed sponsor scope or internal budget)", "No blocking rights, safety or regulatory issue", "Reviewers with a financial interest stepped aside"], out: "Approve a funded brief with scope, owner and due date; otherwise defer or decline" },
  { n: 5, short: "Release review", owner: "Independent reviewer", need: ["Figures reconciled across plan, deck and model", "Prototype tested", "Asset rights inspected", "An unfamiliar operator ran the first task"], out: "Release a versioned package or return a defect list" },
  { n: 6, short: "Founder award", owner: "Selection panel", need: ["Scored applications", "Practical task", "References", "Conflicts recorded", "Terms negotiated"], out: "Select, reopen or withdraw; release agreed assets after signatures" },
  { n: 7, short: "Activation", owner: "Founder and adviser", need: ["Receipt confirmed", "First customer test", "Cash plan", "Delivery milestones", "Outstanding approvals"], out: "At 30, 60 and 90 days: continue, change course or stop" },
];

// Opportunity score: rate 0 to 5, multiply by the weight, divide by five; sums to 100.
export const CRITERIA = [
  ["severity", "Problem severity", 15, "How often does the problem occur and what does it cost?"],
  ["demand", "Demand", 15, "Which customers have confirmed a requirement at a plausible price?"],
  ["revenue", "Revenue potential", 15, "Who pays, how often, and what margin remains after delivery?"],
  ["difference", "Differentiation", 10, "Why would a buyer switch from what they use now?"],
  ["technical", "Technical feasibility", 10, "Can the core promise be shown with accessible technology?"],
  ["operations", "Operations", 10, "Who can deliver, keep quality and recover from failures?"],
  ["capital", "Capital access", 10, "Can the pilot and working capital be financed on credible terms?"],
  ["scale", "Scalability", 10, "What can be repeated without costs growing faster than revenue?"],
  ["impact", "Impact", 5, "Which local jobs, savings or other benefits can be measured?"],
];
export function scoreCase(c) {
  const r = c.ratings || {};
  const rated = CRITERIA.filter(([k]) => r[k] !== undefined && r[k] !== null && r[k] !== "");
  const total = Math.round(CRITERIA.reduce((a, [k, , w]) => a + (Number(r[k] || 0) * w) / 5, 0));
  const evidenced = CRITERIA.filter(([k]) => (c.evidence?.[k] || "").trim());
  return { total, rated: rated.length, coverage: Math.round((evidenced.length / CRITERIA.length) * 100), unknown: CRITERIA.filter(([k]) => !rated.find((x) => x[0] === k)).map((x) => x[1]) };
}
export const band = (s) => (s >= 85 ? ["Prioritise review", "good"] : s >= 70 ? ["Feasibility queue", "good"] : s >= 55 ? ["Ask for a targeted revision", "warn"] : s >= 40 ? ["Park for fresh evidence", "warn"] : ["Archive with a reason", "bad"]);

export const OUTCOMES = [["venture", "New venture"], ["sme", "Existing SME expansion"], ["licence", "Licensing partnership"], ["supplier", "Supplier match"], ["closed", "Closed"]];
export const outcomeLabel = (k) => (OUTCOMES.find((o) => o[0] === k) || ["", "Not decided"])[1];

// Equity: proposal only (ceiling and stages to be tested, then reviewed by counsel).
export const EQUITY_STAGES = [["Handover", 5], ["Day 90", 2], ["Month 6", 2], ["Month 12", 1]];

// ---------- Sample cases (made up) ----------
const d = (n) => { const x = new Date("2026-12-12"); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
export const SAMPLE_CASES = [
  {
    id: "OPP-0007", title: "Locally made chute liners for crushing plants", source: "prism", contributor: "Buyer contact (sample mine)", gate: 3, status: "active", outcome: "",
    summary: "Three sample buyers import the same wear-resistant chute liner grade; lead times run 10 to 14 weeks.",
    ratings: { severity: 4, demand: 4, revenue: 3, difference: 3, technical: 3, operations: 3, capital: 2, scale: 3, impact: 4 }, evidence: { severity: "Downtime log extracts from two buyers", demand: "Buyer defined a sample test and acceptance criteria", technical: "Fabricator quote for one sample set" },
    owner: "Commercial lead", nextTest: "Cost one sample set and the buyer's acceptance test", due: d(9), maxSpend: 18000, spent: 11500,
    funding: { kind: "sponsor", who: "Sample mining sponsor", status: "Signed scope", invoiced: 30000, collected: 30000 },
    log: [
      { date: d(-40), gate: 0, decision: "Registered", by: "Intake coordinator", reason: "Authorised spend extract from a sample buyer; consent on file" },
      { date: d(-31), gate: 1, decision: "Shortlisted", by: "Screening analyst", reason: "User, payer and workaround (import with long lead time) clear" },
      { date: d(-12), gate: 2, decision: "Feasibility approved", by: "Research lead", reason: "Buyer wrote a trial brief; second buyer confirmed the grade" },
    ],
    links: ["OPP-0011"], conflicts: [],
  },
  {
    id: "OPP-0009", title: "After-school ride sharing for working parents", source: "idea", contributor: "Registered innovator (sample)", gate: 2, status: "hold", outcome: "",
    summary: "Parents in one suburb share school runs informally on messaging groups.",
    ratings: { severity: 4, demand: 2, revenue: 3, difference: 3, technical: 4, operations: 2, capital: 3, scale: 3, impact: 3 }, evidence: { severity: "Six parent interviews" },
    owner: "Research lead", nextTest: "Ten interviews with parents unrelated to the contributor", due: d(14), maxSpend: 6000, spent: 2400,
    hold: { fact: "Will parents pay a monthly fee rather than per ride?", who: "Research lead", review: d(14) },
    funding: { kind: "internal", who: "BIG internal budget", status: "Approved budget", invoiced: 0, collected: 0 },
    log: [
      { date: d(-30), gate: 0, decision: "Registered", by: "Intake coordinator", reason: "Submitted through BIG Ideas; contributor wants credit and an operating role" },
      { date: d(-20), gate: 1, decision: "Shortlisted", by: "Screening analyst", reason: "Clear user and payer" },
      { date: d(-4), gate: 2, decision: "Hold", by: "Research lead", reason: "All interviews so far came from the contributor's own network" },
    ],
    links: [], conflicts: [], contributorPrefs: { credit: true, reward: true, role: true },
  },
  {
    id: "OPP-0011", title: "Imported conveyor belt splicing kits", source: "trade", contributor: "BIG analyst", gate: 1, status: "active", outcome: "",
    summary: "High import value for one kit grade; local capacity unclear.",
    ratings: { severity: 3, demand: 2, revenue: 3, difference: 2, technical: 3, operations: 3, capital: 3, scale: 3, impact: 3 }, evidence: {},
    owner: "Screening analyst", nextTest: "Check whether a local SME already makes this grade", due: d(5), maxSpend: 3000, spent: 600,
    funding: { kind: "internal", who: "BIG internal budget", status: "Approved budget", invoiced: 0, collected: 0 },
    log: [{ date: d(-8), gate: 0, decision: "Registered", by: "Intake coordinator", reason: "From the localisation matrix; linked to OPP-0007 (same buyers)" }],
    links: ["OPP-0007"], conflicts: [],
  },
  {
    id: "OPP-0004", title: "Hair-care guidance for textured hair", source: "network", contributor: "BIG founder", gate: 6, status: "active", outcome: "venture", venture: "strandiq",
    summary: "Listed as StrandIQ. Founder applications open.",
    ratings: { severity: 4, demand: 3, revenue: 4, difference: 4, technical: 4, operations: 3, capital: 3, scale: 4, impact: 3 }, evidence: { severity: "Consumer interviews", demand: "Survey with price question", revenue: "Model with retailer commission", technical: "Interactive concept" },
    owner: "Selection panel", nextTest: "Panel review of scored applications", due: d(110), maxSpend: 15000, spent: 41000,
    funding: { kind: "internal", who: "BIG internal budget", status: "Approved budget", invoiced: 0, collected: 0 },
    log: [{ date: d(-120), gate: 4, decision: "Package approved", by: "BIG committee", reason: "Scientific validation listed as the first test" }, { date: d(-30), gate: 5, decision: "Released V0.4", by: "Independent reviewer", reason: "Two defects fixed; outsider walkthrough recorded" }],
    links: [], conflicts: [],
  },
  {
    id: "OPP-0003", title: "Women-led ride service with verified passengers", source: "network", contributor: "BIG founder", gate: 6, status: "active", outcome: "venture", venture: "mobility",
    summary: "Listed as BIG Mobility. Founder applications open.",
    ratings: { severity: 5, demand: 3, revenue: 3, difference: 4, technical: 4, operations: 2, capital: 2, scale: 3, impact: 4 }, evidence: { severity: "Parent interviews", technical: "Front-end simulation" },
    owner: "Selection panel", nextTest: "Practical task for shortlisted founders", due: d(78), maxSpend: 15000, spent: 52000,
    funding: { kind: "internal", who: "BIG internal budget", status: "Approved budget", invoiced: 0, collected: 0 },
    log: [{ date: d(-90), gate: 4, decision: "Package approved", by: "BIG committee", reason: "Live trips excluded until licensing, insurance and safeguarding are cleared" }, { date: d(-20), gate: 5, decision: "Released V5", by: "Independent reviewer", reason: "Plan, deck and model reconciled" }],
    links: [], conflicts: [],
  },
  {
    id: "OPP-0005", title: "Second-hand school uniform exchange", source: "idea", contributor: "Anonymous (IDEA-2026-0012)", gate: 1, status: "declined", outcome: "closed",
    summary: "Swap and resale of uniforms between parents.",
    ratings: { severity: 2, demand: 2, revenue: 1, difference: 1, technical: 4, operations: 2, capital: 3, scale: 2, impact: 3 }, evidence: {},
    owner: "Screening analyst", nextTest: "", due: "", maxSpend: 0, spent: 900,
    decline: { reason: "Payer unclear and margin too thin after collection costs", resubmit: "Resubmit with a school or retailer willing to pay for the service" },
    funding: { kind: "internal", who: "BIG internal budget", status: "Approved budget", invoiced: 0, collected: 0 },
    log: [{ date: d(-25), gate: 0, decision: "Registered", by: "Intake coordinator", reason: "Anonymous submission" }, { date: d(-15), gate: 1, decision: "Archived", by: "Screening analyst", reason: "Score 41: payer unclear" }],
    links: [], conflicts: [],
  },
];
SAMPLE_CASES.push(
  {
    id: "OPP-0013", title: "Surplus tomato processing for small farmers", source: "idea", route: "search", ideaRef: "BI-K7Q2MX", contributor: "Thandi M. (registered)", gate: 2, status: "active", outcome: "",
    summary: "Shared drying and sauce kitchen for small farmers' summer surplus.",
    ratings: { severity: 4, demand: 3, revenue: 3, difference: 3, technical: 4, operations: 3, capital: 3, scale: 3, impact: 4 }, evidence: { severity: "Count from eight farmers" },
    owner: "Research lead", nextTest: "Interview ten farmers outside the contributor's network", due: d(10), maxSpend: 6000, spent: 1800,
    funding: { kind: "internal", who: "BIG internal budget", status: "Approved budget", invoiced: 0, collected: 0 },
    log: [{ date: d(-18), gate: 0, decision: "Registered", by: "Intake coordinator", reason: "From BI-K7Q2MX; consent and authority recorded; match mandate given" }, { date: d(-6), gate: 1, decision: "Advanced to gate 2", by: "Screening analyst", reason: "Clear user and payer" }],
    links: [], conflicts: [], contributorPrefs: { reward: true }, terms: { documented: false, comp: "involved", status: "Requested" }, contributions: [{ who: "Thandi M.", share: "Sole originator (stake and adviser role)", date: d(-20) }],
  },
  {
    id: "OPP-0014", title: "Mobile hose repair for small mines", source: "idea", route: "run", ideaRef: "BI-R4T9PA", contributor: "Registered founder (BI-R4T9PA)", gate: 1, status: "active", outcome: "",
    summary: "Van-based hose crimping and testing; the contributor will run it.",
    ratings: { severity: 4, demand: 3, revenue: 3, difference: 3, technical: 4, operations: 3, capital: 3, scale: 2, impact: 3 }, evidence: { demand: "Two planners' current prices" },
    owner: "Screening analyst", nextTest: "Contributor to accept or decline the feasibility quote", due: d(5), maxSpend: 3000, spent: 900,
    funding: { kind: "internal", who: "BIG internal budget", status: "Approved budget", invoiced: 0, collected: 0 },
    log: [{ date: d(-7), gate: 0, decision: "Registered", by: "Intake coordinator", reason: "Founder-led: role reserved for the contributor" }],
    links: [], conflicts: [], proposal: { deliverables: "Feasibility study and funding readiness pack", price: 18000, sponsor: 6000, status: "quoted" },
  },
);
export const useCases = () => useStored(() => "bigOpps:cases", SAMPLE_CASES);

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

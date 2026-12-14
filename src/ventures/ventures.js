/**
 * BIG Ventures: packaged ventures and other venture routes, a founder BIG Score, applications and a portfolio.
 *
 * Agreed 12 Dec 2026 (aligned with the BIG Opportunities playbook v2.0):
 * - Everyone sees approved summaries. A paid BIG membership (any paid SME plan) opens the invitation, deck, model
 *   summary and scoring criteria, a guided demo and feedback. No separate pass and no application fee.
 * - Someone who cancels their membership can still finish an open application; earned operating rights never depend
 *   on a subscription.
 * - The automated founder BIG Score is a pre-vetting layer only. Selection is by two independent reviewers on a
 *   published rubric, then a panel; conflicts are recorded. No payment buys selection.
 * - Shortlisted founders sign confidentiality terms for time-limited access; the selected founder gets the agreed
 *   assets after signatures.
 *
 * IP rule: the real venture files (plans, models, decks, MVP code) are never in this repository. The front end
 * carries public-level summaries only; admins upload the files to secure storage in the backend round.
 */
import { useEffect, useState } from "react";
import { auth } from "../firebaseConfig";

export const VENTURE_TYPES = {
  packaged: { label: "Packaged venture", live: true, blurb: "A venture BIG has designed and built to MVP, looking for a founder to run it." },
  cofounder: { label: "Co-founder wanted", live: false, blurb: "A founder looking for a co-founder with complementary skills." },
  stake: { label: "Equity stake", live: false, blurb: "Buy into an existing company, including B-BBEE transactions. Needs legal review before launch." },
  acquisition: { label: "Acquisition", live: false, blurb: "Buy a business outright or take control. Needs legal review before launch." },
  coinvest: { label: "Co-investment", live: false, blurb: "Invest alongside others in an opportunity. Needs legal review before launch." },
};

// How much each SME plan sees, lowest first. Stored plan values; shown with planLabel.
export const LEVELS = [
  ["Free", "Summary: problem, location, founder role, stage, proposed equity range and application dates"],
  ["member", "Any paid BIG plan: also the invitation, pitch deck, model summary, evidence gaps and scoring criteria, a guided demo and feedback on your application"],
];
export const isMember = (plan) => planRank(plan) >= 1;
const RANK = { Free: 0, Verified: 1, Standard: 2, Premium: 3 };
export const planRank = (plan) => RANK[plan] ?? 0;

// Public-level summaries only. Anything deeper comes from the files BIG uploads.
export const VENTURES = [
  {
    id: "mobility", name: "BIG Mobility", card: "Trusted rides centred on women drivers; Johannesburg pilot.", founderType: "Operator", capital: "Seed round before any live trial", needs: ["Operations", "Safety and compliance", "Community and people"], readiness: { feasibility: "done", competitors: "done", economics: "done", plan: "done", mvp: "partial", validation: "not", launch: "not" }, mark: "mobility", accent: "petrol", type: "packaged", status: "open", sector: "Transport", province: "Gauteng", place: "Fourways and Dainfern, Johannesburg",
    oneLiner: "A ride service with women drivers, verified passenger profiles and assistance tailored to each journey; BIG Delivery is a second opportunity.",
    problem: "Parents can follow a ride on a map but cannot see who is collecting their child, the condition of the car, or get help without confronting the driver.",
    role: "Founding operator: build a reliable roster of women drivers and test whether families will pay, and whether drivers can earn enough to stay.",
    stage: "Concept, business plan, financial model and a front-end simulation (no live trips)",
    commitment: "Full time", funding: "Raise seed funding before any live transport trial",
    evidenceGaps: ["Demand and fares in Fourways and Dainfern not yet tested", "Driver earnings after empty travel and vehicle costs not yet proven", "Licensing, insurance and safeguarding reviews still to do"],
    criteria: ["Operations", "Safety and ethics", "Local access", "Financial judgement", "Commitment", "Learning"],
    equity: "Example: up to 10% for BIG, earned in stages over the first 12 months. Final terms are agreed at the terms stage.",
    timeline: "Applications open; decision within 10 working days of closing", closes: "2027-02-28", owner: "BIG Opportunities lead", version: "V9",
    files: [["Operator invitation", "member"], ["Founder pitch deck", "member"], ["MVP walkthrough (guided demo)", "member"], ["Model summary", "member"], ["Scoring rubric", "member"], ["Concept and business plan (redacted)", "shortlist"], ["Detailed assumptions and technical review", "shortlist"], ["MVP source code and developer brief", "selected"]],
  },
  {
    id: "strandiq", name: "StrandIQ", card: "Personalised hair intelligence, commerce and professional services.", founderType: "Founder and CEO", capital: "Seed round for validation and a first market", needs: ["Product and technology", "Sales and customers", "Retail and suppliers"], readiness: { feasibility: "done", competitors: "not", economics: "done", plan: "done", mvp: "partial", validation: "not", launch: "not" }, mark: "strandiq", accent: "violet", type: "packaged", status: "open", sector: "Consumer and beauty", province: "Gauteng", place: "South Africa first, then five more African markets",
    oneLiner: "Hair and grooming intelligence for Black women and men: adaptive advice, product commerce and professional services in one living profile.",
    problem: "People with textured hair spend on products that do not suit them, with little independent guidance.",
    role: "Founder and CEO: validate the science rules with specialists, sign retail and brand partners, and grow paying users.",
    stage: "Interactive concept with consumer, specialist, retailer, brand and founder views (synthetic data)",
    commitment: "Full time", funding: "Seed funding for scientific validation and a first market",
    evidenceGaps: ["Scientific rules not yet validated by specialists", "Retail agreements not secured", "Product availability by market not verified"],
    criteria: ["Product and consumer insight", "Commercial partnerships", "Financial judgement", "Commitment", "Learning"],
    equity: "Example: up to 10% for BIG, earned in stages. Final terms are agreed at the terms stage.",
    timeline: "Applications open; decision within 10 working days of closing", closes: "2027-03-31", owner: "BIG Opportunities lead", version: "V0.4",
    files: [["Operator invitation", "member"], ["Founder pitch deck", "member"], ["Interactive concept walkthrough (guided demo)", "member"], ["Financial model summary", "member"], ["Scoring rubric", "member"], ["Business plan (redacted)", "shortlist"], ["Concept source and catalogue", "selected"]],
  },
  { id: "crownmirror", name: "CrownMirror", card: "AI hairstyle, colour and wig discovery.", founderType: "Founder", needs: ["Product and technology", "Retail and suppliers", "Sales and customers"], readiness: { feasibility: "done", competitors: "done", economics: "done", plan: "done", mvp: "partial", validation: "not", launch: "not" }, mark: "crownmirror", accent: "plum", commitment: "Full time", type: "packaged", status: "soon", sector: "Consumer and beauty", province: "Gauteng", place: "South Africa first", oneLiner: "AI styling and commerce for the hair industry: virtual hairstyle, colour and wig discovery, linked to retail and professional services.", role: "Full-time founder to validate, fund and commercialise the venture", stage: "Interactive prototype; release review in progress" },
  {
    id: "fitnessbuddy", name: "Fitness Buddy", card: "Exercise partners matched on time, activity and pace.", founderType: "Community operator", capital: "Raise funding before launch", needs: ["Community and people", "Safety and compliance", "Operations"], readiness: { feasibility: "done", competitors: "not", economics: "done", plan: "done", mvp: "partial", validation: "not", launch: "not" }, mark: "fitnessbuddy", accent: "olive", type: "packaged", status: "open", sector: "Health and fitness", province: "Gauteng", place: "Fourways and Dainfern, Johannesburg: two staffed gyms first",
    oneLiner: "Find someone who will show up: exercise partners matched on time, activity and pace, meeting at staffed gyms.",
    problem: "Adults who intend to exercise often skip a session when work runs late or a regular partner is away.",
    role: "Community operator: recruit venues, manage sensitive reports and keep a weekly programme running.",
    stage: "Pre-launch: concept, feasibility, business plan, financial model, pitch, developer brief and a demo",
    commitment: "Full time", funding: "Raise funding before launch; demo and projections are illustrative",
    evidenceGaps: ["Demand is unverified", "Venue partnerships not yet signed", "Safety and reporting process to be tested with real members"],
    criteria: ["Community building", "Safety and ethics", "Local access", "Financial judgement", "Commitment", "Learning"],
    equity: "Proposed BIG participation of up to 10%, subject to agreed rights, accepted assets and support milestones. No automatic award, funding or exclusivity.",
    timeline: "Applications open; decision within 10 working days of closing", closes: "2027-03-31", owner: "BIG Opportunities lead", version: "V1",
    files: [["Operator invitation", "member"], ["Founder pitch deck", "member"], ["Demo walkthrough (guided)", "member"], ["Model summary", "member"], ["Scoring rubric", "member"], ["Business plan and operating model (redacted)", "shortlist"], ["Financial model", "shortlist"], ["Developer brief and demo source", "selected"]],
    task: "A one-page response with a four-week roster for 40 people, showing how you would handle a cancellation, an unwanted approach and a quiet time slot.",
  },
  {
    id: "interiordecor", name: "Interior Decor", card: "Achievable room makeovers within one all-in budget.", founderType: "Stylist or retail operator", capital: "Raise funding before launch", needs: ["Retail and suppliers", "Sales and customers", "Operations"], readiness: { feasibility: "done", competitors: "not", economics: "done", plan: "done", mvp: "partial", validation: "not", launch: "not" }, mark: "interiordecor", accent: "copper", type: "packaged", status: "open", sector: "Home and retail", province: "Gauteng", place: "Johannesburg: four-seat dining areas first",
    oneLiner: "A room you can afford to finish: one-room makeovers within an all-in budget, with a shopping list and a staged plan.",
    problem: "Households furnishing one room want a finished look without paying for a full decorating engagement.",
    role: "Commercially minded stylist or retail operator: price a room, negotiate catalogue rights and manage fulfilment problems.",
    stage: "Pre-launch: concept, feasibility, business plan, financial model, pitch, developer brief and a demo",
    commitment: "Full time", funding: "Raise funding before launch; demo and projections are illustrative",
    evidenceGaps: ["Demand is unverified", "Catalogue rights not yet negotiated", "Delivery and substitution costs to be tested"],
    criteria: ["Retail and styling", "Supplier negotiation", "Customer service", "Financial judgement", "Commitment", "Learning"],
    equity: "Proposed BIG participation of up to 10%, subject to agreed rights, accepted assets and support milestones. No automatic award, funding or exclusivity.",
    timeline: "Applications open; decision within 10 working days of closing", closes: "2027-03-31", owner: "BIG Opportunities lead", version: "V1",
    files: [["Operator invitation", "member"], ["Founder pitch deck", "member"], ["Demo walkthrough (guided)", "member"], ["Model summary", "member"], ["Scoring rubric", "member"], ["Business plan and operating model (redacted)", "shortlist"], ["Financial model", "shortlist"], ["Developer brief and demo source", "selected"]],
    task: "A one-page response pricing a delivered dining-room basket within a fixed budget, keeping the customer's table and replacing a sold-out chair without losing the style.",
  },
];

// ---------- Founder BIG Score ----------
// Six pillars, generalised from the BIG Opportunities Playbook. Capital a founder could bring is recorded, never scored.
export const PILLARS = [
  ["execution", "Execution track record", 25, "Something you ran: what failed, how you recovered and what changed"],
  ["integrity", "Integrity and ethics", 20, "Checks passed, and how you handle a shortcut someone asks you to take"],
  ["judgement", "Commercial and financial judgement", 15, "Rebuild a simple contribution margin and say when you would stop"],
  ["access", "Market access and network", 15, "People and channels you could reach in your first month"],
  ["commitment", "Commitment", 15, "Time, role and constraints over the first 12 months"],
  ["learning", "Learning and coachability", 10, "A decision you changed when the evidence went against you"],
];
export const CHECKS = [["id", "Identity"], ["credit", "Credit record"], ["criminal", "Criminal record"], ["references", "Two references"]];
// Check outcomes. Agreed 13 Dec 2026: no blanket cap. A pending check makes the score provisional; a technical failure is
// retried; an adverse finding goes to a person for review; only a disqualifying finding blocks. Credit and criminal checks
// stay switched off until legal review (lawful basis, purpose, proportionality and consent).
export const CHECK_STATES = {
  passed: ["Passed", "good"],
  pending: ["Pending", "muted"],
  technical: ["Could not run: retrying", "warn"],
  adverse: ["Finding to review", "warn"],
  disqualifying: ["Disqualifying", "bad"],
};
export const CHECKS_LIVE = { id: true, references: true, credit: false, criminal: false };
const checkState = (v) => (v === "failed" ? "adverse" : CHECK_STATES[v] ? v : "pending"); // "failed" is the old word for adverse
export const LEVEL_OF = (score, committee, status) => (status === "blocked" ? "Not eligible" : committee === "veto" ? "Not approved" : status === "review" ? "Under review" : committee !== "approved" ? "Awaiting committee" : score >= 80 ? "Proven" : score >= 65 ? "Ready" : "Emerging");

// Selection after pre-vetting: two independent reviewers score the published rubric (0 to 5 each), then a panel decides.
export const RUBRIC = [
  ["task", "Practical operating task", "How they planned and ran the set task for this venture"],
  ["customers", "Customer access", "Who they reached and what those people said"],
  ["finance", "Financial judgement", "Their reading of the model, and when they would stop"],
  ["availability", "Availability", "Time and commitment over the first 12 months"],
  ["ethics", "Ethical decision-making", "How they handled the ethics scenario"],
];
export const rubricScore = (r = {}) => Math.round((RUBRIC.reduce((a, [k]) => a + Number(r[k] || 0), 0) / (RUBRIC.length * 5)) * 100);
export const reviewsAgree = (a, b) => Math.abs(rubricScore(a) - rubricScore(b)) <= 15;

/** Automatic pre-score: self-rating (0-5) per pillar, capped by the evidence given. Check outcomes set the status, not the score. */
export function founderScore(f) {
  let total = 0;
  const parts = PILLARS.map(([k, label, max]) => {
    const rating = Number(f.ratings?.[k] || 0);
    const evidence = (f.evidence?.[k] || "").trim().length;
    const capped = evidence >= 80 ? rating : evidence >= 20 ? Math.min(rating, 3) : Math.min(rating, 1);
    const pts = Math.round((max * capped) / 5);
    total += pts;
    return { k, label, max, pts, note: evidence >= 80 ? "Evidence given" : evidence >= 20 ? "Short evidence: capped at 3 of 5" : "No evidence yet: capped at 1 of 5" };
  });
  const states = Object.fromEntries(CHECKS.map(([k]) => [k, checkState(f.checks?.[k])]));
  const live = CHECKS.filter(([k]) => CHECKS_LIVE[k]);
  const has = (st) => live.filter(([k]) => states[k] === st);
  const status = has("disqualifying").length ? "blocked" : has("adverse").length ? "review" : has("pending").length || has("technical").length ? "provisional" : "complete";
  return { total, parts, states, status, failed: [...has("adverse"), ...has("disqualifying")], pending: [...has("pending"), ...has("technical")] };
}

// Sector fit: where a founder's experience points. Keyword based for now; the backend round uses the full profile.
const SECTOR_WORDS = { Transport: /transport|logistic|fleet|driver|taxi|courier|delivery/i, "Consumer and beauty": /beauty|retail|consumer|brand|hair|cosmetic|fmcg/i, Industrial: /mining|maintenance|engineer|plant|industrial|manufactur/i, "Construction and mining": /construction|civil|plant hire|earthmov|mining/i, Skills: /training|skills|seta|artisan|apprentice|education/i, "Health and fitness": /fitness|gym|wellness|sport|coach|health/i, "Home and retail": /interior|decor|furnitur|retail|styling|homeware|design/i };
export const sectorFit = (f) => Object.entries(SECTOR_WORDS).filter(([, re]) => re.test([f.background, ...(Object.values(f.evidence || {}))].join(" "))).map(([s]) => s);

// ---------- Indicative venture fit ----------
// Agreed 13 Dec 2026 (BIG Ventures redesign brief, section 04). Advice only: it never stops anyone applying.
// Calculated from the founder's own answers; marked "self-reported" until the founder BIG Score evidence is reviewed.
// Weights can be set per venture with `fitWeights`; capital is recorded, never scored.
export const FIT_DIMENSIONS = [
  ["sector", "Sector experience", 20],
  ["operations", "Operational execution", 20],
  ["commercial", "Commercial and customer acquisition", 20],
  ["interest", "Interests and motivation", 15],
  ["network", "Networks and market access", 10],
  ["availability", "Availability and commitment", 10],
  ["geography", "Geography", 5],
];
export const EXPERIENCE_AREAS = ["Operations", "Sales and customers", "Finance", "Community and people", "Retail and suppliers", "Product and technology", "Safety and compliance"];
export const VENTURE_SECTORS = [...new Set(VENTURES.map((v) => v.sector))];
export const PROVINCES = ["Eastern Cape", "Free State", "Gauteng", "KwaZulu-Natal", "Limpopo", "Mpumalanga", "Northern Cape", "North West", "Western Cape"];
export const EMPTY_FIT = { workedIn: [], interests: [], contacts: [], areas: [], availability: "", province: "", relocate: false, done: false };

const COMMERCIAL_AREAS = ["Sales and customers", "Retail and suppliers"];
const GAP_HELP = {
  sector: "Bring in an adviser or co-founder from this sector, or build it through BIG Academy.",
  operations: "Pair with a co-founder who has run day-to-day operations, or hire an operations lead early.",
  commercial: "Add a commercial co-founder, or plan your first 50 customers before you apply.",
  interest: "Read the venture case first: the founder role suits people who want this market.",
  network: "List who you could reach in the first month; a board adviser can open doors.",
  availability: "This venture needs a full-time founder; a team application can cover the gap.",
  geography: "The pilot is local; say whether you would relocate or partner with someone there.",
};

export function ventureFit(v, fit, founder = {}) {
  if (!fit?.done) return null;
  const needs = v.needs || [];
  const bg = [founder.background, ...Object.values(founder.evidence || {})].join(" ");
  const sectorWords = SECTOR_WORDS[v.sector];
  const score = {
    sector: fit.workedIn.includes(v.sector) ? 1 : sectorWords && sectorWords.test(bg) ? 0.6 : 0,
    operations: fit.areas.includes(needs[0]) ? 1 : fit.areas.includes("Operations") ? 0.8 : 0.2,
    commercial: fit.areas.some((a) => COMMERCIAL_AREAS.includes(a)) ? 1 : fit.areas.includes("Finance") ? 0.5 : 0.2,
    interest: fit.interests.includes(v.sector) ? 1 : fit.interests.length ? 0.3 : 0.5,
    network: fit.contacts.includes(v.sector) ? 1 : 0.2,
    availability: v.commitment !== "Full time" ? 1 : fit.availability === "Full time" ? 1 : fit.availability === "Full time within 3 months" ? 0.7 : fit.availability ? 0.3 : 0,
    geography: !v.province ? 1 : fit.province === v.province ? 1 : fit.relocate ? 0.8 : 0.2,
  };
  const weights = v.fitWeights || Object.fromEntries(FIT_DIMENSIONS.map(([k, , w]) => [k, w]));
  const total = Math.round(FIT_DIMENSIONS.reduce((a, [k]) => a + score[k] * weights[k], 0));
  const rows = FIT_DIMENSIONS.map(([k, label]) => ({ k, label, weight: weights[k], score: score[k] }));
  return {
    total,
    rows,
    strengths: rows.filter((r) => r.score >= 0.8).map((r) => r.label),
    gaps: rows.filter((r) => r.score < 0.5).map((r) => ({ label: r.label, help: GAP_HELP[r.k] })),
    confidence: founder.submitted ? "Self-reported, with founder BIG Score evidence awaiting review" : "Self-reported: add evidence in your founder profile",
  };
}
export const fitBand = (n) => (n >= 75 ? "Strong fit" : n >= 55 ? "Good fit" : n >= 40 ? "Partial fit" : "Low fit");

// Readiness shown on each venture, from the internal stage gates. Packaged does not mean market validated.
export const READINESS = [
  ["feasibility", "Feasibility"],
  ["competitors", "Competitors"],
  ["economics", "Economics"],
  ["plan", "Plan and operating model"],
  ["mvp", "MVP"],
  ["validation", "Customer validation"],
  ["launch", "Commercial launch"],
];

// ---------- Store (browser only until the backend round) ----------
const read = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } };
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());
export const uid = () => auth.currentUser?.uid || "anon";

export const EMPTY_FOUNDER = { background: "", sectors: "", availability: "Full time", capital: "", ratings: {}, evidence: {}, consent: false, checks: {}, submitted: false, committee: "" };

export function useStored(key, init) {
  const [v, setV] = useState(() => read(key(), init));
  useEffect(() => { const f = () => setV(read(key(), init)); listeners.add(f); return () => listeners.delete(f); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (next) => { const val = typeof next === "function" ? next(read(key(), init)) : next; write(key(), val); setV(val); emit(); };
  return [v, set];
}
export const useFounder = () => useStored(() => `bigVentures:founder:${uid()}`, EMPTY_FOUNDER);
export const useMyApplications = () => useStored(() => `bigVentures:apps:${uid()}`, {});
export const useFit = () => useStored(() => `bigVentures:fit:${uid()}`, EMPTY_FIT);
export const useSaved = () => useStored(() => `bigVentures:saved:${uid()}`, []);
export const useInterest = () => useStored(() => `bigVentures:interest:${uid()}`, []);

// Admin side: file versions per venture, the founder queue, applications and the portfolio. Shared in this browser.
const SAMPLE_FILES = Object.fromEntries(VENTURES.filter((v) => v.files).map((v) => [v.id, v.files.map(([name, level], i) => ({ id: `${v.id}-${i}`, name, level, version: v.version, uploadedBy: "BIG Opportunities lead", date: "2026-12-10", history: [] }))]));
export const useVentureFiles = () => useStored(() => "bigVentures:files", SAMPLE_FILES);
export const SAMPLE_QUEUE = [
  { id: "q1", name: "Sample founder A", background: "Ran a 40-vehicle school transport fleet for six years", sectors: "Transport", score: 78, checks: { id: "passed", credit: "passed", criminal: "passed", references: "passed" }, committee: "" },
  { id: "q2", name: "Sample founder B", background: "Brand manager at a hair-care company; launched two product lines", sectors: "Consumer and beauty", score: 71, checks: { id: "passed", credit: "passed", criminal: "pending", references: "passed" }, committee: "" },
  { id: "q3", name: "Sample founder C", background: "First-time founder; engineering graduate with a mining bursary", sectors: "Industrial", score: 52, checks: { id: "passed", credit: "failed", criminal: "passed", references: "pending" }, committee: "" },
];
export const useFounderQueue = () => useStored(() => "bigVentures:queue", SAMPLE_QUEUE);
export const STAGES = ["Applied", "Shortlisted", "Practical task and reviews", "Panel decision", "Terms and signatures (reserved)", "Handover"];
export const SHORTLIST_ON = STAGES.slice(1);
export const SAMPLE_APPLICANTS = {
  mobility: [
    { id: "a1", name: "Sample founder A", level: "Ready", score: 78, stage: "Practical task and reviews", nda: true, reviews: [{ by: "Reviewer 1 (sample)", conflict: "None declared", r: { task: 4, customers: 4, finance: 3, availability: 5, ethics: 4 } }, { by: "Reviewer 2 (sample)", conflict: "None declared", r: { task: 3, customers: 4, finance: 3, availability: 5, ethics: 4 } }], references: "2 of 2 received" },
    { id: "a3", name: "Sample founder D", level: "Ready", score: 69, stage: "Shortlisted", nda: true, reviews: [], references: "1 of 2 received" },
  ],
  strandiq: [{ id: "a2", name: "Sample founder B", level: "Awaiting committee", score: 71, stage: "Applied", nda: false, reviews: [], references: "Not requested" }],
};
export const useApplicants = () => useStored(() => "bigVentures:applicants", SAMPLE_APPLICANTS);
export const SAMPLE_PORTFOLIO = [{ id: "p-sample", name: "Example venture (sample)", founder: "Sample founder", launched: "2027-01-15", cash: 420000, runwayMonths: 7, customers: 38, milestones: [["Handover", 5, "earned"], ["Day 90", 2, "due"], ["Month 6", 2, "open"], ["Month 12", 1, "open"]], incidents: 0 }];

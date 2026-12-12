/**
 * BIG Ideas: the public entry point to BIG Opportunities (developer brief, 12 Dec 2026).
 * - Two routes chosen first: "I want to run it" (founder-led package) or "Find a founder for my idea".
 * - Guests submit a private idea without signing in and get a reference plus a single-use claim code.
 *   Support, public listing, updates, recognition and any compensation need a verified account.
 * - Publication is off by default. A teaser is a separate, moderated short title and summary.
 * - A founder search is shared with candidates only with a separate match mandate, and only after release (gate 5).
 * - Agreed 12 Dec 2026: "I want to run it" still gets a founder assessment. BIG either confirms the person as the
 *   founder or recommends finding another founder; switching needs the person's written agreement, and they keep a
 *   stake. If they say no, BIG stops: no package and no recruitment.
 * - "Find a founder": keep a small stake (proposed 2%), keep a stake and stay involved, or donate with no reward.
 *   The stake is earned when the founder signs and the venture is set up, and dilutes like other shares.
 * - A preference is recorded as Requested. Only a signed agreement and an agreed milestone create an award. Live
 *   commercial offers stay off until BIG's advisers approve them.
 *
 * Front-end round: kept in this browser. The backend round stores only a hash of the claim code, expires unclaimed
 * codes after seven days, rate-limits guests, validates on the server and keeps private records out of search.
 */
import { useStored } from "./ventures";

export const ROUTES = {
  run: { label: "I want to run it", short: "I run it", intent: "I want to lead this business and need help with validation, feasibility and the package.", receipt: "We'll assess your idea and you as its founder. Nobody else can apply to lead this idea unless you agree in writing." },
  search: { label: "Find a founder for my idea", short: "Find a founder", intent: "I want BIG to assess my idea and find a suitable founder. No match is guaranteed.", receipt: "We'll review the idea. Your choice is recorded. Any stake must be agreed in writing." },
};
export const SUPPORT = [["feasibility", "Feasibility study"], ["package", "Full business package"], ["mvp", "MVP"], ["funding", "Funding readiness"], ["other", "Other support"]];
export const SUPPORT_MODE = [["quote", "Send me a quote"], ["sponsor", "Look for a sponsor to cover costs"], ["partnership", "Consider a BIG partnership (BIG takes a negotiated stake)"]];
export const PROPOSED_STAKE = 2;
export const COMP = [
  ["stake", `Keep a small stake (proposed ${PROPOSED_STAKE}%)`, "You keep a small share of the venture. It is earned when the founder signs and the venture is set up, and it can be diluted later like other shares."],
  ["involved", "Keep a stake and stay involved", "As above, and you stay involved as an adviser or co-founder. Your role is agreed with the founder."],
  ["none", "Donate the idea (no reward)", "You give the idea to the marketplace with no reward. You can still choose to be credited."],
];
export const compLabel = (k) => (COMP.find((c) => c[0] === k) || ["", "Not chosen"])[1];
export const REWARD_STATES = ["Requested", "Agreed", "Earned", "Paid"];
export const SECTORS = ["Agriculture", "Construction", "Consumer", "Education and skills", "Energy", "Health", "Manufacturing", "Mining", "Technology", "Transport and logistics", "Other", "Not sure"];
export const STAGE_OPTIONS = ["Just an idea", "Problem tested with people", "Prototype or sample", "First paying customers", "Not sure"];

export const LIMITS = { titleMin: 5, titleMax: 100, longMax: 2000, teaserMax: 300 };
export function validate(d, step) {
  const e = {};
  if (step >= 2) {
    const t = (d.title || "").trim();
    if (t.length < LIMITS.titleMin || t.length > LIMITS.titleMax) e.title = `Give a working title of ${LIMITS.titleMin} to ${LIMITS.titleMax} characters.`;
    [["problem", "the problem"], ["customer", "who is affected"], ["solution", "your proposed solution"], ["workaround", "how people cope today"]].forEach(([k, l]) => {
      const v = (d[k] || "").trim();
      if (!v) e[k] = `Describe ${l}.`; else if (v.length > LIMITS.longMax) e[k] = `Keep this under ${LIMITS.longMax} characters.`;
    });
  }
  if (step >= 3 && d.route === "run" && !(d.support || []).length) e.support = "Choose at least one kind of support.";
  if (step >= 3 && d.route === "search" && !d.comp) e.comp = "Choose one of the three options.";
  if (step >= 3 && d.route === "search" && d.comp === "involved" && !d.compDetail) e.compDetail = "Choose how you would like to be involved.";
  if (step >= 4) {
    if (!d.consent?.assess) e.assess = "BIG needs your permission to assess the idea.";
    if (!d.consent?.authority) e.authority = "Confirm you are allowed to share this idea.";
  }
  return e;
}

const rand = (n, chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789") => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
export const newRef = () => `BI-${rand(6)}`;
export const newClaimCode = () => `${rand(4)}-${rand(4)}-${rand(4)}`;
export const slugOf = (t) => (t || "idea").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);

export const EMPTY_DRAFT = {
  route: "", step: 1, title: "", problem: "", customer: "", solution: "", workaround: "", sector: "", geography: "", evidence: "", payer: "", contributors: "", restrictions: "",
  run: { experience: "", team: "", stage: "", tests: "" }, support: [], supportMode: "quote",
  search: { origin: "", involvement: "", recognition: "" }, comp: "", compDetail: "",
  consent: { assess: false, authority: false, publish: false, attribution: "anonymous", displayName: "", mandate: false, updates: false },
  email: "", submitKey: "",
};
export const useDraft = () => useStored(() => "bigIdeas:draft", EMPTY_DRAFT);

const d = (n) => { const x = new Date("2026-12-12"); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
export const SAMPLE_IDEAS = [
  {
    ref: "BI-K7Q2MX", route: "search", title: "Surplus tomato processing for small farmers", problem: "Small farmers in one district throw away tomatoes every week in summer because nobody buys the surplus.", customer: "Small-scale tomato farmers", solution: "A shared drying and sauce kitchen", workaround: "Give it away or let it rot", sector: "Agriculture", geography: "Limpopo", evidence: "Photos and a count from eight farmers", payer: "Farmers per kilogram processed, and retailers buying the sauce", contributors: "", restrictions: "",
    search: { origin: "Saw it while visiting family", involvement: "Advise in the first year", recognition: "Named credit" }, comp: "involved", compDetail: "Adviser",
    consent: { assess: true, authority: true, publish: true, attribution: "name", displayName: "Thandi M.", mandate: true, updates: true },
    owner: "sample-user", date: d(-20), stage: 2, status: "in_review", nextAction: "Interview ten farmers outside the contributor's network", actionOwner: "BIG research lead", reviewDate: d(10),
    teaser: { state: "approved", title: "Turning surplus tomatoes into income", summary: "Small farmers discard part of the summer crop. Could a shared processing kitchen turn surplus into a product retailers buy?", slug: "surplus-tomatoes" },
    reward: { basis: "involved", status: "Requested" }, caseId: "OPP-0013",
    timeline: [{ date: d(-20), who: "You", text: "Submitted (version 1)" }, { date: d(-18), who: "BIG", text: "Registered as OPP-0013" }, { date: d(-12), who: "BIG", text: "Teaser approved and published" }, { date: d(-6), who: "BIG", text: "Moved to the demand test. Reason: clear user and payer; demand not yet independent." }],
  },
  {
    ref: "BI-R4T9PA", route: "run", title: "Mobile hose repair for small mines", problem: "Mines near us wait weeks for replacement hydraulic hoses of one size.", customer: "Maintenance planners at small mines", solution: "A van-based hose crimping and test service", workaround: "Fly hoses in from Johannesburg at high cost", sector: "Mining", geography: "Northern Cape", evidence: "Two planners told me what they pay", payer: "The mines", contributors: "", restrictions: "My employer is not a mine",
    run: { experience: "Eight years as a fitter", team: "One partner, an auto electrician", stage: "Problem tested with people", tests: "Priced a crimping machine" }, support: ["feasibility", "funding"], supportMode: "quote",
    consent: { assess: true, authority: true, publish: false, attribution: "anonymous", displayName: "", mandate: false, updates: true },
    owner: "sample-user", date: d(-9), stage: 1, status: "in_review", nextAction: "Review BIG's quote for a feasibility study", actionOwner: "You", reviewDate: d(5), founderFit: "pending",
    teaser: { state: "none", title: "", summary: "", slug: "" }, proposal: { deliverables: "Feasibility study and funding readiness pack", price: 18000, sponsor: 6000, status: "quoted" }, caseId: "OPP-0014",
    timeline: [{ date: d(-9), who: "You", text: "Submitted (version 1)" }, { date: d(-7), who: "BIG", text: "Registered as OPP-0014. The founder role is reserved for you during review." }, { date: d(-2), who: "BIG", text: "Quote sent for a feasibility study and funding readiness" }],
  },
  {
    ref: "BI-Z8W3HD", route: "search", title: "Quiet hours delivery for apartment blocks", problem: "Couriers arrive when residents are at work, and parcels go missing from lobbies.", customer: "Apartment residents and body corporates", solution: "Locker hubs with evening collection", workaround: "Ask a neighbour or use a pick-up point far away", sector: "Transport and logistics", geography: "Gauteng", evidence: "", payer: "Body corporates", contributors: "", restrictions: "",
    search: { origin: "", involvement: "None", recognition: "Anonymous" }, comp: "none",
    consent: { assess: true, authority: true, publish: false, attribution: "anonymous", displayName: "", mandate: false, updates: false },
    owner: "", guest: true, date: d(-1), stage: 0, status: "received", nextAction: "Intake check", actionOwner: "BIG intake coordinator", reviewDate: d(4),
    teaser: { state: "none", title: "", summary: "", slug: "" }, timeline: [{ date: d(-1), who: "Guest", text: "Submitted without an account (version 1)" }],
  },
];
export const useIdeas = () => useStored(() => "bigIdeas:ideas", SAMPLE_IDEAS);

export const VISIBILITY = (i) => (i.teaser?.state === "approved" ? "Public teaser" : i.teaser?.state === "requested" ? "Listing waiting for approval" : i.teaser?.state === "revision" ? "Teaser edit waiting for approval" : "Private");
export const STATUS_LABEL = { received: "Received", question: "Question for you", in_review: "In review", hold: "On hold", declined: "Not taken forward", withdrawn: "Withdrawn", disputed: "Dispute open", released: "Released" };
export const stamp = () => new Date().toISOString().slice(0, 10);

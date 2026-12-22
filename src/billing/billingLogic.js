/**
 * Plans, modules and services for SMEs (agreed 13 Dec 2026, see the "Plans and modules" design review).
 *
 * - Four plans. Prices include VAT. Annual = 10 x monthly (two months free).
 * - Every paid plan starts with a 3-month free trial; modules have no trial.
 * - Modules (BIG BIDS, funding matches, Marketing Studio) can be added from Verified upward.
 * - Paying never verifies a business: the badge comes only from checked documents. So we never write is_verified here.
 * - Match rank is never sold.
 * - Services are the Improve BIG Score packs, sold to every plan including Start.
 *
 * TEMPORARY (backend round): plans and modules are written to users/{uid}.currentSubscription from the browser, as the
 * old page did, and no money moves. Paid access must be switched on and checked on the server once Peach confirms
 * payment. See the developer notes, "plan checkout never charges anyone".
 */
import { getAuth } from "firebase/auth";
import { getFirestore, doc, getDoc, setDoc, addDoc, updateDoc, collection, query, where, getDocs } from "firebase/firestore";
import { PAYMENTS_LIVE, PAYMENTS_OFF_LINE } from "./payments";
import { isNgoAccount } from "../smses/ngo/ngoMenu";

// Stored plan names stay as they are in Firestore; labels are what customers see.
const SME_PLANS = [
  { key: "free", stored: "Free", label: "Start", m: 0, for: "Try BIG at no cost.", items: ["BIG Score snapshot and improvement guidance", "Browse opportunities, 3 tender picks a month", "Intern matching", "Buy services any time"] },
  { key: "verified", stored: "Verified", label: "Verified", m: 120, for: "Be an organisation buyers and funders can trust.", items: ["Live BIG Score", "Full document vault with expiry alerts", "Verification workflow: your badge shows once your documents pass", "Add any module"] },
  { key: "standard", stored: "Standard", label: "Matchmaking", m: 450, for: "Find work, suppliers and partners.", items: ["All tender matches and the bid workspace", "Customer, supplier, advisor and talent matching", "Saved opportunities and calendar", "Events and support matching"] },
  { key: "premium", stored: "Premium", label: "Growth Suite", m: 1200, for: "Run and grow the whole business.", items: ["Everything in Matchmaking", "MOS, digital twin and AI Analyst", "Funding Hub, advanced BIG BIDS and Marketing Studio", "Market Pulse and guided venture development"] },
];
export const annualOf = (p) => p.m * 10;
export const TRIAL_MONTHS = 3; // kept for older screens; trials now use TRIAL_DAYS
// Free trials, no card needed: 14 or 30 days depending on the plan, never longer (agreed 22 Dec 2026). One per company.
// At the end the account goes back to Start unless the company chooses to pay. Nothing is charged and nothing renews.
export const TRIAL_DAYS = { verified: 14, standard: 30, premium: 30 };
export const trialDaysFor = (p) => TRIAL_DAYS[p?.key] || 0;
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

/** True when a free trial (or a voucher) has run out, so the account is back on Start. Works on any saved subscription. */
export function subscriptionLapsed(s = {}, now = new Date()) {
  if (!s || typeof s !== "object") return false;
  const status = String(s.status || "").toLowerCase();
  if ((s.isTrialPeriod || status === "trial" || status === "trialing") && s.trialEndDate && new Date(s.trialEndDate) <= now && !s.paidFrom) return true;
  if (s.source === "voucher" && s.voucherExpiresAt && new Date(s.voucherExpiresAt) <= now) return true;
  return false;
}
/** The plan name to use for showing or unlocking features: "Free" once a trial or voucher has run out. */
export const effectivePlanName = (s = {}, now = new Date()) => (subscriptionLapsed(s, now) ? "Free" : (s && s.plan) || "Free");

const SME_MODULES = [
  { id: "bids", name: "BIG BIDS", m: 250, inclFrom: 2, incl: "Matchmaking and Growth Suite", what: "All your tender matches, the bid or no-bid check, a bid workspace and the tender pack index.", icon: "M4 4h12v12H4zM7 8h6M7 11h6M7 14h3", tint: "#E3F1F4", ink: "#1F5F6E", unlocked: ["All your tender matches are open", "Saved tenders now have a bid workspace", "Bid reminders go to your calendar when you start a bid"] },
  { id: "funding", name: "Funding matches and deal room", m: 400, inclFrom: 3, incl: "Growth Suite", what: "Funders matched to your BIG Score, warm introductions and one deal room for every application.", icon: "M10 3v14M6 7c0-2 8-2 8 0s-8 2-8 4 8 2 8 0", tint: "#EEF3E6", ink: "#4E6B2E", unlocked: ["Your funder matches are open", "Applications are tracked in your deal room"] },
  { id: "marketing", name: "Marketing Studio", m: 350, inclFrom: 3, incl: "Growth Suite", what: "Your marketing plan, content drafts, a calendar and video scripts, all based on your evidence.", icon: "M3 9l12-5v12L3 11zM6 11v4", tint: "#F3E9F1", ink: "#7A3E6E", unlocked: ["Marketing Studio is open in Growth tools", "Drafts and your calendar are saved as you go"] },
];

// The Improve BIG Score packs (v1.1 price lists, 14 Dec 2026). Prices EXCLUDE VAT, unlike plan prices.
// The full catalogue is src/smses/MyGrowthTools/catalogue.js; keep these in step with it.
export const SERVICES = [
  { area: "Compliance", name: "Compliance essentials", price: 1450, exVat: true, what: "CIPC, director's register, ownership, SARS and B-BBEE, all at Basic.", href: "/growth/improve-big-score?tab=compliance" },
  { area: "Legitimacy", name: "First Impressions complete", price: 10200, exVat: true, what: "Logo, brand board, card, signature, brochure, letterhead, a starter website, LinkedIn page and leadership kit.", href: "/growth/improve-big-score?tab=legitimacy" },
  { area: "Capital appeal", name: "Business plan and pitch deck templates", price: 0, exVat: true, what: "Free best-practice templates funders recognise.", href: "/growth/improve-big-score?tab=fundability" },
  { area: "Governance", name: "Complete governance bundle", price: 5250, exVat: true, what: "Contracts, all 13 policies and the full Board Boost, as editable templates.", href: "/growth/improve-big-score?tab=governance" },
];

// Outcome comparison, below the plan cards.
const SME_COMPARE = [
  ["Credibility", "BIG Score snapshot", "Live BIG Score, vault, verification workflow", "Same as Verified", "Same, with funder-ready report"],
  ["Customers", "3 tender picks a month", "3 picks, or add BIG BIDS", "All tenders, customer and supplier matching", "Advanced BIG BIDS with bid help"],
  ["Capital", "Browse funding", "Add funding matches", "Add funding matches", "Funding Hub and deal room"],
  ["Ventures", "See ventures, check your fit, build your founder profile", "Venture materials open; apply", "Venture materials open; apply", "Apply, plus guided venture development"],
  ["Market news", "Market Pulse weekly digest", "Market Pulse weekly digest", "Market Pulse weekly digest", "Market Pulse with sector extras"],
  ["Events", "Browse events", "Browse events", "Browse events, events matched to you", "Browse events, events matched to you"],
  ["Marketing", "Not included", "Add Marketing Studio", "Add Marketing Studio", "Marketing Studio"],
  ["Performance", "Not included", "Not included", "Not included", "MOS, digital twin and AI Analyst"],
  ["Talent", "Intern matching, free", "Intern matching, free", "Talent and intern matching", "Talent and intern matching"],
];

/* ---------- NGO price book (approved 22 Dec 2026, prototype "NGO menu and plans") ----------
   Same stored plan names and trial lengths; NGO names, contents and prices (20% below the SME
   price, VAT included). Modules NGOs aren't offered stay in the list, marked hidden, so what a
   plan unlocks still works (Funding and Partners includes tenders). */
const NGO_PLANS = [
  { ...SME_PLANS[0], for: "See where you stand and what funders ask for.", items: ["Donor readiness snapshot and next steps", "Browse funding calls and programmes", "Intern matching", "Buy compliance packs any time"] },
  { ...SME_PLANS[1], label: "Verified NGO", m: 96, for: "Be an organisation donors can trust.", items: ["Live donor readiness score", "Document vault with expiry alerts (NPO, PBO, 18A, audits)", "Donor-ready badge once your documents pass", "Shareable organisation profile"] },
  { ...SME_PLANS[2], label: "Funding and Partners", m: 360, for: "Find grants, CSI and partners that fit.", items: ["Everything in Verified NGO", "Grant, donor and CSI matching", "Capacity-building programme matching", "Saved opportunities and calendar reminders", "Tenders and buyer requests if you earn income"] },
  { ...SME_PLANS[3], label: "Growth Suite (NGO)", m: 960, for: "Run programmes and report impact.", items: ["Everything in Funding and Partners", "Impact and programme reporting", "Strategy, finance and people tools", "Marketing Studio included", "Advisor and trustee matches free"] },
];
const NGO_MODULES = [
  { ...SME_MODULES[0], hidden: true, incl: "Funding and Partners and Growth Suite (NGO)" },
  { ...SME_MODULES[1], hidden: true, incl: "Growth Suite (NGO)" },
  { ...SME_MODULES[2], m: 280, incl: "Growth Suite (NGO)", what: "Donor updates, campaigns, a content calendar and video scripts, all based on your evidence." },
];
const NGO_COMPARE = [
  ["Credibility", "Donor readiness snapshot", "Live score, vault, donor-ready badge", "Same as Verified NGO", "Same, with impact reporting"],
  ["Funding", "Browse funding calls", "Browse funding calls", "Grant, donor and CSI matching", "Grant, donor and CSI matching"],
  ["Programmes", "Browse programmes", "Browse programmes", "Programmes matched to you", "Programmes matched to you"],
  ["Earned income", "Not included", "Not included", "Tenders and buyer requests", "Tenders and buyer requests"],
  ["Market news", "Market Pulse weekly digest", "Market Pulse weekly digest", "Market Pulse weekly digest", "Market Pulse with sector extras"],
  ["Telling your story", "Not included", "Add Marketing Studio", "Add Marketing Studio", "Marketing Studio"],
  ["Impact and operations", "Not included", "Not included", "Not included", "Impact reporting, strategy, finance and people"],
  ["People", "Intern matching, free", "Intern matching, free", "Intern matching; advisor and trustee matches R199", "Intern matching; advisor and trustee matches free"],
];

// The price book in use. readAccount() picks it from the account, so every page that reads
// the account sees the right plans. ES module live bindings carry the change to importers.
export let PLANS = SME_PLANS;
export let MODULES = SME_MODULES;
export let COMPARE = SME_COMPARE;
export let NGO_PRICES = false;
// Accounts known to be NGOs from their saved profile (an NGO that signed up as SME has no
// NonProfit role). Kept for the session so every reader of the account agrees.
const knownNgo = new Set();
export function rememberNgo(uid, ngo) {
  if (!uid) return;
  if (ngo) knownNgo.add(uid); else knownNgo.delete(uid);
}
const currentUid = () => { try { return getAuth().currentUser?.uid || null; } catch { return null; } };
export function setPriceBook(ngo) {
  NGO_PRICES = !!ngo;
  PLANS = ngo ? NGO_PLANS : SME_PLANS;
  MODULES = ngo ? NGO_MODULES : SME_MODULES;
  COMPARE = ngo ? NGO_COMPARE : SME_COMPARE;
}

// The VAT inside a VAT-inclusive price, to the cent.
export const vatIn = (incl) => (Math.round((incl * 15 / 115) * 100) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")
export const money = (n) => "R" + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
export const longDate = (d) => new Date(d).toLocaleDateString("en-ZA", { day: "numeric", month: "long", year: "numeric" });
export const addMonths = (d, n) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; };

export const planIndex = (stored) => Math.max(0, PLANS.findIndex((p) => p.stored === stored));
const ACTIVE = ["success", "active", "trial", "trialing"];

/** Read what the SME has: plan, modules, trial and sponsor details. */
export function readAccount(userDoc = {}) {
  // An empty record (a placeholder while loading) never changes the price book, unless
  // nobody is signed in; otherwise each re-render reset an NGO to SME prices (22 Dec 2026).
  const uid = currentUid();
  if (Object.keys(userDoc).length > 0) setPriceBook(isNgoAccount(userDoc) || (!!uid && knownNgo.has(uid)));
  else if (!uid) setPriceBook(false);
  const s = userDoc.currentSubscription || {};
  const lapsed = subscriptionLapsed(s);
  const live = !lapsed && (!s.status || ACTIVE.includes(String(s.status).toLowerCase()));
  const idx = live ? planIndex(s.plan) : 0;
  const voucherLive = s.source === "voucher" && (!s.voucherExpiresAt || new Date(s.voucherExpiresAt) > new Date());
  return {
    idx, plan: PLANS[idx], cycle: s.cycle === "annually" ? "annually" : "monthly",
    modules: Array.isArray(s.modules) ? s.modules : [],
    droppingModules: Array.isArray(s.droppingModules) ? s.droppingModules : [],
    trialEnd: s.isTrialPeriod && s.trialEndDate && new Date(s.trialEndDate) > new Date() ? s.trialEndDate : null,
    renewal: s.renewalDate || s.trialEndDate || null,
    cancelling: !!s.cancelAtPeriodEnd,
    sponsor: voucherLive ? { until: s.voucherExpiresAt, name: s.sponsorName || null } : null,
    // A company gets one free trial. trialUsed is kept on the user record after the trial ends.
    trialUsed: !!(userDoc.trialUsed || s.trialStartDate),
    trialEnded: lapsed && s.trialEndDate ? s.trialEndDate : null,
    trialPlan: s.isTrialPeriod ? s.plan : null,
    raw: s,
  };
}

export const hasModule = (acc, id) => {
  const m = MODULES.find((x) => x.id === id);
  return !!m && (acc.idx >= m.inclFrom || acc.modules.includes(id));
};

/** A plan recommendation, only when we can give a reason from what the SME has done. */
export function recommend(acc, mine = {}) {
  if (acc.sponsor || acc.idx >= 2) return null;
  const saved = (mine.saved || []).length;
  const bids = Object.keys(mine.bids || {}).length;
  if (!saved && !bids) return null;
  const did = [saved && `saved ${saved} tender${saved === 1 ? "" : "s"}`, bids && `started ${bids} bid${bids === 1 ? "" : "s"}`].filter(Boolean).join(" and ");
  return { plan: PLANS[2], reason: NGO_PRICES ? `You have ${did}. ${PLANS[2].label} shows every tender that fits your organisation and matches you to grants, donors and programmes.` : `You have ${did}. Matchmaking shows every tender that matches your organisation and adds customer, supplier and advisor matching.` };
}

/** If the SME's plan and modules cost as much as the next plan up, say so. */
export function ladderNote(acc) {
  const next = PLANS[acc.idx + 1];
  if (!next || acc.idx === 0) return "";
  const extra = MODULES.filter((m) => acc.modules.includes(m.id) && acc.idx < m.inclFrom).reduce((a, m) => a + m.m, 0);
  const total = acc.plan.m + extra;
  return extra && total >= next.m ? `Your plan and modules come to ${money(total)} a month. ${next.label} costs ${money(next.m)} and includes more.` : "";
}

/** What review and pay shows for a cart: a plan change or a module. */
export function quote(acc, cart, cycle, now = new Date()) {
  const annual = cycle === "annually";
  if (cart.kind === "plan") {
    const p = PLANS[cart.idx];
    const amount = annual ? annualOf(p) : p.m;
    // A first paid plan starts a free trial; moving up during a trial keeps the same trial end date.
    const days = trialDaysFor(p);
    const newTrial = p.m > 0 && days > 0 && acc.idx === 0 && !acc.trialUsed;
    const trial = newTrial || (p.m > 0 && !!acc.trialEnd);
    const first = newTrial ? addDays(now, days) : trial ? new Date(acc.trialEnd) : now;
    return { title: `${p.label} plan`, amount, today: trial ? 0 : amount, trial, firstCharge: first, renews: trial ? first : addMonths(now, annual ? 12 : 1),
      days: newTrial ? days : 0,
      what: newTrial ? `Free for ${days} days, no card needed. On ${longDate(first)} you go back to Start unless you choose to pay. Nothing is charged automatically.`
        : trial ? `Replaces your ${acc.plan.label} plan from today. Your free trial carries on until ${longDate(first)}.` : `Replaces your ${acc.plan.label} plan from today.` };
  }
  const m = MODULES.find((x) => x.id === cart.id);
  const amount = annual ? m.m * 10 : m.m;
  return { title: `${m.name} module`, amount, today: amount, trial: false, firstCharge: now, renews: addMonths(now, annual ? 12 : 1), what: `Added to your ${acc.plan.label} plan from today. Modules have no free trial.` };
}

// ---------- Writes (TEMPORARY, see the note at the top) ----------
const db = () => getFirestore();
const me = () => getAuth().currentUser;
const nowIso = () => new Date().toISOString();

async function record(entry) {
  const u = me();
  await addDoc(collection(db(), "subscriptions"), { userId: u.uid, userEmail: u.email || null, userType: "smse", createdAt: nowIso(), status: "Success", frontendOnly: true, ...entry });
}

/** Start a free trial with no card. Allowed while payments are off. One per company. */
export async function startTrial(acc, idx) {
  const u = me(); if (!u) throw new Error("Sign in first.");
  const p = PLANS[idx];
  const days = trialDaysFor(p);
  if (!days) throw new Error("This plan has no free trial.");
  if (acc.trialUsed) throw new Error("Your company has already had its free trial. Talk to us if you need more time.");
  if (acc.idx !== 0 || acc.sponsor) throw new Error("You already have a plan. Free trials are for companies on Start.");
  const start = new Date();
  const end = addDays(start, days);
  const sub = { plan: p.stored, status: "trial", userType: "smse", cycle: "monthly", amount: 0, originalAmount: p.m,
    isTrialPeriod: true, noCard: true, trialDays: days, trialStartDate: start.toISOString(), trialEndDate: end.toISOString(),
    renewalDate: end.toISOString(), autoRenew: false, cancelAtPeriodEnd: true, scheduledPlan: null, scheduledAt: null,
    source: "free_trial", lastUpdated: nowIso(), scoreState: { score_status: "active" } };
  // The live rule lets a person change currentSubscription only on its own, so the trial marker is a second write.
  // trialStartDate also stays on later subscriptions, so the one-trial check holds even if this marker can't be saved.
  await setDoc(doc(db(), "users", u.uid), { currentSubscription: sub }, { merge: true });
  try { await setDoc(doc(db(), "users", u.uid), { trialUsed: { plan: p.stored, startedAt: sub.trialStartDate, endsAt: sub.trialEndDate } }, { merge: true }); } catch { /* covered by trialStartDate */ }
  await record({ kind: "plan", plan: p.stored, cycle: "monthly", amount: 0, originalAmount: p.m, isTrialPeriod: true, source: "free_trial", trialDays: days });
  return { plan: p, end };
}

export async function startPlan(acc, idx, cycle) {
  const u = me(); if (!u) throw new Error("Sign in first.");
  const p = PLANS[idx];
  if (!PAYMENTS_LIVE && p.m > 0) throw new Error(PAYMENTS_OFF_LINE);
  const q = quote(acc, { kind: "plan", idx }, cycle);
  const sub = { plan: p.stored, status: q.trial ? "trial" : "Success", userType: "smse", cycle, amount: q.today, originalAmount: q.amount,
    isTrialPeriod: q.trial, trialStartDate: q.trial ? (acc.raw.trialStartDate || nowIso()) : (acc.raw.trialStartDate || null), trialEndDate: q.trial ? q.firstCharge.toISOString() : null,
    scheduledPlan: null, scheduledAt: null,
    renewalDate: q.renews.toISOString(), autoRenew: true, cancelAtPeriodEnd: false, source: "plans_page", lastUpdated: nowIso(),
    scoreState: { score_status: idx === 0 ? "snapshot" : "active" } };
  await setDoc(doc(db(), "users", u.uid), { currentSubscription: sub }, { merge: true });
  await record({ kind: "plan", plan: p.stored, cycle, amount: q.today, originalAmount: q.amount, isTrialPeriod: q.trial });
}

export async function addModule(acc, id, cycle) {
  const u = me(); if (!u) throw new Error("Sign in first.");
  if (!PAYMENTS_LIVE) throw new Error(PAYMENTS_OFF_LINE);
  const q = quote(acc, { kind: "module", id }, cycle);
  const modules = [...new Set([...acc.modules, id])];
  const droppingModules = acc.droppingModules.filter((x) => x !== id);
  await setDoc(doc(db(), "users", u.uid), { currentSubscription: { modules, droppingModules, lastUpdated: nowIso() } }, { merge: true });
  await record({ kind: "module", type: "addon", module: id, cycle, amount: q.today });
}

export async function setDropping(acc, id, dropping) {
  const u = me(); if (!u) throw new Error("Sign in first.");
  const droppingModules = dropping ? [...new Set([...acc.droppingModules, id])] : acc.droppingModules.filter((x) => x !== id);
  await setDoc(doc(db(), "users", u.uid), { currentSubscription: { droppingModules, lastUpdated: nowIso() } }, { merge: true });
}

export async function setCancel(cancel) {
  const u = me(); if (!u) throw new Error("Sign in first.");
  await setDoc(doc(db(), "users", u.uid), { currentSubscription: { cancelAtPeriodEnd: !!cancel, autoRenew: !cancel, lastUpdated: nowIso() } }, { merge: true });
}

/** Account history: plan records and Improve BIG Score service orders, newest first. */
export async function loadHistory(uid) {
  const [subs, orders] = await Promise.all([
    getDocs(query(collection(db(), "subscriptions"), where("userId", "==", uid))).catch(() => null),
    getDocs(query(collection(db(), "growthToolsPurchases"), where("userId", "==", uid))).catch(() => null),
  ]);
  const rows = [];
  subs?.forEach((d) => { const x = d.data(); rows.push({ id: d.id, at: x.createdAt, what: x.module ? `${MODULES.find((m) => m.id === x.module)?.name || x.module} module` : `${PLANS.find((p) => p.stored === x.plan)?.label || x.plan || "Plan"} plan${x.isTrialPeriod ? ", free trial" : ""}${x.source === "voucher" ? ", voucher" : ""}`, amount: x.amount || 0, status: x.isTrialPeriod ? "Trial started" : "Recorded" }); });
  orders?.forEach((d) => { const x = d.data(); rows.push({ id: d.id, at: x.createdAt || x.purchaseDate, what: `${x.packageName || "Service order"}, service`, amount: x.totalAmount || 0, status: x.status ? String(x.status).replace(/^\w/, (c) => c.toUpperCase()) : "Ordered" }); });
  return rows.filter((r) => r.at).sort((a, b) => new Date(b.at) - new Date(a.at));
}

// ---------- Vouchers (same rules as the old page; the redemption keeps any modules) ----------
export async function checkVoucher(code) {
  const u = me(); if (!u) return { ok: false, msg: "Sign in to use a voucher." };
  const c = code.trim().toUpperCase(); if (!c) return { ok: false, msg: "Enter a voucher code." };
  const snap = await getDocs(query(collection(db(), "vouchers"), where("voucherCodes", "array-contains", c)));
  if (snap.empty) return { ok: false, msg: "We don't recognise that code. Check it and try again." };
  const d = snap.docs[0]; const v = d.data();
  if (v.expiresAt && new Date(v.expiresAt) < new Date()) return { ok: false, msg: `This voucher expired on ${longDate(v.expiresAt)}. Ask whoever gave it to you for a new one.` };
  if (v.status !== "active") return { ok: false, msg: "This voucher is no longer active." };
  if ((v.remainingSeats || 0) <= 0) return { ok: false, msg: "Every place on this voucher has been used." };
  if ((v.redeemedSeats || []).some((s) => s.userId === u.uid)) return { ok: false, msg: "You have already used this voucher." };
  if ((v.redeemedSeats || []).some((s) => s.code === c)) return { ok: false, msg: "This code has already been used." };
  const idx = PLANS.findIndex((p) => p.stored === (v.planName || "Premium"));
  if (idx < 0) return { ok: false, msg: "This voucher is for a plan we no longer offer. Contact support." };
  return { ok: true, id: d.id, code: c, idx, expiresAt: v.expiresAt || null, msg: `Valid: ${PLANS[idx].label}${v.expiresAt ? ` until ${longDate(v.expiresAt)}` : ""}, paid for by the voucher.` };
}

export async function redeemVoucher(v) {
  const u = me(); if (!u) throw new Error("Sign in first.");
  const ref = doc(db(), "vouchers", v.id);
  const snap = await getDoc(ref);
  const data = snap.data() || {};
  if ((data.remainingSeats || 0) <= 0) throw new Error("Every place on this voucher has been used.");
  const p = PLANS[v.idx];
  await addDoc(collection(db(), "voucherRedemptions"), { voucherId: v.id, voucherCode: v.code, userId: u.uid, userEmail: u.email, planName: p.stored, redeemedAt: nowIso() });
  await updateDoc(ref, { remainingSeats: data.remainingSeats - 1, redeemedSeats: [...(data.redeemedSeats || []), { userId: u.uid, userEmail: u.email, code: v.code, redeemedAt: nowIso() }], updatedAt: nowIso() });
  await setDoc(doc(db(), "users", u.uid), { currentSubscription: { plan: p.stored, status: "Success", userType: "smse", amount: 0, cycle: "monthly", source: "voucher", voucherId: v.id, voucherCode: v.code, voucherExpiresAt: v.expiresAt, isTrialPeriod: false, autoRenew: false, cancelAtPeriodEnd: false, lastUpdated: nowIso(), scoreState: { score_status: "active" } } }, { merge: true });
  await record({ kind: "plan", plan: p.stored, cycle: "monthly", amount: 0, source: "voucher", voucherId: v.id, voucherCode: v.code, voucherExpiresAt: v.expiresAt });
}

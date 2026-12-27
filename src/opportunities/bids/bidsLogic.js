/**
 * BIG BIDS logic: what the screens show, worked out from the shared opportunity records (../engine.js), the SME's
 * Universal Profile and My Documents, and the SME's own bids.
 *
 * Agreed 13 Dec 2026 (BIG BIDS design review):
 * - Relevance (does this fit what we do?) and readiness (can we bid as things stand?) are shown apart, each with one
 *   line of reasons. Neither is a chance of winning.
 * - BIG never submits anything. It builds the bid tasks and helps consolidate the tender pack; the SME submits by the
 *   method the tender specifies (portal, email or tender box) and confirms it here.
 * - After the closing date BIG asks for the outcome.
 * - Start and Verified see their top three matches; every match, alerts, bid decisions and My bids come with a
 *   subscription (BIG BIDS module, or the Matchmaking and Growth Suite plans).
 */
import { matchWord, tenderMatch } from "../tenderMatch";
import { matchScore, canBid, daysTo, fmtDate, fmtRand, valueText } from "../engine";

export const PAID_PLANS = ["Standard", "Premium"];
export const hasBids = (sme) => PAID_PLANS.includes(sme.plan) || (sme.modules || []).includes("bids");
export const FREE_PICKS = 3;
/** Matches a free plan sees: every corporate tender posted on BIG, and the first three others (agreed 24 Dec 2026). */
export const freePicks = (matches) => { let others = 0; return matches.filter((a) => a.o.corporate || ++others <= FREE_PICKS); };
/** NGOs see corporate tenders only if they chose "Earn income". */
export const mayBidForCorporates = (profile, isNgo) => !isNgo || profile?.earnsIncome === true;

export const isMatch = (a) => a.relWord === "Strong" || a.relWord === "Good";
const inDays = (d) => (d <= 0 ? "today" : d === 1 ? "tomorrow" : `in ${d} days`);
export const isOpen = (o) => o.type === "tender" && o.status === "published" && (!o.corporate || new Date(o.closing_datetime) > new Date()) && (daysTo(o.closing_datetime) ?? 1) >= 0;
export const visibleTo = (o) => o.audience !== "preferred_suppliers" || o.invited;

const TONE_WORD = (share) => (share >= 0.7 ? ["Strong", "good"] : share >= 0.5 ? ["Good", "info"] : share >= 0.3 ? ["Partial", "info"] : ["Low", "muted"]);

/**
 * Relevance from fit, place and size; readiness from returnables, CIDB grading and a compulsory briefing.
 * A corporate's tender on BIG uses the one match both sides see (tenderMatch.js), so it needs the supplier's profile.
 */
export function assess(o, facts, docStatus, bid, profile) {
  const m = matchScore(o, facts, docStatus);
  const [fitR, whereR, sizeR] = m.reasons;
  const relMax = 80;
  const fitPts = { good: 40, partly: 20, poor: 4, unknown: 16 }[fitR?.[0]] ?? 16;
  const wherePts = { good: 20, partly: 10, poor: 5, unknown: 10 }[whereR?.[0]] ?? 10;
  const sizePts = { good: 20, partly: 10, poor: 3, unknown: 11 }[sizeR?.[0]] ?? 11;
  const profileThin = !facts.offerWords.length;
  // What the work is decides relevance first: a poor fit is low whatever the place or size; a partial fit is at most good.
  const share = (fitPts + wherePts + sizePts) / relMax;
  const fitTone = fitR?.[0];
  const [relWord, relTone] = profileThin ? ["Unknown", "muted"] : fitTone === "poor" ? ["Low", "muted"] : fitTone === "partly" && share >= 0.7 ? ["Good", "info"] : TONE_WORD(share);
  const relWhy = [fitR, whereR, sizeR].filter(Boolean).filter(([t]) => t !== "unknown" || profileThin).map(([, r]) => r).slice(0, 2).join(" ");

  const can = m.can || canBid(o, docStatus);
  const gates = [];
  if (o.cidb_min_grade) {
    const st = docStatus("CIDB Grading Certificate");
    gates.push({ key: "cidb", item: `CIDB grading ${o.cidb_min_grade} or higher`, st: st === "verified" ? "pass" : "fail", note: st === "verified" ? "Grading certificate checked in My Documents" : "Not on file. A joint venture or subcontract with a graded partner can meet it", mandatory: true });
  }
  if (o.briefing_datetime) {
    const attended = !!bid?.briefingAttended;
    const compulsory = o.briefing_required !== false && /compulsory/i.test(o.briefing_location || "compulsory");
    gates.push({ key: "briefing", item: `${compulsory ? "Compulsory" : "Optional"} briefing, ${fmtDate(o.briefing_datetime, false)}`, st: attended ? "pass" : compulsory ? "risk" : "info", note: attended ? "Attended" : `${o.briefing_location || "See the tender pack"}. ${compulsory ? "Missing it disqualifies the bid" : "Worth attending"}`, mandatory: compulsory });
  }
  can.items.filter((i) => !/CIDB/i.test(i.label)).forEach((i) => gates.push({
    key: `doc:${i.label}`, item: i.label, doc: true,
    st: i.status === "verified" ? "pass" : i.status === "checking" ? "risk" : "fail", flagged: i.status === "rejected",
    note: i.status === "verified" ? "Checked in My Documents" : i.status === "checking" ? "Uploaded, being checked" : i.status === "rejected" ? "Uploaded, but it needs attention in My Documents" : "Not in My Documents",
  }));
  const docs = gates.filter((g) => g.doc);
  const ready = docs.filter((g) => g.st !== "fail").length;
  const blocked = gates.some((g) => g.key === "cidb" && g.st === "fail");
  const missing = gates.filter((g) => g.st === "fail").map((g) => g.item);
  const readWord = blocked ? "Not eligible alone" : docs.length ? `${ready} of ${docs.length} ready` : o.corporate ? "No documents asked for" : "Check the tender pack";
  const readTone = blocked ? "bad" : missing.length ? "warn" : "good";
  const readWhy = blocked ? `It needs CIDB ${o.cidb_min_grade}. A partner with that grading could make you eligible.` : missing.length ? `Still to get: ${missing.slice(0, 2).join(", ")}${missing.length > 2 ? ` and ${missing.length - 2} more` : ""}.` : "You hold every listed document.";
  const rank = (fitTone === "poor" ? 0 : share) + (o.invited ? 0.1 : 0);
  if (o.corporate && profile) {
    const match = tenderMatch(o, profile);
    const word = matchWord(match.score);
    return {
      o, m, match, rank: (match.score || 0) / 100 + (o.invited ? 0.1 : 0), relWord: word, relTone: { Strong: "good", Good: "info" }[word] || "muted",
      relWhy: match.reasons.slice(0, 2).map((r) => r.you).join(" "), gates, readWord, readTone, readWhy, blocked, missing, profileThin, partner: blocked || can.partnerCanCover,
    };
  }
  return { o, m, rank, relWord, relTone, relWhy: relWhy || "Matched on what you list in your profile.", gates, readWord, readTone, readWhy, blocked, missing, profileThin, partner: blocked || can.partnerCanCover };
}

/** A short weekly briefing written only from the SME's own matches and documents. */
export function briefing(picks) {
  if (!picks.length) return "";
  const s = [];
  const [a, b, c] = picks;
  const val = (o) => (o.estimated_value_min || o.estimated_value_max ? `, worth ${valueText(o)}` : "");
  s.push(`${a.o.issuer_name.replace(/ \(sample[^)]*\)/, "")} ${a.o.invited ? "has invited you to quote on" : "is asking for"} ${lower(shortTitle(a.o))}${val(a.o)}.`);
  const brief = a.gates.find((g) => g.key === "briefing" && g.st === "risk");
  const gap = a.gates.find((g) => g.doc && g.st === "fail");
  if (brief && gap) s.push(`The briefing on ${fmtDate(a.o.briefing_datetime, false)} is compulsory, and you still need the ${gap.item}.`);
  else if (brief) s.push(`The briefing on ${fmtDate(a.o.briefing_datetime, false)} is compulsory.`);
  else if (gap) s.push(`You still need the ${gap.item}.`);
  const soon = [b, c].filter(Boolean).find((x) => (daysTo(x.o.closing_datetime) ?? 99) <= 7);
  if (soon) s.push(`${shortTitle(soon.o)} closes ${inDays(daysTo(soon.o.closing_datetime))}${soon.missing.length ? ` and still needs the ${soon.missing[0]}` : ""}.`);
  const partner = [b, c].filter(Boolean).find((x) => x.blocked);
  if (partner) s.push(`${shortTitle(partner.o)} needs CIDB ${partner.o.cidb_min_grade}, which a graded partner could bring.`);
  return s.join(" ");
}
// Lower-case the first letter of a phrase, but leave acronyms such as CSD or SBD alone.
const lower = (t) => (!t ? "" : /^[A-Z]{2}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));
export const shortTitle = (o) => (o.title || "").replace(/\s*\(.*?\)\s*/g, " ").split(/,| including /)[0].replace(/\s+/g, " ").trim();

/** Briefings and closing dates in the next 14 days for the tenders shown. */
export function comingUp(list) {
  const out = [];
  list.forEach(({ o }) => {
    const b = daysTo(o.briefing_datetime), c = daysTo(o.closing_datetime);
    if (b != null && b >= 0 && b <= 14) out.push({ id: `${o.id}-b`, at: o.briefing_datetime, what: o.briefing_required ? "Compulsory briefing" : "Briefing", o, tone: "warn" });
    if (c != null && c >= 0 && c <= 14) out.push({ id: `${o.id}-c`, at: o.closing_datetime, what: `Closes at ${new Date(o.closing_datetime).toTimeString().slice(0, 5)}`, o, tone: c <= 4 ? "bad" : "muted" });
  });
  return out.sort((x, y) => new Date(x.at) - new Date(y.at)).slice(0, 4);
}

// ---------- Bid or no-bid ----------
export const DECISION_QUESTIONS = [
  ["capacity", "Do we have the equipment and people free for this work?", "Check Growth Suite capacity and the contract start date"],
  ["margin", "Can we price it at a margin we accept?", "Your usual floor for this kind of work"],
  ["gaps", "Can we close the document gaps before the closing date?", "Some renewals take two weeks or more"],
  ["solo", "Can we do it without a partner?", "A partner changes price, paperwork and the CIDB grading"],
  ["team", "Does the bid team have time before the closing date?", "Count the other bids you are preparing"],
];
export const NO_BID_REASONS = ["Not our kind of work", "Too large for us now", "Too far away", "Margin too low", "Cannot close the gaps in time", "No capacity", "Other"];
export function verdict(answers = {}) {
  const v = Object.values(answers);
  const no = v.filter((x) => x === "No").length, yes = v.filter((x) => x === "Yes").length;
  if (v.length < DECISION_QUESTIONS.length) return ["Answer the five questions", "muted", "Or skip straight to the bid if you have already decided."];
  if (no >= 2) return ["Leaning no-bid", "bad", `${no} of 5 answers are no. A no-bid keeps your team free for better matches, and teaches BIG what to stop showing you.`];
  if (yes >= 3) return ["Worth bidding", "good", `${yes} of 5 answers are yes. Start the bid and the gaps become tasks with owners and dates.`];
  return ["Your call", "warn", "The answers are mixed. If you bid, close the partly answers first."];
}

// ---------- Bid workspace ----------
const daysBefore = (iso, n) => (iso ? new Date(new Date(iso).getTime() - n * 86400000).toISOString() : null);
export const METHOD = {
  big: () => ["Send your price, message and documents here with \"Send my bid\"", ""],
  portal: (o) => ["Upload it on the buyer's portal", o.submission_url],
  email: (o) => ["Email it to the address in the tender", o.submission_email],
  physical: (o) => ["Deliver it by hand to the tender box", o.submission_address],
};
export const howToSubmit = (o) => (METHOD[o.submission_method] ? METHOD[o.submission_method](o) : ["Submit it as the tender document specifies", o.submission_url || o.source_url || ""]);

/** The tasks a bid needs, from its gates and the tender's dates. Owners and done marks are stored per bid. */
export function bidTasks(a) {
  const o = a.o;
  const t = [];
  const brief = a.gates.find((g) => g.key === "briefing");
  if (brief) t.push({ key: "briefing", text: `Attend the ${brief.mandatory ? "compulsory " : ""}briefing and keep the attendance certificate`, why: brief.mandatory ? "Without it the bid is disqualified" : "Hear the buyer's questions first-hand", owner: "Bid lead", due: o.briefing_datetime });
  if (a.blocked) t.push({ key: "partner", text: `Agree a joint venture or subcontract with a CIDB ${o.cidb_min_grade} partner`, why: "Needed to be eligible", owner: "MD", due: daysBefore(o.closing_datetime, 10) });
  a.gates.filter((g) => g.doc && g.st !== "pass").forEach((g) => t.push({ key: g.key, text: g.st === "risk" ? `Confirm the ${g.item} is accepted` : `Get the ${g.item} into My Documents`, why: g.note, owner: "Admin", due: daysBefore(o.closing_datetime, 5) }));
  t.push({ key: "price", text: "Price the bid", why: "Check it against your margin floor before sign-off", owner: "Commercial", due: daysBefore(o.closing_datetime, 3) });
  if ((o.returnables || []).some((r) => /SBD/i.test(r)) || /gov|municip|provincial|soe/.test(o.entity_type || "")) t.push({ key: "sbd", text: "Complete and sign the SBD forms", why: "Directors sign the declarations themselves", owner: "Directors", due: daysBefore(o.closing_datetime, 2) });
  t.push({ key: "pack", text: "Consolidate the tender pack in the order the tender asks", why: "Use the pack list below", owner: "Bid lead", due: daysBefore(o.closing_datetime, 1) });
  const [how] = howToSubmit(o);
  t.push({ key: "submit", text: o.submission_method === "big" ? "Send it here on BIG" : `Submit it yourself: ${lower(how)}`, why: `Before ${fmtDate(o.closing_datetime)}. BIG never submits for you`, owner: "MD", due: o.closing_datetime });
  return t;
}

/** Stored bid in its current shape. Old records from the first tenders page used free-text stages. */
export function normaliseBid(b) {
  if (!b) return null;
  if (b.v === 2) return b;
  const old = { Preparing: "preparing", "Bid or no-bid decided": "preparing", Submitted: "submitted", Won: "won", Lost: "lost", "No-bid": "nobid", "No bid": "nobid" };
  return { v: 2, stage: old[b.stage] || "preparing", started: b.started || new Date().toISOString(), notes: typeof b.decision === "string" ? b.decision : "", answers: {}, done: {}, owners: {} };
}

export const STAGE_COLUMNS = [
  ["deciding", "Deciding", "Saved, not yet decided"],
  ["preparing", "Preparing", "Bid started"],
  ["submitted", "Submitted", "Waiting for the outcome"],
  ["outcome", "Outcome", "Won or lost"],
];

/** A Word-openable pack index: cover details and the documents in the tender's order, with their status. */
export function packIndexHtml(a, company) {
  const o = a.o;
  const [how, where] = howToSubmit(o);
  const rows = a.gates.filter((g) => g.doc).map((g, i) => `<tr><td>${i + 1}</td><td>${esc(g.item)}</td><td>${g.st === "pass" ? "In My Documents, checked" : esc(g.note)}</td></tr>`).join("");
  return `<html><head><meta charset="utf-8"><title>Tender pack index</title></head><body style="font-family:Arial,sans-serif;font-size:11pt">
<h1 style="font-size:16pt">Tender pack: ${esc(o.title)}</h1>
<p><b>Tender number:</b> ${esc(o.tender_number || "Not stated")}<br><b>Buyer:</b> ${esc(o.issuer_name)}<br><b>Bidder:</b> ${esc(company || "Your company")}<br><b>Closes:</b> ${esc(fmtDate(o.closing_datetime))}<br><b>How to submit:</b> ${esc(how)}${where ? `: ${esc(where)}` : ""}</p>
<table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;font-size:10pt"><tr><th>#</th><th>Document</th><th>Status</th></tr>${rows}</table>
<p style="font-size:9pt;color:#555">Prepared with BIG BIDS. Put the documents in this order and check the tender document for anything it adds. BIG Marketplace does not submit bids; the bidder submits this pack by the method above.</p>
</body></html>`;
}
const esc = (x) => String(x ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export { daysTo, fmtDate, fmtRand, valueText };

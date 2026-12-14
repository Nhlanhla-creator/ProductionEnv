/**
 * BIG Events rules (approved prototype, 13 Dec 2026).
 * Relevance is how well an event fits the SME's services, goals, location, format and budget, shown as a word and a
 * percentage. It is never a chance of success. Everything in events is free for now.
 */
import { fmtDate } from "../engine";

export const GOALS = [["customers", "Find customers"], ["funders", "Meet funders"], ["partners", "Find partners"], ["learn", "Learn"], ["speak", "Speak"]];
export const GOAL_LABEL = Object.fromEntries(GOALS);
export const EVENT_TYPES = ["Conference", "Exhibition", "Networking", "Workshop", "Pitch event", "Webinar", "Supplier open day"];
export const TYPE_COLOUR = { Conference: "#5E5A8C", Exhibition: "#8C4A2F", Networking: "#7E4F7A", Workshop: "#5E7D45", "Pitch event": "#7D3C52", Webinar: "#2F7A8C", "Supplier open day": "#2A8077" };
export const BUDGETS = [[1000, "Up to R1,000"], [5000, "Up to R5,000"], [null, "No limit"]];
export const TRAVEL = [["province", "My province only"], ["nearby", "My province and neighbouring provinces"], ["national", "Anywhere in South Africa"]];
export const FORMATS = [["both", "In person and online"], ["in_person", "In person only"], ["online", "Online only"]];
export const DEFAULT_PREFS = { goals: [], budget: 5000, travel: "nearby", format: "both" };

const NEIGHBOURS = {
  "Gauteng": ["Mpumalanga", "Limpopo", "North West", "Free State"],
  "Mpumalanga": ["Gauteng", "Limpopo", "KwaZulu-Natal", "Free State"],
  "Limpopo": ["Gauteng", "Mpumalanga", "North West"],
  "North West": ["Gauteng", "Limpopo", "Free State", "Northern Cape"],
  "Free State": ["Gauteng", "Mpumalanga", "North West", "Northern Cape", "KwaZulu-Natal", "Eastern Cape"],
  "KwaZulu-Natal": ["Mpumalanga", "Free State", "Eastern Cape"],
  "Eastern Cape": ["KwaZulu-Natal", "Free State", "Northern Cape", "Western Cape"],
  "Northern Cape": ["North West", "Free State", "Eastern Cape", "Western Cape"],
  "Western Cape": ["Northern Cape", "Eastern Cape"],
};

const STOP = new Set(["services", "service", "supply", "general", "management", "solutions", "industry", "industrial", "other", "products", "company", "and", "with", "for"]);
const listWords = (ws) => (ws.length < 2 ? ws.join("") : `${ws.slice(0, -1).join(", ")} and ${ws[ws.length - 1]}`);
const toks = (arr) => [...new Set((arr || []).filter(Boolean).flatMap((x) => String(x).toLowerCase().split(/[^a-z0-9]+/)).filter((w) => w.length > 3 && !STOP.has(w)))];

export const isEvent = (o) => o.type === "event" && o.status === "published";
export const endOf = (o) => new Date(o.event_end || o.event_start);
export const isUpcoming = (o, now = Date.now()) => isEvent(o) && !!o.event_start && endOf(o) >= now && !o.cancelled;
export const isPast = (o, now = Date.now()) => isEvent(o) && !!o.event_start && endOf(o) < now;
export const regClosed = (o, now = Date.now()) => !!o.closing_datetime && new Date(o.closing_datetime) < now;
export const costText = (o) => (o.cost_type === "paid" && o.cost_amount ? `R${Number(o.cost_amount).toLocaleString("en-ZA").replace(/ /g, ",")}` : "Free");
export const whereText = (o) => (o.online_in_person === "online" ? "Online" : [o.city, o.province].filter(Boolean).join(", ") || "Place to be confirmed");
export const dayParts = (iso) => { const d = new Date(iso); return { mon: d.toLocaleString("en-ZA", { month: "short" }).toUpperCase(), day: String(d.getDate()) }; };
export const shortDate = (iso) => new Date(iso).toLocaleDateString("en-ZA", { weekday: "short", day: "numeric", month: "short" });
export const dateRange = (o) => {
  if (!o.event_start) return "Date to be confirmed";
  const s = new Date(o.event_start), e = o.event_end ? new Date(o.event_end) : null;
  if (e && e.toDateString() !== s.toDateString()) return `${s.getDate()} to ${fmtDate(o.event_end, false)}`;
  const t = (d) => d.toTimeString().slice(0, 5);
  return `${fmtDate(o.event_start, false)}, ${t(s)}${e ? ` to ${t(e)}` : ""}`;
};

/** Every date an event has, kept apart (event, registration, speaker, exhibitor, early bird). */
export function eventDates(o) {
  return [
    ["Event", dateRange(o), o.event_start],
    o.closing_datetime && [regClosed(o) ? "Registration closed" : "Registration closes", fmtDate(o.closing_datetime, false), o.closing_datetime],
    o.speaker_deadline && ["Speaker applications close", fmtDate(o.speaker_deadline, false), o.speaker_deadline],
    o.exhibitor_deadline && ["Exhibitor bookings close", fmtDate(o.exhibitor_deadline, false), o.exhibitor_deadline],
    o.early_bird_ends && ["Early-bird price ends", fmtDate(o.early_bird_ends, false), o.early_bird_ends],
  ].filter(Boolean);
}

/**
 * Relevance: services 35, goals 25, location 20, format 10, budget 10. Returns the word, the percentage,
 * a one-line reason and any practical blockers (closed, over budget, too far).
 */
export function relevance(o, facts, prefs = DEFAULT_PREFS, sector = []) {
  const p = { ...DEFAULT_PREFS, ...(prefs || {}) };
  const why = [], blockers = [];
  let pts = 0;
  let phrases = [];
  // Services and sector
  const ev = toks([...(o.industries || []), o.title]);
  const mine = [...new Set([...(facts.offerWords || []), ...toks(sector)])];
  const hits = ev.filter((w) => mine.includes(w));
  if (!mine.length) { pts += 12; why.push("Add your services to your profile for sharper picks"); }
  else if (!ev.length) { pts += 20; }
  else {
    const share = Math.min(1, hits.length / Math.min(3, ev.length)); pts += Math.round(35 * share);
    // Name the match in the SME's own phrases ("plant hire"), not single words.
    const offer = [...(facts.offer || []), ...sector].map((x) => String(x).toLowerCase()).filter(Boolean);
    phrases = (o.industries || []).map((x) => x.toLowerCase()).filter((ind) => offer.some((op) => op.includes(ind) || ind.includes(op))).slice(0, 3);
    if (!phrases.length) phrases = hits.slice(0, 3);
    if (phrases.length) why.push(`Fits your ${listWords(phrases)} work`);
  }
  // Goals
  const g = (o.goals || []).filter((x) => (p.goals || []).includes(x));
  if (!p.goals?.length) pts += 12;
  else if (g.length) { pts += Math.round(25 * g.length / p.goals.length); why.push(`Helps you ${g.map((x) => GOAL_LABEL[x].toLowerCase()).join(" and ")}`); }
  // Location against travel range
  const prov = o.province || "", home = facts.province || "";
  const near = home ? [home, ...(NEIGHBOURS[home] || [])] : [];
  const inRange = o.online_in_person === "online" || !prov || p.travel === "national" || (p.travel === "province" ? prov === home : near.includes(prov));
  if (o.online_in_person === "online") { pts += 20; why.push("Online, so no travel"); }
  else if (!home) pts += 10;
  else if (inRange) { pts += 20; if (prov === home) why.push(`In ${prov}, where you operate`); }
  else { pts += 4; blockers.push(`In ${o.city || prov}, outside your travel range`); }
  // Format
  const fmtOk = p.format === "both" || o.online_in_person === "hybrid" || o.online_in_person === p.format;
  if (fmtOk) pts += 10; else blockers.push(p.format === "online" ? "In person only" : "Online only");
  // Budget
  const cost = o.cost_type === "paid" ? Number(o.cost_amount || 0) : 0;
  if (p.budget == null || cost <= p.budget) pts += 10; else blockers.push(`Costs ${costText(o)}, over your budget`);
  if (regClosed(o)) blockers.unshift(`Registration closed on ${fmtDate(o.closing_datetime, false)}`);
  const pct = Math.max(0, Math.min(100, pts));
  const word = pct >= 75 ? "Strong match" : pct >= 55 ? "Good match" : "Worth a look";
  const tone = pct >= 75 ? "good" : pct >= 55 ? "info" : "muted";
  return { pct, word, tone, why: why.length ? `${why.join(". ")}.` : "Outside your usual focus, shown so you can explore.", blockers, hits: phrases, goals: g, local: !!home && prov === home };
}

/** The weekly note: rules-based for now (AI writing comes with the backend round). */
export function weeklyNote(picks, prefs) {
  const top = picks[0];
  if (!top) return "";
  const { o, r } = top;
  const bits = [r.hits.length && `it fits your ${listWords(r.hits)} work`, r.goals.length && `it can help you ${r.goals.map((x) => GOAL_LABEL[x].toLowerCase()).join(" and ")}`, r.local && `it is in ${o.province}, where you operate`].filter(Boolean);
  let out = `Put ${o.title} first${bits.length ? `: ${listWords(bits)}` : ""}.`;
  const speak = (prefs?.goals || []).includes("speak");
  const stage = speak && picks.find((a) => a.o.speaker_deadline && new Date(a.o.speaker_deadline) > Date.now());
  if (stage && stage.o.id === o.id) out += ` Speaker applications close on ${fmtDate(o.speaker_deadline, false)}.`;
  else if (o.closing_datetime && !regClosed(o)) out += ` Registration closes on ${fmtDate(o.closing_datetime, false)}.`;
  if (stage && stage.o.id !== o.id) out += ` If you want a stage, ${stage.o.title} takes speaker applications until ${fmtDate(stage.o.speaker_deadline, false)}.`;
  return out;
}

/** Dates in the next 60 days across the given events, soonest first. */
export function next30(events, now = Date.now()) {
  const lim = now + 60 * 86400000;
  const out = [];
  events.forEach((o) => {
    [[o.closing_datetime, `Register for ${o.title}`], [o.speaker_deadline, `Speaker applications close, ${o.title}`], [o.event_start, o.title]].forEach(([d, what]) => {
      if (d && new Date(d) >= now && new Date(d) <= lim && !(d === o.closing_datetime && regClosed(o, now))) out.push({ at: d, what, id: o.id });
    });
  });
  return out.sort((a, b) => new Date(a.at) - new Date(b.at)).slice(0, 5);
}

/** My events status for one event from the SME's own record. */
export function myStatus(rec = {}, o, now = Date.now()) {
  if (rec.attended === true) return "Attended";
  if (rec.attended === false) return "Did not go";
  if (isPast(o, now) && (rec.registered || rec.interested)) return "Did you go?";
  if (rec.registered) return "Registered";
  if (rec.interested) return "Saved";
  return "";
}

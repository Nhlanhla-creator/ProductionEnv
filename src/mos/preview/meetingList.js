/**
 * The one list of meetings. Two kinds sit in it:
 *  - company meetings, booked with real dates (services/companyMeetings.js), the same ones My Calendar shows;
 *  - the Growth Suite's starting meetings (setup:meetings), which a company keeps, removes or gives a date.
 * Meeting setup, the meeting screens, the calendar and every function page read this list.
 */
import { TIERS, MEETING_SETUP } from "./data";
import { recurrenceLabel, meetingDates } from "../../smses/MyGrowthTools/shared/recurrence";

const READY = [true, true, true, true, true, true, false];
const third = (d, day) => d.getDay() === day && d.getDate() >= 15 && d.getDate() <= 21;
const lastThursday = (d) => { const n = new Date(d); n.setDate(d.getDate() + 7); return d.getDay() === 4 && n.getMonth() !== d.getMonth(); };

/** Which dates the starting meetings fall on. Looked up by name, so lists saved before this still work. */
const WHEN = {
  "Daily production RAP": ["07:30", () => true],
  "Daily maintenance planning": ["07:00", (d) => d.getDay() !== 0],
  "Weekly contract RAP": ["10:00", (d) => d.getDay() === 1],
  "Weekly management scorecard": ["08:00", (d) => d.getDay() === 1],
  "Weekly safety committee": ["14:00", (d) => d.getDay() === 3],
  "Weekly stores and fuel review": ["09:00", (d) => d.getDay() === 5],
  "Monthly executive RAP": ["09:00", (d) => d.getDay() === 2 && d.getDate() <= 7],
  "Monthly finance close": ["14:00", (d) => d.getDate() === 4],
  "Monthly customer meeting": ["10:00", (d) => third(d, 3)],
  "Monthly people review": ["10:00", lastThursday],
  "Monthly compliance and IT review": ["10:00", (d) => third(d, 3)],
  "Quarterly ESG and stakeholder review": ["10:00", (d) => d.getMonth() % 3 === 0 && d.getDate() === 28],
  "Quarterly board and strategy": ["09:00", (d) => d.getMonth() % 3 === 0 && d.getDate() === 21],
};

/** The company's starting meetings: tiered RAPs plus the weekly management scorecard, with their 7Ps. */
export const MEETINGS_DEFAULT = [
  ...TIERS.slice(0, 3),
  { tier: 2, id: "scorecard", name: "Weekly management scorecard", cadence: "Monday 08:00, 60 min", chair: "Managing director", module: null },
  ...TIERS.slice(3),
].map((m, i) => ({ ...m, id: m.id || `m${i}` })).concat([
  { id: "t2f", tier: 2, name: "Weekly stores and fuel review", cadence: "Friday 09:00, 45 min", chair: "Stores officer", module: "supply" },
  { id: "t3f", tier: 3, name: "Monthly finance close", cadence: "Fourth of the month, 2 h", chair: "Financial manager", module: "finance" },
  { id: "t3c", tier: 3, name: "Monthly customer meeting", cadence: "Third Wednesday, 60 min", chair: "Contract manager", module: "commercial" },
  { id: "t3p", tier: 3, name: "Monthly people review", cadence: "Last Thursday, 60 min", chair: "HR manager", module: "people" },
]).map(({ next, open, ...m }) => ({ ...m, ps: (MEETING_SETUP.find((x) => x.name === m.name) || { ps: READY }).ps }));

/** Starting meetings the calendar can place on dates. */
export const onCalendar = (list) => list.filter((m) => !m.companyMeetingId && WHEN[m.name]).map((m) => ({ ...m, time: WHEN[m.name][0], rule: WHEN[m.name][1] }));

const DEPT = { Finance: "finance", Operations: "production", "Human Resources": "people", Marketing: "commercial", Sales: "commercial", "Customer Support": "commercial", "Information Technology": "it", Legal: "legal" };
const CAT = { "Financial Performance": "finance", "Operational Performance": "production", People: "people", "ESG Impact": "esg", "Marketing & Sales": "commercial" };
/** The function a company meeting belongs to; several departments means the whole company. */
export function functionOf(m) {
  if (m.module !== undefined) return m.module;
  const d = [...new Set((m.departments || []).map((x) => DEPT[x]).filter(Boolean))];
  return d.length === 1 ? d[0] : d.length ? null : CAT[m.category || m.department] || null;
}
/** What Meeting setup saves so My Calendar's department and category filters find the meeting. */
const CATEGORY = { finance: ["Financial Performance", "#FF9800", ["Finance"]], commercial: ["Marketing & Sales", "#E91E63", ["Sales"]], people: ["People", "#FF5722", ["Human Resources"]], esg: ["ESG Impact", "#8BC34A", []], legal: ["General", "#607D8B", ["Legal"]], it: ["General", "#607D8B", ["Information Technology"]] };
const categoryOf = (id) => (id ? CATEGORY[id] || ["Operational Performance", "#9C27B0", ["Operations"]] : ["Strategy & Execution", "#2196F3", []]);

export const tierOf = (m) => {
  if (Number.isInteger(m.tier)) return m.tier;
  if (/\bboard\b/i.test(m.title || "")) return 4;
  return { daily: 1, weekdays: 1, weekly: 2, monthly: 3, quarterly: 3 }[m.isRecurring ? m.recurrencePattern : ""] || 2;
};
// Dates are stored as UTC midnight of the chosen day.
const dayOf = (iso) => { const d = new Date(iso); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); };

/** A company meeting in the shape the Growth Suite uses. */
export function fromCompanyMeeting(m, today = new Date()) {
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const ahead = (m.instances || []).filter((i) => i.status !== "cancelled").map((i) => ({ d: dayOf(i.date), time: i.time })).filter((i) => i.d >= from).sort((a, b) => a.d - b.d);
  const time = ahead[0]?.time || m.instances?.[0]?.time || "";
  return {
    id: m.screenId || `gc-${m.id}`, companyMeetingId: m.id, name: m.title || "Company meeting", tier: tierOf(m), module: functionOf(m), chair: m.chair || "Chair not set",
    cadence: [recurrenceLabel(m), time].filter(Boolean).join(", "),
    next: ahead[0] ? ahead[0].d.toLocaleDateString("en-ZA", { weekday: "short", day: "numeric", month: "short" }) : "No date ahead",
    // Purpose to Punctuality come from the meeting itself; Place and Pay-off are ticked in Meeting setup.
    ps: [!!m.purpose, !!m.participants?.length, !!m.agenda, !!m.preparations, !!time, !!m.placeSet, !!m.payoffSet],
  };
}

/** Everything on one day, in time order: company meetings booked for it and starting meetings that fall on it. */
export function meetingsOn(starting, company, day = new Date()) {
  const same = (d) => d.getFullYear() === day.getFullYear() && d.getMonth() === day.getMonth() && d.getDate() === day.getDate();
  return mergeMeetings(starting, company, day).flatMap((m) => {
    if (!m.companyMeetingId) { const w = WHEN[m.name]; return w && w[1](day) ? [{ ...m, time: w[0] }] : []; }
    const i = (company.find((c) => c.id === m.companyMeetingId).instances || []).find((x) => x.status !== "cancelled" && same(dayOf(x.date)));
    return i ? [{ ...m, time: i.time || "" }] : [];
  }).sort((a, b) => a.time.localeCompare(b.time));
}

/** Next date for a starting meeting, for lists. */
export function nextDate(m, today = new Date()) {
  if (m.companyMeetingId) return m.next;
  if (m.tier === 0) return "Every shift";
  const w = WHEN[m.name];
  if (!w) return "No date set";
  for (let i = 0; i < 120; i++) { const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i); if (w[1](d)) return d.toLocaleDateString("en-ZA", { weekday: "short", day: "numeric", month: "short" }); }
  return "No date set";
}
export const hasDate = (m) => !!m.companyMeetingId || m.tier === 0 || !!WHEN[m.name];

/** One list. A company meeting that took over a starting meeting replaces it and keeps its place. */
export function mergeMeetings(starting, company, today) {
  const real = company.map((m) => fromCompanyMeeting(m, today));
  const byId = Object.fromEntries(real.map((m) => [m.id, m]));
  const kept = starting.map((m) => byId[m.id] || m);
  const used = new Set(kept.map((m) => m.id));
  return [...kept, ...real.filter((m) => !used.has(m.id))].sort((a, b) => a.tier - b.tier);
}
export const forFunction = (list, mod) => (!mod ? list : list.filter((t) => t.module === mod.id || t.module === null || (t.alsoFor || []).includes(mod.id)));

const newId = () => (window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
/** A new company meeting, exactly as My Calendar saves one. Throws when the date can't be used. */
export function newCompanyMeeting(f, today = new Date()) {
  const at = new Date().toISOString();
  const instances = meetingDates({ startDate: f.startDate, repeatType: f.repeat, today }).map((d) => ({ instanceId: newId(), date: new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString(), time: f.time, status: "scheduled" }));
  if (!instances.length) throw new Error("Choose a date from today onwards.");
  const [category, color, departments] = categoryOf(f.module);
  return {
    id: newId(), title: f.name.trim(), tier: Number(f.tier), chair: f.chair.trim(), module: f.module || null, ...(f.screenId ? { screenId: f.screenId } : {}),
    category, department: category, categoryColor: color, categoryBg: `${color}20`, departmentColor: color, departmentBg: `${color}20`, departments,
    purpose: f.purpose || "", agenda: "", preparations: "", participants: [], isRecurring: f.repeat !== "none", recurrencePattern: f.repeat === "none" ? null : f.repeat, recurrenceCustom: null,
    instances, createdAt: at, updatedAt: at, highlights: "", lowlights: "", opportunities: "", priorities: "", actions: [],
  };
}

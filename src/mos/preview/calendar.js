/**
 * One calendar for everything: internal Growth Suite meetings (tiered RAPs, coloured by tier), critical events
 * (deadlines such as the WSP or an audit, with reminders), conferences and other events, and meetings with the
 * rest of the BIG ecosystem from matchmaking (funders, customers, suppliers, catalysts, advisors), coloured by who
 * they are with. Used in Review and in My Calendar. Meetings can be added to Outlook or Google Calendar one at a
 * time, or downloaded together as an .ics file.
 */
import React, { useState } from "react";
import { ChevronLeft, ChevronRight, X, Download, CalendarPlus, Lock, Users, RefreshCw, Trash2 } from "lucide-react";
import { T, Card, Pill, ModuleTag } from "./ui";
import { moduleById, SEVEN_PS } from "./data";
import { downloadIcs, googleLink, outlookLink } from "../services/ics";
import { VISIBILITY, getFeedLink } from "../../calendar/calendarStore";

// Ecosystem meetings, coloured by who they are with (cool colours, so they stand apart from the brown internal tiers).
export const EXTERNAL_COLORS = { Investor: "#2A8077", Customer: "#2F7A8C", Supplier: "#5E7D45", Catalyst: "#5E5A8C", Advisor: "#7E4F7A", SME: "#546E7A" };
// Shown in the Growth Suite preview so the colours make sense before any real matchmaking meetings exist.
export const SAMPLE_EXTERNAL = [
  { id: "x1", title: "Asset finance discussion", date: new Date(2026, 11, 15), time: "11:00", with: "Ubuntu Growth Capital", type: "Investor", status: "confirmed", where: "Online", duration: 60, from: "My Opportunities: Funding" },
  { id: "x2", title: "Supplier introduction: tyres", date: new Date(2026, 11, 17), time: "09:30", with: "Mpumalanga Tyre Services", type: "Supplier", status: "confirmed", where: "Witbank", duration: 45, from: "My Requests: Products and services" },
  { id: "x3", title: "Pit 5 tender clarification", date: new Date(2026, 11, 18), time: "14:00", with: "Sable Coal", type: "Customer", status: "pending", where: "Online", duration: 60, from: "My Opportunities: Tenders" },
  { id: "x4", title: "Enterprise development programme check-in", date: new Date(2027, 0, 12), time: "10:00", with: "Innovate SA", type: "Catalyst", status: "confirmed", where: "Online", duration: 60, from: "My Opportunities: Support" },
  { id: "x5", title: "Fundability review", date: new Date(2027, 0, 20), time: "15:00", with: "M. Khumalo, advisor", type: "Advisor", status: "pending", where: "Online", duration: 90, from: "My Requests: Advisors" },
];

// Once-off or yearly deadlines that must not be missed, per function, with a reminder this many days before.
// Dates are set relative to today in the preview so there is always something in view.
const rel = (days) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + days); return d; };
export const SAMPLE_CRITICAL = [
  { id: "ce1", title: "Annual financial audit starts", module: "finance", date: rel(19), remind: 30, note: "Auditors on site for 10 days. Trial balance and fixed asset register ready." },
  { id: "ce2", title: "Provisional tax payment due", module: "finance", date: rel(48), remind: 14, note: "Second provisional payment to SARS." },
  { id: "ce3", title: "CIPC annual return due", module: "legal", date: rel(33), remind: 21, note: "File within 30 business days of the company's anniversary to avoid penalties." },
  { id: "ce4", title: "Water use licence renewal lodged", module: "legal", date: rel(62), remind: 60, note: "Lodge at least 90 days before the licence expires." },
  { id: "ce5", title: "B-BBEE certificate expires", module: "esg", date: rel(75), remind: 45, note: "Book verification six weeks ahead." },
  { id: "ce6", title: "Workplace Skills Plan (WSP) due", module: "people", date: rel(96), remind: 30, note: "Submit the WSP and annual training report to the SETA." },
  { id: "ce7", title: "COIDA return of earnings due", module: "people", date: rel(110), remind: 30, note: "Submit the return of earnings to the Compensation Fund." },
  { id: "ce8", title: "Lifting equipment load tests", module: "engineering", date: rel(26), remind: 14, note: "Cranes and slings certified by a competent person." },
  { id: "ce9", title: "Main contract renewal notice", module: "commercial", date: rel(41), remind: 30, note: "Give written notice of intent to renew." },
  { id: "ce10", title: "Fire equipment service", module: "safety", date: rel(9), remind: 7, note: "Extinguishers and hoses serviced and tagged." },
  { id: "ce11", title: "Diesel supply tender closes", module: "supply", date: rel(55), remind: 14, note: "Evaluate and award before the current contract ends." },
  { id: "ce15", title: "Drill and blast contract: our decision date", module: "legal", date: new Date(2026, 11, 20), remind: 7, note: "Internal cut-off so notice can go out in time. Moving this date does not move the notice deadline." },
  { id: "ce16", title: "Drill and blast contract: last day to give notice", module: "legal", date: new Date(2026, 11, 31), remind: 14, note: "Contract clause 21. Linked to the decision date of 20 December." },
  { id: "ce13", title: "Customer safety audit, Inyanga (Pit 2)", module: "safety", date: new Date(2027, 0, 28), remind: 30, note: "From the safety plan. Close the berm findings first; the SHEQ officer owns preparation." },
  { id: "ce14", title: "Emergency drill: pit evacuation", module: "safety", date: new Date(2027, 1, 4), remind: 14, note: "From the safety plan. Production and Engineering take part." },
  { id: "ce12", title: "Disaster recovery test", module: "it", date: rel(70), remind: 14, note: "Restore last night's backup to a test machine." },
];
// Conferences, training and other events people may need to attend.
export const SAMPLE_OTHER = [
  { id: "oe1", title: "Regional mining suppliers expo", date: rel(58), remind: 21, note: "Stand booked for two days. Sample event." },
  { id: "oe2", title: "SME funding summit", date: rel(23), remind: 14, note: "Managing director and financial manager attending. Sample event." },
  { id: "oe3", title: "Supervisor leadership course", date: rel(37), remind: 7, note: "Four supervisors booked. Sample event." },
];
// Interns (21 Dec 2026): who an intern meets, and their own sample events. Dates are relative so something is always in view.
export const INTERN_EXTERNAL_COLORS = { Host: "#2A8077", Sponsor: "#5E5A8C", University: "#2F7A8C", BIG: "#7E4F7A" };
export const INTERN_SAMPLE_EXTERNAL = [
  { id: "ix1", title: "Interview: marketing intern (short project)", date: rel(4), time: "10:00", with: "Khanyisa Agri Solutions", type: "Host", status: "confirmed", where: "Online", duration: 45, from: "My Matches" },
  { id: "ix2", title: "Placement agreement and stipend check", date: rel(11), time: "14:00", with: "BIG Launch team", type: "BIG", status: "pending", where: "Online", duration: 30, from: "My Matches" },
  { id: "ix3", title: "Sponsored cohort welcome session", date: rel(16), time: "09:00", with: "Sponsor: graduate programme", type: "Sponsor", status: "confirmed", where: "Online", duration: 60, from: "My Matches" },
  { id: "ix4", title: "Work-integrated learning check-in", date: rel(30), time: "11:00", with: "Faculty WIL office", type: "University", status: "pending", where: "Campus", duration: 30, from: "My Profile" },
];
export const INTERN_SAMPLE_CRITICAL = [
  { id: "ic1", title: "Application closes: holiday work, December", date: rel(6), remind: 5, note: "Apply with your CV and transcript. Sample event." },
  { id: "ic2", title: "Upload your academic transcript", date: rel(9), remind: 7, note: "Hosts ask for it before an interview. Sample event." },
  { id: "ic3", title: "Logbook due to your sponsor", date: rel(35), remind: 7, note: "Monthly logbook for sponsored placements. Sample event." },
];
export const INTERN_SAMPLE_OTHER = [
  { id: "io1", title: "BIG Charm School (2.5 days)", date: rel(20), remind: 14, note: "Five tracks, 20 practical lessons, networking lunches and the Charm Challenge. Sample event." },
  { id: "io2", title: "Industry masterclass: careers in mining services", date: rel(13), remind: 7, note: "Online masterclass with practitioners. Sample event." },
  { id: "io3", title: "Campus careers fair", date: rel(27), remind: 7, note: "Meet host SMEs and sponsors. Sample event." },
];
const OTHER_COLOR = "#757575";
const sameDay = (a, b) => a.toDateString() === b.toDateString();

const TIER_COLORS = { 1: "#6D4C41", 2: "#3E2723", 3: "#5F7D95", 4: "#2E7D5B" };
const TIER_NAMES = { 0: "Shift start (every shift)", 1: "Daily", 2: "Weekly", 3: "Monthly and quarterly", 4: "Board" };

// Recurring meetings: weekday 0 = Sunday. `rule` returns true for the dates it meets.
const MEETINGS = [
  { id: "t1p", tier: 1, name: "Daily production RAP", time: "07:30", chair: "Mine overseer", module: "production", rule: (d) => true },
  { id: "t1m", tier: 1, name: "Daily maintenance planning", time: "07:00", chair: "Engineering foreman", module: "engineering", rule: (d) => d.getDay() !== 0 },
  { id: "t2c", tier: 2, name: "Weekly contract RAP", time: "10:00", chair: "Contract manager", module: "commercial", rule: (d) => d.getDay() === 1 },
  { id: "t2s", tier: 2, name: "Weekly safety committee", time: "14:00", chair: "SHEQ officer", module: "safety", rule: (d) => d.getDay() === 3 },
  { id: "t2f", tier: 2, name: "Weekly stores and fuel review", time: "09:00", chair: "Stores officer", module: "supply", rule: (d) => d.getDay() === 5 },
  { id: "t3e", tier: 3, name: "Monthly executive RAP", time: "09:00", chair: "Managing director", module: null, rule: (d) => d.getDay() === 2 && d.getDate() <= 7 },
  { id: "t3f", tier: 3, name: "Monthly finance close", time: "14:00", chair: "Financial manager", module: "finance", rule: (d) => d.getDate() === 4 },
  { id: "t3c", tier: 3, name: "Monthly customer meeting", time: "10:00", chair: "Contract manager", module: "commercial", rule: (d) => d.getDay() === 3 && d.getDate() >= 15 && d.getDate() <= 21 },
  { id: "t3p", tier: 3, name: "Monthly people review", time: "10:00", chair: "HR manager", module: "people", rule: (d) => { const n = new Date(d); n.setDate(d.getDate() + 7); return d.getDay() === 4 && n.getMonth() !== d.getMonth(); } },
  { id: "t3l", tier: 3, name: "Monthly compliance and IT review", time: "10:00", chair: "Company secretary", module: "legal", alsoFor: ["it"], rule: (d) => d.getDay() === 3 && d.getDate() > 14 && d.getDate() <= 21 },
  { id: "t3g", tier: 3, name: "Quarterly ESG and stakeholder review", time: "10:00", chair: "Corporate affairs and ESG lead", module: "esg", rule: (d) => d.getMonth() === 0 && d.getDate() === 28 },
  { id: "t4b", tier: 4, name: "Quarterly board and strategy", time: "09:00", chair: "Board chair", module: null, rule: (d) => d.getMonth() === 0 && d.getDate() === 21 },
];

const TODAY = new Date();
const MONTHS = Array.from({ length: 5 }, (_, i) => { const d = new Date(TODAY.getFullYear(), TODAY.getMonth() - 1 + i, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
const at = (date, time) => { const d = new Date(date); const [h, mm] = String(time || "09:00").split(":").map(Number); d.setHours(h || 9, mm || 0, 0, 0); return d; };
const linkBtn = { display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: "6px 10px", fontSize: 12, fontWeight: 700, color: T.ink, textDecoration: "none", cursor: "pointer" };
const PS_DETAIL = {
  Purpose: "Review last period's results against plan and agree actions",
  Participants: "Chair, module leads, and the people who own the hand-overs",
  Process: "KPIs, highlights and lowlights, actions due, new actions, decisions",
  Preparation: "Pack sent 24 hours before; actions updated with evidence",
  Punctuality: "Starts and ends on time; attendance recorded",
  Place: "Site boardroom, with the pack on the screen",
  "Pay-off": "Clear actions with owners and dates; escalations to the next tier",
};

function AddTo({ ev }) {
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "12px 0" }}>
      <a href={googleLink(ev)} target="_blank" rel="noreferrer" style={linkBtn}><CalendarPlus size={13} aria-hidden="true" /> Add to Google Calendar</a>
      <a href={outlookLink(ev)} target="_blank" rel="noreferrer" style={linkBtn}><CalendarPlus size={13} aria-hidden="true" /> Add to Outlook</a>
      <button onClick={() => downloadIcs([ev], "meeting.ics")} style={linkBtn}><Download size={13} aria-hidden="true" /> .ics file</button>
    </div>
  );
}

function ExternalDetail({ e, onClose }) {
  const c = EXTERNAL_COLORS[e.type] || INTERN_EXTERNAL_COLORS[e.type] || EXTERNAL_COLORS.SME;
  return (
    <div role="dialog" aria-modal="true" aria-label={e.title} onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 1000, display: "flex", justifyContent: "flex-end" }}>
      <aside onClick={(x) => x.stopPropagation()} style={{ width: "min(480px, 100%)", height: "100%", overflowY: "auto", background: "#fff", padding: 22 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
          <div>
            <div style={{ fontSize: 12, color: T.muted }}>{e.date.toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long" })}{e.time ? ` · ${e.time}` : ""}</div>
            <h2 style={{ margin: "4px 0 8px", fontSize: 20, color: T.ink }}>{e.title}</h2>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><Pill color="#fff" bg={c}>{e.from === "My Opportunities" ? "From My Opportunities" : `Ecosystem: ${e.type}`}</Pill>{e.with && <Pill>With {e.with}</Pill>}<Pill>{e.status}</Pill></div>
            {e.from && <div style={{ fontSize: 12, color: T.muted }}>Booked on BIG through {e.from}; it appears here automatically and moves if it is rescheduled there.</div>}
          </div>
          <button onClick={onClose} aria-label="Close" style={{ background: "none", border: "none", cursor: "pointer", alignSelf: "flex-start" }}><X size={20} color={T.muted} aria-hidden="true" /></button>
        </div>
        {e.where && <div style={{ fontSize: 13, color: T.body, marginTop: 12 }}>Where: {e.where}</div>}
        <AddTo ev={{ id: e.id, title: e.with ? `${e.title} with ${e.with}` : e.title, start: at(e.date, e.time), minutes: e.duration, where: e.where }} />
        <div style={{ fontSize: 12, color: T.muted }}>Reschedule or cancel this meeting in My Calendar's meetings list, so the other party is told.</div>
      </aside>
    </div>
  );
}

function EventDetail({ e, onClose, me, onRemove }) {
  const m = e.module ? moduleById(e.module) : null;
  const days = Math.round((e.date - new Date(new Date().toDateString())) / 86400000);
  return (
    <div role="dialog" aria-modal="true" aria-label={e.title} onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 1000, display: "flex", justifyContent: "flex-end" }}>
      <aside onClick={(x) => x.stopPropagation()} style={{ width: "min(480px, 100%)", height: "100%", overflowY: "auto", background: "#fff", padding: 22 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
          <div>
            <div style={{ fontSize: 12, color: T.muted }}>{e.date.toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div>
            <h2 style={{ margin: "4px 0 8px", fontSize: 20, color: T.ink }}>{e.title}</h2>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {m ? <><Pill color="#fff" bg={T.bad}>Critical event</Pill><ModuleTag module={m} /></> : <Pill color="#fff" bg={OTHER_COLOR}>Event</Pill>}
              <Pill>{days > 0 ? `In ${days} days` : days === 0 ? "Today" : `${-days} days ago`}</Pill>
              {e.remind > 0 && <Pill>Reminder {e.remind} days before</Pill>}
              {e.saved && <Pill>{e.visibility === "private" ? "Private" : "Everyone in the company"}</Pill>}
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" style={{ background: "none", border: "none", cursor: "pointer", alignSelf: "flex-start" }}><X size={20} color={T.muted} aria-hidden="true" /></button>
        </div>
        {e.note && <div style={{ fontSize: 13, color: T.body, marginTop: 12 }}>{e.note}</div>}
        {e.where && <div style={{ fontSize: 13, color: T.body, marginTop: 8 }}>Where: {e.where}</div>}
        {e.saved && e.visibility === "private" && <div style={{ fontSize: 13, color: T.body, marginTop: 8 }}>Who can see it: {[e.createdBy === me ? "You" : e.createdByName || "The person who added it", ...e.participantNames, ...e.participantEmails].filter(Boolean).join(", ")}</div>}
        <AddTo ev={{ id: e.id, title: e.title, start: at(e.date, e.time || "08:00"), minutes: e.duration || 60, where: e.where, notes: e.note, alarmDays: e.remind }} />
        {e.saved && me && e.createdBy === me && <button onClick={() => { onRemove(e.id); onClose(); }} style={{ ...linkBtn, color: T.bad }}><Trash2 size={13} aria-hidden="true" /> Delete this event</button>}
      </aside>
    </div>
  );
}

function MeetingDetail({ meeting, date, onClose }) {
  const past = date < TODAY;
  return (
    <div role="dialog" aria-modal="true" aria-label={meeting.name} onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 1000, display: "flex", justifyContent: "flex-end" }}>
      <aside onClick={(e) => e.stopPropagation()} style={{ width: "min(520px, 100%)", height: "100%", overflowY: "auto", background: "#fff", padding: 22 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
          <div>
            <div style={{ fontSize: 12, color: T.muted }}>{date.toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long" })} · {meeting.time}</div>
            <h2 style={{ margin: "4px 0 8px", fontSize: 20, color: T.ink }}>{meeting.name}</h2>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><Pill color="#fff" bg={TIER_COLORS[meeting.tier]}>T{meeting.tier}</Pill><ModuleTag module={moduleById(meeting.module)} /><Pill>Chair: {meeting.chair}</Pill></div>
          </div>
          <button onClick={onClose} aria-label="Close" style={{ background: "none", border: "none", cursor: "pointer", alignSelf: "flex-start" }}><X size={20} color={T.muted} aria-hidden="true" /></button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, margin: "16px 0" }}>
          {(past ? [["Attended", "9 of 10"], ["Started on time", "Yes"], ["Actions agreed", "4"]] : [["Pack", "Due 24 h before"], ["Actions due", "3"], ["Invited", "10 people"]]).map(([k, v]) => (
            <div key={k} style={{ background: "#FCFBF8", border: `1px solid ${T.line}`, borderRadius: 10, padding: 10 }}><div style={{ fontSize: 11, color: T.muted }}>{k}</div><div style={{ fontWeight: 700, color: T.ink }}>{v}</div></div>
          ))}
        </div>
        <AddTo ev={{ id: `${meeting.id}-${date.toISOString().slice(0, 10)}`, title: meeting.name, start: at(date, meeting.time), minutes: meeting.tier >= 3 ? 120 : 60, where: "Site boardroom", notes: `Chair: ${meeting.chair}` }} />
        <div style={{ fontWeight: 700, color: T.ink, marginBottom: 8 }}>The 7Ps</div>
        {SEVEN_PS.map((p) => (
          <div key={p} style={{ display: "grid", gridTemplateColumns: "110px 1fr", gap: 10, padding: "8px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}>
            <strong style={{ color: T.ink }}>{p}</strong><span style={{ color: T.body }}>{PS_DETAIL[p]}</span>
          </div>
        ))}
      </aside>
    </div>
  );
}

function AddEvent({ onAdd, mods, team = [], me }) {
  const [d, setD] = useState({ kind: "critical", title: "", date: "", time: "", module: mods[0]?.id || "legal", remind: 14, visibility: "public", participants: [], emails: "", where: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const inp = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: T.ink };
  const others = team.filter((t) => t.uid !== me);
  const ok = d.title.trim() && d.date && !busy;
  const submit = async (e) => {
    e.preventDefault();
    if (!ok) return;
    const [y, mo, da] = d.date.split("-").map(Number);
    const emails = d.emails.split(/[\s,;]+/).map((x) => x.trim()).filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
    setBusy(true); setErr("");
    try {
      await onAdd({ kind: d.kind, title: d.title.trim(), date: new Date(y, mo - 1, da), time: d.time, module: d.module, remind: d.kind === "meeting" ? 0 : Number(d.remind) || 0, visibility: d.visibility, participants: d.participants, participantEmails: d.visibility === "private" ? emails : [], where: d.where });
      setD({ ...d, title: "", date: "", time: "", participants: [], emails: "", where: "" });
    } catch (x) { setErr("Could not save the event. Please try again."); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 8, background: T.cream, borderRadius: 10, padding: "10px 12px", marginBottom: 10 }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <select aria-label="Kind of event" value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value })} style={inp}><option value="critical">Critical event or deadline</option><option value="meeting">Team meeting</option><option value="other">Conference or other event</option></select>
        <input aria-label="Event" placeholder="e.g. WSP due, audit starts, conference" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} style={{ ...inp, flex: "1 1 200px" }} />
        <input aria-label="Date" type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} style={inp} />
        <input aria-label="Time (optional)" type="time" value={d.time} onChange={(e) => setD({ ...d, time: e.target.value })} style={inp} />
        {d.kind === "critical" && <select aria-label="Function" value={d.module} onChange={(e) => setD({ ...d, module: e.target.value })} style={inp}>{mods.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>}
        {d.kind !== "meeting" && <label style={{ fontSize: 12, color: T.body, display: "inline-flex", gap: 4, alignItems: "center" }}>Remind <input aria-label="Days before to remind" type="number" min="0" value={d.remind} onChange={(e) => setD({ ...d, remind: e.target.value })} style={{ ...inp, width: 56 }} /> days before</label>}
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <input aria-label="Where (optional)" placeholder="Where or meeting link (optional)" value={d.where} onChange={(e) => setD({ ...d, where: e.target.value })} style={{ ...inp, flex: "1 1 220px" }} />
        <div role="radiogroup" aria-label="Who can see it" style={{ display: "inline-flex", gap: 4 }}>
          {Object.entries(VISIBILITY).map(([k, label]) => (
            <button type="button" role="radio" aria-checked={d.visibility === k} key={k} onClick={() => setD({ ...d, visibility: k })} style={{ ...linkBtn, background: d.visibility === k ? T.shale : "#fff", color: d.visibility === k ? "#fff" : T.ink }}>
              {k === "private" ? <Lock size={12} aria-hidden="true" /> : <Users size={12} aria-hidden="true" />} {label}
            </button>
          ))}
        </div>
      </div>
      {d.visibility === "private" && (
        <div style={{ display: "grid", gap: 6 }}>
          <div style={{ fontSize: 12, color: T.muted }}>Only you and the people you tick can see this event on BIG.</div>
          {others.length > 0 ? (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {others.map((t) => { const on = d.participants.includes(t.uid); return (
                <label key={t.uid} style={{ ...linkBtn, fontWeight: 600, background: on ? "#fff" : "transparent", borderColor: on ? T.shale : T.line }}>
                  <input type="checkbox" checked={on} onChange={() => setD({ ...d, participants: on ? d.participants.filter((x) => x !== t.uid) : [...d.participants, t.uid] })} /> {t.name}
                </label>); })}
            </div>
          ) : <div style={{ fontSize: 12, color: T.body }}>No one else is on your company account yet. Add people in Settings, Team.</div>}
          <input aria-label="Email addresses of people outside BIG (optional)" placeholder="People outside BIG: email addresses, separated by commas (optional)" value={d.emails} onChange={(e) => setD({ ...d, emails: e.target.value })} style={inp} />
        </div>
      )}
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <button type="submit" disabled={!ok} style={{ ...linkBtn, background: ok ? T.shale : "#fff", color: ok ? "#fff" : T.muted, cursor: ok ? "pointer" : "not-allowed" }}>{busy ? "Saving..." : "Add to the calendar"}</button>
        {err && <span role="alert" style={{ fontSize: 12, color: T.bad }}>{err}</span>}
      </div>
    </form>
  );
}

function SyncPanel({ me, onClose }) {
  const [link, setLink] = useState(null);
  const [err, setErr] = useState("");
  const load = (reset) => { setErr(""); getFeedLink(me, reset).then(setLink).catch(() => setErr("Could not make your calendar link. Please try again.")); };
  React.useEffect(() => { if (me) load(false); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [me]);
  const box = { background: "#fff", border: `1px solid ${T.line}`, borderRadius: 10, padding: 12, marginBottom: 10, display: "grid", gap: 8 };
  return (
    <div style={box} role="region" aria-label="Sync with Outlook, Google or Apple Calendar">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <strong style={{ color: T.ink }}>Sync with Outlook, Google or Apple Calendar</strong>
        <button onClick={onClose} aria-label="Close" style={{ background: "none", border: "none", cursor: "pointer" }}><X size={16} color={T.muted} aria-hidden="true" /></button>
      </div>
      <div style={{ fontSize: 12, color: T.body }}>Subscribe once and your BIG meetings, company meetings and the events you can see keep appearing in your own calendar. Your calendar app checks for changes every few hours. This link is private to you: anyone with it can see your BIG calendar, so reset it if it is shared by mistake.</div>
      {err && <div role="alert" style={{ fontSize: 12, color: T.bad }}>{err}</div>}
      {link && <>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <a href={link.google} target="_blank" rel="noreferrer" style={linkBtn}><CalendarPlus size={13} aria-hidden="true" /> Google Calendar</a>
          <a href={link.outlookWork} target="_blank" rel="noreferrer" style={linkBtn}><CalendarPlus size={13} aria-hidden="true" /> Outlook (work or school)</a>
          <a href={link.outlook} target="_blank" rel="noreferrer" style={linkBtn}><CalendarPlus size={13} aria-hidden="true" /> Outlook.com</a>
          <a href={link.webcal} style={linkBtn}><CalendarPlus size={13} aria-hidden="true" /> Apple Calendar</a>
        </div>
        <label style={{ fontSize: 12, color: T.muted, display: "grid", gap: 4 }}>Or copy the link into any calendar app
          <input readOnly value={link.https} onFocus={(e) => e.target.select()} style={{ border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 12, color: T.ink, fontFamily: "inherit" }} />
        </label>
        <button onClick={() => load(true)} style={{ ...linkBtn, justifySelf: "start" }}><RefreshCw size={13} aria-hidden="true" /> Reset the link</button>
      </>}
    </div>
  );
}

export default function GovernanceCalendar({ mod, external = [], showInternal = true, title = "Calendar", demo = false, saved = [], governance = [], team = [], me = "", onAdd, onRemove, onOpenMeeting, mods = [], audience = "business" }) {
  const intern = audience === "intern";
  const COLORS = intern ? INTERN_EXTERNAL_COLORS : EXTERNAL_COLORS;
  const [mi, setMi] = useState(1);
  const [open, setOpen] = useState(null);
  const [showDaily, setShowDaily] = useState(false);
  const [layers, setLayers] = useState({ internal: true, critical: true, other: true, external: true });
  const [adding, setAdding] = useState(false);
  const [syncing, setSyncing] = useState(false);
  // Sample events are for demo accounts only; everyone else sees what is saved on BIG.
  const critical = [...(demo ? (intern ? INTERN_SAMPLE_CRITICAL : SAMPLE_CRITICAL) : []), ...saved.filter((x) => x.kind === "critical")];
  const other = [...(demo ? (intern ? INTERN_SAMPLE_OTHER : SAMPLE_OTHER) : []), ...saved.filter((x) => x.kind !== "critical")];
  const crit = !layers.critical ? [] : critical.filter((x) => !mod || x.module === mod.id);
  const oth = !layers.other ? [] : other;
  const gov = !layers.internal || intern ? [] : governance;
  const upcoming = crit.filter((x) => { const days = (x.date - new Date(new Date().toDateString())) / 86400000; return days >= 0 && days <= x.remind; });
  const { y, m } = MONTHS[mi];
  const first = new Date(y, m, 1);
  const days = new Date(y, m + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // Monday first
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => new Date(y, m, i + 1))];
  const visible = !layers.internal || !showInternal || !demo ? [] : MEETINGS.filter((x) => (showDaily || x.tier > 1) && (!mod || x.module === mod.id || x.module === null || (x.alsoFor || []).includes(mod.id)));
  const extAll = demo && external.length === 0 ? (intern ? INTERN_SAMPLE_EXTERNAL : SAMPLE_EXTERNAL) : external;
  const ext = layers.external ? extAll : [];
  // Everything in the next three months, for the .ics download.
  const exportAll = () => {
    const evs = [];
    for (let i = 0; i < 92; i++) {
      const d = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() + i);
      visible.filter((x) => x.rule(d)).forEach((x) => evs.push({ id: `${x.id}-${d.toISOString().slice(0, 10)}`, title: x.name, start: at(d, x.time), minutes: x.tier >= 3 ? 120 : 60, where: "Site boardroom", notes: `Growth Suite RAP. Chair: ${x.chair}` }));
    }
    [...crit, ...oth].filter((e) => e.date >= new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate())).forEach((e) => evs.push({ id: e.id, title: e.title, start: at(e.date, e.time || "08:00"), minutes: e.duration || 60, where: e.where, notes: e.note, alarmDays: e.remind }));
    gov.filter((e) => e.date >= new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate())).forEach((e) => evs.push({ id: e.id, title: e.title, start: at(e.date, e.time), minutes: 60, notes: e.purpose }));
    ext.filter((e) => e.date >= new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate())).forEach((e) => evs.push({ id: e.id, title: e.with ? `${e.title} with ${e.with}` : e.title, start: at(e.date, e.time), minutes: e.duration, where: e.where, notes: e.from === "My Opportunities" ? "From My Opportunities on BIG Marketplace" : `BIG Marketplace meeting (${e.type})` }));
    downloadIcs(evs, "big-calendar.ics", "BIG Marketplace");
  };
  const chip = (on, c) => ({ display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${on ? c : T.line}`, background: on ? `${c}1A` : "#fff", color: on ? T.ink : T.muted, borderRadius: 999, padding: "4px 11px", fontSize: 12, fontWeight: 700, cursor: "pointer" });
  return (
    <Card title={title} aside={intern ? "Interviews and placement meetings by who they are with; deadlines in red; events dashed" : "Internal meetings in browns by tier; ecosystem meetings in cool colours by who they are with"}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
        <button onClick={() => setMi(Math.max(0, mi - 1))} disabled={mi === 0} aria-label="Previous month" style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: 6, cursor: mi === 0 ? "not-allowed" : "pointer", display: "inline-flex" }}><ChevronLeft size={16} aria-hidden="true" /></button>
        <strong style={{ color: T.ink, minWidth: 130, textAlign: "center" }}>{first.toLocaleDateString("en-ZA", { month: "long", year: "numeric" })}</strong>
        <button onClick={() => setMi(Math.min(MONTHS.length - 1, mi + 1))} disabled={mi === MONTHS.length - 1} aria-label="Next month" style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: 6, cursor: mi === MONTHS.length - 1 ? "not-allowed" : "pointer", display: "inline-flex" }}><ChevronRight size={16} aria-hidden="true" /></button>
        {!intern && <button aria-pressed={layers.internal} onClick={() => setLayers({ ...layers, internal: !layers.internal })} style={chip(layers.internal, "#3E2723")}><span style={{ width: 10, height: 10, borderRadius: 3, background: "#3E2723" }} />Company meetings{showInternal && demo ? " and RAPs" : ""} ({new Set(governance.map((g) => g.meetingId)).size})</button>}
        {<button aria-pressed={layers.critical} onClick={() => setLayers({ ...layers, critical: !layers.critical })} style={chip(layers.critical, T.bad)}><span style={{ width: 9, height: 9, transform: "rotate(45deg)", background: T.bad }} />{intern ? "Deadlines" : "Critical events"}</button>}
        <button aria-pressed={layers.other} onClick={() => setLayers({ ...layers, other: !layers.other })} style={chip(layers.other, OTHER_COLOR)}><span style={{ width: 10, height: 10, borderRadius: 3, border: `1.5px dashed ${OTHER_COLOR}` }} />{intern ? "Charm School, masterclasses and events" : "Conferences and other events"}</button>
        <button aria-pressed={layers.external} onClick={() => setLayers({ ...layers, external: !layers.external })} style={chip(layers.external, COLORS[intern ? "Host" : "Investor"])}><span style={{ width: 10, height: 10, borderRadius: 3, background: COLORS[intern ? "Host" : "Investor"] }} />{intern ? "Interviews and placement meetings" : "Ecosystem meetings and opportunity dates"} ({extAll.length})</button>
        {showInternal && layers.internal && <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, color: T.body }}><input type="checkbox" checked={showDaily} onChange={(e) => setShowDaily(e.target.checked)} /> Daily RAPs</label>}
        <span style={{ flex: 1 }} />
        {onAdd && <button onClick={() => setAdding(!adding)} aria-expanded={adding} style={linkBtn}><CalendarPlus size={13} aria-hidden="true" /> Add an event</button>}
        {me && <button onClick={() => setSyncing(!syncing)} aria-expanded={syncing} style={linkBtn}><RefreshCw size={13} aria-hidden="true" /> Sync with Outlook, Google or Apple</button>}
        <button onClick={exportAll} style={linkBtn}><Download size={13} aria-hidden="true" /> Download (.ics)</button>
      </div>
      {syncing && <SyncPanel me={me} onClose={() => setSyncing(false)} />}
      {adding && <AddEvent mods={mods} team={team} me={me} onAdd={async (x) => { await onAdd(x); setAdding(false); }} />}
      {upcoming.length > 0 && <div role="status" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", background: T.badSoft, borderRadius: 10, padding: "8px 12px", marginBottom: 10, fontSize: 13, color: T.ink }}>
        <strong style={{ color: T.bad }}>Reminders:</strong>
        {upcoming.sort((a, b) => a.date - b.date).map((x) => <button key={x.id} onClick={() => setOpen({ ev: x })} style={{ border: `1px solid ${T.bad}`, background: "#fff", borderRadius: 999, padding: "2px 10px", fontSize: 12, cursor: "pointer", color: T.ink }}>{x.title}, {x.date.toLocaleDateString("en-ZA", { day: "numeric", month: "short" })}</button>)}
      </div>}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 11, color: T.muted, marginBottom: 10 }}>
        {showInternal && demo && [1, 2, 3, 4].map((t) => <span key={t} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: TIER_COLORS[t] }} />T{t} {TIER_NAMES[t]}</span>)}
        {Object.entries(COLORS).map(([k, c]) => <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 5, background: c }} />{k}</span>)}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4 }}>
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} style={{ fontSize: 11, color: T.muted, textAlign: "center", padding: 4 }}>{d}</div>)}
        {cells.map((d, i) => {
          if (!d) return <div key={`e${i}`} />;
          const items = visible.filter((x) => x.rule(d));
          const govs = gov.filter((e) => sameDay(e.date, d));
          const exts = ext.filter((e) => sameDay(e.date, d));
          const crits = crit.filter((e) => sameDay(e.date, d));
          const oths = oth.filter((e) => sameDay(e.date, d));
          const isToday = sameDay(d, TODAY);
          return (
            <div key={d.toISOString()} style={{ minHeight: 92, border: `1px solid ${isToday ? T.shale : T.line}`, borderRadius: 8, padding: 4, background: isToday ? "#FCFBF8" : "#fff" }}>
              <div style={{ fontSize: 11, fontWeight: isToday ? 700 : 500, color: isToday ? T.shale : T.muted, marginBottom: 3 }}>{d.getDate()}{isToday ? " · today" : ""}</div>
              {items.map((x) => (
                <button key={x.id} onClick={() => setOpen({ meeting: x, date: d })} title={`${x.time} ${x.name}`} style={{ display: "block", width: "100%", textAlign: "left", border: "none", borderRadius: 5, padding: "2px 5px", marginBottom: 2, background: TIER_COLORS[x.tier], color: "#fff", fontSize: 10.5, cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {x.time} {x.name}
                </button>
              ))}
              {govs.map((e) => (
                <button key={e.id} onClick={() => onOpenMeeting && onOpenMeeting(e.meetingId)} title={`${e.time} ${e.title}${e.category ? ` (${e.category})` : ""}`} style={{ display: "block", width: "100%", textAlign: "left", border: "none", borderLeft: `3px solid ${e.color}`, borderRadius: 5, padding: "2px 5px", marginBottom: 2, background: "#3E2723", color: "#fff", fontSize: 10.5, cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {e.time} {e.title}
                </button>
              ))}
              {crits.map((e) => (
                <button key={e.id} onClick={() => setOpen({ ev: e })} title={`Critical: ${e.title}`} style={{ display: "block", width: "100%", textAlign: "left", border: "none", borderLeft: `3px solid ${T.bad}`, borderRadius: 4, padding: "2px 5px", marginBottom: 2, background: T.badSoft, color: T.ink, fontSize: 10.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  ◆ {e.title}
                </button>
              ))}
              {oths.map((e) => (
                <button key={e.id} onClick={() => setOpen({ ev: e })} title={e.title} style={{ display: "block", width: "100%", textAlign: "left", border: `1.5px dashed ${OTHER_COLOR}`, borderRadius: 5, padding: "1px 5px", marginBottom: 2, background: "#fff", color: T.ink, fontSize: 10.5, cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {e.visibility === "private" && <Lock size={9} aria-label="Private" style={{ marginRight: 3 }} />}{e.time ? `${e.time} ` : ""}{e.title}
                </button>
              ))}
              {exts.map((e) => (
                <button key={e.id} onClick={() => setOpen({ ext: e })} title={`${e.time} ${e.title}${e.with ? ` with ${e.with}` : ""}`} style={{ display: "block", width: "100%", textAlign: "left", border: `1.5px solid ${COLORS[e.type] || EXTERNAL_COLORS.SME}`, borderRadius: 999, padding: "1px 6px", marginBottom: 2, background: `${COLORS[e.type] || EXTERNAL_COLORS.SME}1F`, color: T.ink, fontSize: 10.5, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {e.time} {e.with || e.title}
                </button>
              ))}
            </div>
          );
        })}
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 10 }}>{intern ? "Interviews and placement meetings come from My Matches. Deadlines are application, document and logbook dates, with a reminder before each. Charm School, masterclasses and other events show when you register. Use Sync to keep everything in Outlook, Google or Apple Calendar. Private events are seen only by you and the people you chose." : <>{showInternal && demo ? "Shift starts (T0) happen every shift and are not shown. " : ""}Company meetings are set up in My Calendar, under Company meetings and actions. Critical events are deadlines that come once a year or once off, with a reminder before each. Ecosystem meetings come from matchmaking in My Calendar; tender, event and funding dates come from what you follow or save on My Opportunities. Use Sync to keep everything in Outlook, Google or Apple Calendar, or add one meeting at a time from its details. Private events are seen only by the person who added them and the people they chose.</>}</div>
      {open && open.meeting && <MeetingDetail meeting={open.meeting} date={open.date} onClose={() => setOpen(null)} />}
      {open && open.ext && <ExternalDetail e={open.ext} onClose={() => setOpen(null)} />}
      {open && open.ev && <EventDetail e={open.ev} me={me} onRemove={onRemove} onClose={() => setOpen(null)} />}
    </Card>
  );
}

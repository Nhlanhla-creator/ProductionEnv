/**
 * Governance calendar: every tiered RAP on a month view, coloured by tier.
 * Click a meeting to see its 7Ps, pack status and open actions. Sample data only.
 */
import React, { useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { T, Card, Pill, ModuleTag } from "./ui";
import { moduleById, SEVEN_PS } from "./data";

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
  { id: "t3c", tier: 3, name: "Monthly client meeting", time: "10:00", chair: "Contract manager", module: "commercial", rule: (d) => d.getDay() === 4 && d.getDate() > 7 && d.getDate() <= 14 },
  { id: "t3p", tier: 3, name: "Monthly people review", time: "10:00", chair: "HR manager", module: "people", rule: (d) => { const n = new Date(d); n.setDate(d.getDate() + 7); return d.getDay() === 4 && n.getMonth() !== d.getMonth(); } },
  { id: "t3l", tier: 3, name: "Monthly compliance and IT review", time: "10:00", chair: "Company secretary", module: "legal", alsoFor: ["it"], rule: (d) => d.getDay() === 3 && d.getDate() > 14 && d.getDate() <= 21 },
  { id: "t3g", tier: 3, name: "Quarterly ESG and stakeholder review", time: "10:00", chair: "Corporate affairs and ESG lead", module: "esg", rule: (d) => d.getMonth() === 0 && d.getDate() === 28 },
  { id: "t4b", tier: 4, name: "Quarterly board and strategy", time: "09:00", chair: "Board chair", module: null, rule: (d) => d.getMonth() === 0 && d.getDate() === 21 },
];

const MONTHS = [{ y: 2026, m: 11 }, { y: 2027, m: 0 }, { y: 2027, m: 1 }];
const TODAY = new Date(2026, 11, 10);
const PS_DETAIL = {
  Purpose: "Review last period's results against plan and agree actions",
  Participants: "Chair, module leads, and the people who own the hand-overs",
  Process: "KPIs, highlights and lowlights, actions due, new actions, decisions",
  Preparation: "Pack sent 24 hours before; actions updated with evidence",
  Punctuality: "Starts and ends on time; attendance recorded",
  Place: "Site boardroom, with the pack on the screen",
  "Pay-off": "Clear actions with owners and dates; escalations to the next tier",
};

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

export default function GovernanceCalendar({ mod }) {
  const [mi, setMi] = useState(0);
  const [open, setOpen] = useState(null);
  const [showDaily, setShowDaily] = useState(false);
  const { y, m } = MONTHS[mi];
  const first = new Date(y, m, 1);
  const days = new Date(y, m + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // Monday first
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => new Date(y, m, i + 1))];
  const visible = MEETINGS.filter((x) => (showDaily || x.tier > 1) && (!mod || x.module === mod.id || x.module === null || (x.alsoFor || []).includes(mod.id)));
  return (
    <Card title="Governance calendar" aside="Every RAP, coloured by tier. Click a meeting for its 7Ps.">
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
        <button onClick={() => setMi(Math.max(0, mi - 1))} disabled={mi === 0} aria-label="Previous month" style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: 6, cursor: mi === 0 ? "not-allowed" : "pointer", display: "inline-flex" }}><ChevronLeft size={16} aria-hidden="true" /></button>
        <strong style={{ color: T.ink, minWidth: 130, textAlign: "center" }}>{first.toLocaleDateString("en-ZA", { month: "long", year: "numeric" })}</strong>
        <button onClick={() => setMi(Math.min(MONTHS.length - 1, mi + 1))} disabled={mi === MONTHS.length - 1} aria-label="Next month" style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: 6, cursor: mi === MONTHS.length - 1 ? "not-allowed" : "pointer", display: "inline-flex" }}><ChevronRight size={16} aria-hidden="true" /></button>
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, color: T.body, marginLeft: 8 }}>
          <input type="checkbox" checked={showDaily} onChange={(e) => setShowDaily(e.target.checked)} /> Show daily RAPs
        </label>
        <div style={{ marginLeft: "auto", display: "flex", gap: 10, flexWrap: "wrap", fontSize: 12, color: T.muted }}>
          {[1, 2, 3, 4].map((t) => <span key={t} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: TIER_COLORS[t] }} />T{t} {TIER_NAMES[t]}</span>)}
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4 }}>
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} style={{ fontSize: 11, color: T.muted, textAlign: "center", padding: 4 }}>{d}</div>)}
        {cells.map((d, i) => {
          if (!d) return <div key={`e${i}`} />;
          const items = visible.filter((x) => x.rule(d));
          const isToday = d.toDateString() === TODAY.toDateString();
          return (
            <div key={d.toISOString()} style={{ minHeight: 92, border: `1px solid ${isToday ? T.shale : T.line}`, borderRadius: 8, padding: 4, background: isToday ? "#FCFBF8" : "#fff" }}>
              <div style={{ fontSize: 11, fontWeight: isToday ? 700 : 500, color: isToday ? T.shale : T.muted, marginBottom: 3 }}>{d.getDate()}{isToday ? " · today" : ""}</div>
              {items.map((x) => (
                <button key={x.id} onClick={() => setOpen({ meeting: x, date: d })} title={`${x.time} ${x.name}`} style={{ display: "block", width: "100%", textAlign: "left", border: "none", borderRadius: 5, padding: "2px 5px", marginBottom: 2, background: TIER_COLORS[x.tier], color: "#fff", fontSize: 10.5, cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {x.time} {x.name}
                </button>
              ))}
            </div>
          );
        })}
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 10 }}>Shift starts (T0) happen every shift and are not shown. Meetings come from Setup, Meetings; changes there show here.</div>
      {open && <MeetingDetail meeting={open.meeting} date={open.date} onClose={() => setOpen(null)} />}
    </Card>
  );
}

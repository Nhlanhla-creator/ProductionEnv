/**
 * Diagnostic deep dive. At a glance shows the baseline against current health; here the diagnostic team
 * (BIG Consulting or the client's own consultants) writes up each function: the gaps, what went wrong,
 * what to do about it, the evidence behind it and who signed it off. The full diagnostic report sits
 * beside it.
 */
import React, { useState } from "react";
import { Plus, X, Pencil, Check, Search, Wrench, Lightbulb } from "lucide-react";
import { T, Card, Pill, Icon, ViewSwitch, KpiCard, tint, rands } from "./ui";
import { MODULES, moduleById, HEALTH_CATS, HEALTH_PEERS, KPIS, DIAGNOSTIC } from "./data";
import BaselinePage from "./baseline";
import { MaturityCurve } from "./maturity";

// Sample write-ups per function. [gaps, what went wrong, what we can do, evidence, confidence, status]
export const FINDINGS = {
  finance: [["Margin 11.8% against 16% at baseline", "Debtors at 58 days against 30 in the contract", "No cost per tonne by pit"],
    ["Fuel and parts costs rose faster than the rate review allowed", "Client delays were not claimed, so revenue was lost", "Invoices waited for month-end measurement"],
    ["Weekly cost per tonne by pit, reviewed at the contract RAP", "Agree a payment-terms plan with the client", "Claim every client delay within 7 days"],
    "Management accounts FY2025 and FY2026, debtors age analysis, 6 interviews", "High", "Signed off"],
  commercial: [["One client brings 100% of revenue", "Client scorecard 3.6 of 5", "No bids submitted in 18 months"],
    ["The team is fully absorbed by the current contract", "SLA misses were not explained to the client in time"],
    ["Monthly SLA scorecard shared before the client meeting", "Build a small bid team and templates", "Target a second coal client by 2028"],
    "Contract, SLA scorecards, client interview", "Medium", "Signed off"],
  production: [["Tonnes 8% below plan", "Night shift loads 18% fewer trucks an hour", "Hot-seat changes take 14 minutes"],
    ["Excavators wait for trucks when the fleet is down", "Night shift is short of relief operators", "Shift change happens at the workshop, far from the face"],
    ["Hot-seat bays at the pit", "Bench and ramp standards agreed with the client", "Relief operator pool for night shift"],
    "12 months of weighbridge and cycle data, 3 shift observations", "High", "Signed off"],
  engineering: [["Availability 82% against 88%", "MTBF on haul trucks falling", "PM adherence 81%"],
    ["Repeat failures on the same components", "Parts ordered only when trucks break", "Services not booked into the line-up"],
    ["Root-cause reviews on every repeat failure", "Critical spares list agreed with Supply", "Book every service in the weekly line-up"],
    "Telematics hours, work orders, downtime codes, workshop interview", "High", "Signed off"],
  supply: [["Three stock-outs a week on critical spares", "Supplier on-time delivery 80%"],
    ["No agreed critical spares list", "Stores counts are manual and weekly"],
    ["Hold critical spares for the haul fleet", "Monthly supplier scorecard", "Tablet stock counts"],
    "Purchase orders, stores register, supplier interviews", "Medium", "Validated"],
  safety: [["Leading safety work below target", "Near misses closed slowly"],
    ["Supervisors spend task-observation time on paperwork"],
    ["Observation app on every supervisor's phone", "Near-miss review in the daily RAP"],
    "Incident register, observation records, site walk", "High", "Signed off"],
  people: [["Turnover 14% against 8%", "Six vacancies", "Training compliance 82%"],
    ["Night-shift pay and transport make roles hard to fill", "No succession plan for critical roles"],
    ["Stay interviews for supervisors", "Relief operator training", "Succession plan for critical roles"],
    "Payroll, training records, exit interviews", "Medium", "Validated"],
  esg: [["Emissions 2.6 kg CO2e a tonne", "B-BBEE Level 3"],
    ["Trucks idle during shift changes and queues", "Preferential procurement not tracked monthly"],
    ["Idle-time limits on all trucks", "Track preferential procurement monthly", "B-BBEE Level 2 plan"],
    "Fuel issues, B-BBEE scorecard, SLP report", "Medium", "Draft"],
  legal: [["Four permits expiring within 90 days", "Actions slip at the RAPs"],
    ["No obligations register with reminders", "Actions are closed without evidence"],
    ["Obligations register with 90-day alerts", "Close actions only with evidence"],
    "Permits, contracts, RAP minutes", "Medium", "Validated"],
  it: [["Not scored at baseline: no monitoring feed"],
    ["Shift data arrives late from paper tally sheets"],
    ["Tablet capture at both pits", "Connect the system monitoring feed"],
    "IT interview only", "Low", "Draft"],
};
const STATUS = { Draft: [T.body, "#EEEEEE"], Validated: [T.warn, T.warnSoft], "Signed off": [T.good, T.goodSoft] };
const CONF = { High: T.good, Medium: T.warn, Low: T.bad };
const COLS = [
  { key: 0, label: "The gaps", sub: "What the numbers show against target and peers", icon: Search, color: "#2F7A8C" },
  { key: 1, label: "What went wrong", sub: "Root causes, tested with evidence", icon: Wrench, color: "#B0683A" },
  { key: 2, label: "What we can do", sub: "Recommendations, prioritised", icon: Lightbulb, color: "#2A8077" },
];

function EditableList({ items, setItems, color }) {
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState("");
  return (
    <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 6 }}>
      {items.map((x, i) => (
        <li key={i} style={{ display: "grid", gridTemplateColumns: "8px 1fr auto", gap: 8, alignItems: "start", fontSize: 13, color: T.ink, lineHeight: 1.45 }}>
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: color, marginTop: 6 }} />
          {editing === i ? (
            <form onSubmit={(e) => { e.preventDefault(); setItems(items.map((y, n) => (n === i ? draft.trim() || y : y))); setEditing(null); }} style={{ display: "flex", gap: 4 }}>
              <textarea aria-label="Edit point" autoFocus rows={2} value={draft} onChange={(e) => setDraft(e.target.value)} style={{ flex: 1, border: `1px solid ${T.line}`, borderRadius: 6, padding: 6, fontSize: 13, fontFamily: "inherit" }} />
              <button type="submit" aria-label="Save" style={{ border: "none", background: color, color: "#fff", borderRadius: 6, cursor: "pointer", padding: "0 8px" }}><Check size={14} aria-hidden="true" /></button>
            </form>
          ) : <span>{x}</span>}
          {editing !== i && (
            <span style={{ display: "flex", gap: 2 }}>
              <button aria-label="Edit" onClick={() => { setEditing(i); setDraft(x); }} style={{ border: "none", background: "none", cursor: "pointer", color: T.muted, padding: 2 }}><Pencil size={13} aria-hidden="true" /></button>
              <button aria-label="Remove" onClick={() => setItems(items.filter((_, n) => n !== i))} style={{ border: "none", background: "none", cursor: "pointer", color: T.muted, padding: 2 }}><X size={13} aria-hidden="true" /></button>
            </span>
          )}
        </li>
      ))}
      <li>
        <button onClick={() => { setItems([...items, "New point"]); setEditing(items.length); setDraft("New point"); }} style={{ display: "inline-flex", alignItems: "center", gap: 4, border: `1px dashed ${color}`, background: "#fff", color, borderRadius: 7, padding: "3px 9px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}><Plus size={13} aria-hidden="true" /> Add</button>
      </li>
    </ul>
  );
}

function FunctionDeepDive({ moduleId, notes, setNotes, go }) {
  const m = moduleById(moduleId);
  const hc = HEALTH_CATS.find((c) => c.module === moduleId);
  const f = notes[moduleId];
  const set = (k) => (v) => setNotes({ ...notes, [moduleId]: f.map((x, i) => (i === k ? v : x)) });
  const kpis = KPIS.filter((k) => k.module === moduleId).slice(0, 4);
  const causes = DIAGNOSTIC.causes.filter((c) => c.module === moduleId);
  const roadmap = DIAGNOSTIC.roadmap.filter((r) => r.module === moduleId);
  const [sfg, sbg] = STATUS[f[5]];
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <section style={{ background: `linear-gradient(110deg, ${tint(m.color, "22")}, #fff 70%)`, border: `1px solid ${T.line}`, borderLeft: `6px solid ${m.color}`, borderRadius: 14, padding: 16, display: "grid", gridTemplateColumns: "auto minmax(0, 1fr) auto", gap: 16, alignItems: "center" }}>
        <span style={{ width: 48, height: 48, borderRadius: 12, background: m.color, display: "grid", placeItems: "center" }}><Icon name={m.icon} size={24} color="#fff" /></span>
        <div>
          <div style={{ fontSize: 20, fontWeight: 800, color: T.ink }}>{m.label}: diagnostic findings</div>
          <div style={{ fontSize: 13, color: T.body }}>Health area: {hc.area}. Evidence: {f[3]}.</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
            <Pill color={CONF[f[4]]} bg={tint(CONF[f[4]], "1A")}>{f[4]} confidence</Pill>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: T.muted }}>Status
              <select value={f[5]} onChange={(e) => set(5)(e.target.value)} style={{ border: `1px solid ${T.line}`, borderRadius: 7, padding: "3px 6px", fontSize: 12, color: sfg, background: sbg, fontWeight: 700 }}>
                {Object.keys(STATUS).map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
          </div>
        </div>
        <div style={{ display: "flex", gap: 14, textAlign: "center" }}>
          {[["Baseline", hc.base], ["Now", hc.now], ["Market", HEALTH_PEERS[hc.area]]].map(([l, v]) => (
            <div key={l}><div style={{ fontSize: 26, fontWeight: 800, color: v == null ? T.muted : l === "Now" ? (v >= 75 ? T.good : v >= 50 ? T.warn : T.bad) : T.ink }}>{v ?? "–"}</div><div style={{ fontSize: 11, color: T.muted }}>{l}</div></div>
          ))}
        </div>
      </section>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
        {COLS.map((c) => {
          const I = c.icon;
          return (
            <div key={c.key} style={{ background: "#fff", border: `1px solid ${T.line}`, borderTop: `4px solid ${c.color}`, borderRadius: 12, padding: 14, display: "grid", gap: 10, alignContent: "start" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ width: 30, height: 30, borderRadius: 9, background: tint(c.color, "1F"), display: "grid", placeItems: "center" }}><I size={16} color={c.color} aria-hidden="true" /></span>
                <div><div style={{ fontWeight: 800, color: c.color, fontSize: 14 }}>{c.label}</div><div style={{ fontSize: 11, color: T.muted }}>{c.sub}</div></div>
              </div>
              <EditableList items={f[c.key]} setItems={set(c.key)} color={c.color} />
            </div>
          );
        })}
      </div>
      {kpis.length > 0 && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>{kpis.map((k) => <KpiCard key={k.id} k={k} />)}</div>}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 14 }}>
        <Card title="Causes this function owns" aside="From the root-cause system view">
          {causes.length ? <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: T.ink, lineHeight: 1.7 }}>{causes.map((c) => <li key={c.id}>{c.text}</li>)}</ul> : <div style={{ fontSize: 13, color: T.muted }}>No company-level root cause sits with {m.label}.</div>}
        </Card>
        <Card title="On the improvement roadmap" aside="Priorities from the diagnostic">
          {roadmap.length ? roadmap.map((r) => <div key={r.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}><span style={{ color: T.ink }}>{r.title}</span><strong style={{ color: T.ink, whiteSpace: "nowrap" }}>{rands(r.value * 1e6)}</strong></div>)
            : <div style={{ fontSize: 13, color: T.muted }}>Nothing on the roadmap yet. Turn a recommendation into an idea in Continuous improvement.</div>}
          <button onClick={() => go("/mos/improvement", moduleId)} style={{ marginTop: 10, border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer", color: T.ink }}>Open {m.short || m.label} ideas</button>
        </Card>
      </div>
    </div>
  );
}

export default function DiagnosticPage({ mod, go }) {
  const [view, setView] = useState(mod ? "functions" : "report");
  const [pick, setPick] = useState(mod ? mod.id : "finance");
  const [notes, setNotes] = useState(FINDINGS);
  const current = mod ? mod.id : pick;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <ViewSwitch views={[{ id: "report", label: "Diagnostic report" }, { id: "maturity", label: "Maturity curve" }, { id: "functions", label: "Deep dive by function" }]} active={view} onPick={setView} />
      {view === "report" && <BaselinePage mod={mod} go={go} />}
      {view === "maturity" && <MaturityCurve mod={mod} />}
      {view === "functions" && (
        <div style={{ display: "grid", gridTemplateColumns: mod ? "minmax(0, 1fr)" : "220px minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
          {!mod && (
            <nav aria-label="Functions" style={{ background: "#fff", border: `1px solid ${T.line}`, borderRadius: 14, padding: 8, display: "grid", gap: 2, position: "sticky", top: 12 }}>
              {MODULES.map((m) => {
                const on = m.id === current; const st = notes[m.id][5]; const hc = HEALTH_CATS.find((c) => c.module === m.id);
                return (
                  <button key={m.id} onClick={() => setPick(m.id)} aria-current={on ? "true" : undefined} style={{ all: "unset", cursor: "pointer", display: "grid", gridTemplateColumns: "10px 1fr auto", gap: 8, alignItems: "center", padding: "8px 10px", borderRadius: 9, background: on ? tint(m.color, "18") : "transparent" }}>
                    <span style={{ width: 10, height: 10, borderRadius: 3, background: m.color }} />
                    <span style={{ fontSize: 13, fontWeight: on ? 800 : 600, color: T.ink }}>{m.short || m.label}<span style={{ display: "block", fontSize: 11, fontWeight: 500, color: T.muted }}>{hc.base ?? "–"} → {hc.now ?? "–"}</span></span>
                    <span title={st} style={{ width: 9, height: 9, borderRadius: "50%", background: STATUS[st][0] }} />
                  </button>
                );
              })}
              <div style={{ fontSize: 11, color: T.muted, padding: "8px 10px 4px" }}>Dot: draft, validated or signed off.</div>
            </nav>
          )}
          <FunctionDeepDive key={current} moduleId={current} notes={notes} setNotes={setNotes} go={go} />
        </div>
      )}
    </div>
  );
}

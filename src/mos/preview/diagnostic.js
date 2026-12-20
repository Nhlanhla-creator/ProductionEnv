/**
 * Diagnostic deep dive. At a glance shows the baseline against current health; here the diagnostic team
 * (BIG Consulting or the client's own consultants) writes up each function: the gaps, what went wrong,
 * what to do about it, the evidence behind it and who signed it off. The full diagnostic report sits
 * beside it.
 */
import React, { useState } from "react";
import { Plus, X, Pencil, Check, Search, Wrench, Lightbulb, Sparkles, UserCheck } from "lucide-react";
import { T, Card, Pill, Icon, ViewSwitch, KpiCard, tint, rands, PALETTE as P } from "./ui";
import { MODULES, moduleById, HEALTH_CATS, HEALTH_PEERS, KPIS, DIAGNOSTIC } from "./data";
import BaselinePage from "./baseline";
import { MaturityCurve } from "./maturity";
import { useSession } from "./session";

// Sample write-ups per function. [gaps, what went wrong, what we can do, evidence, confidence, status]
export const FINDINGS = {
  finance: [["Margin 11.8% against 16% at baseline", "Debtors at 58 days against 30 in the contract", "No cost per tonne by pit"],
    ["Fuel and parts costs rose faster than the rate review allowed", "Customer delays were not claimed, so revenue was lost", "Invoices waited for month-end measurement"],
    ["Weekly cost per tonne by pit, reviewed at the contract RAP", "Agree a payment-terms plan with the customer", "Claim every customer delay within 7 days"],
    "Management accounts FY2025 and FY2026, debtors age analysis, 6 interviews", "High", "Signed off"],
  commercial: [["One customer brings 97% of revenue (two Inyanga contracts)", "Customer scorecard 3.6 of 5", "No bids submitted in 18 months"],
    ["The team is fully absorbed by the current contract", "SLA misses were not explained to the customer in time"],
    ["Monthly SLA scorecard shared before the customer meeting", "Build a small bid team and templates", "Target a second coal customer by 2028"],
    "Contract, SLA scorecards, customer interview", "Medium", "Signed off"],
  production: [["Tonnes 8% below plan", "Night shift loads 18% fewer trucks an hour", "Hot-seat changes take 14 minutes"],
    ["Excavators wait for trucks when the fleet is down", "Night shift is short of relief operators", "Shift change happens at the workshop, far from the face"],
    ["Hot-seat bays at the pit", "Bench and ramp standards agreed with the customer", "Relief operator pool for night shift"],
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
    ["Trucks idle during shift changes and queues", "B-BBEE procurement spend not tracked monthly"],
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

// ─── AI analysis, checked by the consultants ─────────────────────────────────
// Every finding shows who wrote it. AI drafts from the data; a consultant agrees, changes or rejects it, and can add their own.
const DIAG_NAME = { finance: "Financial diagnostic", commercial: "Commercial diagnostic", production: "Operations diagnostic", engineering: "Maintenance and asset diagnostic", supply: "Supply chain diagnostic", safety: "Safety diagnostic", people: "People and organisation diagnostic", esg: "ESG diagnostic", legal: "Governance, legal and compliance diagnostic", it: "IT and data diagnostic" };
const COMPANY_AI = [
  ["Margin fell from 16% to 11.8% while volumes held: costs grew faster than rates.", "Management accounts FY2025 to FY2026", "High"],
  ["One customer brings all revenue, so any contract change is a risk to the whole business.", "Revenue by customer", "High"],
  ["Fleet availability of 82% is the biggest single constraint on tonnes.", "Telematics and downtime codes, 12 months", "High"],
  ["Night shift is 18% less productive than day shift, mostly from operator gaps.", "Cycle data by shift", "Medium"],
  ["Meetings happen, but actions slip: 40% closed late and few with evidence.", "RAP minutes and action log", "Medium"],
];
const aiFor = (id) => {
  const f = FINDINGS[id]; const hc = HEALTH_CATS.find((c) => c.module === id);
  return [...f[0].map((t) => [t, f[3], f[4]]), ...f[1].slice(0, 2).map((t) => [`Likely cause: ${t}`, f[3], f[4] === "High" ? "Medium" : "Low"]), ...(hc?.why ? [[hc.why, hc.how, f[4]]] : [])];
};
const STATE = { pending: ["Waiting for review", T.warn, T.warnSoft], agreed: ["Agreed", T.good, T.goodSoft], changed: ["Changed by consultant", P.violet, tint(P.violet, "18")], rejected: ["Rejected", T.muted, "#EEEEEE"], own: ["Consultant finding", P.plum, tint(P.plum, "18")] };

function ReviewList({ seed, title }) {
  const [items, setItems] = useSession(`diagnostic:review:${title}`, () => seed.map(([text, ev, conf], i) => ({ id: i, text, ev, conf, by: "AI", state: i < 2 ? "agreed" : "pending" })));
  const [edit, setEdit] = useState(null);
  const [draft, setDraft] = useState("");
  const [own, setOwn] = useState({ text: "", ev: "" });
  const set = (id, patch) => setItems(items.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const ai = items.filter((x) => x.by === "AI"); const done = ai.filter((x) => x.state !== "pending").length;
  return (
    <Card title={title} aside={`${done} of ${ai.length} AI findings reviewed. Consultants confirm, change or reject each one.`}>
      <div style={{ height: 6, background: "#EEE", borderRadius: 3, marginBottom: 12 }}><div style={{ width: `${(done / Math.max(ai.length, 1)) * 100}%`, height: 6, background: P.teal, borderRadius: 3 }} /></div>
      <div style={{ display: "grid", gap: 8 }}>
        {items.map((x) => {
          const [l, fg, bg] = STATE[x.state];
          return (
            <div key={x.id} style={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr) auto", gap: 10, alignItems: "start", border: `1px solid ${T.line}`, borderLeft: `4px solid ${fg}`, borderRadius: 10, padding: "9px 11px", background: x.state === "rejected" ? "#FAFAFA" : "#fff", opacity: x.state === "rejected" ? 0.6 : 1 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 800, color: x.by === "AI" ? P.teal : P.plum, background: x.by === "AI" ? tint(P.teal, "14") : tint(P.plum, "14"), borderRadius: 6, padding: "3px 7px" }}>{x.by === "AI" ? <Sparkles size={11} aria-hidden="true" /> : <UserCheck size={11} aria-hidden="true" />}{x.by}</span>
              <div>
                {edit === x.id ? (
                  <form onSubmit={(e) => { e.preventDefault(); set(x.id, { text: draft.trim() || x.text, state: "changed" }); setEdit(null); }} style={{ display: "flex", gap: 6 }}>
                    <textarea aria-label="Change finding" autoFocus rows={2} value={draft} onChange={(e) => setDraft(e.target.value)} style={{ flex: 1, border: `1px solid ${T.line}`, borderRadius: 6, padding: 6, fontSize: 13, fontFamily: "inherit" }} />
                    <button type="submit" style={{ border: "none", background: P.violet, color: "#fff", borderRadius: 6, padding: "0 10px", fontWeight: 700, cursor: "pointer" }}>Save</button>
                  </form>
                ) : <div style={{ fontSize: 13, color: T.ink, lineHeight: 1.45, textDecoration: x.state === "rejected" ? "line-through" : "none" }}>{x.text}</div>}
                <div style={{ fontSize: 11, color: T.muted, marginTop: 3 }}>Evidence: {String(x.ev).replace(/\.$/, "")}{x.conf ? `. ${x.conf} confidence` : ""}. <span style={{ color: fg, background: bg, borderRadius: 5, padding: "1px 6px", fontWeight: 700 }}>{l}</span></div>
              </div>
              <div style={{ display: "flex", gap: 4 }}>
                {x.by === "AI" && x.state !== "agreed" && <button onClick={() => set(x.id, { state: "agreed" })} style={{ border: `1px solid ${T.good}`, background: T.goodSoft, color: T.good, borderRadius: 7, padding: "3px 8px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Agree</button>}
                <button onClick={() => { setEdit(x.id); setDraft(x.text); }} aria-label="Change" title="Change" style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 7, padding: "3px 7px", cursor: "pointer", color: T.body }}><Pencil size={12} aria-hidden="true" /></button>
                {x.state !== "rejected" ? <button onClick={() => set(x.id, { state: "rejected" })} aria-label="Reject" title="Reject" style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 7, padding: "3px 7px", cursor: "pointer", color: T.body }}><X size={12} aria-hidden="true" /></button>
                  : <button onClick={() => set(x.id, { state: x.by === "AI" ? "pending" : "own" })} style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 7, padding: "3px 8px", fontSize: 12, cursor: "pointer" }}>Undo</button>}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12, background: T.cream, borderRadius: 10, padding: 10 }}>
        <input aria-label="Your finding" placeholder="Add your own finding" value={own.text} onChange={(e) => setOwn({ ...own, text: e.target.value })} style={{ flex: "2 1 260px", border: `1px solid ${T.line}`, borderRadius: 8, padding: "7px 9px", fontSize: 13, fontFamily: "inherit" }} />
        <input aria-label="Evidence" placeholder="Evidence, e.g. site visit 3 Dec" value={own.ev} onChange={(e) => setOwn({ ...own, ev: e.target.value })} style={{ flex: "1 1 180px", border: `1px solid ${T.line}`, borderRadius: 8, padding: "7px 9px", fontSize: 13, fontFamily: "inherit" }} />
        <button onClick={() => { if (own.text.trim()) { setItems([...items, { id: Date.now(), text: own.text.trim(), ev: own.ev || "Consultant judgement", conf: "", by: "Consultant", state: "own" }]); setOwn({ text: "", ev: "" }); } }} style={{ border: "none", background: T.shale, color: "#fff", borderRadius: 8, padding: "7px 12px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Add finding</button>
      </div>
    </Card>
  );
}

/** The diagnostic for one function: its score, its sections, the findings and what to do. */
function FunctionReport({ mod, go }) {
  const hc = HEALTH_CATS.find((c) => c.module === mod.id);
  const peer = HEALTH_PEERS[hc.area];
  const causes = DIAGNOSTIC.causes.filter((c) => c.module === mod.id);
  const roadmap = DIAGNOSTIC.roadmap.filter((r) => r.module === mod.id);
  const col = (v) => (v == null ? T.muted : v >= 75 ? T.good : v >= 50 ? T.warn : T.bad);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section style={{ background: `linear-gradient(110deg, ${mod.color} 0%, ${mod.color} 55%, ${tint(mod.color, "AA")} 100%)`, color: "#fff", borderRadius: 14, padding: "16px 20px", display: "grid", gridTemplateColumns: "auto minmax(0, 1fr) auto", gap: 18, alignItems: "center" }}>
        <span style={{ width: 52, height: 52, borderRadius: 14, background: "rgba(255,255,255,0.18)", display: "grid", placeItems: "center" }}><Icon name={mod.icon} size={26} color="#fff" /></span>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{DIAG_NAME[mod.id]}</div>
          <div style={{ fontSize: 13, opacity: 0.9 }}>{hc.why}</div>
          <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>Scored from: {hc.how}</div>
        </div>
        <div style={{ display: "flex", gap: 18, textAlign: "center" }}>
          {[["Baseline", hc.base], ["Now", hc.now], ["Market", peer]].map(([l, v]) => <div key={l}><div style={{ fontSize: 30, fontWeight: 800 }}>{v ?? "–"}</div><div style={{ fontSize: 11, opacity: 0.85 }}>{l}</div></div>)}
        </div>
      </section>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.4fr)", gap: 16, alignItems: "start" }}>
        <Card title="Score by section" aside="75 and above is healthy">
          {(hc.sections || []).map(([name, v]) => (
            <div key={name} style={{ padding: "7px 0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><strong style={{ color: T.ink }}>{name}</strong><strong style={{ color: col(v) }}>{v}</strong></div>
              <div style={{ position: "relative", height: 10, background: "#EEE", borderRadius: 5, marginTop: 4 }}>
                <div style={{ width: `${v}%`, height: 10, background: col(v), borderRadius: 5 }} />
                <div style={{ position: "absolute", left: "75%", top: -3, width: 2, height: 16, background: T.ink, opacity: 0.4 }} title="Healthy from 75" />
              </div>
            </div>
          ))}
          {!(hc.sections || []).length && <div style={{ fontSize: 13, color: T.muted }}>Not scored at the baseline.</div>}
        </Card>
        <ReviewList key={mod.id} seed={aiFor(mod.id)} title={`Findings: ${DIAG_NAME[mod.id].toLowerCase()}`} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
        <Card title="Root causes this function owns" aside="From the company root-cause view">
          {causes.length ? <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: T.ink, lineHeight: 1.7 }}>{causes.map((c) => <li key={c.id}>{c.text}</li>)}</ul> : <div style={{ fontSize: 13, color: T.muted }}>No company-level root cause sits with {mod.label}.</div>}
        </Card>
        <Card title="What to do first" aside="Priorities on the improvement roadmap">
          {roadmap.length ? roadmap.map((r) => <div key={r.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}><span style={{ color: T.ink }}>{r.title}</span><strong style={{ color: T.ink, whiteSpace: "nowrap" }}>{rands(r.value * 1e6)}</strong></div>)
            : <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: T.ink, lineHeight: 1.7 }}>{FINDINGS[mod.id][2].map((x) => <li key={x}>{x}</li>)}</ul>}
          <button onClick={() => go("/mos/improvement", mod.id)} style={{ marginTop: 10, border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer", color: T.ink }}>Open {mod.short || mod.label} ideas</button>
        </Card>
      </div>
    </div>
  );
}

export default function DiagnosticPage({ mod, go }) {
  const [view, setView] = useState("report");
  const [pick, setPick] = useState(mod ? mod.id : "finance");
  const [notes, setNotes] = useSession("diagnostic:findings", FINDINGS);
  const current = mod ? mod.id : pick;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <ViewSwitch views={[{ id: "report", label: mod ? DIAG_NAME[mod.id] : "Company diagnostic" }, { id: "maturity", label: "Maturity curve" }, { id: "functions", label: mod ? "Write-up: gaps, causes, actions" : "Deep dive by function" }]} active={view} onPick={setView} />
      {view === "report" && (mod ? <FunctionReport mod={mod} go={go} /> : <>
        <ReviewList seed={COMPANY_AI} title="Company findings: AI analysis and consultant review" />
        <BaselinePage go={go} />
      </>)}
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

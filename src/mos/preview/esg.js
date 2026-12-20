/**
 * ESG and corporate affairs pieces built from the ESG review:
 *  - Plan: commitments with site, owner, due date, budget, where the obligation comes from and the evidence to close.
 *  - Execute: community grievances with their age and next step (case detail stays restricted).
 *  - Report: demographics as totals only (never person-level, never inferred), from People's records.
 * Sample starting data; changes are saved with the company. External forms are labelled templates until their exact format is confirmed.
 */
import React, { useState } from "react";
import { T, Card, th, td } from "./ui";
import { EditableCard, useSession } from "./setupEdit";
import { useKpiSource } from "./report";

// [commitment, site or entity, owner, due, budget, comes from, evidence to close, status]
const COMMITMENTS = [
  ["Local supplier day for Pit 2 and Pit 5", "Ocean Blue", "Stores officer", "Mar 2027", "R60k", "Strategy: buy local and from B-BBEE suppliers", "Attendance list and supplier sign-ups", "On plan"],
  ["Dust monitoring, weekly", "Pit 2", "Environmental officer", "Every Friday", "R8k a month", "Environmental management programme (EMPr)", "Lab results", "Behind: November dam reading missing"],
  ["Community forum, quarterly", "Leeukop village", "Corporate affairs lead", "28 Jan 2027", "R15k", "Inyanga's stakeholder plan (contractor role)", "Minutes and commitments log", "On plan"],
  ["B-BBEE verification", "Ocean Blue", "Corporate affairs lead", "Book by 15 May 2027", "R45k", "Certificate expires 30 Jun 2027", "Verification certificate", "Not started"],
  ["SLP evidence for Inyanga's annual report", "Pit 2", "HR manager", "15 Feb 2027", "–", "Inyanga contract, schedule 6 (supports the customer's SLP)", "Local jobs, training and spend schedule", "On plan"],
  ["Idle-time limit on haul trucks (fuel and emissions)", "Pit 2", "Mine overseer", "Q1 2027", "–", "Strategy: lower diesel per tonne", "Telematics idle report", "On plan"],
];
export function EsgCommitments() {
  const tone = (x) => (/Behind|Not started/.test(x) ? T.warn : T.good);
  const [rows, setRows] = useSession("esg:commitments", () => COMMITMENTS.map(([c, w, o, d, b, src, ev, st]) => ({ c, w, o, d, b, src, ev, st })));
  return (
    <EditableCard title="ESG commitments" aside="Each has an owner, a date, a budget, where it comes from and the evidence that closes it" accent="#5E7D45" label="commitment"
      cols={[{ key: "c", label: "Commitment", width: 200 }, { key: "w", label: "Where" }, { key: "o", label: "Owner" }, { key: "d", label: "Due" }, { key: "b", label: "Budget" }, { key: "src", label: "Comes from", width: 180 }, { key: "ev", label: "Evidence to close", width: 170 }, { key: "st", label: "Status", width: 160 }]}
      rows={rows} setRows={setRows} blank={{ c: "", w: "", o: "", d: "", b: "–", src: "", ev: "", st: "Not started" }}
      render={{ st: (v) => <strong style={{ color: tone(v) }}>{v}</strong>, src: (v) => <span style={{ fontSize: 12 }}>{v}</span> }}
      note="B-BBEE level 3 (certificate to 30 Jun 2027) comes from the Universal Profile; workforce totals come from People. Change them there, not here." />
  );
}

// [case, opened, about, severity, next step, owner, due]
const GRIEVANCES = [
  ["G-031", "2 Dec", "Dust at Leeukop village from the haul road", "High", "Written response to the complainant", "Corporate affairs lead", "14 Dec"],
  ["G-029", "18 Nov", "Local hiring at Pit 5", "Medium", "Share the hiring plan at the January forum", "HR manager", "28 Jan"],
  ["G-027", "4 Nov", "Damaged farm fence next to the access road", "Low", "Repair checked by the farmer", "Mine overseer", "Closed 1 Dec"],
];
export function Grievances() {
  const age = (opened) => { const [d, m] = String(opened).split(" "); const mi = ["Nov", "Dec"].indexOf(m); if (mi < 0 || !+d) return 0; const dt = new Date(2026, mi + 10, +d); return Math.max(0, Math.round((new Date(2026, 11, 11) - dt) / 86400000)); };
  const [rows, setRows] = useSession("esg:grievances", () => GRIEVANCES.map(([id, opened, about, sev, next, own, due]) => ({ id, opened, about, sev, next, own, due })));
  const [f, setF] = useState(null);
  const fld = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff" };
  const btn = { border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: "6px 11px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", color: T.ink };
  return (
    <>
      <EditableCard title="Community grievances" aside="Status, age and next step; the case file stays with the corporate affairs lead" accent="#5E7D45" label="grievance"
        cols={[{ key: "id", label: "Case" }, { key: "about", label: "About", width: 220 }, { key: "sev", label: "Severity", options: ["High", "Medium", "Low"] }, { key: "opened", label: "Opened" }, { key: "next", label: "Next step", width: 200 }, { key: "own", label: "Owner" }, { key: "due", label: "Due" }]}
        rows={rows} setRows={setRows} blank={{ id: `G-0${32 + rows.length - GRIEVANCES.length}`, about: "", sev: "Medium", opened: "11 Dec", next: "", own: "Corporate affairs lead", due: "" }}
        render={{ sev: (v) => <strong style={{ color: v === "High" ? T.bad : v === "Medium" ? T.warn : T.body }}>{v}</strong>, opened: (v, r) => (/Closed/.test(r.due) ? "Closed" : `${v} (${age(v)} days)`) }}
        extra={<button onClick={() => setF({ about: "", who: "", sev: "Medium" })} style={{ ...btn, background: T.shale, color: "#fff", border: `1px solid ${T.shale}` }}>Log a grievance</button>}
        note="A grievance can be logged by anyone who receives it: at the gate, by phone or at a forum. The person who raised it is kept in the case file, not on this list." />
      {f && (
        <form onSubmit={(e) => { e.preventDefault(); if (f.about.trim()) { setRows([{ id: `G-0${32 + rows.length - GRIEVANCES.length}`, about: f.about.trim() + (f.who ? ` (${f.who})` : ""), sev: f.sev, opened: "11 Dec", next: "Acknowledge within 2 working days", own: "Corporate affairs lead", due: "15 Dec" }, ...rows]); setF(null); } }} style={{ display: "flex", gap: 8, flexWrap: "wrap", background: T.cream, borderRadius: 12, padding: 12 }}>
          <input aria-label="What the grievance is about" placeholder="What it is about" value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} style={{ ...fld, flex: "2 1 260px" }} />
          <input aria-label="Community or group" placeholder="Community or group, e.g. Leeukop village" value={f.who} onChange={(e) => setF({ ...f, who: e.target.value })} style={{ ...fld, flex: "1 1 200px" }} />
          <select aria-label="Severity" value={f.sev} onChange={(e) => setF({ ...f, sev: e.target.value })} style={fld}>{["High", "Medium", "Low"].map((x) => <option key={x}>{x}</option>)}</select>
          <button type="submit" style={{ ...btn, background: T.shale, color: "#fff", border: `1px solid ${T.shale}` }}>Log it</button><button type="button" onClick={() => setF(null)} style={btn}>Cancel</button>
        </form>
      )}
    </>
  );
}

// Workforce by occupational level (Employment Equity Act levels), totals only. [level, African M, African F, Coloured M, Coloured F, Indian M, Indian F, White M, White F, Foreign nationals]
const LEVELS = [
  ["Top management", 1, 0, 0, 0, 0, 0, 1, 0, 0],
  ["Senior management", 2, 1, 0, 0, 0, 0, 1, 0, 0],
  ["Professionally qualified and middle management", 5, 2, 1, 0, 0, 1, 2, 1, 0],
  ["Skilled technical, junior management and supervisors", 31, 6, 2, 1, 1, 0, 6, 1, 1],
  ["Semi-skilled", 78, 14, 3, 1, 0, 0, 1, 0, 2],
  ["Unskilled", 14, 6, 0, 0, 0, 0, 0, 0, 0],
];
const GROUPS = [["African", "#6D4C41"], ["Coloured", "#B0683A"], ["Indian", "#5F7D95"], ["White", "#9E9E9E"], ["Foreign nationals", "#5E7D45"]];
export function Demographics() {
  const [by, setBy] = useState("group");
  const rows = LEVELS.map(([l, am, af, cm, cf, im, iff, wm, wf, fn]) => ({ l, groups: [am + af, cm + cf, im + iff, wm + wf, fn], women: af + cf + iff + wf, total: am + af + cm + cf + im + iff + wm + wf + fn }));
  const total = rows.reduce((n, r) => n + r.total, 0), women = rows.reduce((n, r) => n + r.women, 0);
  return (
    <Card title="Workforce profile" aside="Totals from People's records as at 30 November; nobody's group is ever guessed" accent="#5E7D45">
      <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
        {[["group", "By population group"], ["gender", "By gender"]].map(([id, l]) => <button key={id} aria-pressed={by === id} onClick={() => setBy(id)} style={{ border: `1px solid ${by === id ? T.shale : T.line}`, background: by === id ? T.shale : "#fff", color: by === id ? "#fff" : T.ink, borderRadius: 999, padding: "4px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{l}</button>)}
      </div>
      <div style={{ display: "grid", gap: 6 }}>
        {rows.map((r) => (
          <div key={r.l} style={{ display: "grid", gridTemplateColumns: "minmax(200px, 300px) 1fr 44px", gap: 10, alignItems: "center", fontSize: 13 }}>
            <span style={{ color: T.ink }}>{r.l}</span>
            <span style={{ display: "flex", height: 18, borderRadius: 5, overflow: "hidden", background: "#EEE" }}>
              {by === "group" ? r.groups.map((n, i) => n > 0 && <span key={i} title={`${GROUPS[i][0]}: ${n}`} style={{ width: `${(n / r.total) * 100}%`, background: GROUPS[i][1] }} />)
                : [[r.total - r.women, "#6D4C41", "Men"], [r.women, "#B0683A", "Women"]].map(([n, c, l]) => n > 0 && <span key={l} title={`${l}: ${n}`} style={{ width: `${(n / r.total) * 100}%`, background: c }} />)}
            </span>
            <strong style={{ textAlign: "right", color: T.ink }}>{r.total}</strong>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 11, color: T.muted, margin: "8px 0" }}>{(by === "group" ? GROUPS : [["Men", "#6D4C41"], ["Women", "#B0683A"]]).map(([l, c]) => <span key={l} style={{ display: "inline-flex", gap: 5, alignItems: "center" }}><span style={{ width: 10, height: 10, borderRadius: 3, background: c }} />{l}</span>)}</div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 700 }}>
          <thead><tr>{["Occupational level", "African", "Coloured", "Indian", "White", "Foreign nationals", "Women", "Total"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.l}><td style={{ ...td, fontWeight: 600, color: T.ink }}>{r.l}</td>{r.groups.map((n, i) => <td key={i} style={td}>{n}</td>)}<td style={td}>{r.women}</td><td style={{ ...td, fontWeight: 700, color: T.ink }}>{r.total}</td></tr>)}
            <tr><td style={{ ...td, fontWeight: 800, color: T.ink }}>All levels</td>{[0, 1, 2, 3, 4].map((i) => <td key={i} style={{ ...td, fontWeight: 700 }}>{rows.reduce((n, r) => n + r.groups[i], 0)}</td>)}<td style={{ ...td, fontWeight: 700 }}>{women}</td><td style={{ ...td, fontWeight: 800, color: T.ink }}>{total}</td></tr>
          </tbody>
        </table>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginTop: 10 }}>
        {[["Women in senior and top management", "1 of 6"], ["Women on the board", "1 of 5 (as at 30 Jun: board register not updated)"], ["Local people employed", "78% (Pit 2), 61% (Pit 5)"], ["People with a disability", "3 declared"]].map(([k, v]) => <div key={k} style={{ border: `1px solid ${T.line}`, borderRadius: 10, padding: "8px 10px" }}><div style={{ fontSize: 11, color: T.muted }}>{k}</div><div style={{ fontSize: 15, fontWeight: 800, color: T.ink }}>{v}</div></div>)}
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Counts come from what each person declared to HR. Levels follow the Employment Equity Act's occupational levels. Groups of fewer than five are not shown in reports that leave the company.</div>
    </Card>
  );
}

/** The G in the ESG report: governance measures owned by Governance, legal and compliance, read here so the report is complete. */
export function EsgGovernanceMeasures({ go }) {
  const { kpis } = useKpiSource();
  const list = Object.values(kpis("legal") || {}).flat();
  const ok = (k) => (k[4] === "up" ? k[2] >= k[3] : k[2] <= k[3]);
  return (
    <Card title="Governance: the G in ESG" aside={<button onClick={() => go && go("/mos/report", "legal")} style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>Owned by Governance, legal and compliance</button>} accent="#5E7D45">
      {list.length ? (
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Measure", "Now", "Target"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{list.map((k) => <tr key={k[0]}><td style={{ ...td, color: T.ink, fontWeight: 600 }}>{k[0]}</td><td style={{ ...td, fontWeight: 700, color: ok(k) ? T.good : T.bad }}>{k[2]}{k[1] === "%" ? "%" : k[1] ? ` ${k[1]}` : ""}</td><td style={td}>{k[3]}{k[1] === "%" ? "%" : k[1] ? ` ${k[1]}` : ""}</td></tr>)}</tbody>
        </table>
      ) : <div style={{ fontSize: 13, color: T.muted }}>No governance measures set yet.</div>}
      <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Environment and social are run here; governance (board, delegations, policies, compliance) is run by Governance, legal and compliance and read into the ESG report, so nothing is entered twice.</div>
    </Card>
  );
}

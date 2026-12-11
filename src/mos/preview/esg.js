/**
 * ESG and corporate affairs pieces built from the ESG review:
 *  - Plan: commitments with site, owner, due date, budget, where the obligation comes from and the evidence to close.
 *  - Execute: community grievances with their age and next step (case detail stays restricted).
 *  - Report: demographics as totals only (never person-level, never inferred), from People's records.
 * Sample data; nothing saves yet. External forms are labelled templates until their exact format is confirmed.
 */
import React, { useState } from "react";
import { T, Card, th, td } from "./ui";

// [commitment, site or entity, owner, due, budget, comes from, evidence to close, status]
const COMMITMENTS = [
  ["Local supplier day for Pit 2 and Pit 5", "Ocean Blue", "Stores officer", "Mar 2027", "R60k", "Strategy: buy local and from B-BBEE suppliers", "Attendance list and supplier sign-ups", "On plan"],
  ["Dust monitoring, weekly", "Pit 2", "Environmental officer", "Every Friday", "R8k a month", "Environmental management programme (EMPr)", "Lab results", "Behind: November dam reading missing"],
  ["Community forum, quarterly", "Leeukop village", "Corporate affairs lead", "28 Jan 2027", "R15k", "Inyanga's stakeholder plan (contractor role)", "Minutes and commitments log", "On plan"],
  ["B-BBEE verification", "Ocean Blue", "Corporate affairs lead", "Book by 15 May 2027", "R45k", "Certificate expires 30 Jun 2027", "Verification certificate", "Not started"],
  ["SLP evidence for Inyanga's annual report", "Pit 2", "HR manager", "15 Feb 2027", "–", "Inyanga contract, schedule 6 (supports the client's SLP)", "Local jobs, training and spend schedule", "On plan"],
  ["Idle-time limit on haul trucks (fuel and emissions)", "Pit 2", "Mine overseer", "Q1 2027", "–", "Strategy: lower diesel per tonne", "Telematics idle report", "On plan"],
];
export function EsgCommitments() {
  const tone = (s) => (/Behind|Not started/.test(s) ? T.warn : T.good);
  return (
    <Card title="ESG commitments" aside="Each has an owner, a date, a budget, where it comes from and the evidence that closes it" accent="#5E7D45">
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 860 }}>
          <thead><tr>{["Commitment", "Where", "Owner", "Due", "Budget", "Comes from", "Evidence to close", "Status"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{COMMITMENTS.map(([c, w, o, d, b, src, ev, st]) => (
            <tr key={c}><td style={{ ...td, fontWeight: 600, color: T.ink }}>{c}</td><td style={td}>{w}</td><td style={td}>{o}</td><td style={{ ...td, whiteSpace: "nowrap" }}>{d}</td><td style={td}>{b}</td><td style={{ ...td, fontSize: 12 }}>{src}</td><td style={{ ...td, fontSize: 12 }}>{ev}</td><td style={{ ...td, fontWeight: 700, color: tone(st) }}>{st}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </Card>
  );
}

// [case, opened, about, severity, next step, owner, due]
const GRIEVANCES = [
  ["G-031", "2 Dec", "Dust at Leeukop village from the haul road", "High", "Written response to the complainant", "Corporate affairs lead", "14 Dec"],
  ["G-029", "18 Nov", "Local hiring at Pit 5", "Medium", "Share the hiring plan at the January forum", "HR manager", "28 Jan"],
  ["G-027", "4 Nov", "Damaged farm fence next to the access road", "Low", "Repair checked by the farmer", "Mine overseer", "Closed 1 Dec"],
];
export function Grievances() {
  const age = (opened) => { const [d, m] = opened.split(" "); const dt = new Date(2026, ["Nov", "Dec"].indexOf(m) + 10, +d); return Math.round((new Date(2026, 11, 11) - dt) / 86400000); };
  return (
    <Card title="Community grievances" aside="Status, age and next step; the case file stays with the corporate affairs lead" accent="#5E7D45">
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{["Case", "About", "Severity", "Open for", "Next step", "Owner", "Due"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
        <tbody>{GRIEVANCES.map(([id, opened, about, sev, next, own, due]) => { const closed = /Closed/.test(due); return (
          <tr key={id} style={{ opacity: closed ? 0.6 : 1 }}><td style={{ ...td, fontWeight: 700, color: T.ink }}>{id}</td><td style={td}>{about}</td>
            <td style={{ ...td, fontWeight: 700, color: sev === "High" ? T.bad : sev === "Medium" ? T.warn : T.body }}>{sev}</td>
            <td style={td}>{closed ? "Closed" : `${age(opened)} days`}</td><td style={td}>{next}</td><td style={td}>{own}</td><td style={{ ...td, whiteSpace: "nowrap" }}>{due}</td></tr>
        ); })}</tbody>
      </table>
    </Card>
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

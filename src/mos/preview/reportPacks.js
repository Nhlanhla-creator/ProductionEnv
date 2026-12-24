/**
 * Report packs for a recipient: a client, the bank, the board. Built once and reused by every function.
 * Choose who it is for, the site or contract and the period, start from a saved profile, tick what goes in, preview
 * exactly what they will see, approve, download and record that it was sent. Items an agreement requires cannot be
 * unticked; restricted items go out as totals only. Sample profiles; nothing is sent from the preview.
 */
import React, { useMemo, useState } from "react";
import { Lock, Download, CheckCircle2 } from "lucide-react";
import { analyseRows } from "./chartKit";
import { T, Card, Pill, tint, th, td } from "./ui";
import { functionKpis } from "./report";
import { useSession } from "./session";

// item: [id, label, kind, flag, note, sample value]; flag: "req" (required by the agreement), "opt", "na" (no data), "restricted" (totals only)
const PROFILES = {
  safety: [
    { id: "inyanga-wk", name: "Inyanga Coal: weekly site safety pack", recipient: "Inyanga Coal, SHEQ manager", scopes: ["Pit 2, Mpumalanga"], periods: ["Week 50 (7 to 13 Dec)", "Week 49"], source: "Inyanga site safety schedule, v3 (approved 2 Dec)", items: [
      ["hours", "Hours worked, everyone on site", "KPI", "req", "Schedule item 1", "61 240 h"], ["lti", "LTIs", "KPI", "req", "Schedule item 2"], ["pre", "Pre-start checks done", "KPI", "req", "Schedule item 3", "186 of 196 (95%)"],
      ["obs", "Task observations a week", "KPI", "opt"], ["nm", "Near misses reported", "KPI", "opt"], ["act", "Open safety actions and their age", "Table", "opt"],
      ["inc", "Incident register", "Table", "restricted", "Names and medical detail removed; totals by type only"], ["photos", "Berm and isolation check photos", "Evidence", "opt"],
    ] },
    { id: "sable-mo", name: "Sable Coal: monthly safety pack", recipient: "Sable Coal, contracts manager", scopes: ["Pit 5, Limpopo"], periods: ["November 2026", "October 2026"], source: "Sable trial contract, annexure C", items: [
      ["trifr", "Recordable injury rate (per 200 000 hours, Sable's factor)", "KPI", "req", "Annexure C, item 1", "0.9 (Pit 5 only; 22 300 h)"], ["hpnm", "High-potential near misses", "KPI", "req", "Annexure C, item 2", "1"], ["age", "Overdue safety actions by age", "Table", "req", "Annexure C, item 3"],
      ["lti", "LTIs", "KPI", "opt"], ["exposure", "Exposure hours by contractor", "Chart", "na", "Contractor hours not loaded for November"], ["inc", "Incident register", "Table", "restricted", "Totals by type only"],
    ] },
  ],
  finance: [
    { id: "bank-q", name: "Bank: quarterly covenant pack", recipient: "Bank, relationship manager", scopes: ["Ocean Blue Mine (Pty) Ltd"], periods: ["Q4 2026", "Q3 2026"], source: "Facility agreement, clause 14", items: [
      ["dscr", "Debt service cover (bank formula)", "KPI", "req", "Clause 14.2", "1.5× on the bank formula (covenant 1.3×)"], ["ma", "Management accounts", "Table", "req", "Clause 14.1"], ["age", "Debtors age analysis", "Table", "req", "Clause 14.3"],
      ["cash", "13-week cash forecast", "Chart", "opt"], ["rev", "Revenue", "KPI", "opt"], ["pay", "Payroll detail", "Table", "restricted", "Total payroll cost only"],
    ] },
    { id: "board-m", name: "Board: monthly finance pack", recipient: "Board of directors", scopes: ["Ocean Blue group"], periods: ["November 2026"], source: "Board finance pack template, v2", items: [
      ["rev", "Revenue", "KPI", "req", "Board standing item"], ["ebitda", "EBITDA margin", "KPI", "req", "Board standing item"], ["cash", "Cash cover", "KPI", "req", "Board standing item"],
      ["fund", "Funding pipeline", "Table", "opt"], ["risk", "Finance risks", "Table", "opt"],
    ] },
  ],
  esg: [
    { id: "bbbee", name: "B-BBEE verification agency: evidence pack", recipient: "Verification agency (template)", scopes: ["Ocean Blue Mine (Pty) Ltd"], periods: ["FY2026"], source: "Generic Codes scorecard; confirm the sector code and agency's request list", items: [
      ["own", "Ownership schedule (shareholders and voting rights)", "Table", "req", "Ownership element"], ["mc", "Management control: board and senior management by group and gender", "Table", "req", "Management control element"], ["skills", "Skills development spend and beneficiaries", "Table", "req", "Skills development element"],
      ["proc", "B-BBEE procurement spend, % of total measured procurement spend", "KPI", "req", "Preferential procurement", "72%"], ["esd", "Enterprise and supplier development contributions", "Table", "opt"], ["sed", "Socio-economic development spend", "Table", "opt"], ["payroll", "Payroll per person", "Table", "restricted", "Totals by level only"],
    ] },
    { id: "slp", name: "Inyanga Coal: SLP evidence from its contractor", recipient: "Inyanga Coal, SLP coordinator", scopes: ["Pit 2, Mpumalanga"], periods: ["2026"], source: "Inyanga contract, schedule 6; Inyanga files its own SLP report with the DMPR", items: [
      ["jobs", "Local people employed at Pit 2", "KPI", "req", "Schedule 6.1", "78%"], ["train", "Training delivered and learnerships", "Table", "req", "Schedule 6.2"], ["proc", "Local and B-BBEE procurement spend", "Table", "req", "Schedule 6.3"],
      ["wf", "Workforce by occupational level, group and gender", "Table", "opt"], ["names", "Named list of local employees", "Table", "restricted", "Totals only; names stay with HR"],
    ] },
    { id: "ee", name: "Employment equity report (template)", recipient: "Department of Employment and Labour (template)", scopes: ["Ocean Blue Mine (Pty) Ltd"], periods: ["1 Oct 2025 to 30 Sep 2026"], source: "Confirm the current EEA2 and EEA4 form versions and whether the company is a designated employer before filing", items: [
      ["profile", "Workforce profile by occupational level, group and gender", "Table", "req", "EEA2 section"], ["moves", "Recruitment, promotions and terminations", "Table", "req", "EEA2 section"], ["dev", "Skills development by group and gender", "Table", "req", "EEA2 section"],
      ["pay", "Income differentials (EEA4)", "Table", "restricted", "Prepared by Payroll; totals by level only"], ["plan", "Employment equity plan progress", "Table", "opt"],
    ] },
  ],
  people: [
    { id: "inyanga-wf", name: "Inyanga Coal: monthly contractor workforce pack", recipient: "Inyanga Coal, mine manager", scopes: ["Pit 2, Mpumalanga"], periods: ["November 2026"], source: "Inyanga contract, schedule 5 (workforce)", items: [
      ["hc", "Head count on site", "KPI", "req", "Schedule 5.1", "148"], ["cert", "Operators certified", "KPI", "req", "Schedule 5.2"], ["train", "Training compliance", "KPI", "req", "Schedule 5.3"],
      ["local", "Local hires", "KPI", "opt", undefined, "71%"], ["names", "Named staff list with ID numbers", "Table", "restricted", "Counts by role only"], ["med", "Medical fitness", "Table", "restricted", "Count fit and due only; no medical detail"],
    ] },
  ],
};
const generic = (mod) => [
  { id: "board", name: `Board: monthly ${mod.label} pack`, recipient: "Board of directors", scopes: ["Whole company"], periods: ["November 2026"], source: `Board ${mod.label} template, v1`, items: Object.values(functionKpis(mod.id) || {}).flat().slice(0, 6).map((k, i) => [`k${i}`, k[0], "KPI", i < 2 ? "req" : "opt", i < 2 ? "Board standing item" : undefined]) },
];
const FLAG = { req: ["Required", T.ink], opt: ["Optional", T.muted], na: ["No data", T.bad], restricted: ["Totals only", "#7E4F7A"] };

const norm = (x) => x.toLowerCase().replace(/^total /, "").replace(/\(.*\)/, "").trim();
const kpiOf = (mod, label) => Object.values(functionKpis(mod.id) || {}).flat().find((x) => norm(label).startsWith(norm(x[0])) || norm(x[0]).startsWith(norm(label)));
// Chart analysis for a pack line, from the KPI's history against its target (same rules as "Analyse this chart").
const analysisOf = (mod, label) => {
  const k = kpiOf(mod, label);
  if (!k || !Array.isArray(k[5]) || k[5].length < 2) return null;
  const a = analyseRows(k[5].map((v, i) => ({ x: `period ${i + 1}`, actual: v, plan: typeof k[3] === "number" ? k[3] : undefined })), k[0], k[4] === "down");
  return a ? [a.observations[0], a.trends[0], a.issues[0]].join(" ") : null;
};
const valueOf = (mod, label, given) => {
  if (given) return given;
  const k = Object.values(functionKpis(mod.id) || {}).flat().find((x) => norm(label).startsWith(norm(x[0])) || norm(x[0]).startsWith(norm(label)));
  return k ? `${k[2]}${k[1] && k[1] !== "" ? ` ${k[1]}` : ""}` : null;
};

export function ReportPacks({ mod }) {
  const profiles = (PROFILES[mod.id] || []).concat(PROFILES[mod.id] ? [] : generic(mod));
  const [pid, setPid] = useState(profiles[0].id);
  const p = profiles.find((x) => x.id === pid) || profiles[0];
  const [scope, setScope] = useState(p.scopes[0]);
  const [period, setPeriod] = useState(p.periods[0]);
  const [ticked, setTicked] = useSession(`report:packItems:${mod.id}`, () => Object.fromEntries(profiles.map((x) => [x.id, x.items.filter((i) => i[3] === "req" || i[3] === "restricted").map((i) => i[0])])));
  const [log, setLog] = useSession(`report:packLog:${mod.id}`, []);
  const [withAnalysis, setWithAnalysis] = useState(false);
  const on = ticked[p.id] || [];
  const toggle = (id) => setTicked({ ...ticked, [p.id]: on.includes(id) ? on.filter((x) => x !== id) : [...on, id] });
  const included = p.items.filter((i) => on.includes(i[0]));
  const blockers = p.items.filter((i) => i[3] === "req" && !on.includes(i[0]));
  const approved = log.some((l) => l.what === "Approved" && l.pack === p.id);
  const add = (what) => setLog([{ what, pack: p.id, when: "11 Dec 2026", by: "L. Ndlovu" }, ...log]);
  const csv = useMemo(() => [["Item", "Type", "Value or note", ...(withAnalysis ? ["Analysis"] : [])], ...included.map((i) => [i[1], i[2], i[3] === "restricted" ? `Totals only: ${i[4]}` : valueOf(mod, i[1], i[5]) || "See attached", ...(withAnalysis ? [i[3] === "restricted" ? "" : analysisOf(mod, i[1]) || ""] : [])])].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n"), [included, mod, withAnalysis]);
  const download = () => { const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); const a = document.createElement("a"); a.href = url; a.download = `${p.name.replace(/[^A-Za-z0-9 ]/g, "")} ${period}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); add("Downloaded"); };
  const sel = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: T.ink };
  return (
    <Card title="Report packs for customers, the bank and the board" aside="Captured once in Execute; each recipient gets only what their profile allows" accent={mod.color}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
        <label style={{ fontSize: 12, fontWeight: 700, color: T.body, display: "inline-flex", gap: 6, alignItems: "center" }}>For <select aria-label="Report profile" value={p.id} onChange={(e) => { const np = profiles.find((x) => x.id === e.target.value); setPid(np.id); setScope(np.scopes[0]); setPeriod(np.periods[0]); }} style={sel}>{profiles.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <label style={{ fontSize: 12, fontWeight: 700, color: T.body, display: "inline-flex", gap: 6, alignItems: "center" }}>Site or contract <select aria-label="Site or contract" value={scope} onChange={(e) => setScope(e.target.value)} style={sel}>{p.scopes.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label style={{ fontSize: 12, fontWeight: 700, color: T.body, display: "inline-flex", gap: 6, alignItems: "center" }}>Period <select aria-label="Period" value={period} onChange={(e) => setPeriod(e.target.value)} style={sel}>{p.periods.map((x) => <option key={x}>{x}</option>)}</select></label>
        <span style={{ fontSize: 12, color: T.muted }}>Profile from: {p.source}</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(260px, 1fr) minmax(0, 1.3fr)", gap: 14, alignItems: "start" }}>
        <div style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 10 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: T.ink, marginBottom: 6 }}>What goes in</div>
          {p.items.map(([id, label, kind, flag, note]) => {
            const locked = flag === "req" || flag === "na";
            return (
              <label key={id} style={{ display: "grid", gridTemplateColumns: "20px 1fr auto", gap: 8, alignItems: "start", padding: "6px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13, color: flag === "na" ? T.muted : T.ink, cursor: locked ? "default" : "pointer" }}>
                <input type="checkbox" checked={on.includes(id)} disabled={locked} onChange={() => toggle(id)} aria-label={label} />
                <span>{label} <span style={{ fontSize: 11, color: T.muted }}>({kind})</span>{note && <div style={{ fontSize: 11, color: T.muted }}>{note}</div>}</span>
                <span style={{ fontSize: 11, fontWeight: 800, color: FLAG[flag][1], whiteSpace: "nowrap", display: "inline-flex", gap: 3, alignItems: "center" }}>{flag === "req" && <Lock size={11} aria-hidden="true" />}{FLAG[flag][0]}</span>
              </label>
            );
          })}
          <label style={{ display: "flex", gap: 8, alignItems: "center", padding: "8px 0 0", fontSize: 13, color: T.ink }}><input type="checkbox" checked={withAnalysis} onChange={(e) => setWithAnalysis(e.target.checked)} />Include chart analysis</label>
          <div style={{ fontSize: 11, color: T.muted, marginTop: 6 }}>Required items come from the agreement or form behind this pack and cannot be left out. New items are left out of external packs until you tick them. Chart analysis is left out unless you tick it.</div>
        </div>
        <div style={{ border: `2px solid ${tint(mod.color, "55")}`, borderRadius: 12, padding: 12, background: "#fff" }}>
          <div style={{ fontSize: 11, color: T.muted }}>Preview: exactly what {p.recipient} will see</div>
          <div style={{ fontSize: 16, fontWeight: 800, color: T.ink, margin: "2px 0" }}>{(p.name.split(": ")[1] || p.name).replace(/^./, (c) => c.toUpperCase())}</div>
          <div style={{ fontSize: 12, color: T.body, marginBottom: 8 }}>{scope} · {period} · Prepared by Ocean Blue Mine</div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["Item", "Value"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{included.map(([id, label, kind, flag, note, given]) => (
              <tr key={id}><td style={{ ...td, color: T.ink }}>{label}</td><td style={{ ...td, fontWeight: 700, color: T.ink }}>{flag === "restricted" ? <span style={{ fontWeight: 500, color: "#7E4F7A" }}>Totals only</span> : valueOf(mod, label, given) || <span style={{ fontWeight: 500, color: T.muted }}>{kind === "Evidence" ? "Attached" : kind === "KPI" ? "From the period's records" : `${kind} attached`}</span>}</td></tr>
            ))}
            {!included.length && <tr><td colSpan={2} style={{ ...td, color: T.muted }}>Nothing ticked yet.</td></tr>}</tbody>
          </table>
          {withAnalysis && <div style={{ marginTop: 8 }}><div style={{ fontSize: 12, fontWeight: 800, color: T.ink }}>Analysis</div>{included.filter((i) => i[3] !== "restricted").map((i) => [i[1], analysisOf(mod, i[1])]).filter(([, x]) => x).map(([l, x]) => <div key={l} style={{ fontSize: 12, color: T.body, padding: "3px 0" }}><strong>{l}:</strong> {x}</div>)}{!included.some((i) => i[3] !== "restricted" && analysisOf(mod, i[1])) && <div style={{ fontSize: 12, color: T.muted }}>No KPI history in this pack to analyse.</div>}</div>}
          {blockers.length > 0 && <div style={{ fontSize: 12, color: T.bad, marginTop: 8 }}>Required and missing: {blockers.map((b) => b[1]).join(", ")}.</div>}
          {p.items.some((i) => i[3] === "na") && <div style={{ fontSize: 12, color: T.warn, marginTop: 6 }}>{p.items.filter((i) => i[3] === "na").map((i) => `${i[1]}: ${i[4]}`).join(". ")}. Sent to the owner to capture.</div>}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
            <button disabled={blockers.length > 0 || approved} onClick={() => add("Approved")} style={{ border: "none", background: blockers.length || approved ? "#E0E0E0" : T.shale, color: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: blockers.length || approved ? "not-allowed" : "pointer", display: "inline-flex", gap: 5, alignItems: "center" }}><CheckCircle2 size={13} aria-hidden="true" /> {approved ? "Approved" : "Approve"}</button>
            <button disabled={!approved} onClick={download} style={{ border: `1px solid ${T.line}`, background: "#fff", color: approved ? T.ink : T.muted, borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: approved ? "pointer" : "not-allowed", display: "inline-flex", gap: 5, alignItems: "center" }}><Download size={13} aria-hidden="true" /> Download (CSV)</button>
            <button disabled={!approved} onClick={() => add(`Sent to ${p.recipient}`)} style={{ border: `1px solid ${T.line}`, background: "#fff", color: approved ? T.ink : T.muted, borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: approved ? "pointer" : "not-allowed" }}>Record as sent</button>
          </div>
          {log.filter((l) => l.pack === p.id).length > 0 && <div style={{ marginTop: 8, display: "grid", gap: 2 }}>{log.filter((l) => l.pack === p.id).map((l, i) => <div key={i} style={{ fontSize: 12, color: T.body }}><Pill>{l.what}</Pill> {l.when}, {l.by}</div>)}</div>}
        </div>
      </div>
    </Card>
  );
}

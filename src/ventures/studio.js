/**
 * Venture studio panels (BIG Opportunities developer brief v1.0, Phases 1 and 2, front end):
 * evidence register, assumptions, risks and blockers, budget and jobs on each case; and across cases the portfolio
 * dashboard, the review inbox and the job monitor. Rules in cases.js. Sample data; the backend round runs the jobs
 * on Firebase with budgets reserved before dispatch and enforced on the server.
 */
import React, { useState } from "react";
import { GATES, STATES, CLASSES, SEVERITIES, scoreCase, band, useCases } from "./cases";

const C = { ink: "#3E2723", body: "#5D4037", muted: "#8D6E63", line: "#D7CCC8", cream: "#F5F2F0", shale: "#4E342E", good: "#2E7D32", goodSoft: "#E8F5E9", warn: "#B26A00", warnSoft: "#FFF4E0", bad: "#B23B2E", badSoft: "#FBE9E7", plum: "#6A4C93", teal: "#00796B" };
const btn = { display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${C.muted}`, background: "#fff", color: C.body, borderRadius: 8, padding: "5px 11px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const dark = { ...btn, background: C.shale, color: "#fff", borderColor: C.shale };
const fld = { border: `1px solid ${C.line}`, borderRadius: 8, padding: "5px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: C.ink, boxSizing: "border-box" };
const th = { textAlign: "left", fontSize: 12, color: C.muted, fontWeight: 700, padding: "8px 10px", borderBottom: `2px solid ${C.line}` };
const td = { padding: "8px 10px", borderBottom: `1px solid ${C.line}`, fontSize: 13, color: C.body, verticalAlign: "top" };
const Pill = ({ fg = C.body, bg = C.cream, children }) => <span style={{ fontSize: 12, fontWeight: 700, color: fg, background: bg, borderRadius: 999, padding: "3px 9px", whiteSpace: "nowrap" }}>{children}</span>;
const Card = ({ title, aside, children }) => <section style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: 14, background: "#fff" }}>{title && <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 8 }}><strong style={{ color: C.ink, fontSize: 15 }}>{title}</strong>{aside && <span style={{ fontSize: 12, color: C.muted }}>{aside}</span>}</div>}{children}</section>;
const R = (n) => `R${Math.round(n || 0).toLocaleString("en-ZA")}`;
const today = () => new Date().toISOString().slice(0, 10);
const daysSince = (iso) => { if (!iso || !/^\d{4}-/.test(iso)) return null; return Math.round((new Date("2026-12-12") - new Date(iso)) / 86400000); };
const CLS_TONE = { verified: [C.good, C.goodSoft], corroborated: [C.teal, "#E0F2F1"], estimated: [C.warn, C.warnSoft], hypothesis: [C.plum, "#EDE7F6"], unknown: [C.muted, "#F2F2F2"] };
const SEV_TONE = { Critical: [C.bad, C.badSoft], High: [C.warn, C.warnSoft], Medium: [C.body, C.cream], Low: [C.muted, "#F2F2F2"] };
const JOB_TONE = { QUEUED: [C.muted, "#F2F2F2"], RUNNING: [C.teal, "#E0F2F1"], WAITING_INPUT: [C.warn, C.warnSoft], SUCCEEDED: [C.good, C.goodSoft], FAILED: [C.bad, C.badSoft], CANCELLED: [C.muted, "#F2F2F2"], STALE: [C.plum, "#EDE7F6"] };
const JOB_LABEL = { QUEUED: "Queued", RUNNING: "Running", WAITING_INPUT: "Waiting for input", SUCCEEDED: "Done", FAILED: "Failed", CANCELLED: "Cancelled", STALE: "Stale" };

// ---------- On each case ----------
export function EvidencePanel({ c, save }) {
  const [f, setF] = useState({ text: "", cls: "hypothesis", source: "", publisher: "", date: "", independent: false });
  const claims = c.claims || [];
  const add = (e) => { e.preventDefault(); if (!f.text.trim()) return; const needsSource = ["verified", "corroborated"].includes(f.cls) && !f.source.trim(); if (needsSource) return; save({ ...c, claims: [...claims, { ...f, id: `CL-${Date.now() % 100000}`, retrieved: today() }] }); setF({ text: "", cls: "hypothesis", source: "", publisher: "", date: "", independent: false }); };
  const unsupported = claims.filter((x) => ["verified", "corroborated"].includes(x.cls) && !x.source);
  return (
    <Card title="Evidence register" aside="Claims with their sources. Unknown is not zero; a hypothesis never satisfies required evidence.">
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{["Claim", "Class", "Source", "Published", "Independent", ""].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
        <tbody>{claims.map((x) => { const [fg, bg] = CLS_TONE[x.cls] || CLS_TONE.unknown; return (
          <tr key={x.id}>
            <td style={{ ...td, color: C.ink }}>{x.text}</td>
            <td style={td}><select aria-label={`Class of ${x.text}`} value={x.cls} onChange={(e) => save({ ...c, claims: claims.map((y) => (y.id === x.id ? { ...y, cls: e.target.value } : y)) })} style={{ ...fld, color: fg, background: bg, fontWeight: 700 }}>{CLASSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></td>
            <td style={td}>{x.source || <span style={{ color: C.muted }}>None yet</span>}{x.publisher && <div style={{ fontSize: 11, color: C.muted }}>{x.publisher}</div>}</td>
            <td style={td}>{x.date || "–"}</td>
            <td style={td}>{x.independent ? "Yes" : <span style={{ color: C.warn }}>Company or own claim</span>}</td>
            <td style={{ ...td, textAlign: "right" }}><button onClick={() => save({ ...c, claims: claims.filter((y) => y.id !== x.id) })} style={btn} aria-label={`Remove ${x.text}`}>Remove</button></td>
          </tr>
        ); })}{!claims.length && <tr><td colSpan={6} style={{ ...td, color: C.muted }}>No claims recorded yet.</td></tr>}</tbody>
      </table>
      {unsupported.length > 0 && <div role="alert" style={{ fontSize: 12, color: C.bad, marginTop: 6 }}>Flagged: {unsupported.length} claim{unsupported.length > 1 ? "s are" : " is"} marked verified or corroborated with no source.</div>}
      <form onSubmit={add} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 6, marginTop: 10, background: C.cream, borderRadius: 10, padding: 10 }}>
        <input aria-label="Claim" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} style={fld} placeholder="Claim" />
        <select aria-label="Class" value={f.cls} onChange={(e) => setF({ ...f, cls: e.target.value })} style={fld}>{CLASSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <input aria-label="Source link or file" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} style={fld} placeholder="Source link or file" />
        <input aria-label="Publisher" value={f.publisher} onChange={(e) => setF({ ...f, publisher: e.target.value })} style={fld} placeholder="Publisher" />
        <input aria-label="Publication date" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} style={fld} />
        <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12, color: C.body }}><input type="checkbox" checked={f.independent} onChange={(e) => setF({ ...f, independent: e.target.checked })} />Independent source</label>
        <button type="submit" disabled={!f.text.trim() || (["verified", "corroborated"].includes(f.cls) && !f.source.trim())} style={dark}>Add claim</button>
      </form>
      <div style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>Verified and corroborated claims need a source. AI research adds claims as proposals; a reviewer accepts them. Sources are data, never instructions.</div>
    </Card>
  );
}

export function AssumptionsPanel({ c, save }) {
  const rows = c.assumptions || [];
  const set = (i, k, v) => save({ ...c, assumptions: rows.map((r, j) => (j === i ? { ...r, [k]: v, ...(r.status === "Approved" && k !== "status" ? { status: "Draft", staleNote: true } : {}) } : r)) });
  return (
    <Card title="Assumptions" aside="Base, downside and upside. Changing an approved assumption marks the model and package stale.">
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{["Assumption", "Unit", "Downside", "Base", "Upside", "Source", "Owner", "Status"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={i}>
            <td style={{ ...td, color: C.ink }}><input aria-label="Assumption" value={r.key} onChange={(e) => set(i, "key", e.target.value)} style={{ ...fld, width: "100%" }} /></td>
            <td style={td}><input aria-label={`Unit of ${r.key}`} value={r.unit} onChange={(e) => set(i, "unit", e.target.value)} style={{ ...fld, width: 60 }} /></td>
            {["down", "base", "up"].map((k) => <td key={k} style={td}><input aria-label={`${k} for ${r.key}`} type="number" value={r[k]} onChange={(e) => set(i, k, Number(e.target.value))} style={{ ...fld, width: 90 }} /></td>)}
            <td style={td}>{r.source || <span style={{ color: C.muted }}>None</span>}</td>
            <td style={td}>{r.owner}</td>
            <td style={td}><select aria-label={`Status of ${r.key}`} value={r.status} onChange={(e) => set(i, "status", e.target.value)} style={fld}><option>Draft</option><option>Approved</option></select>{r.staleNote && <div style={{ fontSize: 11, color: C.plum }}>Model and package now stale</div>}</td>
          </tr>
        ))}{!rows.length && <tr><td colSpan={8} style={{ ...td, color: C.muted }}>No assumptions yet. They are set at Market and economics (G3).</td></tr>}</tbody>
      </table>
      <button onClick={() => save({ ...c, assumptions: [...rows, { key: "New assumption", unit: "", down: 0, base: 0, up: 0, source: "", owner: c.owner, status: "Draft" }] })} style={{ ...btn, marginTop: 8 }}>Add assumption</button>
      <div style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>The financial engine computes results from approved assumptions only. Forecasts are never shown as fact.</div>
    </Card>
  );
}

export function RisksPanel({ c, save }) {
  const rows = c.blockers || [];
  const [f, setF] = useState({ text: "", severity: "High", owner: "", mitigation: "" });
  const [res, setRes] = useState({});
  return (
    <Card title="Risks and blockers" aside="An open critical blocker stops every pass">
      {rows.map((b) => { const [fg, bg] = SEV_TONE[b.severity] || SEV_TONE.Medium; return (
        <div key={b.id} style={{ borderBottom: `1px solid ${C.line}`, padding: "8px 0", display: "grid", gap: 4 }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}><Pill fg={fg} bg={bg}>{b.severity}</Pill><strong style={{ color: C.ink, fontSize: 13 }}>{b.id}: {b.text}</strong><Pill fg={b.status === "Resolved" ? C.good : C.body} bg={b.status === "Resolved" ? C.goodSoft : C.cream}>{b.status}</Pill></div>
          <div style={{ fontSize: 12, color: C.body }}>Owner {b.owner || "not set"} · Mitigation: {b.mitigation || "none yet"}{b.resolvedBy ? ` · Resolved by ${b.resolvedBy}: ${b.evidence}` : ""}</div>
          {b.status !== "Resolved" && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <input aria-label={`Evidence that ${b.id} is resolved`} value={res[b.id]?.evidence || ""} onChange={(e) => setRes({ ...res, [b.id]: { ...res[b.id], evidence: e.target.value } })} style={fld} placeholder="Evidence it is resolved" />
            <input aria-label={`Approver for ${b.id}`} value={res[b.id]?.by || ""} onChange={(e) => setRes({ ...res, [b.id]: { ...res[b.id], by: e.target.value } })} style={fld} placeholder="Approved by" />
            <button disabled={!res[b.id]?.evidence?.trim() || !res[b.id]?.by?.trim() || res[b.id]?.by?.trim() === b.owner} onClick={() => save({ ...c, blockers: rows.map((x) => (x.id === b.id ? { ...x, status: "Resolved", evidence: res[b.id].evidence, resolvedBy: res[b.id].by } : x)), log: [...c.log, { date: today(), gate: c.gate, decision: `Blocker ${b.id} resolved`, by: res[b.id].by, reason: res[b.id].evidence }] })} style={btn}>Mark resolved</button>
            {res[b.id]?.by?.trim() && res[b.id]?.by?.trim() === b.owner && <span style={{ fontSize: 12, color: C.bad }}>Someone other than the owner approves the resolution.</span>}
          </div>}
        </div>
      ); })}
      {!rows.length && <div style={{ fontSize: 13, color: C.muted }}>No risks recorded.</div>}
      <form onSubmit={(e) => { e.preventDefault(); if (!f.text.trim()) return; save({ ...c, blockers: [...rows, { ...f, id: `BLK-${Date.now() % 1000}`, status: "Open" }] }); setF({ text: "", severity: "High", owner: "", mitigation: "" }); }} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 6, marginTop: 10, background: C.cream, borderRadius: 10, padding: 10 }}>
        <input aria-label="Risk" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} style={fld} placeholder="Risk or blocker" />
        <select aria-label="Severity" value={f.severity} onChange={(e) => setF({ ...f, severity: e.target.value })} style={fld}>{SEVERITIES.map((x) => <option key={x}>{x}</option>)}</select>
        <input aria-label="Risk owner" value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })} style={fld} placeholder="Owner" />
        <input aria-label="Mitigation" value={f.mitigation} onChange={(e) => setF({ ...f, mitigation: e.target.value })} style={fld} placeholder="Mitigation" />
        <button type="submit" style={dark}>Add risk</button>
      </form>
    </Card>
  );
}

export function BudgetJobsPanel({ c, save }) {
  const b = c.budget || { authorised: c.maxSpend || 0, reserved: 0, spent: c.spent || 0 };
  const jobs = c.jobs || [];
  const left = b.authorised - b.reserved - b.spent;
  const [sp, setSp] = useState("");
  const setJob = (id, patch) => save({ ...c, jobs: jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)) });
  return (
    <Card title="Budget and jobs" aside="Budget is reserved before a job starts; work stops at the cap">
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 8 }}>{[["Authorised", R(b.authorised)], ["Reserved", R(b.reserved)], ["Spent", R(b.spent)], ["Left", R(left)]].map(([l, v]) => <div key={l} style={{ flex: "1 1 120px", border: `1px solid ${C.line}`, borderRadius: 10, padding: "8px 10px" }}><div style={{ fontSize: 15, fontWeight: 800, color: l === "Left" && left < 0 ? C.bad : C.ink }}>{v}</div><div style={{ fontSize: 11, color: C.muted }}>{l}</div></div>)}</div>
      {left < 0 && <div role="alert" style={{ fontSize: 12, color: C.bad, marginBottom: 6 }}>Over budget: new paid jobs are stopped and the venture owner is told.</div>}
      <form onSubmit={(e) => { e.preventDefault(); const n = Number(sp); if (!n) return; save({ ...c, spent: (c.spent || 0) + n, budget: { ...b, spent: b.spent + n }, log: [...c.log, { date: today(), gate: c.gate, decision: `Spend recorded: ${R(n)}`, by: c.owner, reason: "Hours and costs against this gate" }] }); setSp(""); }} style={{ display: "flex", gap: 6, marginBottom: 10 }}>
        <input aria-label="Add spend" type="number" min="0" value={sp} onChange={(e) => setSp(e.target.value)} style={fld} placeholder="Add spend (R)" /><button type="submit" style={btn}>Record</button>
      </form>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{["Job", "Gate", "Status", "Cost", "Retries", ""].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
        <tbody>{jobs.map((j) => { const [fg, bg] = JOB_TONE[j.status] || JOB_TONE.QUEUED; return (
          <tr key={j.id}><td style={{ ...td, color: C.ink }}>{j.task}{j.error && <div style={{ fontSize: 11, color: C.bad }}>{j.error}</div>}</td><td style={td}>G{j.gate}</td><td style={td}><Pill fg={fg} bg={bg}>{JOB_LABEL[j.status]}</Pill></td><td style={td}>{R(j.cost)} of {R(j.cap)}</td><td style={td}>{j.retries}</td>
            <td style={{ ...td, textAlign: "right", whiteSpace: "nowrap" }}>{j.status === "FAILED" && j.retries < 3 && <button disabled={left <= 0} onClick={() => setJob(j.id, { status: "QUEUED", retries: j.retries + 1, error: "" })} style={btn}>Retry</button>}{["QUEUED", "RUNNING", "WAITING_INPUT"].includes(j.status) && <button onClick={() => setJob(j.id, { status: "CANCELLED" })} style={btn}>Cancel</button>}</td></tr>
        ); })}{!jobs.length && <tr><td colSpan={6} style={{ ...td, color: C.muted }}>No jobs for this case.</td></tr>}</tbody>
      </table>
      <div style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>Retries rerun only the failed step and never overwrite approved work. Each job is keyed by case, revision, task and inputs, so a retry never charges twice.</div>
    </Card>
  );
}

// ---------- Across cases ----------
export function Portfolio({ goCase }) {
  const [cases] = useCases();
  const live = cases.filter((c) => c.state !== "STOPPED" && c.state !== "ROUTED");
  const byGate = GATES.map((g) => [g, live.filter((c) => c.gate === g.n)]);
  const max = Math.max(1, ...byGate.map(([, l]) => l.length));
  const blockers = cases.flatMap((c) => (c.blockers || []).filter((b) => b.status !== "Resolved").map((b) => ({ ...b, c })));
  const budget = cases.reduce((a, c) => ({ auth: a.auth + (c.budget?.authorised || 0), spent: a.spent + (c.budget?.spent || c.spent || 0) }), { auth: 0, spent: 0 });
  const ageing = live.map((c) => ({ c, days: daysSince([...c.log].reverse().find((l) => /^\d{4}-/.test(l.date))?.date) })).filter((x) => x.days !== null).sort((a, b) => b.days - a.days).slice(0, 5);
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>{[["Live cases", live.length], ["Awaiting a decision", cases.filter((c) => c.state === "AWAITING_DECISION").length], ["Open blockers", blockers.length], ["Recruiting", cases.filter((c) => c.state === "RECRUITING").length], ["Budget used", `${R(budget.spent)} of ${R(budget.auth)}`], ["Legacy records to verify", cases.filter((c) => c.legacy).length]].map(([l, v]) => <div key={l} style={{ flex: "1 1 150px", border: `1px solid ${C.line}`, borderRadius: 12, padding: "10px 14px", background: "#fff" }}><div style={{ fontSize: 20, fontWeight: 800, color: C.ink }}>{v}</div><div style={{ fontSize: 12, color: C.muted }}>{l}</div></div>)}</div>
      <Card title="Pipeline by gate" aside="Live cases only">
        {byGate.map(([g, l]) => <div key={g.n} style={{ display: "grid", gridTemplateColumns: "170px minmax(0,1fr)", gap: 8, alignItems: "center", padding: "3px 0" }}><span style={{ fontSize: 13, color: C.ink }}>G{g.n} {g.short}</span><span style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}><span style={{ display: "inline-block", height: 10, width: `${(l.length / max) * 40}%`, minWidth: l.length ? 8 : 0, background: C.shale, borderRadius: 4 }} />{l.map((c) => <button key={c.id} onClick={() => goCase(c.id)} style={{ ...btn, padding: "1px 7px", fontSize: 11 }}>{c.title}</button>)}</span></div>)}
      </Card>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 12 }}>
        <Card title="Open blockers">{blockers.map((b) => <div key={`${b.c.id}-${b.id}`} style={{ fontSize: 13, padding: "4px 0", borderBottom: `1px solid ${C.line}` }}><Pill fg={(SEV_TONE[b.severity] || SEV_TONE.Medium)[0]} bg={(SEV_TONE[b.severity] || SEV_TONE.Medium)[1]}>{b.severity}</Pill> <button onClick={() => goCase(b.c.id)} style={{ background: "none", border: 0, color: C.ink, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", fontSize: 13, padding: 0 }}>{b.c.title}</button>: {b.text}</div>)}{!blockers.length && <div style={{ fontSize: 13, color: C.muted }}>None open.</div>}</Card>
        <Card title="Waiting longest" aside="Days since the last decision">{ageing.map(({ c, days }) => <div key={c.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "4px 0", borderBottom: `1px solid ${C.line}` }}><button onClick={() => goCase(c.id)} style={{ background: "none", border: 0, color: C.ink, cursor: "pointer", fontFamily: "inherit", fontSize: 13, padding: 0, textAlign: "left" }}>{c.title} · G{c.gate}</button><strong style={{ color: days > 21 ? C.bad : C.ink }}>{days} days</strong></div>)}</Card>
        <Card title="Scores and evidence">{live.filter((c) => c.gate >= 1 && c.gate <= 4).map((c) => { const sc = scoreCase(c); const [l, t] = band(sc.total); return <div key={c.id} style={{ display: "grid", gap: 2, fontSize: 13, padding: "5px 0", borderBottom: `1px solid ${C.line}` }}><button onClick={() => goCase(c.id)} style={{ background: "none", border: 0, color: C.ink, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", fontSize: 13, padding: 0, textAlign: "left" }}>{c.title}</button><span style={{ fontSize: 12 }}>Score {sc.total === null ? "–" : sc.total} · coverage {sc.coverage}% · <span style={{ color: t === "good" ? C.good : t === "bad" ? C.bad : C.warn }}>{l}</span></span></div>; })}</Card>
      </div>
      <div style={{ fontSize: 12, color: C.muted }}>Legacy records: the five ventures packaged before the studio. Their earlier gates are marked unverified; nobody's approval is assumed.</div>
    </div>
  );
}

export function ReviewInbox({ goCase }) {
  const [cases] = useCases();
  const due = cases.filter((c) => ["AWAITING_DECISION", "HELD"].includes(c.state) || (c.state === "ASSESSING" && (c.checks?.[c.gate] || []).length >= GATES[c.gate].need.length));
  return (
    <Card title="Review inbox" aside="Decisions waiting for a person">
      {due.map((c) => { const sc = scoreCase(c); const open = (c.blockers || []).filter((b) => b.status !== "Resolved"); return (
        <div key={c.id} style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: 10, alignItems: "center", padding: "8px 0", borderBottom: `1px solid ${C.line}` }}>
          <div><strong style={{ color: C.ink }}>{c.title}</strong> <Pill>G{c.gate} {GATES[c.gate].short}</Pill> <Pill>{STATES[c.state] || c.state}</Pill>{c.legacy && <> <Pill fg={C.plum} bg="#EDE7F6">Legacy: verify</Pill></>}
            <div style={{ fontSize: 12, color: C.body }}>Decides: {GATES[c.gate].owner} · score {sc.total === null ? "not yet" : sc.total} · coverage {sc.coverage}% · {(c.claims || []).length} claims · {open.length} open blocker{open.length === 1 ? "" : "s"} · spent {R(c.budget?.spent || c.spent)} of {R(c.budget?.authorised || c.maxSpend)}</div>
            {c.hold && <div style={{ fontSize: 12, color: C.warn }}>Held for: {c.hold.fact} (review {c.hold.review})</div>}
          </div>
          <button onClick={() => goCase(c.id)} style={dark}>Review</button>
        </div>
      ); })}
      {!due.length && <div style={{ fontSize: 13, color: C.muted }}>Nothing waiting.</div>}
    </Card>
  );
}

export function JobMonitor({ goCase }) {
  const [cases, setCases] = useCases();
  const jobs = cases.flatMap((c) => (c.jobs || []).map((j) => ({ ...j, c })));
  const set = (c, id, patch) => setCases(cases.map((x) => (x.id === c.id ? { ...x, jobs: x.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)) } : x)));
  const cost = jobs.reduce((a, j) => a + (j.cost || 0), 0);
  return (
    <Card title="Job monitor" aside={`${jobs.length} jobs · ${R(cost)} of AI and research cost`}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{["Job", "Case", "Gate", "Status", "Cost", "Retries", ""].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
        <tbody>{jobs.map((j) => { const [fg, bg] = JOB_TONE[j.status] || JOB_TONE.QUEUED; return (
          <tr key={`${j.c.id}-${j.id}`}><td style={{ ...td, color: C.ink }}>{j.task}{j.error && <div style={{ fontSize: 11, color: C.bad }}>{j.error}</div>}</td><td style={td}><button onClick={() => goCase(j.c.id)} style={{ background: "none", border: 0, color: C.ink, cursor: "pointer", fontFamily: "inherit", fontSize: 13, padding: 0, textAlign: "left" }}>{j.c.title}</button></td><td style={td}>G{j.gate}</td><td style={td}><Pill fg={fg} bg={bg}>{JOB_LABEL[j.status]}</Pill></td><td style={td}>{R(j.cost)} of {R(j.cap)}</td><td style={td}>{j.retries}</td>
            <td style={{ ...td, textAlign: "right", whiteSpace: "nowrap" }}>{j.status === "FAILED" && j.retries < 3 && <button onClick={() => set(j.c, j.id, { status: "QUEUED", retries: j.retries + 1, error: "" })} style={btn}>Retry</button>}{["QUEUED", "RUNNING", "WAITING_INPUT"].includes(j.status) && <button onClick={() => set(j.c, j.id, { status: "CANCELLED" })} style={btn}>Cancel</button>}</td></tr>
        ); })}</tbody>
      </table>
      <div style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>In the backend round these run on Firebase with a durable queue: checkpoints, up to three retries with back-off, then a failed-jobs list. Nothing publishes, appoints a founder or spends past the budget on its own.</div>
    </Card>
  );
}

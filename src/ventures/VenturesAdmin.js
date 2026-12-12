/**
 * BIG Ventures admin (/admin/ventures): files per venture with versions and access levels, founder pre-vetting
 * (automated score, committee approves or vetoes), applications with two independent reviews and a panel decision,
 * and the portfolio of launched ventures. Ideas and cases before release are in BIG Ideas (/admin/ideas). Front-end round: file records are metadata only; the files go to secure storage in the backend round.
 */
import React, { useState } from "react";
import { planLabel } from "../config/subscriptionsConfig";
import { VENTURES, STAGES, CHECKS, LEVEL_OF, RUBRIC, rubricScore, reviewsAgree, useVentureFiles, useFounderQueue, useApplicants, SAMPLE_PORTFOLIO } from "./ventures";

const C = { ink: "#3E2723", body: "#5D4037", muted: "#8D6E63", line: "#D7CCC8", cream: "#F5F2F0", shale: "#4E342E", good: "#2E7D32", goodSoft: "#E8F5E9", warn: "#B26A00", warnSoft: "#FFF4E0", bad: "#B23B2E", badSoft: "#FBE9E7" };
const btn = { display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${C.muted}`, background: "#fff", color: C.body, borderRadius: 8, padding: "5px 11px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const dark = { ...btn, background: C.shale, color: "#fff", borderColor: C.shale };
const fld = { border: `1px solid ${C.line}`, borderRadius: 8, padding: "5px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: C.ink };
const th = { textAlign: "left", fontSize: 12, color: C.muted, fontWeight: 700, padding: "8px 10px", borderBottom: `2px solid ${C.line}` };
const td = { padding: "8px 10px", borderBottom: `1px solid ${C.line}`, fontSize: 13, color: C.body, verticalAlign: "top" };
const Pill = ({ fg = C.body, bg = C.cream, children }) => <span style={{ fontSize: 12, fontWeight: 700, color: fg, background: bg, borderRadius: 999, padding: "3px 9px", whiteSpace: "nowrap" }}>{children}</span>;
const ACCESS = [["Free", `Everyone (${planLabel("Free")})`], ["member", "Paid members (any paid plan)"], ["shortlist", "Shortlist, after confidentiality terms"], ["selected", "Selected founder, after signatures"]];
const accessLabel = (k) => (ACCESS.find((a) => a[0] === k) || [k, k])[1];
const today = () => new Date().toISOString().slice(0, 10);
const bumped = (v) => { const m = String(v).match(/^(.*?)(\d+)(?:\.(\d+))?$/); return m ? `${m[1]}${m[2]}.${Number(m[3] || 0) + 1}` : `${v}.1`; };

function Files() {
  const [files, setFiles] = useVentureFiles();
  const [pick, setPick] = useState(VENTURES[0].id);
  const [msg, setMsg] = useState("");
  const list = files[pick] || [];
  const update = (id, patch, note) => { setFiles({ ...files, [pick]: list.map((f) => (f.id === id ? { ...f, ...patch, history: [{ date: today(), note }, ...(f.history || [])] } : f)) }); setMsg(note); };
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <label style={{ fontSize: 13, color: C.body, display: "flex", gap: 6, alignItems: "center" }}>Venture <select value={pick} onChange={(e) => setPick(e.target.value)} style={fld}>{VENTURES.filter((v) => v.files).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
        <button onClick={() => setFiles({ ...files, [pick]: [...list, { id: `${pick}-${Date.now()}`, name: "New file", level: "selected", version: "1", uploadedBy: "BIG Opportunities lead", date: today(), history: [{ date: today(), note: "Added" }] }] })} style={btn}>Add a file</button>
        {msg && <span role="status" style={{ fontSize: 12, color: C.good, fontWeight: 600 }}>{msg}</span>}
      </div>
      <div style={{ fontSize: 12, color: C.muted }}>Front-end preview: this records file names, versions and access only. The files themselves are uploaded to secure storage in the backend round and never go into the code repository.</div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 820 }}>
          <thead><tr>{["File", "Who can open it", "Version", "Last change", "History", ""].map((h, i) => <th key={i} style={th}>{h}</th>)}</tr></thead>
          <tbody>{list.map((f) => (
            <tr key={f.id}>
              <td style={td}><input aria-label="File name" value={f.name} onChange={(e) => setFiles({ ...files, [pick]: list.map((x) => (x.id === f.id ? { ...x, name: e.target.value } : x)) })} style={{ ...fld, width: "100%" }} /></td>
              <td style={td}><select aria-label={`Access for ${f.name}`} value={f.level} onChange={(e) => update(f.id, { level: e.target.value }, `${f.name}: access changed to ${accessLabel(e.target.value)}`)} style={fld}>{ACCESS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></td>
              <td style={{ ...td, fontWeight: 700, color: C.ink }}>{f.version}</td>
              <td style={td}>{f.date}<div style={{ fontSize: 11, color: C.muted }}>{f.uploadedBy}</div></td>
              <td style={{ ...td, fontSize: 12 }}>{(f.history || []).slice(0, 2).map((h, i) => <div key={i}>{h.date}: {h.note}</div>)}{!(f.history || []).length && "–"}</td>
              <td style={{ ...td, textAlign: "right" }}>
                <label style={{ ...btn, cursor: "pointer" }}>Upload new version<input type="file" style={{ display: "none" }} aria-label={`Upload a new version of ${f.name}`} onChange={(e) => { const file = e.target.files[0]; e.target.value = ""; if (file) update(f.id, { version: bumped(f.version), date: today() }, `${f.name}: new version ${bumped(f.version)} (${file.name}); founders with access are told`); }} /></label>
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div style={{ fontSize: 12, color: C.muted }}>Old versions are kept. Shortlisted founders see which version they hold; access ends when someone withdraws or their access period runs out.</div>
    </div>
  );
}

function Vetting() {
  const [q, setQ] = useFounderQueue();
  const [why, setWhy] = useState({});
  const decide = (id, committee) => setQ(q.map((x) => (x.id === id ? { ...x, committee, reason: why[id] || "", decided: today() } : x)));
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ fontSize: 13, color: C.body }}>Pre-vetting: scores are automatic, and the committee approves or vetoes each founder with a reason; a founder can ask for a second review. Selection for a venture happens later, under Applications.</div>
      {q.map((x) => { const failed = CHECKS.filter(([k]) => x.checks[k] === "failed"); const lvl = LEVEL_OF(x.score, x.committee); return (
        <div key={x.id} style={{ border: `1px solid ${C.line}`, borderLeft: `5px solid ${failed.length ? C.bad : x.committee === "approved" ? C.good : C.warn}`, borderRadius: 12, padding: 12, display: "grid", gap: 6 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><strong style={{ color: C.ink }}>{x.name}</strong><span style={{ display: "flex", gap: 6 }}><Pill>{x.score} automatic</Pill><Pill fg={x.committee === "approved" ? C.good : x.committee === "veto" ? C.bad : C.warn} bg={x.committee === "approved" ? C.goodSoft : x.committee === "veto" ? C.badSoft : C.warnSoft}>{lvl}</Pill></span></div>
          <div style={{ fontSize: 13, color: C.body }}>{x.background} · Sector fit: {x.sectors}</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{CHECKS.map(([k, l]) => <Pill key={k} fg={x.checks[k] === "passed" ? C.good : x.checks[k] === "failed" ? C.bad : C.muted} bg={x.checks[k] === "passed" ? C.goodSoft : x.checks[k] === "failed" ? C.badSoft : "#F2F2F2"}>{l}: {x.checks[k]}</Pill>)}</div>
          {x.committee ? <div style={{ fontSize: 12, color: C.muted }}>Decided {x.decided}{x.reason ? `: ${x.reason}` : ""}. <button onClick={() => decide(x.id, "")} style={btn}>Reopen</button></div> : (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <input aria-label={`Reason for ${x.name}`} placeholder="Reason (required for a veto)" value={why[x.id] || ""} onChange={(e) => setWhy({ ...why, [x.id]: e.target.value })} style={{ ...fld, flex: "1 1 260px" }} />
              <button onClick={() => decide(x.id, "approved")} disabled={failed.length > 0 && !(why[x.id] || "").trim()} style={{ ...dark, opacity: failed.length && !(why[x.id] || "").trim() ? 0.45 : 1 }}>Approve</button>
              <button onClick={() => decide(x.id, "veto")} disabled={!(why[x.id] || "").trim()} style={{ ...btn, opacity: (why[x.id] || "").trim() ? 1 : 0.45 }}>Veto</button>
              {failed.length > 0 && <span style={{ fontSize: 12, color: C.bad }}>A failed check: approving needs a reason.</span>}
            </div>
          )}
        </div>
      ); })}
    </div>
  );
}

function Reviews({ a, save }) {
  const [r, setR] = useState({ by: "", conflict: "None declared", scores: {} });
  const reviews = a.reviews || [];
  const clean = reviews.filter((x) => x.conflict === "None declared");
  const add = (e) => { e.preventDefault(); if (!r.by.trim() || RUBRIC.some(([k]) => r.scores[k] === undefined) || reviews.find((x) => x.by === r.by.trim())) return; save({ ...a, reviews: [...reviews, { by: r.by.trim(), conflict: r.conflict, r: r.scores }] }); setR({ by: "", conflict: "None declared", scores: {} }); };
  return (
    <div style={{ display: "grid", gap: 6, background: C.cream, borderRadius: 10, padding: 10, marginTop: 6 }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{["Reviewer", "Conflict", ...RUBRIC.map((x) => x[1]), "Score"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
        <tbody>{reviews.map((x) => <tr key={x.by}><td style={td}>{x.by}</td><td style={{ ...td, color: x.conflict === "None declared" ? C.body : C.bad }}>{x.conflict}</td>{RUBRIC.map(([k]) => <td key={k} style={td}>{x.r[k]}</td>)}<td style={{ ...td, fontWeight: 700, color: C.ink }}>{rubricScore(x.r)}</td></tr>)}{!reviews.length && <tr><td colSpan={RUBRIC.length + 3} style={{ ...td, color: C.muted }}>No reviews yet.</td></tr>}</tbody>
      </table>
      {clean.length >= 2 && <div style={{ fontSize: 12, color: reviewsAgree(clean[0].r, clean[1].r) ? C.good : C.warn }}>{reviewsAgree(clean[0].r, clean[1].r) ? "The two independent reviews agree within 15 points." : "The reviews differ by more than 15 points: the panel discusses before deciding."}</div>}
      {reviews.length < 2 && <form onSubmit={add} style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <input aria-label="Reviewer" value={r.by} onChange={(e) => setR({ ...r, by: e.target.value })} style={fld} placeholder="Reviewer" />
        <select aria-label="Conflict" value={r.conflict} onChange={(e) => setR({ ...r, conflict: e.target.value })} style={fld}><option>None declared</option><option>Conflict declared: steps aside</option></select>
        {RUBRIC.map(([k, l]) => <select key={k} aria-label={l} value={r.scores[k] ?? ""} onChange={(e) => setR({ ...r, scores: { ...r.scores, [k]: Number(e.target.value) } })} style={fld}><option value="">{l}</option>{[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select>)}
        <button type="submit" style={btn}>Add review</button>
      </form>}
      <div style={{ fontSize: 11, color: C.muted }}>Rubric published before applications open. References: {a.references || "Not requested"}. An existing SME's BIG Score is assessed separately from the founder.</div>
    </div>
  );
}

function Applications() {
  const [apps, setApps] = useApplicants();
  const [open, setOpen] = useState("");
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ fontSize: 13, color: C.body }}>The founder BIG Score pre-vets. For each venture, two independent reviewers score a practical task on the published rubric, then a panel selects, reopens or withdraws. No payment buys selection.</div>
      {VENTURES.filter((v) => v.status === "open").map((v) => { const list = apps[v.id] || []; const reserved = list.find((a) => a.stage.startsWith("Terms")); const save = (n) => setApps({ ...apps, [v.id]: list.map((x) => (x.id === n.id ? n : x)) }); return (
        <div key={v.id} style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 6 }}><strong style={{ color: C.ink }}>{v.name}</strong><span style={{ fontSize: 12, color: C.muted }}>{list.length} applicant{list.length === 1 ? "" : "s"} · closes {v.closes}</span></div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["Founder", "Pre-vetting score", "Confidentiality", "Reviews", "Stage", ""].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{list.map((a) => { const clean = (a.reviews || []).filter((x) => x.conflict === "None declared"); const canPanel = clean.length >= 2; return (
              <React.Fragment key={a.id}>
                <tr><td style={{ ...td, color: C.ink, fontWeight: 600 }}>{a.name}</td><td style={td}>{a.score} · {a.level}</td><td style={td}>{a.nda ? "Signed" : "Not yet"}</td><td style={td}>{clean.length} of 2{clean.length >= 2 ? ` · ${Math.round(clean.reduce((s2, x) => s2 + rubricScore(x.r), 0) / clean.length)}` : ""}</td>
                  <td style={td}><select aria-label={`Stage for ${a.name}`} value={a.stage} onChange={(e) => { const val = e.target.value; if (val.startsWith("Terms") && reserved && reserved.id !== a.id) return; if (STAGES.indexOf(val) >= STAGES.indexOf("Panel decision") && !canPanel) return; save({ ...a, stage: val }); }} style={fld}>{STAGES.map((s2) => <option key={s2} disabled={(s2.startsWith("Terms") && reserved && reserved.id !== a.id) || (STAGES.indexOf(s2) >= STAGES.indexOf("Panel decision") && !canPanel)}>{s2}</option>)}</select></td>
                  <td style={{ ...td, textAlign: "right" }}><button onClick={() => setOpen(open === a.id ? "" : a.id)} style={btn}>{open === a.id ? "Close reviews" : "Reviews"}</button></td></tr>
                {open === a.id && <tr><td colSpan={6} style={{ padding: "0 10px 10px" }}><Reviews a={a} save={save} /></td></tr>}
              </React.Fragment>
            ); })}{!list.length && <tr><td colSpan={6} style={{ ...td, color: C.muted }}>No applicants yet.</td></tr>}</tbody>
          </table>
          <div style={{ fontSize: 12, color: C.muted, marginTop: 6 }}>The panel decision needs two reviews without a conflict. Only one founder can be at the terms stage at a time. A person moves every stage; nothing is awarded automatically.</div>
        </div>
      ); })}
    </div>
  );
}

function Portfolio() {
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ fontSize: 13, color: C.body }}>Launched ventures, from their Growth Suite workspaces (with the founder's consent). Equity is earned only when a milestone is accepted with evidence.</div>
      {SAMPLE_PORTFOLIO.map((p) => (
        <div key={p.id} style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: 12, display: "grid", gap: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><strong style={{ color: C.ink }}>{p.name}</strong><span style={{ fontSize: 12, color: C.muted }}>Founder: {p.founder} · launched {p.launched}</span></div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>{[["Cash", `R${(p.cash / 1000).toFixed(0)}k`], ["Runway", `${p.runwayMonths} months`], ["Customers", p.customers], ["Open incidents", p.incidents], ["Equity earned", `${p.milestones.filter((m) => m[2] === "earned").reduce((n, m) => n + m[1], 0)} of ${p.milestones.reduce((n, m) => n + m[1], 0)} points`]].map(([l, n]) => <div key={l} style={{ flex: "1 1 120px", border: `1px solid ${C.line}`, borderRadius: 10, padding: "8px 10px" }}><div style={{ fontSize: 18, fontWeight: 800, color: C.ink }}>{n}</div><div style={{ fontSize: 12, color: C.muted }}>{l}</div></div>)}</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{p.milestones.map(([m, pts, st]) => <Pill key={m} fg={st === "earned" ? C.good : st === "due" ? C.warn : C.muted} bg={st === "earned" ? C.goodSoft : st === "due" ? C.warnSoft : "#F2F2F2"}>{m}: {pts} {st}</Pill>)}</div>
        </div>
      ))}
    </div>
  );
}

export default function VenturesAdmin() {
  const [tab, setTab] = useState("files");
  return (
    <div style={{ padding: 24, display: "grid", gap: 14, maxWidth: 1300 }}>
      <div><h1 style={{ margin: 0, fontSize: 26, color: C.ink }}>BIG Ventures</h1><p style={{ margin: "4px 0 0", fontSize: 14, color: C.body }}>Released ventures: files and who can open them, founder pre-vetting, applications and reviews, and the portfolio. Earlier stages are in <a href="/admin/ideas">BIG Ideas</a>.</p></div>
      <div role="tablist" aria-label="BIG Ventures admin" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {[["files", "Ventures and files"], ["vetting", "Founder vetting"], ["apps", "Applications"], ["portfolio", "Portfolio"]].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} style={tab === k ? dark : btn}>{l}</button>)}
      </div>
      {tab === "files" && <Files />}
      {tab === "vetting" && <Vetting />}
      {tab === "apps" && <Applications />}
      {tab === "portfolio" && <Portfolio />}
    </div>
  );
}

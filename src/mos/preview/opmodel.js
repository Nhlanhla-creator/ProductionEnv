/**
 * Operating model: how the business actually makes money and delivers, for the company chosen in Setup.
 * Parts that live only here (overview, customers, competitors, partners, capabilities, the best-practice check)
 * are edited here by their owner, with a change history, a last-reviewed date and optional CEO approval.
 * Figures owned elsewhere (rates, costs, fleet, people, structure, systems) are read-only and link to their source.
 * Edits are saved with the company (session.js).
 */
import React, { useMemo, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, PieChart, Pie } from "recharts";
import { ResponsiveContainer } from "./chartKit";
import { Users, Target, Coins, Wallet, Workflow, Boxes, Handshake, Clock3, Pencil, Plus, X, Check, History as HistoryIcon, ShieldCheck, ArrowUpRight, Sparkles } from "lucide-react";
import { T, Card, Grid, Pill, ModuleTag, Icon, BuildsOn, th, td, ViewSwitch, PALETTE as P, tint } from "./ui";
import { FLEET, PEOPLE_BY_MODULE, SYSTEMS, moduleById } from "./data";
import { DiagramTree, ValueChainMap, STRUCTURE_NODES, ORG_NODES } from "./views";
import { useKpiSource } from "./report";
import { SAMPLE_REGISTERS } from "./sample";
import { OPMODELS } from "./opmodelData";
import { useSession, peekSession } from "./session";

// Best-practice elements of a business model, drawn from the Business Model Canvas, the four-box model
// (customer value, profit formula, key resources, key processes), the Operating Model Canvas, Porter's
// competitive advantage and the Lean Canvas, and where each one lives in Growth Suite.
const ELEMENTS = [
  ["Customer segments", "Business Model Canvas", "customers"],
  ["Value proposition", "Canvas, four-box model", "customers"],
  ["Channels: how we win work", "Business Model Canvas", "customers"],
  ["Customer relationships and contracts", "Business Model Canvas", "customers"],
  ["Competitive advantage and competitors", "Porter, Lean Canvas", "customers"],
  ["Revenue streams and pricing", "Canvas, four-box model", "revenue"],
  ["Cost structure", "Business Model Canvas", "cost"],
  ["Profit formula and unit economics", "Four-box model", "cost"],
  ["Key activities and value chain", "Canvas, Porter", "chain"],
  ["Key resources: fleet, people, data", "Canvas, four-box model", "assets"],
  ["Capabilities: what we must be good at", "Four-box model, Operating Model Canvas", "partners"],
  ["Key partners and suppliers", "Business Model Canvas", "partners"],
  ["Organisation and roles", "Operating Model Canvas", "org"],
  ["Locations and sites", "Operating Model Canvas", "structure"],
  ["Information and systems", "Operating Model Canvas", "assets"],
  ["Management system (the MOS)", "Operating Model Canvas", "mos"],
  ["Licence to operate and regulation", "Industry practice, ESG", "partners"],
  ["Capital and funding structure", "Finance practice", "funding"],
  ["Key risks and assumptions", "Lean Canvas", "risk"],
  ["Growth options and scalability", "Strategy practice", "strategy"],
];

const BOXES = [
  { key: "customers", title: "Customers", icon: Users, color: P.petrol, owner: "Commercial" },
  { key: "value", title: "What we promise", icon: Target, color: P.teal, owner: "Commercial" },
  { key: "earn", title: "How we earn", icon: Coins, color: T.shale, owner: "Commercial contracts", auto: "revenue" },
  { key: "cost", title: "Cost structure", icon: Wallet, color: T.shale, owner: "Finance accounts", auto: "cost" },
  { key: "activities", title: "Key activities", icon: Workflow, color: P.copper, owner: "Production" },
  { key: "resources", title: "Key resources", icon: Boxes, color: P.sienna, owner: "Engineering" },
  { key: "partners", title: "Key partners and suppliers", icon: Handshake, color: P.sage, owner: "Supply" },
  { key: "rhythm", title: "How we run it", icon: Clock3, color: P.violet, owner: "Managing director" },
];

const VIEWS = [
  { id: "canvas", label: "Overview" },
  { id: "customers", label: "Customers, value and competition" },
  { id: "revenue", label: "How we earn" },
  { id: "cost", label: "Cost structure" },
  { id: "chain", label: "Value chain" },
  { id: "structure", label: "Site structure" },
  { id: "org", label: "Org chart" },
  { id: "assets", label: "Assets and systems" },
  { id: "partners", label: "Partners and capabilities" },
  { id: "check", label: "Best-practice check" },
];
const STREAM_COLORS = [T.shale, "#6D4C41", P.copper, "#9E9E9E", "#D0D0D0"];
const axis = { tick: { fontSize: 11, fill: T.muted }, axisLine: false, tickLine: false };
const tip = { contentStyle: { borderRadius: 10, border: `1px solid ${T.line}`, fontSize: 12 }, cursor: { fill: "rgba(62,39,35,0.04)" } };
const Note = ({ children }) => <div style={{ fontSize: 12, color: T.muted, marginTop: 10, lineHeight: 1.5 }}>{children}</div>;
const btn = { display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const dark = { ...btn, background: T.shale, color: "#fff", border: `1px solid ${T.shale}` };
const input = { border: `1px solid ${T.line}`, borderRadius: 7, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", color: T.ink, width: "100%", boxSizing: "border-box", background: "#fff" };
const money = (v) => (v >= 100 ? `R${Math.round(v)}m` : v >= 1 ? `R${v.toFixed(1)}m` : `R${Math.round(v * 1000)}k`);
const nowLabel = () => new Date().toLocaleString("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// ─── Starting values; edits are saved with the company (session.js) ───────────
const blank = { blank: true, name: "", canvas: Object.fromEntries(BOXES.filter((b) => !b.auto).map((b) => [b.key, []])), earn: [], revenue: [], costs: [], cash: [], segments: [], edge: [], edgeGap: "", competitors: [], partners: [], capabilities: [], partly: [], chain: { stages: [], support: [], flow: "" }, org: [], people: [], systems: [] };
const seed = (m) => ({
  data: {
    ...Object.fromEntries(Object.entries(m.canvas).map(([k, v]) => [`canvas:${k}`, v])),
    segments: m.segments, edge: m.edge, competitors: m.competitors, partners: m.partners, capabilities: m.capabilities,
    elements: Object.fromEntries(ELEMENTS.map(([n]) => [n, { st: m.blank ? "missing" : m.partly.includes(n) ? "partly" : "done", note: "" }])),
  },
  history: [], reviewed: {}, pending: {}, approval: false,
});

function useOpStore(reg, model) {
  const key = reg || "none";
  const [saved, setSaved] = useSession(`opmodel:${key}`, () => (model ? seed(model) : null));
  const s = saved || (model ? seed(model) : undefined);
  // The edits below change a copy, so screens re-render and the saved record is only ever replaced whole.
  const set = (fn) => setSaved(() => { const copy = JSON.parse(JSON.stringify(s)); fn(copy); return copy; });
  const log = (s, section, what) => s.history.unshift({ when: nowLabel(), who: "You (managing director)", section, what });
  return {
    s,
    save: (section, label, value, what) => set((s) => {
      if (s.approval) { s.pending[section] = { value, what, when: nowLabel() }; log(s, label, `Proposed: ${what}. Waiting for the CEO.`); }
      else { s.data[section] = value; log(s, label, what); }
    }),
    approve: (section, label) => set((s) => { s.data[section] = s.pending[section].value; log(s, label, `Approved by the CEO: ${s.pending[section].what}`); delete s.pending[section]; }),
    reject: (section, label) => set((s) => { log(s, label, `Rejected by the CEO: ${s.pending[section].what}`); delete s.pending[section]; }),
    reviewed: (section, label) => set((s) => { s.reviewed[section] = nowLabel(); log(s, label, "Marked as reviewed, no change"); }),
    setApproval: (on) => set((s) => { s.approval = on; log(s, "Settings", on ? "Changes now need the CEO's approval" : "Changes apply straight away"); }),
  };
}

// ─── Editors ──────────────────────────────────────────────────────────────────
function ListEditor({ value, onChange, label }) {
  return (
    <div style={{ display: "grid", gap: 6 }}>
      {value.map((v, i) => (
        <div key={i} style={{ display: "flex", gap: 6 }}>
          <input aria-label={`${label} ${i + 1}`} style={input} value={v} onChange={(e) => onChange(value.map((x, j) => (j === i ? e.target.value : x)))} />
          <button aria-label={`Remove ${label} ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))} style={{ ...btn, padding: "4px 7px" }}><X size={13} aria-hidden="true" /></button>
        </div>
      ))}
      <button onClick={() => onChange([...value, ""])} style={{ ...btn, justifySelf: "start" }}><Plus size={13} aria-hidden="true" /> Add</button>
    </div>
  );
}

function TableEditor({ cols, value, onChange, label }) {
  const setCell = (r, c, v) => onChange(value.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v : x)) : row)));
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: cols.length * 140 }}>
          <thead><tr>{cols.map((c) => <th key={c.label} style={th}>{c.label}</th>)}<th style={th}><span className="sr-only">Remove</span></th></tr></thead>
          <tbody>{value.map((row, r) => (
            <tr key={r}>
              {cols.map((c, j) => (
                <td key={c.label} style={{ ...td, padding: 5 }}>
                  {c.options
                    ? <select aria-label={`${c.label}, row ${r + 1}`} style={input} value={row[j]} onChange={(e) => setCell(r, j, c.num ? +e.target.value : e.target.value)}>{c.options.map((o) => <option key={o} value={o}>{o}</option>)}</select>
                    : <input aria-label={`${c.label}, row ${r + 1}`} style={input} value={row[j]} onChange={(e) => setCell(r, j, e.target.value)} />}
                </td>
              ))}
              <td style={{ ...td, padding: 5, width: 34 }}><button aria-label={`Remove ${label} row ${r + 1}`} onClick={() => onChange(value.filter((_, i) => i !== r))} style={{ ...btn, padding: "4px 7px" }}><X size={13} aria-hidden="true" /></button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <button onClick={() => onChange([...value, cols.map((c) => (c.options ? c.options[0] : ""))])} style={{ ...btn, justifySelf: "start" }}><Plus size={13} aria-hidden="true" /> Add a row</button>
    </div>
  );
}

/** A section owned and edited here: owner, last reviewed, edit, pending approval. */
function EditCard({ st, section, title, aside, owner, accent, view, edit, check }) {
  const { s } = st;
  const [draft, setDraft] = useState(null);
  const [err, setErr] = useState("");
  const pend = s.pending[section];
  const start = () => { setDraft(JSON.parse(JSON.stringify(s.data[section]))); setErr(""); };
  const save = () => {
    const bad = check ? check(draft) : "";
    if (bad) { setErr(bad); return; }
    st.save(section, title, draft, "Edited");
    setDraft(null);
  };
  return (
    <Card title={title} accent={accent} aside={
      <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
        {aside && <span>{aside}</span>}
        <Pill color={T.body} bg="#F2F2F2">Owner: {owner}</Pill>
        <span style={{ fontSize: 11, color: T.muted }}>{s.reviewed[section] ? `Reviewed ${s.reviewed[section]}` : "Not reviewed yet"}</span>
        {!draft && !pend && <button onClick={start} style={btn} aria-label={`Edit ${title}`}><Pencil size={12} aria-hidden="true" /> Edit</button>}
        {!draft && !pend && <button onClick={() => st.reviewed(section, title)} style={btn} aria-label={`Mark ${title} as reviewed`}><Check size={12} aria-hidden="true" /> Reviewed</button>}
      </span>
    }>
      {pend && (
        <div role="status" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", background: T.warnSoft, border: `1px solid ${tint(T.warn, "55")}`, borderRadius: 10, padding: "8px 12px", marginBottom: 12, fontSize: 13 }}>
          <ShieldCheck size={15} color={T.warn} aria-hidden="true" />
          <span style={{ flex: 1, color: T.ink }}>A change from {pend.when} is waiting for the CEO. The page shows the current version until it is approved.</span>
          <button onClick={() => st.approve(section, title)} style={dark}>Approve (as CEO)</button>
          <button onClick={() => st.reject(section, title)} style={btn}>Reject</button>
        </div>
      )}
      {draft ? (
        <div style={{ display: "grid", gap: 10 }}>
          {edit(draft, setDraft)}
          {err && <div role="alert" style={{ fontSize: 12, color: T.bad, fontWeight: 600 }}>{err}</div>}
          <div style={{ display: "flex", gap: 6 }}>
            <button onClick={save} style={dark}><Check size={13} aria-hidden="true" /> {s.approval ? "Send for approval" : "Save changes"}</button>
            <button onClick={() => setDraft(null)} style={btn}>Cancel</button>
          </div>
        </div>
      ) : view(s.data[section])}
    </Card>
  );
}

/** A read-only figure that is owned somewhere else. */
const FromSource = ({ label, onClick }) => (
  <button onClick={onClick} style={{ ...btn, color: T.brand, borderColor: tint(T.brand, "44"), background: T.cream }}>
    {label} <ArrowUpRight size={12} aria-hidden="true" />
  </button>
);

// ─── Views ────────────────────────────────────────────────────────────────────
function Hero({ m }) {
  const rev = m.revenue.reduce((n, r) => n + r.monthly, 0);
  const cost = m.costs.reduce((n, c) => n + c.amount, 0);
  const fixed = m.costs.filter((c) => c.type === "Fixed").reduce((n, c) => n + c.amount, 0);
  const top = m.segments.map((r) => parseFloat(r[6])).filter((x) => !Number.isNaN(x));
  const people = (m.people || PEOPLE_BY_MODULE.map((p) => [p.module, p.count])).reduce((n, p) => n + p[1], 0);
  const stats = [
    ["Revenue a month", rev ? money(rev) : "–"],
    ["Margin before interest", rev ? `${Math.round(((rev - cost) / rev) * 100)}%` : "–"],
    ["Fixed share of cost", cost ? `${Math.round((fixed / cost) * 100)}%` : "–"],
    ["Break-even", m.breakEven || "–"],
    ["Largest segment", top.length ? `${Math.max(...top)}% of revenue` : "–"],
    ["People", people || "–"],
  ];
  return (
    <section style={{ position: "relative", overflow: "hidden", borderRadius: 16, background: `linear-gradient(120deg, ${T.shale} 0%, #4E342E 55%, #6D4C41 100%)`, color: "#fff", padding: "20px 22px" }}>
      <svg aria-hidden="true" width="320" height="180" viewBox="0 0 320 180" style={{ position: "absolute", right: -40, top: -30, opacity: 0.12 }}>
        {[0, 1, 2, 3].map((i) => <circle key={i} cx="220" cy="90" r={30 + i * 28} fill="none" stroke="#fff" strokeWidth="2" />)}
      </svg>
      <div style={{ fontSize: 12, color: "#D7CCC8", fontWeight: 600 }}>Operating model</div>
      <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -0.3, marginTop: 2 }}>{m.name}</div>
      <div style={{ fontSize: 13, color: "#EFEBE9", marginTop: 4, maxWidth: 720, lineHeight: 1.5 }}>How the strategy is delivered day to day: who we serve, what we promise, how we earn, what it costs and what we need to do it. Every KPI, plan and RAP hangs off this picture.</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 10, marginTop: 16 }}>
        {stats.map(([l, v]) => (
          <div key={l} style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.14)", borderRadius: 12, padding: "10px 12px" }}>
            <div style={{ fontSize: 18, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{v}</div>
            <div style={{ fontSize: 11, color: "#D7CCC8", marginTop: 2 }}>{l}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Canvas({ st, m, setView }) {
  const rev = m.revenue.reduce((n, r) => n + r.monthly, 0);
  const cost = m.costs.reduce((n, c) => n + c.amount, 0);
  const fixed = m.costs.filter((c) => c.type === "Fixed").reduce((n, c) => n + c.amount, 0);
  const auto = {
    revenue: m.earn.length ? m.earn : m.revenue.map((r) => `${r.stream}: ${r.basis}`),
    cost: cost ? [`${Math.round((fixed / cost) * 100)}% fixed, ${100 - Math.round((fixed / cost) * 100)}% variable`, `Biggest cost: ${[...m.costs].sort((a, b) => b.amount - a.amount)[0].item}`, `Break-even: ${m.breakEven}`, `${money(cost)} a month against ${money(rev)} revenue`] : [],
  };
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))", gap: 12 }}>
      {BOXES.map((b) => {
        const I = b.icon;
        const section = `canvas:${b.key}`;
        const head = (
          <span style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <span style={{ width: 32, height: 32, borderRadius: 10, background: tint(b.color, "1F"), display: "grid", placeItems: "center" }}><I size={17} color={b.color} aria-hidden="true" /></span>
            <span style={{ fontWeight: 800, color: T.ink, fontSize: 14 }}>{b.title}</span>
          </span>
        );
        const items = (list) => list.length
          ? <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 6 }}>{list.map((x, i) => <li key={i} style={{ display: "flex", gap: 8, fontSize: 13, color: T.body, lineHeight: 1.45 }}><span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: 3, background: b.color, marginTop: 7, flexShrink: 0 }} />{x}</li>)}</ul>
          : <div style={{ fontSize: 13, color: T.muted }}>Nothing here yet.</div>;
        if (b.auto) {
          return (
            <div key={b.key} style={{ background: T.cream, border: `1px solid ${T.line}`, borderTop: `4px solid ${b.color}`, borderRadius: 14, padding: 14, display: "grid", gap: 10, alignContent: "start" }}>
              {head}
              {items(auto[b.auto])}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, marginTop: "auto" }}>
                <span style={{ fontSize: 11, color: T.muted }}>Filled from {b.owner}</span>
                <button onClick={() => setView(b.auto)} style={{ ...btn, padding: "3px 8px", fontSize: 11 }}>Open</button>
              </div>
            </div>
          );
        }
        return <CanvasBox key={b.key} st={st} section={section} b={b} head={head} items={items} />;
      })}
    </div>
  );
}

function CanvasBox({ st, section, b, head, items }) {
  const [draft, setDraft] = useState(null);
  const { s } = st;
  const pend = s.pending[section];
  return (
    <div style={{ background: "#fff", border: `1px solid ${T.line}`, borderTop: `4px solid ${b.color}`, borderRadius: 14, padding: 14, display: "grid", gap: 10, alignContent: "start", boxShadow: "0 1px 3px rgba(28,28,28,0.05)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
        {head}
        {!draft && !pend && <button onClick={() => setDraft([...s.data[section]])} aria-label={`Edit ${b.title}`} style={{ ...btn, padding: "3px 7px" }}><Pencil size={12} aria-hidden="true" /></button>}
      </div>
      {pend && (
        <div role="status" style={{ fontSize: 12, background: T.warnSoft, borderRadius: 8, padding: "6px 8px", display: "grid", gap: 6 }}>
          <span>Change waiting for the CEO.</span>
          <span style={{ display: "flex", gap: 6 }}><button onClick={() => st.approve(section, b.title)} style={{ ...dark, padding: "3px 8px", fontSize: 11 }}>Approve (as CEO)</button><button onClick={() => st.reject(section, b.title)} style={{ ...btn, padding: "3px 8px", fontSize: 11 }}>Reject</button></span>
        </div>
      )}
      {draft
        ? <><ListEditor label={b.title} value={draft} onChange={setDraft} /><span style={{ display: "flex", gap: 6 }}><button onClick={() => { st.save(section, b.title, draft.filter((x) => x.trim()), "Edited"); setDraft(null); }} style={dark}>{s.approval ? "Send for approval" : "Save"}</button><button onClick={() => setDraft(null)} style={btn}>Cancel</button></span></>
        : items(s.data[section])}
      <div style={{ fontSize: 11, color: T.muted, marginTop: "auto" }}>Owner: {b.owner}{s.reviewed[section] ? ` · Reviewed ${s.reviewed[section]}` : ""}</div>
    </div>
  );
}

function Revenue({ m, go }) {
  const total = m.revenue.reduce((n, r) => n + r.monthly, 0);
  const src = <FromSource label="Rates come from Setup, Contracts" onClick={() => go("/mos/setup/contracts")} />;
  if (!m.revenue.length) return <Card title="How we earn" aside={src}><div style={{ fontSize: 13, color: T.muted }}>No contracts in Setup yet. Revenue streams appear here once contracts and rates are added.</div></Card>;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(260px, 1fr) minmax(0, 1.5fr)", gap: 16 }}>
        <Card title="Revenue by stream" aside={`${money(total)} a month`}>
          <div style={{ position: "relative" }}>
            <ResponsiveContainer width="100%" height={230}>
              <PieChart>
                <Pie data={m.revenue} dataKey="monthly" nameKey="stream" innerRadius={66} outerRadius={100} paddingAngle={2} stroke="none">
                  {m.revenue.map((r, i) => <Cell key={r.stream} fill={STREAM_COLORS[i % STREAM_COLORS.length]} />)}
                </Pie>
                <Tooltip {...tip} formatter={(v) => [money(v), "Per month"]} />
              </PieChart>
            </ResponsiveContainer>
            <div aria-hidden="true" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", pointerEvents: "none" }}>
              <div style={{ textAlign: "center" }}><div style={{ fontSize: 22, fontWeight: 800, color: T.ink }}>{money(total)}</div><div style={{ fontSize: 11, color: T.muted }}>a month</div></div>
            </div>
          </div>
        </Card>
        <Card title="How each stream is earned" aside={src}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["Stream", "Basis", "Share", "Per month"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{m.revenue.map((r, i) => (
              <tr key={r.stream}>
                <td style={{ ...td, fontWeight: 600, color: T.ink }}><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: STREAM_COLORS[i % STREAM_COLORS.length], marginRight: 8 }} />{r.stream}</td>
                <td style={td}>{r.basis}</td><td style={td}>{r.share}%</td><td style={{ ...td, fontWeight: 700, color: T.ink }}>{money(r.monthly)}</td>
              </tr>
            ))}</tbody>
          </table>
          <Note>{m.revenueNote}</Note>
        </Card>
      </div>
      <Card title="From work to cash" aside="The cash cycle">
        <div style={{ display: "flex", alignItems: "stretch", gap: 0, overflowX: "auto" }}>
          {m.cash.map(([a, b], i) => (
            <div key={a} style={{ flex: "1 0 150px", background: i === m.cash.length - 1 ? P.wine : i % 2 ? "#4E342E" : T.shale, color: "#fff", padding: "14px 22px 14px 28px", marginLeft: i ? -6 : 0,
              clipPath: i === 0 ? "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)" : "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%, 14px 50%)" }}>
              <div style={{ fontWeight: 700 }}>{a}</div><div style={{ fontSize: 12, opacity: 0.85 }}>{b}</div>
            </div>
          ))}
        </div>
        <Note>{m.cashNote}</Note>
      </Card>
    </div>
  );
}

function CostStructure({ m, go }) {
  const fixed = m.costs.filter((c) => c.type === "Fixed").reduce((n, c) => n + c.amount, 0);
  const total = m.costs.reduce((n, c) => n + c.amount, 0);
  const src = <FromSource label="Actuals come from Finance" onClick={() => go("/mos/report", "finance")} />;
  if (!total) return <Card title="Cost structure" aside={src}><div style={{ fontSize: 13, color: T.muted }}>No accounts connected yet. Costs appear here once Finance's accounts are imported.</div></Card>;
  const tiles = [["Total cost a month", money(total), T.shale], ["Fixed", `${Math.round((fixed / total) * 100)}%`, "#4E342E"], ["Variable", `${Math.round(((total - fixed) / total) * 100)}%`, "#9E9E9E"], ["Break-even", m.breakEven, P.copper]];
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Grid min={190} gap={12}>
        {tiles.map(([l, v, c]) => (
          <div key={l} style={{ background: "#fff", border: `1px solid ${T.line}`, borderLeft: `5px solid ${c}`, borderRadius: 12, padding: "12px 14px" }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: T.ink }}>{v}</div><div style={{ fontSize: 12, color: T.muted }}>{l}</div>
          </div>
        ))}
      </Grid>
      <Card title="Where the money goes" aside={src}>
        <ResponsiveContainer width="100%" height={Math.max(200, m.costs.length * 38)}>
          <BarChart data={[...m.costs].sort((a, b) => b.amount - a.amount)} layout="vertical" margin={{ left: 20, right: 20 }}>
            <CartesianGrid horizontal={false} stroke={T.line} /><XAxis type="number" {...axis} /><YAxis type="category" dataKey="item" width={170} {...axis} />
            <Tooltip {...tip} formatter={(v) => [money(v), "Per month"]} />
            <Bar dataKey="amount" radius={[0, 6, 6, 0]} barSize={18}>{[...m.costs].sort((a, b) => b.amount - a.amount).map((c) => <Cell key={c.item} fill={c.type === "Fixed" ? T.shale : "#9E9E9E"} />)}</Bar>
          </BarChart>
        </ResponsiveContainer>
        <div style={{ display: "flex", gap: 14, fontSize: 12, color: T.muted }}>
          <span><span style={{ display: "inline-block", width: 10, height: 10, background: T.shale, borderRadius: 2, marginRight: 6 }} />Fixed</span>
          <span><span style={{ display: "inline-block", width: 10, height: 10, background: "#9E9E9E", borderRadius: 2, marginRight: 6 }} />Variable</span>
          <span>R million a month</span>
        </div>
        <Note>{m.costNote}</Note>
      </Card>
    </div>
  );
}

function Customers({ st, m }) {
  const segCols = ["Segment", "Who", "What they need", "What we promise", "How we win the work", "Relationship", "Revenue"].map((label) => ({ label }));
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <EditCard st={st} section="segments" title="Who we serve, what we promise and how we win" owner="Commercial" accent={P.petrol}
        view={(rows) => (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 10 }}>
              {rows.map((r, ri) => {
                const share = parseFloat(r[6]);
                return (
                  <div key={ri} style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 12, display: "grid", gap: 6, background: Number.isNaN(share) ? T.cream : "#fff" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><strong style={{ color: T.ink, fontSize: 14 }}>{r[0]}</strong><Pill color={Number.isNaN(share) ? T.muted : "#fff"} bg={Number.isNaN(share) ? "#EEEEEE" : P.petrol}>{Number.isNaN(share) ? "Target" : `${share}%`}</Pill></div>
                    <div style={{ fontSize: 12, color: T.muted }}>{r[1]}</div>
                    {[["Need", r[2]], ["Promise", r[3]], ["How we win", r[4]], ["Relationship", r[5]]].map(([l, v]) => <div key={l} style={{ fontSize: 13, color: T.body }}><span style={{ color: T.muted }}>{l}: </span>{v}</div>)}
                    {!Number.isNaN(share) && <div style={{ height: 6, background: "#F0F0F0", borderRadius: 9 }}><div style={{ width: `${share}%`, height: "100%", background: P.petrol, borderRadius: 9 }} /></div>}
                  </div>
                );
              })}
            </div>
            <Note>{m.segmentNote} Revenue shares come from Commercial's contracts.</Note>
          </div>
        )}
        edit={(d, set) => <TableEditor label="Segment" cols={segCols} value={d} onChange={set} />} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))", gap: 16 }}>
        <EditCard st={st} section="edge" title="Our edge" owner="Commercial" accent={P.teal}
          view={(list) => (
            <div style={{ display: "grid", gap: 8 }}>
              {list.map((x, i) => <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, color: T.ink }}><Sparkles size={14} color={P.teal} aria-hidden="true" style={{ marginTop: 2, flexShrink: 0 }} />{x}</div>)}
              {m.edgeGap && <div style={{ fontSize: 12, color: P.wine, marginTop: 4 }}>{m.edgeGap}</div>}
            </div>
          )}
          edit={(d, set) => <ListEditor label="Edge" value={d} onChange={set} />} />
        <EditCard st={st} section="competitors" title="Who else customers could choose" owner="Commercial" accent={P.copper}
          view={(rows) => (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr>{["Alternative", "Their strength", "Their weakness"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
                <tbody>{rows.map(([a, b, c], i) => <tr key={i}><td style={{ ...td, fontWeight: 600, color: T.ink }}>{a}</td><td style={td}>{b}</td><td style={td}>{c}</td></tr>)}</tbody>
              </table>
            </div>
          )}
          edit={(d, set) => <TableEditor label="Competitor" cols={[{ label: "Alternative" }, { label: "Their strength" }, { label: "Their weakness" }]} value={d} onChange={set} />} />
      </div>
    </div>
  );
}

function Partners({ st }) {
  const dep = { High: [T.bad, T.badSoft], Medium: [T.warn, T.warnSoft], Low: [T.good, T.goodSoft] };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <EditCard st={st} section="partners" title="Key partners and suppliers" aside="Who we depend on, and how much" owner="Supply" accent={P.sage}
        view={(rows) => (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>{["Partner", "What they give us", "Dependency", "Watch-out"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{rows.map(([a, b, c, d], i) => <tr key={i}><td style={{ ...td, fontWeight: 600, color: T.ink }}>{a}</td><td style={td}>{b}</td><td style={td}><Pill color={(dep[c] || dep.Medium)[0]} bg={(dep[c] || dep.Medium)[1]}>{c}</Pill></td><td style={td}>{d}</td></tr>)}</tbody>
            </table>
          </div>
        )}
        edit={(d, set) => <TableEditor label="Partner" cols={[{ label: "Partner" }, { label: "What they give us" }, { label: "Dependency", options: ["High", "Medium", "Low"] }, { label: "Watch-out" }]} value={d} onChange={set} />} />
      <EditCard st={st} section="capabilities" title="Capabilities: what we must be good at" aside="Maturity 1 to 5: now and where the strategy needs us" owner="People" accent={P.violet}
        view={(rows) => (
          <div>
            {rows.map(([c, now, need], i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "minmax(180px, 1fr) 2fr 80px", gap: 12, alignItems: "center", padding: "8px 0", borderBottom: `1px solid ${T.line}` }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: T.ink }}>{c}</span>
                <div style={{ display: "flex", gap: 4 }}>{[1, 2, 3, 4, 5].map((n) => <span key={n} style={{ flex: 1, height: 12, borderRadius: 3, background: n <= now ? P.teal : n <= need ? tint(P.teal, "33") : "#EEEEEE", outline: n === need ? `2px solid ${T.ink}` : "none" }} />)}</div>
                <span style={{ fontSize: 12, color: now < need ? T.bad : T.good, fontWeight: 700, textAlign: "right" }}>{now < need ? `${need - now} to go` : "There"}</span>
              </div>
            ))}
            <Note>Filled is today; pale is the level the strategy needs; the outlined block is the target. Gaps become Academy courses and improvement ideas.</Note>
          </div>
        )}
        edit={(d, set) => <TableEditor label="Capability" cols={[{ label: "Capability" }, { label: "Now (1 to 5)", options: [1, 2, 3, 4, 5], num: true }, { label: "Needed (1 to 5)", options: [1, 2, 3, 4, 5], num: true }]} value={d} onChange={set} />} />
    </div>
  );
}

function Checklist({ st, setView, go }) {
  const tone = { done: ["Captured", T.good, T.goodSoft], partly: ["Partly", T.warn, T.warnSoft], missing: ["Missing", T.bad, T.badSoft] };
  const open = (where) => {
    if (where === "mos") go("/mos/forecast"); else if (where === "funding") go("/mos/fundability"); else if (where === "risk") go("/mos/risk"); else if (where === "strategy") go("/mos/strategy"); else setView(where);
  };
  const before = st.s.data.elements;
  return (
    <EditCard st={st} section="elements" title="Is anything missing from our business model?" owner="Managing director" accent={P.plum}
      aside={`${Object.values(before).filter((e) => e.st === "done").length} of ${ELEMENTS.length} captured`}
      check={(d) => (ELEMENTS.some(([n]) => d[n].st !== before[n].st && !d[n].note.trim()) ? "Add a short note for each element whose status you changed." : "")}
      view={(els) => (
        <div>
          <div style={{ fontSize: 13, color: T.body, lineHeight: 1.55, marginBottom: 12 }}>
            Growth Suite does not use the Business Model Canvas as a form to fill in. It keeps the elements that best practice agrees on, from the canvas, the four-box model, the Operating Model Canvas, Porter and the Lean Canvas, and puts each where it is used.
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 8 }}>
            {ELEMENTS.map(([name, source, where]) => {
              const e = els[name];
              return (
                <button key={name} onClick={() => open(where)} style={{ all: "unset", cursor: "pointer", border: `1px solid ${T.line}`, borderLeft: `4px solid ${tone[e.st][1]}`, borderRadius: 10, padding: "9px 12px", display: "grid", gap: 3, background: "#fff" }}>
                  <span style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><strong style={{ fontSize: 13, color: T.ink }}>{name}</strong><Pill color={tone[e.st][1]} bg={tone[e.st][2]}>{tone[e.st][0]}</Pill></span>
                  <span style={{ fontSize: 12, color: T.muted }}>{e.note || `From: ${source}`}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      edit={(d, set) => (
        <div style={{ display: "grid", gap: 6 }}>
          {ELEMENTS.map(([name]) => (
            <div key={name} style={{ display: "grid", gridTemplateColumns: "minmax(200px, 1.2fr) 130px minmax(0, 2fr)", gap: 8, alignItems: "center" }}>
              <span style={{ fontSize: 13, color: T.ink, fontWeight: 600 }}>{name}</span>
              <select aria-label={`Status, ${name}`} style={input} value={d[name].st} onChange={(e) => set({ ...d, [name]: { ...d[name], st: e.target.value } })}>
                <option value="done">Captured</option><option value="partly">Partly</option><option value="missing">Missing</option>
              </select>
              <input aria-label={`Note, ${name}`} placeholder={d[name].st !== before[name].st ? "Why it changed (needed)" : "Note (optional)"} style={input} value={d[name].note} onChange={(e) => set({ ...d, [name]: { ...d[name], note: e.target.value } })} />
            </div>
          ))}
        </div>
      )} />
  );
}

const iconFor = (g) => (/truck|tipper|adt|bowser|ambulance|patrol|vehicle|ldv/i.test(g) ? "truck" : /excavat|loader/i.test(g) ? "excavator" : /drill/i.test(g) ? "drill" : /dozer|grader|roller/i.test(g) ? "dozer" : /crane|scaffold|weld/i.test(g) ? "building" : "settings");

function AssetsAndSystems({ m, reg, go }) {
  const rows = SAMPLE_REGISTERS[reg]?.rows;
  const fleet = rows
    ? Object.entries(rows.reduce((o, r) => ({ ...o, [r[2]]: (o[r[2]] || 0) + 1 }), {})).map(([group, count]) => ({ group, count, icon: iconFor(group) }))
    : reg === "ob" ? FLEET : [];
  const total = fleet.reduce((n, f) => n + f.count, 0);
  const owned = fleet.reduce((n, f) => n + (f.owned || 0), 0);
  const people = m.people || PEOPLE_BY_MODULE.map((p) => [p.module, p.count]);
  const max = Math.max(...people.map((p) => p[1]), 1);
  const systems = m.systems || SYSTEMS.map((s) => [s.area, s.system, s.mode]);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)", gap: 16 }}>
        <Card title="Equipment" aside={<FromSource label={rows ? `${total} assets in Setup` : `${total} machines · ${owned} owned`} onClick={() => go("/mos/setup/assets")} />}>
          <Grid min={140} gap={10}>
            {fleet.map((f) => (
              <div key={f.group} style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 12, background: T.cream }}>
                <span style={{ width: 36, height: 36, borderRadius: 10, background: "#fff", border: `1px solid ${T.line}`, display: "grid", placeItems: "center", marginBottom: 8 }}><Icon name={f.icon} size={19} color={T.shale} /></span>
                <div style={{ fontSize: 26, fontWeight: 800, color: T.ink }}>{f.count}</div>
                <div style={{ fontSize: 12, color: T.body }}>{f.group}</div>
                {f.owned != null && (
                  <>
                    <div style={{ display: "flex", height: 6, borderRadius: 9, overflow: "hidden", marginTop: 8 }}><div style={{ width: `${(f.owned / f.count) * 100}%`, background: T.shale }} /><div style={{ flex: 1, background: "#BDBDBD" }} /></div>
                    <div style={{ fontSize: 11, color: T.muted, marginTop: 4 }}>{f.owned} owned · {f.leased} leased</div>
                  </>
                )}
              </div>
            ))}
          </Grid>
          {rows && <Note>{reg === "h1" ? "Own trucks only. The two subcontracted trucks are partners, not assets." : "Counted from the asset register in Setup."}</Note>}
        </Card>
        <Card title="People by function" aside={<FromSource label={`${people.reduce((n, p) => n + p[1], 0)} people in People`} onClick={() => go("/mos/setup/people")} />}>
          {people.map(([mod, count]) => {
            const md = moduleById(mod);
            return (
              <div key={mod} style={{ display: "grid", gridTemplateColumns: "140px 1fr 40px", gap: 10, alignItems: "center", padding: "5px 0" }}>
                <ModuleTag module={md} />
                <div style={{ height: 10, background: "#F2F2F2", borderRadius: 9 }}><div style={{ width: `${(count / max) * 100}%`, height: "100%", background: md.color, borderRadius: 9 }} /></div>
                <strong style={{ fontSize: 13, color: T.ink, textAlign: "right" }}>{count}</strong>
              </div>
            );
          })}
        </Card>
      </div>
      <Card title="Systems register" aside={<FromSource label="Feeds are set in Setup, Data and history" onClick={() => go("/mos/setup/data-sources")} />}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Data", "Source", "How it arrives"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{systems.map(([area, system, mode]) => (
            <tr key={area}><td style={{ ...td, color: T.ink, fontWeight: 600 }}>{area}</td><td style={td}>{system}</td>
              <td style={td}><Pill color={mode === "Automatic" ? T.good : mode === "Import" ? T.ink : T.warn} bg={mode === "Automatic" ? T.goodSoft : mode === "Import" ? "#EEEEEE" : T.warnSoft}>{mode}</Pill></td></tr>
          ))}</tbody>
        </table>
      </Card>
    </div>
  );
}

function ChangeLog({ st }) {
  const { s } = st;
  return (
    <Card title="Settings and change history" accent={T.shale} aside={<span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><HistoryIcon size={13} aria-hidden="true" /> {s.history.length} change{s.history.length === 1 ? "" : "s"} this session</span>}>
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: T.ink, cursor: "pointer" }}>
        <input type="checkbox" checked={s.approval} onChange={(e) => st.setApproval(e.target.checked)} />
        Changes to the operating model need the CEO's approval
      </label>
      <div style={{ fontSize: 12, color: T.muted, margin: "4px 0 10px 24px" }}>Off: an owner's change applies straight away and is logged. On: it waits until the CEO approves it.</div>
      {s.history.length
        ? <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["When", "Who", "Section", "What"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{s.history.map((h, i) => <tr key={i}><td style={{ ...td, whiteSpace: "nowrap" }}>{h.when}</td><td style={td}>{h.who}</td><td style={{ ...td, color: T.ink, fontWeight: 600 }}>{h.section}</td><td style={td}>{h.what}</td></tr>)}</tbody>
          </table>
        : <div style={{ fontSize: 13, color: T.muted }}>No changes yet. Edit a section, or mark it as reviewed, and it is logged here.</div>}
    </Card>
  );
}

// Each function's part in the business model, and the views that matter most to it.
export const ROLE = {
  finance: ["How we earn, what it costs and the profit formula: rates, cost structure, cash cycle and break-even.", ["revenue", "cost", "check"]],
  commercial: ["Who we serve, what we promise and how we win and keep work, against the competition.", ["customers", "revenue", "check"]],
  production: ["The value chain: turning the plan into delivered work, safely, shift after shift.", ["chain", "structure", "canvas"]],
  engineering: ["The key resources: the equipment and workshop that make the value chain possible.", ["assets", "chain", "partners"]],
  supply: ["Key partners and suppliers: what we buy, on site at the right cost.", ["partners", "cost", "chain"]],
  safety: ["The licence to keep operating: safe work is part of what we promise every customer.", ["customers", "partners", "chain"]],
  people: ["The organisation and capabilities: the people, roles and skills the model depends on.", ["org", "partners", "canvas"]],
  esg: ["Licence to operate: communities, environment and transformation that keep the model viable.", ["partners", "customers", "check"]],
  legal: ["Contracts, permits and regulation: the rules the model runs within.", ["customers", "partners", "check"]],
  it: ["Information and systems: the data the whole model runs on.", ["assets", "chain", "check"]],
};

function NotSetUp({ onStart, go }) {
  return (
    <Card title="This company's operating model is not set up yet" accent={T.shale}>
      <div style={{ fontSize: 13, color: T.body, lineHeight: 1.6, maxWidth: 720 }}>
        Rates, costs, equipment, people and structure fill in from Setup and Finance as they are added. Start the parts only this page holds (customers, promise, competitors, partners, capabilities) from a blank canvas.
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
        <button onClick={onStart} style={dark}><Plus size={13} aria-hidden="true" /> Start the operating model</button>
        <button onClick={() => go("/mos/setup/sector-pack")} style={btn}>Check the sector pack in Setup</button>
      </div>
    </Card>
  );
}

export default function OperatingModelPage({ go, mod }) {
  const { sc } = useKpiSource();
  const reg = sc.register && OPMODELS[sc.register] ? sc.register : null;
  const otherKey = sc.register || "none";
  const [started, setStarted] = useState(false);
  const base = reg ? OPMODELS[reg] : (started || peekSession(`opmodel:${otherKey}`)) ? { ...blank, name: (sc.label || "This company").replace(/: all (divisions|sites)$/, "") } : null;
  const st = useOpStore(reg || otherKey, base);
  const [view, setView] = useState(mod ? ROLE[mod.id][1][0] : "canvas");
  const structure = useMemo(() => {
    const rows = reg && reg !== "ob" ? SAMPLE_REGISTERS[reg]?.rows : null;
    if (!rows) return STRUCTURE_NODES;
    const nodes = [{ id: "co", parent: null, label: OPMODELS[reg].name, sub: "Company", kind: "company" }];
    const seen = new Set();
    rows.forEach(([site, contract, group]) => {
      const sId = `s:${site}`, cId = `c:${site}:${contract}`, gId = `g:${site}:${contract}:${group}`;
      if (!seen.has(sId)) { seen.add(sId); nodes.push({ id: sId, parent: "co", label: site, sub: "Site", kind: "site" }); }
      if (!seen.has(cId)) { seen.add(cId); nodes.push({ id: cId, parent: sId, label: contract, sub: "Contract", kind: "pit" }); }
      const n = rows.filter((r) => r[0] === site && r[1] === contract && r[2] === group).length;
      if (!seen.has(gId)) { seen.add(gId); nodes.push({ id: gId, parent: cId, label: group, sub: "Equipment group", kind: "area", badge: `${n} asset${n === 1 ? "" : "s"}` }); }
    });
    return nodes;
  }, [reg]);
  if (!base) return (
    <div style={{ display: "grid", gap: 16 }}>
      <NotSetUp go={go} onStart={() => setStarted(true)} />
    </div>
  );
  const m = base;
  const org = m.org && m.org.length ? m.org.map(([id, parent, label, sub, kind, badge]) => ({ id, parent, label, sub, kind, badge })) : reg === "ob" ? ORG_NODES : null;
  const chain = m.chain && m.chain.stages.length
    ? { stages: m.chain.stages.map(([label, icon, module, assets, people, kpi, value, status, bottleneck], i) => ({ id: `st${i}`, label, icon, module, assets, people, kpi, value, status, bottleneck })), support: m.chain.support.map(([module, what]) => ({ module, what })), flow: m.chain.flow }
    : null;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Strategy & Execution: Operating Model", "/Strategy"], ["Business model canvas", "/Strategy"], ["Operating structure", "/digital-twin/setup/guide"], ["Asset setup", "/digital-twin/setup/asset-setup"], ["Financial Performance", "/FinancialPerformance"]]} />
      <Hero m={m} />
      {mod && (
        <section style={{ background: `linear-gradient(110deg, ${mod.color}22, #fff 70%)`, border: `1px solid ${T.line}`, borderLeft: `6px solid ${mod.color}`, borderRadius: 14, padding: "14px 18px", display: "grid", gap: 8 }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: T.ink }}>{mod.label}'s part in the business model</div>
          <div style={{ fontSize: 13, color: T.body }}>{ROLE[mod.id][0]}</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <span style={{ fontSize: 12, color: T.muted, alignSelf: "center" }}>Most relevant:</span>
            {ROLE[mod.id][1].map((id) => <button key={id} onClick={() => setView(id)} style={{ border: `1px solid ${mod.color}`, background: view === id ? mod.color : "#fff", color: view === id ? "#fff" : T.ink, borderRadius: 999, padding: "4px 11px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>{VIEWS.find((v) => v.id === id).label}</button>)}
          </div>
        </section>
      )}
      <ViewSwitch views={VIEWS} active={view} onPick={setView} />
      {view === "canvas" && <Canvas st={st} m={m} setView={setView} />}
      {view === "revenue" && <Revenue m={m} go={go} />}
      {view === "cost" && <CostStructure m={m} go={go} />}
      {view === "chain" && <Card title="The whole operation" aside={<FromSource label="Stages come from the sector pack and contracts" onClick={() => go("/mos/setup/sector-pack")} />}>
        {reg === "ob" ? <ValueChainMap go={go} /> : chain ? <ValueChainMap go={go} {...chain} /> : <div style={{ fontSize: 13, color: T.muted }}>The value chain appears once the sector pack and contracts are set up.</div>}
      </Card>}
      {view === "structure" && <Card title="Site structure" aside={<FromSource label="Change it in Setup, Company and structure" onClick={() => go("/mos/setup/company")} />}><DiagramTree key={reg || otherKey} initial={structure} /></Card>}
      {view === "org" && <Card title="Org chart" aside={<FromSource label="Change it in Setup, People and roles" onClick={() => go("/mos/setup/people")} />}>
        {org ? <DiagramTree key={reg || otherKey} initial={org} /> : <div style={{ fontSize: 13, color: T.muted }}>No people and roles in Setup yet.</div>}
      </Card>}
      {view === "assets" && <AssetsAndSystems m={m} reg={reg} go={go} />}
      {view === "customers" && <Customers st={st} m={m} />}
      {view === "partners" && <Partners st={st} />}
      {view === "check" && <Checklist st={st} setView={setView} go={go} />}
      <ChangeLog st={st} />
    </div>
  );
}

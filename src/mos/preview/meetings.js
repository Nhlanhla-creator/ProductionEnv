/**
 * Meeting screens: what is flashed on the screen when each group meets. Shift start, daily production,
 * weekly management scorecard (balanced scorecard), function meetings, monthly EXCO and the quarterly board.
 * Each meeting starts from a template that its chair can change (add, remove, reorder tiles; changes logged).
 * EXCO and the board run on the whole-company report. Present opens the screen full size. Starting the meeting keeps
 * a copy of its KPIs and actions, so the screen holds still until the meeting closes. Decisions, comments, the layout
 * and the last closed meetings are saved with the company (session.js).
 * Ocean Blue has its shift-level figures; other companies' screens are built from their own KPIs.
 */
import { useLocation } from "react-router-dom";
import React, { useEffect, useState } from "react";
import { Presentation, Pencil, ArrowUp, ArrowDown, X, Plus, RotateCcw, Lock, Maximize2, FileDown, ArrowUpRight, Clock } from "lucide-react";
import { T, Card, Pill, Sparkline, PALETTE as P, tint, th, td } from "./ui";
import { MODULES, GOALS, RISKS, HANDOFFS, DOWNTIME_PARETO, MARGIN_BRIDGE, LINEUP, ALERTS, moduleById } from "./data";
import { useKpiSource } from "./report";
import { useActions, AddActionButton } from "./actions";
import { useMeetings } from "./company";
import { useWaiting } from "./kpiWaiting";
import { useSession } from "./session";

const btn = { display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "5px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const dark = { ...btn, background: T.shale, color: "#fff", border: `1px solid ${T.shale}` };
const nowLabel = () => new Date().toLocaleString("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// ─── KPI helpers ──────────────────────────────────────────────────────────────
const flat = (set) => Object.values(set || {}).flat();
const ok = (k) => (k[4] === "match" ? Math.abs(k[2] - k[3]) <= (k[6] || 0) : k[4] === "up" ? k[2] >= k[3] : k[2] <= k[3]);
const stOf = (k) => { if (ok(k)) return "green"; const gap = Math.abs(k[2] - k[3]) / (Math.abs(k[3]) || 1); return gap <= 0.05 ? "amber" : "red"; };
const TONE = { green: [T.good, T.goodSoft], amber: [T.warn, T.warnSoft], red: [T.bad, T.badSoft] };
const rank = { red: 0, amber: 1, green: 2 };
const show = (v, u) => (u === "%" ? `${v}%` : u === "R m" ? `R${v}m` : u ? `${v} ${u}` : `${v}`);

function KpiRows({ list, max = 6 }) {
  const rows = [...list].sort((a, b) => rank[stOf(a)] - rank[stOf(b)]).slice(0, max);
  if (!rows.length) return <Empty>No KPIs set for this yet.</Empty>;
  return (
    <div style={{ display: "grid", gap: 6 }}>
      {rows.map((k) => {
        const s = stOf(k);
        return (
          <div key={k[0]} style={{ display: "grid", gridTemplateColumns: "minmax(110px, 1fr) auto 76px", gap: 10, alignItems: "center", padding: "6px 8px", borderRadius: 8, background: s === "red" ? tint(T.bad, "0D") : "transparent" }}>
            <span style={{ fontSize: 13, color: T.ink, fontWeight: 600 }}>{k[0]}</span>
            <span style={{ fontSize: 13, whiteSpace: "nowrap" }}><strong style={{ color: TONE[s][0] }}>{show(k[2], k[1])}</strong><span style={{ color: T.muted }}> / {show(k[3], k[1])}</span></span>
            {k[5] ? <Sparkline data={k[5]} color={TONE[s][0]} width={76} height={22} /> : <span />}
          </div>
        );
      })}
    </div>
  );
}
const Empty = ({ children }) => <div style={{ fontSize: 13, color: T.muted }}>{children}</div>;
const Big = ({ value, label, tone = T.ink }) => (
  <div style={{ display: "grid", gap: 2 }}>
    <span style={{ fontSize: 30, fontWeight: 800, color: tone, letterSpacing: -0.5, fontVariantNumeric: "tabular-nums" }}>{value}</span>
    <span style={{ fontSize: 12, color: T.muted }}>{label}</span>
  </div>
);
const Line = ({ tone = T.body, children }) => <div style={{ display: "flex", gap: 8, fontSize: 13, color: T.ink, lineHeight: 1.45 }}><span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: 4, background: tone, marginTop: 6, flexShrink: 0 }} /><span>{children}</span></div>;

// Balanced scorecard: the four classic perspectives, with our functions grouped under them.
const BSC = [
  { id: "financial", label: "Financial", color: P.wine, fns: [["finance", 3]] },
  { id: "customer", label: "Customer", color: P.petrol, fns: [["commercial", 3]] },
  { id: "process", label: "Internal process", color: P.copper, fns: [["production", 2], ["engineering", 2], ["supply", 1], ["safety", 1]] },
  { id: "learning", label: "Learning and growth", color: P.sage, fns: [["people", 2], ["esg", 1], ["it", 1]] },
];

const DOWN_NOTE = { "HT-07": "hydraulic pump, back about 14:00", "HT-09": "no night operator", "DR-02": "250-hour service in tonight's window" };

// ─── Tile library ─────────────────────────────────────────────────────────────
// Each tile: title, where it drills to, wide or not, and what it shows. ctx = { ob, kp(fn), go, actions, comments }.
const TILES = {
  lastShift: { title: "Last shift against plan", wide: false, to: ["/mos/execute", "production"], render: ({ ob, kp }) => ob
    ? <div style={{ display: "grid", gap: 10 }}><div style={{ display: "flex", gap: 22 }}><Big value="13.1 kt" label="Day shift, plan 14.0 kt" tone={T.bad} /><Big value="94%" label="of plan" tone={T.warn} /></div>{[["Crew A, Pit 2 North", "7.2 kt", "7.4"], ["Crew A, Pit 2 South", "5.9 kt", "6.6"]].map(([c, a, p]) => <Line key={c} tone={T.warn}>{c}: {a} against {p} kt</Line>)}</div>
    : <KpiRows list={flat(kp("production")).slice(0, 3)} max={3} /> },
  safetyShift: { title: "Safety since last shift", to: ["/mos/execute", "safety"], render: ({ ob }) => ob
    ? <div style={{ display: "grid", gap: 8 }}><div style={{ display: "flex", gap: 22 }}><Big value="0" label="Injuries" tone={T.good} /><Big value="1" label="Near miss" tone={T.warn} /></div><Line tone={T.warn}>Near miss: HT-03 and LDV at the ramp crossing, 03:40</Line><Line tone={P.petrol}>Today's critical controls: ramp right-of-way, blast exclusion zone 13:00</Line></div>
    : <Empty>Safety events since the last shift show here once this company's shift data is loaded.</Empty> },
  downNow: { title: "Machines down now", to: ["/mos/execute", "engineering"], render: ({ ob, kp }) => ob
    ? <div style={{ display: "grid", gap: 6 }}>{LINEUP.filter((l) => l.status !== "running").map((l) => <Line key={l.machine} tone={l.status === "down" ? T.bad : T.warn}><strong>{l.machine}</strong> ({l.type.toLowerCase()}): {DOWN_NOTE[l.machine] || (l.status === "down" ? "down" : "no operator")}</Line>)}</div>
    : <KpiRows list={flat(kp("engineering"))} max={3} /> },
  lineup: { title: "This shift: plan and line-up", to: ["/mos/plan", "production"], render: ({ ob }) => ob
    ? <div style={{ display: "grid", gap: 8 }}><div style={{ display: "flex", gap: 22 }}><Big value="14.0 kt" label="Plan, night shift" /><Big value={`${LINEUP.filter((l) => l.status === "running").length} of ${LINEUP.length}`} label="Line-up machines manned and running" /></div><Line tone={T.warn}>HT-09 has no night operator: cover from Crew C</Line></div>
    : <Empty>The shift plan and line-up show here once this company's shift data is loaded.</Empty> },
  carry: { title: "Carried over from the last handover", to: ["/mos/review"], render: ({ ob }) => ob
    ? <div style={{ display: "grid", gap: 6 }}>{ALERTS.slice(0, 3).map((a) => <Line key={a.text} tone={a.level === "red" ? T.bad : T.warn}>{a.text}</Line>)}</div>
    : <Empty>Nothing carried over.</Empty> },
  yesterday: { title: "Yesterday by shift", wide: false, to: ["/mos/report", "production"], render: ({ ob, kp }) => ob
    ? <table style={{ width: "100%", borderCollapse: "collapse" }}><thead><tr>{["Shift", "Plan", "Actual", ""].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead><tbody>{[["Day", 14.0, 13.6], ["Night", 14.0, 12.4]].map(([s, p, a]) => <tr key={s}><td style={td}>{s}</td><td style={td}>{p} kt</td><td style={{ ...td, fontWeight: 700, color: a >= p ? T.good : T.bad }}>{a} kt</td><td style={td}>{Math.round((a / p) * 100)}%</td></tr>)}</tbody></table>
    : <KpiRows list={flat(kp("production"))} max={4} /> },
  month: { title: "Month so far and where it lands", to: ["/mos/forecast", "production"], render: ({ ob, kp }) => {
    const v = ob ? null : flat(kp("production"))[0];
    return ob
      ? <div style={{ display: "flex", gap: 22, flexWrap: "wrap" }}><Big value="276 kt" label="Month to date, plan 291 kt" tone={T.warn} /><Big value="741 kt" label="Landing forecast, plan 784 kt" tone={T.bad} /><Big value="−43 kt" label="Gap to recover in 20 days" tone={T.bad} /></div>
      : v ? <div style={{ display: "flex", gap: 22 }}><Big value={show(v[2], v[1])} label={`${v[0]}, last 4 weeks`} tone={TONE[stOf(v)][0]} /><Big value={show(v[3], v[1])} label="Target" /></div> : <Empty>No production KPI yet.</Empty>;
  } },
  losses: { title: "Biggest losses", to: ["/mos/report", "engineering"], render: ({ ob, kp }) => ob
    ? <div style={{ display: "grid", gap: 6 }}>{DOWNTIME_PARETO.slice(0, 3).map((d, i) => <Line key={d.code} tone={T.bad}><strong>{d.code}</strong>: {d.hours} h{i === 0 ? " · DT-2041 cause unknown" : ""}<span style={{ color: T.muted }}> ({d.owner.toLowerCase()})</span></Line>)}</div>
    : <KpiRows list={flat(kp("engineering"))} max={3} /> },
  availability: { title: "Availability by fleet", to: ["/mos/report", "engineering"], render: ({ ob, kp }) => ob
    ? <div style={{ display: "grid", gap: 6 }}>{[["Excavators", 96, 90], ["Haul trucks", 79, 88], ["Drill rigs", 86, 85], ["Dozers and graders", 92, 85]].map(([g, a, t]) => (
        <div key={g} style={{ display: "grid", gridTemplateColumns: "130px 1fr 44px", gap: 8, alignItems: "center", fontSize: 13 }}><span>{g}</span><div style={{ height: 10, background: "#EEE", borderRadius: 9, position: "relative" }}><div style={{ width: `${a}%`, height: "100%", borderRadius: 9, background: a >= t ? T.good : T.bad }} /><span style={{ position: "absolute", left: `${t}%`, top: -3, bottom: -3, width: 2, background: T.ink }} /></div><strong style={{ color: a >= t ? T.good : T.bad }}>{a}%</strong></div>))}</div>
    : <KpiRows list={flat(kp("engineering"))} max={3} /> },
  constraints: { title: "Today's constraints", to: ["/mos/plan", "production"], render: ({ ob }) => ob
    ? <div style={{ display: "grid", gap: 6 }}><Line tone={T.warn}>Blast at 13:00: Pit 2 North stops 45 min</Line><Line tone={T.warn}>DR-02 250-hour service in tonight's window</Line><Line tone={P.petrol}>Customer weighbridge calibration 10:00 to 10:30</Line></div>
    : <Empty>Planned stops and customer constraints show here from Plan.</Empty> },
  actionsDue: { title: "Actions due or overdue", to: ["/mos/review"], render: ({ actions, mod }) => {
    const list = actions.filter((a) => a.status !== "done" && (!mod || a.module === mod)).sort((a, b) => (b.slips || 0) - (a.slips || 0)).slice(0, 5);
    return list.length ? <div style={{ display: "grid", gap: 6 }}>{list.map((a) => <Line key={a.id} tone={a.status === "at_risk" || a.slips ? T.bad : T.warn}><strong>{a.id}</strong> {a.text} · {a.owner}, {a.due}{a.slips ? ` · slipped ${a.slips}x` : ""}</Line>)}</div> : <Empty>No open actions.</Empty>;
  } },
  bsc: { title: "Balanced scorecard: this week against target", wide: true, to: ["/mos/kpis"], render: ({ kp, comments, setComment }) => (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 12 }}>
      {BSC.map((b) => {
        const list = b.fns.flatMap(([fn, n]) => flat(kp(fn)).slice(0, n));
        const reds = list.filter((k) => stOf(k) === "red").length;
        return (
          <div key={b.id} style={{ border: `1px solid ${T.line}`, borderTop: `4px solid ${b.color}`, borderRadius: 12, padding: 12, display: "grid", gap: 8, alignContent: "start" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><strong style={{ color: T.ink }}>{b.label}</strong><Pill color={reds ? T.bad : T.good} bg={reds ? T.badSoft : T.goodSoft}>{reds ? `${reds} off target` : "On track"}</Pill></div>
            <KpiRows list={list} max={6} />
            <input aria-label={`Owner's comment, ${b.label}`} placeholder="Owner's one-line comment" value={comments[b.id] || ""} onChange={(e) => setComment(b.id, e.target.value)} style={{ border: `1px dashed ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 12, fontFamily: "inherit" }} />
          </div>
        );
      })}
    </div>
  ) },
  causes: { title: "Recurring causes this week", to: ["/mos/report", "engineering"], render: ({ ob }) => ob
    ? <div style={{ display: "grid", gap: 6 }}>{DOWNTIME_PARETO.slice(0, 5).map((d) => <div key={d.code} style={{ display: "grid", gridTemplateColumns: "140px 1fr 40px", gap: 8, alignItems: "center", fontSize: 13 }}><span>{d.code}</span><div style={{ height: 9, background: "#EEE", borderRadius: 9 }}><div style={{ width: `${(d.hours / DOWNTIME_PARETO[0].hours) * 100}%`, height: "100%", background: d.owner === "Customer" ? P.petrol : T.shale, borderRadius: 9 }} /></div><strong>{d.hours} h</strong></div>)}</div>
    : <Empty>Recurring causes show once downtime is captured for this company.</Empty> },
  handoffs: { title: "Handoffs between functions", to: ["/mos/review"], render: ({ ob }) => ob
    ? <div style={{ display: "grid", gap: 6 }}>{HANDOFFS.filter((h) => h.status === "late").map((h) => <Line key={h.what} tone={T.bad}>{moduleById(h.from).label} to {moduleById(h.to).label}: {h.what} (late)</Line>)}</div>
    : <Empty>No handoffs recorded yet.</Empty> },
  finMonth: { title: "Month against budget", to: ["/mos/report", "finance"], render: ({ kp }) => <KpiRows list={flat(kp("finance")).slice(0, 6)} max={4} /> },
  bridge: { title: "What moved the margin", to: ["/mos/report", "finance"], render: ({ ob }) => ob
    ? <div style={{ display: "grid", gap: 5 }}>{MARGIN_BRIDGE.map((s) => <div key={s.step} style={{ display: "grid", gridTemplateColumns: "150px 1fr 52px", gap: 8, alignItems: "center", fontSize: 13 }}><span style={{ fontWeight: s.kind ? 700 : 400 }}>{s.step}</span><div style={{ height: 9, background: "#F2F2F2", borderRadius: 9 }}><div style={{ width: `${Math.min(100, (Math.abs(s.value) / (s.kind ? 16 : 1.2)) * 100)}%`, height: "100%", borderRadius: 9, background: s.kind ? T.shale : s.value < 0 ? T.bad : T.good }} /></div><strong style={{ textAlign: "right", color: s.kind ? T.ink : s.value < 0 ? T.bad : T.good }}>{s.kind ? `${s.value}%` : `${s.value > 0 ? "+" : ""}${s.value}`}</strong></div>)}</div>
    : <Empty>The margin bridge shows once the month is closed in Finance.</Empty> },
  cash: { title: "Cash, debtors and covenants", to: ["/mos/report", "finance"], render: ({ kp }) => <KpiRows list={flat(kp("finance")).filter((k) => /cash|debtor|cover|ratio|debt/i.test(k[0]))} max={5} /> },
  pipeline: { title: "Pipeline and renewals", to: ["/mos/report", "commercial"], render: ({ kp }) => <KpiRows list={flat(kp("commercial"))} max={4} /> },
  safetyMonth: { title: "Safety: lagging and leading", to: ["/mos/report", "safety"], render: ({ kp }) => <KpiRows list={flat(kp("safety"))} max={4} /> },
  people: { title: "People", to: ["/mos/report", "people"], render: ({ kp }) => <KpiRows list={flat(kp("people"))} max={4} /> },
  risks: { title: "Top risks and how they moved", to: ["/mos/risk"], render: ({ ob }) => ob
    ? <div style={{ display: "grid", gap: 6 }}>{[...RISKS].sort((a, b) => b.likelihood * b.impact - a.likelihood * a.impact).slice(0, 5).map((r) => <Line key={r.id} tone={r.likelihood * r.impact >= 15 ? T.bad : T.warn}><strong>{r.likelihood * r.impact}</strong> {r.title} <span style={{ color: r.trend === "up" ? T.bad : T.muted }}>{r.trend === "up" ? "▲ rising" : r.trend === "down" ? "▼ easing" : "steady"}</span></Line>)}</div>
    : <Empty>Top risks show once the risk register is set up.</Empty> },
  goals: { title: "Progress against strategic goals", to: ["/mos/strategy-execution"], render: ({ ob }) => ob
    ? <div style={{ display: "grid", gap: 7 }}>{GOALS.slice(0, 6).map((g) => <div key={g.id} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 120px 40px", gap: 8, alignItems: "center", fontSize: 13 }}><span>{g.title} <span style={{ color: T.muted }}>({g.actual} of {g.target})</span></span><div style={{ height: 9, background: "#EEE", borderRadius: 9 }}><div style={{ width: `${g.progress}%`, height: "100%", borderRadius: 9, background: g.progress >= 90 ? T.good : g.progress >= 75 ? T.warn : T.bad }} /></div><strong>{g.progress}%</strong></div>)}</div>
    : <Empty>Goals show once Vision and goals are set for this company.</Empty> },
  finYear: { title: "Quarter, half-year and run-rate", to: ["/mos/report", "finance"], render: ({ kp }) => {
    const r = flat(kp("finance")).find((k) => k[0] === "Revenue");
    if (!r || !r[5]) return <Empty>Revenue history is not loaded yet.</Empty>;
    const q = r[5].slice(-3).reduce((n, v) => n + v, 0), h = r[5].reduce((n, v) => n + v, 0);
    return <div style={{ display: "flex", gap: 22, flexWrap: "wrap" }}><Big value={`R${q.toFixed(1)}m`} label="Revenue, last quarter" /><Big value={`R${h.toFixed(1)}m`} label="Revenue, last six months" /><Big value={`R${(r[2] * 12).toFixed(0)}m`} label="Annual run-rate at this month" /></div>;
  } },
  compliance: { title: "Compliance and legal matters", to: ["/mos/report", "legal"], render: ({ kp }) => <KpiRows list={[...flat(kp("legal")), ...flat(kp("it")).slice(0, 1)]} max={4} /> },
  esg: { title: "ESG and transformation", to: ["/mos/report", "esg"], render: ({ kp }) => <KpiRows list={flat(kp("esg"))} max={4} /> },
  decisions: { title: "Decisions needed", wide: true, to: ["/mos/review"], render: ({ decisions, addDecision }) => <Decisions decisions={decisions} add={addDecision} /> },
  fnKpis: { title: "Our KPIs, red first", wide: true, to: ["/mos/kpis"], render: ({ kp, mod, waiting }) => <><KpiRows list={flat(kp(mod || "production"))} max={8} />{waiting.length > 0 && <div style={{ fontSize: 12, color: T.muted }}>Waiting for figures: {waiting.slice(0, 4).map((k) => k.name).join("; ")}{waiting.length > 4 ? ` and ${waiting.length - 4} more` : ""}.</div>}</> },
};

function Decisions({ decisions, add }) {
  const [text, setText] = useState("");
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {decisions.length ? decisions.map((d, i) => <Line key={i} tone={T.shale}>{d.text} <span style={{ color: T.muted }}>· {d.when}</span></Line>) : <Empty>No decisions recorded in this meeting yet.</Empty>}
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) { add(text.trim()); setText(""); } }} style={{ display: "flex", gap: 6 }}>
        <input aria-label="Record a decision" placeholder="Record a decision, e.g. Approve the recovery plan and its budget" value={text} onChange={(e) => setText(e.target.value)} style={{ flex: 1, border: `1px solid ${T.line}`, borderRadius: 8, padding: "7px 9px", fontSize: 13, fontFamily: "inherit" }} />
        <button type="submit" style={dark}>Record</button>
      </form>
    </div>
  );
}

// ─── Templates and meetings ───────────────────────────────────────────────────
const TEMPLATES = {
  shift: { label: "Shift start and handover", tiles: ["lastShift", "safetyShift", "downNow", "lineup", "carry"], flash: "One screen, no scrolling: last shift, safety, machines down, this shift's plan and what carried over." },
  daily: { label: "Daily production meeting", tiles: ["yesterday", "month", "losses", "availability", "safetyShift", "actionsDue", "constraints"], flash: "Yesterday against plan, where the month lands, the biggest losses and what is due today." },
  scorecard: { label: "Weekly management scorecard", tiles: ["bsc", "causes", "handoffs", "actionsDue"], flash: "12 to 16 KPIs in the four balanced-scorecard perspectives, red first, with one comment from each owner." },
  fnWeekly: { label: "Function meeting", tiles: ["fnKpis", "actionsDue", "risks"], flash: "This function's KPIs red first, its actions and its risks." },
  exco: { label: "Monthly EXCO", tiles: ["finMonth", "bridge", "cash", "pipeline", "safetyMonth", "people", "risks", "goals", "decisions"], flash: "The whole-company month: budget, margin, cash, pipeline, safety, people, risks, strategy and the decisions needed." },
  board: { label: "Quarterly board", tiles: ["goals", "finYear", "cash", "risks", "compliance", "esg", "safetyMonth", "decisions"], flash: "Strategy progress, the financial picture, funding and covenants, top risks, compliance, ESG and safety, and resolutions." },
};
const templateOf = (m) => (m.tier === 0 ? "shift" : m.tier === 1 && [undefined, null, "production", "engineering"].includes(m.module) ? "daily" : m.id === "scorecard" ? "scorecard" : m.tier === 4 ? "board" : m.tier === 3 && !m.module ? "exco" : "fnWeekly");
const LOG_KEPT = 60, PAST_KEPT = 26;
/** The figures filed with a closed meeting: a function's own KPIs or, company-wide, each function's lead KPI and everything off target. */
export function figuresKept(kpis, module) {
  const cut = (fn, list) => list.map((k) => [fn, k[0], k[1], k[2], k[3], stOf(k)]);
  if (module) return cut(module, flat(kpis[module]));
  return MODULES.flatMap((m) => cut(m.id, flat(kpis[m.id]).filter((k, i) => i === 0 || stOf(k) === "red")));
}
const newMeeting = (tpl) => ({ tiles: [...TEMPLATES[tpl].tiles], log: [], frozen: null, decisions: [], comments: {}, past: [] });

function Screen({ meeting, reg, go, presenting, onClose }) {
  const { kpis } = useKpiSource();
  const actionsCtx = useActions();
  const { list: waiting } = useWaiting(meeting.module || "production", reg !== "ob");
  const tpl = templateOf(meeting);
  const [s, save] = useSession(`meeting:${reg}:${meeting.id}`, () => newMeeting(tpl));
  const [editing, setEditing] = useState(false);
  const [pick, setPick] = useState("");
  const set = (patch, what) => save((cur) => ({ ...cur, ...(typeof patch === "function" ? patch(cur) : patch), ...(what ? { log: [{ when: nowLabel(), what }, ...cur.log].slice(0, LOG_KEPT) } : {}) }));
  const liveActions = actionsCtx ? actionsCtx.actions : [];
  // What the room sees when the meeting starts, kept until it closes.
  const start = () => set({ frozen: { at: nowLabel(), kpis: Object.fromEntries(MODULES.map((m) => [m.id, kpis(m.id) || {}])), actions: liveActions } }, "Meeting started: figures frozen");
  // Decisions and comments belong to the meeting that made them, so the next one starts clean.
  const close = () => set((cur) => ({ frozen: null, decisions: [], comments: {}, past: [{ started: cur.frozen.at, closed: nowLabel(), decisions: cur.decisions, comments: cur.comments, figures: figuresKept(cur.frozen.kpis, meeting.module) }, ...cur.past].slice(0, PAST_KEPT) }), "Meeting closed");
  const ctx = {
    waiting, ob: reg === "ob", kp: (fn) => (s.frozen ? s.frozen.kpis[fn] : kpis(fn)), go, mod: meeting.module, actions: s.frozen ? s.frozen.actions : liveActions,
    comments: s.comments, setComment: (k, v) => set((cur) => ({ comments: { ...cur.comments, [k]: v } })),
    decisions: s.decisions, addDecision: (text) => set((cur) => ({ decisions: [{ text, when: nowLabel() }, ...cur.decisions] }), `Decision recorded: ${text}`),
  };
  const move = (i, d) => set((cur) => { const t = [...cur.tiles]; [t[i], t[i + d]] = [t[i + d], t[i]]; return { tiles: t }; }, `Moved "${TILES[s.tiles[i]].title}"`);
  const unused = Object.keys(TILES).filter((k) => !s.tiles.includes(k));
  const big = presenting;
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", justifyContent: "space-between", ...(big ? { color: "#fff" } : {}) }}>
        <div>
          <div style={{ fontSize: big ? 24 : 17, fontWeight: 800, color: big ? "#fff" : T.ink }}>{meeting.name}</div>
          <div style={{ fontSize: 12, color: big ? "#D7CCC8" : T.muted }}>{meeting.cadence} · chaired by the {meeting.chair.toLowerCase()} · {TEMPLATES[tpl].label} template</div>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          {s.frozen
            ? <Pill color="#fff" bg={T.shale}><Lock size={11} aria-hidden="true" style={{ marginRight: 4 }} />Figures frozen at {s.frozen.at}</Pill>
            : <span style={{ fontSize: 12, color: big ? "#D7CCC8" : T.muted, display: "inline-flex", alignItems: "center", gap: 4 }}><Clock size={12} aria-hidden="true" /> Live: data as at {nowLabel()}</span>}
          {!s.frozen && <button onClick={start} style={dark}><Lock size={12} aria-hidden="true" /> Start meeting</button>}
          {s.frozen && <button onClick={close} style={btn}>Close meeting</button>}
          {!big && <button onClick={() => setEditing(!editing)} style={btn} aria-pressed={editing}><Pencil size={12} aria-hidden="true" /> {editing ? "Done customising" : "Customise"}</button>}
          {(tpl === "board" || tpl === "exco") && <button onClick={() => set({}, `${tpl === "board" ? "Board pack" : "Pre-read pack"} as PDF: available when the reports go live`)} style={btn}><FileDown size={12} aria-hidden="true" /> {tpl === "board" ? "Board pack (PDF)" : "Pre-read (PDF)"}</button>}
          <AddActionButton source={meeting.name} module={meeting.module || "production"} />
          {big ? <button onClick={onClose} style={{ ...btn }} aria-label="Leave presenter mode"><X size={13} aria-hidden="true" /> Close</button> : null}
        </div>
      </div>
      {editing && (
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", background: T.cream, border: `1px dashed ${T.line}`, borderRadius: 10, padding: "8px 10px", fontSize: 12 }}>
          <span style={{ color: T.body }}>Change this meeting's screen. Changes are logged and only affect this meeting.</span>
          <select aria-label="Tile to add" value={pick} onChange={(e) => setPick(e.target.value)} style={{ border: `1px solid ${T.line}`, borderRadius: 7, padding: "5px 7px", fontSize: 12 }}>
            <option value="">Add a tile…</option>{unused.map((k) => <option key={k} value={k}>{TILES[k].title}</option>)}
          </select>
          <button disabled={!pick} onClick={() => { set((cur) => ({ tiles: [...cur.tiles, pick] }), `Added "${TILES[pick].title}"`); setPick(""); }} style={btn}><Plus size={12} aria-hidden="true" /> Add</button>
          <button onClick={() => set({ tiles: [...TEMPLATES[tpl].tiles] }, "Reset to the template")} style={btn}><RotateCcw size={12} aria-hidden="true" /> Reset to template</button>
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${big ? 380 : 330}px, 1fr))`, gap: 12 }}>
        {s.tiles.map((id, i) => {
          const t = TILES[id];
          return (
            <section key={id} aria-label={t.title} style={{ gridColumn: t.wide ? "1 / -1" : undefined, background: "#fff", border: `1px solid ${T.line}`, borderRadius: 14, padding: big ? 16 : 14, display: "grid", gap: 10, alignContent: "start", boxShadow: "0 1px 3px rgba(28,28,28,0.06)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                <strong style={{ fontSize: big ? 16 : 14, color: T.ink }}>{t.title}</strong>
                <span style={{ display: "inline-flex", gap: 4 }}>
                  {editing ? <>
                    <button disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${t.title} up`} style={{ ...btn, padding: "3px 6px" }}><ArrowUp size={12} aria-hidden="true" /></button>
                    <button disabled={i === s.tiles.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${t.title} down`} style={{ ...btn, padding: "3px 6px" }}><ArrowDown size={12} aria-hidden="true" /></button>
                    <button onClick={() => set((cur) => ({ tiles: cur.tiles.filter((x) => x !== id) }), `Removed "${t.title}"`)} aria-label={`Remove ${t.title}`} style={{ ...btn, padding: "3px 6px" }}><X size={12} aria-hidden="true" /></button>
                  </> : !big && <button onClick={() => go(t.to[0], t.to[1] || null)} aria-label={`Open the evidence for ${t.title}`} style={{ ...btn, padding: "3px 7px" }}><ArrowUpRight size={12} aria-hidden="true" /></button>}
                </span>
              </div>
              {t.render(ctx)}
            </section>
          );
        })}
      </div>
      {!big && s.past.length > 0 && (
        <Card title="Past meetings" aside={`${s.past.length} kept`}>
          {s.past.map((p, i) => (
            <details key={`${p.started}-${i}`} style={{ padding: "6px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13, color: T.ink }}>
              <summary style={{ cursor: "pointer", fontWeight: 600 }}>{p.started} <span style={{ color: T.muted, fontWeight: 400 }}>· {p.decisions.length} decision{p.decisions.length === 1 ? "" : "s"}</span></summary>
              <div style={{ display: "grid", gap: 4, padding: "6px 0" }}>
                {p.decisions.map((d, n) => <Line key={n} tone={T.shale}>{d.text}</Line>)}
                {Object.entries(p.comments).filter(([, v]) => v).map(([k, v]) => <Line key={k} tone={T.muted}>{(BSC.find((b) => b.id === k) || { label: k }).label}: {v}</Line>)}
                {p.figures?.length > 0 && (
                  <div style={{ overflowX: "auto", marginTop: 6 }}><table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead><tr>{["Figures at the meeting", "Actual", "Target"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
                    <tbody>{p.figures.map(([fn, name, unit, actual, target, st]) => <tr key={fn + name}><td style={td}>{!meeting.module && <span style={{ color: T.muted }}>{moduleById(fn).short || moduleById(fn).label}: </span>}{name}</td><td style={{ ...td, fontWeight: 700, color: TONE[st][0], whiteSpace: "nowrap" }}>{show(actual, unit)}</td><td style={{ ...td, whiteSpace: "nowrap" }}>{show(target, unit)}</td></tr>)}</tbody>
                  </table></div>
                )}
                {!p.decisions.length && !Object.values(p.comments).some(Boolean) && <Empty>No decisions or comments were recorded.</Empty>}
              </div>
            </details>
          ))}
        </Card>
      )}
      {!big && s.log.length > 0 && (
        <Card title="This meeting's log" aside={`${s.log.length} entr${s.log.length === 1 ? "y" : "ies"}`}>
          {s.log.slice(0, 8).map((l, i) => <div key={i} style={{ fontSize: 12, color: T.body, padding: "3px 0" }}><span style={{ color: T.muted }}>{l.when}</span> · {l.what}</div>)}
        </Card>
      )}
    </div>
  );
}

function Presenter({ meeting, reg, go, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={`${meeting.name}, presenter view`}
      style={{ position: "fixed", inset: 0, zIndex: 900, background: `linear-gradient(150deg, ${T.shale}, #2B1B17)`, overflow: "auto", padding: "22px 28px" }}>
      <Screen meeting={meeting} reg={reg} go={go} presenting onClose={onClose} />
      <div style={{ display: "flex", alignItems: "center", gap: 6, color: "#D7CCC8", fontSize: 12, marginTop: 14 }}><Presentation size={13} aria-hidden="true" /> Presenter view. Press Escape or Close to leave.</div>
    </div>
  );
}

export function MeetingScreens({ mod, go }) {
  const { sc } = useKpiSource();
  const reg = sc.register || "none";
  const all = useMeetings();
  // A function's own meetings first, then the company-wide meetings it presents in (scorecard, EXCO, board).
  const own = all.filter((m) => !mod || m.module === mod.id || (m.alsoFor || []).includes(mod.id) || (mod.id === "production" && m.tier === 0));
  const list = mod ? [...own, ...all.filter((m) => !m.module && !own.includes(m))] : own;
  const asked = new URLSearchParams(useLocation().search || "").get("meeting"); // opened from the landing page
  const [id, setId] = useState(null);
  const [presenting, setPresenting] = useState(false);
  const meeting = list.find((m) => m.id === (id || asked)) || list[0];
  if (!meeting) return <Card title="Meeting screens"><Empty>No meetings for this function yet. Add one under Review, Meeting setup.</Empty></Card>;
  const tpl = templateOf(meeting);
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div role="radiogroup" aria-label="Meeting" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {list.map((m) => {
          const on = m.id === meeting.id;
          return (
            <button key={m.id} role="radio" aria-checked={on} onClick={() => setId(m.id)} style={{ display: "grid", gap: 1, textAlign: "left", cursor: "pointer", fontFamily: "inherit", border: `1px solid ${on ? T.shale : T.line}`, background: on ? T.shale : "#fff", color: on ? "#fff" : T.ink, borderRadius: 10, padding: "6px 11px" }}>
              <span style={{ fontSize: 12, fontWeight: 700 }}>{m.name}</span>
              <span style={{ fontSize: 11, opacity: 0.75 }}>Tier {m.tier} · {m.cadence.split(",")[0]}</span>
            </button>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", background: `linear-gradient(110deg, ${tint(T.shale, "12")}, #fff 70%)`, border: `1px solid ${T.line}`, borderRadius: 12, padding: "10px 14px" }}>
        <span style={{ fontSize: 13, color: T.body }}><strong style={{ color: T.ink }}>On the screen:</strong> {TEMPLATES[tpl].flash}{mod && !meeting.module ? ` A company-wide meeting: ${mod.short || mod.label} presents its section.` : ""}{tpl === "exco" || tpl === "board" ? " Built from the whole-company report." : ""}</span>
        <button onClick={() => setPresenting(true)} style={dark}><Maximize2 size={13} aria-hidden="true" /> Present</button>
      </div>
      <Screen key={`${reg}:${meeting.id}`} meeting={meeting} reg={reg} go={go} />
      {presenting && <Presenter meeting={meeting} reg={reg} go={go} onClose={() => setPresenting(false)} />}
    </div>
  );
}

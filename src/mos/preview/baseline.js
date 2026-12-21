/**
 * Baseline: the BIG Business Diagnostic (BIG Score + BIG Performance IQ), frozen on the day it was
 * signed off. Current health measures progress against it.
 */
import React from "react";
import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend, Cell } from "recharts";
import { ResponsiveContainer } from "./chartKit";
import { ShieldCheck, ChartLine, Search, Network, Route, FileCheck, Cpu, UserSearch, CircleCheck } from "lucide-react";
import { legend } from "./period";
import { T, Card, Pill, ModuleTag, th, td, fmt, PALETTE as P, SERIES, tint } from "./ui";
import { DIAGNOSTIC as D, HEALTH, HEALTH_PEERS, BENCHMARKS, benchName, moduleById } from "./data";

const axis = { tick: { fontSize: 11, fill: T.muted }, axisLine: false, tickLine: false };
const tip = { contentStyle: { borderRadius: 10, border: `1px solid ${T.line}`, fontSize: 12 }, cursor: { fill: "rgba(62,39,35,0.04)" } };
const Note = ({ children }) => <div style={{ fontSize: 12, color: T.muted, marginTop: 10, lineHeight: 1.5 }}>{children}</div>;
const scoreColor = (v) => (v >= 75 ? T.good : v >= 50 ? T.warn : T.bad);
const laneColor = (by) => (by === "Consultants" ? P.plum : P.teal);
const benchOf = (id) => BENCHMARKS[id] || BENCHMARKS[{ tonnes: "tonnes_week" }[id]] || [];
const jump = (id) => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); };

const LEVELS = [
  { id: "V0", name: "Self-declared", detail: "Claims with no independent check" },
  { id: "V1", name: "Document-checked", detail: "Document present, relevant and current" },
  { id: "V2", name: "Source-verified", detail: "Confirmed with an authoritative source" },
  { id: "V3", name: "Operationally verified", detail: "Site, people, capacity and processes assessed" },
  { id: "V4", name: "Performance-backed", detail: "Delivery outcomes and references support claims" },
];
const LEVEL_SHADE = { V0: "#BDBDBD", V1: "#8FC1BB", V2: "#4E9A91", V3: "#2A8077", V4: "#1B5650" };

function Ring({ value, label, sub, accent = T.brand, size = 132 }) {
  const r = size / 2 - 10, c = 2 * Math.PI * r;
  return (
    <div style={{ display: "grid", justifyItems: "center", gap: 4 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label} ${value} out of 100`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#EEEEEE" strokeWidth="12" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={accent} strokeWidth="12" strokeLinecap="round"
          strokeDasharray={`${(value / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fontSize="34" fontWeight="700" fill={T.ink}>{value}</text>
      </svg>
      <div style={{ fontSize: 14, fontWeight: 700, color: T.ink }}>{label}</div>
      <div style={{ fontSize: 12, color: T.muted, textAlign: "center", maxWidth: 200 }}>{sub}</div>
    </div>
  );
}

function Summary() {
  const screen = Math.round(D.screening.reduce((t, d) => t + d.weight * ((d.score - 1) / 4), 0));
  const facts = [
    ["Frozen on", D.frozen], ["Complexity", `${D.tier} (screening ${screen} of 100)`], ["Delivered in", `${D.days} working days`],
    ["Channel", D.channel], ["Signed off by", D.signedOff],
  ];
  return (
    <section style={{ background: T.shale, color: "#fff", borderRadius: 16, padding: 22, display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) auto auto", gap: 28, alignItems: "center" }}>
      <div>
        <div style={{ fontSize: 13, color: "#D7CCC8" }}>BIG Business Diagnostic</div>
        <h2 style={{ margin: "4px 0 8px", fontSize: 24, lineHeight: 1.2, fontWeight: 700 }}>The baseline every improvement is measured against</h2>
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: "#EFEBE9", maxWidth: 560 }}>
          BIG Score shows whether lenders, customers and funders can trust the organisation. BIG Performance IQ shows how well it performs, why, and what to fix first.
        </p>
        <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 16px", margin: "16px 0 0", fontSize: 13 }}>
          {facts.map(([k, v]) => <React.Fragment key={k}><dt style={{ color: "#BCAAA4" }}>{k}</dt><dd style={{ margin: 0, fontWeight: 600 }}>{v}</dd></React.Fragment>)}
        </dl>
      </div>
      <div style={{ background: "#fff", borderRadius: 14, padding: "14px 18px" }}>
        <Ring value={D.bigScore.score} label="BIG Score" sub="Credibility and trust" accent={P.teal} />
      </div>
      <div style={{ background: "#fff", borderRadius: 14, padding: "14px 18px" }}>
        <Ring value={D.piq.score} label="Performance IQ" accent={P.copper} sub={`Now ${HEALTH.score} in Current health, +${HEALTH.score - D.piq.score}`} />
      </div>
    </section>
  );
}

function Timeline() {
  return (
    <Card title="How the diagnostic ran" aside={`${D.started} to ${D.frozen}`}>
      <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: `repeat(${D.timeline.length}, minmax(0, 1fr))`, gap: 6 }}>
        {D.timeline.map((t, i) => (
          <li key={t.phase} style={{ position: "relative" }}>
            <div style={{ height: 10, background: SERIES[i], borderRadius: i === 0 ? "6px 0 0 6px" : i === D.timeline.length - 1 ? "0 6px 6px 0" : 0 }} />
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 10 }}>
              <CircleCheck size={15} color={SERIES[i]} aria-hidden="true" />
              <strong style={{ fontSize: 14, color: T.ink }}>{t.phase}</strong>
            </div>
            <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>{t.days}, {t.dates}</div>
            <div style={{ fontSize: 13, color: T.body, marginTop: 4, lineHeight: 1.4 }}>{t.detail}</div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function SixQuestions() {
  const lane = (by, Icon, title, sub) => (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ width: 30, height: 30, borderRadius: 9, background: laneColor(by), display: "grid", placeItems: "center" }}>
          <Icon size={16} color="#fff" aria-hidden="true" />
        </span>
        <div><div style={{ fontSize: 14, fontWeight: 700, color: T.ink }}>{title}</div><div style={{ fontSize: 12, color: T.muted }}>{sub}</div></div>
      </div>
      {D.questions.filter((q) => q.by === by).map((q) => (
        <div key={q.n} style={{ display: "grid", gridTemplateColumns: "34px 1fr", gap: 10, border: `1px solid ${T.line}`, borderLeft: `4px solid ${laneColor(q.by)}`, borderRadius: 12, padding: 12, background: "#fff" }}>
          <span style={{ width: 30, height: 30, borderRadius: "50%", border: `2px solid ${laneColor(q.by)}`, color: laneColor(q.by), background: tint(laneColor(q.by), "12"), fontWeight: 700, display: "grid", placeItems: "center", fontSize: 14 }}>{q.n}</span>
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
              <strong style={{ fontSize: 14, color: T.ink }}>{q.q}</strong>
              <Pill color={q.confidence === "High" ? T.good : T.warn} bg={q.confidence === "High" ? T.goodSoft : T.warnSoft}>{q.confidence} confidence</Pill>
            </div>
            <div style={{ fontSize: 13, color: T.body, marginTop: 4, lineHeight: 1.5 }}>{q.answer}</div>
          </div>
        </div>
      ))}
    </div>
  );
  return (
    <Card title="Six questions, two engines" aside="AI supports both; conclusions need evidence and signed-off judgement">
      <div id="bl-findings" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 18 }}>
        {lane("BIG infrastructure", Cpu, "BIG infrastructure", "Automated baseline and variance analysis")}
        {lane("Consultants", UserSearch, "Diagnostic consultants", "Interviews, evidence checks and root-cause tests")}
      </div>
    </Card>
  );
}

function BigScore() {
  const total = Object.values(D.bigScore.evidence).reduce((a, b) => a + b, 0);
  const max = Math.max(...Object.values(D.bigScore.evidence), 1);
  return (
    <div id="bl-bigscore" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)", gap: 16 }}>
      <Card title="BIG Score by dimension" aside="Each score shows how well its evidence has been checked">
        {D.bigScore.dims.map((d) => (
          <div key={d.dim} style={{ padding: "8px 0", borderBottom: `1px solid ${T.line}` }}>
            <div style={{ display: "grid", gridTemplateColumns: "120px 1fr 34px 44px", gap: 10, alignItems: "center" }}>
              <strong style={{ fontSize: 13, color: T.ink }}>{d.dim}</strong>
              <div style={{ height: 10, background: "#F2F2F2", borderRadius: 9 }}><div style={{ width: `${d.score}%`, height: "100%", background: scoreColor(d.score), borderRadius: 9 }} /></div>
              <strong style={{ fontSize: 13, color: T.ink, textAlign: "right" }}>{d.score}</strong>
              <span title={LEVELS.find((l) => l.id === d.level).name} style={{ fontSize: 11, fontWeight: 700, color: "#fff", background: LEVEL_SHADE[d.level], borderRadius: 6, padding: "2px 6px", textAlign: "center" }}>{d.level}</span>
            </div>
            <div style={{ fontSize: 12, color: T.muted, marginTop: 4, marginLeft: 130 }}>{d.note}</div>
          </div>
        ))}
      </Card>
      <Card title="From declared to verified" aside={`${total} evidence items`}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 6, alignItems: "end", height: 150 }}>
          {LEVELS.map((l, i) => {
            const n = D.bigScore.evidence[l.id];
            return (
              <div key={l.id} style={{ display: "grid", alignContent: "end", justifyItems: "center", gap: 4, height: "100%" }}>
                <strong style={{ fontSize: 13, color: n ? T.ink : T.muted }}>{n}</strong>
                <div style={{ width: "100%", height: `${Math.max(6, (n / max) * 100)}px`, background: n ? LEVEL_SHADE[l.id] : "repeating-linear-gradient(45deg, #EEE, #EEE 4px, #F7F7F7 4px, #F7F7F7 8px)", borderRadius: "6px 6px 0 0", marginTop: 0 }} />
                <div style={{ width: "100%", height: 14 + i * 6, background: T.creamDeep, borderRadius: 3 }} aria-hidden="true" />
              </div>
            );
          })}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 6, marginTop: 8 }}>
          {LEVELS.map((l) => (
            <div key={l.id} style={{ textAlign: "center" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: T.ink }}>{l.id}</div>
              <div style={{ fontSize: 11, color: T.muted, lineHeight: 1.3 }}>{l.name}</div>
            </div>
          ))}
        </div>
        <Note>Nothing is at V3 or V4 yet. Site and performance verification is scoped and quoted separately from the diagnostic.</Note>
      </Card>
    </div>
  );
}

function Performance() {
  const areas = D.piq.areas.map((a) => ({ ...a, now: (HEALTH.areas.find((h) => h.area === a.area) || {}).score, peers: HEALTH_PEERS[a.area] }));
  return (
    <div id="bl-performance" style={{ display: "grid", gap: 16 }}>
      <Card title="Performance IQ by area: baseline and now" aside="Market median is a sample from 38 mining SMEs">
        <ResponsiveContainer width="100%" height={250}>
          <ComposedChart data={areas} margin={{ top: 10, right: 10, left: -20 }}>
            <CartesianGrid vertical={false} stroke={T.line} />
            <XAxis dataKey="area" {...axis} /><YAxis domain={[0, 100]} {...axis} />
            <Tooltip {...tip} /><Legend {...legend} />
            <Bar dataKey="base" name={`Baseline, ${D.frozen}`} fill="#D7CCC8" radius={[6, 6, 0, 0]} barSize={20} />
            <Bar dataKey="now" name="Now" fill={T.warn} radius={[6, 6, 0, 0]} barSize={20}>{areas.map((a) => <Cell key={a.area} fill={scoreColor(a.now)} />)}</Bar>
            <Line dataKey="peers" name="Market median" stroke={P.violet} strokeWidth={0} legendType="plainline" activeDot={false}
              dot={({ cx, cy, index }) => <line key={index} x1={cx - 24} x2={cx + 24} y1={cy} y2={cy} stroke={P.violet} strokeWidth={2.5} strokeDasharray="5 3" />} />
          </ComposedChart>
        </ResponsiveContainer>
      </Card>
      <Card title="Performance baseline: the numbers that were frozen" aside="12 months to June 2026">
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["KPI", "Baseline", "Target", "Now", "Since baseline", "Gap closed", "Benchmarks"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{D.kpis.map((k) => {
              const delta = +(k.now - k.base).toFixed(1);
              const good = k.better === "up" ? delta >= 0 : delta <= 0;
              const closed = Math.max(0, Math.min(100, Math.round(((k.now - k.base) / (k.target - k.base)) * 100)));
              const unit = k.unit === "kt" ? "kt" : k.unit;
              return (
                <tr key={k.id}>
                  <td style={{ ...td, fontWeight: 600, color: T.ink }}>{k.label}</td>
                  <td style={td}>{fmt(k.base, unit)}</td>
                  <td style={td}>{fmt(k.target, unit)}</td>
                  <td style={{ ...td, fontWeight: 700, color: T.ink }}>{fmt(k.now, unit)}</td>
                  <td style={{ ...td, color: good ? T.good : T.bad, fontWeight: 700 }}>{delta > 0 ? "+" : ""}{delta}{unit === "%" ? " pts" : ""}</td>
                  <td style={{ ...td, minWidth: 120 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div style={{ flex: 1, height: 8, background: "#F2F2F2", borderRadius: 9 }}><div style={{ width: `${closed}%`, height: "100%", background: P.teal, borderRadius: 9 }} /></div>
                      <span style={{ fontSize: 12, color: T.body, width: 34 }}>{closed}%</span>
                    </div>
                  </td>
                  <td style={{ ...td, fontSize: 12 }}>
                    {benchOf(k.id).map((b) => <span key={b.type} style={{ marginRight: 10, whiteSpace: "nowrap" }}>{benchName(b)} <strong style={{ color: T.ink }}>{fmt(b.value, k.id === "tonnes" ? "kt" : unit)}</strong></span>)}
                    {!benchOf(k.id).length && <span style={{ color: T.muted }}>None yet</span>}
                  </td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
        <Note>Baseline values never change after sign-off. "Gap closed" shows how far each KPI has moved from the baseline towards its target.</Note>
      </Card>
    </div>
  );
}

/** Causes → effects → results, drawn as a system so the knock-on effects are visible. */
function RootCauses({ mod }) {
  const W = 960, colX = [10, 360, 700], colW = [290, 250, 250], nodeH = 58, gap = 18;
  const causes = mod ? D.causes.filter((c) => c.module === mod.id) : D.causes;
  const effIds = new Set(causes.flatMap((c) => c.leads));
  const effects = D.effects.filter((e) => effIds.has(e.id));
  const resIds = new Set(effects.flatMap((e) => e.leads));
  const results = D.results.filter((r) => resIds.has(r.id));
  const cols = [causes, effects, results];
  const H = Math.max(...cols.map((c) => c.length)) * (nodeH + gap) + 10;
  const pos = {};
  cols.forEach((list, ci) => {
    const offset = (H - list.length * (nodeH + gap)) / 2;
    list.forEach((n, i) => { pos[n.id] = { x: colX[ci], y: offset + i * (nodeH + gap), w: colW[ci] }; });
  });
  const wrap = (text, max) => {
    const out = []; let line = "";
    text.split(" ").forEach((w) => { if ((line + " " + w).trim().length > max) { out.push(line); line = w; } else line = (line + " " + w).trim(); });
    out.push(line); return out.slice(0, 2);
  };
  const links = [...causes.flatMap((c) => c.leads.map((t) => [c.id, t])), ...effects.flatMap((e) => e.leads.map((t) => [e.id, t]))];
  const node = (n, ci) => {
    const p = pos[n.id]; const m = n.module && moduleById(n.module);
    const fill = ci === 2 ? T.shale : "#fff"; const ink = ci === 2 ? "#fff" : T.ink;
    return (
      <g key={n.id}>
        <rect x={p.x} y={p.y} width={p.w} height={nodeH} rx="12" fill={fill} stroke={ci === 2 ? T.shale : T.line} />
        {m && <rect x={p.x} y={p.y} width="6" height={nodeH} rx="3" fill={m.color} />}
        {wrap(n.text, ci === 0 ? 34 : 28).map((l, i, arr) => (
          <text key={i} x={p.x + 16} y={p.y + nodeH / 2 + (i - (arr.length - 1) / 2) * 17} dominantBaseline="central" fontSize="13" fontWeight={ci === 2 ? 700 : 500} fill={ink}>{l}</text>
        ))}
      </g>
    );
  };
  return (
    <Card title="Root-cause system view" aside="Questions 4 and 5: why the gaps happen and how they connect">
      <div id="bl-causes" />
      {causes.length ? (
        <svg viewBox={`0 -26 ${W} ${H + 26}`} width="100%" role="img" aria-label="Diagram of causes, effects and results">
          {["Causes", "Effects", "Results"].map((h, i) => <text key={h} x={colX[i]} y={-10} fontSize="13" fontWeight="700" fill={T.muted}>{h}</text>)}
          {links.map(([a, b]) => {
            const s = pos[a], t = pos[b]; if (!s || !t) return null;
            const x1 = s.x + s.w, y1 = s.y + nodeH / 2, x2 = t.x, y2 = t.y + nodeH / 2, mx = (x1 + x2) / 2;
            return <path key={a + b} d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2 - 6} ${y2}`} fill="none" stroke="#A1887F" strokeWidth="2" markerEnd="url(#bl-arrow)" />;
          })}
          <defs><marker id="bl-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#A1887F" /></marker></defs>
          {cols.map((list, ci) => list.map((n) => node(n, ci)))}
        </svg>
      ) : <Note>The diagnostic found no root causes owned by {mod.label}.</Note>}
      <Note>The coloured edge on each cause shows the module that owns it.</Note>
    </Card>
  );
}

function Screening() {
  const total = Math.round(D.screening.reduce((t, d) => t + d.weight * ((d.score - 1) / 4), 0));
  return (
    <Card title="Pre-diagnostic screening" aside="Five weighted dimensions, each scored 1 to 5">
      {D.screening.map((d) => (
        <div key={d.dim} style={{ display: "grid", gridTemplateColumns: "minmax(140px, 1fr) 44px 110px", gap: 10, alignItems: "center", padding: "7px 0", borderBottom: `1px solid ${T.line}` }}>
          <div><div style={{ fontSize: 13, fontWeight: 600, color: T.ink }}>{d.dim}</div><div style={{ fontSize: 12, color: T.muted }}>{d.detail}</div></div>
          <span style={{ fontSize: 12, color: T.muted, textAlign: "right" }}>{d.weight}%</span>
          <div style={{ display: "flex", gap: 4 }} aria-label={`${d.score} of 5`}>
            {[1, 2, 3, 4, 5].map((n) => <span key={n} style={{ width: 16, height: 16, borderRadius: 4, background: n <= d.score ? P.copper : "#EEEEEE" }} />)}
          </div>
        </div>
      ))}
      <div style={{ marginTop: 16 }}>
        <div style={{ position: "relative", display: "grid", gridTemplateColumns: "30fr 35fr 35fr", height: 26, borderRadius: 8, overflow: "hidden", fontSize: 12, fontWeight: 700 }}>
          <span style={{ background: tint(P.sage, "33"), color: T.ink, display: "grid", placeItems: "center" }}>Lean</span>
          <span style={{ background: tint(P.copper, "40"), color: T.ink, display: "grid", placeItems: "center" }}>Standard</span>
          <span style={{ background: P.wine, color: "#fff", display: "grid", placeItems: "center" }}>Complex</span>
        </div>
        <div style={{ position: "relative", height: 16 }} aria-hidden="true">
          <span style={{ position: "absolute", left: `calc(${total}% - 7px)`, top: 2, width: 0, height: 0, borderLeft: "7px solid transparent", borderRight: "7px solid transparent", borderBottom: `9px solid ${T.ink}` }} />
          <span style={{ position: "absolute", left: `calc(${total}% + 10px)`, top: 0, fontSize: 11, fontWeight: 700, color: T.ink }}>{total}</span>
        </div>
        <Note>Score {total} of 100 puts Ocean Blue Mine in the {D.tier} tier: {D.days} working days with three consultants. Verification needs are assessed separately.</Note>
      </div>
    </Card>
  );
}

function Roadmap({ mod, go }) {
  const items = mod ? D.roadmap.filter((r) => r.module === mod.id) : D.roadmap;
  const total = D.roadmap.reduce((t, r) => t + r.value, 0);
  const max = Math.max(...D.roadmap.map((r) => r.value));
  const tone = { Done: [T.good, T.goodSoft], "In progress": [T.warn, T.warnSoft], "Not started": [T.body, "#F2F2F2"] };
  return (
    <Card title="Improvement roadmap" aside={`About R${total.toFixed(1)}m a year in total`}>
      <div id="bl-roadmap" style={{ display: "grid", gap: 8 }}>
        {items.map((r) => (
          <div key={r.id} style={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) auto minmax(120px, 1fr) 110px 100px", gap: 12, alignItems: "center", border: `1px solid ${T.line}`, borderRadius: 12, padding: "10px 12px" }}>
            <strong style={{ fontSize: 13, color: T.ink }}>{r.title}</strong>
            <ModuleTag module={moduleById(r.module)} />
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ flex: 1, height: 10, background: "#F2F2F2", borderRadius: 9 }}><div style={{ width: `${(r.value / max) * 100}%`, height: "100%", background: moduleById(r.module).color, borderRadius: 9 }} /></div>
              <span style={{ fontSize: 12, fontWeight: 700, color: T.ink, whiteSpace: "nowrap" }}>R{r.value}m</span>
            </div>
            <span style={{ fontSize: 12, color: T.muted }}>{r.when}</span>
            <Pill color={tone[r.status][0]} bg={tone[r.status][1]}>{r.status}</Pill>
          </div>
        ))}
        {!items.length && <Note>No roadmap priorities are owned by {mod.label}.</Note>}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
        <button onClick={() => go("/mos/actions")} style={btn}>Track the actions</button>
        <button onClick={() => go("/mos/improvement")} style={btn}>See the improvement ideas</button>
      </div>
    </Card>
  );
}
const btn = { border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 9, padding: "7px 12px", fontSize: 13, fontWeight: 600, cursor: "pointer" };

function Outputs() {
  const items = [
    [ShieldCheck, "BIG Score report", "Credibility, compliance and readiness", "bl-bigscore"],
    [ChartLine, "Performance baseline", "Dated trends and KPIs", "bl-performance"],
    [Search, "Diagnostic findings", "Gaps, evidence and confidence", "bl-findings"],
    [Network, "Root-cause system view", "Drivers and how they connect", "bl-causes"],
    [Route, "Improvement roadmap", "Priorities, actions and value", "bl-roadmap"],
    [FileCheck, "Executive report", "Signed-off conclusions for management", "bl-top"],
  ];
  return (
    <Card title="What the diagnostic delivered" aside="Select one to jump to it">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
        {items.map(([I, title, sub, id], i) => (
          <button key={title} onClick={() => jump(id)} style={{ textAlign: "left", border: `1px solid ${T.line}`, borderTop: `3px solid ${SERIES[i]}`, borderRadius: 12, padding: 12, background: "#fff", cursor: "pointer", display: "grid", gap: 6 }}>
            <span style={{ width: 34, height: 34, borderRadius: 10, background: tint(SERIES[i], "1F"), display: "grid", placeItems: "center" }}><I size={18} color={SERIES[i]} aria-hidden="true" /></span>
            <strong style={{ fontSize: 13, color: T.ink }}>{title}</strong>
            <span style={{ fontSize: 12, color: T.muted }}>{sub}</span>
          </button>
        ))}
      </div>
    </Card>
  );
}

export default function BaselinePage({ mod, go }) {
  return (
    <div id="bl-top" style={{ display: "grid", gap: 16 }}>
      {mod && <Pill style={{ justifySelf: "start" }}>Company baseline, with {mod.label}'s causes and priorities highlighted</Pill>}
      <Summary />
      <Outputs />
      <Timeline />
      <SixQuestions />
      <BigScore />
      <Performance />
      <RootCauses mod={mod} />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
        <Roadmap mod={mod} go={go} />
        <Screening />
      </div>
    </div>
  );
}

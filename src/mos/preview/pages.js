/**
 * MOS ERP preview pages. Each page takes { mod, go }: mod is the module being viewed
 * (null for the whole company), go navigates within the preview.
 */
import React, { useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, ComposedChart, Line,
  Legend,
} from "recharts";
import { Sparkles, RefreshCw, Flag, Target } from "lucide-react";
import {
  T, Card, Grid, KpiCard, StatusDot, Pill, ModuleTag, Progress, ScoreGauge, ActionStatus, Icon, STATUS,
  BuildsOn, th, td, fmt, statusOfKpi,
} from "./ui";
import {
  MODULES, moduleById, BUCKETS, VISION, GOALS, STRATEGY_MAP, CASCADE_ROWS, HEALTH, RISKS, RISK_AREAS, FORECAST, CAPACITY, WEEK_PLAN, LINEUP, TIME_MODEL, TIERS, ACTIONS, KPIS,
  COMPANY_KPI_IDS, HEALTH_PEERS, DIAGNOSTIC, WEEKLY_TONNES, DOWNTIME_PARETO, MARGIN_BRIDGE, ALERTS, HORIZONS, STRATEGY_START, ROADMAP, ATTENDANCE, MONTHLY_MARGIN,
} from "./data";
import { ValueChainMap } from "./views";
import { AlertList, HandoffMap, TierTable } from "./parts";
import ModuleOverview from "./modules";
import ImprovementPage from "./ideas";
import AcademyPage from "./academy";
import OperatingModelPage from "./opmodel";
import { PeriodBar, usePeriod, PlanActualChart, compareLabel, legend } from "./period";
import BaselinePage from "./baseline";
import { useActions, ActionsPage } from "./actions";
import { PlanCascade, PlannedEfficiency, UnitEconomics, ShiftProductivity } from "./efficiency";
import GovernanceCalendar from "./calendar";

const kpi = (id) => KPIS.find((k) => k.id === id);
const forMod = (list, mod, key = "module") => (mod ? list.filter((x) => x[key] === mod.id) : list);
const chartTip = { contentStyle: { borderRadius: 10, border: `1px solid ${T.line}`, fontSize: 12 }, cursor: { fill: "rgba(62,39,35,0.04)" } };
const axis = { tick: { fontSize: 11, fill: T.muted }, axisLine: false, tickLine: false };
const Table = ({ children }) => <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse" }}>{children}</table></div>;
const Note = ({ children }) => <div style={{ fontSize: 12, color: T.muted, marginTop: 10, lineHeight: 1.5 }}>{children}</div>;

// ─── Overview ─────────────────────────────────────────────────────────────────
const CHAIN = [
  { bucket: "strategy", to: "/mos/strategy", say: "Sets the goals" },
  { bucket: "health", to: "/mos/health", say: "Shows where we stand" },
  { bucket: "mos", to: "/mos/forecast", say: "Runs the rhythm" },
  { bucket: "improvement", to: "/mos/improvement", say: "Fixes what the RAPs find" },
  { bucket: "academy", to: "/mos/academy", say: "Builds the skills" },
];
const RHYTHM = [
  { label: "Forecast", to: "/mos/forecast" }, { label: "Plan", to: "/mos/plan" }, { label: "Execute", to: "/mos/execute" },
  { label: "Review", to: "/mos/review" }, { label: "Report", to: "/mos/report" },
];

function MosWheel({ go }) {
  const size = 260, c = size / 2, r = 92;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width="100%" style={{ maxWidth: 280 }} role="img" aria-label="The MOS rhythm: forecast, plan, execute, review, report, repeat">
      <circle cx={c} cy={c} r={r} fill="none" stroke={T.line} strokeWidth="18" />
      <circle cx={c} cy={c} r={r} fill="none" stroke={T.hivis} strokeWidth="18" strokeDasharray={`${(2 * Math.PI * r) / 5 - 6} 6`} transform={`rotate(-90 ${c} ${c})`} opacity="0.95" />
      <circle cx={c} cy={c} r="54" fill={T.shale} />
      <text x={c} y={c - 4} textAnchor="middle" fontSize="20" fontWeight="700" fill="#fff">MOS</text>
      <text x={c} y={c + 14} textAnchor="middle" fontSize="9.5" fill="#E0E0E0">every shift,</text>
      <text x={c} y={c + 26} textAnchor="middle" fontSize="9.5" fill="#E0E0E0">every week</text>
      {RHYTHM.map((s, i) => {
        const a = (-90 + i * 72) * (Math.PI / 180);
        const x = c + (r + 2) * Math.cos(a), y = c + (r + 2) * Math.sin(a);
        return (
          <g key={s.label} onClick={() => go(s.to)} style={{ cursor: "pointer" }}>
            <circle cx={x} cy={y} r="24" fill="#fff" stroke={T.shale} strokeWidth="2" />
            <text x={x} y={y + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill={T.ink}>{s.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function Overview({ mod, go }) {
  if (mod) return <ModuleOverview mod={mod} go={go} />;
  const alerts = ALERTS;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Card title="How the business runs" aside="Click any part to open it">
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.6fr) minmax(220px, 1fr)", gap: 20, alignItems: "center" }}>
          <div style={{ display: "grid", gap: 8 }}>
            {CHAIN.map((step, i) => {
              const b = BUCKETS.find((x) => x.id === step.bucket);
              const isMos = b.id === "mos";
              return (
                <React.Fragment key={b.id}>
                  <button onClick={() => go(step.to)} style={{
                    display: "grid", gridTemplateColumns: "44px 1fr auto", alignItems: "center", gap: 14, textAlign: "left", cursor: "pointer",
                    border: `1px solid ${isMos ? T.hivis : T.line}`, background: isMos ? T.hivisSoft : "#fff", borderRadius: 12, padding: "10px 14px",
                  }}>
                    <span style={{ width: 40, height: 40, borderRadius: 10, display: "grid", placeItems: "center", background: isMos ? T.hivis : T.shale }}>
                      <Icon name={b.icon} size={20} color={isMos ? T.ink : "#fff"} />
                    </span>
                    <span>
                      <span style={{ display: "block", fontWeight: 700, color: T.ink, fontSize: 15 }}>{b.label}</span>
                      <span style={{ display: "block", fontSize: 12, color: T.body }}>{b.question}</span>
                    </span>
                    <span style={{ fontSize: 12, color: T.muted, whiteSpace: "nowrap" }}>{step.say}</span>
                  </button>
                  {i < CHAIN.length - 1 && <div style={{ height: 8, borderLeft: `2px dashed ${T.line}`, marginLeft: 33 }} />}
                </React.Fragment>
              );
            })}
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: T.muted, marginTop: 4 }}>
              <RefreshCw size={14} aria-hidden="true" /> What the RAPs learn flows back into the next plan and, each quarter, into the strategy.
            </div>
          </div>
          <div style={{ display: "grid", placeItems: "center" }}><MosWheel go={go} /></div>
        </div>
      </Card>

      <Grid min={240}>{COMPANY_KPI_IDS.map((id) => <KpiCard key={id} k={kpi(id)} />)}</Grid>

      <Card title="The whole operation" aside="From plan to client, with the modules that support every stage">
        <ValueChainMap go={go} />
      </Card>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)", gap: 16 }}>
        <Card title="ERP modules" aside="Each runs the same MOS rhythm">
          <Grid min={180} gap={10}>
            {MODULES.map((m) => {
              const head = KPIS.find((k) => k.module === m.id);
              const st = STATUS[statusOfKpi(head)];
              const open = ACTIONS.filter((a) => a.module === m.id && a.status !== "done").length;
              return (
                <button key={m.id} onClick={() => go("/mos", m.id)} style={{ textAlign: "left", cursor: "pointer", border: `1px solid ${T.line}`, borderRadius: 12, background: "#fff", padding: 12 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                    <span style={{ width: 32, height: 32, borderRadius: 9, background: `${m.color}1A`, display: "grid", placeItems: "center" }}><Icon name={m.icon} size={17} color={m.color} /></span>
                    <span style={{ fontWeight: 700, color: T.ink }}>{m.label}</span>
                  </div>
                  <div style={{ fontSize: 20, fontWeight: 700, color: st.fg, whiteSpace: "nowrap" }}>{fmt(head.actual, head.unit)}</div>
                  <div style={{ fontSize: 12, color: T.body, display: "flex", alignItems: "center", gap: 6 }}><StatusDot status={statusOfKpi(head)} /> {head.label}</div>
                  <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>{open === 1 ? "1 open action" : `${open} open actions`}</div>
                </button>
              );
            })}
          </Grid>
        </Card>
        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <Card title="Needs attention"><AlertList list={alerts} go={go} /></Card>
          <Insights />
        </div>
      </div>

      <Card title="How the modules hand over to each other" aside="Late hand-overs show as alerts in both modules">
        <HandoffMap go={go} />
      </Card>
    </div>
  );
}

function Insights() {
  const items = [
    { icon: Sparkles, text: "HT-07 hydraulic failures cost 46 hours in 4 weeks. Similar trucks on a hose-check routine lost 70% less time.", act: "Suggest a trial: idea I-34" },
    { icon: Target, text: "Tonnes miss tracks night-shift operator gaps on 3 of the last 4 misses.", act: "Raise with People at the weekly RAP" },
    { icon: Flag, text: "Fuel cost is up 9% since the rate review. Margin impact so far: 0.6 points.", act: "Prepare a rate adjustment claim" },
  ];
  return (
    <section style={{ background: T.shale, color: "#fff", borderRadius: 14, padding: 18 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, marginBottom: 12 }}><Sparkles size={17} color={T.hivis} aria-hidden="true" /> MOS insights</div>
      {items.map((x, i) => {
        const I = x.icon;
        return (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "20px 1fr", gap: 10, padding: "10px 0", borderTop: i ? "1px solid rgba(255,255,255,0.12)" : "none" }}>
            <I size={16} color={T.hivis} aria-hidden="true" style={{ marginTop: 2 }} />
            <div><div style={{ fontSize: 13, lineHeight: 1.45 }}>{x.text}</div><div style={{ fontSize: 12, color: T.hivis, marginTop: 4 }}>{x.act}</div></div>
          </div>
        );
      })}
      <div style={{ fontSize: 11, color: "#BDBDBD", marginTop: 6 }}>Sample findings. The intelligence layer reads your RAPs, downtime and KPIs.</div>
    </section>
  );
}





// ─── Strategy bucket ──────────────────────────────────────────────────────────
function Roadmap({ horizon }) {
  const end = STRATEGY_START + horizon - 1;
  const years = Array.from({ length: horizon }, (_, i) => STRATEGY_START + i);
  const byYear = (y) => ROADMAP.find((r) => r.year === y)?.items || [];
  return (
    <div style={{ overflowX: "auto" }}>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${years.length}, minmax(${horizon > 5 ? 120 : 160}px, 1fr))`, minWidth: horizon > 5 ? 1100 : 0, position: "relative" }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 21, height: 3, background: T.creamDeep, borderRadius: 3 }} />
        {years.map((y) => {
          const items = byYear(y); const now = y === STRATEGY_START; const last = y === end;
          return (
            <div key={y} style={{ position: "relative", padding: "0 8px" }}>
              <div style={{ display: "flex", justifyContent: "center" }}>
                <span style={{ position: "relative", width: 44, height: 44, borderRadius: "50%", display: "grid", placeItems: "center", fontWeight: 700, fontSize: 12,
                  background: now ? T.shale : last ? T.brand : "#fff", color: now || last ? "#fff" : T.ink, border: `2px solid ${now || last ? "transparent" : "#D6D6D6"}` }}>{String(y).slice(2)}</span>
              </div>
              <div style={{ textAlign: "center", fontSize: 12, color: T.muted, margin: "6px 0 8px" }}>{y}{now ? ", now" : last ? ", horizon" : ""}</div>
              {items.map((t) => <div key={t} style={{ background: now ? T.creamDeep : T.cream, border: `1px solid ${T.line}`, borderRadius: 10, padding: "8px 10px", fontSize: 12, color: T.ink, marginBottom: 6, textAlign: "center" }}>{t}</div>)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function StrategyPage({ go }) {
  const [horizon, setHorizon] = useState(5);
  const end = STRATEGY_START + horizon - 1;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Strategy & Execution: Strategic Clarity", "/Strategy"], ["Business model canvas", "/Strategy"], ["Milestones", "/Strategy"]]} />
      <section style={{ background: T.shale, color: "#fff", borderRadius: 14, padding: "22px 24px", display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 20, alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 12, color: "#BDBDBD", marginBottom: 6 }}>Our vision for {end}</div>
          <div style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.3, maxWidth: 760 }}>{VISION}</div>
        </div>
        <div>
          <div style={{ fontSize: 12, color: "#BDBDBD", marginBottom: 6 }}>Strategy horizon</div>
          <div role="radiogroup" aria-label="Strategy horizon" style={{ display: "inline-flex", gap: 4, padding: 4, background: "rgba(255,255,255,0.1)", borderRadius: 12 }}>
            {HORIZONS.map((h) => (
              <button key={h} role="radio" aria-checked={h === horizon} onClick={() => setHorizon(h)} style={{
                border: "none", cursor: "pointer", borderRadius: 9, padding: "8px 14px", fontWeight: 700, fontSize: 13,
                background: h === horizon ? "#fff" : "transparent", color: h === horizon ? T.ink : "#E0E0E0",
              }}>{h} years</button>
            ))}
          </div>
          <div style={{ fontSize: 12, color: "#E0E0E0", marginTop: 6 }}>{STRATEGY_START} to {end}, reviewed every quarter</div>
        </div>
      </section>
      <Card title={`Roadmap: ${STRATEGY_START} to ${end}`} aside="Milestones by year; each becomes goals, KPIs and actions">
        <Roadmap horizon={horizon} />
      </Card>
      <Grid min={200}>
        {GOALS.map((g) => (
          <Card key={g.id} pad={16}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}><span style={{ fontSize: 12, color: T.muted }}>{g.perspective}</span><ModuleTag module={moduleById(g.module)} /></div>
            <div style={{ fontWeight: 700, color: T.ink, fontSize: 16, margin: "6px 0 10px" }}>{g.title}</div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: T.body, marginBottom: 6 }}><span>{g.measure}</span><strong>{g.actual} / {g.target}</strong></div>
            <Progress value={g.progress} color={g.progress >= 95 ? T.good : g.progress >= 85 ? T.warn : T.bad} />
          </Card>
        ))}
      </Grid>
      <Card title="Strategy map" aside="People and process drive growth, client and financial results">
        <div style={{ display: "grid", gap: 10 }}>
          {STRATEGY_MAP.map((row, i) => (
            <div key={row.row} style={{ display: "grid", gridTemplateColumns: "110px 1fr", gap: 12, alignItems: "center" }}>
              <div style={{ fontWeight: 700, color: T.ink, fontSize: 13 }}>{row.row}</div>
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${row.items.length}, 1fr)`, gap: 10, padding: "10px", background: i % 2 ? "#FCFBF8" : "#fff", border: `1px solid ${T.line}`, borderRadius: 12 }}>
                {row.items.map((x) => <div key={x} style={{ background: "#fff", border: `1px solid ${T.line}`, borderRadius: 10, padding: "10px 12px", fontSize: 13, color: T.ink, textAlign: "center" }}>{x}</div>)}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function StrategyExecutionPage({ mod, go }) {
  const rows = forMod(CASCADE_ROWS, mod);
  const goals = [...new Set(rows.map((r) => r.goal))];
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Strategy Operationalisation", "/Strategy"], ["Milestones", "/Strategy"]]} />
      <Card title="From goal to KPI to owner" aside="Every goal lands on a KPI that a module owns">
        <div style={{ display: "grid", gap: 14 }}>
          {goals.map((gName) => (
            <div key={gName} style={{ display: "grid", gridTemplateColumns: "minmax(160px, 220px) 1fr", gap: 14 }}>
              <div style={{ background: T.shale, color: "#fff", borderRadius: 12, padding: 14, display: "flex", alignItems: "center", gap: 10, fontWeight: 700 }}>
                <Target size={18} color={T.hivis} aria-hidden="true" /> {gName}
              </div>
              <div style={{ display: "grid", gap: 8 }}>
                {rows.filter((r) => r.goal === gName).map((r) => (
                  <div key={r.kpi} style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr auto auto", gap: 12, alignItems: "center", border: `1px solid ${T.line}`, borderRadius: 10, padding: "10px 12px", fontSize: 13 }}>
                    <span style={{ color: T.ink }}>{r.objective}</span>
                    <span style={{ color: T.body, display: "flex", alignItems: "center", gap: 6 }}><StatusDot status={r.status} /> {r.kpi}: {r.target}</span>
                    <ModuleTag module={moduleById(r.module)} />
                    <button onClick={() => go("/mos/review", r.module)} style={{ border: "none", background: "none", color: T.shale, cursor: "pointer", fontSize: 12, fontWeight: 600 }}>Actions</button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

// ─── Health and risk bucket ───────────────────────────────────────────────────
export function HealthPage({ go }) {
  const [period, setPeriod] = usePeriod();
  const cmp = compareLabel(period.compare);
  const factor = period.compare === "last_year" ? 0.86 : 0.95;
  const areas = HEALTH.areas.map((a) => ({
    ...a, compare: Math.round(a.score * factor), peers: HEALTH_PEERS[a.area],
    baseline: (DIAGNOSTIC.piq.areas.find((b) => b.area === a.area) || {}).base,
  }));
  const trend = HEALTH.trend.map((t) => ({ ...t, compare: Math.round(t.s * factor) }));
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Overall Company Health", "/overall-company-health"]]} />
      <PeriodBar period={period} onChange={setPeriod} />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(260px, 1fr) minmax(0, 2fr)", gap: 16 }}>
        <Card title="Company health">
          <div style={{ display: "grid", placeItems: "center" }}><ScoreGauge score={HEALTH.score} baseline={HEALTH.baseline} /></div>
          <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
            <Pill color={T.warn} bg={T.warnSoft}>{HEALTH.band}</Pill>
            <Pill>Coverage {HEALTH.coverage}%</Pill>
            <Pill>Confidence: {HEALTH.confidence}</Pill>
            <Pill color={T.good} bg={T.goodSoft}>+{HEALTH.score - HEALTH.baseline} since baseline</Pill>
            {cmp && <Pill color={T.good} bg={T.goodSoft}>+{HEALTH.score - Math.round(HEALTH.score * factor)} vs {cmp.toLowerCase()}</Pill>}
          </div>
          <Note>Coverage shows how much of the score comes from measured data rather than self-assessment. The baseline comes from the BIG diagnostic frozen on {DIAGNOSTIC.frozen}.{" "}
            <button onClick={() => go("/mos/baseline")} style={{ border: "none", background: "none", padding: 0, color: T.brand, fontWeight: 600, cursor: "pointer", fontSize: 12, textDecoration: "underline" }}>See the baseline</button></Note>
        </Card>
        <Card title="Health by area" aside="75 and above is healthy, below 50 is at risk">
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={areas} margin={{ top: 10, right: 10, left: -20 }}>
              <CartesianGrid vertical={false} stroke={T.line} />
              <XAxis dataKey="area" {...axis} /><YAxis domain={[0, 100]} {...axis} />
              <Tooltip {...chartTip} /><Legend {...legend} />
              {cmp && <Bar dataKey="compare" name={cmp} fill="#D0D0D0" radius={[6, 6, 0, 0]} barSize={18} />}
              <Bar dataKey="score" name="This period" fill={T.warn} radius={[6, 6, 0, 0]} barSize={cmp ? 18 : 34}>
                {areas.map((a) => <Cell key={a.area} fill={a.score >= 75 ? T.good : a.score >= 50 ? T.warn : T.bad} />)}
              </Bar>
              <Line dataKey="baseline" name={`Baseline, ${DIAGNOSTIC.frozen}`} stroke={T.brand} strokeWidth={0} dot={{ r: 5, fill: "#fff", stroke: T.brand, strokeWidth: 2 }} activeDot={false} />
              <Line dataKey="peers" name="Market median" stroke="#5E5A8C" strokeWidth={0} legendType="plainline" activeDot={false}
                dot={({ cx, cy, index }) => <line key={index} x1={cx - 18} x2={cx + 18} y1={cy} y2={cy} stroke="#5E5A8C" strokeWidth={2.5} strokeDasharray="5 3" />} />
            </ComposedChart>
          </ResponsiveContainer>
          <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>Circles show the diagnostic baseline. Dashes show the market median from 38 mining SMEs (sample).</div>
        </Card>
      </div>
      <Card title="Health over time" aside="Score against the 75 target, with the forecast to March">
        <PlanActualChart compareName={cmp} height={220} bench="health" rows={[
          ...trend.map((t) => ({ x: t.m, plan: 75, actual: t.s, compare: cmp ? t.compare : undefined })),
          { x: "Jan", plan: 75, forecast: 73 }, { x: "Feb", plan: 75, forecast: 74 }, { x: "Mar", plan: 75, forecast: 76 },
        ]} />
      </Card>
    </div>
  );
}

export function RiskPage({ mod, go }) {
  const [area, setArea] = useState("all");
  const base = mod ? RISKS.filter((r) => r.module === mod.id || r.area === "business") : RISKS;
  const risks = area === "all" ? base : base.filter((r) => r.area === area);
  const areaOf = (id) => RISK_AREAS.find((a) => a.id === id);
  const cellColor = (l, i) => { const sc = l * i; return sc >= 15 ? "#F3C9C3" : sc >= 8 ? "#FBEBD0" : "#DCEFE3"; };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Strategy & Execution: Strategic Risk Control", "/Strategy"]]} />
      <div role="group" aria-label="Filter by area" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {[{ id: "all", label: "All areas", color: T.ink }, ...RISK_AREAS].map((a) => {
          const on = area === a.id;
          return (
            <button key={a.id} onClick={() => setArea(a.id)} aria-pressed={on} style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer", borderRadius: 999, padding: "6px 12px", fontSize: 12, fontWeight: 600, border: `1px solid ${on ? a.color : T.line}`, background: on ? a.color : "#fff", color: on ? "#fff" : T.body }}>
              {a.id !== "all" && <span style={{ width: 10, height: 10, borderRadius: 3, background: on ? "#fff" : a.color }} />}{a.label}
            </button>
          );
        })}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(320px, 1fr) minmax(0, 1.3fr)", gap: 16 }}>
        <Card title="Risk heat map" aside="Likelihood × impact; labels coloured by area">
          <div style={{ display: "grid", gridTemplateColumns: "24px repeat(5, 1fr)", gap: 4 }}>
            {[5, 4, 3, 2, 1].map((l) => (
              <React.Fragment key={l}>
                <div style={{ fontSize: 11, color: T.muted, display: "grid", placeItems: "center" }}>{l}</div>
                {[1, 2, 3, 4, 5].map((i) => {
                  const here = risks.filter((r) => r.likelihood === l && r.impact === i);
                  return (
                    <div key={i} style={{ aspectRatio: "1", background: cellColor(l, i), borderRadius: 8, display: "flex", flexWrap: "wrap", alignContent: "center", justifyContent: "center", gap: 3, padding: 3 }}>
                      {here.map((r) => <span key={r.id} title={`${r.title} (${areaOf(r.area).label})`} style={{ background: areaOf(r.area).color, color: "#fff", fontSize: 10, fontWeight: 700, borderRadius: 6, padding: "2px 5px" }}>{r.id}</span>)}
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
            <div />
            {[1, 2, 3, 4, 5].map((i) => <div key={i} style={{ fontSize: 11, color: T.muted, textAlign: "center" }}>{i}</div>)}
          </div>
          <Note>Rows: likelihood, from rare (1) to almost certain (5). Columns: impact, from minor (1) to severe (5). B is a business-level risk looking outward; R is a risk inside a function.</Note>
        </Card>
        <Card title="Risk register" aside={`${risks.length} risks`}>
          <Table>
            <thead><tr>{["", "Risk", "Rating", "Owner", "Trend"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{[...risks].sort((a, b) => b.likelihood * b.impact - a.likelihood * a.impact).map((r) => {
              const sc = r.likelihood * r.impact; const ar = areaOf(r.area);
              return (
                <tr key={r.id}>
                  <td style={td}><span style={{ background: ar.color, color: "#fff", fontWeight: 700, fontSize: 11, borderRadius: 6, padding: "3px 6px" }}>{r.id}</span></td>
                  <td style={{ ...td, color: T.ink }}>{r.title}<div style={{ marginTop: 4 }}><Pill color={ar.color} bg={`${ar.color}14`}>{ar.label}</Pill></div></td>
                  <td style={td}><Pill color={sc >= 15 ? T.bad : sc >= 8 ? T.warn : T.good} bg={sc >= 15 ? T.badSoft : sc >= 8 ? T.warnSoft : T.goodSoft}>{sc}</Pill></td>
                  <td style={td}>{r.owner}</td>
                  <td style={{ ...td, color: r.trend === "up" ? T.bad : r.trend === "down" ? T.good : T.muted, fontWeight: 600 }}>{r.trend === "up" ? "Rising" : r.trend === "down" ? "Falling" : "Steady"}</td>
                </tr>
              );
            })}</tbody>
          </Table>
        </Card>
      </div>
    </div>
  );
}

// ─── MOS bucket ───────────────────────────────────────────────────────────────
export function ForecastPage({ go }) {
  const year = FORECAST.reduce((a, r) => ({ c: a.c + r.contract, f: a.f + r.forecast }), { c: 0, f: 0 });
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Financial Performance: budget", "/FinancialPerformance"], ["Capacity readiness (digital twin)", "/digital-twin/operations"]]} />
      <UnitEconomics />
      <Grid min={200}>
        <KpiCard k={{ label: "Contract volume, 2027", actual: Math.round(year.c * 1000), plan: Math.round(year.c * 1000), unit: "t", kind: "output", better: "up", spark: FORECAST.map((r) => r.contract) }} />
        <KpiCard k={{ label: "Forecast volume, 2027", actual: Math.round(year.f * 1000), plan: Math.round(year.c * 1000), unit: "t", kind: "output", better: "up", spark: FORECAST.map((r) => r.forecast) }} />
        <KpiCard k={{ label: "Haul truck hours short", actual: 350, plan: 0, unit: "h", kind: "input", better: "down", spark: [0, 0, 120, 200, 260, 350] }} />
      </Grid>
      <Card title="2027 volume: contract versus forecast" aside="Thousand tonnes per month">
        <ResponsiveContainer width="100%" height={280}>
          <ComposedChart data={FORECAST} margin={{ top: 10, right: 10, left: -10 }}>
            <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="m" {...axis} /><YAxis {...axis} />
            <Tooltip {...chartTip} /><Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="contract" name="Contract" fill="#E0E0E0" radius={[6, 6, 0, 0]} barSize={22} />
            <Line dataKey="forecast" name="Our forecast" stroke={T.brand} strokeWidth={3} dot={{ r: 3, fill: T.brand }} />
          </ComposedChart>
        </ResponsiveContainer>
        <Note>February and November fall short: the rain season and the planned excavator rebuild.</Note>
      </Card>
      <Card title="Capacity check" aside="Machine hours per month">
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={CAPACITY} layout="vertical" margin={{ left: 10, right: 20 }}>
            <CartesianGrid horizontal={false} stroke={T.line} /><XAxis type="number" {...axis} /><YAxis type="category" dataKey="group" width={100} {...axis} />
            <Tooltip {...chartTip} /><Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="required" name="Needed" fill={T.shale} radius={[0, 6, 6, 0]} barSize={12} />
            <Bar dataKey="available" name="Available" fill={T.hivis} radius={[0, 6, 6, 0]} barSize={12} />
          </BarChart>
        </ResponsiveContainer>
        <Note>Haul trucks are 350 hours short each month. Options: lease two trucks for the rain season (idea I-36) or improve availability.</Note>
      </Card>
    </div>
  );
}

export function PlanPage({ go }) {
  const cell = { running: [T.goodSoft, T.good, "Running"], down: [T.badSoft, T.bad, "In workshop"], gap: [T.warnSoft, T.warn, "No operator"], service: ["#EEEEEE", T.shale, "Service booked"] };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Team setup: shifts", "/digital-twin/setup/shifts"], ["Governance Calendar", "/governance-calendar"]]} />
      <PlanCascade />
      <PlannedEfficiency />
      <Card title="This week's plan" aside="Thousand tonnes per day · ✦ blast day">
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={WEEK_PLAN.map((d) => ({ ...d, day: d.blasts ? `${d.day} ✦` : d.day }))} margin={{ top: 10, right: 10, left: -20 }}>
            <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="day" {...axis} /><YAxis {...axis} />
            <Tooltip {...chartTip} /><Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="coal" name="Coal" stackId="a" fill={T.shale} barSize={30} />
            <Bar dataKey="waste" name="Waste" stackId="a" fill="#BDBDBD" radius={[6, 6, 0, 0]} barSize={30} />
          </BarChart>
        </ResponsiveContainer>
      </Card>
      <Card title="Line-up for tomorrow" aside="Who runs which machine, by shift">
        <Table>
          <thead><tr>{["Machine", "Type", "Day shift", "Night shift", "Status"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{LINEUP.map((l) => {
            const [bg, fg, label] = cell[l.status];
            return (
              <tr key={l.machine}>
                <td style={{ ...td, fontWeight: 700, color: T.ink }}>{l.machine}</td><td style={td}>{l.type}</td>
                <td style={td}>{l.day}</td>
                <td style={{ ...td, color: l.night === "No operator" ? T.bad : T.body, fontWeight: l.night === "No operator" ? 700 : 400 }}>{l.night}</td>
                <td style={td}><Pill color={fg} bg={bg}>{label}</Pill></td>
              </tr>
            );
          })}</tbody>
        </Table>
        <Note>Gaps show before the shift starts, so People and Engineering can fix them in time.</Note>
      </Card>
    </div>
  );
}

export function ExecutePage({ go }) {
  const colors = { productive: T.good, operational: "#8D6E63", engineering: T.bad, standby: "#D0D0D0" };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Downtime", "/digital-twin/operations/downtime"], ["Delivery", "/digital-twin/operations/delivery"], ["Safety", "/digital-twin/operations/safety"], ["Supply chain", "/digital-twin/operations/supply-chain"]]} />
      <ShiftProductivity />
      <Card title="Machine status now" aside="Day shift · 14:20">
        <Grid min={150} gap={10}>
          {LINEUP.map((l) => {
            const s = { running: [T.good, "Running"], down: [T.bad, "Down"], gap: [T.warn, "Standby"], service: [T.shale, "Running"] }[l.status];
            return (
              <div key={l.machine} style={{ border: `1px solid ${T.line}`, borderTop: `4px solid ${s[0]}`, borderRadius: 12, padding: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong style={{ color: T.ink, fontSize: 16 }}>{l.machine}</strong>
                  <Icon name={l.type === "Excavator" ? "excavator" : l.type === "Drill rig" ? "drill" : "truck"} size={18} color={T.muted} />
                </div>
                <div style={{ fontSize: 12, color: T.body, margin: "2px 0 8px" }}>{l.type}</div>
                <Pill color={s[0]} bg={`${s[0]}1A`}>{s[1]}</Pill>
              </div>
            );
          })}
        </Grid>
      </Card>
      <Card title="Where yesterday's 12-hour day shift went" aside="Hours per machine">
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={TIME_MODEL} layout="vertical" margin={{ left: 10, right: 20 }}>
            <CartesianGrid horizontal={false} stroke={T.line} /><XAxis type="number" domain={[0, 12]} {...axis} /><YAxis type="category" dataKey="machine" width={60} {...axis} />
            <Tooltip {...chartTip} /><Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="productive" name="Productive" stackId="t" fill={colors.productive} barSize={18} />
            <Bar dataKey="operational" name="Operational delay" stackId="t" fill={colors.operational} />
            <Bar dataKey="engineering" name="Breakdown" stackId="t" fill={colors.engineering} />
            <Bar dataKey="standby" name="Standby" stackId="t" fill={colors.standby} radius={[0, 6, 6, 0]} />
          </BarChart>
        </ResponsiveContainer>
        <Note>Every hour of the shift is accounted for and has an owner: contractor, client or force majeure. This is the time model that drives availability and utilisation.</Note>
      </Card>
    </div>
  );
}

export function ReviewPage({ mod, go }) {
  const shared = useActions();
  const actions = forMod(shared ? shared.actions : ACTIONS, mod).slice(0, 8);
  const att = mod ? ATTENDANCE.filter((a) => a.module === mod.id) : ATTENDANCE;
  const avgAtt = Math.round(att.reduce((n, a) => n + a.attended, 0) / Math.max(1, att.length));
  const pack = KPIS.filter((k) => !mod || k.module === mod.id);
  const inputs = pack.filter((k) => k.kind === "input").length, outputs = pack.length - inputs;
  const redWithoutAction = pack.filter((k) => statusOfKpi(k) === "red" && !ACTIONS.some((a) => a.module === k.module && a.status !== "done")).length;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Governance Calendar", "/governance-calendar"], ["Integrated Actions", "/raps-actions"], ["RAPs overview", "/raps-overview"]]} />
      <GovernanceCalendar mod={mod} />
      <Card title="Tiered RAPs" aside="Each tier feeds the one above"><TierTable rows={mod ? TIERS.filter((t) => t.module === mod.id || t.module === null) : TIERS} go={go} /></Card>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(260px, 1fr) minmax(0, 2fr)", gap: 16 }}>
        <Card title="RAP pack check" aside="Weekly contract RAP">
          {[
            ["KPIs balanced", `${inputs} input, ${outputs} output`, inputs >= 2 && outputs >= 2],
            ["Every red KPI has an action", redWithoutAction ? `${redWithoutAction} without` : "Yes", !redWithoutAction],
            ["Actions start with a checkable verb", "6 of 7", false],
            ["Pack sent 24 hours before", "Yes", true],
            ["Attendance, last 4 weeks", `${avgAtt}%`, avgAtt >= 90],
          ].map(([label, value, ok]) => (
            <div key={label} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "10px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}>
              <span style={{ display: "flex", alignItems: "center", gap: 8, color: T.ink }}><StatusDot status={ok ? "green" : "amber"} /> {label}</span>
              <span style={{ color: T.body, fontWeight: 600 }}>{value}</span>
            </div>
          ))}
          <Note>The MOS checks the pack before the meeting so the time is spent on decisions.</Note>
        </Card>
        <Card title="Latest actions" aside={<button onClick={() => go("/mos/actions")} style={{ border: "none", background: "none", color: T.brand, fontWeight: 700, cursor: "pointer", fontSize: 12 }}>Open the full Actions register</button>}>
          <Table>
            <thead><tr>{["Action", "By whom", "By when", "Status", "Evidence"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{actions.map((a) => (
              <tr key={a.id}>
                <td style={{ ...td, color: T.ink, minWidth: 240 }}>{a.text}<div style={{ marginTop: 4, display: "flex", gap: 6, flexWrap: "wrap" }}><ModuleTag module={moduleById(a.module)} /><Pill>T{a.tier}</Pill></div></td>
                <td style={td}>{a.owner}</td>
                <td style={td}>{a.due}{a.slips > 0 && <div style={{ fontSize: 11, color: a.slips > 1 ? T.bad : T.warn }}>was {a.original} · moved {a.slips}×</div>}</td>
                <td style={td}><ActionStatus a={a} /></td>
                <td style={td}>{a.evidence ? <Pill color={T.good} bg={T.goodSoft}>Checked</Pill> : <span style={{ color: T.muted, fontSize: 12 }}>None yet</span>}</td>
              </tr>
            ))}</tbody>
          </Table>
        </Card>
      </div>
      <Card title="RAP attendance and punctuality" aside="Last 4 weeks. Attending, on time and prepared is part of the culture we are building.">
        <Table>
          <thead><tr>{["Function", "Attended", "On time", "Pack sent on time", ""].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{att.map((a) => {
            const m = moduleById(a.module); const tone = (v) => (v >= 90 ? T.good : v >= 75 ? T.warn : T.bad);
            return (
              <tr key={a.module}>
                <td style={td}><ModuleTag module={m} /></td>
                {[a.attended, a.onTime, a.packOnTime].map((v, n) => (
                  <td key={n} style={{ ...td, minWidth: 150 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div style={{ flex: 1 }}><Progress value={v} color={tone(v)} /></div><strong style={{ color: tone(v), fontSize: 13, width: 38 }}>{v}%</strong>
                    </div>
                  </td>
                ))}
                <td style={{ ...td, fontSize: 12, color: a.attended < 75 ? T.bad : T.muted }}>{a.attended < 75 ? "Raise with the function head" : ""}</td>
              </tr>
            );
          })}</tbody>
        </Table>
      </Card>
    </div>
  );
}

export function ReportPage({ go }) {
  const [period, setPeriod] = usePeriod();
  const cmp = compareLabel(period.compare);
  let running = 0;
  const bridge = MARGIN_BRIDGE.map((s) => {
    if (s.kind === "total") { running = s.value; return { step: s.step, base: 0, value: s.value, fill: T.shale }; }
    const base = s.value < 0 ? running + s.value : running;
    running += s.value;
    return { step: s.step, base, value: Math.abs(s.value), fill: s.value < 0 ? T.bad : T.good };
  });
  const totalHours = DOWNTIME_PARETO.reduce((n, d) => n + d.hours, 0);
  let cum = 0;
  const pareto = DOWNTIME_PARETO.map((d) => { cum += d.hours; return { ...d, cumulative: Math.round((cum / totalHours) * 100) }; });
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Financial Performance", "/FinancialPerformance"], ["People Performance", "/People"], ["Commercial Performance", "/MarketingSales"], ["ESG Performance", "/SocialImpact"]]} />
      <PeriodBar period={period} onChange={setPeriod} />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 16 }}>
        <Card title="Tonnes: plan, actual and forecast" aside="Thousand tonnes per week">
          <PlanActualChart compareName={cmp} rows={[
            ...WEEKLY_TONNES.map((w, n) => ({ x: w.w, plan: w.plan, actual: w.actual, compare: cmp ? [188, 190, 193, 185, 191, 187, 192, 189][n] : undefined })),
            { x: "W51", plan: 196, forecast: 188 }, { x: "W52", plan: 150, forecast: 146 }, { x: "W53", plan: 120, forecast: 118 },
          ]} bench="tonnes_week" />
        </Card>
        <Card title="Contract margin" aside="% of revenue by month">
          <PlanActualChart unit="%" bench="margin" compareName={cmp} rows={MONTHLY_MARGIN.map((m) => ({ x: m.x, plan: m.plan, actual: m.actual, forecast: m.forecast, compare: cmp && m.ly ? m.ly : undefined }))} />
        </Card>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 16 }}>
        <Card title="Downtime Pareto" aside="Last 4 weeks, hours">
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={pareto} margin={{ top: 10, right: 0, left: -20, bottom: 30 }}>
              <CartesianGrid vertical={false} stroke={T.line} />
              <XAxis dataKey="code" {...axis} interval={0} angle={-30} textAnchor="end" height={50} />
              <YAxis yAxisId="h" {...axis} /><YAxis yAxisId="p" orientation="right" domain={[0, 100]} {...axis} unit="%" />
              <Tooltip {...chartTip} />
              <Bar yAxisId="h" dataKey="hours" name="Hours" radius={[6, 6, 0, 0]} barSize={24}>
                {pareto.map((d) => <Cell key={d.code} fill={d.owner === "Contractor" ? T.shale : d.owner === "Client" ? "#A1887F" : "#E0E0E0"} />)}
              </Bar>
              <Line yAxisId="p" dataKey="cumulative" name="Cumulative %" stroke={T.bad} strokeWidth={2} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
          <div style={{ display: "flex", gap: 12, fontSize: 12, color: T.muted, flexWrap: "wrap" }}>
            <span><span style={{ display: "inline-block", width: 10, height: 10, background: T.shale, borderRadius: 2 }} /> Contractor</span>
            <span><span style={{ display: "inline-block", width: 10, height: 10, background: "#A1887F", borderRadius: 2 }} /> Client (claimable)</span>
            <span><span style={{ display: "inline-block", width: 10, height: 10, background: "#E0E0E0", borderRadius: 2 }} /> Force majeure</span>
          </div>
        </Card>
        <Card title="Margin bridge" aside="Month to date, % of revenue">
          <ResponsiveContainer width="100%" height={290}>
            <BarChart data={bridge} margin={{ top: 10, right: 10, left: -20, bottom: 30 }}>
              <CartesianGrid vertical={false} stroke={T.line} />
              <XAxis dataKey="step" {...axis} interval={0} angle={-30} textAnchor="end" height={50} /><YAxis domain={[0, 18]} {...axis} />
              <Tooltip {...chartTip} formatter={(v, n) => (n === "base" ? null : [`${v} pts`, "Change"])} />
              <Bar dataKey="base" stackId="b" fill="transparent" />
              <Bar dataKey="value" stackId="b" radius={[4, 4, 0, 0]} barSize={34}>{bridge.map((b) => <Cell key={b.step} fill={b.fill} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}

// ─── Continuous improvement ───────────────────────────────────────────────────

// ─── Academy ──────────────────────────────────────────────────────────────────

export const PAGES = {
  "/mos": Overview,
  "/mos/strategy": StrategyPage,
  "/mos/operating-model": OperatingModelPage,
  "/mos/strategy-execution": StrategyExecutionPage,
  "/mos/baseline": BaselinePage,
  "/mos/health": HealthPage,
  "/mos/risk": RiskPage,
  "/mos/forecast": ForecastPage,
  "/mos/plan": PlanPage,
  "/mos/execute": ExecutePage,
  "/mos/review": ReviewPage,
  "/mos/report": ReportPage,
  "/mos/actions": ActionsPage,
  "/mos/improvement": ImprovementPage,
  "/mos/academy": AcademyPage,
};

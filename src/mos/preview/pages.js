/**
 * MOS ERP preview pages. Each page takes { mod, go }: mod is the module being viewed
 * (null for the whole company), go navigates within the preview.
 */
import React, { useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, ComposedChart, Line,
  AreaChart, Area, Legend,
} from "recharts";
import { ArrowRight, Sparkles, RefreshCw, Flag, Lightbulb, Target } from "lucide-react";
import {
  T, Card, Grid, KpiCard, StatusDot, Pill, ModuleTag, Progress, ScoreGauge, ActionStatus, Icon, STATUS,
  BuildsOn, th, td, fmt, rands, statusOfKpi,
} from "./ui";
import {
  MODULES, moduleById, BUCKETS, VISION, GOALS, STRATEGY_MAP, CASCADE_ROWS, FLEET, VALUE_CHAIN, PEOPLE_BY_MODULE,
  SYSTEMS, HEALTH, RISKS, FORECAST, CAPACITY, WEEK_PLAN, LINEUP, TIME_MODEL, TIERS, ACTIONS, KPIS,
  COMPANY_KPI_IDS, WEEKLY_TONNES, DOWNTIME_PARETO, MARGIN_BRIDGE, ALERTS, HANDOFFS, IDEA_STAGES, IDEAS,
  COURSES, TRAINING, IDPS, HORIZONS, STRATEGY_START, ROADMAP,
} from "./data";
import { DiagramTree, ValueChainMap, STRUCTURE_NODES, ORG_NODES } from "./views";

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
      <text x={c} y={c + 14} textAnchor="middle" fontSize="9.5" fill="#E3D5CE">every shift,</text>
      <text x={c} y={c + 26} textAnchor="middle" fontSize="9.5" fill="#E3D5CE">every week</text>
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
      <div style={{ fontSize: 11, color: "#C2AFA7", marginTop: 6 }}>Sample findings. The intelligence layer reads your RAPs, downtime and KPIs.</div>
    </section>
  );
}

function AlertList({ list, go }) {
  if (!list.length) return <div style={{ fontSize: 13, color: T.muted }}>Nothing needs attention.</div>;
  return list.map((a, i) => {
    const s = STATUS[a.level];
    return (
      <button key={i} onClick={() => go(a.go)} style={{ display: "block", width: "100%", textAlign: "left", cursor: "pointer", background: s.bg, border: "none", borderLeft: `4px solid ${s.fg}`, borderRadius: 8, padding: "9px 12px", marginBottom: 8, fontSize: 13, color: T.ink, lineHeight: 1.45 }}>
        {a.text}
      </button>
    );
  });
}

function HandoffMap({ go, mod }) {
  const rows = mod ? HANDOFFS.filter((h) => h.from === mod.id || h.to === mod.id) : HANDOFFS;
  return (
    <Grid min={300} gap={10}>
      {rows.map((h, i) => {
        const f = moduleById(h.from), t = moduleById(h.to);
        return (
          <div key={i} style={{ border: `1px solid ${h.status === "late" ? "#F3C9C3" : T.line}`, background: h.status === "late" ? T.badSoft : "#fff", borderRadius: 12, padding: "10px 12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <button onClick={() => go("/mos", f.id)} style={{ all: "unset", cursor: "pointer" }}><ModuleTag module={f} /></button>
              <ArrowRight size={14} color={T.muted} aria-hidden="true" />
              <button onClick={() => go("/mos", t.id)} style={{ all: "unset", cursor: "pointer" }}><ModuleTag module={t} /></button>
              {h.status === "late" && <Pill color={T.bad} bg="#fff" style={{ marginLeft: "auto" }}>Late today</Pill>}
            </div>
            <div style={{ fontSize: 13, color: T.body, marginTop: 8 }}>{h.what}</div>
          </div>
        );
      })}
    </Grid>
  );
}

function ModuleOverview({ mod, go }) {
  const kpis = KPIS.filter((k) => k.module === mod.id);
  const alerts = ALERTS.filter((a) => a.modules.includes(mod.id));
  const actions = ACTIONS.filter((a) => a.module === mod.id);
  const meetings = TIERS.filter((t) => t.module === mod.id || t.module === null);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section style={{ background: `linear-gradient(120deg, ${mod.color}22, #fff 70%)`, border: `1px solid ${T.line}`, borderRadius: 14, padding: 20, display: "flex", gap: 16, alignItems: "center" }}>
        <span style={{ width: 56, height: 56, borderRadius: 14, background: mod.color, display: "grid", placeItems: "center", flexShrink: 0 }}><Icon name={mod.icon} size={28} color="#fff" /></span>
        <div>
          <div style={{ fontSize: 22, fontWeight: 700, color: T.ink }}>{mod.label} MOS</div>
          <div style={{ fontSize: 14, color: T.body, marginTop: 2 }}>{mod.focus}</div>
          <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>Led by the {mod.lead.toLowerCase()}</div>
        </div>
      </section>
      <Grid min={200}>{kpis.map((k) => <KpiCard key={k.id} k={k} />)}</Grid>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.5fr) minmax(0, 1fr)", gap: 16 }}>
        <Card title={`${mod.label} actions`} aside={`${actions.filter((a) => a.status !== "done").length} open`}>
          {actions.length ? actions.map((a) => (
            <div key={a.id} style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 10, padding: "9px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}>
              <div><div style={{ color: T.ink }}>{a.text}</div><div style={{ color: T.muted, fontSize: 12 }}>{a.owner} · due {a.due}</div></div>
              <ActionStatus a={a} />
            </div>
          )) : <div style={{ fontSize: 13, color: T.muted }}>No open actions.</div>}
        </Card>
        <Card title="Needs attention"><AlertList list={alerts} go={go} /></Card>
      </div>
      <Card title={`What ${mod.label} gives and receives`}><HandoffMap go={go} mod={mod} /></Card>
      <Card title={`${mod.label} meetings`}><TierTable rows={meetings} go={go} /></Card>
    </div>
  );
}

function TierTable({ rows, go }) {
  return (
    <Table>
      <thead><tr>{["Tier", "Meeting", "When", "Chair", "Next", "Open actions"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
      <tbody>
        {rows.map((t, i) => (
          <tr key={i} onClick={() => go("/mos/review")} style={{ cursor: "pointer" }}>
            <td style={td}><span style={{ display: "inline-grid", placeItems: "center", width: 30, height: 30, borderRadius: 8, background: T.shale, color: "#fff", fontWeight: 700, fontSize: 12 }}>T{t.tier}</span></td>
            <td style={{ ...td, fontWeight: 600, color: T.ink }}>{t.name}</td>
            <td style={td}>{t.cadence}</td><td style={td}>{t.chair}</td><td style={td}>{t.next}</td>
            <td style={{ ...td, fontWeight: 700, color: T.ink }}>{t.open}</td>
          </tr>
        ))}
      </tbody>
    </Table>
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
                  background: now ? T.shale : last ? T.brand : "#fff", color: now || last ? "#fff" : T.ink, border: `2px solid ${now || last ? "transparent" : "#D9CFC8"}` }}>{String(y).slice(2)}</span>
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
          <div style={{ fontSize: 12, color: "#C2AFA7", marginBottom: 6 }}>Our vision for {end}</div>
          <div style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.3, maxWidth: 760 }}>{VISION}</div>
        </div>
        <div>
          <div style={{ fontSize: 12, color: "#C2AFA7", marginBottom: 6 }}>Strategy horizon</div>
          <div role="radiogroup" aria-label="Strategy horizon" style={{ display: "inline-flex", gap: 4, padding: 4, background: "rgba(255,255,255,0.1)", borderRadius: 12 }}>
            {HORIZONS.map((h) => (
              <button key={h} role="radio" aria-checked={h === horizon} onClick={() => setHorizon(h)} style={{
                border: "none", cursor: "pointer", borderRadius: 9, padding: "8px 14px", fontWeight: 700, fontSize: 13,
                background: h === horizon ? "#fff" : "transparent", color: h === horizon ? T.ink : "#E3D5CE",
              }}>{h} years</button>
            ))}
          </div>
          <div style={{ fontSize: 12, color: "#E3D5CE", marginTop: 6 }}>{STRATEGY_START} to {end}, reviewed every quarter</div>
        </div>
      </section>
      <Card title={`Roadmap: ${STRATEGY_START} to ${end}`} aside="Milestones by year; each becomes goals, KPIs and actions">
        <Roadmap horizon={horizon} />
      </Card>
      <Grid min={200}>
        {GOALS.map((g) => (
          <Card key={g.id} pad={16}>
            <div style={{ fontSize: 12, color: T.muted }}>{g.perspective}</div>
            <div style={{ fontWeight: 700, color: T.ink, fontSize: 16, margin: "2px 0 10px" }}>{g.title}</div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: T.body, marginBottom: 6 }}><span>{g.measure}</span><strong>{g.actual} / {g.target}</strong></div>
            <Progress value={g.progress} color={g.progress >= 95 ? T.good : g.progress >= 85 ? T.warn : T.bad} />
          </Card>
        ))}
      </Grid>
      <Card title="Strategy map" aside="Balanced scorecard: people and process drive client and financial results">
        <div style={{ display: "grid", gap: 10 }}>
          {STRATEGY_MAP.map((row, i) => (
            <div key={row.row} style={{ display: "grid", gridTemplateColumns: "110px 1fr", gap: 12, alignItems: "center" }}>
              <div style={{ fontWeight: 700, color: T.ink, fontSize: 13 }}>{row.row}</div>
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${row.items.length}, 1fr)`, gap: 10, padding: "10px", background: i % 2 ? "#FBF7F2" : "#fff", border: `1px solid ${T.line}`, borderRadius: 12 }}>
                {row.items.map((x) => <div key={x} style={{ background: "#fff", border: `1px solid ${T.line}`, borderRadius: 10, padding: "10px 12px", fontSize: 13, color: T.ink, textAlign: "center" }}>{x}</div>)}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

const OPMODEL_VIEWS = [
  { id: "chain", label: "Value chain" },
  { id: "structure", label: "Site structure" },
  { id: "org", label: "Org chart" },
  { id: "fleet", label: "Fleet, people and systems" },
];

export function ViewSwitch({ views, active, onPick }) {
  return (
    <div role="tablist" aria-label="Views" style={{ display: "inline-flex", gap: 4, padding: 4, background: "#F5EFE8", borderRadius: 12, flexWrap: "wrap" }}>
      {views.map((v) => {
        const on = v.id === active;
        return (
          <button key={v.id} role="tab" aria-selected={on} onClick={() => onPick(v.id)} style={{
            border: "none", cursor: "pointer", borderRadius: 9, padding: "7px 14px", fontSize: 13, fontWeight: 600,
            background: on ? T.shale : "transparent", color: on ? "#fff" : T.body,
          }}>{v.label}</button>
        );
      })}
    </div>
  );
}

export function OperatingModelPage({ go }) {
  const [view, setView] = useState("chain");
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Strategy & Execution: Operating Model", "/Strategy"], ["Operating structure", "/digital-twin/setup/guide"], ["Asset setup", "/digital-twin/setup/asset-setup"], ["Team setup", "/digital-twin/setup/shifts"], ["Operational data sources", "/digital-twin/setup/imports"]]} />
      <ViewSwitch views={OPMODEL_VIEWS} active={view} onPick={setView} />
      {view === "chain" && <Card title="The whole operation" aside="Core activities and the modules that support them"><ValueChainMap go={go} /></Card>}
      {view === "structure" && <Card title="Site structure" aside="Company, sites, pits and areas"><DiagramTree initial={STRUCTURE_NODES} note="Change the structure under Setup, Company and sites." /></Card>}
      {view === "org" && <Card title="Org chart" aside="Who leads each module, with crews and teams"><DiagramTree initial={ORG_NODES} note="Change reporting lines under Setup, People and roles." /></Card>}
      {view === "fleet" && <FleetAndSystems />}
    </div>
  );
}

function FleetAndSystems() {
  const total = FLEET.reduce((n, f) => n + f.count, 0), owned = FLEET.reduce((n, f) => n + f.owned, 0);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Card title="How we create value" aside="From contract to cash">
        <div style={{ display: "flex", alignItems: "stretch", gap: 0, overflowX: "auto" }}>
          {VALUE_CHAIN.map((v, i) => (
            <div key={v} style={{ flex: "1 0 150px", background: i === 3 ? T.hivis : T.shale, color: i === 3 ? T.ink : "#fff", padding: "16px 22px 16px 28px", fontWeight: 700, fontSize: 14,
              clipPath: i === 0 ? "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)" : "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%, 14px 50%)", marginLeft: i ? -6 : 0 }}>{v}</div>
          ))}
        </div>
        <Note>Load and haul is the core activity: most of the people, fleet and cost sit there.</Note>
      </Card>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)", gap: 16 }}>
        <Card title="Fleet" aside={`${total} machines · ${owned} owned, ${total - owned} leased`}>
          <Grid min={150} gap={10}>
            {FLEET.map((f) => (
              <div key={f.group} style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 12 }}>
                <span style={{ width: 36, height: 36, borderRadius: 10, background: T.hivisSoft, display: "grid", placeItems: "center", marginBottom: 8 }}><Icon name={f.icon} size={19} color={T.ink} /></span>
                <div style={{ fontSize: 26, fontWeight: 700, color: T.ink }}>{f.count}</div>
                <div style={{ fontSize: 12, color: T.body }}>{f.group}</div>
                <div style={{ display: "flex", height: 6, borderRadius: 9, overflow: "hidden", marginTop: 8 }}>
                  <div style={{ width: `${(f.owned / f.count) * 100}%`, background: T.shale }} /><div style={{ flex: 1, background: T.hivis }} />
                </div>
                <div style={{ fontSize: 11, color: T.muted, marginTop: 4 }}>{f.owned} owned · {f.leased} leased</div>
              </div>
            ))}
          </Grid>
        </Card>
        <Card title="People by module" aside="154 people">
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={PEOPLE_BY_MODULE.map((p) => ({ ...p, label: moduleById(p.module).label }))} layout="vertical" margin={{ left: 10, right: 20 }}>
              <XAxis type="number" hide /><YAxis type="category" dataKey="label" width={90} {...axis} />
              <Tooltip {...chartTip} />
              <Bar dataKey="count" name="People" radius={[0, 6, 6, 0]} barSize={16}>
                {PEOPLE_BY_MODULE.map((p) => <Cell key={p.module} fill={moduleById(p.module).color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
      <Card title="Systems register" aside="Where each piece of data comes from">
        <Table>
          <thead><tr>{["Data", "Source", "How it arrives"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{SYSTEMS.map((s) => (
            <tr key={s.area}><td style={{ ...td, color: T.ink, fontWeight: 600 }}>{s.area}</td><td style={td}>{s.system}</td>
              <td style={td}><Pill color={s.mode === "Automatic" ? T.good : s.mode === "Import" ? T.shale : T.warn} bg={s.mode === "Automatic" ? T.goodSoft : s.mode === "Import" ? "#EFE8E2" : T.warnSoft}>{s.mode}</Pill></td></tr>
          ))}</tbody>
        </Table>
        <Note>Where there is no system, the MOS gives a simple capture screen or template, so every number still has a source and an owner.</Note>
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
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Overall Company Health", "/overall-company-health"]]} />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(260px, 1fr) minmax(0, 2fr)", gap: 16 }}>
        <Card title="Company health">
          <div style={{ display: "grid", placeItems: "center" }}><ScoreGauge score={HEALTH.score} baseline={HEALTH.baseline} /></div>
          <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
            <Pill color={T.warn} bg={T.warnSoft}>{HEALTH.band}</Pill>
            <Pill>Coverage {HEALTH.coverage}%</Pill>
            <Pill>Confidence: {HEALTH.confidence}</Pill>
          </div>
          <Note>Up 11 points since the baseline in July. Coverage shows how much of the score comes from measured data rather than self-assessment.</Note>
        </Card>
        <Card title="Health by area" aside="75 and above is healthy, below 50 is at risk">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={HEALTH.areas} margin={{ top: 10, right: 10, left: -20 }}>
              <CartesianGrid vertical={false} stroke={T.line} />
              <XAxis dataKey="area" {...axis} /><YAxis domain={[0, 100]} {...axis} />
              <Tooltip {...chartTip} />
              <Bar dataKey="score" name="Score" radius={[6, 6, 0, 0]} barSize={34}>
                {HEALTH.areas.map((a) => <Cell key={a.area} fill={a.score >= 75 ? T.good : a.score >= 50 ? T.warn : T.bad} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
      <Card title="Health over time">
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={HEALTH.trend} margin={{ top: 10, right: 10, left: -20 }}>
            <defs><linearGradient id="mosHealth" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={T.good} stopOpacity="0.35" /><stop offset="1" stopColor={T.good} stopOpacity="0" /></linearGradient></defs>
            <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="m" {...axis} /><YAxis domain={[40, 100]} {...axis} />
            <Tooltip {...chartTip} /><Area dataKey="s" name="Score" stroke={T.good} strokeWidth={2.5} fill="url(#mosHealth)" />
          </AreaChart>
        </ResponsiveContainer>
      </Card>
    </div>
  );
}

export function RiskPage({ mod, go }) {
  const risks = forMod(RISKS, mod);
  const cellColor = (l, i) => { const s = l * i; return s >= 15 ? "#E9A39A" : s >= 8 ? "#F6D49B" : "#CFE6D8"; };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Strategy & Execution: Strategic Risk Control", "/Strategy"]]} />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(300px, 1fr) minmax(0, 1.3fr)", gap: 16 }}>
        <Card title="Risk heat map" aside="Likelihood × impact">
          <div style={{ display: "grid", gridTemplateColumns: "24px repeat(5, 1fr)", gap: 4 }}>
            {[5, 4, 3, 2, 1].map((l) => (
              <React.Fragment key={l}>
                <div style={{ fontSize: 11, color: T.muted, display: "grid", placeItems: "center" }}>{l}</div>
                {[1, 2, 3, 4, 5].map((i) => {
                  const here = risks.filter((r) => r.likelihood === l && r.impact === i);
                  return (
                    <div key={i} style={{ aspectRatio: "1", background: cellColor(l, i), borderRadius: 8, display: "flex", flexWrap: "wrap", alignContent: "center", justifyContent: "center", gap: 3, padding: 3 }}>
                      {here.map((r) => <span key={r.id} title={r.title} style={{ background: T.ink, color: "#fff", fontSize: 10, fontWeight: 700, borderRadius: 6, padding: "2px 5px" }}>{r.id}</span>)}
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
            <div />
            {[1, 2, 3, 4, 5].map((i) => <div key={i} style={{ fontSize: 11, color: T.muted, textAlign: "center" }}>{i}</div>)}
          </div>
          <Note>Rows: likelihood, from rare (1) to almost certain (5). Columns: impact, from minor (1) to severe (5).</Note>
        </Card>
        <Card title="Top risks" aside={`${risks.length} risks`}>
          <Table>
            <thead><tr>{["", "Risk", "Rating", "Owner", "Trend"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{[...risks].sort((a, b) => b.likelihood * b.impact - a.likelihood * a.impact).map((r) => {
              const s = r.likelihood * r.impact;
              return (
                <tr key={r.id}>
                  <td style={{ ...td, fontWeight: 700, color: T.ink }}>{r.id}</td>
                  <td style={{ ...td, color: T.ink }}>{r.title}<div style={{ marginTop: 4 }}><ModuleTag module={moduleById(r.module)} /></div></td>
                  <td style={td}><Pill color={s >= 15 ? T.bad : s >= 8 ? T.warn : T.good} bg={s >= 15 ? T.badSoft : s >= 8 ? T.warnSoft : T.goodSoft}>{s}</Pill></td>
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
            <Bar dataKey="contract" name="Contract" fill="#DED6CF" radius={[6, 6, 0, 0]} barSize={22} />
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
  const cell = { running: [T.goodSoft, T.good, "Running"], down: [T.badSoft, T.bad, "In workshop"], gap: [T.warnSoft, T.warn, "No operator"], service: ["#EFE8E2", T.shale, "Service booked"] };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Team setup: shifts", "/digital-twin/setup/shifts"], ["Governance Calendar", "/governance-calendar"]]} />
      <Card title="This week's plan" aside="Thousand tonnes per day · ✦ blast day">
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={WEEK_PLAN.map((d) => ({ ...d, day: d.blasts ? `${d.day} ✦` : d.day }))} margin={{ top: 10, right: 10, left: -20 }}>
            <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="day" {...axis} /><YAxis {...axis} />
            <Tooltip {...chartTip} /><Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="coal" name="Coal" stackId="a" fill={T.shale} barSize={30} />
            <Bar dataKey="waste" name="Waste" stackId="a" fill="#BFB4AC" radius={[6, 6, 0, 0]} barSize={30} />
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
  const colors = { productive: T.good, operational: "#8D6E63", engineering: T.bad, standby: "#D3CBC5" };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Downtime", "/digital-twin/operations/downtime"], ["Delivery", "/digital-twin/operations/delivery"], ["Safety", "/digital-twin/operations/safety"], ["Supply chain", "/digital-twin/operations/supply-chain"]]} />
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
  const actions = forMod(ACTIONS, mod);
  const pack = KPIS.filter((k) => !mod || k.module === mod.id);
  const inputs = pack.filter((k) => k.kind === "input").length, outputs = pack.length - inputs;
  const redWithoutAction = pack.filter((k) => statusOfKpi(k) === "red" && !ACTIONS.some((a) => a.module === k.module && a.status !== "done")).length;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Governance Calendar", "/governance-calendar"], ["Integrated Actions", "/raps-actions"], ["RAPs overview", "/raps-overview"]]} />
      <Card title="Tiered RAPs" aside="Each tier feeds the one above"><TierTable rows={mod ? TIERS.filter((t) => t.module === mod.id || t.module === null) : TIERS} go={go} /></Card>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(260px, 1fr) minmax(0, 2fr)", gap: 16 }}>
        <Card title="RAP pack check" aside="Weekly contract RAP">
          {[
            ["KPIs balanced", `${inputs} input, ${outputs} output`, inputs >= 2 && outputs >= 2],
            ["Every red KPI has an action", redWithoutAction ? `${redWithoutAction} without` : "Yes", !redWithoutAction],
            ["Actions start with a checkable verb", "6 of 7", false],
            ["Pack sent 24 hours before", "Yes", true],
          ].map(([label, value, ok]) => (
            <div key={label} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "10px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}>
              <span style={{ display: "flex", alignItems: "center", gap: 8, color: T.ink }}><StatusDot status={ok ? "green" : "amber"} /> {label}</span>
              <span style={{ color: T.body, fontWeight: 600 }}>{value}</span>
            </div>
          ))}
          <Note>The MOS checks the pack before the meeting so the time is spent on decisions.</Note>
        </Card>
        <Card title="Action register" aside="Closes only with evidence">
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
    </div>
  );
}

export function ReportPage({ go }) {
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
      <Card title="Tonnes: plan versus actual" aside="Thousand tonnes per week">
        <ResponsiveContainer width="100%" height={250}>
          <ComposedChart data={WEEKLY_TONNES} margin={{ top: 10, right: 10, left: -10 }}>
            <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="w" {...axis} /><YAxis domain={[170, 200]} {...axis} />
            <Tooltip {...chartTip} /><Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="actual" name="Actual" radius={[6, 6, 0, 0]} barSize={26}>
              {WEEKLY_TONNES.map((w) => <Cell key={w.w} fill={w.actual >= w.plan ? T.good : w.actual >= w.plan * 0.95 ? T.warn : T.bad} />)}
            </Bar>
            <Line dataKey="plan" name="Plan" stroke={T.ink} strokeDasharray="5 4" strokeWidth={2} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </Card>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 16 }}>
        <Card title="Downtime Pareto" aside="Last 4 weeks, hours">
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={pareto} margin={{ top: 10, right: 0, left: -20, bottom: 30 }}>
              <CartesianGrid vertical={false} stroke={T.line} />
              <XAxis dataKey="code" {...axis} interval={0} angle={-30} textAnchor="end" height={50} />
              <YAxis yAxisId="h" {...axis} /><YAxis yAxisId="p" orientation="right" domain={[0, 100]} {...axis} unit="%" />
              <Tooltip {...chartTip} />
              <Bar yAxisId="h" dataKey="hours" name="Hours" radius={[6, 6, 0, 0]} barSize={24}>
                {pareto.map((d) => <Cell key={d.code} fill={d.owner === "Contractor" ? T.shale : d.owner === "Client" ? "#A1887F" : "#DED6CF"} />)}
              </Bar>
              <Line yAxisId="p" dataKey="cumulative" name="Cumulative %" stroke={T.bad} strokeWidth={2} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
          <div style={{ display: "flex", gap: 12, fontSize: 12, color: T.muted, flexWrap: "wrap" }}>
            <span><span style={{ display: "inline-block", width: 10, height: 10, background: T.shale, borderRadius: 2 }} /> Contractor</span>
            <span><span style={{ display: "inline-block", width: 10, height: 10, background: "#A1887F", borderRadius: 2 }} /> Client (claimable)</span>
            <span><span style={{ display: "inline-block", width: 10, height: 10, background: "#DED6CF", borderRadius: 2 }} /> Force majeure</span>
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
export function ImprovementPage({ mod, go }) {
  const ideas = forMod(IDEAS, mod);
  const tracks = ["Opex", "Capex", "Growth", "Management processes"];
  const byTrack = tracks.map((t) => ({ track: t, value: ideas.filter((i) => i.track === t).reduce((n, i) => n + i.value, 0) / 1e6 }));
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Grid min={220}>
        {tracks.map((t) => {
          const list = ideas.filter((i) => i.track === t);
          return (
            <Card key={t} pad={16}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: T.muted, fontSize: 12 }}><Lightbulb size={15} aria-hidden="true" /> {t}</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: T.ink, marginTop: 4 }}>{rands(list.reduce((n, i) => n + i.value, 0) || 0)}</div>
              <div style={{ fontSize: 12, color: T.body }}>{list.length} ideas a year of value</div>
            </Card>
          );
        })}
      </Grid>
      <Card title="Ideas pipeline" aside="From raised to proven">
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${IDEA_STAGES.length}, minmax(200px, 1fr))`, gap: 12, overflowX: "auto" }}>
          {IDEA_STAGES.map((stage) => (
            <div key={stage} style={{ background: "#FBF7F2", borderRadius: 12, padding: 10, minHeight: 160 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, color: T.ink, fontSize: 13, margin: "2px 4px 10px" }}>
                {stage} <span style={{ color: T.muted, fontWeight: 600 }}>{ideas.filter((i) => i.stage === stage).length}</span>
              </div>
              {ideas.filter((i) => i.stage === stage).map((i) => (
                <div key={i.id} style={{ background: "#fff", border: `1px solid ${T.line}`, borderRadius: 10, padding: 10, marginBottom: 8 }}>
                  <div style={{ fontSize: 13, color: T.ink, lineHeight: 1.4 }}>{i.title}</div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8, gap: 6, flexWrap: "wrap" }}>
                    <ModuleTag module={moduleById(i.module)} />
                    {i.value > 0 && <strong style={{ fontSize: 12, color: T.good }}>{rands(i.value)}/yr</strong>}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </Card>
      <Card title="Value by track" aside="R million per year">
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={byTrack} margin={{ top: 10, right: 10, left: -20 }}>
            <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="track" {...axis} /><YAxis {...axis} />
            <Tooltip {...chartTip} formatter={(v) => [`R${v.toFixed(2)}m`, "Value"]} />
            <Bar dataKey="value" fill={T.hivis} radius={[6, 6, 0, 0]} barSize={46} />
          </BarChart>
        </ResponsiveContainer>
        <Note>Ideas come from anywhere: RAP lowlights, downtime causes, red KPIs or a suggestion on the shift.</Note>
      </Card>
      <div style={{ fontSize: 12, color: T.muted }}><button onClick={() => go("/mos/review")} style={{ border: "none", background: "none", color: T.shale, cursor: "pointer", padding: 0, fontWeight: 600 }}>See the RAP actions these ideas came from</button></div>
    </div>
  );
}

// ─── Academy ──────────────────────────────────────────────────────────────────
export function AcademyPage({ mod }) {
  const people = forMod(TRAINING, mod);
  const dot = { done: [T.good, "Done"], progress: [T.hivis, "In progress"], none: ["#DED6CF", "Not started"] };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Card title="MOS skills by person" aside="What each role needs to run the MOS well">
        <Table>
          <thead><tr><th style={th}>Person</th>{COURSES.map((c) => <th key={c} style={{ ...th, textAlign: "center", whiteSpace: "normal", minWidth: 90 }}>{c}</th>)}</tr></thead>
          <tbody>{people.map((p) => (
            <tr key={p.name}>
              <td style={td}><div style={{ fontWeight: 600, color: T.ink }}>{p.name}</div><div style={{ fontSize: 12, color: T.muted }}>{p.role}</div></td>
              {p.status.map((s, i) => (
                <td key={i} style={{ ...td, textAlign: "center" }}>
                  <span title={dot[s][1]} style={{ display: "inline-block", width: 16, height: 16, borderRadius: "50%", background: dot[s][0], border: s === "progress" ? `3px solid ${T.hivisSoft}` : "none" }} />
                </td>
              ))}
            </tr>
          ))}</tbody>
        </Table>
        <div style={{ display: "flex", gap: 14, fontSize: 12, color: T.muted, marginTop: 10, flexWrap: "wrap" }}>
          {Object.values(dot).map(([c, l]) => <span key={l} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: "50%", background: c }} /> {l}</span>)}
        </div>
      </Card>
      <Card title="Development plans" aside="Linked to how each person performs in the RAPs">
        <Grid min={240}>
          {IDPS.map((p) => (
            <div key={p.name} style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ width: 38, height: 38, borderRadius: "50%", background: T.shale, color: "#fff", display: "grid", placeItems: "center", fontWeight: 700, fontSize: 13 }}>{p.name.split(" ").map((x) => x[0]).join("")}</span>
                <div><div style={{ fontWeight: 700, color: T.ink }}>{p.name}</div><div style={{ fontSize: 12, color: T.muted }}>{p.role}</div></div>
              </div>
              <div style={{ fontSize: 13, color: T.body, margin: "12px 0 8px" }}>{p.goal}</div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: T.muted, marginBottom: 4 }}><span>Plan progress</span><span>{p.progress}%</span></div>
              <Progress value={p.progress} color={T.shale} />
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: T.muted, margin: "10px 0 4px" }}><span>RAP performance</span><span>{p.rapScore}</span></div>
              <Progress value={p.rapScore} color={p.rapScore >= 75 ? T.good : p.rapScore >= 60 ? T.warn : T.bad} />
            </div>
          ))}
        </Grid>
        <Note>RAP performance comes from actions closed on time with evidence, attendance and KPI results in the person's area.</Note>
      </Card>
    </div>
  );
}

export const PAGES = {
  "/mos": Overview,
  "/mos/strategy": StrategyPage,
  "/mos/operating-model": OperatingModelPage,
  "/mos/strategy-execution": StrategyExecutionPage,
  "/mos/health": HealthPage,
  "/mos/risk": RiskPage,
  "/mos/forecast": ForecastPage,
  "/mos/plan": PlanPage,
  "/mos/execute": ExecutePage,
  "/mos/review": ReviewPage,
  "/mos/report": ReportPage,
  "/mos/improvement": ImprovementPage,
  "/mos/academy": AcademyPage,
};

/**
 * MOS ERP preview pages. Each page takes { mod, go }: mod is the module being viewed
 * (null for the whole company), go navigates within the preview.
 */
import React, { useContext, useState } from "react";
import { EditableCard, useSession } from "./setupEdit";
import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, ComposedChart, Line, Legend } from "recharts";
import { ResponsiveContainer } from "./chartKit";
import { Sparkles, RefreshCw, Flag, Target } from "lucide-react";
import { useSectionLabel } from "./orgWords";
import { KpiChooser } from "./kpiCascade";
import { Home } from "./home";
import {
  T, Card, Grid, KpiCard, StatusDot, Pill, ModuleTag, Progress, ScoreGauge, Icon, STATUS,
  BuildsOn, th, td, fmt, statusOfKpi, ViewSwitch, Banner,
} from "./ui";
import {
  MODULES, moduleById, BUCKETS, HEALTH, RISKS, RISK_AREAS, FORECAST, CAPACITY, WEEK_PLAN, LINEUP, TIME_MODEL, ACTIONS, KPIS,
  COMPANY_KPI_IDS, HEALTH_CATS, DIAGNOSTIC, WEEKLY_TONNES, DOWNTIME_PARETO, MARGIN_BRIDGE, ALERTS, ATTENDANCE, MONTHLY_MARGIN,
} from "./data";
import { ValueChainMap } from "./views";
import { AlertList, HandoffMap, TierTable } from "./parts";
import ModuleOverview from "./modules";
import ImprovementPage from "./ideas";
import AcademyPage from "./academy";
import StartHerePage from "./guides";
import OperatingModelPage from "./opmodel";
import { PeriodBar, usePeriod, PlanActualChart, compareLabel } from "./period";
import { EmployeeRegister } from "./people";
import DiagnosticPage from "./diagnostic";
import AtAGlance, { HealthScorecard } from "./overview";
import { HealthOverTime } from "./healthTime";
import { ScopeContext } from "./drill";
import { karooHealth } from "./karoo";
import { ExecuteWorkspace } from "./execute";
import { StrategyPage, StrategyExecutionPage } from "./strategy";
import { FunctionStageSummary, ForecastHorizon } from "./stages";
import { ReportDashboards, ExportBar, FunctionKpiTargets, PlanKpiMap, useKpiSource } from "./report";
import DrillChart from "./drill";
import { FundabilityPage, PassportPage } from "./readiness";
import { ComViewChips, ComShow, CommercialForecast, CommercialPlan } from "./commercialMos";
import { SupplyViewChips } from "./supply";
import { FnShow } from "./fnView";
import { DowntimeRegister, ContractCases, ProductionDemand, EngineeringCapacity, MaintenanceWindows, ConstructionWork, PlantRun } from "./opsMos";
import { KpiTrace, DailyRapRoom, Reconciliation, AsAtReplay, ActionAcrossMeetings } from "./acceptance";
import { HaulageReplay, HaulageRecon } from "./haulage";
import { MeetingScreens } from "./meetings";
import { useMeetings } from "./company";
import { forFunction, onCalendar } from "./meetingList";
import KpiSetupPage from "./kpiSetup";
import { MeetingsSetupPage, BenchmarksPage, ASSET_FUNCTIONS, useCompany } from "./setup";
import { ActionsPage } from "./actions";
import { CashForecast, FinanceCommitments } from "./finance";
import { ObligationsRegister, LegalRequests, GovernanceRegisters, DecisionsComingUp } from "./legal";
import { EsgCommitments, Grievances, Demographics, EsgGovernanceMeasures } from "./esg";
import { DeviceRegister, JoinersLeavers, ShiftDataAndRooms } from "./it";
import { PeopleForecast, CoverageSchedule, CoverageToday } from "./people";
import { SafetyForecast, IncidentRegister, SafetyReadiness, RateBasis, SafetyPlan } from "./safety";
import { WorkQueue } from "./workQueue";
import { ReportPacks } from "./reportPacks";
import { PlanCascade, PlannedEfficiency, UnitEconomics, ShiftProductivity } from "./efficiency";
import SharedCalendar from "../../calendar/SharedCalendar";
import { SAMPLE_COS, sampleHealth } from "./sample";
import { CaptureSignOff } from "./accessPages";

const kpi = (id) => KPIS.find((k) => k.id === id);
const chartTip = { contentStyle: { borderRadius: 10, border: `1px solid ${T.line}`, fontSize: 12 }, cursor: { fill: "rgba(62,39,35,0.04)" } };
const axis = { tick: { fontSize: 11, fill: T.muted }, axisLine: false, tickLine: false };
const Table = ({ children }) => <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse" }}>{children}</table></div>;
const Note = ({ children }) => <div style={{ fontSize: 12, color: T.muted, marginTop: 10, lineHeight: 1.5 }}>{children}</div>;

// ─── Overview ─────────────────────────────────────────────────────────────────
const CHAIN = [
  { bucket: "strategy", to: "/mos/strategy", say: "Sets the goals" },
  { bucket: "overview", label: "Health and risk", to: "/mos/health", say: "Shows where we stand" },
  { bucket: "mos", to: "/mos/forecast", say: "Runs the rhythm" },
  { bucket: "improvement", to: "/mos/improvement", say: "Fixes what the RAPs find" },
  { bucket: "academy", to: "/mos/academy", say: "Builds the skills" },
];
const RHYTHM = [
  { label: "Forecast", to: "/mos/forecast" }, { label: "Plan", to: "/mos/plan" }, { label: "Execute", to: "/mos/execute" },
  { label: "Report", to: "/mos/report" }, { label: "Review", to: "/mos/review" },
];

function MosWheel({ go }) {
  const size = 260, c = size / 2, r = 92;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width="100%" style={{ maxWidth: 280 }} role="img" aria-label="The weekly rhythm: forecast, plan, execute, report, review, repeat">
      <circle cx={c} cy={c} r={r} fill="none" stroke={T.line} strokeWidth="18" />
      <circle cx={c} cy={c} r={r} fill="none" stroke={T.hivis} strokeWidth="18" strokeDasharray={`${(2 * Math.PI * r) / 5 - 6} 6`} transform={`rotate(-90 ${c} ${c})`} opacity="0.95" />
      <circle cx={c} cy={c} r="54" fill={T.shale} />
      <text x={c} y={c - 4} textAnchor="middle" fontSize="20" fontWeight="700" fill="#fff">Run</text>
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

export function Overview({ mod, go, initial }) {
  const sectionLabel = useSectionLabel();
  if (mod) return <ModuleOverview mod={mod} go={go} />;
  const alerts = ALERTS;
  const howItRuns = (
    <div style={{ display: "grid", gap: 16 }}>
      <Card title="How the organisation runs" aside="Click any part to open it">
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
                      <span style={{ display: "block", fontWeight: 700, color: T.ink, fontSize: 15 }}>{step.label || sectionLabel(b)}</span>
                      <span style={{ display: "block", fontSize: 12, color: T.body }}>{step.label ? "How healthy are we, and what could knock us off course?" : b.question}</span>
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

      <Card title="The whole operation" aside="From plan to customer, with the modules that support every stage">
        <ValueChainMap go={go} />
      </Card>

    </div>
  );
  const byFunction = (
    <div style={{ display: "grid", gap: 16 }}>
      <Grid min={240}>{COMPANY_KPI_IDS.map((id) => <KpiCard key={id} k={kpi(id)} />)}</Grid>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)", gap: 16 }}>
        <Card title="Functions" aside="Each runs the same weekly rhythm; select one to open it">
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
  return <Home go={go} startOpen={!!initial}><AtAGlance go={go} byFunction={byFunction} howItRuns={howItRuns} healthNow={<HealthPage go={go} />} initial={initial} /></Home>;
}

function Insights() {
  const items = [
    { icon: Sparkles, text: "HT-07 hydraulic failures cost 46 hours in 4 weeks. Similar trucks on a hose-check routine lost 70% less time.", act: "Suggest a trial: idea I-34" },
    { icon: Target, text: "Tonnes miss tracks night-shift operator gaps on 3 of the last 4 misses.", act: "Raise with People at the weekly RAP" },
    { icon: Flag, text: "Fuel cost is up 9% since the rate review. Margin impact so far: 0.6 points.", act: "Prepare a rate adjustment claim" },
  ];
  return (
    <section style={{ background: T.shale, color: "#fff", borderRadius: 14, padding: 18 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, marginBottom: 12 }}><Sparkles size={17} color={T.hivis} aria-hidden="true" /> Growth Suite insights</div>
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





// ─── Health and risk bucket ───────────────────────────────────────────────────
export function HealthPage({ go }) {
  const [area, setArea] = useState(null);
  const sc = useContext(ScopeContext);
  const kh = sc?.register === "karoo" ? karooHealth(sc, HEALTH_CATS) : SAMPLE_COS[sc?.register] ? sampleHealth(sc.register, sc, HEALTH_CATS) : null;
  const CATS = kh ? kh.cats : HEALTH_CATS;
  const hc = area ? CATS.find((c) => c.area === area) : null;
  const score = hc ? hc.now : kh ? kh.score : HEALTH.score, base = hc ? hc.base : kh ? kh.baseline : HEALTH.baseline;
  const areas = CATS.filter((c) => c.now != null);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Overall Company Health", "/overall-company-health"]]} />
      <div role="tablist" aria-label="Health for" style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: T.muted, marginRight: 4 }}>Show health for</span>
        {[null, ...areas.map((c) => c.area)].map((a) => {
          const m = a ? moduleById(CATS.find((c) => c.area === a).module) : null; const on = area === a;
          return <button key={a || "all"} role="tab" aria-selected={on} onClick={() => setArea(a)} style={{ border: `1px solid ${on ? (m ? m.color : T.shale) : T.line}`, background: on ? (m ? m.color : T.shale) : "#fff", color: on ? "#fff" : T.ink, borderRadius: 999, padding: "5px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{a || "Whole company"}</button>;
        })}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(250px, 0.8fr) minmax(0, 2.2fr)", gap: 16, alignItems: "stretch" }}>
        <Card title={hc ? `${hc.area} health` : kh ? `${sc.label.replace(/: all (divisions|sites)$/, "")} health` : "Company health"}>
          <div style={{ display: "grid", placeItems: "center" }}><ScoreGauge score={score} baseline={base} /></div>
          <div style={{ display: "flex", justifyContent: "center", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
            <Pill color={score >= 75 ? T.good : T.warn} bg={score >= 75 ? T.goodSoft : T.warnSoft}>{score >= 75 ? "Healthy" : score >= 50 ? "Watch" : "At risk"}</Pill>
            <Pill color={T.good} bg={T.goodSoft}>+{score - base} since baseline</Pill>
            {hc ? <Pill>Risk: {hc.risk}</Pill> : <><Pill>Coverage {HEALTH.coverage}%</Pill><Pill>Confidence: {HEALTH.confidence}</Pill></>}
          </div>
          <Note>{hc ? hc.why : <>The baseline comes from the BIG diagnostic frozen on {DIAGNOSTIC.frozen}. Coverage shows how much of the score is measured rather than self-assessed.</>}{" "}
            <button onClick={() => go("/mos/diagnostic", hc ? hc.module : undefined)} style={{ border: "none", background: "none", padding: 0, color: T.brand, fontWeight: 600, cursor: "pointer", fontSize: 12, textDecoration: "underline" }}>Open the diagnostic</button></Note>
        </Card>
        <HealthOverTime key={area || "all"} breakdown={false} compact area={area} offset={kh ? (hc ? hc.now - (HEALTH_CATS.find((c) => c.area === area)?.now ?? hc.now) : kh.score - HEALTH.score) : 0} />
      </div>
      <Card title="Health by department, with risk" aside="Hollow circle: baseline. Filled: now. Green ring: target. Select a row for detail; it also filters the charts above.">
        <HealthScorecard compact onPick={setArea} picked={area} cats={kh ? kh.cats : undefined} />
      </Card>
    </div>
  );
}

// Risks suggested by RAPs and KPI trends, waiting to be accepted into the register.
const RISK_SUGGESTIONS = [
  { title: "Haul truck availability below plan for 4 weeks running", area: "engineering", module: "engineering", likelihood: 4, impact: 3, owner: "Engineering manager", from: "KPI trend: haul truck availability" },
  { title: "One fuel supplier and no backup contract", area: "supply", module: "supply", likelihood: 2, impact: 5, owner: "Stores officer", from: "Raised at the weekly contract RAP (A-114)" },
];
// Risk types carried over from the old Growth Suite's Strategic Risk Control.
const RISK_TYPES = ["Strategic", "Market", "Financial", "Operational", "People", "Compliance", "Reputational", "Technology"];
const TYPE_GUESS = [[/demand|market|customer|competit/i, "Market"], [/interest|rand|fuel price|cost|cash/i, "Financial"], [/licence|charter|compliance|permit|law/i, "Compliance"], [/community|unrest|reputation/i, "Reputational"], [/ransom|cyber|system|data/i, "Technology"], [/operator|staff|skill|people|wage/i, "People"], [/truck|fail|rain|delivery|injur|road|shortage/i, "Operational"]];
const typeOf = (r) => r.type || (TYPE_GUESS.find(([re]) => re.test(r.title)) || [null, "Strategic"])[1];

export function RiskPage({ mod, go }) {
  const [area, setArea] = useState("all");
  const [rtype, setRtype] = useState("all");
  const [all, setAll] = useSession("risk:register", () => RISKS.map((r) => ({ ...r, controls: r.controls || "", review: r.review || "" })));
  const [sugg, setSugg] = useSession("risk:suggestions", RISK_SUGGESTIONS);
  const [msg, setMsg] = useState("");
  const RISKS_ = all.map((r) => ({ ...r, likelihood: Number(r.likelihood) || 1, impact: Number(r.impact) || 1 }));
  const base = mod ? RISKS_.filter((r) => r.module === mod.id || r.area === "business") : RISKS_;
  const risks = (area === "all" ? base : base.filter((r) => r.area === area)).map((r) => ({ ...r, type: typeOf(r) })).filter((r) => rtype === "all" || r.type === rtype);
  const areaOf = (id) => RISK_AREAS.find((a) => a.id === id) || RISK_AREAS[0];
  const nextId = (a) => { const pre = a === "business" ? "B" : "R"; const n = Math.max(0, ...all.filter((x) => x.id.startsWith(pre)).map((x) => Number(x.id.slice(1)) || 0)) + 1; return `${pre}${n}`; };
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
      <label style={{ fontSize: 12, fontWeight: 700, color: T.body, display: "inline-flex", gap: 6, alignItems: "center" }}>Risk type <select aria-label="Risk type" value={rtype} onChange={(e) => setRtype(e.target.value)} style={{ border: `1px solid ${T.line}`, borderRadius: 8, padding: "5px 8px", fontSize: 13, fontFamily: "inherit" }}><option value="all">All eight types</option>{RISK_TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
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
        <EditableCard title="Risk register" aside={`${risks.length} risks`} label="risk"
          cols={[{ key: "id", label: "ID" }, { key: "title", label: "Risk", width: 220 }, { key: "type", label: "Type", options: RISK_TYPES }, { key: "area", label: "Area", options: RISK_AREAS.map((x) => x.id) }, { key: "likelihood", label: "Likelihood (1 to 5)", options: ["1", "2", "3", "4", "5"] }, { key: "impact", label: "Impact (1 to 5)", options: ["1", "2", "3", "4", "5"] }, { key: "owner", label: "Owner" }, { key: "trend", label: "Trend", options: ["up", "flat", "down"] }, { key: "controls", label: "Controls", width: 180 }, { key: "review", label: "Review date" }]}
          rows={[...risks].sort((a, b) => b.likelihood * b.impact - a.likelihood * a.impact).map((r) => ({ ...r, likelihood: String(r.likelihood), impact: String(r.impact) }))}
          setRows={(rs) => { const shown = new Set(risks.map((x) => x.id)); setAll([...all.filter((x) => !shown.has(x.id)), ...rs.map((x) => ({ ...x, id: x.id || nextId(x.area), module: x.area === "business" ? null : x.area }))]); }}
          blank={{ id: "", title: "", type: "Operational", area: mod ? mod.id : "business", likelihood: "3", impact: "3", owner: "", trend: "flat", controls: "", review: "" }}
          render={{
            id: (v, r) => <span style={{ background: areaOf(r.area).color, color: "#fff", fontWeight: 700, fontSize: 11, borderRadius: 6, padding: "3px 6px" }}>{v || "New"}</span>,
            title: (v, r) => <span style={{ color: T.ink }}>{v}{r.from && <div style={{ fontSize: 11, color: T.muted }}>From {r.from}</div>}</span>,
            area: (v) => <Pill color={areaOf(v).color} bg={`${areaOf(v).color}14`}>{areaOf(v).label}</Pill>,
            likelihood: (v, r) => { const sc = Number(r.likelihood) * Number(r.impact); return <Pill color={sc >= 15 ? T.bad : sc >= 8 ? T.warn : T.good} bg={sc >= 15 ? T.badSoft : sc >= 8 ? T.warnSoft : T.goodSoft}>{v} × {r.impact} = {sc}</Pill>; },
            impact: (v) => v,
            trend: (v) => <span style={{ color: v === "up" ? T.bad : v === "down" ? T.good : T.muted, fontWeight: 600 }}>{v === "up" ? "Rising" : v === "down" ? "Falling" : "Steady"}</span>,
            controls: (v) => <span style={{ fontSize: 12 }}>{v || "–"}</span>,
          }}
          note="Areas use their short names when editing: business, commercial, production, engineering, supply, safety, people, esg and the rest." />
      </div>
      <Card title="Suggested risks" aside="Raised in RAPs or spotted in KPI trends; accept to add to the register, or dismiss">
        {sugg.length ? sugg.map((x, i) => (
          <div key={x.title} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", padding: "7px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13, flexWrap: "wrap" }}>
            <span><strong style={{ color: T.ink }}>{x.title}</strong> <span style={{ color: T.muted }}>· {x.from} · suggested {x.likelihood} × {x.impact}</span></span>
            <span style={{ display: "flex", gap: 6 }}>
              <button onClick={() => { const id = nextId(x.area); setAll([...all, { ...x, id, trend: "up", controls: "", review: "" }]); setSugg(sugg.filter((_, j) => j !== i)); setMsg(`${id} added. Set its controls and review date.`); }} style={{ border: "none", background: T.shale, color: "#fff", borderRadius: 8, padding: "5px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Accept</button>
              <button onClick={() => setSugg(sugg.filter((_, j) => j !== i))} style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: "5px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>Dismiss</button>
            </span>
          </div>
        )) : <div style={{ fontSize: 13, color: T.muted }}>No suggestions waiting.</div>}
        {msg && <div role="status" style={{ fontSize: 12, color: T.good, fontWeight: 600, marginTop: 6 }}>{msg}</div>}
      </Card>
    </div>
  );
}

export function ForecastPage({ mod, go }) {
  const year = FORECAST.reduce((a, r) => ({ c: a.c + r.contract, f: a.f + r.forecast }), { c: 0, f: 0 });
  const reg = useKpiSource().sc.register;
  const civ = reg === "e1" || reg === "p1" || reg === "h1";
  const ops = (!mod || ["production", "engineering", "finance"].includes(mod.id)) && !civ;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Financial Performance: budget", "/FinancialPerformance"], ["Capacity readiness (digital twin)", "/digital-twin/operations"]]} />
      {mod?.id === "commercial" && <ComViewChips />}
      {mod?.id === "supply" && <SupplyViewChips />}
      {mod?.id === "finance" && <CashForecast />}
      {mod?.id === "commercial" && <CommercialForecast />}
      <FunctionStageSummary stage="forecast" mod={mod} go={go} path="/mos/forecast" />
      {mod?.id === "safety" && <SafetyForecast />}
      {mod?.id === "people" && <PeopleForecast />}
      {mod?.id === "production" && !civ && <ProductionDemand />}
      {mod?.id === "engineering" && !civ && <EngineeringCapacity />}
      {ops && (!mod || ["production", "finance"].includes(mod.id)) && <ForecastHorizon monthly={FORECAST} />}
      {!mod && <Banner title="Volume, capacity and unit economics" sub="The company forecast that every function plans against" icon="gauge" />}
      {ops && (!mod || mod.id === "finance") && <>
      <UnitEconomics />
      <Grid min={200}>
        <KpiCard k={{ label: "Contract volume, 2027", actual: Math.round(year.c * 1000), plan: Math.round(year.c * 1000), unit: "t", kind: "output", better: "up", spark: FORECAST.map((r) => r.contract) }} />
        <KpiCard k={{ label: "Forecast volume, 2027", actual: Math.round(year.f * 1000), plan: Math.round(year.c * 1000), unit: "t", kind: "output", better: "up", spark: FORECAST.map((r) => r.forecast) }} />
        <KpiCard k={{ label: "Haul truck hours short", actual: 350, plan: 0, unit: "h", kind: "input", better: "down", spark: [0, 0, 120, 200, 260, 350] }} />
      </Grid>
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
      </>}
    </div>
  );
}

/** Another function's numbers that this plan depends on, folded away until opened. */
function LinkedDrivers({ title, sub, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ border: `1px dashed ${T.line}`, borderRadius: 14, padding: 12, background: "#fff" }}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} style={{ all: "unset", cursor: "pointer", display: "flex", gap: 10, alignItems: "center", width: "100%" }}>
        <span style={{ flex: 1 }}><strong style={{ color: T.ink, fontSize: 15 }}>{title}</strong><div style={{ fontSize: 12, color: T.muted }}>{sub}</div></span>
        <span style={{ fontSize: 12, fontWeight: 800, color: T.ink, background: "#FFCCBC", borderRadius: 999, padding: "4px 12px" }}>{open ? "Hide" : "Show"}</span>
      </button>
      {open && <div style={{ display: "grid", gap: 16, marginTop: 12 }}>{children}</div>}
    </div>
  );
}

export function PlanPage({ mod, go }) {
  const reg = useKpiSource().sc.register;
  const civ = reg === "e1" || reg === "p1" || reg === "h1";
  const ops = (!mod || ["production", "engineering"].includes(mod.id)) && !civ;
  const cell = { running: [T.goodSoft, T.good, "Running"], down: [T.badSoft, T.bad, "In workshop"], gap: [T.warnSoft, T.warn, "No operator"], service: ["#EEEEEE", T.shale, "Service booked"] };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={mod?.id === "finance" ? [["Financial Performance: budget", "/FinancialPerformance"]] : [["Team setup: shifts", "/digital-twin/setup/shifts"], ["Company meetings and actions", "/calendar#company-meetings"]]} />
      {mod?.id === "commercial" && <ComViewChips />}
      {mod?.id === "supply" && <SupplyViewChips />}
      {mod?.id === "commercial" && <CommercialPlan />}
      {mod?.id === "finance" && <FinanceCommitments />}
      {mod?.id === "safety" && <SafetyPlan />}
      {mod?.id === "people" && <CoverageSchedule />}
      {mod?.id === "esg" && <EsgCommitments />}
      {mod?.id === "legal" && <DecisionsComingUp />}
      <FunctionStageSummary stage="plan" mod={mod} go={go} path="/mos/plan" />
      {!mod && <Banner title="Company plan: from the 5-year plan to the shift" sub="Volumes and efficiency, then this week's pit plan and line-up" icon="gauge" />}
      {["production", "engineering"].includes(mod?.id) && !civ && <MaintenanceWindows />}
      {(!mod || mod.id === "production") && !civ && <PlanCascade />}
      {(!mod || mod.id === "production") && !civ && <PlannedEfficiency />}
      {mod?.id === "finance" && <LinkedDrivers title="Operating drivers this plan depends on" sub="Owned by Production, Engineering, People, Supply and Safety. Shown here because they move revenue and cost."><PlanCascade /><PlannedEfficiency /></LinkedDrivers>}
      {ops && <>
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
      </>}
    </div>
  );
}

export function ExecutePage({ mod, go }) {
  const colors = { productive: T.good, operational: "#8D6E63", engineering: T.bad, standby: "#D0D0D0" };
  const reg = useKpiSource().sc.register;
  const civ = reg === "e1" || reg === "p1" || reg === "h1";
  const ops = (!mod || ["production", "engineering"].includes(mod.id)) && !civ;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      {(() => {
        const all = { downtime: ["Downtime", "/digital-twin/operations/downtime"], delivery: ["Delivery", "/digital-twin/operations/delivery"], safety: ["Safety", "/digital-twin/operations/safety"], supply: ["Supply chain", "/digital-twin/operations/supply-chain"], fin: ["Financial Performance", "/FinancialPerformance"], ppl: ["People Performance", "/People"], com: ["Commercial Performance", "/MarketingSales"] };
        const pick = { production: ["downtime", "delivery"], engineering: ["downtime"], safety: ["safety"], supply: ["supply"], finance: ["fin"], people: ["ppl"], commercial: ["com", "delivery"] };
        const items = (mod ? pick[mod.id] || [] : ["downtime", "delivery", "safety", "supply"]).map((k) => all[k]);
        return items.length ? <BuildsOn go={go} items={items} /> : null;
      })()}
      <CaptureSignOff mod={mod} go={go} />
      {mod?.id === "commercial" && <ComViewChips />}
      {mod?.id === "supply" && <SupplyViewChips />}
      {!(civ && mod?.id === "production") && <WorkQueue key={mod ? mod.id : "all"} mod={mod} />}
      {mod?.id === "people" && <CoverageToday />}
      {mod?.id === "people" && <EmployeeRegister />}
      {mod?.id === "esg" && <Grievances />}
      {mod?.id === "legal" && <LegalRequests />}
      {mod?.id === "legal" && <ObligationsRegister />}
      {mod?.id === "legal" && <GovernanceRegisters />}
      {mod?.id === "it" && <DeviceRegister />}
      {mod?.id === "it" && <JoinersLeavers />}
      {mod?.id === "it" && <ShiftDataAndRooms />}
      {mod?.id === "production" && reg === "e1" && <ConstructionWork />}
      {mod?.id === "production" && reg === "p1" && <PlantRun />}
      {mod?.id === "production" && reg === "h1" && <HaulageReplay />}
      {["production", "engineering"].includes(mod?.id) && !civ && <DowntimeRegister role={mod.id} />}
      {mod?.id === "production" && !civ && <ContractCases />}
      {mod?.id === "finance" && !civ && <ContractCases readOnly who="Finance" />}
      {mod?.id === "safety" && <IncidentRegister />}
      {mod?.id === "safety" && <SafetyReadiness />}
      {mod && !["commercial", "supply"].includes(mod.id) && !(civ && mod.id === "production") && <ExecuteWorkspace mod={mod} />}
      {mod?.id === "supply" && <FnShow fn="supply" tags={["buying", "inventory"]}><ExecuteWorkspace mod={mod} /></FnShow>}
      {mod?.id === "commercial" && <ComShow tags={["accounts"]}><ExecuteWorkspace mod={mod} /></ComShow>}
      <FunctionStageSummary stage="execute" mod={mod} go={go} path="/mos/execute" />
      {!mod && <Banner title="In the pit right now" sub="Shift productivity, machine status and where the hours went" icon="truck" />}
      {ops && <>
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
        <Note>Every hour of the shift is accounted for and has an owner: contractor, customer or force majeure. This is the time model that drives availability and utilisation.</Note>
      </Card>
      </>}
    </div>
  );
}

export function ReviewPage({ mod, go, initial = "meetings" }) {
  const [view, setView] = useState(initial);
  const meetings = useMeetings();
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <ViewSwitch views={[{ id: "meetings", label: "Meetings and calendar" }, { id: "screens", label: "Meeting screens" }, { id: "room", label: "Daily RAP room" }, { id: "actions", label: mod ? `${mod.short || mod.label} actions` : "All actions, every function" }, { id: "replay", label: "Replay a past RAP" }, { id: "setup", label: "Meeting setup" }]} active={view} onPick={setView} />
      {view === "screens" && <MeetingScreens mod={mod} go={go} />}
      {view === "room" && <DailyRapRoom />}
      {view === "replay" && <AsAtReplay />}
      {view === "meetings" && <ReviewMeetings mod={mod} go={go} />}
      {view === "actions" && <div style={{ display: "grid", gap: 16 }}>
        <Card title="Tiered RAPs" aside="Each tier feeds the one above; their actions are below"><TierTable rows={forFunction(meetings, mod)} go={go} /></Card>
        {(!mod || mod.id === "engineering") && <ActionAcrossMeetings />}
        <ActionsPage mod={mod} />
      </div>}
      {view === "setup" && <MeetingsSetupPage go={go} />}
    </div>
  );
}

function ReviewMeetings({ mod, go }) {
  const company = useCompany();
  const internal = onCalendar(useMeetings());
  const att = mod ? ATTENDANCE.filter((a) => a.module === mod.id) : ATTENDANCE;
  const avgAtt = Math.round(att.reduce((n, a) => n + a.attended, 0) / Math.max(1, att.length));
  const pack = KPIS.filter((k) => !mod || k.module === mod.id);
  const inputs = pack.filter((k) => k.kind === "input").length, outputs = pack.length - inputs;
  const redWithoutAction = pack.filter((k) => statusOfKpi(k) === "red" && !ACTIONS.some((a) => a.module === k.module && a.status !== "done")).length;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Company meetings and actions", "/calendar#company-meetings"], ["Integrated Actions", "/raps-actions"], ["RAPs overview", "/raps-overview"]]} />
      <div style={{ display: "flex", justifyContent: "flex-end" }}><button onClick={() => go && go("/calendar", undefined, true)} style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 13, fontWeight: 700, color: T.ink, cursor: "pointer" }}>Book a meeting in My Calendar</button></div>
      <SharedCalendar mod={mod} showInternal title="Calendar" sampleCompany={!!company.sample} internal={internal} />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.3fr)", gap: 16, alignItems: "start" }}>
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
          <Note>Growth Suite checks the pack before the meeting so the time is spent on decisions.</Note>
        </Card>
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
    </div>
  );
}

export function ReportPage({ mod, go }) {
  // Meeting screens live in Review and actions, with the meetings they are shown in.
  return <ReportDashboardPage mod={mod} go={go} />;
}

function ReportDashboardPage({ mod, go }) {
  const repReg = useKpiSource().sc.register;
  const [period, setPeriod] = usePeriod();
  const cmp = compareLabel(period.compare);
  let running = 0;
  const bridge = MARGIN_BRIDGE.map((s) => {
    if (s.kind === "total") { running = s.value; return { step: s.step, base: 0, value: s.value, tone: T.shale }; }
    const base = s.value < 0 ? running + s.value : running;
    running += s.value;
    return { step: s.step, base, value: Math.abs(s.value), tone: s.value < 0 ? T.bad : T.good };
  });
  const totalHours = DOWNTIME_PARETO.reduce((n, d) => n + d.hours, 0);
  let cum = 0;
  const pareto = DOWNTIME_PARETO.map((d) => { cum += d.hours; return { ...d, cumulative: Math.round((cum / totalHours) * 100) }; });
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <BuildsOn go={go} items={[["Financial Performance", "/FinancialPerformance"], ["People Performance", "/People"], ["Commercial Performance", "/MarketingSales"], ["ESG Performance", "/SocialImpact"]]} />
      {mod?.id === "commercial" && <ComViewChips />}
      {mod?.id === "supply" && <SupplyViewChips />}
      <PeriodBar period={period} onChange={setPeriod} />
      <ExportBar />
      {(!mod || mod.id === "production") && repReg === "ob" && <Reconciliation />}
      {(!mod || mod.id === "production") && repReg === "h1" && <HaulageRecon />}
      <ReportDashboards mod={mod} company={<>
      <Banner title="Company dashboard" sub="Tonnes, margin, downtime and the margin bridge" icon="grid" />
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
                {pareto.map((d) => <Cell key={d.code} fill={d.owner === "Contractor" ? T.shale : d.owner === "Customer" ? "#A1887F" : "#E0E0E0"} />)}
              </Bar>
              <Line yAxisId="p" dataKey="cumulative" name="Cumulative %" stroke={T.bad} strokeWidth={2} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
          <div style={{ display: "flex", gap: 12, fontSize: 12, color: T.muted, flexWrap: "wrap" }}>
            <span><span style={{ display: "inline-block", width: 10, height: 10, background: T.shale, borderRadius: 2 }} /> Contractor</span>
            <span><span style={{ display: "inline-block", width: 10, height: 10, background: "#A1887F", borderRadius: 2 }} /> Customer (claimable)</span>
            <span><span style={{ display: "inline-block", width: 10, height: 10, background: "#E0E0E0", borderRadius: 2 }} /> Force majeure</span>
          </div>
        </Card>
        <Card title="Margin bridge" aside="Month to date, % of revenue">
          <ResponsiveContainer width="100%" height={290}>
            <BarChart data={bridge} margin={{ top: 10, right: 10, left: -20, bottom: 30 }}>
              <CartesianGrid vertical={false} stroke={T.line} />
              <XAxis dataKey="step" {...axis} interval={0} angle={-30} textAnchor="end" height={50} /><YAxis domain={[0, 18]} {...axis} />
              <Tooltip {...chartTip} formatter={(v, n) => (n === "base" ? null : [`${v} pts`, "Change"])} />
              <Bar dataKey="base" stackId="b" fill="transparent" isAnimationActive={false} />
              <Bar dataKey="value" stackId="b" radius={[4, 4, 0, 0]} barSize={34}>{bridge.map((b) => <Cell key={b.step} fill={b.tone} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
      <Card title="Production across the group: drill down to the asset" aside="Select a bar: site, contract, equipment group, type, asset"><DrillChart metric="tonnes" /></Card>
      </>} />
      {mod?.id === "safety" && <RateBasis />}
      {mod?.id === "esg" && <Demographics />}
      {mod?.id === "esg" && <EsgGovernanceMeasures go={go} />}
      {mod && <ReportPacks key={mod.id} mod={mod} />}
    </div>
  );
}

// ─── Continuous improvement ───────────────────────────────────────────────────

// ─── Academy ──────────────────────────────────────────────────────────────────

function KpisPage({ go, mod }) {
  return (
    <KpiChooser go={go} mod={mod}>
      {(!mod || ["production", "engineering"].includes(mod.id)) && <KpiTrace />}
      <PlanKpiMap mod={mod} />
      {mod && <FunctionKpiTargets key={`targets-${mod.id}`} mod={mod} />}
      <KpiSetupPage key={`setup-${mod ? mod.id : "all"}`} go={go} mod={mod} />
      <Banner title={mod ? `Benchmarks on ${mod.label} KPIs` : "Benchmarks on your KPIs"} sub={`${!mod || ASSET_FUNCTIONS.includes(mod.id) ? "OEM figures come from the asset register; y" : "Y"}our bests are calculated from history; market figures come from peers`} icon="gauge" />
      <BenchmarksPage mod={mod} />
    </KpiChooser>
  );
}

export const PAGES = {
  "/mos": Overview,
  "/mos/strategy": StrategyPage,
  "/mos/operating-model": OperatingModelPage,
  "/mos/strategy-execution": StrategyExecutionPage,
  "/mos/diagnostic": DiagnosticPage,
  "/mos/baseline": DiagnosticPage,
  "/mos/health": (props) => <Overview {...props} initial="health" />,
  "/mos/fundability": FundabilityPage,
  "/mos/passport": PassportPage,
  "/mos/risk": RiskPage,
  "/mos/forecast": ForecastPage,
  "/mos/plan": PlanPage,
  "/mos/execute": ExecutePage,
  "/mos/review": ReviewPage,
  "/mos/report": ReportPage,
  "/mos/actions": (props) => <ReviewPage {...props} initial="actions" />,
  "/mos/meeting-screens": (props) => <ReviewPage {...props} initial="screens" />,
  "/mos/meetings": (props) => <ReviewPage {...props} initial="setup" />,
  "/mos/setup/meetings": (props) => <ReviewPage {...props} initial="setup" />,
  "/mos/kpis": KpisPage,
  "/mos/setup/kpis": KpisPage,
  "/mos/setup/benchmarks": KpisPage,
  "/mos/improvement": ImprovementPage,
  "/mos/academy": AcademyPage,
  "/mos/start": StartHerePage,
};

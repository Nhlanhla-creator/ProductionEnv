/**
 * The MOS rhythm across every function. On the whole-company view each MOS page opens with a summary of
 * all functions for that stage; on a function's view it shows that function's own detail.
 */
import React, { useState } from "react";
import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import { ResponsiveContainer } from "./chartKit";
import { ArrowRight, CalendarRange } from "lucide-react";
import { T, Card, Pill, Icon, StatusDot, STATUS, Banner, tint, th, td } from "./ui";
import { MODULES, moduleById, FUNCTION_STRATEGY } from "./data";
import { useMeetings } from "./company";
import { forFunction } from "./meetingList";
import { functionKpis } from "./report";
import { isForecastKpi, planKpis } from "./kpiRegister";
import { legend } from "./period";
import { SupplyForecast, ProcurementPlan, SourcingWorkspace, SupplierManagement } from "./supply";
import { CommercialExecute } from "./commercialMos";
import { FnShow } from "./fnView";
import { EXECUTE, captureScore } from "./execute";
import { ProjectsBoard } from "./projects";
import { ServiceContracts } from "./serviceContracts";
import { useSession } from "./session";

// For each stage and function: a headline number, its status and the two things that matter most.
export const FUNCTION_STAGES = {
  forecast: {
    finance: ["R31.8m", "Lowest cash in the next 13 weeks (W11, March), only R1.8m above the R30m buffer", "amber", ["Revenue forecast R494m for 2027; February short in the rain season", "Fuel is up 9% since the last rate review"]],
    commercial: ["38 months", "Order book, secured work", "green", ["Customer signals 5% more coal from Q3", "Open pipeline of R180m a year (R76m weighted); the Pit 5 and Pit 6 bids decide 2027"]],
    production: ["2.23 Mt", "Our volume forecast, 2027", "amber", ["February and November short of contract", "Rain season costs about 60 kt"]],
    engineering: ["350 h", "Haul truck hours short a month", "red", ["EX-02 rebuild planned for November 2027", "Three trucks pass 25 000 hours in 2027"]],
    supply: ["R36m", "Supply spend outlook, 2027", "amber", ["Plan of R35.6m plus expected price rises; diesel up 14% with the Pit 5 ramp-up", "Three items run out before their next delivery: both haul-truck tyre sizes and the PC2000 hose kit"]],
    safety: ["1.0", "Recordable injury rate target, 2027 (now 0.8 per 200 000 hours worked)", "green", ["Exposure rises to 1.9m hours with the volume plan", "Highwall work rises in Q2; two new operators per crew need induction"]],
    people: ["12", "Haul truck operators short in April, when the Sable crew starts", "red", ["Recruiting takes about 10 weeks: decide by mid-January", "Two artisans retire in 2027"]],
    esg: ["2.2", "kg CO2e per tonne, 2027", "amber", ["Idle-time limits would save 0.1 kg a tonne", "SLP spend of R3.2m due"]],
    legal: ["9", "Licences and contracts to renew, 2027", "amber", ["Water use licence renewal in March", "Main contract renewal talks in 2028"]],
    it: ["99.6%", "Uptime forecast for Q1 2027, against a 99.5% target", "green", ["Tablet capture at both pits in Q1", "Backup link to the site office in Q2"]],
  },
  plan: {
    finance: ["R42.0m", "Revenue in the approved budget, December (last month actual R40.8m)", "amber", ["Budget 2027 to the board on 21 January", "Cost per tonne plan R37.50"]],
    commercial: ["R180m", "Open pipeline, a year at full run rate (R76m weighted)", "amber", ["Two bids to prepare: east pit and a second coal customer", "Monthly customer meeting on 16 December"]],
    production: ["196 kt", "Tonnes planned this week", "amber", ["Blasts on Tuesday and Friday", "Night shift short of two operators"]],
    engineering: ["7", "Services booked this week", "amber", ["DR-02 stopped overnight with no cause captured, so its 250-hour service is on hold", "HT-07 pump expected 13 Dec, not yet confirmed by the Cat dealer"]],
    supply: ["4", "Tenders to run in 2027", "amber", ["Tyres out to tender in January, diesel in February", "Bucket teeth and hoses move from ad hoc quotes to a catalogue"]],
    safety: ["20", "Task observations planned", "green", ["Highwall inspection on Wednesday", "Toolbox talk: working near water"]],
    people: ["3", "Seats without a qualified person next week (B crew, night)", "red", ["Two relief operators in training", "Leave peak from 18 December"]],
    esg: ["1", "Community forum this month", "green", ["Dust monitoring weekly", "B-BBEE file update due"]],
    legal: ["4", "Permits expiring within 90 days", "amber", ["Lodge water use licence renewal", "Explosives magazine permit audit"]],
    it: ["98%", "Shift data on time, target", "amber", ["Patch the weighbridge PC on Sunday", "Phishing training for office staff"]],
  },
  execute: {
    finance: ["R31.4m", "Invoiced month to date", "amber", ["Debtors at 45 days", "Two supplier invoices disputed"]],
    commercial: ["2", "Bids closing in December", "amber", ["Pit 6 extension bid due 18 December: bank letter still missing", "Drill and blast contract renewal notice due 31 December"]],
    production: ["182 kt", "Tonnes this week, 93% of plan", "red", ["Night shift 18% fewer loads an hour", "HT-07 down 14 hours"]],
    engineering: ["86.2%", "Fleet availability", "amber", ["HT-07 hydraulic pump, second failure", "5 jobs waiting for parts"]],
    supply: ["4", "Sourcing events open (1 more awarded this quarter)", "amber", ["Tyre tender: Mpumalanga Tyre Services recommended (92.2 against Tyre Corp SA's 91.5); award awaits the managing director", "Hose quotes in; PPE quotes close 18 December"]],
    safety: ["0", "LTIs this month", "green", ["18 of 20 task observations done", "6 near misses reported"]],
    people: ["4.8%", "Absenteeism this week", "red", ["Two night-shift trucks without operators", "Six vacancies open"]],
    esg: ["41 L", "Water per tonne for dust", "green", ["Emissions at 2.3 kg a tonne", "Three community grievances open"]],
    legal: ["94%", "Obligations met", "amber", ["Three legal matters open", "One contract expires in 60 days"]],
    it: ["98.9%", "Core system uptime", "amber", ["91% of shift data in by 08:00", "64% of staff security-trained"]],
  },
};

const STAGE_TEXT = {
  forecast: "What each function expects over the horizon, and where it will be short.",
  plan: "What each function has planned for this week and month.",
  execute: "How each function is doing today and this week.",
};

const unitShow = (v, u) => (u === "R m" ? `R${v}m` : u === "R k" ? `R${v}k` : u === "R" ? `R${Math.round(v).toLocaleString("en-ZA")}` : u === "%" ? `${v}%` : u ? `${v} ${u}` : `${v}`);

/** Forecast for one function: each KPI projected three months ahead from its last six months. */
function FunctionOutlook({ mod }) {
  const all = Object.values(functionKpis(mod.id)).flat();
  const rows = all.filter((k) => isForecastKpi(mod.id, k[0]));
  return (
    <Card title={`${mod.label} forecast KPIs`} aside={`The ${rows.length} KPIs ${mod.label} forecasts; the other ${all.length - rows.length} are reported in Report`} accent={mod.color}>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["KPI", "Now", "Target", "In 3 months", "Outlook"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{!rows.length && <tr><td colSpan={5} style={{ ...td, color: T.muted }}>No KPIs are forecast for {mod.label}. Choose them in KPI setup.</td></tr>}{rows.map(([name, unit, now, target, better, trend]) => {
            const slope = (trend[5] - trend[0]) / 5;
            const proj = +(now + slope * 3).toFixed(unit === "%" || now < 20 ? 1 : 0);
            const hits = better === "up" ? proj >= target : proj <= target;
            const moving = better === "up" ? slope > 0 : slope < 0;
            const label = hits ? "On target by March" : moving ? "Improving, short of target" : slope === 0 ? "Flat: needs action" : "Getting worse";
            const c = hits ? T.good : moving ? T.warn : T.bad;
            return (
              <tr key={name}><td style={{ ...td, fontWeight: 600, color: T.ink }}>{name}</td><td style={td}>{unitShow(now, unit)}</td><td style={td}>{unitShow(target, unit)}</td>
                <td style={{ ...td, fontWeight: 700, color: T.ink }}>{unitShow(proj, unit)}</td><td style={td}><Pill color={c} bg={tint(c, "1A")}>{label}</Pill></td></tr>
            );
          })}</tbody>
        </table>
      </div>
    </Card>
  );
}

/** Plan for one function: milestones due, this period's targets and the meetings where they are reviewed. */
function FunctionPlanDue({ mod }) {
  const fn = FUNCTION_STRATEGY.find((f) => f.module === mod.id);
  const due = fn ? fn.priorities.flatMap((p) => p.milestones.filter(([q, , st]) => st !== "done" && (q === "Q1 2027" || q === "Q2 2027")).map(([q, t, st]) => ({ q, t, st, p: p.title }))) : [];
  const meetings = forFunction(useMeetings(), mod);
  const msc = { on_track: [T.good, "On track"], planned: [T.body, "Planned"], late: [T.bad, "Late"] };
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.3fr) minmax(0, 1fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
      <Card title={`${mod.label}: what is planned for the next two quarters`} aside="Milestones from its three priorities" accent={mod.color}>
        {due.length ? due.map((d) => (
          <div key={d.t} style={{ display: "grid", gridTemplateColumns: "70px 1fr auto", gap: 10, alignItems: "center", padding: "7px 0", borderBottom: `1px solid ${T.line}` }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: T.muted }}>{d.q}</span>
            <div><div style={{ fontSize: 13, color: T.ink, fontWeight: 600 }}>{d.t}</div><div style={{ fontSize: 12, color: T.muted }}>For: {d.p}</div></div>
            <Pill color={msc[d.st][0]} bg={tint(msc[d.st][0], "1A")}>{msc[d.st][1]}</Pill>
          </div>
        )) : <div style={{ fontSize: 13, color: T.muted }}>No milestones due. Push {mod.label}'s strategy from Strategy to plan its milestones.</div>}
      </Card>
      <Card title={`What ${mod.label} plans, and how far down`} aside="Its planning KPIs">
        {planKpis(mod.id).map(([k, levels]) => (
          <div key={k} style={{ padding: "7px 0", borderBottom: `1px solid ${T.line}` }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: T.ink }}>{k}</div>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 4 }}>{levels.map((l) => <Pill key={l} color="#fff" bg={mod.color} style={{ fontSize: 11 }}>{l}</Pill>)}</div>
          </div>
        ))}
      </Card>
      <Card title={`Where ${mod.label}'s plan is reviewed`} aside="Its RAPs and meetings">
        {meetings.map((t) => (
          <div key={t.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "7px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}>
            <span style={{ color: T.ink, fontWeight: 600 }}>{t.name}</span><span style={{ color: T.muted, whiteSpace: "nowrap" }}>{t.cadence}</span>
          </div>
        ))}
      </Card>
    </div>
  );
}

/** Whole company: one card per function for this stage. Function view: the function's own card, larger. */
export function FunctionStageSummary({ stage, mod, go, path }) {
  const data = FUNCTION_STAGES[stage];
  if (mod && stage === "execute") {
    return (
      <>
      {mod.id === "supply" && <SourcingWorkspace />}
      {mod.id === "supply" && <SupplierManagement />}
      {mod.id === "supply" && <FnShow fn="supply" tags={["suppliers"]}><ServiceContracts /></FnShow>}
      {mod.id === "commercial" && <CommercialExecute go={go} />}
      {mod.id === "production" && <ProjectsBoard />}
      </>
    );
  }
  if (mod) {
    const [value, label, status, items] = data[mod.id];
    return (
      <>
      <Card title={`${mod.label}: ${stage === "execute" ? "today and this week" : stage === "plan" ? "the plan" : "the forecast"}`} aside={STAGE_TEXT[stage]}>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(200px, 260px) minmax(0, 1fr)", gap: 16, alignItems: "center" }}>
          <div style={{ background: tint(mod.color, "14"), borderLeft: `5px solid ${mod.color}`, borderRadius: 12, padding: 16 }}>
            <div style={{ fontSize: 32, fontWeight: 800, color: T.ink }}>{value}</div>
            <div style={{ fontSize: 13, color: T.body }}>{label}</div>
            <div style={{ marginTop: 8 }}><Pill color={STATUS[status].fg} bg={STATUS[status].bg}>{STATUS[status].label}</Pill></div>
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, color: T.ink, lineHeight: 1.8 }}>{items.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      </Card>
      {stage === "forecast" && <FunctionOutlook mod={mod} />}
      {stage === "plan" && <FunctionPlanDue mod={mod} />}
      {stage === "forecast" && mod.id === "supply" && <SupplyForecast />}
      {stage === "plan" && mod.id === "supply" && <ProcurementPlan />}
      </>
    );
  }
  const off = MODULES.filter((m) => data[m.id][2] === "red").length;
  return (
    <>
      <Banner title={`All functions: ${stage}`} sub={STAGE_TEXT[stage]} icon="grid" aside={<Pill color="#fff" bg="rgba(255,255,255,0.16)">{off} of {MODULES.length} off track</Pill>} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 12 }}>
        {MODULES.map((m) => {
          const ex = stage === "execute" ? EXECUTE[m.id] : null, cs = ex ? captureScore(m.id) : 0;
          const done = ex ? ex.captures.filter((c) => c[1] >= c[2]).length : 0;
          const [value, label, status, items] = ex ? [`${done} of ${ex.captures.length}`, "Captures complete today", cs >= 95 ? "green" : cs >= 85 ? "amber" : "red", ex.captures.filter((c) => c[4]).slice(0, 2).map((c) => `${c[0]}: ${c[1]} of ${c[2]} (${c[4]})`)] : data[m.id];
          return (
            <button key={m.id} onClick={() => go(path, m.id)} style={{ all: "unset", cursor: "pointer", background: "#fff", border: `1px solid ${T.line}`, borderTop: `4px solid ${m.color}`, borderRadius: 14, padding: 14, display: "grid", gap: 8, boxShadow: "0 1px 3px rgba(28,28,28,0.06)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ width: 28, height: 28, borderRadius: 8, background: tint(m.color, "1F"), display: "grid", placeItems: "center" }}><Icon name={m.icon} size={15} color={m.color} /></span>
                <strong style={{ fontSize: 14, color: T.ink, flex: 1 }}>{m.short || m.label}</strong>
                <StatusDot status={status} size={10} />
              </div>
              <div><span style={{ fontSize: 24, fontWeight: 800, color: T.ink }}>{value}</span><div style={{ fontSize: 12, color: T.muted }}>{label}</div></div>
              <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: T.body, lineHeight: 1.55 }}>{items.map((x) => <li key={x}>{x}</li>)}</ul>
              <span style={{ fontSize: 12, fontWeight: 700, color: m.color, display: "inline-flex", alignItems: "center", gap: 4 }}>Open {m.short || m.label} <ArrowRight size={13} aria-hidden="true" /></span>
            </button>
          );
        })}
      </div>
    </>
  );
}

// ─── Forecast horizon ─────────────────────────────────────────────────────────
const YEARLY = [
  [2027, 2.31, 2.23], [2028, 2.31, 2.30], [2029, 2.45, 2.40], [2030, 2.60, 2.55], [2031, 2.60, 2.58], [2032, 2.55, 2.50], [2033, 2.50, 2.48],
  [2034, 2.40, 2.38], [2035, 2.30, 2.28], [2036, 2.20, 2.18], [2037, 2.10, 2.08], [2038, 1.95, 1.94], [2039, 1.80, 1.80], [2040, 1.60, 1.60], [2041, 1.30, 1.30], [2042, 0.90, 0.90],
];
const sel = { border: `1px solid ${T.line}`, borderRadius: 9, padding: "7px 10px", fontSize: 13, color: T.ink, background: "#fff" };

/** Horizon picker: 1, 2 or 5 years, or a long-term horizon the company defines (life of mine, life of contract…). */
export function ForecastHorizon({ monthly }) {
  const [h, setH] = useState("1");
  const [longName, setLongName] = useSession("forecast:longName", "Life of mine");
  const [longEnd, setLongEnd] = useSession("forecast:longEnd", 2042);
  const [editing, setEditing] = useState(false);
  const years = h === "long" ? longEnd - 2026 : Number(h);
  const rows = years <= 1 ? monthly.map((r) => ({ x: r.m, contract: r.contract, forecast: r.forecast }))
    : YEARLY.filter(([y]) => y <= 2026 + years).map(([y, c, f]) => ({ x: String(y), contract: c * 1000, forecast: f * 1000 }));
  const total = rows.reduce((a, r) => ({ c: a.c + r.contract, f: a.f + r.forecast }), { c: 0, f: 0 });
  return (
    <Card title={`Volume forecast: ${h === "long" ? `${longName}, to ${longEnd}` : `${years} ${years === 1 ? "year" : "years"}`}`} aside={years <= 1 ? "Thousand tonnes per month" : "Thousand tonnes per year"}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <CalendarRange size={17} color={T.brand} aria-hidden="true" />
        <label style={{ fontSize: 12, color: T.muted }}>Horizon{" "}
          <select style={sel} value={h} onChange={(e) => setH(e.target.value)}>
            <option value="1">Next 12 months</option><option value="2">2 years</option><option value="5">5 years</option>
            <option value="long">{longName} (to {longEnd})</option>
          </select>
        </label>
        <button onClick={() => setEditing(!editing)} style={{ ...sel, cursor: "pointer", fontWeight: 600 }}>{editing ? "Done" : "Define long-term horizon"}</button>
        {editing && (
          <>
            <label style={{ fontSize: 12, color: T.muted }}>Name <input style={sel} value={longName} onChange={(e) => setLongName(e.target.value)} placeholder="Life of mine, life of contract…" /></label>
            <label style={{ fontSize: 12, color: T.muted }}>Ends in <input type="number" min={2028} max={2060} style={{ ...sel, width: 90 }} value={longEnd} onChange={(e) => setLongEnd(Math.max(2028, Math.min(2060, Number(e.target.value) || 2042)))} /></label>
          </>
        )}
        <span style={{ marginLeft: "auto", fontSize: 13, color: T.body }}>Contract <strong>{(total.c / 1000).toFixed(2)} Mt</strong> · forecast <strong style={{ color: total.f < total.c ? T.bad : T.good }}>{(total.f / 1000).toFixed(2)} Mt</strong></span>
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <ComposedChart data={rows} margin={{ top: 10, right: 10, left: -4 }}>
          <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="x" tick={{ fontSize: 11, fill: T.muted }} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 11, fill: T.muted }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ borderRadius: 10, border: `1px solid ${T.line}`, fontSize: 12 }} /><Legend {...legend} />
          <Bar dataKey="contract" name="Contract or mine plan" fill="#D6D6D6" radius={[6, 6, 0, 0]} barSize={years > 5 ? 14 : 22} />
          <Line dataKey="forecast" name="Our forecast" stroke={T.brand} strokeWidth={3} dot={{ r: 3, fill: T.brand }} />
        </ComposedChart>
      </ResponsiveContainer>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>The long-term horizon is yours to define: life of mine, life of contract or any end year. Beyond the contract term the forecast follows the mine plan.</div>
    </Card>
  );
}

export const stageModule = (mod) => (mod ? moduleById(mod.id) : null);

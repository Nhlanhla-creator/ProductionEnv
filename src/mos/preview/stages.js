/**
 * The MOS rhythm across every function. On the whole-company view each MOS page opens with a summary of
 * all functions for that stage; on a function's view it shows that function's own detail.
 */
import React, { useState } from "react";
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import { ArrowRight, CalendarRange } from "lucide-react";
import { T, Card, Pill, Icon, StatusDot, STATUS, Banner, tint } from "./ui";
import { MODULES, moduleById } from "./data";
import { legend } from "./period";

// For each stage and function: a headline number, its status and the two things that matter most.
export const FUNCTION_STAGES = {
  forecast: {
    finance: ["R494m", "Revenue forecast, 2027", "amber", ["Cash cover dips to 4.8 weeks in February", "Fuel is up 9% since the last rate review"]],
    commercial: ["2.31 Mt", "Client demand, 2027", "green", ["Client signals 5% more coal from Q3", "Two bids due in 2027 worth R180m a year"]],
    production: ["2.23 Mt", "Our volume forecast, 2027", "amber", ["February and November short of contract", "Rain season costs about 60 kt"]],
    engineering: ["350 h", "Haul truck hours short a month", "red", ["EX-02 rebuild planned for November", "Three trucks pass 25 000 hours in 2027"]],
    supply: ["R74m", "Fuel, tyres and explosives, 2027", "amber", ["Tyre lead time now 14 weeks", "Explosives price review in April"]],
    safety: ["1.9m", "Exposure hours, 2027", "green", ["Highwall work rises in Q2", "Two new operators per crew need induction"]],
    people: ["+12", "People needed by June", "red", ["Six operators short for night shift", "Two artisans retire in 2027"]],
    esg: ["2.2", "kg CO2e per tonne, 2027", "amber", ["Idle-time limits would save 0.1 kg a tonne", "SLP spend of R3.2m due"]],
    legal: ["9", "Licences and contracts to renew, 2027", "amber", ["Water use licence renewal in March", "Main contract renewal talks in 2028"]],
    it: ["2", "System changes planned, 2027", "green", ["Tablet capture at both pits in Q1", "Backup link to the site office in Q2"]],
  },
  plan: {
    finance: ["R40.8m", "Revenue planned, December", "amber", ["Budget 2027 to the board on 21 January", "Cost per tonne plan R37.50"]],
    commercial: ["10", "SLAs to deliver this month", "amber", ["Monthly client meeting on 16 December", "Rate adjustment claim to prepare"]],
    production: ["196 kt", "Tonnes planned this week", "amber", ["Blasts on Tuesday and Friday", "Night shift short of two operators"]],
    engineering: ["7", "Services booked this week", "amber", ["DR-02 250-hour service not yet in the line-up", "HT-07 pump arrives Thursday"]],
    supply: ["14", "Purchase orders to place", "red", ["Critical spares list still not agreed", "Diesel delivery every second day"]],
    safety: ["20", "Task observations planned", "green", ["Highwall inspection on Wednesday", "Toolbox talk: working near water"]],
    people: ["4", "Crews rostered, 12-hour shifts", "red", ["Two relief operators in training", "Leave peak from 18 December"]],
    esg: ["1", "Community forum this month", "green", ["Dust monitoring weekly", "B-BBEE file update due"]],
    legal: ["4", "Permits expiring within 90 days", "amber", ["Lodge water use licence renewal", "Explosives magazine permit audit"]],
    it: ["98%", "Shift data on time, target", "amber", ["Patch the weighbridge PC on Sunday", "Phishing training for office staff"]],
  },
  execute: {
    finance: ["R31.4m", "Invoiced month to date", "amber", ["Debtors at 45 days", "Two supplier invoices disputed"]],
    commercial: ["9 of 10", "SLAs met this month", "amber", ["One delay claim raised this week", "Client scorecard 4.1 of 5"]],
    production: ["182 kt", "Tonnes this week, 93% of plan", "red", ["Night shift 18% fewer loads an hour", "HT-07 down 14 hours"]],
    engineering: ["86.2%", "Fleet availability", "amber", ["HT-07 hydraulic pump, second failure", "5 jobs waiting for parts"]],
    supply: ["3", "Stock-outs this week", "red", ["Hydraulic pump not in stock", "Diesel at 62% in the main tank"]],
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

/** Whole company: one card per function for this stage. Function view: the function's own card, larger. */
export function FunctionStageSummary({ stage, mod, go, path }) {
  const data = FUNCTION_STAGES[stage];
  if (mod) {
    const [value, label, status, items] = data[mod.id];
    return (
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
    );
  }
  const off = MODULES.filter((m) => data[m.id][2] === "red").length;
  return (
    <>
      <Banner title={`All functions: ${stage}`} sub={STAGE_TEXT[stage]} icon="grid" aside={<Pill color="#fff" bg="rgba(255,255,255,0.16)">{off} of {MODULES.length} off track</Pill>} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 12 }}>
        {MODULES.map((m) => {
          const [value, label, status, items] = data[m.id];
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
  const [longName, setLongName] = useState("Life of mine");
  const [longEnd, setLongEnd] = useState(2042);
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

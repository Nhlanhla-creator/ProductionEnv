/**
 * Report: the dashboards and the exports. One company dashboard plus one dashboard per function, built from
 * the KPI categories and KPIs of Growth tools, the earlier Growth Suite (Financial, Operational, People, Marketing and
 * Sales, ESG and governance), placed in the function that owns them. Every dashboard is customisable:
 * add or remove KPIs and categories.
 */
import React, { useContext, useState } from "react";
import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Cell } from "recharts";
import { ResponsiveContainer } from "./chartKit";
import { FileDown, FileSpreadsheet, Presentation, Mail, Plus, X, TrendingUp, TrendingDown, ChevronDown, ChevronRight } from "lucide-react";
import { T, Card, Pill, StatCard, Sparkline, Icon, Banner, SERIES, tint, th, td, PALETTE as P } from "./ui";
import { MODULES, moduleById, FUNCTION_STRATEGY } from "./data";
import { CashFirst, FinancePosition, MixCard, GroupConsolidation } from "./finance";
import { karooKpis, karooMix } from "./karoo";
import { SAMPLE_COS, sampleKpis, sampleMix } from "./sample";
import { useSetup } from "./setup";
import { CommercialReport, MarketingReport } from "./commercialMos";
import { SpendAnalytics } from "./supply";
import { useCallouts, CalloutStrip, CalloutPanel, typeColor } from "./callouts";
import { AddKpiForm } from "./kpiSetup";
import DrillChart, { ScopeContext } from "./drill";
import { ServiceContracts } from "./serviceContracts";
import { metaFor, DATA_LABEL } from "./kpiMeta";
import { useSession, ImportCsv } from "./setupEdit";
import { peekSession } from "./session";

/** Notes on a KPI, and values loaded from a spreadsheet (old Growth Suite audit). */
function KpiNotesAndData({ moduleId, kpi }) {
  const [notes, setNotes] = useSession(`kpiNotes:${moduleId}:${kpi}`, []);
  const [loaded, setLoaded] = useSession(`kpiData:${moduleId}:${kpi}`, []);
  const [text, setText] = useState("");
  return (
    <div style={{ display: "grid", gap: 8, marginTop: 10, borderTop: `1px solid ${T.line}`, paddingTop: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <strong style={{ fontSize: 13, color: T.ink }}>Notes on {kpi}</strong>
        <ImportCsv cols={["period", "actual", "target", "note"]} label="Load values from a spreadsheet" onRows={(rows) => setLoaded([...loaded, ...rows])} template={{ name: `${kpi.replace(/[^A-Za-z0-9 ]/g, "")} values template.csv`, example: { period: "2026-11", actual: "40.1", target: "42", note: "Optional" } }} />
      </div>
      {loaded.length > 0 && <div role="status" style={{ fontSize: 12, color: T.good }}>{loaded.length} value{loaded.length === 1 ? "" : "s"} loaded. They are checked in Import review before the chart uses them.</div>}
      <form onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; setNotes([{ text: text.trim(), when: new Date().toLocaleDateString("en-ZA", { day: "numeric", month: "short" }) }, ...notes]); setText(""); }} style={{ display: "flex", gap: 6 }}>
        <input aria-label={`Add a note on ${kpi}`} value={text} onChange={(e) => setText(e.target.value)} placeholder="What explains this number, or what are we doing about it?" style={{ flex: 1, border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 9px", fontSize: 13, fontFamily: "inherit" }} />
        <button type="submit" style={{ border: "none", background: T.shale, color: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Add note</button>
      </form>
      {notes.map((n, i) => <div key={i} style={{ fontSize: 13, color: T.body }}><span style={{ color: T.muted }}>{n.when}:</span> {n.text}</div>)}
    </div>
  );
}

const MONTHS = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// category: [[KPI, unit, actual, target, better, last six months]]
export const REPORT_KPIS = {
  finance: {
    "Profitability and margins": [["Revenue", "R m", 40.8, 42.0, "up", [37.9, 38.6, 39.4, 40.1, 39.8, 40.8]], ["Gross profit margin", "%", 21.5, 24, "up", [19.0, 19.8, 20.4, 21.0, 21.2, 21.5]], ["EBITDA margin", "%", 17.9, 20, "up", [15.6, 16.0, 16.8, 17.2, 17.5, 17.9]], ["Net profit margin", "%", 9.1, 11, "up", [7.0, 7.4, 8.1, 8.6, 8.8, 9.1]]],
    "Cash and liquidity": [["Cash cover", "weeks", 5.5, 6, "up", [4.6, 4.9, 5.0, 5.3, 5.4, 5.5]], ["Current ratio", "x", 1.4, 1.5, "up", [1.2, 1.3, 1.3, 1.3, 1.4, 1.4]], ["Debtors days", "days", 45, 30, "down", [58, 55, 52, 49, 47, 45]], ["Quick ratio", "x", 1.1, 1.0, "up", [0.9, 0.9, 1.0, 1.0, 1.1, 1.1]]],
    "Cost structure": [["Cost per tonne", "R/t", 38.9, 37.5, "down", [40.1, 39.8, 39.6, 39.2, 39.0, 38.9]], ["Fixed costs share", "%", 58, 55, "down", [60, 60, 59, 59, 58, 58]], ["Operating expenses", "R m", 2.9, 2.8, "down", [3.1, 3.0, 3.0, 2.9, 2.9, 2.9]]],
    "Financial strength": [["Debt to equity", "x", 1.3, 1.2, "down", [1.5, 1.5, 1.4, 1.4, 1.3, 1.3]], ["Interest cover", "x", 3.8, 3.5, "up", [3.1, 3.2, 3.4, 3.5, 3.7, 3.8]], ["Debt service cover", "x", 1.6, 1.4, "up", [1.3, 1.4, 1.4, 1.5, 1.5, 1.6]]],
    "Cash, cost and returns": [["Daily cash collected", "R k", 1350, 1400, "up", [1120, 1190, 1240, 1280, 1310, 1350]], ["Cost of sales", "R m", 32.0, 31.9, "down", [30.7, 31.0, 31.4, 31.7, 31.3, 32.0]], ["Investor IRR, to date", "%", 14, 18, "up", [9, 10, 11, 12, 13, 14]]],
  },
  commercial: {
    "Contract delivery": [["SLAs met", "of 10", 9, 10, "up", [7, 8, 8, 9, 9, 9]], ["Customer scorecard", "of 5", 4.1, 4.5, "up", [3.6, 3.7, 3.8, 3.9, 4.0, 4.1]], ["Claims raised within 7 days", "%", 100, 100, "up", [40, 55, 70, 85, 100, 100]]],
    "Pipeline": [["Open pipeline, a year", "R m", 180, 250, "up", [90, 110, 130, 150, 165, 180]], ["Weighted pipeline, a year", "R m", 76, 90, "up", [30, 38, 45, 52, 64, 76]], ["Bid win rate", "%", 33, 40, "up", [25, 25, 30, 30, 33, 33]], ["Bids in progress", "", 2, 4, "up", [1, 1, 2, 2, 2, 2]]],
    "Revenue concentration": [["Top customer share of revenue", "%", 97, 70, "down", [100, 100, 100, 100, 97, 97]], ["Order book", "months", 38, 36, "up", [43, 42, 41, 40, 39, 38]]],
    "Customers and marketing": [["Repeat customer rate", "%", 82, 85, "up", [76, 78, 79, 80, 81, 82]], ["Net revenue retention", "%", 104, 105, "up", [98, 100, 101, 102, 103, 104]], ["Sales velocity, days lead to award", "days", 96, 75, "down", [128, 120, 112, 106, 100, 96]], ["Marketing spend", "R k", 85, 90, "down", [60, 72, 80, 95, 88, 85]]],
  },
  production: {
    "Delivery": [["Tonnes vs plan", "%", 93, 100, "up", [91, 95, 97, 83, 96, 93]], ["Production volume, month", "kt", 741, 784, "up", [702, 745, 760, 648, 752, 741]], ["Blasts on schedule", "%", 92, 100, "up", [85, 88, 90, 90, 92, 92]]],
    "Productivity": [["Loads per hour", "", 5.4, 6.0, "up", [5.0, 5.2, 5.3, 5.5, 5.5, 5.4]], ["Net utilisation", "%", 71.5, 75, "up", [68, 69, 70, 71, 72, 71.5]], ["Hot-seat change time", "min", 11, 8, "down", [14, 13, 13, 12, 11, 11]]],
    "Downtime and quality": [["Operational delay hours", "h", 112, 90, "down", [140, 132, 125, 120, 115, 112]], ["Rehandle (double handling)", "%", 4.2, 3, "down", [5.5, 5.2, 4.9, 4.6, 4.4, 4.2]]],
    "Quality": [["Rework rate", "%", 2.4, 2.0, "down", [3.6, 3.3, 3.0, 2.8, 2.6, 2.4]]],
  },
  engineering: {
    "Availability and reliability": [["Physical availability", "%", 86.2, 88, "up", [82, 83, 84, 85, 86, 86.2]], ["MTBF, haul trucks", "h", 142, 160, "up", [168, 160, 155, 150, 146, 142]], ["MTTR", "h", 6.1, 5, "down", [7.2, 7.0, 6.8, 6.5, 6.3, 6.1]]],
    "Maintenance": [["PM adherence", "%", 92, 95, "up", [81, 85, 88, 90, 91, 92]], ["Breakdown downtime", "h", 377, 300, "down", [460, 440, 420, 400, 390, 377]], ["Backlog", "crew-weeks", 3.1, 3, "down", [4.2, 3.9, 3.6, 3.4, 3.2, 3.1]]],
    "Cost and fuel": [["Fuel burn, haul trucks", "L/h", 52, 48, "down", [57, 49, 55, 54, 53, 52]], ["Maintenance cost per hour", "R", 1840, 1700, "down", [1990, 1960, 1920, 1890, 1860, 1840]]],
  },
  supply: {
    "Stock and service": [["Stock-outs", "", 3, 0, "down", [6, 5, 5, 4, 3, 3]], ["Stock cover, critical spares", "days", 9, 21, "up", [5, 6, 7, 8, 8, 9]], ["Supplier on-time delivery", "%", 87, 95, "up", [80, 82, 84, 85, 86, 87]]],
    "Spend and savings": [["Spend on fuel, tyres and parts, month", "R m", 2.1, 2.0, "down", [2.0, 2.2, 2.0, 1.9, 2.1, 2.1]], ["Procurement savings, year to date", "R m", 0.7, 0.9, "up", [0.1, 0.2, 0.3, 0.45, 0.6, 0.7]], ["Lead time variance", "days", 4.5, 2, "down", [7, 6.5, 6, 5.5, 5, 4.5]]],
    "Supplier risk": [["Top 3 supplier share of spend", "%", 68, 55, "down", [73, 72, 71, 70, 69, 68]], ["Single-source critical items", "", 7, 3, "down", [11, 10, 9, 8, 8, 7]], ["B-BBEE procurement spend, % of total measured procurement spend", "%", 72, 70, "up", [65, 66, 68, 70, 71, 72]]],
    "Supply risk": [["Supply disruption risk index", "of 100", 38, 30, "down", [52, 49, 46, 43, 40, 38]]],
  },
  safety: {
    "Lagging": [["LTIs", "", 0, 0, "down", [0, 0, 0, 0, 0, 0]], ["Total recordable injury rate", "", 0.8, 1.0, "down", [1.4, 1.2, 1.1, 1.0, 0.9, 0.8]]],
    "Leading": [["Task observations a week", "", 18, 20, "up", [12, 14, 15, 16, 17, 18]], ["Near misses reported", "", 6, 5, "up", [2, 3, 4, 5, 6, 6]], ["Open safety actions", "", 4, 2, "down", [9, 8, 7, 6, 5, 4]]],
  },
  people: {
    "Execution capacity": [["Operator coverage per shift", "%", 93, 100, "up", [89, 90, 92, 91, 94, 93]], ["Head count", "", 186, 192, "up", [178, 180, 182, 184, 185, 186]], ["Open vacancies", "", 6, 2, "down", [9, 8, 8, 7, 6, 6]], ["Contractor dependence", "%", 12, 10, "down", [16, 15, 14, 13, 12, 12]]],
    "Productivity and efficiency": [["Revenue per employee", "R k", 219, 230, "up", [205, 208, 212, 214, 217, 219]], ["Labour cost, % of revenue", "%", 28, 27, "down", [30, 30, 29, 29, 28, 28]], ["Overtime hours", "h", 1240, 900, "down", [1500, 1450, 1390, 1320, 1280, 1240]]],
    "Capability and training": [["Training compliance", "%", 91, 95, "up", [82, 84, 86, 88, 90, 91]], ["Training spend, % of payroll", "%", 2.1, 3, "up", [1.4, 1.5, 1.7, 1.8, 2.0, 2.1]], ["Operators certified", "%", 91, 100, "up", [84, 86, 87, 89, 90, 91]]],
    "Stability and continuity": [["Staff turnover, rolling 12 months", "%", 11, 8, "down", [14, 13.5, 13, 12, 11.5, 11]], ["Absenteeism", "%", 4.8, 3, "down", [5.6, 5.4, 5.2, 5.0, 4.9, 4.8]], ["Critical-role turnover", "%", 6, 0, "down", [10, 9, 8, 7, 6, 6]]],
    "Structure and development": [["Span of control", "people per supervisor", 14, 12, "down", [17, 16, 16, 15, 15, 14]]],
  },
  esg: {
    "Environment": [["Diesel emissions per tonne", "kg CO2e", 2.3, 2.1, "down", [2.6, 2.5, 2.5, 2.4, 2.4, 2.3]], ["Water for dust per tonne", "L", 41, 45, "down", [48, 46, 44, 43, 42, 41]]],
    "Community and ESD": [["CSI spend, % of revenue", "%", 1.1, 1.0, "up", [0.8, 0.9, 0.9, 1.0, 1.0, 1.1]], ["Jobs for local people", "%", 78, 80, "up", [72, 73, 75, 76, 77, 78]], ["Community grievances open", "", 3, 0, "down", [6, 5, 5, 4, 3, 3]]],
    "Ownership and inclusion": [["B-BBEE procurement spend, % of total measured procurement spend", "%", 72, 70, "up", [66, 67, 69, 70, 71, 72]], ["Spend with suppliers at least 51% black-owned, % of measured procurement", "%", 34, 40, "up", [28, 29, 30, 32, 33, 34]], ["Spend with suppliers at least 30% black women-owned, % of measured procurement", "%", 9, 12, "up", [6, 7, 7, 8, 8, 9]], ["Women in senior and top management", "%", 17, 30, "up", [17, 17, 17, 17, 17, 17]], ["Women on the board", "%", 20, 40, "up", [20, 20, 20, 20, 20, 20]]],
  },
  legal: {
    "Regulatory compliance": [["Compliance obligations met", "%", 94, 100, "up", [86, 88, 90, 92, 93, 94]], ["Required submissions on time", "%", 96, 100, "up", [90, 92, 93, 94, 95, 96]], ["Overdue compliance obligations", "", 2, 0, "down", [6, 5, 4, 3, 2, 2]], ["Audit findings open", "", 5, 2, "down", [9, 8, 7, 6, 6, 5]]],
    "Governance": [["Policies approved and current", "%", 88, 100, "up", [75, 78, 80, 84, 86, 88]], ["Conflict-of-interest declarations current", "%", 100, 100, "up", [80, 90, 95, 100, 100, 100]], ["Oversight meetings held as planned", "%", 92, 100, "up", [83, 83, 92, 92, 92, 92]], ["Management reports on time", "%", 90, 100, "up", [75, 80, 85, 85, 90, 90]]],
    "Contracts and matters": [["Contracts and permits expiring in 90 days", "", 4, 0, "down", [2, 3, 3, 4, 4, 4]], ["Open legal matters", "", 3, 2, "down", [4, 4, 3, 3, 3, 3]]],
  },
  it: {
    "Systems": [["Core system uptime", "%", 98.9, 99.5, "up", [97.8, 98.1, 98.4, 98.6, 98.8, 98.9]], ["Shift data captured by 08:00", "%", 91, 98, "up", [80, 83, 86, 88, 90, 91]]],
    "Security and data": [["Staff with security training", "%", 64, 100, "up", [20, 30, 40, 50, 58, 64]], ["Patching on time", "%", 85, 95, "up", [70, 74, 78, 80, 83, 85]], ["Data-protection requests closed in time", "%", 100, 100, "up", [100, 100, 100, 100, 100, 100]]],
  },
};
// The few KPIs each function forecasts and plans, and the levels they cascade through.
// Everything else is reported, not forecast, so planning stays focused.
export const PLAN_KPIS = {
  finance: [["Revenue", ["5 years", "Year", "Month"], "Sets the budget and the bank's view of us"], ["Cost per tonne", ["Year", "Month", "Week"], "The margin lever we control"], ["Cash cover", ["Month", "Week"], "Keeps us able to pay wages and suppliers"]],
  commercial: [["Order book", ["5 years", "Year", "Quarter"], "How much work is secured"], ["Open pipeline, a year", ["Year", "Quarter", "Month"], "Where the next contract comes from"]],
  production: [["Production volume, month", ["Life of mine", "Year", "Month", "Week", "Day", "Shift"], "The volume every other function plans against"], ["Loads per hour", ["Week", "Shift", "Hour"], "The hourly rate that delivers the shift plan"]],
  engineering: [["Physical availability", ["Year", "Month", "Week", "Shift"], "Machine hours available to Production"], ["PM adherence", ["Month", "Week"], "Planned work that protects availability"]],
  supply: [["Spend on fuel, tyres and parts, month", ["Year", "Month"], "The biggest variable cost after labour"], ["Stock cover, critical spares", ["Month", "Week"], "Parts on hand for planned work"]],
  safety: [["Task observations a week", ["Month", "Week", "Shift"], "Leading safety work planned into every shift"], ["Total recordable injury rate", ["Year", "Month"], "The result the plan protects"]],
  people: [["Head count", ["5 years", "Year", "Month"], "People needed for the volume plan"], ["Operators certified", ["Year", "Quarter", "Month"], "Skills to run the planned fleet"]],
  esg: [["Diesel emissions per tonne", ["5 years", "Year", "Quarter"], "Follows the volume and fuel plan"], ["CSI spend, % of revenue", ["Year", "Quarter"], "Commitments in the social and labour plan"]],
  legal: [["Compliance obligations met", ["Year", "Month"], "Renewals and filings due, planned in advance"], ["Contracts and permits expiring in 90 days", ["Quarter", "Month"], "Nothing expires unplanned"]],
  it: [["Core system uptime", ["Year", "Month"], "Systems the plan depends on"], ["Shift data captured by 08:00", ["Month", "Day"], "Data on time for the morning RAP"]],
};
export const isPlanKpi = (moduleId, name) => (PLAN_KPIS[moduleId] || []).some((p) => p[0] === name);
const LEVELS_ALL = ["Life of mine", "5 years", "Year", "Quarter", "Month", "Week", "Day", "Shift", "Hour"];

/** Company view: which KPIs each function forecasts and plans, and how far down they cascade. */
export function PlanKpiMap({ mod }) {
  const mods = mod ? [mod] : MODULES;
  const total = Object.values(REPORT_KPIS).reduce((n, c) => n + Object.values(c).flat().length, 0);
  const planned = Object.values(PLAN_KPIS).flat().length;
  return (
    <Card title="Which KPIs are forecast and planned" aside={mod ? `${PLAN_KPIS[mod.id].length} of ${Object.values(REPORT_KPIS[mod.id]).flat().length} ${mod.label} KPIs` : `${planned} of ${total} KPIs; the rest are reported only`}>
      <div style={{ fontSize: 13, color: T.body, lineHeight: 1.5, marginBottom: 12 }}>
        Forecast and Plan use only the few KPIs that volumes, resources and money hang on, cascaded from the long-term horizon down to the shift or hour.
        Execute, Report and Review use the full set.
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 820 }}>
          <thead><tr><th style={th}>KPI</th><th style={th}>Why it is planned</th>{LEVELS_ALL.map((l) => <th key={l} style={{ ...th, textAlign: "center", fontSize: 11 }}>{l}</th>)}</tr></thead>
          <tbody>{mods.map((m) => (
            <React.Fragment key={m.id}>
              {!mod && <tr><td colSpan={2 + LEVELS_ALL.length} style={{ background: m.color, color: "#fff", fontWeight: 800, fontSize: 13, padding: "7px 12px", borderTop: "4px solid #fff" }}>{m.label} <span style={{ fontWeight: 500, opacity: 0.85 }}>· {PLAN_KPIS[m.id].length} planned KPIs</span></td></tr>}
              {PLAN_KPIS[m.id].map(([k, levels, why], i) => (
                <tr key={m.id + k} style={{ background: tint(m.color, i % 2 ? "0D" : "17") }}>
                  <td style={{ ...td, fontWeight: 700, color: T.ink, borderLeft: `4px solid ${m.color}` }}>{k}</td>
                  <td style={{ ...td, fontSize: 12 }}>{why}</td>
                  {LEVELS_ALL.map((l) => <td key={l} style={{ ...td, textAlign: "center" }}>{levels.includes(l) ? <span title={`Planned by ${l.toLowerCase()}`} style={{ display: "inline-block", width: 14, height: 14, borderRadius: 4, background: m.color }} /> : <span style={{ color: "#C8C8C8" }}>·</span>}</td>)}
                </tr>
              ))}
            </React.Fragment>
          ))}</tbody>
        </table>
      </div>
    </Card>
  );
}

const DRILLS = { production: ["tonnes"], engineering: ["downtime", "availability"], supply: ["spend"] };

const good = (k) => (k[4] === "match" ? Math.abs(k[2] - k[3]) <= (k[6] || 0) : k[4] === "up" ? k[2] >= k[3] : k[2] <= k[3]);
const near = (k) => Math.abs(k[2] - k[3]) / (Math.abs(k[3]) || 1) <= 0.05;
export const status = (k) => (good(k) ? "green" : near(k) ? "amber" : "red");
const tone = { green: [T.good, T.goodSoft, "On target"], amber: [T.warn, T.warnSoft, "Close"], red: [T.bad, T.badSoft, "Off target"] };
const show = (v, u) => (u === "R m" ? `R${v}m` : u === "R k" ? `R${v}k` : u === "R" ? `R${v.toLocaleString("en-ZA")}` : u === "%" ? `${v}%` : u ? `${v} ${u}` : `${v}`);

// Baseline, best month and forecast for a KPI's chart. History before July is the data loaded in Setup.
const HIST_MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function refLines(k) {
  const up = k[4] !== "down";
  const hist = Array.from({ length: 30 }, (_, i) => +(k[5][0] * (1 - (up ? 1 : -1) * (0.04 + (((i * 7) % 5) - 2) * 0.015))).toFixed(2));
  const all = [...hist.map((v, i) => [v, `${HIST_MON[i % 12]} ${24 + Math.floor(i / 12)}`]), ...k[5].map((v, i) => [v, `${MONTHS[i]} 26`])];
  const bestPair = all.reduce((b, p) => (k[4] === "match" ? (Math.abs(p[0] - k[3]) < Math.abs(b[0] - k[3]) ? p : b) : (up ? p[0] > b[0] : p[0] < b[0]) ? p : b), all[0]);
  const t = k[5]; const slope = (t[5] - t[3]) / 2;
  const rows = [...t.map((v, i) => ({ m: MONTHS[i], actual: v, forecast: i === 5 ? v : undefined })), ...["Jan", "Feb", "Mar"].map((m, j) => ({ m, forecast: +(t[5] + slope * (j + 1)).toFixed(2) }))];
  return { baseline: t[0], best: bestPair[0], bestWhen: bestPair[1], rows, months: all.length };
}

function trendText(k, skip = []) {
  const t = k[5]; const first = t[0], last = t[t.length - 1];
  const better = k[4] === "up" ? last > first : last < first;
  const keep = t.map((v, i) => [v, MONTHS[i]]).filter(([, m]) => !skip.includes(m));
  const hits = keep.filter(([v]) => (k[4] === "up" ? v >= k[3] : v <= k[3])).length;
  const vals = keep.map(([v]) => v);
  const best = k[4] === "up" ? Math.max(...vals) : Math.min(...vals); const bestM = keep.find(([v]) => v === best)[1];
  const avg = (l) => +(l.reduce((n, v) => n + v, 0) / l.length).toFixed(1);
  const skipped = skip.length ? ` Leaving out ${skip.join(" and ")} (abnormal, see call-outs), the average is ${show(avg(vals), k[1])} against ${show(avg(t), k[1])} with every month in.` : "";
  return `${k[0]} has ${first === last ? "held steady" : better ? "improved" : "worsened"} from ${show(first, k[1])} in July to ${show(last, k[1])} in December, and met its target in ${hits} of ${keep.length} ${skip.length ? "normal " : ""}months. The best month was ${bestM} at ${show(best, k[1])}.${skipped}${good(k) ? "" : ` It needs ${show(+(Math.abs(k[3] - last)).toFixed(2), k[1])} more to reach the target of ${show(k[3], k[1])}.`}`;
}

const btn = { display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 9, padding: "7px 11px", fontSize: 13, fontWeight: 600, cursor: "pointer" };
const fld = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13 };

export function ExportBar() {
  const [sent, setSent] = useState(null);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", background: "#fff", border: `1px solid ${T.line}`, borderRadius: 12, padding: "8px 10px" }}>
      <strong style={{ fontSize: 13, color: T.ink, marginRight: 4 }}>Export</strong>
      {[[FileDown, "PDF report"], [FileSpreadsheet, "Excel workbook"], [Presentation, "PowerPoint board pack"], [Mail, "Email monthly"]].map(([I, l]) => (
        <button key={l} style={btn} onClick={() => setSent(l)}><I size={15} aria-hidden="true" /> {l}</button>
      ))}
      {sent && <span style={{ fontSize: 12, color: T.muted }}>{sent} will be available when the reports go live.</span>}
    </div>
  );
}

/** One function's dashboard: KPI cards, the KPI table by category, the trend of the selected KPI with analysis, and drill-downs. */
/** The KPI set for a function at the header's Where scope: Ocean Blue's own, or a group's sample. */
/** The KPI set for a function, for whichever company is set up. */
// ─── Targets people set on KPIs and targets ───────────────────────────────────
/** Where one function's changed targets are saved. Each sample company, division and site keeps its own. */
export const targetsKey = (id, sc) => (!sc || !sc.register || sc.register === "ob" ? `kpis:targets:${id}` : `kpis:targets:${id}:${sc.id}`);
/** A KPI's name, with its category when two categories share a name (a group's divisions, for example). */
const targetIdsOf = (cats) => {
  const seen = {};
  Object.values(cats).flat().forEach((k) => { seen[k[0]] = (seen[k[0]] || 0) + 1; });
  return (cat, name) => (seen[name] > 1 ? `${cat}|${name}` : name);
};
/** The same KPIs, with any changed target in place of the starting one. A cleared box falls back to the starting target. */
export function withTargets(cats, targets) {
  if (!cats || !targets || !Object.keys(targets).length) return cats;
  const idOf = targetIdsOf(cats);
  return Object.fromEntries(Object.entries(cats).map(([cat, list]) => [cat, list.map((k) => {
    const v = targets[idOf(cat, k[0])];
    return v == null || String(v).trim() === "" || !Number.isFinite(Number(v)) ? k : k.map((x, i) => (i === 3 ? Number(v) : x));
  })]));
}
/** Every screen reads KPIs through here, so a target changed once shows everywhere. */
export const companyKpis = (sc, fnModes, id) => withTargets(startingKpis(sc, fnModes, id), peekSession(targetsKey(id, sc)));
export const functionKpis = (id) => companyKpis({ register: "ob" }, {}, id);
function startingKpis(sc, fnModes, id) {
  if (sc.register === "karoo") return karooKpis(id, sc, fnModes, REPORT_KPIS[id]);
  if (SAMPLE_COS[sc.register]) return sampleKpis(sc.register, id, sc, REPORT_KPIS[id]);
  return REPORT_KPIS[id];
}
export function useKpiSource() {
  const sc = useContext(ScopeContext) || { register: "ob" };
  const { fnModes } = useSetup();
  // "karoo" here means any company with its own sample figures, so Ocean Blue-only sections step aside.
  const karoo = !!sc.register && sc.register !== "ob";
  return { sc, karoo, kpis: (id) => companyKpis(sc, fnModes, id) };
}

export function FunctionDashboard({ moduleId }) {
  const src = useKpiSource();
  const { fnModes } = useSetup();
  const source = startingKpis(src.sc, fnModes, moduleId);
  if (!source) return <Card title={`${moduleById(moduleId).label} dashboard`}><div style={{ fontSize: 13, color: T.body }}>{src.sc.label} does not run {moduleById(moduleId).label.toLowerCase()} itself. Change this in Setup, Company and structure, under Who runs each function.</div></Card>;
  return <FunctionDashboardInner moduleId={moduleId} source={source} karoo={src.karoo} sc={src.sc} />;
}

function FunctionDashboardInner({ moduleId, source, karoo, sc }) {
  const mod = moduleById(moduleId);
  const [cats, setCats] = useSession(`report:kpis:${moduleId}:${sc.id}`, source);
  const [pick, setPick] = useState(() => Object.values(source)[0][0][0]);
  const [adding, setAdding] = useState(null);

  const [newCat, setNewCat] = useState("");
  const [targets] = useSession(targetsKey(moduleId, sc), {});
  const shown = withTargets(cats, targets);
  const all = Object.values(shown).flat();
  const k = all.find((x) => x[0] === pick) || all[0];
  const co = useCallouts(`${moduleId}|${k[0]}`);
  const skip = [...new Set(co.list.filter((c) => c.exclude).map((c) => c.period))];
  const [lines, setLines] = useState({ target: true, baseline: true, best: true, forecast: true });
  const ref = refLines(k);
  const heads = Object.values(shown).map((list) => list[0]).filter(Boolean).slice(0, 4);
  const onT = all.filter((x) => status(x) === "green").length;
  const removeKpi = (cat, name) => setCats({ ...cats, [cat]: cats[cat].filter((x) => x[0] !== name) });
  // Same form as KPI setup, so a KPI added here is fully defined (formula, target by period, good when).
  const addKpi = (cat, k) => {
    const first = k.targetMode === "varies" ? Object.values(k.targets)[0] : k.target;
    const t = parseFloat(String(first).replace(/[^0-9.-]/g, "")) || 0;
    const tol = parseFloat(String(k.tolerance || "").replace(/[^0-9.]/g, "")) || 0;
    setCats({ ...cats, [cat]: [...cats[cat], [k.kpi.trim(), k.unit, t, t, k.better === "lower" ? "down" : k.better === "match" ? "match" : "up", [t, t, t, t, t, t], tol]] });
    setAdding(null);
  };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Banner title={`${mod.label} dashboard${karoo ? `: ${sc.label.replace(/: all (divisions|sites)$/, "")}` : ""}`} sub={`${all.length} KPIs in ${Object.keys(cats).length} categories; ${onT} on target`} icon={mod.icon} color={mod.color} />
      <DataReadiness mod={mod} list={all} />
      <ServiceContracts only={moduleId} />
      {sc.register === "karoo" && moduleId === "finance" && !sc.division && <GroupConsolidation />}
      {karoo && ["finance", "commercial", "supply"].includes(moduleId) && <div style={{ fontSize: 12, color: T.muted, background: T.cream, borderRadius: 10, padding: "8px 12px" }}>The detailed {moduleId === "finance" ? "cash flow and statements" : moduleId === "commercial" ? "pipeline" : "spend analytics"} use Ocean Blue's sample data for now. Load the Ocean Blue example in Setup to see them.</div>}
      {!karoo && moduleId === "finance" && <CashFirst />}
      {!karoo && moduleId === "commercial" && <CommercialReport />}
      {!karoo && moduleId === "commercial" && <MarketingReport />}
      {!karoo && moduleId === "supply" && <SpendAnalytics />}
      {moduleId === "supply" && <Banner title="Supply KPIs" sub="Stock, delivery and buying performance against target" icon="trending" />}
      {moduleId === "commercial" && <Banner title="Commercial KPIs" sub="Revenue, customers and contracts against target" icon="trending" />}
      {moduleId === "finance" && <Banner title="Profit and performance" sub="The finance KPIs, their trend and how revenue and cost split" icon="trending" />}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
        {heads.map((h, i) => (
          <StatCard key={h[0]} color={SERIES[i]} label={h[0]} value={show(h[2], h[1])} unit={`target ${show(h[3], h[1])}`} delta={tone[status(h)][2]} good={status(h) === "green" ? true : status(h) === "red" ? false : undefined} spark={h[5]} onClick={() => setPick(h[0])} />
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.35fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
        <Card title="KPIs by category" aside="Select a KPI to see its trend">
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>{["KPI", "Actual", "Target", "Trend", "Status", ""].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {Object.entries(shown).map(([cat, list], ci) => (
                  <React.Fragment key={cat}>
                    <tr><td colSpan={6} style={{ padding: "10px 10px 6px", fontSize: 12, fontWeight: 800, color: SERIES[ci % SERIES.length], borderBottom: `2px solid ${tint(SERIES[ci % SERIES.length], "40")}` }}>
                      <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>{cat}
                        <span style={{ display: "flex", gap: 6 }}>
                          <button onClick={() => setAdding(adding === cat ? null : cat)} style={{ ...btn, padding: "2px 8px", fontSize: 11 }}><Plus size={12} aria-hidden="true" /> KPI</button>
                          {!list.length && <button onClick={() => { const c = { ...cats }; delete c[cat]; setCats(c); }} style={{ ...btn, padding: "2px 8px", fontSize: 11 }}>Remove category</button>}
                        </span>
                      </span>
                    </td></tr>
                    {adding === cat && (
                      <tr><td colSpan={6} style={{ padding: 0 }}>
                        <AddKpiForm module={moduleId} onCancel={() => setAdding(null)} onAdd={(k) => addKpi(cat, k)} />
                      </td></tr>
                    )}
                    {list.map((x) => {
                      const st = status(x); const on = x[0] === k[0];
                      return (
                        <tr key={x[0]} onClick={() => setPick(x[0])} style={{ cursor: "pointer", background: on ? tint(mod.color, "12") : "transparent" }}>
                          <td style={{ ...td, color: T.ink, fontWeight: on ? 700 : 500 }}>{x[0]}</td>
                          <td style={{ ...td, fontWeight: 700, color: T.ink, whiteSpace: "nowrap" }}>{show(x[2], x[1])}</td>
                          <td style={{ ...td, whiteSpace: "nowrap" }}>{show(x[3], x[1])}</td>
                          <td style={td}><Sparkline data={x[5]} color={tone[st][0]} width={70} height={20} /></td>
                          <td style={td}><Pill color={tone[st][0]} bg={tone[st][1]}>{tone[st][2]}</Pill></td>
                          <td style={td}><button aria-label={`Remove ${x[0]}`} title="Remove KPI" onClick={(e) => { e.stopPropagation(); removeKpi(cat, x[0]); }} style={{ border: "none", background: "none", cursor: "pointer", color: T.muted, padding: 2 }}><X size={14} aria-hidden="true" /></button></td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ display: "flex", gap: 6, marginTop: 12, alignItems: "center", flexWrap: "wrap" }}>
            <input aria-label="New category" placeholder="New category name" style={{ ...fld, minWidth: 200 }} value={newCat} onChange={(e) => setNewCat(e.target.value)} />
            <button style={btn} onClick={() => { if (newCat.trim() && !cats[newCat.trim()]) { setCats({ ...cats, [newCat.trim()]: [] }); setNewCat(""); } }}><Plus size={14} aria-hidden="true" /> Add category</button>
          </div>
        </Card>
        <div style={{ display: "grid", gap: 16, minWidth: 0 }}>
        <Card title={`Trend: ${k[0]}`} aside="Last six months against target. Add a call-out to explain a dip.">
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
            {[["target", "Target", T.ink], ["baseline", `Baseline (Jul): ${show(ref.baseline, k[1])}`, "#5E5A8C"], ["best", `Best month: ${show(ref.best, k[1])}, ${ref.bestWhen}`, T.good], ["forecast", "Forecast", mod.color]].map(([id, l, c]) => (
              <button key={id} aria-pressed={lines[id]} onClick={() => setLines({ ...lines, [id]: !lines[id] })} style={{ display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${lines[id] ? c : T.line}`, background: lines[id] ? tint(c, "14") : "#fff", color: lines[id] ? T.ink : T.muted, borderRadius: 999, padding: "3px 9px", fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
                <span style={{ width: 14, height: 0, borderTop: `2px ${id === "baseline" ? "solid" : "dashed"} ${c}` }} />{l}
              </button>
            ))}
          </div>
          <ResponsiveContainer width="100%" height={230}>
            <ComposedChart data={ref.rows} margin={{ top: 10, right: 10, left: -10 }}>
              <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="m" tick={{ fontSize: 11, fill: T.muted }} axisLine={false} tickLine={false} /><YAxis tick={{ fontSize: 11, fill: T.muted }} axisLine={false} tickLine={false} domain={["auto", "auto"]} />
              <Tooltip contentStyle={{ borderRadius: 10, border: `1px solid ${T.line}`, fontSize: 12 }} />
              <Bar dataKey="actual" name="Actual" fill={tint(mod.color, "B3")} radius={[6, 6, 0, 0]} barSize={26}>
                {ref.rows.map((r) => <Cell key={r.m} fill={skip.includes(r.m) ? "#CFCFCF" : tint(mod.color, "B3")} />)}
              </Bar>
              {co.list.map((c, i) => <ReferenceLine key={c.id} x={c.period} stroke={typeColor(c.type)} strokeWidth={2} label={{ value: `${i + 1}`, position: "top", fontSize: 12, fontWeight: 800, fill: typeColor(c.type) }} />)}
              {lines.target && <ReferenceLine y={k[3]} stroke={T.ink} strokeDasharray="5 4" />}
              {lines.baseline && <ReferenceLine y={ref.baseline} stroke="#5E5A8C" strokeWidth={2} />}
              {lines.best && <ReferenceLine y={ref.best} stroke={T.good} strokeDasharray="2 3" strokeWidth={2} />}
              <Line dataKey="actual" name="Trend" stroke={mod.color} strokeWidth={2} dot={{ r: 3 }} legendType="none" connectNulls={false} />
              {lines.forecast && <Line dataKey="forecast" name="Forecast" stroke={mod.color} strokeWidth={2} strokeDasharray="6 4" dot={{ r: 3, fill: "#fff" }} />}
            </ComposedChart>
          </ResponsiveContainer>
          <div style={{ fontSize: 11, color: T.muted }}>Baseline and best month come from the history loaded in Setup ({ref.months} months). Forecast continues the last three months' trend.</div>
          <CalloutStrip periods={MONTHS} list={co.list} />
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start", background: T.cream, borderRadius: 10, padding: "10px 12px", marginTop: 8 }}>
            {(k[4] === "up" ? k[5][5] >= k[5][0] : k[5][5] <= k[5][0]) ? <TrendingUp size={18} color={T.good} aria-hidden="true" /> : <TrendingDown size={18} color={T.bad} aria-hidden="true" />}
            <div style={{ fontSize: 13, color: T.ink, lineHeight: 1.5 }}><strong>Trend analysis.</strong> {trendText(k, skip)}</div>
          </div>
          <CalloutPanel key={k[0]} periods={MONTHS} co={co} />
          <KpiNotesAndData key={`nd-${k[0]}`} moduleId={moduleId} kpi={k[0]} />
        </Card>
        <MixCard moduleId={moduleId} list={sc.register === "karoo" ? karooMix(moduleId, sc) : SAMPLE_COS[sc.register] ? sampleMix(sc.register, moduleId, sc) : undefined} />
        </div>
      </div>
      {!karoo && moduleId === "finance" && <FinancePosition />}
      {DRILLS[moduleId] && (
        <div style={{ display: "grid", gap: 16 }}>
          {DRILLS[moduleId].map((m) => (
            <Card key={m} title={{ tonnes: "Production: drill down to the asset", downtime: "Downtime: drill down to the asset", availability: "Availability: drill down to the asset", spend: "Procurement spend: drill down to the asset" }[m]} aside="Select a bar to go a level deeper">
              <DrillChart metric={m} />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/** Company dashboard header: each function's lead KPI as a card. Select one to open that function's dashboard. */
export function FunctionCards({ onPick }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 12 }}>
      {MODULES.map((m) => {
        const k = Object.values(functionKpis(m.id))[0][0];
        const st = status(k);
        return <StatCard key={m.id} color={m.color} label={`${m.short || m.label}: ${k[0]}`} value={show(k[2], k[1])} unit={`target ${show(k[3], k[1])}`} delta={tone[st][2]} good={st === "green" ? true : st === "red" ? false : undefined} spark={k[5]} onClick={() => onPick(m.id)} />;
      })}
    </div>
  );
}

/** Function picker plus the chosen dashboard. With a function in view, opens on that function. */
export function ReportDashboards({ mod, company }) {
  const [view, setView] = useState(mod ? mod.id : "company");
  const current = mod ? mod.id : view;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      {!mod && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {[{ id: "company", label: "Company dashboard", icon: "grid", color: T.shale }, ...MODULES.map((m) => ({ id: m.id, label: m.short || m.label, icon: m.icon, color: m.color }))].map((x) => {
            const on = x.id === current;
            return (
              <button key={x.id} onClick={() => setView(x.id)} aria-pressed={on} style={{ display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${on ? x.color : T.line}`, background: on ? x.color : "#fff", color: on ? "#fff" : T.ink, borderRadius: 999, padding: "6px 12px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                <Icon name={x.icon} size={14} color={on ? "#fff" : x.color} /> {x.label}
              </button>
            );
          })}
        </div>
      )}
      {current === "company" ? <><FunctionCards onPick={setView} />{company}</> : <FunctionDashboard key={current} moduleId={current} />}
    </div>
  );
}


/** On a function's KPIs page: its KPI catalogue by category with targets, limits and where each KPI comes from. */
/** Which of this dashboard's numbers are current, out of date, missing or not applicable, and who owns each gap. */
function DataReadiness({ mod, list }) {
  const rows = list.map((k) => [k, metaFor(mod, k)]).filter(([, m]) => m.state !== "current");
  if (!rows.length) return <div style={{ fontSize: 12, color: T.body }}><strong style={{ color: T.good }}>All {list.length} KPIs have current data</strong>, updated 10 Dec.</div>;
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", background: "#fff", border: `1px solid ${T.line}`, borderRadius: 12, padding: "8px 12px", fontSize: 12 }}>
      <strong style={{ color: T.ink }}>Data: {list.length - rows.length} of {list.length} current.</strong>
      {rows.map(([k, m]) => <span key={k[0]} style={{ borderLeft: `4px solid ${DATA_LABEL[m.state][1]}`, paddingLeft: 6, color: T.body }}><strong style={{ color: T.ink }}>{k[0]}</strong>: {DATA_LABEL[m.state][0].toLowerCase()}{m.asOf ? ` (${m.asOf})` : ""}{m.gap ? `. ${m.gap}` : ""}</span>)}
    </div>
  );
}

export function FunctionKpiTargets({ mod }) {
  const { sc } = useKpiSource();
  const { fnModes } = useSetup();
  const cats = startingKpis(sc, fnModes, mod.id);
  return cats ? <KpiTargetsTable mod={mod} cats={cats} sc={sc} /> : null;
}

function KpiTargetsTable({ mod, cats, sc }) {
  const idOf = targetIdsOf(cats);
  const priorities = (FUNCTION_STRATEGY.find((f) => f.module === mod.id) || { priorities: [] }).priorities;
  const priorityOf = (name) => (priorities.find((p) => p.kpi.toLowerCase() === name.toLowerCase()) || {}).title;
  const [targets, setTargets] = useSession(targetsKey(mod.id, sc), {});
  const [open, setOpen] = useState(null);
  const all = Object.values(cats).flat();
  const counts = { current: 0, stale: 0, missing: 0, na: 0 };
  all.forEach((k) => { counts[metaFor(mod, k).state] += 1; });
  return (
    <Card title={`${mod.label} KPIs and targets`} aside="Open a KPI to see where its numbers come from and who set its target" accent={mod.color}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", fontSize: 12, marginBottom: 8 }}>
        {Object.entries(counts).filter(([, n]) => n).map(([st, n]) => <span key={st} style={{ borderLeft: `4px solid ${DATA_LABEL[st][1]}`, paddingLeft: 6, color: T.body }}><strong style={{ color: T.ink }}>{n}</strong> {DATA_LABEL[st][0].toLowerCase()}</span>)}
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 720 }}>
          <thead><tr>{["", "KPI", "Why we track it", "Owner", "Now", "Target", "Status"].map((h, i) => <th key={i} style={th}>{h}</th>)}</tr></thead>
          <tbody>{Object.entries(cats).map(([cat, list], ci) => (
            <React.Fragment key={cat}>
              <tr><td colSpan={7} style={{ padding: "10px 10px 4px", fontSize: 12, fontWeight: 800, color: SERIES[ci % SERIES.length] }}>{cat}</td></tr>
              {list.map((k) => {
                const tid = idOf(cat, k[0]); const typed = targets[tid] ?? k[3]; const kk = withTargets({ [cat]: [k] }, { [k[0]]: typed })[cat][0]; const t = kk[3]; const st = status(kk);
                const amber = k[4] === "up" ? +(t * 0.95).toFixed(2) : +(t * 1.05).toFixed(2);
                const m = metaFor(mod, k, priorityOf(k[0])); const isOpen = open === k[0];
                const noData = m.state === "missing" || m.state === "na";
                return (
                  <React.Fragment key={k[0]}>
                    <tr style={{ background: isOpen ? tint(mod.color, "0A") : "transparent" }}>
                      <td style={{ ...td, width: 26 }}><button onClick={() => setOpen(isOpen ? null : k[0])} aria-expanded={isOpen} aria-label={`${isOpen ? "Hide" : "Show"} detail for ${k[0]}`} style={{ border: "none", background: "none", cursor: "pointer", padding: 0, display: "grid" }}>{isOpen ? <ChevronDown size={16} color={T.muted} /> : <ChevronRight size={16} color={T.muted} />}</button></td>
                      <td style={{ ...td, fontWeight: 600, color: T.ink }}>{k[0]}{m.agreements.length > 0 && <div style={{ fontSize: 11, color: P.petrol, fontWeight: 700 }}>Also in {m.agreements.length === 1 ? "an agreement" : `${m.agreements.length} agreements`}</div>}{m.shared && <div style={{ fontSize: 11, color: "#5E7D45", fontWeight: 700 }}>Shared: owned by {m.shared === "supply" ? "Supply" : m.shared}, same definition</div>}</td>
                      <td style={td}><Pill color={m.why.startsWith("Strategy") ? "#fff" : T.body} bg={m.why.startsWith("Strategy") ? mod.color : "#EEEEEE"}>{m.why.startsWith("Strategy") ? "Strategy" : "Sector pack"}</Pill></td>
                      <td style={{ ...td, fontSize: 13 }}>{m.owner}</td>
                      <td style={{ ...td, fontWeight: 700, color: noData ? T.muted : T.ink, whiteSpace: "nowrap" }}>{noData ? "No value" : show(k[2], k[1])}{m.state === "stale" && <div style={{ fontSize: 11, fontWeight: 600, color: DATA_LABEL.stale[1] }}>as of {m.asOf}</div>}</td>
                      <td style={td}><input aria-label={`Target for ${k[0]}`} type="number" value={typed} onChange={(e) => setTargets({ ...targets, [tid]: e.target.value })} style={{ width: 80, border: `1px solid ${T.line}`, borderRadius: 7, padding: "4px 6px", fontSize: 13 }} /> <span style={{ fontSize: 12, color: T.muted }}>{k[1]}</span></td>
                      <td style={td}>{noData || m.state === "stale" ? <Pill color={DATA_LABEL[m.state][1]} bg={tint(DATA_LABEL[m.state][1], "1A")}>{DATA_LABEL[m.state][0]}</Pill> : <Pill color={tone[st][0]} bg={tone[st][1]}>{tone[st][2]}</Pill>}</td>
                    </tr>
                    {isOpen && (
                      <tr><td colSpan={7} style={{ ...td, background: tint(mod.color, "0A") }}>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12, fontSize: 13, color: T.body }}>
                          <div><div style={{ fontSize: 11, fontWeight: 800, color: T.muted }}>Why we track it</div>{m.why}</div>
                          <div><div style={{ fontSize: 11, fontWeight: 800, color: T.muted }}>Where the actuals come from</div>{m.source}{m.basis && <div style={{ marginTop: 4 }}>Counted as: {m.basis}</div>}</div>
                          <div><div style={{ fontSize: 11, fontWeight: 800, color: T.muted }}>Who set the target</div>{m.authority}
                            <div style={{ marginTop: 4 }}>{m.history.map(([when, v]) => <div key={when}>{when}: <strong style={{ color: T.ink }}>{show(v, k[1])}</strong></div>)}</div>
                          </div>
                          <div><div style={{ fontSize: 11, fontWeight: 800, color: T.muted }}>Data</div>
                            <span style={{ color: DATA_LABEL[m.state][1], fontWeight: 700 }}>{DATA_LABEL[m.state][0]}</span>{m.asOf && m.state !== "current" ? `, last updated ${m.asOf}` : m.state === "current" ? `, updated ${m.asOf}` : ""}
                            {m.gap && <div style={{ marginTop: 4 }}>{m.gap}</div>}
                          </div>
                          <div><div style={{ fontSize: 11, fontWeight: 800, color: T.muted }}>How it is judged</div>{k[4] === "up" ? "Higher is better" : "Lower is better"}; close (amber) from {show(amber, k[1])}. {isPlanKpi(mod.id, k[0]) ? "Forecast and planned, then reported." : "Captured in Execute and reported."}</div>
                          {m.agreements.length > 0 && <div><div style={{ fontSize: 11, fontWeight: 800, color: T.muted }}>Targets in signed agreements</div>{m.agreements.map(([doc, v, scope]) => <div key={doc}><strong style={{ color: T.ink }}>{v}</strong> · {doc} · {scope}</div>)}<div style={{ fontSize: 11, color: T.muted, marginTop: 2 }}>Judged separately from our own target. Changed only when the agreement changes.</div></div>}
                        </div>
                      </td></tr>
                    )}
                  </React.Fragment>
                );
              })}
            </React.Fragment>
          ))}</tbody>
        </table>
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>"Strategy" KPIs come from {mod.label}'s priorities; the rest come from the sector pack. Missing, out-of-date and not-applicable data is shown as such, never as zero. Add or remove KPIs in the suggestions below.</div>
    </Card>
  );
}

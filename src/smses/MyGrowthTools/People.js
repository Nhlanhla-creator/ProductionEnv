import { cachedCallable } from "../../ai/aiCache";

import ChartPeriodFilters from './shared/ChartPeriodFilters';

import usePerformanceSection from "../../hooks/usePerformanceSection";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { Chart, Pie } from "react-chartjs-2";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { getFunctions } from "firebase/functions";
import { db, auth } from "../../firebaseConfig";
import { onAuthStateChanged } from "firebase/auth";
import ChartDataLabels from "chartjs-plugin-datalabels";
import { isTestEnvironment } from "./shared/csvUploadUtils";
import AiDataGenModal from "./shared/AiDataGenModal";
import { getProfileOwnerId } from "../../utils/profile-context";
import {
  Eye, LineChart as LineChartIcon, Lightbulb, Plus, StickyNote, X, Save, Pencil, Info,
  ArrowUpDown, ArrowUp, ArrowDown, ChevronDown, ChevronUp, ChevronRight, ChevronLeft,
  CheckCircle2, AlertTriangle, XCircle, ClipboardList, Download, RefreshCw, Columns3,
  ExternalLink, Square, CheckSquare, ArrowLeft, Calendar, SlidersHorizontal,
  Database, Sparkles, Sigma, Settings2, EyeOff, Palette, Check, Users, Trash2,
  FileText, Printer, FileSpreadsheet,
} from "lucide-react";
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, ArcElement, Title, Tooltip, Legend, Filler, BarController, LineController, ScatterController,
} from "chart.js";

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Title, Tooltip, Legend, Filler, BarController, LineController, ScatterController);

const functions = getFunctions();

const T = {
  ink: "#2d201c", body: "#3b2b26", muted: "#6b5b55", faint: "#8a7a74",
  line: "#ded8d4", lineSoft: "#e9e3df", lineStrong: "#b0a29b",
  bg: "#ffffff", panel: "#faf8f7", raised: "#f2eeec",
  accent: "#372C27", accentSoft: "#6b4f47", accentTint: "#f4efec",
  header: "#33231e",
  green: "#166534", greenBg: "#f0fdf4",
  amber: "#92400e", amberBg: "#fffbeb",
  red: "#991b1b", redBg: "#fef2f2",
  blue: "#1e40af",
};

const RAPS_CATEGORIES = [
  { name: "Strategy & Execution", color: "#2563eb" },
  { name: "Financial Performance", color: "#c2410c" },
  { name: "Operational Performance", color: "#6d28d9" },
  { name: "People", color: "#be185d" },
  { name: "ESG Impact", color: "#4d7c0f" },
  { name: "Marketing & Sales", color: "#0e7490" },
  { name: "General", color: "#57534e" },
];
const ACTION_STATUSES = ["Not Done", "In Progress", "Done"];
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

const PERIODS = [
  { key: "custom", label: "Selected dates" },
  { key: "last_week",    label: "Last week" },
  { key: "this_week",    label: "This week" },
  { key: "last_month",   label: "Last month" },
  { key: "this_month",   label: "This month" },
  { key: "last_quarter", label: "Last quarter" },
  { key: "this_quarter", label: "This quarter" },
  { key: "last_year",    label: "Last year" },
  { key: "this_year",    label: "This year" },
];
const PERIOD_LABEL = Object.fromEntries(PERIODS.map((p) => [p.key, p.label]));
const PERIOD_PREFIX = {
  custom: "Selected dates",
  last_week: "Last week", this_week: "This week",
  last_month: "Last month", this_month: "This month",
  last_quarter: "Last quarter", this_quarter: "This quarter",
  last_year: "Last year", this_year: "This year",
};

const startOfWeek = (d) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = x.getDay();
  const diff = (day === 0 ? -6 : 1 - day);
  x.setDate(x.getDate() + diff);
  return x;
};
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const monthStart = (y, m) => new Date(y, m, 1);
const monthEnd = (y, m) => new Date(y, m + 1, 0, 23, 59, 59, 999);
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const addMonths = (d, n) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; };

const fyStartMonthFromEnd = (end) => {
  if (!end) return 0;
  const m = Number(String(end).split("-")[1]);
  return Number.isFinite(m) && m >= 1 && m <= 12 ? m % 12 : 0;
};
const fyStartYearOf = (date, sm) => (date.getMonth() >= sm ? date.getFullYear() : date.getFullYear() - 1);
const fyLabel = (sy, sm) => (sm === 0 ? `${sy}` : `${sy}/${String(sy + 1).slice(2)}`);

const fyMonths = (sy, sm) =>
  Array.from({ length: 12 }, (_, i) => {
    const d = new Date(sy, sm + i, 1);
    return {
      key: `M:${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: `${MONTHS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`,
      long: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`,
      year: d.getFullYear(), month: d.getMonth(), index: i,
    };
  });

const fyQuarters = (sy, sm) => {
  const months = fyMonths(sy, sm);
  return [0,1,2,3].map((q) => {
    const s = months.slice(q * 3, q * 3 + 3);
    return { key: `Q${q + 1}`, label: `Q${q + 1}`, range: `${s[0].label} – ${s[2].label}`, months: s, index: q };
  });
};
const currentMonthKey = () => { const d = new Date(); return `M:${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`; };

const LOCALE = "en-US";
const trimNum = (n) => {
  if (!Number.isFinite(n)) return "";
  const abs = Math.abs(n), dp = abs >= 100 ? 0 : abs >= 10 ? 1 : 2;
  return Number(n.toFixed(dp)).toLocaleString(LOCALE, { maximumFractionDigits: dp });
};

const fmtValue = (raw, kpi, { signed = false, bare = false } = {}) => {
  if (raw === null || raw === undefined || raw === "") return "—";
  if (kpi?.options) {
    const found = kpi.options.find((o) => String(o.value) === String(raw));
    return raw === "Mixed" ? "Mixed" : found ? found.label : "—";
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) return "—";
  const sign = signed && n > 0 ? "+" : "";
  if (kpi?.units === "%") return `${sign}${trimNum(n)}${bare ? "" : "%"}`;
  if (kpi?.units === "R") {
    const abs = Math.abs(n);
    if (abs >= 1_000_000) return `${sign}${bare ? "" : "R "}${(n / 1_000_000).toLocaleString(LOCALE, { maximumFractionDigits: 2 })}m`;
    if (abs >= 1_000) return `${sign}${bare ? "" : "R "}${(n / 1_000).toLocaleString(LOCALE, { maximumFractionDigits: 1 })}k`;
    return `${sign}${bare ? "" : "R "}${n.toLocaleString(LOCALE, { maximumFractionDigits: 0 })}`;
  }
  const suffix = !bare && kpi?.units && !["#","%","R"].includes(kpi.units) ? ` ${kpi.units}` : "";
  return `${sign}${trimNum(n)}${suffix}`;
};

const parseNum = (v) => { if (v === null || v === undefined || (typeof v === "string" && !v.trim())) return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const uid = () => (typeof crypto !== "undefined" && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}_${Math.random().toString(36).slice(2,9)}`;
const errText = (e) => String(e?.message ?? e ?? "Unknown error");
const fmtDMY = (d) => { if (!d) return ""; const x = new Date(d); return Number.isNaN(x.getTime()) ? "" : `${String(x.getDate()).padStart(2,"0")}/${String(x.getMonth()+1).padStart(2,"0")}/${x.getFullYear()}`; };
const rollUp = (values, mode) => {
  const nums = values.filter((v) => Number.isFinite(v));
  if (!nums.length) return null;
  const sum = nums.reduce((a, b) => a + b, 0);
  return mode === "sum" ? sum : sum / nums.length;
};
const mean = (arr) => { const n = arr.filter((v) => Number.isFinite(v)); return n.length ? n.reduce((a,b)=>a+b,0) / n.length : null; };
const div = (a, b) => (Number.isFinite(a) && Number.isFinite(b) && b !== 0 ? a / b : null);

const DOC = {
  prod: "_productivity",
  cap: "_capabilityTraining",
  exec: "_executionCapacity",
  stab: "_stabilityContinuity",
  comp: "_employeeComposition",
  track: "_employeeTracking",
  term: "_terminationData",
  hire: "_newHireData",
  pnl: "_pnlManual",
  bs: "_capitalStructure",
};

const atPath = (obj, path) => path.reduce((o, k) => (o == null ? undefined : o[k]), obj);
const numAt = (docs, src, path, mi) => {
  const arr = atPath(docs[src], path);
  if (!Array.isArray(arr)) return null;
  const n = parseFloat(arr[mi]);
  return Number.isFinite(n) ? n : null;
};
const scalarAt = (docs, src, path) => {
  const v = atPath(docs[src], path);
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
};

const buildContext = (docs, mi) => ({
  revenuePerEmployee: numAt(docs, "prod", ["productivityData","revenuePerEmployee","actual"], mi),
  revenuePerEmployeeB: numAt(docs, "prod", ["productivityData","revenuePerEmployee","budget"], mi),
  laborCostPercentage: numAt(docs, "prod", ["productivityData","laborCostPercentage","actual"], mi),
  laborCostPercentageB: numAt(docs, "prod", ["productivityData","laborCostPercentage","budget"], mi),
  salesVolumePerEmployee: numAt(docs, "prod", ["productivityData","salesVolumePerEmployee","actual"], mi),
  salesVolumePerEmployeeB: numAt(docs, "prod", ["productivityData","salesVolumePerEmployee","budget"], mi),
  overtimeHours: numAt(docs, "prod", ["productivityData","overtimeHours","actual"], mi),
  overtimeHoursB: numAt(docs, "prod", ["productivityData","overtimeHours","budget"], mi),
  trainingSpendAmount: numAt(docs, "cap", ["capabilityData","trainingSpendAmount","actual"], mi),
  trainingSpendAmountB: numAt(docs, "cap", ["capabilityData","trainingSpendAmount","budget"], mi),
  trainingSpendPercentage: numAt(docs, "cap", ["capabilityData","trainingSpendPercentage","actual"], mi),
  trainingSpendPercentageB: numAt(docs, "cap", ["capabilityData","trainingSpendPercentage","budget"], mi),
  trainingFocus: numAt(docs, "cap", ["capabilityData","trainingFocus","actual"], mi),
  trainingFocusB: numAt(docs, "cap", ["capabilityData","trainingFocus","budget"], mi),
  headCount: scalarAt(docs, "comp", ["employeeData","headCount"]),
  targetHeadCount: scalarAt(docs, "comp", ["employeeData","targetHeadCount"]),
  criticalFunctionsSinglePoint: numAt(docs, "exec", ["executionData","criticalFunctionsSinglePoint"], mi),
  criticalRolesWith2IC: numAt(docs, "exec", ["executionData","criticalRolesWith2IC"], mi),
  overallTurnover: numAt(docs, "stab", ["stabilityData","overallTurnover"], mi),
  criticalRoleTurnover: numAt(docs, "stab", ["stabilityData","criticalRoleTurnover"], mi),
  workforceMovements: numAt(docs, "stab", ["stabilityData","workforceMovements"], mi),
  contractorDependence: numAt(docs, "stab", ["stabilityData","contractorDependence"], mi),
});

const K = (o) => ({
  id: o.id, name: o.name, units: o.units, direction: o.direction || "higher",
  aggregate: o.aggregate || "avg", meaning: o.meaning, measured: o.measured,
  actual: o.actual, budget: o.budget || (() => null),
  benchmark: o.benchmark ?? null, options: o.options || null, field: o.field || null,
});

const FOCUS_OPTIONS = [
  { value: 1, label: "Technical" },
  { value: 2, label: "Leadership" },
  { value: 3, label: "Compliance" },
];

const TAB_DEFS = [
  {
    id: "summary", name: "People Overview",
    categories: [
      { name: "Execution Capacity", kpis: [
        K({ id: "headCount", name: "Head Count", units: "#", direction: "match", aggregate: "avg",
          field: { src: "comp", scalar: true, a: ["employeeData","headCount"], b: ["employeeData","targetHeadCount"] },
          meaning: "How many people are on the books, against the target you set. The gap is your open vacancies.",
          measured: "=COUNTA(EmployeeRegister)\n\nTarget head count is the planned establishment. Vacancies = Target − Actual.",
          actual: (c) => c.headCount, budget: (c) => c.targetHeadCount }),
        K({ id: "criticalFunctionsSinglePoint", name: "% Critical Functions Dependent on 1 Person", units: "%", direction: "lower", aggregate: "avg",
          benchmark: 20,
          field: { src: "exec", a: ["executionData","criticalFunctionsSinglePoint"] },
          meaning: "How much of the organisation would stop if one particular person didn't come in. This is key-person risk in a single number.",
          measured: "=COUNTIF(SinglePointFlag, \"Yes\") / COUNTA(CriticalFunctions) * 100\n\nUnder 20% is where you want to be.",
          actual: (c) => c.criticalFunctionsSinglePoint }),
        K({ id: "criticalRolesWith2IC", name: "% Critical Roles with 2IC", units: "%", direction: "higher", aggregate: "avg",
          benchmark: 80,
          field: { src: "exec", a: ["executionData","criticalRolesWith2IC"] },
          meaning: "The share of critical roles with a named, capable second-in-command. Your succession cover, measured.",
          measured: "=COUNTIF(HasSecond, \"Yes\") / COUNTA(CriticalRoles) * 100\n\nAbove 80% is a resilient organisation.",
          actual: (c) => c.criticalRolesWith2IC }),
      ]},
      { name: "Productivity & Efficiency", kpis: [
        K({ id: "revenuePerEmployee", name: "Revenue per Employee", units: "R", direction: "higher", aggregate: "avg",
          benchmark: 500000,
          field: { src: "prod", a: ["productivityData","revenuePerEmployee","actual"], b: ["productivityData","revenuePerEmployee","budget"] },
          meaning: "How much revenue each person on the payroll brings in. The cleanest single read on whether output is scaling with headcount.",
          measured: "=SUM(Revenue) / AVERAGE(Headcount)\n\nWhere Revenue comes from the P&L and Headcount from the Balance Sheet's additional metrics. Format as Currency (R, 0 decimals).",
          actual: (c) => c.revenuePerEmployee, budget: (c) => c.revenuePerEmployeeB }),
        K({ id: "laborCostPercentage", name: "Labour Cost % of Revenue", units: "%", direction: "lower", aggregate: "avg",
          benchmark: 35,
          field: { src: "prod", a: ["productivityData","laborCostPercentage","actual"], b: ["productivityData","laborCostPercentage","budget"] },
          meaning: "The share of every rand of revenue that goes to paying people. Rises when hiring outpaces output.",
          measured: "=SUM(Salaries) / SUM(Revenue) * 100\n\nBoth from the P&L. Format as Percentage (1 decimal).",
          actual: (c) => c.laborCostPercentage, budget: (c) => c.laborCostPercentageB }),
        K({ id: "salesVolumePerEmployee", name: "Sales Volume per Employee", units: "units", direction: "higher", aggregate: "avg",
          benchmark: 100,
          field: { src: "prod", a: ["productivityData","salesVolumePerEmployee","actual"], b: ["productivityData","salesVolumePerEmployee","budget"] },
          meaning: "Units shifted per person. Useful where revenue is distorted by pricing changes.",
          measured: "=SUM(UnitsSold) / AVERAGE(Headcount)",
          actual: (c) => c.salesVolumePerEmployee, budget: (c) => c.salesVolumePerEmployeeB }),
        K({ id: "overtimeHours", name: "Overtime Hours", units: "hrs", direction: "lower", aggregate: "sum",
          benchmark: 10,
          field: { src: "prod", a: ["productivityData","overtimeHours","actual"], b: ["productivityData","overtimeHours","budget"] },
          meaning: "Hours worked beyond contract. Persistent overtime usually means understaffing or a process that isn't working.",
          measured: "=SUM(OvertimeHours)\n\nFrom the timekeeping register for the month.",
          actual: (c) => c.overtimeHours, budget: (c) => c.overtimeHoursB }),
      ]},
      { name: "Capability & Training", kpis: [
        K({ id: "trainingSpendAmount", name: "Training Spend (R)", units: "R", direction: "higher", aggregate: "sum",
          benchmark: 50000,
          field: { src: "cap", a: ["capabilityData","trainingSpendAmount","actual"], b: ["capabilityData","trainingSpendAmount","budget"] },
          meaning: "What the organisation actually put into developing its people this month, in rand.",
          measured: "=SUM(TrainingSpend)\n\nFrom the Balance Sheet's additional metrics, or entered directly.",
          actual: (c) => c.trainingSpendAmount, budget: (c) => c.trainingSpendAmountB }),
        K({ id: "trainingSpendPercentage", name: "Training Spend (% of payroll)", units: "%", direction: "higher", aggregate: "avg",
          benchmark: 3,
          field: { src: "cap", a: ["capabilityData","trainingSpendPercentage","actual"], b: ["capabilityData","trainingSpendPercentage","budget"] },
          meaning: "Training spend measured against the wage bill — the fair way to compare year on year as you grow.",
          measured: "=SUM(TrainingSpend) / SUM(Payroll) * 100\n\nUnder 1% is under-investing; 3% and above is an organisation building capability.",
          actual: (c) => c.trainingSpendPercentage, budget: (c) => c.trainingSpendPercentageB }),
        K({ id: "trainingFocus", name: "Training Focus", units: "focus", direction: "match", aggregate: "avg",
          options: FOCUS_OPTIONS,
          field: { src: "cap", a: ["capabilityData","trainingFocus","actual"], b: ["capabilityData","trainingFocus","budget"] },
          meaning: "Where the training effort went this month — technical skills, leadership, or compliance.",
          measured: "Captured as a category rather than calculated.\n\n=INDEX({\"Technical\";\"Leadership\";\"Compliance\"}, FocusCode)\n\nRotate the focus so no one area is neglected across a year.",
          actual: (c) => c.trainingFocus, budget: (c) => c.trainingFocusB }),
      ]},
      { name: "Stability & Continuity", kpis: [
        K({ id: "overallTurnover", name: "Overall Turnover (% Annually)", units: "%", direction: "lower", aggregate: "avg",
          benchmark: 15,
          field: { src: "stab", a: ["stabilityData","overallTurnover"] },
          meaning: "The share of your people who leave in a year. Replacing someone costs between half and twice their salary, so this is a cost line as much as a culture signal.",
          measured: "=COUNTA(Terminations) / AVERAGE(Headcount) * 100\n\nUnder 15% overall, under 10% voluntary.",
          actual: (c) => c.overallTurnover }),
        K({ id: "criticalRoleTurnover", name: "Critical Role Turnover", units: "%", direction: "lower", aggregate: "avg",
          benchmark: 10,
          field: { src: "stab", a: ["stabilityData","criticalRoleTurnover"] },
          meaning: "Turnover in the roles that are hardest to replace. Far more damaging than the headline turnover figure.",
          measured: "=COUNTIFS(Terminations, CriticalFlag=\"Yes\") / COUNTA(CriticalRoles) * 100\n\nUnder 10% annually.",
          actual: (c) => c.criticalRoleTurnover }),
        K({ id: "workforceMovements", name: "Workforce Movements", units: "#", direction: "higher", aggregate: "sum",
          field: { src: "stab", a: ["stabilityData","workforceMovements"] },
          meaning: "Net change in headcount — hires less exits. Positive is growth; large swings either way point to unstable planning.",
          measured: "=COUNTA(NewHires) - COUNTA(Terminations)",
          actual: (c) => c.workforceMovements }),
        K({ id: "contractorDependence", name: "Contractor Dependence", units: "%", direction: "lower", aggregate: "avg",
          benchmark: 20,
          field: { src: "stab", a: ["stabilityData","contractorDependence"] },
          meaning: "How much of the workforce sits outside permanent employment. Flexible, but knowledge walks out with them.",
          measured: "=COUNTIF(ContractType, \"Contract\") / COUNTA(Workforce) * 100\n\nOver 30% is worth a conversion plan.",
          actual: (c) => c.contractorDependence }),
      ]},
    ],
  },
  {
    id: "capability", name: "Capability",
    categories: [
      { name: "Employee Development Tracking", panel: "tracking", kpis: [] },
      { name: "Employee Qualification & Clearance", panel: "qualification", kpis: [] },
    ],
  },
  {
    id: "capacity", name: "Capacity",
    categories: [
      { name: "Founder Operational Load", panel: "capacityLoad", kpis: [] },
      { name: "Average Span of Control", panel: "capacitySpan", kpis: [] },
      { name: "Workforce Register", panel: "workforceRegister", kpis: [] },
    ],
  },
  {
    id: "stability", name: "Stability & Continuity",
    categories: [
      { name: "Termination Records", panel: "recordsTerm", kpis: [] },
      { name: "New Hire Records", panel: "recordsHire", kpis: [] },
    ],
  },
];

const S = {
  green: { key: "green", label: "On target", color: T.green, bg: T.greenBg },
  amber: { key: "amber", label: "Needs attention", color: T.amber, bg: T.amberBg },
  red: { key: "red", label: "Critical", color: T.red, bg: T.redBg },
  none: { key: "none", label: "No target", color: T.faint, bg: T.raised },
};
const statusFromPair = (kpi, budget, actual) => {
  if (kpi.options) {
    if (budget === null || actual === null || budget === "Mixed" || actual === "Mixed") return S.none;
    return String(budget) === String(actual) ? S.green : S.red;
  }
  const b = parseNum(budget), a = parseNum(actual);
  if (!Number.isFinite(b) || !Number.isFinite(a)) return S.none;
  if (kpi.direction === "match") {
    if (b === 0) return Math.abs(a) < 0.001 ? S.green : Math.abs(a) <= 1 ? S.amber : S.red;
    const drift = Math.abs(a - b) / Math.abs(b);
    return drift <= 0.05 ? S.green : drift <= 0.20 ? S.amber : S.red;
  }
  const favourable = kpi.direction === "lower" ? b - a : a - b;
  if (b === 0) return favourable >= 0 ? S.green : S.red;
  const drift = favourable / Math.abs(b);
  return drift >= -0.0200000001 ? S.green : drift >= -0.15 ? S.amber : S.red;
};
const varianceFavourable = (kpi, v) => {
  if (v === null) return null;
  if (kpi.direction === "match") return Math.abs(v) < 0.001;
  return kpi.direction === "higher" ? v >= 0 : v <= 0;
};
const StatusIcon = ({ status, size = 22 }) => {
  const p = { size, color: status.color, strokeWidth: 2.2 };
  if (status.key === "green") return <CheckCircle2 {...p} />;
  if (status.key === "amber") return <AlertTriangle {...p} />;
  if (status.key === "red") return <XCircle {...p} />;
  return <Info {...p} />;
};

const monthEntry = (kpi, year, mi) =>
  kpi.entries?.[`M:${year}-${String(mi + 1).padStart(2, "0")}`] || { actual: null, budget: null };

const resolveMonth = (kpi, year, mi) => monthEntry(kpi, year, mi);

const localDate = value => { const [year, month, day = 1] = String(value).split("-").map(Number); return new Date(year, month - 1, day); };
const dayKeyOf = date => `D:${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const rangeRows = (kpi, from, to) => {
  const rows = [];
  for (let date = monthStart(from.getFullYear(), from.getMonth()); date <= to; date = new Date(date.getFullYear(), date.getMonth() + 1, 1)) {
    if (date < startOfDay(from) || startOfDay(monthEnd(date.getFullYear(), date.getMonth())) > startOfDay(to)) continue;
    const key = `M:${dayKeyOf(date).slice(2, 9)}`, value = kpi.entries?.[key] || {};
    rows.push({ key, label: `${MONTHS[date.getMonth()]} ${date.getFullYear()}`, budget: parseNum(value.budget), actual: parseNum(value.actual) });
  }
  return rows;
};
const rollupRange = (kpi, from, to) => {
  const rows = rangeRows(kpi, from, to);
  if (kpi.options) {
    const category = field => { const values = [...new Set(rows.map(row => row[field]).filter(value => kpi.options.some(option => String(option.value) === String(value))))]; return values.length > 1 ? "Mixed" : values[0] ?? null; };
    return {actual: category("actual"), budget: category("budget")};
  }
  return { actual: rollUp(rows.map(row => row.actual), kpi.aggregate), budget: rollUp(rows.map(row => row.budget), kpi.aggregate) };
};

const periodWindow = (period, fy) => {
  if (period === "custom" && fy.range) return [localDate(fy.range.from), localDate(fy.range.to)];
  const now = new Date();
  const today = startOfDay(now);

  switch (period) {
    case "this_week": {
      const s = startOfWeek(now);
      return [s, addDays(s, 6)];
    }
    case "last_week": {
      const s = addDays(startOfWeek(now), -7);
      return [s, addDays(s, 6)];
    }
    case "this_month":
      return [monthStart(now.getFullYear(), now.getMonth()), monthEnd(now.getFullYear(), now.getMonth())];
    case "last_month": {
      const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      return [monthStart(d.getFullYear(), d.getMonth()), monthEnd(d.getFullYear(), d.getMonth())];
    }
    case "this_quarter": {
      const q = Math.floor(now.getMonth() / 3);
      const s = new Date(now.getFullYear(), q * 3, 1);
      const e = monthEnd(now.getFullYear(), q * 3 + 2);
      return [s, e];
    }
    case "last_quarter": {
      const q = Math.floor(now.getMonth() / 3) - 1;
      const y = q < 0 ? now.getFullYear() - 1 : now.getFullYear();
      const qq = ((q % 4) + 4) % 4;
      const s = new Date(y, qq * 3, 1);
      const e = monthEnd(y, qq * 3 + 2);
      return [s, e];
    }
    case "this_year": {
      const sy = fy.startYear;
      const sm = fy.startMonth;
      const s = new Date(sy, sm, 1);
      const e = monthEnd(sy, sm + 11);
      return [s, e];
    }
    case "last_year": {
      const sy = fy.startYear - 1;
      const sm = fy.startMonth;
      const s = new Date(sy, sm, 1);
      const e = monthEnd(sy, sm + 11);
      return [s, e];
    }
    default:
      return [monthStart(today.getFullYear(), today.getMonth()), monthEnd(today.getFullYear(), today.getMonth())];
  }
};

const periodValues = (kpi, period, fy) => rollupRange(kpi, ...periodWindow(period, fy));

const getStatus = (kpi, period, fy) => {
  const v = periodValues(kpi, period, fy);
  return statusFromPair(kpi, v.budget, v.actual);
};
const getVariance = (kpi, period, fy) => {
  if (kpi.options) return null;
  const { budget, actual } = periodValues(kpi, period, fy);
  const b = parseNum(budget), a = parseNum(actual);
  return Number.isFinite(b) && Number.isFinite(a) ? a - b : null;
};

const COLUMN_DEFS = {
  category:  { label: "Category", width: 178, tip: "The category this KPI sits under.", filter: true, sort: true, hideable: true },
  kpi:       { label: "KPI", width: 288, tip: "The metric being tracked. Click the eye to see what it means and how it is measured.", filter: true, sort: true, hideable: false },
  units:     { label: "Units", width: 90, align: "center", tip: "The unit every figure in this row is expressed in.", filter: true, sort: true, hideable: true },
  frequency: { label: "Frequency", width: 110, align: "center", tip: "People KPI figures are captured monthly.", hideable: true },
  budget:    { label: "Target", width: 132, align: "center", tip: "Your captured target, or the recommended benchmark where none is set.", sort: true, hideable: true },
  actual:    { label: "Actual", width: 132, align: "center", tip: "What was recorded for the selected period.", sort: true, hideable: true },
  variance:  { label: "Variance", width: 132, align: "center", tip: "Actual minus Target. Green means favourable for this KPI's direction.", sort: true, hideable: true },
  status:    { label: "Status", width: 104, align: "center", tip: "Green: on target. Amber: needs attention. Red: well outside target.", filter: true, sort: true, hideable: true },
};
const COLUMN_ORDER = Object.keys(COLUMN_DEFS);
const ACTIONS_KEY = "__actions__";
const columnLines = (key, period) =>
  ["budget","actual","variance"].includes(key) ? [PERIOD_PREFIX[period], COLUMN_DEFS[key].label] : [COLUMN_DEFS[key].label];

const InfoTip = ({ text, light = false }) => {
  const [rect, setRect] = useState(null);
  if (!text) return null;
  return (
    <span style={{ display: "inline-flex" }}
      onMouseEnter={(e) => setRect(e.currentTarget.getBoundingClientRect())}
      onMouseLeave={() => setRect(null)}>
      <Info size={13} strokeWidth={2} color={light ? "rgba(255,255,255,0.75)" : T.faint} style={{ cursor: "help" }} />
      {rect && typeof document !== "undefined" && createPortal(
        <div style={{ position: "fixed", top: rect.bottom + 8,
          left: Math.min(Math.max(rect.left - 110, 12), window.innerWidth - 250),
          width: "236px", background: T.ink, color: "#fff", fontSize: "12.5px",
          padding: "10px 12px", borderRadius: "8px", lineHeight: 1.5, zIndex: 3000,
          pointerEvents: "none", fontWeight: 400, letterSpacing: "normal", textTransform: "none",
          boxShadow: "0 10px 30px rgba(45,32,28,0.3)" }}>{text}</div>, document.body)}
    </span>
  );
};

const btnBase = { minHeight: "40px", boxSizing: "border-box", justifyContent: "center", whiteSpace: "nowrap", lineHeight: 1.2, padding: "9px 16px", borderRadius: "8px", fontSize: "13.5px", fontWeight: 500,
  cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "7px", fontFamily: "inherit" };
const btnPrimary = { ...btnBase, background: T.accent, color: "#fff", border: `1px solid ${T.accent}`, fontWeight: 600 };
const btnGhost = { ...btnBase, background: T.bg, color: T.body, border: `1px solid ${T.lineStrong}` };
const btnQuiet = { ...btnBase, background: "transparent", color: T.accent, border: "1px solid transparent" };
const inputS = { width: "100%", padding: "9px 11px", border: `1px solid ${T.lineStrong}`, borderRadius: "8px",
  fontSize: "13.5px", fontFamily: "inherit", boxSizing: "border-box", color: T.ink, background: T.bg, outline: "none" };

const selectS = {
  ...inputS,
  cursor: "pointer",
  appearance: "none",
  WebkitAppearance: "none",
  MozAppearance: "none",
  backgroundImage: `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%236b5b55' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'><polyline points='6 9 12 15 18 9'/></svg>")`,
  backgroundRepeat: "no-repeat",
  backgroundPosition: "right 10px center",
  backgroundSize: "14px",
  paddingRight: "34px",
};

const labelS = { display: "block", fontSize: "12.5px", fontWeight: 600, color: T.accent, marginBottom: "5px" };
const cardS = { background: T.bg, border: `1px solid ${T.line}`, borderRadius: "10px", padding: "14px 16px" };

const Modal = ({ title, subtitle, icon, onClose, children, width = 640, footer }) => (
  <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(45,32,28,0.55)",
    display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1400, padding: "20px" }}>
    <div onClick={(e) => e.stopPropagation()} style={{ background: T.bg, borderRadius: "14px", width: "100%",
      maxWidth: `${width}px`, maxHeight: "94vh", display: "flex", flexDirection: "column",
      boxShadow: "0 24px 60px rgba(45,32,28,0.28)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "18px 22px 14px", borderBottom: `1px solid ${T.line}` }}>
        <div style={{ display: "flex", gap: "11px", alignItems: "flex-start" }}>
          {icon && <span style={{ marginTop: "2px", color: T.accent }}>{icon}</span>}
          <div>
            <h3 style={{ margin: 0, fontSize: "17px", color: T.accent, fontWeight: 600, letterSpacing: "-0.2px" }}>{title}</h3>
            {subtitle && <p style={{ margin: "3px 0 0", fontSize: "13px", color: T.body }}>{subtitle}</p>}
          </div>
        </div>
        <button onClick={onClose} style={{ background: T.raised, border: "none", cursor: "pointer", color: T.body,
          width: 30, height: 30, borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <X size={15} />
        </button>
      </div>
      <div style={{ padding: "18px 22px", overflowY: "auto", flex: 1 }}>{children}</div>
      {footer && <div style={{ padding: "13px 22px", borderTop: `1px solid ${T.line}`, display: "flex",
        justifyContent: "flex-end", gap: "10px", alignItems: "center", background: T.panel, borderRadius: "0 0 14px 14px" }}>{footer}</div>}
    </div>
  </div>
);

const moveCategory = (names, from, to) => {
  const next = [...names];
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= next.length || to >= next.length) return next;
  const [name] = next.splice(from, 1);
  next.splice(to, 0, name);
  return next;
};
const CategoryOrderModal = ({ tab, onClose, onSave }) => {
  const [order, setOrder] = useState(() => tab.categories.map(category => category.name));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const save = async () => {
    setSaving(true); setError("");
    try { await onSave(order); onClose(); }
    catch (err) { setError(`Could not save category order: ${errText(err)}`); }
    finally { setSaving(false); }
  };
  const move = (from, to) => setOrder(previous => moveCategory(previous, from, to));
  return <Modal title="Order categories" subtitle={`${tab.name} · choose the order that works for you`} icon={<ArrowUpDown size={17} />}
    width={600} onClose={() => { if (!saving) onClose(); }}
    footer={<><button onClick={onClose} disabled={saving} style={btnGhost}>Cancel</button>
      <button onClick={save} disabled={saving} style={btnPrimary}><Save size={14} /> {saving ? "Saving…" : "Save order"}</button></>}>
    <p style={{ margin: "0 0 16px", fontSize: 13, color: T.muted, lineHeight: 1.6 }}>
      Move a category with the arrows, or choose its position directly. Your order is saved for this tab and used in the table, data entry screens and spreadsheets.
    </p>
    <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
      {order.map((name, index) => <li key={name} style={{ ...cardS, padding: "12px", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <span style={{ width: 28, height: 28, display: "inline-flex", alignItems: "center", justifyContent: "center", background: T.raised, color: T.muted, borderRadius: 8, fontSize: 12, fontWeight: 600 }}>{index + 1}</span>
        <span style={{ flex: "1 1 150px", minWidth: 0, fontSize: 13.5, fontWeight: 600, color: T.accent }}>{name}</span>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <select aria-label={`Position of ${name}`} value={index} disabled={saving} onChange={event => move(index, Number(event.target.value))}
            style={{ ...selectS, width: 72, height: 36, padding: "6px 10px" }}>
            {order.map((_, position) => <option key={position} value={position}>{position + 1}</option>)}
          </select>
          {[{ to: index - 1, label: "up", Icon: ArrowUp }, { to: index + 1, label: "down", Icon: ArrowDown }].map(({ to, label, Icon }) => {
            const disabled = saving || to < 0 || to >= order.length;
            return <button key={label} type="button" aria-label={`Move ${name} ${label}`} disabled={disabled} onClick={() => move(index, to)}
              style={{ ...btnGhost, minHeight: 36, width: 36, padding: 0, opacity: disabled ? 0.35 : 1, cursor: disabled ? "default" : "pointer" }}><Icon size={14} /></button>;
          })}
        </div>
      </li>)}
    </ol>
    {error && <p role="alert" style={{ fontSize: 12, color: T.red, marginBottom: 0 }}>{error}</p>}
  </Modal>;
};

const DateRangeControls = ({ fy, onChange }) => {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState("financial");
  const [year, setYear] = useState(fy.startYear);
  const [month, setMonth] = useState(dayKeyOf(new Date()).slice(2, 9));
  const [from, setFrom] = useState(fy.range?.from || dayKeyOf(new Date(fy.startYear, fy.startMonth, 1)).slice(2));
  const [to, setTo] = useState(fy.range?.to || dayKeyOf(monthEnd(fy.startYear, fy.startMonth + 11)).slice(2));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { setYear(fy.startYear); }, [fy.startYear]);
  const apply = async () => {
    let a, b;
    if (mode === "custom") { a = localDate(from); b = localDate(to); }
    else if (mode === "month") { a = localDate(month); b = monthEnd(a.getFullYear(), a.getMonth()); }
    else { a = new Date(Number(year), mode === "financial" ? fy.startMonth : 0, 1); b = monthEnd(a.getFullYear(), a.getMonth() + 11); }
    if (!Number.isFinite(+a) || !Number.isFinite(+b) || a > b || a.getFullYear() < 1900 || b.getFullYear() > 9999 || b.getFullYear() - a.getFullYear() > 100) { setError("Choose a valid date range."); return; }
    setBusy(true); setError("");
    try { await onChange({ from: dayKeyOf(a).slice(2), to: dayKeyOf(b).slice(2) }); setOpen(false); }
    catch { setError("Could not apply these dates. Please try again."); }
    finally { setBusy(false); }
  };
  const field = { display: "flex", flexDirection: "column", gap: 6, flex: "1 1 150px", minWidth: 140, maxWidth: 230 };
  const control = { ...inputS, height: 40, boxSizing: "border-box", margin: 0 };
  const caption = fy.period === "custom" && fy.range ? `${fmtDMY(localDate(fy.range.from))} – ${fmtDMY(localDate(fy.range.to))}` : PERIOD_LABEL[fy.period] || `FY ${fyLabel(fy.startYear, fy.startMonth)}`;
  return <div style={{ marginBottom: 12 }}>
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} style={{ ...btnGhost, padding: "8px 12px", gap: 9, height: 38 }}>
      <Calendar size={15} /><span style={{ color: T.muted }}>Dates</span><strong style={{ fontWeight: 600 }}>{caption}</strong><ChevronDown size={14} style={{ transform: open ? "rotate(180deg)" : undefined }} />
    </button>
    {open && <div style={{ marginTop: 8, padding: 16, background: T.panel, border: `1px solid ${T.line}`, borderRadius: 12 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: 12 }}>
        <label style={field}><span style={{ ...labelS, margin: 0 }}>View by</span><select aria-label="Date mode" style={{ ...selectS, ...control }} value={mode} onChange={e => setMode(e.target.value)}><option value="financial">Financial year</option><option value="calendar">Calendar year</option><option value="month">Month</option><option value="custom">Custom range</option></select></label>
        {(mode === "financial" || mode === "calendar") && <label style={field}><span style={{ ...labelS, margin: 0 }}>{mode === "financial" ? "Starting year" : "Year"}</span><input aria-label="Year" type="number" min="1900" max="9998" style={control} value={year} onChange={e => setYear(e.target.value)} /></label>}
        {mode === "month" && <label style={field}><span style={{ ...labelS, margin: 0 }}>Month</span><input aria-label="Month" type="month" style={control} value={month} onChange={e => setMonth(e.target.value)} /></label>}
        {mode === "custom" && <><label style={field}><span style={{ ...labelS, margin: 0 }}>From</span><input aria-label="From date" type="date" style={control} value={from} onChange={e => setFrom(e.target.value)} /></label><label style={field}><span style={{ ...labelS, margin: 0 }}>To</span><input aria-label="To date" type="date" min={from} style={control} value={to} onChange={e => setTo(e.target.value)} /></label></>}
        <button type="button" disabled={busy} style={{ ...btnPrimary, height: 40, boxSizing: "border-box", whiteSpace: "nowrap", margin: 0 }} onClick={apply}>{busy ? "Applying…" : "Apply dates"}</button>
        <span title="Monthly and weekly totals require complete periods. Use daily data for partial periods." style={{ display: "inline-flex", alignItems: "center", height: 40, color: T.muted }}><Info size={15} /></span>
      </div>
      {error && <p role="alert" style={{ color: T.red, margin: "10px 0 0", fontSize: 12 }}>{error}</p>}
    </div>}
  </div>;
};

const DIRECTIONS = [
  { value: "higher", label: "Higher is better" },
  { value: "lower", label: "Lower is better" },
  { value: "match", label: "Matching is better" },
];

const KpiInfoModal = ({ kpi, onClose, onSave, readOnly }) => {
  const [editing, setEditing] = useState(false);
  const [meaning, setMeaning] = useState(kpi.meaning || "");
  const [measured, setMeasured] = useState(kpi.measured || "");
  const box = (v, empty, mono) => (
    <div style={{ background: T.panel, border: `1px solid ${T.line}`, borderRadius: "8px", padding: "13px 15px",
      fontSize: mono ? "13px" : "14px", lineHeight: 1.65, color: v ? T.body : T.faint,
      fontStyle: v ? "normal" : "italic", whiteSpace: "pre-wrap",
      fontFamily: mono && v ? "ui-monospace, SFMono-Regular, Menlo, monospace" : "inherit" }}>{v || empty}</div>
  );
  return (
    <Modal title={kpi.name} subtitle="What it means and how it is measured" icon={<Eye size={17} />} onClose={onClose}
      footer={editing ? (
        <>
          <button onClick={() => { setMeaning(kpi.meaning || ""); setMeasured(kpi.measured || ""); setEditing(false); }} style={btnGhost}>Cancel</button>
          <button onClick={() => { onSave({ meaning, measured }); setEditing(false); }} style={btnPrimary}><Save size={13} /> Save</button>
        </>
      ) : (
        <>
          {!readOnly && <button onClick={() => setEditing(true)} style={btnGhost}><Pencil size={13} /> Edit</button>}
          <button onClick={onClose} style={btnPrimary}>Close</button>
        </>
      )}>
      <div style={{ display: "flex", gap: "7px", flexWrap: "wrap", marginBottom: "18px" }}>
        {[`Units: ${kpi.units}`,
          DIRECTIONS.find((d) => d.value === kpi.direction)?.label,
          kpi.aggregate === "avg" ? "AVERAGE across periods" : "SUM across periods",
          kpi.benchmark !== null ? `Benchmark: ${fmtValue(kpi.benchmark, kpi)}` : null,
        ].filter(Boolean).map((c) => (
          <span key={c} style={{ fontSize: "12px", padding: "4px 11px", borderRadius: "999px", background: T.raised, color: T.body }}>{c}</span>
        ))}
      </div>
      <div style={{ marginBottom: "18px" }}>
        <label style={labelS}>What does this KPI mean?</label>
        {editing ? <textarea rows="3" value={meaning} onChange={(e) => setMeaning(e.target.value)} style={{ ...inputS, resize: "vertical" }} />
          : box(meaning, "Not captured yet.", false)}
      </div>
      <div>
        <label style={{ ...labelS, display: "flex", alignItems: "center", gap: "6px" }}><Sigma size={13} /> How is this KPI measured?</label>
        {editing ? <textarea rows="6" value={measured} onChange={(e) => setMeasured(e.target.value)}
            style={{ ...inputS, resize: "vertical", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "13px" }} />
          : box(measured, "Not captured yet.", true)}
      </div>
    </Modal>
  );
};

const localAnalysis = (kpi, period, v, fy) => {
  if (kpi.options) return { observations: [`Actual category: ${fmtValue(v.actual,kpi)}. Target category: ${fmtValue(v.budget,kpi)}.`], issues: v.actual === "Mixed" ? ["Multiple categories were recorded during this period."] : [], opportunities: ["Review the category history; category codes have no numeric variance."] };
  const status = statusFromPair(kpi, v.budget, v.actual);
  const variance = !kpi.options && Number.isFinite(parseNum(v.budget)) && Number.isFinite(parseNum(v.actual)) ? parseNum(v.actual) - parseNum(v.budget) : null;
  const fav = varianceFavourable(kpi, variance);
  return {
    observations: [
      `${PERIOD_LABEL[period]} actual sits at ${fmtValue(v.actual, kpi)}${v.budget === null ? " with no target captured." : ` against a target of ${fmtValue(v.budget, kpi)}.`}`,
      variance === null ? "Variance cannot be computed until a target exists for this period."
        : `That is a ${fav ? "favourable" : "unfavourable"} variance of ${fmtValue(Math.abs(variance), kpi)}.`,
      kpi.benchmark !== null ? `The recommended benchmark for this measure is ${fmtValue(kpi.benchmark, kpi)}.` : "No published benchmark for this measure — judge it against your own history.",
      `${DIRECTIONS.find((d) => d.value === kpi.direction)?.label} for this KPI.`,
    ],
    issues: status.key === "green" ? ["No material issue at this timeframe."]
      : status.key === "none" ? ["Capture a target so performance can be judged rather than just reported."]
      : [`Target is not being met${variance === null ? "" : ` — off by ${fmtValue(Math.abs(variance), kpi)}`}.`,
         status.key === "red" ? "Severity warrants a named owner and a dated action." : "Unattended, this compounds quietly across periods."],
    opportunities: status.key === "green"
      ? ["Consider tightening the target — the current one may no longer be stretching.",
         "Document what is working and apply it to the weaker measures in this category."]
      : ["Raise an action against this KPI so it carries into the next governance meeting.",
         kpi.direction === "higher" ? "Find the largest single constraint and remove it before adding anything."
           : "Trace the biggest contributors to this number and address the largest one first."],
  };
};

const summaryAnalysis = (kpi, fy) => {
  if (kpi.options) return localAnalysis(kpi,"this_year",periodValues(kpi,"this_year",fy),fy);
  const rows = PERIODS.map((p) => {
    const v = periodValues(kpi, p.key, fy);
    return { key: p.key, label: p.label, v, status: statusFromPair(kpi, v.budget, v.actual),
      variance: !kpi.options && Number.isFinite(parseNum(v.budget)) && Number.isFinite(parseNum(v.actual)) ? parseNum(v.actual) - parseNum(v.budget) : null };
  });
  const withData = rows.filter((r) => r.status.key !== "none");
  const reds = withData.filter((r) => r.status.key === "red");
  const greens = withData.filter((r) => r.status.key === "green");
  const mth = rows.find((r) => r.key === "this_month"), yr = rows.find((r) => r.key === "this_year");
  return {
    observations: [
      ...rows.map((r) => `${r.label}: ${fmtValue(r.v.actual, kpi)}${r.v.budget === null ? " (no target)" : ` against ${fmtValue(r.v.budget, kpi)} — ${r.status.label.toLowerCase()}`}.`),
      `${withData.length} of ${rows.length} timeframes have both an actual and a target.`,
    ],
    trends: withData.length < 2 ? ["Not enough timeframes with a target to compare the short term against the long."]
      : [ mth?.status.key !== "none" && yr?.status.key !== "none" && mth.status.key !== yr.status.key
            ? `The month and the year disagree — ${mth.status.label.toLowerCase()} this month against ${yr.status.label.toLowerCase()} for the year, so treat one as the outlier.`
            : "Short and long timeframes tell the same story, which makes the signal more trustworthy.",
          greens.length === withData.length ? "Every timeframe is inside tolerance."
            : reds.length === withData.length ? "Every timeframe is critical — this is structural, not a bad period."
            : "The picture is mixed; the shorter timeframe moves first, so watch it for the turn." ],
    issues: reds.length === 0 && withData.every((r) => r.status.key === "green") ? ["No timeframe is outside tolerance."]
      : [...reds.map((r) => `${r.label} is critical${r.variance === null ? "" : ` — off by ${fmtValue(Math.abs(r.variance), kpi)}`}.`),
         ...withData.filter((r) => r.status.key === "amber").map((r) => `${r.label} needs attention.`)],
    opportunities: reds.length > 0
      ? ["Raise a dated action — more than one timeframe shows the same gap.",
         "Check whether the target is still realistic before chasing the actual."]
      : ["Focus on the timeframe drifting first; the others usually follow.",
         "Keep the target under review as the team grows."],
  };
};

const AnalysisBody = ({ kpi, period, fy, scope = "period", compact = false }) => {
  const [loading, setLoading] = useState(true);
  const [analysis, setAnalysis] = useState(null);
  const [source, setSource] = useState("ai");
  const [reason, setReason] = useState("");

  const build = useCallback(() => {
    setLoading(true);
    const v = periodValues(kpi, period, fy);
    (async () => {
      try {
        // Reused when this KPI, period and figures were analysed before (src/ai/aiCache.js).
        const res = await cachedCallable("generateKpiAnalysis", {
          module: "People Performance",
          kpiName: kpi.name, meaning: kpi.meaning, measured: kpi.measured,
          units: kpi.units, direction: kpi.direction, benchmark: kpi.benchmark, scope,
          timeframe: scope === "summary" ? "All timeframes" : PERIOD_LABEL[period],
          financialYearStartMonth: fy.startMonth,
          budget: v.budget, actual: v.actual, variance: getVariance(kpi, period, fy),
          status: getStatus(kpi, period, fy).label, notes: kpi.notes || "", entries: kpi.entries || {},
        });
        const d = res?.data;
        if (d?.observations && d?.opportunities) {
          setAnalysis({ observations: d.observations || [], trends: d.trends || [], issues: d.issues || [], opportunities: d.opportunities || [] });
          setSource("ai"); return;
        }
        throw new Error("The function replied, but not in the expected shape.");
      } catch (err) {
        console.error("AI analysis unavailable:", err);
        setReason(err?.code === "functions/not-found" ? "The generateKpiAnalysis function isn't deployed yet." : errText(err));
        setSource("local");
        setAnalysis(scope === "summary" ? summaryAnalysis(kpi, fy) : localAnalysis(kpi, period, v, fy));
      } finally { setLoading(false); }
    })();
  }, [kpi, period, fy, scope]);

  useEffect(() => { build(); }, [build]);

  const Section = ({ label, items, color }) => (
    <div style={{ marginBottom: compact ? "12px" : "18px" }}>
      <div style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.7px", textTransform: "uppercase", color, marginBottom: "6px" }}>{label}</div>
      <ul style={{ margin: 0, paddingLeft: "18px", color: T.body, fontSize: compact ? "13px" : "14px", lineHeight: 1.65 }}>
        {items.map((it, i) => <li key={i} style={{ marginBottom: "3px" }}>{it}</li>)}
      </ul>
    </div>
  );

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "12px" }}>
        <span style={{ fontSize: "12px", color: source === "ai" ? T.muted : T.amber, display: "flex", alignItems: "flex-start", gap: "6px", lineHeight: 1.5 }}>
          <Info size={12} style={{ marginTop: "2px", flexShrink: 0 }} />
          {loading ? "Reviewing…" : source === "ai" ? `Generated from your data · ${scope === "summary" ? "all timeframes" : PERIOD_LABEL[period]}` 
            : <span>Rules-based summary built from your figures. <span style={{ color: T.faint }}>{reason}</span></span>}
        </span>
        <button onClick={build} disabled={loading} style={{ ...btnQuiet, padding: "3px 9px", fontSize: "12.5px", opacity: loading ? 0.5 : 1 }}>
          <RefreshCw size={12} /> Regenerate
        </button>
      </div>
      {loading ? <div style={{ padding: "22px 0", color: T.muted, fontSize: "13.5px", textAlign: "center" }}>Reviewing {kpi.name}…</div>
        : analysis && (
        <>
          <Section label="Observations" items={[...(analysis.observations || []), ...(analysis.trends || [])]} color={T.accent} />
          <Section label="Issues" items={analysis.issues} color={T.red} />
          <Section label="Opportunities" items={analysis.opportunities} color={T.green} />
        </>
      )}
    </div>
  );
};

const AnalysisModal = ({ kpi, period, fy, onClose }) => (
  <Modal title="Observations and Opportunities" subtitle={`${kpi.name} · across all timeframes`}
    icon={<Lightbulb size={17} />} onClose={onClose} width={700}
    footer={<button onClick={onClose} style={btnPrimary}>Close</button>}>
    <AnalysisBody kpi={kpi} period={period} fy={fy} scope="summary" />
  </Modal>
);

const CHART_VERSION = 4;
const DEFAULT_CHART = {
  v: CHART_VERSION,
  actualType: "bar", budgetType: "line", varianceType: "scatter",
  actualColor: "#1e40af", budgetColor: "#372C27", showValues: false, showAxis: true,
};
const CHART_TYPES = [
  { value: "bar", label: "Bars" }, { value: "line", label: "Line" },
  { value: "area", label: "Area" }, { value: "scatter", label: "Circles" },
];
const SWATCHES = ["#1e40af", "#372C27", "#166534", "#991b1b", "#92400e", "#6d28d9", "#0e7490", "#be185d"];

const baseChartType = (types) => {
  if (types.includes("line") || types.includes("area")) return "line";
  if (types.includes("bar")) return "bar";
  return "scatter";
};

const CategoryTimelineModal = ({kpi,period,fy,onClose}) => <Modal title={kpi.name} onClose={onClose} footer={<button style={btnGhost} onClick={onClose}>Close</button>}><p>Category history</p><table style={{width:"100%"}}><thead><tr><th>Month</th><th>Target</th><th>Actual</th></tr></thead><tbody>{rangeRows(kpi,...periodWindow(period,fy)).map(row=><tr key={row.key}><td>{row.label}</td><td>{fmtValue(row.budget,kpi)}</td><td>{fmtValue(row.actual,kpi)}</td></tr>)}</tbody></table></Modal>;
const TrendChartModal = ({ kpi, period: initialPeriod, fy, onClose, onSaveNote, onSaveChart, readOnly }) => {
  const [period,setPeriod]=useState(initialPeriod);
  useEffect(()=>{setPeriod(initialPeriod);},[initialPeriod,kpi.id]);
  const [noteText, setNoteText] = useState("");
  const [noteState, setNoteState] = useState("idle");
  const [showCustomise, setShowCustomise] = useState(false);
  const noteTimer = useRef(null);
  const prefs = { ...DEFAULT_CHART, ...(kpi.chart || {}), varianceType: kpi.chart?.v === CHART_VERSION ? (kpi.chart.varianceType || "scatter") : "scatter", v: CHART_VERSION };

  const { labels, actual, budget, noteKey, caption } = useMemo(() => {
    const [from, to] = periodWindow(period, fy), rows = rangeRows(kpi, from, to);
    return { labels: rows.map(row => row.label), actual: rows.map(row => row.actual), budget: rows.map(row => row.budget),
      noteKey: `${dayKeyOf(from)}:${dayKeyOf(to)}`, caption: `${fmtDMY(from)} – ${fmtDMY(to)} · Monthly · complete periods` };
  }, [kpi, period, fy]);

  const variance = actual.map((a, i) => (Number.isFinite(a) && Number.isFinite(budget[i]) ? a - budget[i] : null));

  useEffect(() => { setNoteText(kpi.periodNotes?.[noteKey] || ""); setNoteState("idle"); }, [noteKey, kpi.id]);

  const onNoteChange = (text) => {
    setNoteText(text); setNoteState("saving");
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => {
      onSaveNote(noteKey, text); setNoteState("saved");
      setTimeout(() => setNoteState("idle"), 1800);
    }, 700);
  };
  useEffect(() => () => { if (noteTimer.current) clearTimeout(noteTimer.current); }, []);

  const setPref = (patch) => onSaveChart({ ...prefs, ...patch, v: CHART_VERSION });
  const varColors = variance.map((v) => v === null ? "rgba(138,122,116,0.4)" : varianceFavourable(kpi, v) ? T.green : T.red);

  const buildSeries = (type, data, color, { label, order } = {}) => {
  const isArrayColor = Array.isArray(color);
  if (type === "scatter") {
    return { type: "scatter", label, data: data.map((v, i) => ({ x: i, y: v })),
      showLine: false, pointStyle: "circle", pointRadius: 6, pointHoverRadius: 9,
      pointBackgroundColor: isArrayColor ? color : "#ffffff",
      pointBorderColor: isArrayColor ? color : color, pointBorderWidth: 2.4, order };
  }
  if (type === "line" || type === "area") {
    return { type: "line", label, data,
      borderColor: color, backgroundColor: type === "area" ? (isArrayColor ? color : `${color}22`) : "transparent",
      borderWidth: 2.5, fill: type === "area", tension: 0.25, spanGaps: false,
      pointRadius: 5, pointHoverRadius: 7, pointStyle: "circle",
      pointBackgroundColor: "#ffffff", pointBorderColor: color, pointBorderWidth: 2.2, order };
  }
  return { type: "bar", label, data,
    backgroundColor: isArrayColor ? color : `${color}b3`,
    borderWidth: 0, borderRadius: 4, barPercentage: 0.7, categoryPercentage: 0.8, order };
};

  const varianceData = { labels, datasets: [ buildSeries(prefs.varianceType, variance, varColors, { label: "Variance" }) ] };
  const varianceBaseType = baseChartType([prefs.varianceType]);
  const varianceOptions = {
    responsive: true, maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
    layout: { padding: { top: 12, right: 12, bottom: 0 } },
    plugins: {
      legend: { display: false }, datalabels: { display: false },
      tooltip: { backgroundColor: T.ink, padding: 10, cornerRadius: 8,
        callbacks: { title: (items) => labels[items[0].dataIndex],
          label: (c) => {
            const y = c.parsed.y ?? c.raw?.y;
            return y === null || y === undefined ? "Variance: no data"
              : `Variance: ${fmtValue(y, kpi, { signed: true })} (${varianceFavourable(kpi, y) ? "favourable" : "unfavourable"})`;
          } } } },
    scales: {
      y: { display: true, afterFit: scale => { scale.width = 88; }, grace: "20%", beginAtZero: true,
        border: { display: false }, grid: { color: ctx => ctx.tick.value === 0 ? T.lineStrong : T.lineSoft },
        ticks: { maxTicksLimit: 4, color: T.muted, font: { size: 10 }, callback: value => fmtValue(value, kpi, { bare: true, signed: true }) } },
      x: { type: "category", labels, offset: true, display: false, grid: { display: false }, border: { display: false } },
    },
  };

  const mainData = { labels, datasets: [
    buildSeries(prefs.budgetType, budget, prefs.budgetColor, { label: "Target", order: 1 }),
    buildSeries(prefs.actualType, actual, prefs.actualColor, { label: "Actual", order: 2 }),
  ] };
  const mainBaseType = baseChartType([prefs.actualType, prefs.budgetType]);
  const mainOptions = {
    responsive: true, maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
    layout: { padding: { top: 12, right: 12, bottom: 0 } },
    plugins: { legend: { display: false }, datalabels: { display: ctx => prefs.showValues && Number.isFinite(typeof ctx.dataset.data[ctx.dataIndex] === "object" ? ctx.dataset.data[ctx.dataIndex]?.y : ctx.dataset.data[ctx.dataIndex]), anchor: "end", align: "top", color: T.muted, font: { size: 10 }, formatter: value => fmtValue(typeof value === "object" ? value?.y : value, kpi, { bare: true }) },
      tooltip: { backgroundColor: T.ink, padding: 11, cornerRadius: 8,
        callbacks: { label: (c) => {
          const y = c.parsed.y ?? c.raw?.y;
          return y === null || y === undefined ? `${c.dataset.label}: no data`
            : `${c.dataset.label}: ${fmtValue(y, kpi)}`;
        } } } },
    scales: {
      y: { display: true, afterFit: scale => { scale.width = 88; }, border: { display: false },
        grid: { display: prefs.showAxis, color: T.lineSoft },
        ticks: { display: prefs.showAxis, color: T.body, font: { size: 11 }, callback: (v) => fmtValue(v, kpi, { bare: true }) } },
      x: { type: "category", labels, offset: true, display: true, grid: { display: false },
        ticks: { color: T.body, font: { size: 11 }, maxRotation: 45, minRotation: 0, autoSkip: true, maxTicksLimit: 14 } },
    },
  };

  const avgBudget = mean(budget), avgActual = mean(actual), avgVar = mean(variance);
  const onTarget = variance.filter((v) => v !== null && varianceFavourable(kpi, v)).length;
  const counted = variance.filter((v) => v !== null).length;

  const stat = (label, value, color) => (
    <div key={label} style={{ ...cardS, padding: "11px 14px", flex: "1 1 150px" }}>
      <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", color: T.muted }}>{label}</div>
      <div style={{ fontSize: "18px", fontWeight: 700, color: color || T.ink, marginTop: "3px", fontVariantNumeric: "tabular-nums" }}>{value}</div>
    </div>
  );
  const dot = (color, filled) => (<span style={{ width: 11, height: 11, borderRadius: "50%", border: `2.4px solid ${color}`, background: filled ? color : "#ffffff", display: "inline-block" }} />);
  const barChip = (color) => (<span style={{ width: 11, height: 11, borderRadius: "3px", background: `${color}b3`, display: "inline-block" }} />);
  const key = (label, swatch) => (<span style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12.5px", color: T.body }}>{swatch}{label}</span>);
  const swatchFor = (type, color) => type === "bar" ? barChip(color) : type === "scatter" ? dot(color, false) : dot(color, true);

  return (
    <Modal title={`${kpi.name} — (${kpi.units})`} subtitle={caption} icon={<LineChartIcon size={17} />} onClose={onClose} width={960}
      footer={<> 
        <button onClick={() => setShowCustomise((v) => !v)} style={btnGhost}><Palette size={13} /> Customise chart</button>
        <div style={{ flex: 1 }} />
        <button onClick={onClose} style={btnPrimary}>Close</button>
      </>}>

      <ChartPeriodFilters periods={PERIODS} period={period} onChange={setPeriod} hasCustomRange={!!fy.range}/>

      {showCustomise && (
        <div style={{ ...cardS, marginBottom: "14px", background: T.panel }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "12px" }}>
            {[["actualType","Actual as"],["budgetType","Target as"],["varianceType","Variance as"]].map(([k, l]) => (
              <div key={k}>
                <label style={labelS}>{l}</label>
                <select value={prefs[k]} onChange={(e) => setPref({ [k]: e.target.value })} style={selectS}>
                  {CHART_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
            ))}
            <div>
              <label style={labelS}>Show</label>
              <select value={`${prefs.showValues}|${prefs.showAxis}`}
                onChange={(e) => { const [v, a] = e.target.value.split("|"); setPref({ showValues: v === "true", showAxis: a === "true" }); }} style={selectS}>
                <option value="true|false">Value labels, no axis</option>
                <option value="false|true">Axis, no value labels</option>
                <option value="true|true">Both</option>
                <option value="false|false">Neither</option>
              </select>
            </div>
          </div>
          <div style={{ display: "flex", gap: "22px", flexWrap: "wrap", marginTop: "12px" }}>
            {[{ k: "actualColor", l: "Actual colour" }, { k: "budgetColor", l: "Target colour" }].map((c) => (
              <div key={c.k}>
                <label style={labelS}>{c.l}</label>
                <div style={{ display: "flex", gap: "6px" }}>
                  {SWATCHES.map((s) => (
                    <button key={s} onClick={() => setPref({ [c.k]: s })} title={s}
                      style={{ width: 22, height: 22, borderRadius: "6px", background: s, cursor: "pointer",
                        border: prefs[c.k] === s ? `2px solid ${T.ink}` : `1px solid ${T.line}`,
                        display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {prefs[c.k] === s && <Check size={12} color="#fff" />}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ ...cardS, marginBottom: 14, padding: "16px 12px 12px", overflow: "hidden" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", margin: "0 6px 14px" }}>
          <strong style={{ fontSize: 13, color: T.accent }}>Target vs Actual</strong>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
            {key("Target", swatchFor(prefs.budgetType, prefs.budgetColor))}
            {key("Actual", swatchFor(prefs.actualType, prefs.actualColor))}
            <span style={{ width: 1, height: 14, background: T.lineSoft }} aria-hidden="true" />
            {key("Forecast (Favourable)", dot(T.green, true))}{key("Forecast (Unfavourable)", dot(T.red, true))}
          </div>
        </div>
        <div style={{ paddingLeft: 88, paddingRight: 12, fontSize: 11, fontWeight: 600, color: T.muted, marginBottom: 2 }}>
          Variance · Actual − Target
        </div>
        <div style={{ height: 130 }}>
          <Chart type={varianceBaseType} data={varianceData} options={varianceOptions} />
        </div>
        <div aria-hidden="true" style={{ borderTop: `1px solid ${T.lineSoft}`, margin: "6px 12px 0 88px" }} />
        <div style={{ height: 320 }}>
          <Chart type={mainBaseType} data={mainData} options={mainOptions} plugins={[ChartDataLabels]} />
        </div>
      </div>

      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "14px" }}>
        {stat("Average target", fmtValue(avgBudget, kpi))}
        {stat("Average actual", fmtValue(avgActual, kpi))}
        {stat("Average variance", fmtValue(avgVar, kpi, { signed: true }), avgVar === null ? T.ink : varianceFavourable(kpi, avgVar) ? T.green : T.red)}
        {stat("Periods on target", counted ? `${onTarget} of ${counted}` : "—")}
      </div>

      <div style={{ ...cardS, marginBottom: "14px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
          <span style={{ ...labelS, marginBottom: 0, display: "flex", alignItems: "center", gap: "6px" }}>
            <StickyNote size={13} /> Notes
          </span>
          <span style={{ fontSize: "11.5px", color: noteState === "saved" ? T.green : T.muted }}>
            {noteState === "saving" ? "Saving…" : noteState === "saved" ? "Saved" : "Saves automatically"}
          </span>
        </div>
        <textarea rows="3" value={noteText} readOnly={readOnly} onChange={(e) => onNoteChange(e.target.value)}
          placeholder="e.g. Overtime spiked in March because two people were on extended leave."
          style={{ ...inputS, resize: "vertical" }} />
      </div>

      <div style={cardS}>
        <div style={{ ...labelS, display: "flex", alignItems: "center", gap: "6px", marginBottom: "10px" }}>
          <Lightbulb size={13} /> Observations and Opportunities — {PERIOD_LABEL[period].toLowerCase()}
        </div>
        <AnalysisBody kpi={kpi} period={period} fy={fy} scope="period" compact />
      </div>
    </Modal>
  );
};

const AddActionModal = ({ kpi, period, fy, categoryName, tabName, userId, onClose, onSaved }) => {
  const [meetings, setMeetings] = useState([]);
  const [loadingMeetings, setLoadingMeetings] = useState(true);
  const [meetingId, setMeetingId] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const status = getStatus(kpi, period, fy);
  const variance = getVariance(kpi, period, fy);
  const v = periodValues(kpi, period, fy);

  const [form, setForm] = useState({
    title: status.key === "green" ? `Sustain performance on ${kpi.name}` : `Close the gap on ${kpi.name}`,
    description: `${PERIOD_LABEL[period]} actual ${fmtValue(v.actual, kpi)} against target ${fmtValue(v.budget, kpi)}${variance === null ? "" : ` (variance ${fmtValue(variance, kpi, { signed: true })})`}. Raised from ${tabName} · ${categoryName}.`,
    category: "People", assignedTo: "", dueDate: "", status: "In Progress",
  });

  const meetingDate = (m) => {
    const dates = (m.instances || []).map((i) => new Date(i.date)).filter((d) => !Number.isNaN(d.getTime())).sort((a, b) => a - b);
    if (!dates.length) return null;
    const now = new Date();
    return (dates.find((d) => d >= now) || dates[dates.length - 1]).toISOString();
  };
  const selected = meetings.find((m) => m.id === meetingId) || null;

  const applyDefaults = (id, prev, force = false) => {
    const m = meetings.find((x) => x.id === id);
    if (!m) return prev;
    const d = meetingDate(m);
    const names = (m.participants || []).map((p) => (typeof p === "string" ? p : p.name || p.email || ""));
    return { ...prev,
      category: force || !prev.dueDate ? (m.category || m.department || "People") : prev.category,
      dueDate: force || !prev.dueDate ? (d ? new Date(d).toISOString().split("T")[0] : "") : prev.dueDate,
      assignedTo: names.includes(prev.assignedTo) ? prev.assignedTo : "" };
  };

  useEffect(() => {
    (async () => {
      if (!userId) { setLoadingMeetings(false); return; }
      try {
        const snap = await getDoc(doc(db, "governanceCalendar", userId));
        const list = snap.exists() ? snap.data().meetings || [] : [];
        setMeetings(list);
        const dated = list.map((m) => ({ m, d: meetingDate(m) })).filter((x) => x.d);
        const now = new Date();
        const up = dated.filter((x) => new Date(x.d) >= now).sort((a, b) => new Date(a.d) - new Date(b.d))[0];
        const latest = dated.sort((a, b) => new Date(b.d) - new Date(a.d))[0];
        setMeetingId(up?.m.id || latest?.m.id || list[0]?.id || "");
      } catch (err) {
        console.error("Failed to load meetings:", err);
        setMessage(`Could not load your meetings: ${errText(err)}`);
      } finally { setLoadingMeetings(false); }
    })();
  }, [userId]);

  useEffect(() => { if (meetingId) setForm((p) => applyDefaults(meetingId, p, true)); // eslint-disable-next-line
  }, [meetingId, meetings.length]);

  const save = async () => {
    if (!form.title.trim()) return;
    setSaving(true); setMessage("");
    try {
      const snap = await getDoc(doc(db, "governanceCalendar", userId));
      let list = snap.exists() ? snap.data().meetings || [] : [];
      const action = {
        id: uid(), title: form.title.trim(), description: form.description.trim(),
        category: form.category, assignedTo: form.assignedTo.trim(), dueDate: form.dueDate,
        status: form.status, archived: false,
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), revisedDate: null,
        sourceModule: "People Performance", sourceKpi: kpi.name, sourceCategory: `${tabName} · ${categoryName}`,
      };
      let targetId = meetingId;
      if (!targetId) {
        const meta = RAPS_CATEGORIES.find((c) => c.name === "People");
        const holder = {
          id: uid(), title: "People Performance Actions",
          category: "People", department: "People",
          categoryColor: meta.color, categoryBg: "#FCE4EC", departmentColor: meta.color, departmentBg: "#FCE4EC",
          departments: [], purpose: "Actions raised from People Performance.",
          agenda: "", preparations: "", participants: [], isRecurring: false, recurrencePattern: null,
          instances: [{ instanceId: uid(), date: new Date().toISOString(), time: "09:00", status: "scheduled" }],
          createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
          highlights: "", lowlights: "", opportunities: "", priorities: "", actions: [],
        };
        list = [...list, holder]; targetId = holder.id;
      }
      const updated = list.map((m) => m.id === targetId
        ? { ...m, actions: [...(m.actions || []), { ...action, meetingId: m.id }], updatedAt: new Date().toISOString() } : m);
      await setDoc(doc(db, "governanceCalendar", userId), { meetings: updated, updatedAt: new Date().toISOString(), userId }, { merge: true });
      onSaved(updated.find((m) => m.id === targetId)?.title || "your calendar");
      onClose();
    } catch (err) {
      console.error("Failed to save action:", err);
      setMessage(`Could not save the action: ${errText(err)}`);
    } finally { setSaving(false); }
  };

  return (
    <Modal title="Add Action" subtitle={`${kpi.name} · ${PERIOD_LABEL[period]}`} icon={<Plus size={17} />} onClose={onClose} width={640}
      footer={<> 
        <button onClick={onClose} style={btnGhost}>Cancel</button>
        <button onClick={save} disabled={saving || !form.title.trim()} style={{ ...btnPrimary, opacity: saving || !form.title.trim() ? 0.6 : 1 }}>
          {saving ? "Saving..." : "Save Action"}</button>
      </>}>
      <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px", borderRadius: "10px",
        background: status.bg, border: `1px solid ${status.color}33`, marginBottom: "16px" }}>
        <StatusIcon status={status} size={20} />
        <div style={{ fontSize: "14px", color: T.body }}>
          <strong style={{ color: T.accent }}>{kpi.name}</strong> is {status.label.toLowerCase()} for {PERIOD_LABEL[period].toLowerCase()}.
        </div>
      </div>
      <div style={{ marginBottom: "14px" }}>
        <label style={labelS}>Action *</label>
        <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} style={inputS} />
      </div>
      <div style={{ marginBottom: "14px" }}>
        <label style={labelS}>Description</label>
        <textarea rows="3" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} style={{ ...inputS, resize: "vertical" }} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
        <div>
          <label style={labelS}>Attach to meeting</label>
          {loadingMeetings ? <div style={{ fontSize: "13px", color: T.body }}>Loading...</div>
            : meetings.length === 0 ? (
              <div style={{ fontSize: "12.5px", color: T.body, background: T.panel, border: `1px solid ${T.line}`, borderRadius: "8px", padding: "9px 11px" }}>
                No meetings yet — filed under "People Performance Actions".
              </div>
            ) : (
              <select value={meetingId} onChange={(e) => { setMeetingId(e.target.value); setForm((p) => applyDefaults(e.target.value, p)); }} style={selectS}>
                {meetings.map((m) => { const d = meetingDate(m);
                  return <option key={m.id} value={m.id}>{m.title}{d ? ` — ${fmtDMY(d)}` : ""}</option>; })}
              </select>
            )}
        </div>
        <div>
          <label style={labelS}>Category</label>
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} style={selectS}>
            {RAPS_CATEGORIES.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" }}>
        <div><label style={labelS}>By whom</label>
          {(selected?.participants || []).length > 0 ? (
            <select value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })} style={selectS}>
              <option value="">Unassigned</option>
              {selected.participants.map((p, i) => { const n = typeof p === "string" ? p : p.name || p.email || "Participant"; return <option key={i} value={n}>{n}</option>; })}
            </select>
          ) : <input value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })} style={inputS} placeholder="Owner" />}
        </div>
        <div><label style={labelS}>By when</label>
          <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} style={inputS} /></div>
        <div><label style={labelS}>Status</label>
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} style={selectS}>
            {ACTION_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select></div>
      </div>
      {message && <div style={{ color: T.red, fontSize: "13px", marginTop: "12px" }}>{message}</div>}
    </Modal>
  );
};

const NotesModal = ({ kpi, onClose, onSave, readOnly }) => {
  const [notes, setNotes] = useState(kpi.notes || "");
  const [state, setState] = useState("idle");
  const timer = useRef(null);
  const change = (t) => {
    setNotes(t); setState("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { onSave(t); setState("saved"); setTimeout(() => setState("idle"), 1800); }, 700);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return (
    <Modal title={`Notes — ${kpi.name}`} icon={<StickyNote size={17} />} onClose={onClose}
      footer={<> 
        <span style={{ flex: 1, fontSize: "12.5px", color: state === "saved" ? T.green : T.muted, textAlign: "left" }}>
          {state === "saving" ? "Saving…" : state === "saved" ? "Saved" : "Saves automatically"}
        </span>
        <button onClick={onClose} style={btnPrimary}>Close</button>
      </>}>
      <label style={labelS}>Context, anomalies or anything worth remembering about this KPI</label>
      <textarea rows="9" value={notes} readOnly={readOnly} onChange={(e) => change(e.target.value)} style={{ ...inputS, resize: "vertical" }} />
    </Modal>
  );
};

function useEnhancedTable(initialCols, dataRows) {
  const [colOrder, setColOrder] = useState(initialCols.map(c => c.key));
  const [widths, setWidths] = useState(() => Object.fromEntries(initialCols.map(c => [c.key, c.width || 140])));
  const [filters, setFilters] = useState(() => Object.fromEntries(initialCols.map(c => [c.key, ""])));
  const [sortConfig, setSortConfig] = useState({ key: null, dir: "asc" });

  const handleDragStart = (e, key) => {
    e.dataTransfer.setData("text/plain", key);
    e.dataTransfer.effectAllowed = "move";
  };
  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };
  const handleDrop = (e, targetKey) => {
    e.preventDefault();
    const sourceKey = e.dataTransfer.getData("text/plain");
    if (!sourceKey || sourceKey === targetKey) return;
    const srcIdx = colOrder.indexOf(sourceKey);
    const tgtIdx = colOrder.indexOf(targetKey);
    if (srcIdx === -1 || tgtIdx === -1) return;
    const newOrder = [...colOrder];
    newOrder.splice(srcIdx, 1);
    newOrder.splice(tgtIdx, 0, sourceKey);
    setColOrder(newOrder);
  };

  const startResize = (e, key) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = widths[key];
    const onMove = (ev) => setWidths(p => ({ ...p, [key]: Math.max(80, startW + (ev.clientX - startX)) }));
    const onUp = () => { document.body.style.cursor = ""; document.body.style.userSelect = ""; window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
    document.body.style.cursor = "col-resize"; document.body.style.userSelect = "none";
    window.addEventListener("mousemove", onMove); window.addEventListener("mouseup", onUp);
  };

  const getFilterOptions = (key) => {
    const vals = dataRows.map(row => String(row[key] || "").trim()).filter(v => v !== "");
    return ["All", ...Array.from(new Set(vals)).sort()];
  };

  const filteredData = useMemo(() => {
    return dataRows.filter(row => {
      return colOrder.every(key => {
        const filterVal = filters[key] || "";
        if (!filterVal || filterVal === "All") return true;
        const cellVal = String(row[key] || "").trim();
        return cellVal === filterVal;
      });
    });
  }, [dataRows, filters, colOrder]);

  const sortedData = useMemo(() => {
    if (!sortConfig.key) return filteredData;
    return [...filteredData].sort((a,b) => {
      const av = a[sortConfig.key] ?? "";
      const bv = b[sortConfig.key] ?? "";
      if (typeof av === "number" && typeof bv === "number") return sortConfig.dir === "asc" ? av - bv : bv - av;
      return sortConfig.dir === "asc" ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
    });
  }, [filteredData, sortConfig]);

  return {
    colOrder, widths, filters, sortConfig,
    setFilters, setSortConfig, startResize,
    handleDragStart, handleDragOver, handleDrop,
    getFilterOptions, sortedData,
  };
}

const FilterDropdown = ({ options, value, onChange, onClose }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
        onClose?.();
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [onClose]);

  return (
    <div ref={ref} style={{ position: "relative", display: "inline-flex" }}>
      <button
        onClick={() => setOpen(!open)}
        style={{ background: "none", border: "none", cursor: "pointer", padding: "2px", color: value && value !== "All" ? "#fff" : "rgba(255,255,255,0.5)", display: "inline-flex", alignItems: "center" }}
      >
        <SlidersHorizontal size={13} />
      </button>
      {open && (
        <div style={{ position: "absolute", top: "100%", right: 0, marginTop: "4px", background: T.bg, border: `1px solid ${T.lineStrong}`, borderRadius: "8px", boxShadow: "0 8px 20px rgba(0,0,0,0.15)", zIndex: 100, minWidth: "150px", maxHeight: "200px", overflowY: "auto" }}>
          {options.map((opt) => (
            <div
              key={opt}
              onClick={() => { onChange(opt); setOpen(false); onClose?.(); }}
              style={{ padding: "8px 14px", cursor: "pointer", fontSize: "13px", color: T.body, background: value === opt ? T.accentTint : "transparent", borderBottom: `1px solid ${T.lineSoft}` }}
            >
              {opt}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const BROWN = ["#1C1C1C", "#372C27", "#795548", "#754A2D", "#A1887F", "#BCAAA4"];

/* ────────────────────────────────────────────────────────────────────────────
   TrackingPanel
   ──────────────────────────────────────────────────────────────────────── */
const TrackingPanel = ({ docs, readOnly, onUpdate }) => {
  const employees = docs.track?.employees || [];
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({});

  const cols = [
    { key: "employee", label: "Employee", tip: "Name of the employee.", width: 180 },
    { key: "skillsGap", label: "Skills Gap", tip: "Skills gap assessment status.", width: 140 },
    { key: "idp", label: "IDP", tip: "Individual Development Plan status.", width: 140 },
    { key: "midTermReview", label: "Mid-term Review", tip: "Mid-term review status.", width: 140 },
    { key: "annualReview", label: "Annual Review", tip: "Annual review status.", width: 140 },
  ];

  const rows = employees.map(e => ({
    __id: e.id,
    __raw: e,
    employee: e.employee || "—",
    skillsGap: e.skillsGap?.status === "Done" ? "✅ Done" : "❌ Not done",
    idp: e.idp?.status === "Done" ? "✅ Done" : "❌ Not done",
    midTermReview: e.midTermReview?.status === "Done" ? "✅ Done" : "❌ Not done",
    annualReview: e.annualReview?.status === "Done" ? "✅ Done" : "❌ Not done",
  }));

  const doneCount = (key) => employees.filter((e) => e[key]?.status === "Done").length;
  const stages = [
    { key: "skillsGap", label: "Skills gap" },
    { key: "idp", label: "IDP" },
    { key: "midTermReview", label: "Mid-term review" },
    { key: "annualReview", label: "Annual review" },
  ];

  const iconBtn = (c) => ({ background: "none", border: "none", cursor: "pointer", padding: "4px", borderRadius: "6px", color: c, display: "inline-flex", alignItems: "center" });
  
  const { colOrder, widths, filters, setFilters, sortConfig, setSortConfig, startResize, handleDragStart, handleDragOver, handleDrop, getFilterOptions, sortedData } = useEnhancedTable(cols, rows);

  const startEdit = (row) => {
    setEditingId(row.__id);
    setEditDraft({
      employee: row.__raw.employee || "",
      skillsGap: { ...(row.__raw.skillsGap || { date: "", status: "Not Done" }) },
      idp: { ...(row.__raw.idp || { date: "", status: "Not Done" }) },
      midTermReview: { ...(row.__raw.midTermReview || { date: "", status: "Not Done" }) },
      annualReview: { ...(row.__raw.annualReview || { date: "", status: "Not Done" }) },
    });
  };
  const cancelEdit = () => { setEditingId(null); setEditDraft({}); };
  const saveEdit = () => {
    if (!onUpdate) { cancelEdit(); return; }
    const next = employees.map(e => e.id === editingId
      ? { ...e, employee: editDraft.employee, skillsGap: editDraft.skillsGap, idp: editDraft.idp,
          midTermReview: editDraft.midTermReview, annualReview: editDraft.annualReview }
      : e);
    onUpdate("track", { employees: next });
    cancelEdit();
  };
  const deleteRow = (row) => {
    if (!window.confirm("Remove this employee record?")) return;
    if (!onUpdate) return;
    const next = employees.filter(e => e.id !== row.__id);
    onUpdate("track", { employees: next });
  };
  const updateEditStage = (stage, patch) => setEditDraft(d => ({ ...d, [stage]: { ...(d[stage] || {}), ...patch } }));

  return (
    <div style={cardS}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "14px" }}>
        <div>
          <div style={{ fontSize: "13px", fontWeight: 700, color: T.accent }}>Employee Development Tracking</div>
          <div style={{ fontSize: "12.5px", color: T.muted }}>Skills gap, IDP and reviews — target is 100% completion</div>
        </div>
      </div>

      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "14px" }}>
        <div style={{ ...cardS, padding: "11px 14px", flex: "1 1 130px" }}>
          <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", color: T.muted }}>Employees</div>
          <div style={{ fontSize: "18px", fontWeight: 700, color: T.ink, marginTop: "3px" }}>{employees.length}</div>
        </div>
        {stages.map((s) => {
          const n = doneCount(s.key);
          const all = employees.length > 0 && n === employees.length;
          return (
            <div key={s.key} style={{ ...cardS, padding: "11px 14px", flex: "1 1 130px" }}>
              <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", color: T.muted }}>{s.label}</div>
              <div style={{ fontSize: "18px", fontWeight: 700, marginTop: "3px", color: employees.length === 0 ? T.faint : all ? T.green : T.amber }}>
                {employees.length ? `${n} of ${employees.length}` : "—"}
              </div>
            </div>
          );
        })}
      </div>

      {rows.length === 0 ? (
        <div style={{ textAlign: "center", padding: "30px", color: T.accent, backgroundColor: T.panel, borderRadius: "8px" }}>
          <p style={{ margin: 0, fontSize: "0.9rem" }}>No employees tracked yet. Use the <strong>Add Data</strong> button to start tracking.</p>
        </div>
      ) : (
        <div style={{ overflowX: "auto", border: `1px solid ${T.lineStrong}`, borderRadius: "10px" }}>
          <table style={{ borderCollapse: "separate", borderSpacing: 0, width: "100%", tableLayout: "fixed" }}>
            <thead>
              <tr style={{ background: T.header, color: "#fff" }}>
                {colOrder.map((key) => {
                  const col = cols.find(c => c.key === key);
                  if (!col) return null;
                  const currentFilter = filters[key] || "All";
                  const filterOpts = getFilterOptions(key);
                  return (
                    <th
                      key={key}
                      draggable
                      onDragStart={(e) => handleDragStart(e, key)}
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(e, key)}
                      style={{ padding: 0, borderRight: "1px solid rgba(255,255,255,0.14)", position: "relative", verticalAlign: "top", width: widths[key], userSelect: "none" }}
                    >
                      <div style={{ padding: "10px 12px 8px", display: "flex", flexDirection: "column", gap: "4px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                          <span style={{ fontSize: "13px", fontWeight: 600, color: "#fff", whiteSpace: "nowrap", cursor: "grab" }}>{col.label}</span>
                          <InfoTip text={col.tip} light />
                          <button onClick={() => setSortConfig({ key, dir: sortConfig.key === key && sortConfig.dir === "asc" ? "desc" : "asc" })}
                            style={iconBtn("rgba(255,255,255,0.6)")}>
                            {sortConfig.key === key ? (sortConfig.dir === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} />}
                          </button>
                          <FilterDropdown
                            options={filterOpts}
                            value={currentFilter}
                            onChange={(val) => setFilters(p => ({ ...p, [key]: val === "All" ? "" : val }))}
                            onClose={() => {}}
                          />
                        </div>
                      </div>
                      <div onMouseDown={(e) => startResize(e, key)} style={{ position: "absolute", top: 0, right: 0, width: "6px", height: "100%", cursor: "col-resize", zIndex: 5 }} />
                    </th>
                  );
                })}
                {!readOnly && (
                  <th style={{ padding: "10px 12px", fontSize: "13px", fontWeight: 600, color: "#fff", textAlign: "center", width: 110, borderLeft: "1px solid rgba(255,255,255,0.14)" }}>
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {sortedData.map((row, i) => {
                const editing = editingId === row.__id;
                return (
                  <tr key={row.__id || i} style={{ background: i % 2 ? T.panel : T.bg, borderBottom: `1px solid ${T.lineSoft}` }}>
                    {colOrder.map((key) => (
                      <td key={key} style={{ padding: "10px 12px", fontSize: "13.5px", color: T.body, borderRight: `1px solid ${T.lineSoft}`, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {editing && key === "employee" ? (
                          <input value={editDraft.employee} onChange={(e) => setEditDraft(d => ({ ...d, employee: e.target.value }))}
                            style={{ ...inputS, padding: "4px 6px", fontSize: "12.5px" }} />
                        ) : editing && key !== "employee" ? (
                          <div style={{ display: "flex", gap: "4px" }}>
                            <input type="date" value={editDraft[key]?.date || ""}
                              onChange={(e) => updateEditStage(key, { date: e.target.value })}
                              style={{ ...inputS, padding: "3px 5px", fontSize: "11.5px", flex: 1 }} />
                            <select value={editDraft[key]?.status || "Not Done"}
                              onChange={(e) => updateEditStage(key, { status: e.target.value })}
                              style={{ ...selectS, padding: "3px 20px 3px 5px", fontSize: "11.5px", flex: 1 }}>
                              <option value="Done">Done</option>
                              <option value="Not Done">Not done</option>
                            </select>
                          </div>
                        ) : row[key]}
                      </td>
                    ))}
                    {!readOnly && (
                      <td style={{ padding: "8px 10px", textAlign: "center", whiteSpace: "nowrap" }}>
                        {editing ? (
                          <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                            <button onClick={saveEdit} style={{ ...btnPrimary, padding: "3px 7px" }} title="Save"><Check size={13} /></button>
                            <button onClick={cancelEdit} style={{ ...btnGhost, padding: "3px 7px" }} title="Cancel"><X size={13} /></button>
                          </div>
                        ) : (
                          <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                            <button onClick={() => startEdit(row)} style={{ ...btnGhost, padding: "3px 7px" }} title="Edit"><Pencil size={13} /></button>
                            <button onClick={() => deleteRow(row)} style={{ ...btnGhost, padding: "3px 7px", color: T.red }} title="Delete"><Trash2 size={13} /></button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────────────────
   QualificationPanel
   ──────────────────────────────────────────────────────────────────────── */
const QualificationPanel = ({ docs, readOnly, onUpdate }) => {
  const employees = docs.qualification?.employees || [];
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({});

  const qualificationOptions = [
    "BCom Accounting", "CA(SA)", "MBA", "BSc Engineering", "LLB", "BCom Marketing",
    "BSc Computer Science", "Human Resources", "Supply Chain Management", "Project Management", "Other"
  ];

  const cols = [
    { key: "name", label: "Employee Name", tip: "Name of the employee.", width: 200 },
    { key: "qualification", label: "Qualification", tip: "Highest qualification.", width: 180 },
    { key: "isCertificationCompulsory", label: "Certification Compulsory?", tip: "Is certification required for this role?", width: 160 },
    { key: "role", label: "Role", tip: "Job role or title.", width: 180 },
  ];

  const rows = employees.map(e => ({
    __id: e.id,
    __raw: e,
    name: e.name || "—",
    qualification: e.qualification || "—",
    isCertificationCompulsory: e.isCertificationCompulsory === "yes" ? "Yes" : "No",
    role: e.role || "—",
  }));

  const iconBtn = (c) => ({ background: "none", border: "none", cursor: "pointer", padding: "4px", borderRadius: "6px", color: c, display: "inline-flex", alignItems: "center" });
  const { colOrder, widths, filters, setFilters, sortConfig, setSortConfig, startResize, handleDragStart, handleDragOver, handleDrop, getFilterOptions, sortedData } = useEnhancedTable(cols, rows);

  const startEdit = (row) => {
    setEditingId(row.__id);
    setEditDraft({ ...row.__raw });
  };
  const cancelEdit = () => { setEditingId(null); setEditDraft({}); };
  const saveEdit = () => {
    if (!onUpdate) { cancelEdit(); return; }
    const next = employees.map(e => e.id === editingId ? { ...e, ...editDraft } : e);
    onUpdate("qualification", { employees: next });
    cancelEdit();
  };
  const deleteRow = (row) => {
    if (!window.confirm("Remove this employee record?")) return;
    if (!onUpdate) return;
    const next = employees.filter(e => e.id !== row.__id);
    onUpdate("qualification", { employees: next });
  };

  return (
    <div style={cardS}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "14px" }}>
        <div>
          <div style={{ fontSize: "13px", fontWeight: 700, color: T.accent }}>Employee Qualification & Clearance</div>
          <div style={{ fontSize: "12.5px", color: T.muted }}>Record employee details, qualifications, and roles</div>
        </div>
        {!readOnly && (
          <button onClick={() => {
            const newEmployee = { id: uid(), name: "New Employee", qualification: "", isCertificationCompulsory: "no", role: "" };
            onUpdate("qualification", { employees: [...employees, newEmployee] });
          }} style={{ ...btnGhost, padding: "5px 10px", fontSize: "12px" }}>
            <Plus size={12} /> Add Employee
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <div style={{ textAlign: "center", padding: "30px", color: T.accent, backgroundColor: T.panel, borderRadius: "8px" }}>
          <p style={{ margin: 0, fontSize: "0.9rem" }}>No employee records yet. Click <strong>Add Employee</strong> to start.</p>
        </div>
      ) : (
        <div style={{ overflowX: "auto", border: `1px solid ${T.lineStrong}`, borderRadius: "10px" }}>
          <table style={{ borderCollapse: "separate", borderSpacing: 0, width: "100%", tableLayout: "fixed" }}>
            <thead>
              <tr style={{ background: T.header, color: "#fff" }}>
                {colOrder.map((key) => {
                  const col = cols.find(c => c.key === key);
                  if (!col) return null;
                  const currentFilter = filters[key] || "All";
                  const filterOpts = getFilterOptions(key);
                  return (
                    <th key={key} draggable onDragStart={(e) => handleDragStart(e, key)} onDragOver={handleDragOver} onDrop={(e) => handleDrop(e, key)}
                      style={{ padding: 0, borderRight: "1px solid rgba(255,255,255,0.14)", position: "relative", verticalAlign: "top", width: widths[key], userSelect: "none" }}>
                      <div style={{ padding: "10px 12px 8px", display: "flex", flexDirection: "column", gap: "4px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                          <span style={{ fontSize: "13px", fontWeight: 600, color: "#fff", whiteSpace: "nowrap", cursor: "grab" }}>{col.label}</span>
                          <InfoTip text={col.tip} light />
                          <button onClick={() => setSortConfig({ key, dir: sortConfig.key === key && sortConfig.dir === "asc" ? "desc" : "asc" })} style={iconBtn("rgba(255,255,255,0.6)")}>
                            {sortConfig.key === key ? (sortConfig.dir === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} />}
                          </button>
                          <FilterDropdown options={filterOpts} value={currentFilter}
                            onChange={(val) => setFilters(p => ({ ...p, [key]: val === "All" ? "" : val }))} onClose={() => {}} />
                        </div>
                      </div>
                      <div onMouseDown={(e) => startResize(e, key)} style={{ position: "absolute", top: 0, right: 0, width: "6px", height: "100%", cursor: "col-resize", zIndex: 5 }} />
                    </th>
                  );
                })}
                {!readOnly && (
                  <th style={{ padding: "10px 12px", fontSize: "13px", fontWeight: 600, color: "#fff", textAlign: "center", width: 110, borderLeft: "1px solid rgba(255,255,255,0.14)" }}>Actions</th>
                )}
              </tr>
            </thead>
            <tbody>
              {sortedData.map((row, i) => {
                const editing = editingId === row.__id;
                return (
                  <tr key={row.__id || i} style={{ background: i % 2 ? T.panel : T.bg, borderBottom: `1px solid ${T.lineSoft}` }}>
                    {colOrder.map((key) => (
                      <td key={key} style={{ padding: "10px 12px", fontSize: "13.5px", color: T.body, borderRight: `1px solid ${T.lineSoft}`, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {editing ? (
                          key === "qualification" ? (
                            <select value={editDraft.qualification} onChange={(e) => setEditDraft(d => ({ ...d, qualification: e.target.value }))} style={{ ...selectS, padding: "3px 20px 3px 5px", fontSize: "12px" }}>
                              <option value="">Select</option>
                              {qualificationOptions.map(q => <option key={q} value={q}>{q}</option>)}
                            </select>
                          ) : key === "isCertificationCompulsory" ? (
                            <select value={editDraft.isCertificationCompulsory} onChange={(e) => setEditDraft(d => ({ ...d, isCertificationCompulsory: e.target.value }))} style={{ ...selectS, padding: "3px 20px 3px 5px", fontSize: "12px" }}>
                              <option value="yes">Yes</option>
                              <option value="no">No</option>
                            </select>
                          ) : (
                            <input value={editDraft[key] || ""} onChange={(e) => setEditDraft(d => ({ ...d, [key]: e.target.value }))} style={{ ...inputS, padding: "3px 5px", fontSize: "12.5px" }} />
                          )
                        ) : row[key]}
                      </td>
                    ))}
                    {!readOnly && (
                      <td style={{ padding: "8px 10px", textAlign: "center", whiteSpace: "nowrap" }}>
                        {editing ? (
                          <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                            <button onClick={saveEdit} style={{ ...btnPrimary, padding: "3px 7px" }} title="Save"><Check size={13} /></button>
                            <button onClick={cancelEdit} style={{ ...btnGhost, padding: "3px 7px" }} title="Cancel"><X size={13} /></button>
                          </div>
                        ) : (
                          <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                            <button onClick={() => startEdit(row)} style={{ ...btnGhost, padding: "3px 7px" }} title="Edit"><Pencil size={13} /></button>
                            <button onClick={() => deleteRow(row)} style={{ ...btnGhost, padding: "3px 7px", color: T.red }} title="Delete"><Trash2 size={13} /></button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────────────────
   WorkforceRegisterPanel (Renamed from Employee List)
   ──────────────────────────────────────────────────────────────────────── */
const WorkforceRegisterPanel = ({ docs, readOnly, onUpdate }) => {
  const employees = docs.workforceRegister?.employees || [];
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({});

  const cols = [
    { key: "name", label: "Employee Name", tip: "Name of the employee.", width: 200 },
    { key: "role", label: "Role", tip: "Job role or title.", width: 200 },
    { key: "department", label: "Department", tip: "Department.", width: 180 },
  ];

  const rows = employees.map(e => ({
    __id: e.id,
    __raw: e,
    name: e.name || "—",
    role: e.role || "—",
    department: e.department || "—",
  }));

  const iconBtn = (c) => ({ background: "none", border: "none", cursor: "pointer", padding: "4px", borderRadius: "6px", color: c, display: "inline-flex", alignItems: "center" });
  const { colOrder, widths, filters, setFilters, sortConfig, setSortConfig, startResize, handleDragStart, handleDragOver, handleDrop, getFilterOptions, sortedData } = useEnhancedTable(cols, rows);

  const startEdit = (row) => {
    setEditingId(row.__id);
    setEditDraft({ ...row.__raw });
  };
  const cancelEdit = () => { setEditingId(null); setEditDraft({}); };
  const saveEdit = () => {
    if (!onUpdate) { cancelEdit(); return; }
    const next = employees.map(e => e.id === editingId ? { ...e, ...editDraft } : e);
    onUpdate("workforceRegister", { employees: next });
    cancelEdit();
  };
  const deleteRow = (row) => {
    if (!window.confirm("Remove this employee record?")) return;
    if (!onUpdate) return;
    const next = employees.filter(e => e.id !== row.__id);
    onUpdate("workforceRegister", { employees: next });
  };

  return (
    <div style={cardS}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "14px" }}>
        <div>
          <div style={{ fontSize: "13px", fontWeight: 700, color: T.accent }}>Workforce Register</div>
          <div style={{ fontSize: "12.5px", color: T.muted }}>Complete list of all employees</div>
        </div>
        {!readOnly && (
          <button onClick={() => {
            const newEmployee = { id: uid(), name: "New Employee", role: "", department: "" };
            onUpdate("workforceRegister", { employees: [...employees, newEmployee] });
          }} style={{ ...btnGhost, padding: "5px 10px", fontSize: "12px" }}>
            <Plus size={12} /> Add Employee
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <div style={{ textAlign: "center", padding: "30px", color: T.accent, backgroundColor: T.panel, borderRadius: "8px" }}>
          <p style={{ margin: 0, fontSize: "0.9rem" }}>No employee records yet. Click <strong>Add Employee</strong> to start.</p>
        </div>
      ) : (
        <div style={{ overflowX: "auto", border: `1px solid ${T.lineStrong}`, borderRadius: "10px" }}>
          <table style={{ borderCollapse: "separate", borderSpacing: 0, width: "100%", tableLayout: "fixed" }}>
            <thead>
              <tr style={{ background: T.header, color: "#fff" }}>
                {colOrder.map((key) => {
                  const col = cols.find(c => c.key === key);
                  if (!col) return null;
                  const currentFilter = filters[key] || "All";
                  const filterOpts = getFilterOptions(key);
                  return (
                    <th key={key} draggable onDragStart={(e) => handleDragStart(e, key)} onDragOver={handleDragOver} onDrop={(e) => handleDrop(e, key)}
                      style={{ padding: 0, borderRight: "1px solid rgba(255,255,255,0.14)", position: "relative", verticalAlign: "top", width: widths[key], userSelect: "none" }}>
                      <div style={{ padding: "10px 12px 8px", display: "flex", flexDirection: "column", gap: "4px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                          <span style={{ fontSize: "13px", fontWeight: 600, color: "#fff", whiteSpace: "nowrap", cursor: "grab" }}>{col.label}</span>
                          <InfoTip text={col.tip} light />
                          <button onClick={() => setSortConfig({ key, dir: sortConfig.key === key && sortConfig.dir === "asc" ? "desc" : "asc" })} style={iconBtn("rgba(255,255,255,0.6)")}>
                            {sortConfig.key === key ? (sortConfig.dir === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} />}
                          </button>
                          <FilterDropdown options={filterOpts} value={currentFilter}
                            onChange={(val) => setFilters(p => ({ ...p, [key]: val === "All" ? "" : val }))} onClose={() => {}} />
                        </div>
                      </div>
                      <div onMouseDown={(e) => startResize(e, key)} style={{ position: "absolute", top: 0, right: 0, width: "6px", height: "100%", cursor: "col-resize", zIndex: 5 }} />
                    </th>
                  );
                })}
                {!readOnly && (
                  <th style={{ padding: "10px 12px", fontSize: "13px", fontWeight: 600, color: "#fff", textAlign: "center", width: 110, borderLeft: "1px solid rgba(255,255,255,0.14)" }}>Actions</th>
                )}
              </tr>
            </thead>
            <tbody>
              {sortedData.map((row, i) => {
                const editing = editingId === row.__id;
                return (
                  <tr key={row.__id || i} style={{ background: i % 2 ? T.panel : T.bg, borderBottom: `1px solid ${T.lineSoft}` }}>
                    {colOrder.map((key) => (
                      <td key={key} style={{ padding: "10px 12px", fontSize: "13.5px", color: T.body, borderRight: `1px solid ${T.lineSoft}`, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {editing ? (
                          <input value={editDraft[key] || ""} onChange={(e) => setEditDraft(d => ({ ...d, [key]: e.target.value }))} style={{ ...inputS, padding: "3px 5px", fontSize: "12.5px" }} />
                        ) : row[key]}
                      </td>
                    ))}
                    {!readOnly && (
                      <td style={{ padding: "8px 10px", textAlign: "center", whiteSpace: "nowrap" }}>
                        {editing ? (
                          <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                            <button onClick={saveEdit} style={{ ...btnPrimary, padding: "3px 7px" }} title="Save"><Check size={13} /></button>
                            <button onClick={cancelEdit} style={{ ...btnGhost, padding: "3px 7px" }} title="Cancel"><X size={13} /></button>
                          </div>
                        ) : (
                          <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                            <button onClick={() => startEdit(row)} style={{ ...btnGhost, padding: "3px 7px" }} title="Edit"><Pencil size={13} /></button>
                            <button onClick={() => deleteRow(row)} style={{ ...btnGhost, padding: "3px 7px", color: T.red }} title="Delete"><Trash2 size={13} /></button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────────────────
   CapacityLoadPanel
   ──────────────────────────────────────────────────────────────────────── */
const CapacityLoadPanel = ({ docs, fy, readOnly, onUpdate }) => {
  const exec = docs.exec?.executionData || {};
  const months = useMemo(() => fyMonths(fy.startYear, fy.startMonth), [fy]);
  const [editingMonth, setEditingMonth] = useState(null);
  const [editValue, setEditValue] = useState("");

  const loadStatus = (v) => {
    if (v === "1" || v === 1) return { text: "Low", color: T.green, bg: T.greenBg };
    if (v === "2" || v === 2) return { text: "Medium", color: T.amber, bg: T.amberBg };
    if (v === "3" || v === 3) return { text: "High", color: T.red, bg: T.redBg };
    if (v === "4" || v === 4) return { text: "Critical", color: T.red, bg: T.redBg };
    return { text: "—", color: T.faint, bg: T.raised };
  };

  const startEdit = (monthIdx) => {
    setEditingMonth(monthIdx);
    setEditValue(exec.founderLoad?.[monthIdx] ?? "");
  };
  const saveEdit = () => {
    if (!onUpdate) { setEditingMonth(null); return; }
    const arr = Array.isArray(exec.founderLoad) ? [...exec.founderLoad] : Array(12).fill("");
    while (arr.length < 12) arr.push("");
    arr[editingMonth] = editValue === "" ? "" : Number(editValue);
    onUpdate("exec", { executionData: { ...exec, founderLoad: arr } });
    setEditingMonth(null);
  };
  const cancelEdit = () => {
    setEditingMonth(null);
    setEditValue("");
  };

  return (
    <div style={cardS}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "14px" }}>
        <div>
          <div style={{ fontSize: "13px", fontWeight: 700, color: T.accent }}>Founder Operational Load</div>
          <div style={{ fontSize: "12.5px", color: T.muted }}>FY {fyLabel(fy.startYear, fy.startMonth)}</div>
        </div>
      </div>
      
      <div style={{ overflowX: "auto", border: `1px solid ${T.lineStrong}`, borderRadius: "10px" }}>
        <table style={{ borderCollapse: "separate", borderSpacing: 0, width: "100%", tableLayout: "fixed" }}>
          <thead>
            <tr style={{ background: T.header, color: "#fff" }}>
              {months.map((m) => (
                <th key={m.key} style={{ padding: "10px 12px", fontSize: "13px", fontWeight: 600, color: "#fff", textAlign: "center", borderRight: "1px solid rgba(255,255,255,0.14)" }}>
                  {m.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr style={{ background: T.bg }}>
              {months.map((m) => {
                const s = loadStatus(exec.founderLoad?.[m.month]);
                const editing = editingMonth === m.month;
                return (
                  <td key={m.key} style={{ padding: "10px 12px", textAlign: "center", borderRight: `1px solid ${T.lineSoft}` }}>
                    {editing ? (
                      <select value={editValue} onChange={(e) => setEditValue(e.target.value)}
                        style={{ ...selectS, padding: "4px 20px 4px 5px", fontSize: "11.5px" }}>
                        <option value="">—</option>
                        <option value="1">1 · Low</option>
                        <option value="2">2 · Medium</option>
                        <option value="3">3 · High</option>
                        <option value="4">4 · Critical</option>
                      </select>
                    ) : (
                      <div style={{ padding: "6px 4px", borderRadius: "6px", background: s.bg, color: s.color, fontSize: "11.5px", fontWeight: 700, cursor: "pointer" }}
                        onClick={() => !readOnly && startEdit(m.month)}>
                        {s.text}
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>

      {!readOnly && editingMonth !== null && (
        <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: "10px" }}>
          <button onClick={cancelEdit} style={{ ...btnGhost, padding: "6px 12px", fontSize: "12.5px" }}>Cancel</button>
          <button onClick={saveEdit} style={{ ...btnPrimary, padding: "6px 14px", fontSize: "12.5px" }}><Check size={13} /> Save</button>
        </div>
      )}

      <p style={{ fontSize: "12px", color: T.muted, margin: "10px 0 0" }}>
        Low means the founder is on strategy and operations run without them. Critical means the organisation stops when they do. Aim for Low to Medium.
      </p>
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────────────────
   CapacitySpanPanel
   ──────────────────────────────────────────────────────────────────────── */
const CapacitySpanPanel = ({ docs, fy, readOnly, onUpdate }) => {
  const exec = docs.exec?.executionData || {};
  const months = useMemo(() => fyMonths(fy.startYear, fy.startMonth), [fy]);
  const [editingMonth, setEditingMonth] = useState(null);
  const [editValue, setEditValue] = useState("");

  const spanStatus = (v) => {
    const n = parseFloat(v);
    if (!Number.isFinite(n)) return { text: "—", color: T.faint, bg: T.raised };
    if (n >= 5 && n <= 8) return { text: n.toFixed(1), color: T.green, bg: T.greenBg };
    if (n < 3 || n > 12) return { text: n.toFixed(1), color: T.red, bg: T.redBg };
    return { text: n.toFixed(1), color: T.amber, bg: T.amberBg };
  };

  const startEdit = (monthIdx) => {
    setEditingMonth(monthIdx);
    setEditValue(exec.spanOfControl?.[monthIdx] ?? "");
  };
  const saveEdit = () => {
    if (!onUpdate) { setEditingMonth(null); return; }
    const arr = Array.isArray(exec.spanOfControl) ? [...exec.spanOfControl] : Array(12).fill("");
    while (arr.length < 12) arr.push("");
    arr[editingMonth] = editValue === "" ? "" : Number(editValue);
    onUpdate("exec", { executionData: { ...exec, spanOfControl: arr } });
    setEditingMonth(null);
  };
  const cancelEdit = () => {
    setEditingMonth(null);
    setEditValue("");
  };

  return (
    <div style={cardS}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "14px" }}>
        <div>
          <div style={{ fontSize: "13px", fontWeight: 700, color: T.accent }}>Average Span of Control</div>
          <div style={{ fontSize: "12.5px", color: T.muted }}>FY {fyLabel(fy.startYear, fy.startMonth)}</div>
        </div>
      </div>
      
      <div style={{ overflowX: "auto", border: `1px solid ${T.lineStrong}`, borderRadius: "10px" }}>
        <table style={{ borderCollapse: "separate", borderSpacing: 0, width: "100%", tableLayout: "fixed" }}>
          <thead>
            <tr style={{ background: T.header, color: "#fff" }}>
              {months.map((m) => (
                <th key={m.key} style={{ padding: "10px 12px", fontSize: "13px", fontWeight: 600, color: "#fff", textAlign: "center", borderRight: "1px solid rgba(255,255,255,0.14)" }}>
                  {m.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr style={{ background: T.bg }}>
              {months.map((m) => {
                const s = spanStatus(exec.spanOfControl?.[m.month]);
                const editing = editingMonth === m.month;
                return (
                  <td key={m.key} style={{ padding: "10px 12px", textAlign: "center", borderRight: `1px solid ${T.lineSoft}` }}>
                    {editing ? (
                      <input type="number" step="0.1" value={editValue} onChange={(e) => setEditValue(e.target.value)}
                        style={{ ...inputS, padding: "4px 6px", fontSize: "12px", textAlign: "center" }} />
                    ) : (
                      <div style={{ padding: "6px 4px", borderRadius: "6px", background: s.bg, color: s.color, fontSize: "11.5px", fontWeight: 700, cursor: "pointer" }}
                        onClick={() => !readOnly && startEdit(m.month)}>
                        {s.text}
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>

      {!readOnly && editingMonth !== null && (
        <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: "10px" }}>
          <button onClick={cancelEdit} style={{ ...btnGhost, padding: "6px 12px", fontSize: "12.5px" }}>Cancel</button>
          <button onClick={saveEdit} style={{ ...btnPrimary, padding: "6px 14px", fontSize: "12.5px" }}><Check size={13} /> Save</button>
        </div>
      )}

      <p style={{ fontSize: "12px", color: T.muted, margin: "10px 0 0" }}>
        Five to eight direct reports is the working range. Below three is top-heavy; above twelve and supervision stops being real.
      </p>
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────────────────
   RecordsTermPanel
   ──────────────────────────────────────────────────────────────────────── */
const RecordsTermPanel = ({ docs, readOnly, onUpdate }) => {
  const terms = docs.term?.entries || [];
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({});

  const byReason = terms.reduce((acc, e) => { acc[e.reason] = (acc[e.reason] || 0) + 1; return acc; }, {});
  const reasons = Object.keys(byReason);

  const cols = [
    { key: "name", label: "Employee", tip: "Name of the employee who left.", width: 180 },
    { key: "dateStarted", label: "Started", tip: "Date the employee started.", width: 120 },
    { key: "dateEnded", label: "Ended", tip: "Date the employee left.", width: 120 },
    { key: "reason", label: "Reason", tip: "Reason for termination.", width: 150 },
  ];

  const rows = terms.map(e => ({
    __id: e.id,
    __raw: e,
    name: e.name || "—",
    dateStarted: e.dateStarted || "—",
    dateEnded: e.dateEnded || "—",
    reason: e.reason || "—",
  }));

  const iconBtn = (c) => ({ background: "none", border: "none", cursor: "pointer", padding: "4px", borderRadius: "6px", color: c, display: "inline-flex", alignItems: "center" });
  
  const { colOrder, widths, filters, setFilters, sortConfig, setSortConfig, startResize, handleDragStart, handleDragOver, handleDrop, getFilterOptions, sortedData } = useEnhancedTable(cols, rows);

  const startEdit = (row) => {
    setEditingId(row.__id);
    setEditDraft({
      name: row.__raw.name || "",
      dateStarted: row.__raw.dateStarted || "",
      dateEnded: row.__raw.dateEnded || "",
      reason: row.__raw.reason || "",
    });
  };
  const cancelEdit = () => { setEditingId(null); setEditDraft({}); };
  const saveEdit = () => {
    if (!onUpdate) { cancelEdit(); return; }
    const next = terms.map(e => e.id === editingId ? { ...e, ...editDraft } : e);
    onUpdate("term", { entries: next });
    cancelEdit();
  };
  const deleteRow = (row) => {
    if (!window.confirm("Remove this termination record?")) return;
    if (!onUpdate) return;
    const next = terms.filter(e => e.id !== row.__id);
    onUpdate("term", { entries: next });
  };

  return (
    <div style={cardS}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "14px" }}>
        <div>
          <div style={{ fontSize: "13px", fontWeight: 700, color: T.accent }}>Termination Records</div>
          <div style={{ fontSize: "12.5px", color: T.muted }}>{terms.length} exits recorded · {reasons.length} distinct reasons</div>
        </div>
      </div>
      
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "18px", alignItems: "start" }}>
        {rows.length === 0 ? (
          <div style={{ textAlign: "center", padding: "30px", color: T.accent, backgroundColor: T.panel, borderRadius: "8px" }}>
            <p style={{ margin: 0, fontSize: "0.9rem" }}>No termination records yet. Use the <strong>Add Data</strong> button to start tracking.</p>
          </div>
        ) : (
          <>
            <div style={{ overflowX: "auto", border: `1px solid ${T.lineStrong}`, borderRadius: "10px" }}>
              <table style={{ borderCollapse: "separate", borderSpacing: 0, width: "100%", tableLayout: "fixed" }}>
                <thead>
                  <tr style={{ background: T.header, color: "#fff" }}>
                    {colOrder.map((key) => {
                      const col = cols.find(c => c.key === key);
                      if (!col) return null;
                      const currentFilter = filters[key] || "All";
                      const filterOpts = getFilterOptions(key);
                      return (
                        <th
                          key={key}
                          draggable
                          onDragStart={(e) => handleDragStart(e, key)}
                          onDragOver={handleDragOver}
                          onDrop={(e) => handleDrop(e, key)}
                          style={{ padding: 0, borderRight: "1px solid rgba(255,255,255,0.14)", position: "relative", verticalAlign: "top", width: widths[key], userSelect: "none" }}
                        >
                          <div style={{ padding: "10px 12px 8px", display: "flex", flexDirection: "column", gap: "4px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                              <span style={{ fontSize: "13px", fontWeight: 600, color: "#fff", whiteSpace: "nowrap", cursor: "grab" }}>{col.label}</span>
                              <InfoTip text={col.tip} light />
                              <button onClick={() => setSortConfig({ key, dir: sortConfig.key === key && sortConfig.dir === "asc" ? "desc" : "asc" })}
                                style={iconBtn("rgba(255,255,255,0.6)")}>
                                {sortConfig.key === key ? (sortConfig.dir === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} />}
                              </button>
                              <FilterDropdown
                                options={filterOpts}
                                value={currentFilter}
                                onChange={(val) => setFilters(p => ({ ...p, [key]: val === "All" ? "" : val }))}
                                onClose={() => {}}
                              />
                            </div>
                          </div>
                          <div onMouseDown={(e) => startResize(e, key)} style={{ position: "absolute", top: 0, right: 0, width: "6px", height: "100%", cursor: "col-resize", zIndex: 5 }} />
                        </th>
                      );
                    })}
                    {!readOnly && (
                      <th style={{ padding: "10px 12px", fontSize: "13px", fontWeight: 600, color: "#fff", textAlign: "center", width: 110, borderLeft: "1px solid rgba(255,255,255,0.14)" }}>
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {sortedData.map((row, i) => {
                    const editing = editingId === row.__id;
                    return (
                      <tr key={row.__id || i} style={{ background: i % 2 ? T.panel : T.bg, borderBottom: `1px solid ${T.lineSoft}` }}>
                        {colOrder.map((key) => (
                          <td key={key} style={{ padding: "10px 12px", fontSize: "13.5px", color: T.body, borderRight: `1px solid ${T.lineSoft}`, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {editing ? (
                              key === "reason" ? (
                                <select value={editDraft.reason} onChange={(e) => setEditDraft(d => ({ ...d, reason: e.target.value }))}
                                  style={{ ...selectS, padding: "3px 20px 3px 5px", fontSize: "12px" }}>
                                  <option value="">—</option>
                                  {["Performance","Resignation","Redundancy","Misconduct","Retirement","Other"].map(r => (
                                    <option key={r} value={r}>{r}</option>
                                  ))}
                                </select>
                              ) : key === "dateStarted" || key === "dateEnded" ? (
                                <input type="date" value={editDraft[key] || ""} onChange={(e) => setEditDraft(d => ({ ...d, [key]: e.target.value }))}
                                  style={{ ...inputS, padding: "3px 5px", fontSize: "12px" }} />
                              ) : (
                                <input value={editDraft[key] || ""} onChange={(e) => setEditDraft(d => ({ ...d, [key]: e.target.value }))}
                                  style={{ ...inputS, padding: "3px 5px", fontSize: "12.5px" }} />
                              )
                            ) : key === "reason" ? (
                              <span style={{ fontSize: "11.5px", fontWeight: 600, padding: "3px 9px", borderRadius: "999px", background: T.redBg, color: T.red }}>{row[key]}</span>
                            ) : row[key]}
                          </td>
                        ))}
                        {!readOnly && (
                          <td style={{ padding: "8px 10px", textAlign: "center", whiteSpace: "nowrap" }}>
                            {editing ? (
                              <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                                <button onClick={saveEdit} style={{ ...btnPrimary, padding: "3px 7px" }} title="Save"><Check size={13} /></button>
                                <button onClick={cancelEdit} style={{ ...btnGhost, padding: "3px 7px" }} title="Cancel"><X size={13} /></button>
                              </div>
                            ) : (
                              <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                                <button onClick={() => startEdit(row)} style={{ ...btnGhost, padding: "3px 7px" }} title="Edit"><Pencil size={13} /></button>
                                <button onClick={() => deleteRow(row)} style={{ ...btnGhost, padding: "3px 7px", color: T.red }} title="Delete"><Trash2 size={13} /></button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {reasons.length > 0 && (
              <div>
                <div style={{ fontSize: "12.5px", fontWeight: 600, color: T.accent, marginBottom: "8px" }}>Reasons for leaving</div>
                <div style={{ height: "230px" }}>
                  <Pie data={{ 
                    labels: reasons, 
                    datasets: [{ 
                      data: reasons.map((r) => byReason[r]), 
                      backgroundColor: BROWN, 
                      borderWidth: 0 
                    }] 
                  }}
                    options={{ responsive: true, maintainAspectRatio: false,
                      plugins: {
                        legend: { position: "bottom", labels: { color: T.body, font: { size: 11 }, usePointStyle: true, boxWidth: 8 } },
                        datalabels: { color: "#fff", font: { weight: "bold", size: 12 }, formatter: (v) => (v > 0 ? v : "") },
                        tooltip: { backgroundColor: T.ink, padding: 10, cornerRadius: 8, 
                          callbacks: { label: (c) => `${c.label}: ${c.raw} (${terms.length ? ((c.raw / terms.length) * 100).toFixed(1) : 0}%)` } },
                      } }}
                    plugins={[ChartDataLabels]} />
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────────────────
   RecordsHirePanel
   ──────────────────────────────────────────────────────────────────────── */
const RecordsHirePanel = ({ docs, readOnly, onUpdate }) => {
  const hires = docs.hire?.entries || [];
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({});

  const byType = {
    Permanent: hires.filter((e) => e.contractType === "Permanent").length,
    Contract: hires.filter((e) => e.contractType === "Contract").length,
    Internship: hires.filter((e) => e.contractType === "Internship").length,
  };
  const types = Object.keys(byType).filter((t) => byType[t] > 0);

  const cols = [
    { key: "name", label: "Employee", tip: "Name of the new hire.", width: 180 },
    { key: "dateStarted", label: "Started", tip: "Date the employee started.", width: 120 },
    { key: "contractType", label: "Contract", tip: "Type of contract.", width: 120 },
    { key: "endDate", label: "Ends", tip: "End date for fixed-term contracts.", width: 120 },
  ];

  const rows = hires.map(e => ({
    __id: e.id,
    __raw: e,
    name: e.name || "—",
    dateStarted: e.dateStarted || "—",
    contractType: e.contractType || "—",
    endDate: e.endDate || "—",
  }));

  const iconBtn = (c) => ({ background: "none", border: "none", cursor: "pointer", padding: "4px", borderRadius: "6px", color: c, display: "inline-flex", alignItems: "center" });
  
  const { colOrder, widths, filters, setFilters, sortConfig, setSortConfig, startResize, handleDragStart, handleDragOver, handleDrop, getFilterOptions, sortedData } = useEnhancedTable(cols, rows);

  const startEdit = (row) => {
    setEditingId(row.__id);
    setEditDraft({
      name: row.__raw.name || "",
      dateStarted: row.__raw.dateStarted || "",
      contractType: row.__raw.contractType || "Permanent",
      endDate: row.__raw.endDate || "",
    });
  };
  const cancelEdit = () => { setEditingId(null); setEditDraft({}); };
  const saveEdit = () => {
    if (!onUpdate) { cancelEdit(); return; }
    const next = hires.map(e => e.id === editingId ? { ...e, ...editDraft } : e);
    onUpdate("hire", { entries: next });
    cancelEdit();
  };
  const deleteRow = (row) => {
    if (!window.confirm("Remove this hire record?")) return;
    if (!onUpdate) return;
    const next = hires.filter(e => e.id !== row.__id);
    onUpdate("hire", { entries: next });
  };

  return (
    <div style={cardS}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "14px" }}>
        <div>
          <div style={{ fontSize: "13px", fontWeight: 700, color: T.accent }}>New Hire Records</div>
          <div style={{ fontSize: "12.5px", color: T.muted }}>
            {hires.length} hires · {byType.Permanent} permanent, {byType.Contract} contract, {byType.Internship} internship
          </div>
        </div>
      </div>
      
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "18px", alignItems: "start" }}>
        {rows.length === 0 ? (
          <div style={{ textAlign: "center", padding: "30px", color: T.accent, backgroundColor: T.panel, borderRadius: "8px" }}>
            <p style={{ margin: 0, fontSize: "0.9rem" }}>No new hire records yet. Use the <strong>Add Data</strong> button to start tracking.</p>
          </div>
        ) : (
          <>
            <div style={{ overflowX: "auto", border: `1px solid ${T.lineStrong}`, borderRadius: "10px" }}>
              <table style={{ borderCollapse: "separate", borderSpacing: 0, width: "100%", tableLayout: "fixed" }}>
                <thead>
                  <tr style={{ background: T.header, color: "#fff" }}>
                    {colOrder.map((key) => {
                      const col = cols.find(c => c.key === key);
                      if (!col) return null;
                      const currentFilter = filters[key] || "All";
                      const filterOpts = getFilterOptions(key);
                      return (
                        <th
                          key={key}
                          draggable
                          onDragStart={(e) => handleDragStart(e, key)}
                          onDragOver={handleDragOver}
                          onDrop={(e) => handleDrop(e, key)}
                          style={{ padding: 0, borderRight: "1px solid rgba(255,255,255,0.14)", position: "relative", verticalAlign: "top", width: widths[key], userSelect: "none" }}
                        >
                          <div style={{ padding: "10px 12px 8px", display: "flex", flexDirection: "column", gap: "4px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                              <span style={{ fontSize: "13px", fontWeight: 600, color: "#fff", whiteSpace: "nowrap", cursor: "grab" }}>{col.label}</span>
                              <InfoTip text={col.tip} light />
                              <button onClick={() => setSortConfig({ key, dir: sortConfig.key === key && sortConfig.dir === "asc" ? "desc" : "asc" })}
                                style={iconBtn("rgba(255,255,255,0.6)")}>
                                {sortConfig.key === key ? (sortConfig.dir === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} />}
                              </button>
                              <FilterDropdown
                                options={filterOpts}
                                value={currentFilter}
                                onChange={(val) => setFilters(p => ({ ...p, [key]: val === "All" ? "" : val }))}
                                onClose={() => {}}
                              />
                            </div>
                          </div>
                          <div onMouseDown={(e) => startResize(e, key)} style={{ position: "absolute", top: 0, right: 0, width: "6px", height: "100%", cursor: "col-resize", zIndex: 5 }} />
                        </th>
                      );
                    })}
                    {!readOnly && (
                      <th style={{ padding: "10px 12px", fontSize: "13px", fontWeight: 600, color: "#fff", textAlign: "center", width: 110, borderLeft: "1px solid rgba(255,255,255,0.14)" }}>
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {sortedData.map((row, i) => {
                    const editing = editingId === row.__id;
                    return (
                      <tr key={row.__id || i} style={{ background: i % 2 ? T.panel : T.bg, borderBottom: `1px solid ${T.lineSoft}` }}>
                        {colOrder.map((key) => (
                          <td key={key} style={{ padding: "10px 12px", fontSize: "13.5px", color: T.body, borderRight: `1px solid ${T.lineSoft}`, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {editing ? (
                              key === "contractType" ? (
                                <select value={editDraft.contractType} onChange={(e) => setEditDraft(d => ({ ...d, contractType: e.target.value }))}
                                  style={{ ...selectS, padding: "3px 20px 3px 5px", fontSize: "12px" }}>
                                  {["Permanent","Contract","Internship"].map(t => (
                                    <option key={t} value={t}>{t}</option>
                                  ))}
                                </select>
                              ) : key === "dateStarted" || key === "endDate" ? (
                                <input type="date" value={editDraft[key] || ""} onChange={(e) => setEditDraft(d => ({ ...d, [key]: e.target.value }))}
                                  style={{ ...inputS, padding: "3px 5px", fontSize: "12px" }} />
                              ) : (
                                <input value={editDraft[key] || ""} onChange={(e) => setEditDraft(d => ({ ...d, [key]: e.target.value }))}
                                  style={{ ...inputS, padding: "3px 5px", fontSize: "12.5px" }} />
                              )
                            ) : key === "contractType" ? (
                              <span style={{ fontSize: "11.5px", fontWeight: 600, padding: "3px 9px", borderRadius: "999px", background: T.raised, color: T.body }}>{row[key]}</span>
                            ) : row[key]}
                          </td>
                        ))}
                        {!readOnly && (
                          <td style={{ padding: "8px 10px", textAlign: "center", whiteSpace: "nowrap" }}>
                            {editing ? (
                              <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                                <button onClick={saveEdit} style={{ ...btnPrimary, padding: "3px 7px" }} title="Save"><Check size={13} /></button>
                                <button onClick={cancelEdit} style={{ ...btnGhost, padding: "3px 7px" }} title="Cancel"><X size={13} /></button>
                              </div>
                            ) : (
                              <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                                <button onClick={() => startEdit(row)} style={{ ...btnGhost, padding: "3px 7px" }} title="Edit"><Pencil size={13} /></button>
                                <button onClick={() => deleteRow(row)} style={{ ...btnGhost, padding: "3px 7px", color: T.red }} title="Delete"><Trash2 size={13} /></button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {types.length > 0 && (
              <div>
                <div style={{ fontSize: "12.5px", fontWeight: 600, color: T.accent, marginBottom: "8px" }}>Hires by contract type</div>
                <div style={{ height: "230px" }}>
                  <Pie data={{ 
                    labels: types, 
                    datasets: [{ 
                      data: types.map((t) => byType[t]), 
                      backgroundColor: [T.green, T.amber, "#6d28d9"], 
                      borderWidth: 0 
                    }] 
                  }}
                    options={{ responsive: true, maintainAspectRatio: false,
                      plugins: {
                        legend: { position: "bottom", labels: { color: T.body, font: { size: 11 }, usePointStyle: true, boxWidth: 8 } },
                        datalabels: { color: "#fff", font: { weight: "bold", size: 12 }, formatter: (v) => (v > 0 ? v : "") },
                        tooltip: { backgroundColor: T.ink, padding: 10, cornerRadius: 8, 
                          callbacks: { label: (c) => `${c.label}: ${c.raw} (${hires.length ? ((c.raw / hires.length) * 100).toFixed(1) : 0}%)` } },
                      } }}
                    plugins={[ChartDataLabels]} />
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

const REASONS = ["Performance","Resignation","Redundancy","Misconduct","Retirement","Other"];
const CONTRACT_TYPES = ["Permanent","Contract","Internship"];

const RecordsModal = ({ mode, docs, onClose, onSave }) => {
  const [employees, setEmployees] = useState(() => [...(docs.track?.employees || [])]);
  const [qualifications, setQualifications] = useState(() => [...(docs.qualification?.employees || [])]);
  const [workforce, setWorkforce] = useState(() => [...(docs.workforceRegister?.employees || [])]);
  const [terms, setTerms] = useState(() => [...(docs.term?.entries || [])]);
  const [hires, setHires] = useState(() => [...(docs.hire?.entries || [])]);
  const [saving, setSaving] = useState(false);
  const [newTerm, setNewTerm] = useState({ name: "", dateStarted: "", dateEnded: "", reason: "", customReason: "" });
  const [newHire, setNewHire] = useState({ name: "", dateStarted: "", contractType: "Permanent", endDate: "" });
  const [exec, setExec] = useState(() => ({ ...(docs.exec?.executionData || {}) }));

  const title = mode === "tracking" ? "Employee development tracking"
    : mode === "qualification" ? "Employee Qualification & Clearance"
    : mode === "workforceRegister" ? "Workforce Register"
    : mode === "capacityLoad" ? "Founder Operational Load"
    : mode === "capacitySpan" ? "Average Span of Control"
    : mode === "recordsTerm" ? "Termination Records"
    : mode === "recordsHire" ? "New Hire Records"
    : "People records";

  const commit = async () => {
    setSaving(true);
    if (mode === "tracking") await onSave("track", { employees });
    if (mode === "qualification") await onSave("qualification", { employees: qualifications });
    if (mode === "workforceRegister") await onSave("workforceRegister", { employees: workforce });
    if (mode === "capacityLoad") await onSave("exec", { executionData: { ...docs.exec?.executionData, founderLoad: exec.founderLoad } });
    if (mode === "capacitySpan") await onSave("exec", { executionData: { ...docs.exec?.executionData, spanOfControl: exec.spanOfControl } });
    if (mode === "recordsTerm") await onSave("term", { entries: terms });
    if (mode === "recordsHire") await onSave("hire", { entries: hires });
    setSaving(false); onClose();
  };

  const capacityEditor = (label, key, min, max) => (
    <div>
      <label style={labelS}>{label}</label>
      <input type="number" min={min} max={max} value={exec[key] ?? ""} placeholder="—"
        onChange={(e) => setExec({ ...exec, [key]: e.target.value === "" ? "" : Number(e.target.value) })} style={inputS} />
    </div>
  );

  return (
    <Modal title={title} icon={<Users size={17} />} onClose={onClose} width={860}
      footer={<> 
        <button onClick={onClose} style={btnGhost}>Cancel</button>
        <button onClick={commit} disabled={saving} style={{ ...btnPrimary, opacity: saving ? 0.6 : 1 }}>
          {saving ? "Saving…" : "Save"}</button>
      </>}>

      {mode === "tracking" && (
        <>
          <button onClick={() => setEmployees([...employees, { id: uid(), employee: `Employee ${employees.length + 1}`,
            skillsGap: { date: "", status: "Not Done" }, idp: { date: "", status: "Not Done" },
            midTermReview: { date: "", status: "Not Done" }, annualReview: { date: "", status: "Not Done" } }])}
            style={{ ...btnGhost, marginBottom: "14px" }}><Plus size={13} /> Add employee</button>

          {employees.length === 0 && <div style={{ textAlign: "center", padding: "24px", color: T.muted, fontSize: "13.5px" }}>No employees yet.</div>}

          {employees.map((emp, i) => (
            <div key={emp.id || i} style={{ ...cardS, marginBottom: "12px" }}>
              <div style={{ display: "flex", gap: "10px", alignItems: "center", marginBottom: "12px" }}>
                <input value={emp.employee} placeholder="Employee name"
                  onChange={(e) => { const n = [...employees]; n[i] = { ...n[i], employee: e.target.value }; setEmployees(n); }}
                  style={{ ...inputS, flex: 1, fontWeight: 600 }} />
                <button onClick={() => setEmployees(employees.filter((_, x) => x !== i))}
                  style={{ ...btnGhost, padding: "9px 11px", color: T.red, borderColor: `${T.red}55` }}><Trash2 size={13} /></button>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "12px" }}>
                {[["skillsGap","Skills gap"],["idp","IDP"],["midTermReview","Mid-term review"],["annualReview","Annual review"]].map(([k, l]) => (
                  <div key={k}>
                    <label style={labelS}>{l}</label>
                    <input type="date" value={emp[k]?.date || ""} 
                      onChange={(e) => { const n = [...employees]; n[i] = { ...n[i], [k]: { ...(n[i][k] || {}), date: e.target.value } }; setEmployees(n); }} 
                      style={{ ...inputS, marginBottom: "6px" }} />
                    <select value={emp[k]?.status || "Not Done"} 
                      onChange={(e) => { const n = [...employees]; n[i] = { ...n[i], [k]: { ...(n[i][k] || {}), status: e.target.value } }; setEmployees(n); }} 
                      style={selectS}>
                      <option value="Done">Done</option><option value="Not Done">Not done</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </>
      )}

      {mode === "qualification" && (
        <>
          <button onClick={() => setQualifications([...qualifications, { id: uid(), name: "", qualification: "", isCertificationCompulsory: "no", role: "" }])}
            style={{ ...btnGhost, marginBottom: "14px" }}><Plus size={13} /> Add Employee</button>
          {qualifications.length === 0 && <div style={{ textAlign: "center", padding: "24px", color: T.muted, fontSize: "13.5px" }}>No employees yet.</div>}
          {qualifications.map((emp, i) => (
            <div key={emp.id || i} style={{ ...cardS, marginBottom: "12px", display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr auto", gap: "10px", alignItems: "end" }}>
              <div><label style={labelS}>Name</label><input value={emp.name || ""} onChange={(e) => { const n = [...qualifications]; n[i].name = e.target.value; setQualifications(n); }} style={inputS} /></div>
              <div><label style={labelS}>Qualification</label><select value={emp.qualification || ""} onChange={(e) => { const n = [...qualifications]; n[i].qualification = e.target.value; setQualifications(n); }} style={selectS}><option value="">Select</option>{["BCom Accounting", "CA(SA)", "MBA", "BSc Engineering", "LLB", "BCom Marketing", "BSc Computer Science", "Human Resources", "Supply Chain Management", "Project Management", "Other"].map(q => <option key={q} value={q}>{q}</option>)}</select></div>
              <div><label style={labelS}>Cert Compulsory?</label><select value={emp.isCertificationCompulsory || "no"} onChange={(e) => { const n = [...qualifications]; n[i].isCertificationCompulsory = e.target.value; setQualifications(n); }} style={selectS}><option value="yes">Yes</option><option value="no">No</option></select></div>
              <div><label style={labelS}>Role</label><input value={emp.role || ""} onChange={(e) => { const n = [...qualifications]; n[i].role = e.target.value; setQualifications(n); }} style={inputS} /></div>
              <button onClick={() => setQualifications(qualifications.filter((_, x) => x !== i))} style={{ ...btnGhost, padding: "9px 11px", color: T.red, borderColor: `${T.red}55` }}><Trash2 size={13} /></button>
            </div>
          ))}
        </>
      )}

      {mode === "workforceRegister" && (
        <>
          <button onClick={() => setWorkforce([...workforce, { id: uid(), name: "", role: "", department: "" }])}
            style={{ ...btnGhost, marginBottom: "14px" }}><Plus size={13} /> Add Employee</button>
          {workforce.length === 0 && <div style={{ textAlign: "center", padding: "24px", color: T.muted, fontSize: "13.5px" }}>No employees yet.</div>}
          {workforce.map((emp, i) => (
            <div key={emp.id || i} style={{ ...cardS, marginBottom: "12px", display: "grid", gridTemplateColumns: "1fr 1fr 1fr auto", gap: "10px", alignItems: "end" }}>
              <div><label style={labelS}>Name</label><input value={emp.name || ""} onChange={(e) => { const n = [...workforce]; n[i].name = e.target.value; setWorkforce(n); }} style={inputS} /></div>
              <div><label style={labelS}>Role</label><input value={emp.role || ""} onChange={(e) => { const n = [...workforce]; n[i].role = e.target.value; setWorkforce(n); }} style={inputS} /></div>
              <div><label style={labelS}>Department</label><input value={emp.department || ""} onChange={(e) => { const n = [...workforce]; n[i].department = e.target.value; setWorkforce(n); }} style={inputS} /></div>
              <button onClick={() => setWorkforce(workforce.filter((_, x) => x !== i))} style={{ ...btnGhost, padding: "9px 11px", color: T.red, borderColor: `${T.red}55` }}><Trash2 size={13} /></button>
            </div>
          ))}
        </>
      )}

      {(mode === "capacityLoad" || mode === "capacitySpan") && (
        <div style={{ ...cardS, background: T.panel, marginBottom: "14px", fontSize: "12.5px", color: T.body }}>
          {mode === "capacityLoad" ? "1 = Low, 2 = Medium, 3 = High, 4 = Critical" : "Number of direct reports per manager"}
        </div>
      )}

      {mode === "capacityLoad" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(100px, 1fr))", gap: "12px" }}>
          {Array.from({ length: 12 }, (_, i) => capacityEditor(MONTHS[i], i, 1, 4))}
        </div>
      )}

      {mode === "capacitySpan" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(100px, 1fr))", gap: "12px" }}>
          {Array.from({ length: 12 }, (_, i) => capacityEditor(MONTHS[i], i, 0, 20))}
        </div>
      )}

      {mode === "recordsTerm" && (
        <>
          <div style={{ ...cardS, background: T.panel, marginBottom: "12px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px", marginBottom: "10px" }}>
              <div><label style={labelS}>Employee</label>
                <input value={newTerm.name} onChange={(e) => setNewTerm({ ...newTerm, name: e.target.value })} style={inputS} /></div>
              <div><label style={labelS}>Started</label>
                <input type="date" value={newTerm.dateStarted} onChange={(e) => setNewTerm({ ...newTerm, dateStarted: e.target.value })} style={inputS} /></div>
              <div><label style={labelS}>Ended</label>
                <input type="date" value={newTerm.dateEnded} onChange={(e) => setNewTerm({ ...newTerm, dateEnded: e.target.value })} style={inputS} /></div>
              <div><label style={labelS}>Reason</label>
                <select value={newTerm.reason} onChange={(e) => setNewTerm({ ...newTerm, reason: e.target.value })} style={selectS}>
                  <option value="">Select…</option>
                  {REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select></div>
              {newTerm.reason === "Other" && (
                <div><label style={labelS}>Specify</label>
                  <input value={newTerm.customReason} onChange={(e) => setNewTerm({ ...newTerm, customReason: e.target.value })} style={inputS} /></div>
              )}
            </div>
            <button 
              onClick={() => {
                const reason = newTerm.reason === "Other" ? newTerm.customReason.trim() : newTerm.reason;
                if (!newTerm.name.trim() || !reason || !newTerm.dateEnded) return;
                setTerms([...terms, { id: uid(), name: newTerm.name.trim(), dateStarted: newTerm.dateStarted,
                  dateEnded: newTerm.dateEnded, reason, dateAdded: new Date().toISOString() }]);
                setNewTerm({ name: "", dateStarted: "", dateEnded: "", reason: "", customReason: "" });
              }}
              style={{ ...btnGhost, padding: "7px 12px", fontSize: "12.5px" }}><Plus size={13} /> Add termination</button>
          </div>
          {terms.map((e, i) => (
            <div key={e.id || i} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 12px",
              borderBottom: `1px solid ${T.lineSoft}`, fontSize: "13.5px", color: T.body }}>
              <span style={{ flex: 1, color: T.ink }}>{e.name}</span>
              <span style={{ color: T.muted, fontSize: "12.5px" }}>{e.dateEnded}</span>
              <span style={{ fontSize: "11.5px", fontWeight: 600, padding: "3px 9px", borderRadius: "999px", background: T.redBg, color: T.red }}>{e.reason}</span>
              <button onClick={() => setTerms(terms.filter((_, x) => x !== i))} 
                style={{ background: "none", border: "none", cursor: "pointer", color: T.red, padding: "4px" }}><Trash2 size={13} /></button>
            </div>
          ))}
        </>
      )}

      {mode === "recordsHire" && (
        <>
          <div style={{ ...cardS, background: T.panel, marginBottom: "12px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px", marginBottom: "10px" }}>
              <div><label style={labelS}>Employee</label>
                <input value={newHire.name} onChange={(e) => setNewHire({ ...newHire, name: e.target.value })} style={inputS} /></div>
              <div><label style={labelS}>Started</label>
                <input type="date" value={newHire.dateStarted} onChange={(e) => setNewHire({ ...newHire, dateStarted: e.target.value })} style={inputS} /></div>
              <div><label style={labelS}>Contract type</label>
                <select value={newHire.contractType} onChange={(e) => setNewHire({ ...newHire, contractType: e.target.value })} style={selectS}>
                  {CONTRACT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select></div>
              {newHire.contractType !== "Permanent" && (
                <div><label style={labelS}>Ends</label>
                  <input type="date" value={newHire.endDate} onChange={(e) => setNewHire({ ...newHire, endDate: e.target.value })} style={inputS} /></div>
              )}
            </div>
            <button 
              onClick={() => {
                if (!newHire.name.trim() || !newHire.dateStarted) return;
                setHires([...hires, { id: uid(), name: newHire.name.trim(), dateStarted: newHire.dateStarted,
                  contractType: newHire.contractType, endDate: newHire.endDate || null, dateAdded: new Date().toISOString() }]);
                setNewHire({ name: "", dateStarted: "", contractType: "Permanent", endDate: "" });
              }}
              style={{ ...btnGhost, padding: "7px 12px", fontSize: "12.5px" }}><Plus size={13} /> Add hire</button>
          </div>
          {hires.map((e, i) => (
            <div key={e.id || i} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 12px",
              borderBottom: `1px solid ${T.lineSoft}`, fontSize: "13.5px", color: T.body }}>
              <span style={{ flex: 1, color: T.ink }}>{e.name}</span>
              <span style={{ color: T.muted, fontSize: "12.5px" }}>{e.dateStarted}</span>
              <span style={{ fontSize: "11.5px", fontWeight: 600, padding: "3px 9px", borderRadius: "999px", background: T.raised, color: T.body }}>{e.contractType}</span>
              <button onClick={() => setHires(hires.filter((_, x) => x !== i))} 
                style={{ background: "none", border: "none", cursor: "pointer", color: T.red, padding: "4px" }}><Trash2 size={13} /></button>
            </div>
          ))}
        </>
      )}
    </Modal>
  );
};

/* ════════════════════════════════════════════════════════════════════════════
   Add Data — dual Budget/Actual rows + frequency tabs + month-count selector
   ════════════════════════════════════════════════════════════════════════ */
const AddDataWizard = ({ tabs, fy, docs, prefs, onSavePrefs, onBack: backWizard, onClose: closeWizard, onSaveField, onBatchSaveFields, onPullFinancials, currentTabId, profileData }) => {
  const editableTabs = tabs.filter((t) => {
    const hasEditableKpis = t.categories.some((c) => (c.kpis || []).some((k) => k.field));
    const hasPanel = t.categories.some((c) =>
      c.panel === "tracking" || c.panel === "qualification" || c.panel === "workforceRegister" || c.panel === "capacityLoad" || c.panel === "capacitySpan" ||
      c.panel === "recordsTerm" || c.panel === "recordsHire");
    return hasEditableKpis || hasPanel;
  });

  const [tabId, setTabId] = useState(
    prefs?.tabId && editableTabs.some((t) => t.id === prefs.tabId) ? prefs.tabId
      : editableTabs.some((t) => t.id === currentTabId) ? currentTabId
      : editableTabs[0]?.id
  );
  const [startYear, setStartYear] = useState(fy.range ? localDate(fy.range.from).getFullYear() : (prefs?.startYear ?? fy.startYear));
  const [entryRange, setEntryRange] = useState(fy.period === "custom" && fy.range ? fy.range : null);
  const [monthCount, setMonthCount] = useState(prefs?.monthCount ?? 12);
  const [monthStart, setMonthStart] = useState(prefs?.monthStart ?? 0);
  const [draft, setDraft] = useState({});
  const draftRef = useRef({});
  useEffect(() => { draftRef.current = draft; }, [draft]);
  const [saveState, setSaveState] = useState("idle");
  const [pulling, setPulling] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isApplyingAi, setIsApplyingAi] = useState(false);
  const isTestEnv = useMemo(() => isTestEnvironment(), []);
  const timer = useRef(null);
  const docsRef = useRef(docs);
  const pending = useRef({}), saveQueue = useRef(Promise.resolve()), saveFieldRef = useRef(onSaveField);
  saveFieldRef.current = onSaveField;
  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    saveQueue.current = saveQueue.current.catch(() => {}).then(async () => {
      const batch = Object.entries(pending.current);
      if (!batch.length) return;
      setSaveState("saving");
      try {
        for (const [key, change] of batch) {
          await saveFieldRef.current(change);
          if (pending.current[key] === change) delete pending.current[key];
        }
        setSaveState(Object.keys(pending.current).length ? "saving" : "saved");
      } catch (err) { setSaveState("error"); throw err; }
    });
    return saveQueue.current;
  };
  const onClose = async () => { try { await flush(); closeWizard(); } catch { /* Keep unsaved cells open for retry. */ } };
  const onBack = async () => { try { await flush(); backWizard(); } catch { /* Keep unsaved cells open for retry. */ } };


  useEffect(() => { docsRef.current = docs; }, [docs]);

  const tab = editableTabs.find((t) => t.id === tabId) || editableTabs[0];
  const allMonths = useMemo(() => {
    if (!entryRange?.from || !entryRange?.to) return fyMonths(startYear, fy.startMonth);
    const fromD = localDate(entryRange.from), toD = localDate(entryRange.to), out = [];
    let idx = 0;
    for (let d = new Date(fromD.getFullYear(), fromD.getMonth(), 1); d <= toD; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      const y = d.getFullYear(), m = d.getMonth();
      out.push({ key: `M:${y}-${String(m + 1).padStart(2, "0")}`, label: `${MONTHS[m]} ${String(y).slice(2)}`, long: `${MONTHS[m]} ${y}`, year: y, month: m, index: idx++ });
    }
    return out.length ? out : fyMonths(startYear, fy.startMonth);
  }, [startYear, fy.startMonth, entryRange]);

  const kpiRows = useMemo(() => {
    if (!tab) return [];
    const out = [];
    tab.categories.forEach((cat) => {
      const hasPanel = cat.panel === "tracking" || cat.panel === "qualification" || cat.panel === "workforceRegister" ||
                       cat.panel === "capacityLoad" || cat.panel === "capacitySpan" ||
                       cat.panel === "recordsTerm" || cat.panel === "recordsHire";
      if (hasPanel) {
        out.push({ kpi: { id: `panel_${cat.panel}`, name: cat.name, units: "", field: null,
          panel: cat.panel, isPanel: true }, category: cat.name, isPanel: true });
      } else {
        (cat.kpis || []).forEach((k) => {
          if (k.field) out.push({ kpi: k, category: cat.name, isPanel: false });
        });
      }
    });
    return out;
  }, [tab]);

  const hasPanelData = tab?.categories.some((c) =>
    c.panel === "tracking" || c.panel === "qualification" || c.panel === "workforceRegister" ||
    c.panel === "capacityLoad" || c.panel === "capacitySpan" ||
    c.panel === "recordsTerm" || c.panel === "recordsHire");

  const panelToOpen = tab?.categories.find((c) =>
    c.panel === "tracking" || c.panel === "qualification" || c.panel === "workforceRegister" ||
    c.panel === "capacityLoad" || c.panel === "capacitySpan" ||
    c.panel === "recordsTerm" || c.panel === "recordsHire")?.panel;

  const draftKeyByPeriod = (kpiId, periodKey, which) => `${periodKey}|${kpiId}|${which}`;

  const valueByPeriod = (kpi, periodKey, which) => {
    const dk = draftKeyByPeriod(kpi.id, periodKey, which);
    if (draft[dk] !== undefined) return draft[dk];
    const raw = kpi.entries?.[periodKey]?.[which];
    return raw === null || raw === undefined ? "" : String(raw);
  };

  const setValueByPeriod = (kpi, periodKey, monthIdx, which, raw) => {
    const dk = draftKeyByPeriod(kpi.id, periodKey, which);
    setDraft((p) => ({ ...p, [dk]: raw }));
    setSaveState("saving");
    if (timer.current) clearTimeout(timer.current);
    pending.current[dk] = { kpi, which, raw, monthIndex: monthIdx, periodKey };
    timer.current = setTimeout(() => { flush().catch(() => {}); }, 800);
  };

  const effectiveEntryRange = useMemo(
    () =>
      entryRange || {
        from: dayKeyOf(new Date(startYear, fy.startMonth, 1)).slice(2),
        to: dayKeyOf(monthEnd(startYear, fy.startMonth + 11)).slice(2),
      },
    [entryRange, startYear, fy.startMonth]
  );

  const handleApplyAiGeneratedData = async (updates, appliedRange) => {
    if (!updates?.length) return;
    setIsApplyingAi(true);
    try {
      if (timer.current) clearTimeout(timer.current);
      await flush();
      if (appliedRange?.from && appliedRange?.to) {
        setEntryRange(appliedRange);
        setStartYear(localDate(appliedRange.from).getFullYear());
      }
      const nextDraft = { ...draftRef.current };
      updates.forEach((u) => {
        nextDraft[draftKeyByPeriod(u.kpi.id, u.periodKey, u.which)] = u.raw;
      });
      draftRef.current = nextDraft;
      setDraft(nextDraft);
      if (onBatchSaveFields) {
        await onBatchSaveFields(updates);
      } else {
        for (const u of updates) {
          const mIdx = Number(String(u.periodKey).slice(7, 9)) - 1;
          await onSaveField({ kpi: u.kpi, which: u.which, raw: u.raw, monthIndex: Math.max(0, mIdx), periodKey: u.periodKey });
        }
      }
      setSaveState("saved");
      setIsAiModalOpen(false);
    } catch (err) {
      console.error("People AI data apply failed:", err);
      setSaveState("error");
    } finally {
      setIsApplyingAi(false);
    }
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  useEffect(() => {
    onSavePrefs({ tabId, startYear, monthCount, monthStart });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabId, startYear, monthCount, monthStart]);

  const yearOptions = [
    { value: fy.startYear - 1, badge: "FY−", label: fyLabel(fy.startYear - 1, fy.startMonth) },
    { value: fy.startYear,     badge: "FY",  label: fyLabel(fy.startYear, fy.startMonth) },
    { value: fy.startYear + 1, badge: "FY+", label: fyLabel(fy.startYear + 1, fy.startMonth) },
  ];

  if (!tab) {
    return (
      <Modal title="Add Data" icon={<Database size={17} />} onClose={onClose} width={520}
        footer={<button onClick={onClose} style={btnPrimary}>Close</button>}>
        <p style={{ fontSize: "14px", color: T.body, margin: 0 }}>Nothing here takes direct input.</p>
      </Modal>
    );
  }

  const kpiRowsOnly = kpiRows.filter((r) => !r.isPanel);

  const MODE_COLOR = {
    budget: { hdr: "#1e3a8a", hdrText: "#dbeafe", cell: "#eff6ff", border: "#bfdbfe", input: "#1e3a8a" },
    actual: { hdr: "#166534", hdrText: "#dcfce7", cell: "#f0fdf4", border: "#bbf7d0", input: "#166534" },
  };

  const clampedStart = Math.max(0, Math.min(monthStart, Math.max(0, allMonths.length - monthCount)));
  const visibleMonths = entryRange ? allMonths : allMonths.slice(clampedStart, clampedStart + monthCount);

  return (
    <Modal
      title="Add Data"
      subtitle={`Financial year starts in ${MONTHS[fy.startMonth]} · Budget and Actual visible together · Everything saves as you type`}
      icon={<Database size={17} />}
      onClose={onClose}
      width={Math.max(1000, Math.min(200 + visibleMonths.length * 90 + 80, Math.max(window.innerWidth - 40, 1000)))}
      footer={<> 
        <button onClick={onBack} style={btnGhost}><ArrowLeft size={13} /> Back</button>
        <span style={{ flex: 1, fontSize: "12.5px", color: saveState === "saved" ? T.green : T.muted, textAlign: "left" }}>
          {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved" : saveState === "error" ? "Save failed — press Done to retry" : "Everything saves automatically"}
        </span>
        <button onClick={onClose} style={btnPrimary}>Done</button>
      </>}>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "8px" }}>
        <DateRangeControls fy={{ ...fy, startYear, range: entryRange || fy.range, period: entryRange ? "custom" : fy.period }} onChange={async (range) => { await flush(); setEntryRange(range); setStartYear(localDate(range.from).getFullYear()); }} />
        {isTestEnv && kpiRowsOnly.length > 0 && (
          <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap", marginBottom: "12px" }}>
            <span style={{
              fontSize: "11px", color: T.muted, background: T.amberBg,
              border: "1px solid #F5D7A8", padding: "3px 8px", borderRadius: "6px", fontWeight: 600,
            }}>
              Test / Demo Env
            </span>
            <button
              onClick={() => setIsAiModalOpen(true)}
              title="Generate realistic people KPI data using AI conditioned on SME profile"
              style={{
                ...btnGhost,
                fontSize: "12px",
                padding: "6px 12px",
                color: T.accent,
                borderColor: T.accent,
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                fontWeight: 700,
                background: T.accentTint,
              }}
            >
              <Sparkles size={13} /> AI Generate
            </button>
          </div>
        )}
      </div>
      {/* Top controls */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: "10px", marginBottom: "12px", alignItems: "end" }}>
        <div>
          <label style={labelS}>Financial year</label>
          <select value={startYear} onChange={(e) => { setEntryRange(null); setStartYear(Number(e.target.value)); }} style={selectS}>
            {yearOptions.map((y) => <option key={y.value} value={y.value}>{y.badge} {y.label}</option>)}
          </select>
        </div>
        <div>
          <label style={labelS}>Section</label>
          <select value={tabId} onChange={(e) => setTabId(e.target.value)} style={selectS}>
            {editableTabs.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        <div>
          <label style={labelS}>Starting from</label>
          <select value={clampedStart} onChange={(e) => setMonthStart(Number(e.target.value))} style={selectS}>
            {allMonths.map((m, i) => (
              <option key={m.key} value={i} disabled={i > 12 - monthCount}>{m.long}</option>
            ))}
          </select>
        </div>
        <div>
          <label style={labelS}>Months shown</label>
          <div style={{ display: "inline-flex", background: T.raised, borderRadius: "8px", padding: "2px", width: "100%" }}>
            {[3, 6, 12].map((n) => {
              const on = monthCount === n;
              return (
                <button
                  key={n}
                  onClick={() => {
                    setMonthCount(n);
                    setMonthStart((s) => Math.max(0, Math.min(s, 12 - n)));
                  }}
                  style={{
                    flex: 1, padding: "6px 0", borderRadius: "6px",
                    fontSize: "12.5px", fontWeight: 600, cursor: "pointer",
                    fontFamily: "inherit", border: "none",
                    background: on ? T.bg : "transparent",
                    color: on ? T.accent : T.body,
                    boxShadow: on ? "0 1px 3px rgba(45,32,28,0.14)" : "none",
                  }}
                >
                  {n}m
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {tabId === "summary" && (
        <div style={{ ...cardS, background: T.panel, marginBottom: "12px", display: "flex",
          alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          <Info size={16} color={T.accentSoft} />
          <span style={{ flex: 1, minWidth: "220px", fontSize: "12.5px", color: T.body }}>
            Revenue per employee, labour cost % and training spend can be pulled from Financial Performance.
          </span>
          <button onClick={async () => { setPulling(true); await onPullFinancials(); setPulling(false); }}
            disabled={pulling} style={{ ...btnGhost, padding: "7px 12px", fontSize: "12.5px", opacity: pulling ? 0.6 : 1 }}>
            <RefreshCw size={12} /> {pulling ? "Pulling…" : "Pull from Financials"}
          </button>
        </div>
      )}

      {hasPanelData && kpiRowsOnly.length === 0 && (
        <div style={{ ...cardS, background: T.panel, marginBottom: "12px", display: "flex",
          alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          <Info size={16} color={T.accentSoft} />
          <span style={{ flex: 1, minWidth: "220px", fontSize: "12.5px", color: T.body }}>
            This section contains records data (Employee Development, Qualifications, Workforce Register, Terminations, Hires, Founder Load, Span of Control).
            Click the button below to edit these records.
          </span>
          <button
            onClick={() => {
              onClose();
              if (panelToOpen && typeof window !== "undefined" && window.__setRecordsMode) {
                window.__setRecordsMode(panelToOpen);
              }
            }}
            style={{ ...btnPrimary, padding: "7px 14px", fontSize: "12.5px" }}>
            <Users size={13} /> Edit Records
          </button>
        </div>
      )}

      {hasPanelData && kpiRowsOnly.length > 0 && (
        <div style={{ ...cardS, background: T.panel, marginBottom: "12px", display: "flex",
          alignItems: "center", gap: "12px", flexWrap: "wrap", fontSize: "12.5px", color: T.body }}>
          <Info size={16} color={T.accentSoft} />
          <span style={{ flex: 1, minWidth: "220px" }}>
            This section also has records data — click Edit Records to manage it.
          </span>
          <button
            onClick={() => {
              onClose();
              if (panelToOpen && typeof window !== "undefined" && window.__setRecordsMode) {
                window.__setRecordsMode(panelToOpen);
              }
            }}
            style={{ ...btnGhost, padding: "7px 14px", fontSize: "12.5px" }}>
            <Users size={13} /> Edit Records
          </button>
        </div>
      )}

      {kpiRowsOnly.length > 0 && (
        <>
          {/* Dual-row grid — Budget row + Actual row for each KPI */}
          <div style={{ border: `1px solid ${T.lineStrong}`, borderRadius: "10px", overflow: "hidden" }}>
            <div style={{ background: T.header, padding: "10px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
              <span style={{ fontSize: "13px", fontWeight: 700, color: "#fff", letterSpacing: "0.3px" }}>
                Monthly · {visibleMonths[0]?.label} → {visibleMonths[visibleMonths.length - 1]?.label}
              </span>
              <span style={{ fontSize: "11.5px", color: "rgba(255,255,255,0.7)" }}>
                {kpiRowsOnly.length} KPIs · each shows Budget above, Actual below
              </span>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ borderCollapse: "separate", borderSpacing: 0, width: "100%",
                minWidth: `${200 + visibleMonths.length * 90}px`, tableLayout: "fixed" }}>
                <thead>
                  <tr>
                    <th style={{
                      padding: "10px 12px", fontSize: "11px", fontWeight: 700, color: "#fff",
                      textTransform: "uppercase", letterSpacing: "0.5px",
                      background: T.header, textAlign: "left",
                      width: "200px",
                      borderRight: `2px solid ${T.lineStrong}`,
                    }}>
                      KPI
                    </th>
                    {visibleMonths.map((m) => (
                      <th key={m.key} style={{
                        padding: "8px 4px 6px", fontSize: "11px", fontWeight: 700, color: "#fff",
                        background: T.header, textAlign: "center",
                        borderRight: "1px solid rgba(255,255,255,0.18)",
                      }}>
                        {m.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {kpiRowsOnly.map(({ kpi, category }, i) => {
                    const isScalar = !!kpi.field?.scalar;
                    const hasTarget = kpi.custom || !!kpi.field?.b;
                    const alt = i % 2 ? T.panel : T.bg;
                    return (
                      <React.Fragment key={kpi.id}>
                        {/* BUDGET ROW */}
                        <tr>
                          <td style={{
                            padding: "7px 12px", fontSize: "12px", fontWeight: 600,
                            color: T.ink, borderBottom: `1px solid ${T.lineSoft}`,
                            borderRight: `2px solid ${T.lineStrong}`,
                            background: MODE_COLOR.budget.cell,
                          }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                              <span style={{ fontSize: "10px", padding: "2px 7px", borderRadius: "999px",
                                background: MODE_COLOR.budget.hdr, color: "#fff", fontWeight: 700,
                                letterSpacing: "0.3px" }}>BUDGET</span>
                              <span style={{ fontSize: "12px", color: T.ink }}>{kpi.name}</span>
                            </div>
                            <div style={{ fontSize: "10px", color: T.muted, marginTop: "2px", paddingLeft: "2px" }}>
                              {category} · {kpi.units}
                              {isScalar && <span style={{ fontStyle: "italic" }}> · applies to all months</span>}
                            </div>
                          </td>
                          {visibleMonths.map((m) => {
                            const tok = MODE_COLOR.budget;
                            const monthIdx = isScalar ? 0 : m.month;
                            const pk = isScalar ? visibleMonths[0]?.key || m.key : m.key;
                            const val = hasTarget ? valueByPeriod(kpi, pk, "budget") : "";
                            const disabled = !hasTarget;
                            return (
                              <td key={m.key} style={{
                                padding: "4px 5px",
                                borderBottom: `1px solid ${T.lineSoft}`,
                                borderRight: `1px solid ${tok.border}`,
                                background: tok.cell,
                              }}>
                                {disabled ? (
                                  <div style={{ textAlign: "center", color: T.faint, fontSize: "12px", padding: "6px 2px" }}>—</div>
                                ) : (
                                  <input
                                    type="number" step="any" value={val} placeholder="—"
                                    disabled={isScalar && m.key !== visibleMonths[0]?.key}
                                    onChange={(e) => setValueByPeriod(kpi, pk, monthIdx, "budget", e.target.value)}
                                    style={{
                                      width: "100%", padding: "6px 8px",
                                      border: `1.5px solid ${tok.border}`, borderRadius: "5px",
                                      fontSize: "12px", fontFamily: "inherit",
                                      fontVariantNumeric: "tabular-nums", textAlign: "right",
                                      background: "#fff", color: tok.input, fontWeight: 600,
                                      outline: "none", boxSizing: "border-box",
                                      opacity: isScalar && m.month !== 0 ? 0.5 : 1,
                                    }}
                                  />
                                )}
                              </td>
                            );
                          })}
                        </tr>
                        {/* ACTUAL ROW */}
                        <tr>
                          <td style={{
                            padding: "7px 12px", fontSize: "12px", fontWeight: 600,
                            color: T.ink, borderBottom: `2px solid ${T.lineStrong}`,
                            borderRight: `2px solid ${T.lineStrong}`,
                            background: alt,
                          }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                              <span style={{ fontSize: "10px", padding: "2px 7px", borderRadius: "999px",
                                background: MODE_COLOR.actual.hdr, color: "#fff", fontWeight: 700,
                                letterSpacing: "0.3px" }}>ACTUAL</span>
                              <span style={{ fontSize: "12px", color: T.ink }}>{kpi.name}</span>
                            </div>
                            <div style={{ fontSize: "10px", color: T.muted, marginTop: "2px", paddingLeft: "2px" }}>
                              {category} · {kpi.units}
                              {isScalar && <span style={{ fontStyle: "italic" }}> · applies to all months</span>}
                            </div>
                          </td>
                          {visibleMonths.map((m) => {
                            const tok = MODE_COLOR.actual;
                            const monthIdx = isScalar ? 0 : m.month;
                            const pk = isScalar ? visibleMonths[0]?.key || m.key : m.key;
                            const val = valueByPeriod(kpi, pk, "actual");
                            return (
                              <td key={m.key} style={{
                                padding: "4px 5px",
                                borderBottom: `2px solid ${T.lineStrong}`,
                                borderRight: `1px solid ${tok.border}`,
                                background: alt,
                              }}>
                                {kpi.options ? (
                                  <select
                                    value={val}
                                    disabled={isScalar && m.key !== visibleMonths[0]?.key}
                                    onChange={(e) => setValueByPeriod(kpi, pk, monthIdx, "actual", e.target.value)}
                                    style={{
                                      width: "100%", padding: "6px 6px",
                                      border: `1.5px solid ${tok.border}`, borderRadius: "5px",
                                      fontSize: "11.5px", fontFamily: "inherit",
                                      background: "#fff", color: tok.input, fontWeight: 600,
                                      outline: "none", boxSizing: "border-box",
                                      cursor: "pointer",
                                      opacity: isScalar && m.month !== 0 ? 0.5 : 1,
                                    }}>
                                    <option value="">—</option>
                                    {kpi.options.map((o) => (
                                      <option key={o.value} value={o.value}>{o.label}</option>
                                    ))}
                                  </select>
                                ) : (
                                  <input
                                    type="number" step="any" value={val} placeholder="—"
                                    disabled={isScalar && m.key !== visibleMonths[0]?.key}
                                    onChange={(e) => setValueByPeriod(kpi, pk, monthIdx, "actual", e.target.value)}
                                    style={{
                                      width: "100%", padding: "6px 8px",
                                      border: `1.5px solid ${tok.border}`, borderRadius: "5px",
                                      fontSize: "12px", fontFamily: "inherit",
                                      fontVariantNumeric: "tabular-nums", textAlign: "right",
                                      background: "#fff", color: tok.input, fontWeight: 600,
                                      outline: "none", boxSizing: "border-box",
                                      opacity: isScalar && m.month !== 0 ? 0.5 : 1,
                                    }}
                                  />
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ fontSize: "11.5px", color: T.muted, marginTop: "10px",
            display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
            <Info size={12} />
            Every KPI shows two rows — Budget above, Actual below — across the whole period. Use the month range controls at the top to narrow or widen the view.
          </div>
        </>
      )}

      {kpiRowsOnly.length === 0 && !hasPanelData && (
        <div style={{ textAlign: "center", padding: "30px", color: T.muted, fontSize: "13.5px" }}>
          Nothing on this tab takes direct input.
        </div>
      )}

      <AiDataGenModal
        moduleType="people"
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        profileData={profileData}
        tabName={tab?.name}
        tabs={editableTabs}
        activeSection="monthly"
        activeKpiRows={kpiRowsOnly}
        sectionKpiRows={kpiRowsOnly}
        periods={visibleMonths}
        dateRange={effectiveEntryRange}
        onApplyData={handleApplyAiGeneratedData}
        isApplying={isApplyingAi}
      />
    </Modal>
  );
};

const AddKpiWizard = ({ tabs, currentTabId, onBack, onClose, onSave }) => {
  const [tabId, setTabId] = useState(tabs.some((t) => t.id === currentTabId) ? currentTabId : tabs[0]?.id);
  const [catChoice, setCatChoice] = useState("");
  const [newCat, setNewCat] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", units: "#", direction: "higher", aggregate: "avg", meaning: "", measured: "" });

  const tab = tabs.find((t) => t.id === tabId);
  const cats = tab?.categories || [];
  useEffect(() => { if (cats.length && !catChoice) setCatChoice(cats[0].name); }, [tabId]); // eslint-disable-line
  const creatingCat = catChoice === "__new__";
  const catName = creatingCat ? newCat.trim() : catChoice;
  const canSave = form.name.trim() && catName && form.meaning.trim() && form.measured.trim();

  const commit = async () => {
    if (!canSave) return;
    setSaving(true);
    await onSave({
      id: `custom_${uid().slice(0, 8)}`, tabId, category: catName,
      name: form.name.trim(), units: form.units, direction: form.direction, aggregate: form.aggregate,
      meaning: form.meaning.trim(), measured: form.measured.trim(),
    });
    setSaving(false); onClose();
  };

  return (
    <Modal title="Add KPI" subtitle="A custom people metric you capture by hand each month" icon={<Sparkles size={17} />}
      onClose={onClose} width={720}
      footer={<> 
        <button onClick={onBack} style={btnGhost}><ArrowLeft size={13} /> Back</button>
        <div style={{ flex: 1 }} />
        <button onClick={commit} disabled={!canSave || saving} style={{ ...btnPrimary, opacity: canSave && !saving ? 1 : 0.5 }}>
          {saving ? "Saving..." : "Create KPI"}</button>
      </>}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
        <div>
          <label style={labelS}>Section</label>
          <select value={tabId} onChange={(e) => { setTabId(e.target.value); setCatChoice(""); }} style={selectS}>
            {tabs.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        <div>
          <label style={labelS}>Category</label>
          <select value={catChoice} onChange={(e) => setCatChoice(e.target.value)} style={selectS}>
            <option value="">Select…</option>
            {cats.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            <option value="__new__">＋ New category…</option>
          </select>
          {creatingCat && <input value={newCat} onChange={(e) => setNewCat(e.target.value)} style={{ ...inputS, marginTop: "8px" }} placeholder="New category name" />}
        </div>
      </div>
      <div style={{ marginBottom: "14px" }}>
        <label style={labelS}>KPI name *</label>
        <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={inputS} placeholder="e.g. Absenteeism Rate" />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px", marginBottom: "16px" }}>
        <div>
          <label style={labelS}>Units</label>
          <select value={form.units} onChange={(e) => setForm({ ...form, units: e.target.value })} style={selectS}>
            <option value="#">Count (#)</option><option value="%">Percent (%)</option>
            <option value="R">Currency (R)</option><option value="hrs">Hours</option>
            <option value="days">Days</option><option value="units">Units</option>
          </select>
        </div>
        <div>
          <label style={labelS}>What counts as good?</label>
          <select value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value })} style={selectS}>
            {DIRECTIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
          </select>
        </div>
        <div>
          <label style={labelS}>Rolling up</label>
          <select value={form.aggregate} onChange={(e) => setForm({ ...form, aggregate: e.target.value })} style={selectS}>
            <option value="avg">AVERAGE the months — rates, ratios</option>
            <option value="sum">SUM the months — counts, hours, rand</option>
          </select>
        </div>
      </div>
      <div style={{ marginBottom: "14px" }}>
        <label style={labelS}>What does this KPI mean? *</label>
        <textarea rows="2" value={form.meaning} onChange={(e) => setForm({ ...form, meaning: e.target.value })} 
          style={{ ...inputS, resize: "vertical" }} placeholder="In plain words — anyone reading the dashboard should get it from this sentence." />
      </div>
      <div>
        <label style={{ ...labelS, display: "flex", alignItems: "center", gap: "6px" }}><Sigma size={13} /> How is this KPI measured? *</label>
        <textarea rows="4" value={form.measured} onChange={(e) => setForm({ ...form, measured: e.target.value })} 
          style={{ ...inputS, resize: "vertical", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "13px" }} 
          placeholder={"=SUM(DaysAbsent) / SUM(WorkingDays) * 100"} />
        <p style={{ fontSize: "12px", color: T.muted, marginTop: "7px", marginBottom: 0, display: "flex", alignItems: "center", gap: "6px" }}>
          <Info size={12} /> Use Excel functions and named ranges — SUM, AVERAGE, COUNTIF, COUNTIFS.
        </p>
      </div>
    </Modal>
  );
};

const AddChooser = ({ onPick, onClose }) => (
  <Modal title="What would you like to do?" icon={<Plus size={17} />} onClose={onClose} width={580}>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
      {[
        { key: "data", icon: <Database size={22} />, title: "Add Data", body: "Capture actual and target figures against the KPIs you already track, or manage Employee Development, Qualification, Workforce Register, Termination Records, and New Hire Records." },
        { key: "kpi", icon: <Sparkles size={22} />, title: "Add KPI", body: "Create a custom people metric under any section or category." },
      ].map((o) => (
        <button key={o.key} onClick={() => onPick(o.key)}
          style={{ padding: "22px 20px", borderRadius: "12px", border: `1px solid ${T.lineStrong}`, background: T.bg,
            cursor: "pointer", textAlign: "left", fontFamily: "inherit", display: "flex", flexDirection: "column", gap: "10px" }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = T.accent; e.currentTarget.style.background = T.accentTint; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = T.lineStrong; e.currentTarget.style.background = T.bg; }}>
          <span style={{ color: T.accent }}>{o.icon}</span>
          <span style={{ fontSize: "15.5px", fontWeight: 600, color: T.accent }}>{o.title}</span>
          <span style={{ fontSize: "13px", color: T.body, lineHeight: 1.5 }}>{o.body}</span>
        </button>
      ))}
    </div>
  </Modal>
);

/* ─── Split rows for report — native-frequency per KPI ────────────── */
const buildSplitRows = (kpi, fy) => ({ title: "Monthly split", rows: rangeRows(kpi, ...periodWindow(fy.period || "this_year", fy)) });

const SPREADSHEET_HEADERS=["Section","Category","KPI","Units","Period","Target","Actual","Frequency","Variance","Variance %"];
const spreadsheetSheets = ({tabs,selectedTabs,fy,period},blank=false) => tabs.filter(c=>selectedTabs[c.id]).map(c=>({name:c.name,rows:[SPREADSHEET_HEADERS,...c.categories.flatMap(sub=>(sub.kpis || []).flatMap(k=>rangeRows(k,...periodWindow(period,fy)).map(r=>[c.name,sub.name,k.name,k.options?"Category":k.units,r.key,blank?null:k.options?fmtValue(r.budget,k):r.budget,blank?null:k.options?fmtValue(r.actual,k):r.actual,(k.frequency || "Monthly"),blank||k.options||!Number.isFinite(r.actual)||!Number.isFinite(r.budget)?null:r.actual-r.budget,blank||k.options||!Number.isFinite(r.actual)||!Number.isFinite(r.budget)||r.budget===0?null:(r.actual-r.budget)/Math.abs(r.budget)])))]}));
const csvEscape = value => {let s=String(value??"");if(typeof value!=="number" && /^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
const spreadsheetCsv = sheets => "\uFEFF"+[SPREADSHEET_HEADERS,...sheets.flatMap(s=>s.rows.slice(1))].map(r=>r.map(csvEscape).join(",")).join("\r\n");
const downloadBlob = (text,name) => {const url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
const Select = ({children,...props}) => <select {...props} style={{...selectS,...props.style}}>{children}</select>;
const xmlText = value => String(value ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Small uncompressed ZIP writer keeps XLSX export self-contained (no runtime CDN/dependency).
const zipFiles = files => {
  const encoder = new TextEncoder(), parts = [], central = [];
  let offset = 0;
  const crc32 = bytes => {
    let crc = 0xffffffff;
    for (const byte of bytes) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0); }
    return (crc ^ 0xffffffff) >>> 0;
  };
  for (const [filename, content] of files) {
    const name = encoder.encode(filename), data = encoder.encode(content), crc = crc32(data);
    const local = new Uint8Array(30 + name.length), l = new DataView(local.buffer);
    l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(6, 0x800, true);
    l.setUint16(12, 33, true); l.setUint32(14, crc, true); l.setUint32(18, data.length, true); l.setUint32(22, data.length, true); l.setUint16(26, name.length, true); local.set(name, 30);
    const directory = new Uint8Array(46 + name.length), c = new DataView(directory.buffer);
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true);
    c.setUint16(14, 33, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, offset, true); directory.set(name, 46);
    parts.push(local, data); central.push(directory); offset += local.length + data.length;
  }
  const end = new Uint8Array(22), e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, central.length, true); e.setUint16(10, central.length, true); e.setUint32(12, central.reduce((n, p) => n + p.length, 0), true); e.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
};
const spreadsheetWorkbook = sheets => {
  const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", rel = "http://schemas.openxmlformats.org/package/2006/relationships";
  const names = new Set();
  const safeNames = sheets.map((s, i) => {
    const base = (s.name.replace(/[\\/?*\[\]:]/g, " ").replace(/^'+|'+$/g, "").trim() || `Sheet ${i + 1}`).slice(0, 31);
    let name = base, n = 1;
    while (names.has(name.toLowerCase())) { const tail = ` (${++n})`; name = base.slice(0, 31 - tail.length) + tail; }
    names.add(name.toLowerCase()); return name;
  });
  const files = [
    ["[Content_Types].xml", `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `<Relationships xmlns="${rel}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${safeNames.map((name, i) => `<sheet name="${xmlText(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<Relationships xmlns="${rel}">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="styles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", `<styleSheet xmlns="${ns}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF4A352F"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF0F6FF"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment vertical="center"/></xf><xf numFmtId="4" fontId="0" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFill="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
  ];
  sheets.forEach((sheet, i) => {
    const rows = sheet.rows.map((row, ri) => `<row r="${ri + 1}"${ri === 0 ? ' ht="28" customHeight="1"' : ""}>${row.map((value, ci) => {
      const cell = `${String.fromCharCode(65 + ci)}${ri + 1}`, style = ri === 0 ? 1 : ci === 5 || ci === 6 ? 2 : ci === 8 ? 3 : ci === 9 ? 4 : 0;
      if (ri > 0 && row[3] !== "Category" && (ci === 8 || ci === 9)) {
        const row = ri + 1;
        const formula = ci === 8 ? `IF(COUNT(F${row}:G${row})<2,"",G${row}-F${row})` : `IF(OR(COUNT(F${row}:G${row})<2,F${row}=0),"",(G${row}-F${row})/ABS(F${row}))`;
        return `<c r="${cell}" s="${style}"><f>${xmlText(formula)}</f></c>`;
      }
      if (value === null || value === undefined || value === "") return `<c r="${cell}" s="${style}"/>`;
      return typeof value === "number" && Number.isFinite(value) ? `<c r="${cell}" s="${style}"><v>${value}</v></c>` : `<c r="${cell}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlText(value)}</t></is></c>`;
    }).join("")}</row>`).join("");
    files.push([`xl/worksheets/sheet${i + 1}.xml`, `<worksheet xmlns="${ns}"><dimension ref="A1:J${sheet.rows.length}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${[24, 32, 34, 12, 28, 18, 18, 16, 18, 18].map((width, ci) => `<col min="${ci + 1}" max="${ci + 1}" width="${width}" customWidth="1"/>`).join("")}</cols><sheetData>${rows}</sheetData><autoFilter ref="A1:J${sheet.rows.length}"/></worksheet>`]);
  });
  return zipFiles(files);
};
const SpreadsheetDownloadModal = ({ structure, activeTabId, fy, period, onClose }) => {
  const [selectedTabs, setSelectedTabs] = useState({ [activeTabId]: true });
  const [blank, setBlank] = useState(false), [format, setFormat] = useState("xlsx");
  const [error, setError] = useState("");
  const tabs=structure.filter(c=>!c.hidden);
  const options = { tabs, selectedTabs, fy, period };
  const download = () => {
    try {
      const sheets = spreadsheetSheets(options, blank);
      if (!sheets.some(s => s.rows.length > 1)) { setError("No data-entry rows in this range. Select a complete month or another section."); return; }
      if (format === "csv") downloadBlob(spreadsheetCsv(sheets), `people-data-${blank ? "template" : "current"}.csv`);
      else {
        const url = URL.createObjectURL(spreadsheetWorkbook(sheets)), link = document.createElement("a");
        link.href = url; link.download = `people-data-${blank ? "template" : "current"}.xlsx`;
        document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
      setError("");
    } catch (e) { setError(`Could not download the spreadsheet: ${errText(e)}`); }
  };
  const [from, to] = periodWindow(period, fy);
  return <Modal title="Download spreadsheet" subtitle={`${fmtDMY(from)} – ${fmtDMY(to)}`} icon={<FileSpreadsheet size={18}/>} onClose={onClose} width={600}
    footer={<><button style={btnGhost} onClick={onClose}>Cancel</button><button style={btnPrimary} disabled={!Object.values(selectedTabs).some(Boolean)} onClick={download}><Download size={15}/>Download {format.toUpperCase()}</button></>}>
    <div style={{ display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap" }}>
      {[[false, "Existing data", "Review or edit your saved figures."], [true, "Blank template", "Fill in Target and Actual values."]].map(([value, title, description]) => <button key={title} onClick={() => setBlank(value)} aria-pressed={blank === value} style={{ ...cardS, flex: "1 1 210px", textAlign: "left", cursor: "pointer", borderColor: blank === value ? T.accent : T.line, background: blank === value ? T.accentTint : T.bg, fontFamily: "inherit" }}><strong style={{ color: T.ink, display: "block", marginBottom: 5 }}>{title}</strong><span style={{ color: T.muted, fontSize: 12 }}>{description}</span></button>)}
    </div>
    <label style={labelS}>Sections</label><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px,1fr))", gap: 8, marginBottom: 20 }}>{tabs.map(tab => <label key={tab.id} style={{ display: "flex", gap: 9, alignItems: "center", fontSize: 13, padding: "8px 0", cursor: "pointer" }}><input type="checkbox" checked={!!selectedTabs[tab.id]} onChange={() => setSelectedTabs(prev => ({ ...prev, [tab.id]: !prev[tab.id] }))}/>{tab.name}</label>)}</div>
    <label style={labelS}>File type</label><Select value={format} onChange={e => setFormat(e.target.value)}><option value="xlsx">Excel workbook (.xlsx) — one sheet per section</option><option value="csv">CSV (.csv) — one combined data sheet</option></Select>
    <p style={{ color: T.muted, fontSize: 12, lineHeight: 1.6, marginBottom: 0 }}>Blue Target and Actual cells are ready to edit. Excel includes filters, a frozen header and automatic Variance formulas. Leave unknown figures blank; zero is a real value. Variance % in CSV is a decimal ratio. This download contains data-entry rows. Changes made in Excel stay in your downloaded file; enter them in Add Data to save them to the application.</p>
    {error && <p role="alert" style={{ color: T.red, fontSize: 13 }}>{error}</p>}
  </Modal>;
};


const ReportGenerator = ({ tabs, fy, docs, meta, period, onClose, userId, userName }) => {
  const [selectedTabs, setSelectedTabs] = useState(() =>
    Object.fromEntries(tabs.map((t) => [t.id, true]))
  );
  const [includeSummary, setIncludeSummary] = useState(true);
  const [includeBreakdown, setIncludeBreakdown] = useState(true);
  const [includeAnalysis, setIncludeAnalysis] = useState(true);
  const [includeRecords, setIncludeRecords] = useState(true);
  const [includeActions, setIncludeActions] = useState(true);
  const [periodForReport, setPeriodForReport] = useState(period);
  const [generating, setGenerating] = useState(false);
  const [reportTitle, setReportTitle] = useState(`People Performance Report - ${new Date().toLocaleDateString()}`);

  const [actions, setActions] = useState([]);
  const [loadingActions, setLoadingActions] = useState(true);

  useEffect(() => {
    const loadActions = async () => {
      if (!userId) { setLoadingActions(false); return; }
      try {
        const snap = await getDoc(doc(db, "governanceCalendar", userId));
        if (snap.exists()) {
          const meetings = snap.data().meetings || [];
          const allActions = meetings.flatMap(m =>
            (m.actions || []).map(a => ({ ...a, meetingTitle: m.title }))
          );
          setActions(allActions);
        }
      } catch (err) {
        console.error("Failed to load actions:", err);
      } finally {
        setLoadingActions(false);
      }
    };
    loadActions();
  }, [userId]);

  const generateReport = async () => {
    setGenerating(true);

    const reportData = {
      title: reportTitle,
      generated: new Date().toISOString(),
      period: PERIOD_LABEL[periodForReport],
      financialYear: fyLabel(fy.startYear, fy.startMonth),
      userName: userName || "User",
      sections: [],
      summary: null,
      actions: [],
      includeBreakdown,
    };

    const selectedTabList = tabs.filter(t => selectedTabs[t.id]);

    if (includeSummary) {
      const allKpis = selectedTabList.flatMap(t =>
        t.categories.flatMap(c => c.kpis || [])
      );
      const statusCounts = { green: 0, amber: 0, red: 0, none: 0 };
      allKpis.forEach(k => {
        const s = getStatus(k, periodForReport, fy);
        statusCounts[s.key] = (statusCounts[s.key] || 0) + 1;
      });
      reportData.summary = {
        totalKpis: allKpis.length,
        statusCounts,
        tabs: selectedTabList.map(t => t.name),
      };
    }

    selectedTabList.forEach(tab => {
      const section = { name: tab.name, categories: [] };

      tab.categories.forEach(cat => {
        const catData = {
          name: cat.name,
          kpis: [],
          isPanel: !!cat.panel,
          panelData: null,
        };

        if (cat.panel === "tracking") {
          const employees = docs.track?.employees || [];
          catData.panelData = {
            type: "tracking",
            employees: employees.map(e => ({
              name: e.employee || "—",
              skillsGap: e.skillsGap?.status || "Not Done",
              idp: e.idp?.status || "Not Done",
              midTermReview: e.midTermReview?.status || "Not Done",
              annualReview: e.annualReview?.status || "Not Done",
            })),
            completion: {
              skillsGap: employees.filter(e => e.skillsGap?.status === "Done").length,
              idp: employees.filter(e => e.idp?.status === "Done").length,
              midTermReview: employees.filter(e => e.midTermReview?.status === "Done").length,
              annualReview: employees.filter(e => e.annualReview?.status === "Done").length,
              total: employees.length,
            },
          };
        } else if (cat.panel === "qualification") {
          const employees = docs.qualification?.employees || [];
          catData.panelData = {
            type: "qualification",
            employees: employees.map(e => ({
              name: e.name || "—",
              qualification: e.qualification || "—",
              isCertificationCompulsory: e.isCertificationCompulsory === "yes" ? "Yes" : "No",
              role: e.role || "—",
            })),
          };
        } else if (cat.panel === "workforceRegister") {
          const employees = docs.workforceRegister?.employees || [];
          catData.panelData = {
            type: "workforceRegister",
            employees: employees.map(e => ({
              name: e.name || "—",
              role: e.role || "—",
              department: e.department || "—",
            })),
          };
        } else if (cat.panel === "capacityLoad") {
          const exec = docs.exec?.executionData || {};
          catData.panelData = { type: "capacityLoad", data: exec.founderLoad || {} };
        } else if (cat.panel === "capacitySpan") {
          const exec = docs.exec?.executionData || {};
          catData.panelData = { type: "capacitySpan", data: exec.spanOfControl || {} };
        } else if (cat.panel === "recordsTerm") {
          const terms = docs.term?.entries || [];
          const byReason = terms.reduce((acc, e) => { acc[e.reason] = (acc[e.reason] || 0) + 1; return acc; }, {});
          catData.panelData = {
            type: "recordsTerm",
            entries: terms.map(e => ({ name: e.name, dateEnded: e.dateEnded, reason: e.reason })),
            byReason,
          };
        } else if (cat.panel === "recordsHire") {
          const hires = docs.hire?.entries || [];
          const byType = {
            Permanent: hires.filter(e => e.contractType === "Permanent").length,
            Contract: hires.filter(e => e.contractType === "Contract").length,
            Internship: hires.filter(e => e.contractType === "Internship").length,
          };
          catData.panelData = {
            type: "recordsHire",
            entries: hires.map(e => ({ name: e.name, dateStarted: e.dateStarted, contractType: e.contractType })),
            byType,
          };
        } else {
          (cat.kpis || []).forEach(k => {
            const v = periodValues(k, periodForReport, fy);
            const status = getStatus(k, periodForReport, fy);
            const variance = getVariance(k, periodForReport, fy);
            const split = buildSplitRows(k, { ...fy, period: periodForReport });
            catData.kpis.push({
              id: k.id,
              name: k.name,
              units: k.units,
              direction: k.direction, options: k.options, aggregate: k.aggregate,
              meaning: k.meaning,
              measured: k.measured,
              actual: v.actual,
              budget: v.budget,
              variance: variance,
              status: status.label,
              statusKey: status.key,
              benchmark: k.benchmark,
              notes: k.notes || "",
              splitTitle: split.title,
              splitRows: split.rows,
            });
          });
        }

        section.categories.push(catData);
      });

      reportData.sections.push(section);
    });

    if (includeActions) {
      const peopleActions = actions.filter(a =>
        a.sourceModule === "People Performance" ||
        a.category === "People" ||
        a.sourceCategory?.includes("People")
      );
      reportData.actions = peopleActions.map(a => ({
        title: a.title,
        description: a.description,
        status: a.status,
        dueDate: a.dueDate,
        assignedTo: a.assignedTo,
        category: a.category,
        sourceKpi: a.sourceKpi,
        meetingTitle: a.meetingTitle,
      }));
    }

    const htmlContent = generateWordHTML(reportData, includeBreakdown, includeAnalysis, includeRecords);

    const blob = new Blob([htmlContent], { type: "application/msword;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${reportTitle.replace(/[^a-zA-Z0-9]/g, "_")}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setGenerating(false);
    onClose();
  };

  const generateWordHTML = (data, includeBreakdown, includeAnalysis, includeRecords) => {
    const statusColor = (key) => key === "green" ? "#166534" : key === "amber" ? "#92400e" : key === "red" ? "#991b1b" : "#6b5b55";
    const statusBg    = (key) => key === "green" ? "#f0fdf4" : key === "amber" ? "#fffbeb" : key === "red" ? "#fef2f2" : "#f2eeec";

    const fmtVal = (v, units) => {
      if (v === null || v === undefined || v === "") return "—";
      if (units === "%") return `${trimNum(Number(v))}%`;
      if (units === "R") {
        const n = Number(v);
        if (Math.abs(n) >= 1_000_000) return `R ${(n / 1_000_000).toFixed(1)}m`;
        if (Math.abs(n) >= 1_000) return `R ${(n / 1_000).toFixed(1)}k`;
        return `R ${n.toFixed(0)}`;
      }
      if (units && !["#","%","R"].includes(units)) return `${trimNum(Number(v))} ${units}`;
      return trimNum(Number(v));
    };

    const isFav = (k, v) => {
      if (v === null) return null;
      if (k?.direction === "match") return Math.abs(v) < 0.001;
      return k?.direction === "higher" ? v >= 0 : v <= 0;
    };

    const kpiRows = (kpis) => {
      if (!kpis.length) return "";
      let html = `
        <table style="width:100%; border-collapse:collapse; font-size:10pt; margin:8px 0;">
          <thead>
            <tr style="background:#33231e; color:#fff;">
              <th style="padding:6px 10px; text-align:left; border:1px solid #ddd;">KPI</th>
              <th style="padding:6px 10px; text-align:center; border:1px solid #ddd;">Units</th>
              <th style="padding:6px 10px; text-align:center; border:1px solid #ddd;">Target</th>
              <th style="padding:6px 10px; text-align:center; border:1px solid #ddd;">Actual</th>
              <th style="padding:6px 10px; text-align:center; border:1px solid #ddd;">Variance</th>
              <th style="padding:6px 10px; text-align:center; border:1px solid #ddd;">Status</th>
            </tr>
          </thead>
          <tbody>`;
      kpis.forEach((k, i) => {
        const bg = i % 2 === 0 ? "#ffffff" : "#faf8f7";
        const fav = isFav(k, k.variance);
        html += `
          <tr style="background:${bg};">
            <td style="padding:6px 10px; border:1px solid #ddd; font-weight:500;">${k.name}</td>
            <td style="padding:6px 10px; border:1px solid #ddd; text-align:center;">${k.units}</td>
            <td style="padding:6px 10px; border:1px solid #ddd; text-align:center;">${k.options ? fmtValue(k.budget,k) : fmtVal(k.budget, k.units)}</td>
            <td style="padding:6px 10px; border:1px solid #ddd; text-align:center; font-weight:600;">${k.options ? fmtValue(k.actual,k) : fmtVal(k.actual, k.units)}</td>
            <td style="padding:6px 10px; border:1px solid #ddd; text-align:center; color:${fav === null ? '#6b5b55' : fav ? '#166534' : '#991b1b'};">${k.variance !== null ? fmtVal(k.variance, k.units) : "—"}</td>
            <td style="padding:6px 10px; border:1px solid #ddd; text-align:center;">
              <span style="background:${statusBg(k.statusKey)}; color:${statusColor(k.statusKey)}; padding:2px 12px; border-radius:12px; font-weight:600; font-size:9pt;">${k.status}</span>
            </td>
          </tr>`;
      });
      html += `</tbody></table>`;
      return html;
    };

    const splitTable = (kpi) => {
      if (!kpi.splitRows || !kpi.splitRows.length) return "";
      let html = `<h4 style="color:#372C27; font-size:10pt; margin:14px 0 4px;">${kpi.name} — ${kpi.splitTitle}</h4>`;
      html += `<table style="width:100%; border-collapse:collapse; font-size:9pt; margin:0 0 10px;">
        <thead>
          <tr style="background:#e9e3df; color:#2d201c;">
            <th style="padding:4px 8px; border:1px solid #ddd; text-align:left;">Month</th>
            <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">Target</th>
            <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">Actual</th>
            <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">Variance</th>
          </tr>
        </thead>
        <tbody>`;

      let totalBudget = 0, totalActual = 0, hasBudget = false, hasActual = false;
      kpi.splitRows.forEach((row, ri) => {
        const bg = ri % 2 === 0 ? "#ffffff" : "#faf8f7";
        const b = parseNum(row.budget), a = parseNum(row.actual);
        const variance = !kpi.options && Number.isFinite(a) && Number.isFinite(b) ? a - b : null;
        if (Number.isFinite(b)) { totalBudget += b; hasBudget = true; }
        if (Number.isFinite(a)) { totalActual += a; hasActual = true; }
        const fav = isFav(kpi, variance);
        html += `
          <tr style="background:${bg};">
            <td style="padding:4px 8px; border:1px solid #ddd;">${row.label}</td>
            <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${kpi.options ? fmtValue(row.budget,kpi) : fmtVal(row.budget, kpi.units)}</td>
            <td style="padding:4px 8px; border:1px solid #ddd; text-align:center; font-weight:600;">${kpi.options ? fmtValue(row.actual,kpi) : fmtVal(row.actual, kpi.units)}</td>
            <td style="padding:4px 8px; border:1px solid #ddd; text-align:center; color:${fav === null ? '#6b5b55' : fav ? '#166534' : '#991b1b'};">${variance !== null ? fmtVal(variance, kpi.units) : "—"}</td>
          </tr>`;
      });
      totalBudget = parseNum(kpi.budget); totalActual = parseNum(kpi.actual);
      hasBudget = Number.isFinite(totalBudget); hasActual = Number.isFinite(totalActual);
      const totalVar = !kpi.options && hasBudget && hasActual ? totalActual - totalBudget : null;
      const totalFav = isFav(kpi, totalVar);
      html += `
          <tr style="background:#f4efec; font-weight:700;">
            <td style="padding:4px 8px; border:1px solid #ddd;">Total</td>
            <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${kpi.options ? fmtValue(kpi.budget,kpi) : hasBudget ? fmtVal(totalBudget, kpi.units) : "—"}</td>
            <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${kpi.options ? fmtValue(kpi.actual,kpi) : hasActual ? fmtVal(totalActual, kpi.units) : "—"}</td>
            <td style="padding:4px 8px; border:1px solid #ddd; text-align:center; color:${totalFav === null ? '#6b5b55' : totalFav ? '#166534' : '#991b1b'};">${totalVar !== null ? fmtVal(totalVar, kpi.units) : "—"}</td>
          </tr>
        </tbody></table>`;
      return html;
    };

    const breakdownTables = (kpis) => {
      if (!kpis.length) return "";
      let html = "";
      kpis.forEach(k => { html += splitTable(k); });
      return html;
    };

    const panelHtml = (panelData) => {
      if (!panelData || !includeRecords) return "";
      if (panelData.type === "tracking") {
        const c = panelData.completion;
        let rows = "";
        panelData.employees.forEach(e => {
          rows += `
            <tr>
              <td style="padding:4px 8px; border:1px solid #ddd;">${e.name}</td>
              <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${e.skillsGap === "Done" ? "✅" : "❌"}</td>
              <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${e.idp === "Done" ? "✅" : "❌"}</td>
              <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${e.midTermReview === "Done" ? "✅" : "❌"}</td>
              <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${e.annualReview === "Done" ? "✅" : "❌"}</td>
            </tr>`;
        });
        return `
          <div style="margin:10px 0; font-size:10pt;">
            <p><strong>Completion:</strong> Skills Gap: ${c.skillsGap}/${c.total} · IDP: ${c.idp}/${c.total} · Mid-term: ${c.midTermReview}/${c.total} · Annual: ${c.annualReview}/${c.total}</p>
            <table style="width:100%; border-collapse:collapse; font-size:9pt;">
              <thead><tr style="background:#33231e; color:#fff;">
                <th style="padding:4px 8px; border:1px solid #ddd; text-align:left;">Employee</th>
                <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">Skills Gap</th>
                <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">IDP</th>
                <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">Mid-term Review</th>
                <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">Annual Review</th>
              </tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>`;
      }
      if (panelData.type === "qualification") {
        let rows = "";
        panelData.employees.forEach(e => {
          rows += `
            <tr>
              <td style="padding:4px 8px; border:1px solid #ddd;">${e.name}</td>
              <td style="padding:4px 8px; border:1px solid #ddd;">${e.qualification}</td>
              <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${e.isCertificationCompulsory}</td>
              <td style="padding:4px 8px; border:1px solid #ddd;">${e.role}</td>
            </tr>`;
        });
        return `
          <div style="margin:10px 0; font-size:10pt;">
            <table style="width:100%; border-collapse:collapse; font-size:9pt;">
              <thead><tr style="background:#33231e; color:#fff;">
                <th style="padding:4px 8px; border:1px solid #ddd; text-align:left;">Employee Name</th>
                <th style="padding:4px 8px; border:1px solid #ddd; text-align:left;">Qualification</th>
                <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">Certification Compulsory?</th>
                <th style="padding:4px 8px; border:1px solid #ddd; text-align:left;">Role</th>
              </tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>`;
      }
      if (panelData.type === "workforceRegister") {
        let rows = "";
        panelData.employees.forEach(e => {
          rows += `
            <tr>
              <td style="padding:4px 8px; border:1px solid #ddd;">${e.name}</td>
              <td style="padding:4px 8px; border:1px solid #ddd;">${e.role}</td>
              <td style="padding:4px 8px; border:1px solid #ddd;">${e.department}</td>
            </tr>`;
        });
        return `
          <div style="margin:10px 0; font-size:10pt;">
            <table style="width:100%; border-collapse:collapse; font-size:9pt;">
              <thead><tr style="background:#33231e; color:#fff;">
                <th style="padding:4px 8px; border:1px solid #ddd; text-align:left;">Employee Name</th>
                <th style="padding:4px 8px; border:1px solid #ddd; text-align:left;">Role</th>
                <th style="padding:4px 8px; border:1px solid #ddd; text-align:left;">Department</th>
              </tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>`;
      }
      if (panelData.type === "capacityLoad") {
        let cells = "";
        MONTHS.forEach((m, i) => {
          const val = panelData.data[i];
          const labels = { 1: "Low", 2: "Medium", 3: "High", 4: "Critical" };
          const colors = { 1: "#166534", 2: "#92400e", 3: "#991b1b", 4: "#991b1b" };
          const text = val ? labels[val] || "—" : "—";
          const color = val ? colors[val] || "#6b5b55" : "#6b5b55";
          cells += `<td style="padding:4px 8px; border:1px solid #ddd; text-align:center; color:${color}; font-weight:600;">${text}</td>`;
        });
        return `
          <table style="width:100%; border-collapse:collapse; font-size:9pt; margin:8px 0;">
            <thead><tr style="background:#33231e; color:#fff;">
              ${MONTHS.map(m => `<th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${m}</th>`).join("")}
            </tr></thead>
            <tbody><tr>${cells}</tr></tbody>
          </table>
          <p style="font-size:8pt; color:#6b5b55;">1=Low · 2=Medium · 3=High · 4=Critical</p>`;
      }
      if (panelData.type === "capacitySpan") {
        let cells = "";
        MONTHS.forEach((m, i) => {
          const val = panelData.data[i];
          const text = val !== undefined && val !== null && val !== "" ? Number(val).toFixed(1) : "—";
          const color = (val && Number(val) >= 5 && Number(val) <= 8) ? "#166534" :
                        (val && (Number(val) < 3 || Number(val) > 12)) ? "#991b1b" : "#92400e";
          cells += `<td style="padding:4px 8px; border:1px solid #ddd; text-align:center; color:${color}; font-weight:600;">${text}</td>`;
        });
        return `
          <table style="width:100%; border-collapse:collapse; font-size:9pt; margin:8px 0;">
            <thead><tr style="background:#33231e; color:#fff;">
              ${MONTHS.map(m => `<th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${m}</th>`).join("")}
            </tr></thead>
            <tbody><tr>${cells}</tr></tbody>
          </table>`;
      }
      if (panelData.type === "recordsTerm") {
        let rows = "";
        panelData.entries.forEach(e => {
          rows += `
            <tr>
              <td style="padding:4px 8px; border:1px solid #ddd;">${e.name}</td>
              <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${e.dateEnded || "—"}</td>
              <td style="padding:4px 8px; border:1px solid #ddd; text-align:center; color:#991b1b; font-weight:600;">${e.reason || "—"}</td>
            </tr>`;
        });
        const reasons = Object.keys(panelData.byReason || {});
        return `
          <div style="margin:10px 0; font-size:10pt;">
            <p><strong>${panelData.entries.length} exits recorded</strong></p>
            ${reasons.length ? `<p style="font-size:9pt; color:#6b5b55;">Reasons: ${reasons.map(r => `${r} (${panelData.byReason[r]})`).join(" · ")}</p>` : ""}
            <table style="width:100%; border-collapse:collapse; font-size:9pt;">
              <thead><tr style="background:#33231e; color:#fff;">
                <th style="padding:4px 8px; border:1px solid #ddd; text-align:left;">Employee</th>
                <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">End Date</th>
                <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">Reason</th>
              </tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>`;
      }
      if (panelData.type === "recordsHire") {
        let rows = "";
        panelData.entries.forEach(e => {
          rows += `
            <tr>
              <td style="padding:4px 8px; border:1px solid #ddd;">${e.name}</td>
              <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${e.dateStarted || "—"}</td>
              <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${e.contractType || "—"}</td>
            </tr>`;
        });
        const types = panelData.byType || {};
        return `
          <div style="margin:10px 0; font-size:10pt;">
            <p><strong>${panelData.entries.length} hires</strong> · ${types.Permanent || 0} permanent · ${types.Contract || 0} contract · ${types.Internship || 0} internship</p>
            <table style="width:100%; border-collapse:collapse; font-size:9pt;">
              <thead><tr style="background:#33231e; color:#fff;">
                <th style="padding:4px 8px; border:1px solid #ddd; text-align:left;">Employee</th>
                <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">Start Date</th>
                <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">Contract Type</th>
              </tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>`;
      }
      return "";
    };

    let sectionsHtml = "";
    data.sections.forEach(section => {
      sectionsHtml += `<h2 style="color:#372C27; border-bottom:2px solid #ded8d4; padding-bottom:6px; margin-top:24px;">${section.name}</h2>`;

      section.categories.forEach(cat => {
        if (cat.isPanel && cat.panelData) {
          sectionsHtml += `
            <h3 style="color:#372C27; font-size:12pt; margin:12px 0 6px;">${cat.name}</h3>
            ${panelHtml(cat.panelData)}`;
        } else if (cat.kpis.length) {
          sectionsHtml += `
            <h3 style="color:#372C27; font-size:12pt; margin:12px 0 6px;">${cat.name}</h3>
            ${kpiRows(cat.kpis)}
            ${includeBreakdown ? breakdownTables(cat.kpis) : ""}`;
        }
      });
    });

    let analysisHtml = "";
    if (includeAnalysis) {
      analysisHtml = `
        <h2 style="color:#372C27; border-bottom:2px solid #ded8d4; padding-bottom:6px; margin-top:24px;">Analysis & Observations</h2>
        <div style="font-size:10pt; line-height:1.6;">`;

      data.sections.forEach(section => {
        section.categories.forEach(cat => {
          if (!cat.isPanel) {
            cat.kpis.forEach(k => {
              if (k.statusKey === "red" || k.statusKey === "amber") {
                analysisHtml += `
                  <div style="background:${statusBg(k.statusKey)}; padding:8px 12px; margin:6px 0; border-radius:4px; border-left:3px solid ${statusColor(k.statusKey)};">
                    <strong>${k.name}</strong> — ${k.status}
                    ${k.variance !== null ? ` (${k.variance >= 0 ? "+" : ""}${fmtVal(k.variance, k.units)})` : ""}
                    ${k.notes ? `<br><span style="color:#6b5b55; font-size:9pt;">Note: ${k.notes}</span>` : ""}
                  </div>`;
              }
            });
          }
        });
      });

      const allKpis = data.sections.flatMap(s => s.categories.flatMap(c => c.kpis || []));
      const reds = allKpis.filter(k => k.statusKey === "red");
      const ambers = allKpis.filter(k => k.statusKey === "amber");
      const greens = allKpis.filter(k => k.statusKey === "green");

      analysisHtml += `
        <div style="background:#faf8f7; padding:12px 16px; margin:12px 0; border-radius:6px;">
          <p><strong>Summary:</strong> ${greens.length} on target · ${ambers.length} needs attention · ${reds.length} critical</p>
          ${reds.length ? `<p style="color:#991b1b;"><strong>Critical items:</strong> ${reds.map(k => k.name).join(", ")}</p>` : ""}
          ${ambers.length ? `<p style="color:#92400e;"><strong>Needs attention:</strong> ${ambers.map(k => k.name).join(", ")}</p>` : ""}
        </div>`;
      analysisHtml += `</div>`;
    }

    let actionsHtml = "";
    if (includeActions && data.actions.length) {
      let actionRows = "";
      data.actions.forEach(a => {
        const statusColors = { "Done": "#166534", "In Progress": "#92400e", "Not Done": "#991b1b" };
        const color = statusColors[a.status] || "#6b5b55";
        actionRows += `
          <tr>
            <td style="padding:6px 10px; border:1px solid #ddd;">${a.title}</td>
            <td style="padding:6px 10px; border:1px solid #ddd; font-size:9pt;">${a.description || "—"}</td>
            <td style="padding:6px 10px; border:1px solid #ddd; text-align:center;">${a.assignedTo || "—"}</td>
            <td style="padding:6px 10px; border:1px solid #ddd; text-align:center;">${a.dueDate || "—"}</td>
            <td style="padding:6px 10px; border:1px solid #ddd; text-align:center; color:${color}; font-weight:600;">${a.status}</td>
          </tr>`;
      });
      actionsHtml = `
        <h2 style="color:#372C27; border-bottom:2px solid #ded8d4; padding-bottom:6px; margin-top:24px;">Actions</h2>
        <p style="font-size:10pt; color:#6b5b55;">${data.actions.length} actions related to People Performance</p>
        <table style="width:100%; border-collapse:collapse; font-size:9pt; margin:8px 0;">
          <thead><tr style="background:#33231e; color:#fff;">
            <th style="padding:6px 10px; border:1px solid #ddd; text-align:left;">Action</th>
            <th style="padding:6px 10px; border:1px solid #ddd; text-align:left;">Description</th>
            <th style="padding:6px 10px; border:1px solid #ddd; text-align:center;">Owner</th>
            <th style="padding:6px 10px; border:1px solid #ddd; text-align:center;">Due Date</th>
            <th style="padding:6px 10px; border:1px solid #ddd; text-align:center;">Status</th>
          </tr></thead>
          <tbody>${actionRows}</tbody>
        </table>`;
    }

    return `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:w="urn:schemas-microsoft-com:office:word"
            xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8">
        <title>${data.title}</title>
        <!--[if gte mso 9]>
        <xml>
          <w:WordDocument>
            <w:View>Print</w:View>
            <w:Zoom>100</w:Zoom>
          </w:WordDocument>
        </xml>
        <![endif]-->
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; padding: 40px; color: #2d201c; }
          h1 { color: #2d201c; font-size: 22pt; font-weight: 600; margin-bottom: 4px; }
          .subtitle { color: #6b5b55; font-size: 11pt; margin-bottom: 24px; }
          table { page-break-inside: auto; }
          tr { page-break-inside: avoid; page-break-after: auto; }
          @page { margin: 2cm; }
        </style>
      </head>
      <body>
        <h1>${data.title}</h1>
        <div class="subtitle">
          Generated ${new Date(data.generated).toLocaleDateString()} · ${data.period} · FY ${data.financialYear}
          <br>${data.userName}
        </div>

        ${data.summary ? `
          <div style="background:#faf8f7; padding:12px 16px; border-radius:6px; margin-bottom:16px;">
            <p style="font-size:11pt; margin:0;">
              <strong>${data.summary.totalKpis} KPIs</strong> across ${data.summary.tabs.length} sections
              · ${data.summary.statusCounts.green} on target
              · ${data.summary.statusCounts.amber} needs attention
              · ${data.summary.statusCounts.red} critical
            </p>
          </div>
        ` : ""}

        ${sectionsHtml}
        ${analysisHtml}
        ${actionsHtml}

        <p style="color:#8a7a74; font-size:8pt; text-align:center; margin-top:40px; border-top:1px solid #ded8d4; padding-top:16px;">
          People Performance Report · Generated from RAPS Platform
        </p>
      </body>
      </html>
    `;
  };

  return (
    <Modal title="Generate Report" subtitle="Select what to include in the Word document" icon={<FileText size={17} />} onClose={onClose} width={680}
      footer={<> 
        <button onClick={onClose} style={btnGhost}>Cancel</button>
        <button onClick={generateReport} disabled={generating || !Object.values(selectedTabs).some(v => v)} 
          style={{ ...btnPrimary, opacity: generating || !Object.values(selectedTabs).some(v => v) ? 0.6 : 1 }}>
          {generating ? "Generating..." : <><Download size={14} /> Generate Report</>}
        </button>
      </>}>

      <div style={{ marginBottom: "16px" }}>
        <label style={labelS}>Report Title</label>
        <input value={reportTitle} onChange={(e) => setReportTitle(e.target.value)} style={inputS} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", marginBottom: "16px" }}>
        <div>
          <label style={labelS}>Period</label>
          <select value={periodForReport} onChange={(e) => setPeriodForReport(e.target.value)} style={selectS}>
            {PERIODS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
        </div>
        <div>
          <label style={labelS}>Financial Year</label>
          <div style={{ padding: "9px 11px", background: T.panel, border: `1px solid ${T.lineStrong}`, borderRadius: "8px", fontSize: "13.5px", color: T.body }}>
            FY {fyLabel(fy.startYear, fy.startMonth)}
          </div>
        </div>
      </div>

      <div style={{ marginBottom: "16px" }}>
        <label style={labelS}>Sections to include</label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
          {tabs.map((t) => (
            <label key={t.id} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13.5px", color: T.body, cursor: "pointer", padding: "4px 0" }}>
              <input type="checkbox" checked={selectedTabs[t.id]} 
                onChange={() => setSelectedTabs(p => ({ ...p, [t.id]: !p[t.id] }))} />
              {t.name}
            </label>
          ))}
        </div>
      </div>

      <div style={{ marginBottom: "16px" }}>
        <label style={labelS}>Include</label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13.5px", color: T.body, cursor: "pointer", padding: "4px 0" }}>
            <input type="checkbox" checked={includeSummary} onChange={() => setIncludeSummary(!includeSummary)} />
            Summary header
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13.5px", color: T.body, cursor: "pointer", padding: "4px 0" }}>
            <input type="checkbox" checked={includeBreakdown} onChange={() => setIncludeBreakdown(!includeBreakdown)} />
            <strong>Split tables with running totals</strong>
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13.5px", color: T.body, cursor: "pointer", padding: "4px 0" }}>
            <input type="checkbox" checked={includeAnalysis} onChange={() => setIncludeAnalysis(!includeAnalysis)} />
            Analysis & observations
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13.5px", color: T.body, cursor: "pointer", padding: "4px 0" }}>
            <input type="checkbox" checked={includeRecords} onChange={() => setIncludeRecords(!includeRecords)} />
            Records (development, qualifications, register, terminations, hires)
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13.5px", color: T.body, cursor: "pointer", padding: "4px 0" }}>
            <input type="checkbox" checked={includeActions} onChange={() => setIncludeActions(!includeActions)} />
            Actions
          </label>
        </div>
      </div>

      <div style={{ ...cardS, background: T.panel, fontSize: "12.5px", color: T.body }}>
        <Info size={14} color={T.accentSoft} style={{ marginRight: "8px" }} />
        The report includes a month-by-month split table under each KPI with running totals.
        {includeRecords && " Records sections include the development, qualifications, register, terminations and hires."}
      </div>
    </Modal>
  );
};

const PREFS_KEY = "peoplePerf.addData.prefs.v2";
const META_DOC = "peopleKpiMeta";

const PeoplePerformance = () => {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [fyStartMonth, setFyStartMonth] = useState(0);
  const [docs, setDocsState] = useState({});
  const liveDocs = useRef({});
  const setDocs = useCallback(next => { liveDocs.current = typeof next === "function" ? next(liveDocs.current) : next; setDocsState(liveDocs.current); }, []);
  const [meta, setMetaState] = useState({ kpis: {}, custom: [], hiddenTabs: [], hiddenKpis: [] });
  const liveMeta = useRef(meta);
  const setMeta = useCallback(next => { liveMeta.current = typeof next === "function" ? next(liveMeta.current) : next; setMetaState(liveMeta.current); }, []);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);
  const [showAbout, setShowAbout] = useState(false);
  const [dataPrefs, setDataPrefs] = useState(null);

  const [isInvestorView, setIsInvestorView] = useState(false);
  const [viewingSMEId, setViewingSMEId] = useState(null);
  const [viewingSMEName, setViewingSMEName] = useState("");
  const [viewOrigin, setViewOrigin] = useState("investor");

  const [activeTabId, setActiveTabId] = usePerformanceSection("people-performance")
  useEffect(() => {  setFilters({ category: "all", kpi: "all", units: "all", status: "all" }); setSortConfig({ key: null, direction: "asc" });  }, [activeTabId]);
  const [period, setPeriod] = useState("this_month");

  const [filters, setFilters] = useState({ category: "all", kpi: "all", units: "all", status: "all" });
  const [openFilter, setOpenFilter] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });
  const [widths, setWidths] = useState(() => ({ ...Object.fromEntries(COLUMN_ORDER.map((k) => [k, COLUMN_DEFS[k].width])), [ACTIONS_KEY]: 196 }));
  const [visibility, setVisibility] = useState(() => Object.fromEntries(COLUMN_ORDER.map((k) => [k, true])));
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const resizing = useRef(null);

  const [infoKpi, setInfoKpi] = useState(null);
  const [chartKpi, setChartKpi] = useState(null);
  const [analysisKpi, setAnalysisKpi] = useState(null);
  const [actionKpi, setActionKpi] = useState(null);
  const [notesKpi, setNotesKpi] = useState(null);
  const [addFlow, setAddFlow] = useState(null);
  const [manageTabs, setManageTabs] = useState(false);
  const [orderingTabId, setOrderingTabId] = useState(null);
  const [showSpreadsheet, setShowSpreadsheet] = useState(false);
  const [dateRange, setDateRange] = useState(null);
  const [recordsMode, setRecordsMode] = useState(null);
  const [showReport, setShowReport] = useState(false);

  const fy = useMemo(() => ({ startMonth: fyStartMonth, startYear: fyStartYearOf(new Date(), fyStartMonth), range: dateRange, period }), [fyStartMonth, dateRange, period]);

  const notify = (type, message) => {
    setNotification({ type, message: String(message) });
    setTimeout(() => setNotification(null), 4000);
  };

  const savePrefs = (p) => {
    setDataPrefs(p);
    try { window.localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch { /* private browsing — non-fatal */ }
  };
  useEffect(() => {
    try { const raw = window.localStorage.getItem(PREFS_KEY); if (raw) setDataPrefs(JSON.parse(raw)); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    window.__setRecordsMode = (mode) => {
      setRecordsMode(mode);
    };
    return () => {
      delete window.__setRecordsMode;
    };
  }, []);

  useEffect(() => {
    const mode = sessionStorage.getItem("investorViewMode");
    const smeId = sessionStorage.getItem("viewingSMEId");
    if (mode === "true" && smeId) {
      setIsInvestorView(true); setViewingSMEId(smeId);
      setViewingSMEName(sessionStorage.getItem("viewingSMEName") || "SME");
      setViewOrigin(sessionStorage.getItem("viewOrigin") || "investor");
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (cu) => setUser(isInvestorView && viewingSMEId ? { uid: viewingSMEId } : cu));
    return () => unsub();
  }, [isInvestorView, viewingSMEId]);

  const loadAll = useCallback(async (uid_) => {
    const out = {};
    const peopleKeys = ["prod","cap","exec","stab","comp","track","term","hire","qualification","workforceRegister"];
    await Promise.all(peopleKeys.map(async (k) => {
      try {
        const snap = await getDoc(doc(db, "peopleData", `${uid_}${DOC[k]}`));
        if (snap.exists()) out[k] = snap.data();
      } catch (err) { console.error(`Could not load ${k}:`, err); }
    }));
    await Promise.all([["pnl", DOC.pnl], ["bs", DOC.bs]].map(async ([k, id]) => {
      try {
        const snap = await getDoc(doc(db, "financialData", `${uid_}${id}`));
        if (snap.exists()) out[k] = snap.data();
      } catch (err) { console.error(`Could not load ${k}:`, err); }
    }));
    return out;
  }, []);

  useEffect(() => {
    (async () => {
      if (!user?.uid) { setLoading(false); return; }
      try {
        let profileUid = user.uid;
        try {
          const ownerId = await getProfileOwnerId();
          if (ownerId) profileUid = ownerId;
        } catch (_) {}
        let profile = await getDoc(doc(db, "universalProfiles", profileUid));
        if (!profile.exists() && profileUid !== user.uid) {
          profile = await getDoc(doc(db, "universalProfiles", user.uid));
        }
        if (profile.exists()) {
          setUserProfile(profile.data());
        } else {
          try {
            const raw = localStorage.getItem(`universalProfileData_${user.uid}`) || localStorage.getItem("universalProfileData");
            if (raw) setUserProfile(JSON.parse(raw));
          } catch (_) {}
        }
        setFyStartMonth(fyStartMonthFromEnd(profile.exists() ? profile.data()?.entityOverview?.financialYearEnd : null));
        const [loaded, metaSnap] = await Promise.all([
          loadAll(user.uid),
          getDoc(doc(db, "peopleData", `${user.uid}_${META_DOC}`)),
        ]);
        setDocs(loaded);
        const loadedMeta = { kpis: {}, custom: [], hiddenTabs: [], hiddenKpis: [], ...(metaSnap.exists() ? metaSnap.data() : {}) };
        if (!Number.isInteger(loadedMeta.legacySourceYear)) {
          // Anchor the old undated twelve-slot format once, rather than relabelling it each year.
          loadedMeta.legacySourceYear = new Date().getFullYear();
          loadedMeta.legacyDateNotice = "Undated legacy monthly values were anchored to " + loadedMeta.legacySourceYear + ". Verify their year before using historical reports.";
          for (const k of Object.values(loadedMeta.kpis)) {
            const entries = { ...(k.entries || {}) };
            for (let month = 0; month < 12; month++) {
              const old = entries[`M:${month}`], dated = `M:${loadedMeta.legacySourceYear}-${String(month+1).padStart(2,"0")}`;
              if (old && !entries[dated]) entries[dated] = old;
            }
            k.entries = entries;
          }
          if (!isInvestorView) await setDoc(doc(db,"peopleData",`${user.uid}_${META_DOC}`),loadedMeta,{merge:true});
        }
        setMeta(loadedMeta);
      } catch (err) {
        console.error("Error loading people data:", err);
        notify("error", `Could not load your people data: ${errText(err)}`);
      } finally { setLoading(false); }
    })();
  }, [user, loadAll]);

  const persistMeta = async (next) => {
    setMeta(next);
    if (!user?.uid || isInvestorView) return;
    try {
      await setDoc(doc(db, "peopleData", `${user.uid}_${META_DOC}`),
        { ...next, userId: user.uid, updatedAt: new Date().toISOString() }, { merge: true });
    } catch (err) {
      console.error("Error saving KPI meta:", err);
      notify("error", `Changes could not be saved: ${errText(err)}`); throw err;
    }
  };

  const deleteKpi = (kpiId) => {
    if (!window.confirm(`Delete this KPI? It will be removed from the dashboard.`)) return;
    persistMeta({ ...meta, hiddenKpis: Array.from(new Set([...(meta.hiddenKpis || []), kpiId])) });
    notify("success", "KPI removed from the dashboard.");
  };

  const writeDoc = async (src, mutate) => {
    if (!user?.uid || isInvestorView) return;
    const next = JSON.parse(JSON.stringify(liveDocs.current[src] || {}));
    mutate(next);
    next.userId = user.uid;
    next.lastUpdated = new Date().toISOString();
    setDocs((p) => ({ ...p, [src]: next }));
    try {
      await setDoc(doc(db, "peopleData", `${user.uid}${DOC[src]}`), next, { merge: true });
    } catch (err) {
      console.error(`Error saving ${src}:`, err);
      notify("error", `Could not save: ${errText(err)}`); throw err;
    }
  };

  const setAtPath = (root, path, value, { scalar = false, monthIndex = 0 } = {}) => {
    let node = root;
    for (let i = 0; i < path.length - 1; i++) {
      if (node[path[i]] === undefined || node[path[i]] === null) node[path[i]] = {};
      node = node[path[i]];
    }
    const leaf = path[path.length - 1];
    if (scalar) { node[leaf] = value; return; }
    const arr = Array.isArray(node[leaf]) ? [...node[leaf]] : Array(12).fill("");
    while (arr.length < 12) arr.push("");
    arr[monthIndex] = value;
    node[leaf] = arr;
  };

  const saveKpiField = async ({ kpi, which, raw, monthIndex, periodKey }) => {
    if (!/^M:\d{4}-\d{2}$/.test(periodKey || "")) throw new Error("Choose a dated month before saving.");
    const key = periodKey;
    const entries = { ...(liveMeta.current.kpis[kpi.id]?.entries || {}) };
    entries[key] = { ...(entries[key] || {}), [which]: parseNum(raw) };
    if (kpi.custom) {
      await persistMeta({ ...liveMeta.current, legacySourceYear: liveMeta.current.legacySourceYear ?? new Date().getFullYear(),
        kpis: { ...liveMeta.current.kpis, [kpi.id]: { ...(liveMeta.current.kpis[kpi.id] || {}), entries } } });
      return;
    }
    const path = which === "actual" ? kpi.field?.a : kpi.field?.b;
    if (!path) return;
    const year = Number(key.slice(2, 6));
    await writeDoc(kpi.field.src, d => {
      const legacyYear = liveMeta.current.legacySourceYear;
      if (!d.annualData) d.annualData = {};
      if (!d.annualData[year]) d.annualData[year] = year === legacyYear ? JSON.parse(JSON.stringify({ ...d, annualData: undefined })) : {};
      setAtPath(d.annualData[year], path, raw, { scalar: !!kpi.field.scalar, monthIndex });
      if (year === legacyYear) setAtPath(d, path, raw, { scalar: !!kpi.field.scalar, monthIndex });
    });
  };

  const batchSavePeopleKpiFields = async (updates) => {
    if (!user?.uid || isInvestorView || !updates?.length) return;
    const docMutations = {};
    const customMetaUpdates = {};
    const legacyYear = liveMeta.current.legacySourceYear ?? new Date().getFullYear();

    updates.forEach(({ kpi, which, raw, periodKey }) => {
      if (!kpi || !/^M:\d{4}-\d{2}$/.test(periodKey || "")) return;
      if (kpi.custom) {
        if (!customMetaUpdates[kpi.id]) customMetaUpdates[kpi.id] = {};
        if (!customMetaUpdates[kpi.id][periodKey]) customMetaUpdates[kpi.id][periodKey] = {};
        customMetaUpdates[kpi.id][periodKey][which] = parseNum(raw);
        return;
      }
      const path = which === "actual" ? kpi.field?.a : kpi.field?.b;
      const src = kpi.field?.src;
      if (!path || !src) return;
      const year = Number(periodKey.slice(2, 6));
      const monthIndex = Number(periodKey.slice(7, 9)) - 1;
      if (!Number.isFinite(year) || !Number.isFinite(monthIndex)) return;
      if (!docMutations[src]) docMutations[src] = [];
      docMutations[src].push({ path, raw, scalar: !!kpi.field.scalar, year, monthIndex });
    });

    const docPromises = Object.entries(docMutations).map(([src, changes]) =>
      writeDoc(src, (d) => {
        if (!d.annualData) d.annualData = {};
        changes.forEach(({ path, raw, scalar, year, monthIndex }) => {
          if (!d.annualData[year]) {
            d.annualData[year] = year === legacyYear ? JSON.parse(JSON.stringify({ ...d, annualData: undefined })) : {};
          }
          setAtPath(d.annualData[year], path, raw, { scalar, monthIndex });
          if (year === legacyYear) setAtPath(d, path, raw, { scalar, monthIndex });
        });
      })
    );

    let metaPromise = Promise.resolve();
    if (Object.keys(customMetaUpdates).length > 0) {
      const nextMetaKpis = { ...(liveMeta.current.kpis || {}) };
      Object.entries(customMetaUpdates).forEach(([kpiId, periodPatches]) => {
        const existing = nextMetaKpis[kpiId] || {};
        const entries = { ...(existing.entries || {}) };
        Object.entries(periodPatches).forEach(([pk, vals]) => {
          entries[pk] = { ...(entries[pk] || {}), ...vals };
        });
        nextMetaKpis[kpiId] = { ...existing, entries };
      });
      metaPromise = persistMeta({ ...liveMeta.current, legacySourceYear: legacyYear, kpis: nextMetaKpis });
    }

    await Promise.all([...docPromises, metaPromise]);
    notify("success", `Successfully generated and saved ${updates.length} People KPI entries.`);
  };

  const pullFromFinancials = async () => {
    const pnl = docs.pnl, bs = docs.bs;
    const arr = (a) => (Array.isArray(a) ? a.map((v) => parseFloat(v) || 0) : Array(12).fill(0));
    const revenue = arr(pnl?.sales), salaries = arr(pnl?.salaries);
    const extra = bs?.balanceSheetData?.assets?.additionalMetrics || {};
    const heads = arr(extra.numberOfEmployees), training = arr(extra.trainingSpend);

    const revPer = revenue.map((r, i) => (heads[i] ? String(Math.round(r / heads[i])) : ""));
    const labPct = revenue.map((r, i) => (r ? (salaries[i] / r * 100).toFixed(2) : ""));
    const trainAmt = training.map((v) => (v ? String(v) : ""));
    const trainPct = training.map((v, i) => (salaries[i] ? (v / salaries[i] * 100).toFixed(2) : ""));

    await writeDoc("prod", (d) => {
      if (!d.productivityData) d.productivityData = {};
      if (!d.productivityData.revenuePerEmployee) d.productivityData.revenuePerEmployee = {};
      d.productivityData.revenuePerEmployee.actual = revPer;
      if (!d.productivityData.laborCostPercentage) d.productivityData.laborCostPercentage = {};
      d.productivityData.laborCostPercentage.actual = labPct;
    });
    await writeDoc("cap", (d) => {
      if (!d.capabilityData) d.capabilityData = {};
      if (!d.capabilityData.trainingSpendAmount) d.capabilityData.trainingSpendAmount = {};
      d.capabilityData.trainingSpendAmount.actual = trainAmt;
      if (!d.capabilityData.trainingSpendPercentage) d.capabilityData.trainingSpendPercentage = {};
      d.capabilityData.trainingSpendPercentage.actual = trainPct;
    });
    notify("success", "Pulled revenue, labour cost and training figures from Financial Performance.");
  };

  const saveRecords = async (src, payload) => writeDoc(src, (d) => Object.assign(d, payload));
  const handlePanelRowUpdate = async (src, payload) => { await writeDoc(src, (d) => Object.assign(d, payload)); };

  const tabs = useMemo(() => {
    const withCustom = TAB_DEFS.map((tab) => {
      const cats = tab.categories.map((c) => ({ ...c, kpis: [...(c.kpis || [])] }));
      (meta.custom || []).filter((c) => c.tabId === tab.id).forEach((c) => {
        const kpi = K({ ...c, actual: () => null });
        kpi.custom = true; kpi.field = { src: "custom" };
        const found = cats.find((x) => x.name === c.category);
        if (found) found.kpis.push(kpi);
        else cats.push({ name: c.category, kpis: [kpi] });
      });
      const order = meta.categoryOrder?.[tab.id] || [];
      cats.sort((a, b) => (order.includes(a.name) ? order.indexOf(a.name) : 9999) - (order.includes(b.name) ? order.indexOf(b.name) : 9999));
      return { ...tab, categories: cats };
    });

    const legacyYear = meta.legacySourceYear ?? new Date().getFullYear();
    const yearDocs = year => Object.fromEntries(Object.entries(docs).map(([key, value]) => [key, year === legacyYear ? value : value?.annualData?.[year] || {}]));
    const docYears = Object.values(docs).flatMap((d) => Object.keys(d?.annualData || {}).map(Number)).filter(Number.isFinite);
    const rangeYears = fy.range?.from && fy.range?.to ? (() => { const out = []; for (let y = localDate(fy.range.from).getFullYear(); y <= localDate(fy.range.to).getFullYear(); y++) out.push(y); return out; })() : [];
    const allKnownYears = [...new Set([legacyYear, fy.startYear - 1, fy.startYear, fy.startYear + 1, ...docYears, ...rangeYears])];
    const months = [...new Map([...allKnownYears.flatMap((y) => fyMonths(y, 0)),
      ...Object.values(meta.kpis || {}).flatMap(k => Object.keys(k.entries || {}).filter(key => /^M:\d{4}-\d{2}$/.test(key)).map(key => ({key, month: Number(key.slice(7)) - 1})))].map(m => [m.key,m])).values()];
    return withCustom.map((tab) => ({
      ...tab,
      categories: tab.categories.map((cat) => ({
        ...cat,
        kpis: (cat.kpis || []).filter((kpi) => !(meta.hiddenKpis || []).includes(kpi.id)).map((kpi) => {
          const entries = kpi.custom ? { ...(meta.kpis[kpi.id]?.entries || {}) } : {};
          months.forEach((m) => {
            if (kpi.custom) {
              const saved = meta.kpis[kpi.id]?.entries?.[m.key] || (Number(m.key.slice(2,6)) === legacyYear ? meta.kpis[kpi.id]?.entries?.[`M:${m.month}`] : null);
              entries[m.key] = { actual: saved?.actual ?? null, budget: saved?.budget ?? null };
            } else {
              const ctx = buildContext(yearDocs(Number(m.key.slice(2,6))), m.month);
              const b = kpi.budget ? kpi.budget(ctx) : null;
              entries[m.key] = {
                actual: kpi.actual ? kpi.actual(ctx) : null,
                budget: b !== null && b !== undefined ? b : kpi.benchmark,
              };
            }
            const override = meta.kpis[kpi.id]?.entries?.[m.key];
            if (kpi.custom && override) entries[m.key] = { ...entries[m.key], ...override };
          });
          const saved = meta.kpis[kpi.id] || {};
          return { ...kpi, entries,
            meaning: saved.meaning ?? kpi.meaning, measured: saved.measured ?? kpi.measured,
            notes: saved.notes || "", periodNotes: saved.periodNotes || {}, chart: saved.chart || null };
        }),
      })),
    }));
  }, [docs, meta, fy]);

  const visibleTabs = useMemo(() => tabs.filter((t) => t.id === activeTabId || !(meta.hiddenTabs || []).includes(t.id)), [tabs, meta.hiddenTabs, activeTabId]);

  useEffect(() => {
    if (!visibleTabs.length) return;
    if (!visibleTabs.some((t) => t.id === activeTabId)) setActiveTabId(visibleTabs[0].id);
  }, [visibleTabs, activeTabId]);

  const activeTab = visibleTabs.find((t) => t.id === activeTabId) || visibleTabs[0];
  const isKpiTableTab = activeTab?.id === "summary";

  const updateKpiMeta = (kpiId, patch) =>
    persistMeta({ ...meta, kpis: { ...meta.kpis, [kpiId]: { ...(meta.kpis[kpiId] || {}), ...patch } } });

  const allRows = useMemo(() => {
    if (!activeTab) return [];
    const rows = [];
    activeTab.categories.forEach((cat) => {
      (cat.kpis || []).forEach((kpi) => rows.push({
        kpi, categoryName: cat.name, tabName: activeTab.name,
        status: getStatus(kpi, period, fy), variance: getVariance(kpi, period, fy),
        values: periodValues(kpi, period, fy),
      }));
    });
    return rows;
  }, [activeTab, period, fy, docs, meta]); // eslint-disable-line

  const optionsFor = (key) => {
    const set = new Set();
    allRows.forEach((r) => {
      if (key === "category") set.add(r.categoryName);
      else if (key === "kpi") set.add(r.kpi.name);
      else if (key === "units") set.add(r.kpi.units);
      else if (key === "status") set.add(r.status.label);
    });
    return ["all", ...(key === "category" ? Array.from(set) : Array.from(set).sort())];
  };

  const rows = useMemo(() => {
    const list = allRows.filter((r) =>
      (filters.category === "all" || r.categoryName === filters.category) &&
      (filters.kpi === "all" || r.kpi.name === filters.kpi) &&
      (filters.units === "all" || r.kpi.units === filters.units) &&
      (filters.status === "all" || r.status.label === filters.status));

    const get = {
      category: (r) => r.categoryName, kpi: (r) => r.kpi.name,
      units: (r) => r.kpi.units,
      budget: (r) => Number(r.values.budget) || 0, actual: (r) => Number(r.values.actual) || 0,
      variance: (r) => Number(r.variance) || 0,
      status: (r) => ({ green: 0, amber: 1, red: 2, none: 3 }[r.status.key]),
    }[sortConfig.key];

    return [...list].sort((a, b) => {
      if (a.categoryName !== b.categoryName) return allRows.findIndex(row => row.categoryName === a.categoryName) - allRows.findIndex(row => row.categoryName === b.categoryName);
      if (!get) return 0;
      const av = get(a), bv = get(b);
      if (typeof av === "number" && typeof bv === "number") return sortConfig.direction === "asc" ? av - bv : bv - av;
      const cmp = String(av).localeCompare(String(bv));
      return sortConfig.direction === "asc" ? cmp : -cmp;
    });
  }, [allRows, filters, sortConfig]);

  const groupedRows = useMemo(() => {
    const groups = [];
    rows.forEach((r) => {
      const last = groups[groups.length - 1];
      if (last && last.name === r.categoryName) last.items.push(r);
      else groups.push({ name: r.categoryName, items: [r] });
    });
    return groups;
  }, [rows]);

  const visibleColumns = COLUMN_ORDER.filter((k) => visibility[k]);
  const totalWidth = visibleColumns.reduce((s, k) => s + widths[k], 0) + widths[ACTIONS_KEY];
  const activeFilterCount = Object.values(filters).filter((v) => v !== "all").length;

  const startResize = (e, key) => {
    e.preventDefault(); e.stopPropagation();
    const startX = e.clientX, startWidth = widths[key];
    resizing.current = key;
    const onMove = (ev) => setWidths((p) => ({ ...p, [key]: Math.max(80, startWidth + (ev.clientX - startX)) }));
    const onUp = () => {
      resizing.current = null;
      document.body.style.cursor = ""; document.body.style.userSelect = "";
      window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp);
    };
    document.body.style.cursor = "col-resize"; document.body.style.userSelect = "none";
    window.addEventListener("mousemove", onMove); window.addEventListener("mouseup", onUp);
  };

  const toggleSort = (key) => setSortConfig((p) => ({ key, direction: p.key === key && p.direction === "asc" ? "desc" : "asc" }));
  const clearFilters = () => { setFilters({ category: "all", kpi: "all", units: "all", status: "all" }); setSortConfig({ key: null, direction: "asc" }); };

  const exitInvestorView = () => {
    const origin = sessionStorage.getItem("viewOrigin");
    ["viewingSMEId","viewingSMEName","investorViewMode","viewOrigin"].forEach((k) => sessionStorage.removeItem(k));
    window.location.href = origin === "cmf" ? "/cmf-cohorts" : origin === "catalyst" ? "/catalyst/cohorts" : "/my-cohorts";
  };

  const thS = { padding: 0, background: T.header, borderBottom: `2px solid ${T.header}`,
    borderRight: "1px solid rgba(255,255,255,0.14)", position: "relative", verticalAlign: "top" };
  const tdS = { padding: "13px 14px", color: T.body, fontSize: "14px", overflow: "hidden", borderRight: `1px solid ${T.lineSoft}` };
  const iconBtn = (c) => ({ background: "none", border: "none", cursor: "pointer", padding: "5px", borderRadius: "6px", color: c, display: "inline-flex", alignItems: "center" });

  if (loading) {
    return <div style={{ padding: "80px", textAlign: "center", color: T.body, fontSize: "14px" }}>Loading people performance…</div>;
  }

  const panels = (activeTab?.categories || []).map((c) => c.panel).filter(Boolean);
  const userName = user?.displayName || user?.email || "User";

  return (
    <div style={{ minHeight: "100vh", padding: "28px", boxSizing: "border-box", background: T.bg, color: T.body }}>
      {isInvestorView && (
        <div style={{ background: T.panel, border: `1px solid ${T.line}`, borderLeft: `3px solid ${T.accent}`, padding: "13px 18px",
          borderRadius: "10px", marginBottom: "20px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <span style={{ display: "flex", alignItems: "center", gap: "10px", color: T.accent, fontWeight: 500, fontSize: "14px" }}>
            <Eye size={15} />
            {viewOrigin === "catalyst" ? "Catalyst view" : viewOrigin === "cmf" ? "Facilitator view" : "Investor view"}: {viewingSMEName}'s People Performance
          </span>
          <button onClick={exitInvestorView} style={btnGhost}><ArrowLeft size={13} /> Back</button>
        </div>
      )}

      {notification && (
        <div style={{ padding: "12px 16px", borderRadius: "10px", marginBottom: "16px", fontSize: "14px",
          display: "flex", alignItems: "center", justifyContent: "space-between",
          background: notification.type === "error" ? T.redBg : T.greenBg,
          border: `1px solid ${notification.type === "error" ? T.red : T.green}33`,
          color: notification.type === "error" ? T.red : T.green }}>
          <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {notification.type === "error" ? <XCircle size={14} /> : <CheckCircle2 size={14} />} {notification.message}
          </span>
          <button onClick={() => setNotification(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "inherit" }}><X size={14} /></button>
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px", flexWrap: "wrap", gap: "12px" }}>
        <h1 style={{ color: T.accent, fontSize: "27px", fontWeight: 650, margin: 0, letterSpacing: "-0.5px" }}>{activeTab?.id === "summary" ? "Overview" : activeTab?.name}</h1>
        <button onClick={() => setShowAbout((v) => !v)} style={btnQuiet}>
          {showAbout ? "See less" : "See more"} {showAbout ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
      </div>
      <p style={{ fontSize: "13.5px", color: T.body, margin: "0 0 20px", display: "flex", alignItems: "center", gap: "7px" }}>
        <Calendar size={13} /> Financial year {fyLabel(fy.startYear, fy.startMonth)} · {MONTHS[fy.startMonth]} → {MONTHS[(fy.startMonth + 11) % 12]}
      </p>

      {showAbout && (
        <div style={{ background: T.panel, border: `1px solid ${T.line}`, padding: "22px", borderRadius: "12px", marginBottom: "22px",
          display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "24px" }}>
          <div>
            <h3 style={{ color: T.accent, marginTop: 0, marginBottom: "10px", fontSize: "14.5px", fontWeight: 600 }}>What this dashboard does</h3>
            <ul style={{ color: T.body, fontSize: "13.5px", lineHeight: 1.75, margin: 0, paddingLeft: "18px" }}>
              <li>Tracks Target, Actual and Variance for every people KPI</li>
              {meta.legacyDateNotice && <li>{meta.legacyDateNotice}</li>}
              <li>Falls back to published benchmarks where you haven't set a target</li>
              <li>Keeps the registers — development, qualifications, workforce register, terminations, hires — alongside</li>
              <li>Raises actions straight into your governance meetings</li>
            </ul>
          </div>
          <div>
            <h3 style={{ color: T.accent, marginTop: 0, marginBottom: "10px", fontSize: "14.5px", fontWeight: 600 }}>What it doesn't do</h3>
            <ul style={{ color: T.body, fontSize: "13.5px", lineHeight: 1.75, margin: 0, paddingLeft: "18px" }}>
              <li>Payroll, leave or attendance processing</li>
              <li>Performance review administration</li>
              <li>Recruitment and onboarding workflows</li>
              <li>Demographic reporting — that sits under ESG Impact</li>
            </ul>
          </div>
        </div>
      )}

      

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "14px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          
          {isKpiTableTab && (
            <>
              <span style={{ fontSize: "12.5px", color: T.muted }}>{rows.length} of {allRows.length} KPIs</span>
              {activeFilterCount > 0 && (
                <button onClick={clearFilters} style={{ ...btnQuiet, padding: "3px 10px", fontSize: "12.5px", border: `1px solid ${T.lineStrong}`, borderRadius: "999px" }}>
                  Clear {activeFilterCount} filter{activeFilterCount > 1 ? "s" : ""}
                </button>
              )}
            </>
          )}
        </div>

        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
          {isKpiTableTab && (
            <div style={{ position: "relative" }}>
              <button onClick={() => setShowColumnMenu((v) => !v)} style={btnGhost}><Columns3 size={14} /> Columns</button>
              {showColumnMenu && (
                <>
                  <div onClick={() => setShowColumnMenu(false)} style={{ position: "fixed", inset: 0, zIndex: 400 }} />
                  <div style={{ position: "absolute", right: 0, top: "calc(100% + 6px)", width: "250px", background: T.bg,
                    border: `1px solid ${T.lineStrong}`, borderRadius: "10px", boxShadow: "0 12px 30px rgba(45,32,28,0.16)", padding: "8px", zIndex: 401 }}>
                    {COLUMN_ORDER.map((key) => {
                      const def = COLUMN_DEFS[key];
                      return (
                        <div key={key} onClick={() => def.hideable && setVisibility((p) => ({ ...p, [key]: !p[key] }))}
                          style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 9px", borderRadius: "7px",
                            cursor: def.hideable ? "pointer" : "not-allowed", opacity: def.hideable ? 1 : 0.5, fontSize: "13.5px", color: T.body }}>
                          {visibility[key] ? <CheckSquare size={14} color={T.accent} /> : <Square size={14} color={T.muted} />}
                          <span style={{ flex: 1 }}>{def.label}</span>
                        </div>
                      );
                    })}
                    <button onClick={() => setVisibility(Object.fromEntries(COLUMN_ORDER.map((k) => [k, true])))} 
                      style={{ ...btnGhost, width: "100%", justifyContent: "center", marginTop: "6px", fontSize: "12.5px", padding: "7px" }}>Show all</button>
                  </div>
                </>
              )}
            </div>
          )}
          {isKpiTableTab && !isInvestorView && activeTab?.categories.length > 1 && <button onClick={() => setOrderingTabId(activeTab.id)} style={btnGhost}><ArrowUpDown size={14} /> Order categories</button>}
          {isKpiTableTab && <button onClick={() => setShowSpreadsheet(true)} style={btnGhost}><FileSpreadsheet size={14} /> Spreadsheet</button>}
          <button onClick={() => { window.location.href = "/raps-actions"; }} style={btnGhost}>
            <ClipboardList size={14} /> People Performance <ExternalLink size={11} />
          </button>
          {!isInvestorView && <button onClick={() => setAddFlow("choose")} style={btnPrimary}><Plus size={14} /> Add Data/KPI</button>}
        </div>
      </div>

      {isKpiTableTab && <DateRangeControls fy={fy} onChange={range => { setDateRange(range); setPeriod("custom"); }} />}
      {isKpiTableTab && (
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "12px" }}>
          <div style={{ display: "inline-flex", background: T.raised, borderRadius: "10px", padding: "3px", flexWrap: "wrap" }}>
            {PERIODS.map((p) => {
              const on = p.key === period;
              return (
                <button key={p.key} disabled={p.key === "custom" && !dateRange} onClick={() => setPeriod(p.key)}
                  style={{ padding: "7px 13px", borderRadius: "8px", cursor: "pointer", fontSize: "13px",
                    fontWeight: 600, border: "none", fontFamily: "inherit",
                    background: on ? T.bg : "transparent", color: on ? T.accent : T.body,
                    boxShadow: on ? "0 1px 3px rgba(45,32,28,0.14)" : "none" }}>
                  {p.label}
                </button>
              );
            })}
          </div>

        </div>
      )}

      {allRows.length > 0 && isKpiTableTab && (
        <div style={{ border: `1px solid ${T.lineStrong}`, borderRadius: "12px", overflow: "hidden", background: T.bg, marginBottom: "22px" }}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ borderCollapse: "separate", borderSpacing: 0, width: totalWidth, minWidth: "100%", tableLayout: "fixed" }}>
              <thead>
                <tr>
                  {visibleColumns.map((key) => {
                    const def = COLUMN_DEFS[key];
                    const isOpen = openFilter === key;
                    const sorted = sortConfig.key === key;
                    const filtered = def.filter && filters[key] !== "all";
                    const align = def.align === "center" ? "center" : "flex-start";
                    const lines = columnLines(key, period);

                    return (
                      <th key={key} style={{ ...thS, width: widths[key] }}>
                        <div style={{ padding: "10px 12px 8px", display: "flex", flexDirection: "column", gap: "6px", alignItems: align }}>
                          <span style={{ display: "flex", alignItems: "flex-start", gap: "5px" }}>
                            <span style={{ display: "inline-flex", flexDirection: "column", alignItems: align, lineHeight: 1.3 }}>
                              {lines.map((l, i) => (
                                <span key={i} style={{ fontSize: "13px", fontWeight: 600, whiteSpace: "nowrap",
                                  color: i < lines.length - 1 ? "rgba(255,255,255,0.82)" : "#ffffff" }}>{l}</span>
                              ))}
                            </span>
                            <InfoTip text={def.tip} light />
                          </span>
                          <span style={{ display: "flex", alignItems: "center", gap: "2px" }}>
                            {def.sort && (
                              <button onClick={() => toggleSort(key)} title="Sort" style={iconBtn(sorted ? "#fff" : "rgba(255,255,255,0.6)")}>
                                {sorted ? (sortConfig.direction === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} />}
                              </button>
                            )}
                            {def.filter && (
                              <button onClick={() => setOpenFilter(isOpen ? null : key)} title="Filter"
                                style={{ ...iconBtn(filtered ? "#fff" : "rgba(255,255,255,0.6)"), background: filtered ? "rgba(255,255,255,0.16)" : "transparent" }}>
                                <SlidersHorizontal size={13} />
                              </button>
                            )}
                          </span>
                        </div>

                        {isOpen && def.filter && (
                          <div onMouseLeave={() => setOpenFilter(null)}
                            style={{ position: "absolute", top: "100%", left: 0, marginTop: "2px", background: T.bg,
                              border: `1px solid ${T.lineStrong}`, borderRadius: "10px", minWidth: "215px", maxHeight: "260px",
                              overflowY: "auto", zIndex: 600, boxShadow: "0 12px 30px rgba(45,32,28,0.18)", padding: "6px" }}>
                            {optionsFor(key).map((opt) => (
                              <div key={opt} onClick={() => { setFilters((p) => ({ ...p, [key]: opt })); setOpenFilter(null); }}
                                style={{ padding: "8px 10px", cursor: "pointer", fontSize: "13.5px", borderRadius: "7px",
                                  background: filters[key] === opt ? T.accentTint : "transparent",
                                  color: filters[key] === opt ? T.accent : T.body, fontWeight: filters[key] === opt ? 600 : 400 }}>
                                {opt === "all" ? `All ${def.label.toLowerCase()}s` : opt}
                              </div>
                            ))}
                          </div>
                        )}

                        <div onMouseDown={(e) => startResize(e, key)} title="Drag to resize"
                          style={{ position: "absolute", top: 0, right: 0, width: "6px", height: "100%", cursor: "col-resize", zIndex: 5 }} />
                      </th>
                    );
                  })}
                  <th style={{ ...thS, width: widths[ACTIONS_KEY], borderRight: "none" }}>
                    <div style={{ padding: "10px 12px 8px", display: "flex", flexDirection: "column", gap: "6px", alignItems: "center" }}>
                      <span style={{ display: "flex", alignItems: "flex-start", gap: "5px" }}>
                        <span style={{ fontSize: "13px", fontWeight: 600, color: "#ffffff", lineHeight: 1.3 }}>Actions</span>
                        <InfoTip light text="Trend chart, the all-timeframe analysis, add an action, notes, and delete for this KPI." />
                      </span>
                      <span style={{ height: "23px" }} />
                    </div>
                    <div onMouseDown={(e) => startResize(e, ACTIONS_KEY)}
                      style={{ position: "absolute", top: 0, right: 0, width: "6px", height: "100%", cursor: "col-resize", zIndex: 5 }} />
                  </th>
                </tr>
              </thead>

              <tbody>
                {groupedRows.length === 0 ? (
                  <tr><td colSpan={visibleColumns.length + 1} style={{ ...tdS, textAlign: "center", padding: "56px 16px", color: T.muted, borderRight: "none" }}>
                    No KPIs match the current filters.
                  </td></tr>
                ) : groupedRows.map((group) => group.items.map((row, idx) => {
                  const { kpi, categoryName, tabName, status, variance, values } = row;
                  const fav = varianceFavourable(kpi, variance);
                  const last = idx === group.items.length - 1;
                  const rowTd = { ...tdS, borderBottom: last ? `2px solid ${T.lineStrong}` : `1px solid ${T.lineSoft}` };
                  const cell = (key, content) => visibility[key] ? (
                    <td key={key} style={{ ...rowTd, width: widths[key],
                      textAlign: COLUMN_DEFS[key].align === "center" ? "center" : "left" }}>{content}</td>
                  ) : null;

                  return (
                    <tr key={kpi.id}>
                      {visibility.category && idx === 0 && (
                        <td rowSpan={group.items.length} style={{ ...tdS, width: widths.category, background: T.panel,
                          fontWeight: 700, color: T.accent, verticalAlign: "middle",
                          borderBottom: `2px solid ${T.lineStrong}`, borderRight: `1px solid ${T.lineStrong}`, fontSize: "13.5px" }}>
                          {group.name}
                        </td>
                      )}
                      {visibility.kpi && (
                        <td style={{ ...rowTd, width: widths.kpi }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                            <span style={{ fontWeight: 500, color: T.ink }}>{kpi.name}</span>
                            <button onClick={() => setInfoKpi(kpi)} style={iconBtn(T.muted)} title="What it means and how it is measured"><Eye size={14} /></button>
                            {kpi.notes && <StickyNote size={11} color={T.amber} />}
                          </div>
                        </td>
                      )}
                      {cell("units", <span style={{ color: T.body }}>{kpi.units}</span>)}
                      {cell("frequency", <span style={{ fontSize: 12, padding: "3px 10px", borderRadius: 999, background: T.raised, color: T.body }}>Monthly</span>)}
                      {cell("budget", <span style={{ color: T.body, fontVariantNumeric: "tabular-nums" }}>{fmtValue(values.budget, kpi, { bare: true })}</span>)}
                      {cell("actual", <span style={{ fontWeight: 700, color: T.ink, fontVariantNumeric: "tabular-nums" }}>{fmtValue(values.actual, kpi, { bare: true })}</span>)}
                      {cell("variance", variance === null || kpi.options
                        ? <span style={{ color: T.faint }}>—</span>
                        : <span style={{ fontWeight: 700, color: fav ? T.green : T.red, fontVariantNumeric: "tabular-nums" }}>
                            {fmtValue(variance, kpi, { signed: true, bare: true })}</span>)}
                      {cell("status", <span style={{ display: "inline-flex" }} title={status.label}><StatusIcon status={status} size={22} /></span>)}

                      <td style={{ ...rowTd, width: widths[ACTIONS_KEY], textAlign: "center", borderRight: "none" }}>
                        <div style={{ display: "flex", gap: "1px", justifyContent: "center", alignItems: "center" }}>
                          <button onClick={() => setChartKpi(kpi)} style={iconBtn(T.body)} title="Trend chart"><LineChartIcon size={16} /></button>
                          <button onClick={() => setAnalysisKpi(kpi)} style={iconBtn(T.body)} title="Summary analysis across all timeframes"><Lightbulb size={16} /></button>
                          {!isInvestorView && (
                            <button onClick={() => setActionKpi({ kpi, categoryName, tabName })} 
                              style={iconBtn(status.color)} title={`Add action (${status.label})`}><Plus size={16} /></button>
                          )}
                          <button onClick={() => setNotesKpi(kpi)} style={iconBtn(kpi.notes ? T.amber : T.body)} title="Notes"><StickyNote size={16} /></button>
                          {!isInvestorView && (
                            <button onClick={() => deleteKpi(kpi.id)} 
                              style={iconBtn(T.red)} title="Delete KPI"><Trash2 size={16} /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                }))}
              </tbody>
            </table>
          </div>

          <div style={{ padding: "11px 16px", borderTop: `1px solid ${T.lineStrong}`, background: T.panel, fontSize: "12px",
            color: T.body, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
            <span>{activeTab?.categories.length} categories · a "Benchmark" target is the published figure, not one you set</span>
            <span style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              <span style={{ display: "flex", alignItems: "center", gap: "5px" }}><CheckCircle2 size={13} color={T.green} /> On target</span>
              <span style={{ display: "flex", alignItems: "center", gap: "5px" }}><AlertTriangle size={13} color={T.amber} /> Needs attention</span>
              <span style={{ display: "flex", alignItems: "center", gap: "5px" }}><XCircle size={13} color={T.red} /> Critical</span>
            </span>
          </div>
        </div>
      )}

      {!isKpiTableTab && panels.includes("tracking") && (
        <div style={{ marginBottom: "20px" }}>
          <TrackingPanel docs={docs} readOnly={isInvestorView} onUpdate={handlePanelRowUpdate} />
        </div>
      )}

      {!isKpiTableTab && panels.includes("qualification") && (
        <div style={{ marginBottom: "20px" }}>
          <QualificationPanel docs={docs} readOnly={isInvestorView} onUpdate={handlePanelRowUpdate} />
        </div>
      )}

      {!isKpiTableTab && panels.includes("workforceRegister") && (
        <div style={{ marginBottom: "20px" }}>
          <WorkforceRegisterPanel docs={docs} readOnly={isInvestorView} onUpdate={handlePanelRowUpdate} />
        </div>
      )}

      {!isKpiTableTab && panels.includes("capacityLoad") && (
        <div style={{ marginBottom: "20px" }}>
          <CapacityLoadPanel docs={docs} fy={fy} readOnly={isInvestorView} onUpdate={handlePanelRowUpdate} />
        </div>
      )}

      {!isKpiTableTab && panels.includes("capacitySpan") && (
        <div style={{ marginBottom: "20px" }}>
          <CapacitySpanPanel docs={docs} fy={fy} readOnly={isInvestorView} onUpdate={handlePanelRowUpdate} />
        </div>
      )}

      {!isKpiTableTab && panels.includes("recordsTerm") && (
        <div style={{ marginBottom: "20px" }}>
          <RecordsTermPanel docs={docs} readOnly={isInvestorView} onUpdate={handlePanelRowUpdate} />
        </div>
      )}

      {!isKpiTableTab && panels.includes("recordsHire") && (
        <div style={{ marginBottom: "20px" }}>
          <RecordsHirePanel docs={docs} readOnly={isInvestorView} onUpdate={handlePanelRowUpdate} />
        </div>
      )}

      {infoKpi && <KpiInfoModal kpi={infoKpi} readOnly={isInvestorView} onClose={() => setInfoKpi(null)}
        onSave={(patch) => { updateKpiMeta(infoKpi.id, patch); setInfoKpi({ ...infoKpi, ...patch }); notify("success", "KPI details updated."); }} />}

      {chartKpi?.options && <CategoryTimelineModal kpi={chartKpi} period={period} fy={fy} onClose={() => setChartKpi(null)}/> }
      {chartKpi && !chartKpi.options && <TrendChartModal kpi={chartKpi} period={period} fy={fy} readOnly={isInvestorView} onClose={() => setChartKpi(null)}
        onSaveNote={(key, text) => {
          const notes = { ...(chartKpi.periodNotes || {}) };
          if (text.trim()) notes[key] = text.trim(); else delete notes[key];
          updateKpiMeta(chartKpi.id, { periodNotes: notes });
          setChartKpi({ ...chartKpi, periodNotes: notes });
        }}
        onSaveChart={(chart) => { updateKpiMeta(chartKpi.id, { chart }); setChartKpi({ ...chartKpi, chart }); }} />}

      {analysisKpi && <AnalysisModal kpi={analysisKpi} period={period} fy={fy} onClose={() => setAnalysisKpi(null)} />}

      {actionKpi && <AddActionModal kpi={actionKpi.kpi} period={period} fy={fy}
        categoryName={actionKpi.categoryName} tabName={actionKpi.tabName}
        userId={user?.uid} onClose={() => setActionKpi(null)}
        onSaved={(m) => notify("success", `Action added to "${m}" and Integrated Actions.`)} />}

      {notesKpi && <NotesModal kpi={notesKpi} readOnly={isInvestorView} onClose={() => setNotesKpi(null)}
        onSave={(notes) => { updateKpiMeta(notesKpi.id, { notes }); setNotesKpi({ ...notesKpi, notes }); }} />}

      {recordsMode && <RecordsModal mode={recordsMode} docs={docs} onClose={() => setRecordsMode(null)}
        onSave={async (src, payload) => { await saveRecords(src, payload); notify("success", "Records saved."); }} />}

      {isKpiTableTab && !isInvestorView && orderingTabId && <CategoryOrderModal key={orderingTabId}
        tab={tabs.find(tab => tab.id === orderingTabId)} onClose={() => setOrderingTabId(null)}
        onSave={async order => {
          const previous = liveMeta.current;
          try { await persistMeta({ ...previous, categoryOrder: { ...previous.categoryOrder, [orderingTabId]: order } }); notify("success", "Category order saved."); }
          catch (err) { setMeta(previous); throw err; }
        }} />}
      {showSpreadsheet && <SpreadsheetDownloadModal structure={visibleTabs.filter(tab => tab.id === "summary")} activeTabId={activeTabId}
        fy={fy} period={period} onClose={() => setShowSpreadsheet(false)} />}

      {manageTabs && (
        <Modal title="Manage Dashboard Tabs" subtitle="Show or hide a tab from the dashboard" icon={<Settings2 size={17} />}
          onClose={() => setManageTabs(false)} width={560}
          footer={<button onClick={() => setManageTabs(false)} style={btnPrimary}>Done</button>}>
          {tabs.map((t) => {
            const hidden = (meta.hiddenTabs || []).includes(t.id);
            const count = t.categories.flatMap((c) => c.kpis || []).length;
            return (
              <div key={t.id} style={{ ...cardS, marginBottom: "10px", opacity: hidden ? 0.6 : 1,
                display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                <div style={{ flex: 1, minWidth: "180px" }}>
                  <div style={{ fontSize: "14.5px", fontWeight: 600, color: T.accent }}>
                    {t.name} {hidden && <span style={{ fontSize: "11.5px", fontWeight: 500, color: T.muted }}>· hidden</span>}
                  </div>
                  <div style={{ fontSize: "12.5px", color: T.muted }}>{t.categories.length} categories · {count} KPIs</div>
                </div>
                <button 
                  onClick={() => persistMeta({ ...meta,
                    hiddenTabs: hidden ? (meta.hiddenTabs || []).filter((x) => x !== t.id) : [...(meta.hiddenTabs || []), t.id] })}
                  disabled={!hidden && visibleTabs.length <= 1}
                  style={{ ...btnGhost, padding: "7px 12px", fontSize: "12.5px", opacity: !hidden && visibleTabs.length <= 1 ? 0.4 : 1 }}>
                  {hidden ? <><Eye size={13} /> Show</> : <><EyeOff size={13} /> Hide</>}
                </button>
              </div>
            );
          })}
          <p style={{ fontSize: "12.5px", color: T.muted, marginTop: "10px", marginBottom: 0, display: "flex", alignItems: "flex-start", gap: "6px" }}>
            <Info size={12} style={{ marginTop: "2px", flexShrink: 0 }} />
            Sections are built in, so they hide rather than delete — the underlying people data is shared with the rest of the platform.
          </p>
        </Modal>
      )}

      {addFlow === "choose" && <AddChooser onClose={() => setAddFlow(null)} onPick={(k) => setAddFlow(k)} />}

      {addFlow === "data" && <AddDataWizard tabs={tabs} fy={fy} docs={docs} currentTabId={activeTabId}
        prefs={dataPrefs} onSavePrefs={savePrefs} onBack={() => setAddFlow("choose")} onClose={() => setAddFlow(null)}
        onSaveField={saveKpiField} onBatchSaveFields={batchSavePeopleKpiFields} onPullFinancials={pullFromFinancials} profileData={userProfile} />}

      {addFlow === "kpi" && <AddKpiWizard tabs={tabs} currentTabId={activeTabId}
        onBack={() => setAddFlow("choose")} onClose={() => setAddFlow(null)}
        onSave={async (kpi) => { await persistMeta({ ...meta, custom: [...(meta.custom || []), kpi] }); notify("success", "KPI created."); }} />}

      {showReport && <ReportGenerator 
        tabs={visibleTabs} 
        fy={fy} 
        docs={docs} 
        meta={meta}
        period={period}
        userId={user?.uid}
        userName={userName}
        onClose={() => setShowReport(false)} 
      />}
    </div>
  );
};

export default PeoplePerformance;
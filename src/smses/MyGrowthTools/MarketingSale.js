"use client";

import ChartPeriodFilters from './shared/ChartPeriodFilters';

import usePerformanceSection from "../../hooks/usePerformanceSection";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { Chart, Pie, Bar } from "react-chartjs-2";
import {
  doc, getDoc, setDoc, collection, query, where, getDocs,
  addDoc, deleteDoc, updateDoc,
} from "firebase/firestore";
import { auth, db } from "../../firebaseConfig";
import { onAuthStateChanged } from "firebase/auth";
import {
  Eye, LineChart as LineChartIcon, Lightbulb, Plus, StickyNote, X, Save, Pencil, Info,
  ArrowUpDown, ArrowUp, ArrowDown, ChevronDown, ChevronUp, ChevronRight, ChevronLeft,
  CheckCircle2, AlertTriangle, XCircle, ClipboardList, Download, RefreshCw, Columns3,
  ExternalLink, Square, CheckSquare, ArrowLeft, Calendar, SlidersHorizontal,
  Database, Sparkles, Sigma, Settings2, EyeOff, Palette, Check, Users, Trash2,
  TrendingUp, TrendingDown, Settings, FileText, FileSpreadsheet, Printer,
} from "lucide-react";
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, ArcElement, Title, Tooltip, Legend, Filler, BarController, LineController, ScatterController,
} from "chart.js";
import ChartDataLabels from "chartjs-plugin-datalabels";
import { getFunctions, httpsCallable } from "firebase/functions";
import { isTestEnvironment } from "./shared/csvUploadUtils";
import AiDataGenModal from "./shared/AiDataGenModal";
import { getProfileOwnerId } from "../../utils/profile-context";

import { useNgoAccount } from "../ngo/useNgoAccount";
import { ngoWord, ngoKpi, ngoField } from "../ngo/ngoWords";

/* NGO words (22 Dec 2026): NGOs see this page as Income and Fundraising. Set once per render by
   the page below; display only, so stored data and SMEs are unchanged. */
let NGO_VIEW = false;
const w = (text) => (NGO_VIEW ? ngoWord(text) : text);

ChartJS.register(
  CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, ArcElement, Title, Tooltip, Legend, Filler, BarController, LineController, ScatterController
);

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
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/* ─── Expanded period set (mirrors Financial/Operational/People) ───────── */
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

/* ─── Date helpers ────────────────────────────────────────────────────── */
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
  return [0, 1, 2, 3].map((q) => {
    const s = months.slice(q * 3, q * 3 + 3);
    return { key: `Q${q + 1}`, label: `Q${q + 1}`, range: `${s[0].label} – ${s[2].label}`, months: s, index: q };
  });
};
const currentMonthKey = () => {
  const d = new Date();
  return `M:${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const LOCALE = "en-US";
const trimNum = (n) => {
  if (!Number.isFinite(n)) return "";
  const abs = Math.abs(n), dp = abs >= 100 ? 0 : abs >= 10 ? 1 : 2;
  return Number(n.toFixed(dp)).toLocaleString(LOCALE, { maximumFractionDigits: dp });
};

const fmtValue = (raw, kpi, { signed = false, bare = false } = {}) => {
  if (raw === null || raw === undefined || raw === "") return "—";
  if (kpi?.options) {
    const found = kpi.options.find((o) => String(o.value) === String(Math.round(Number(raw))));
    return found ? found.label : "—";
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
  const suffix = !bare && kpi?.units && !["#", "%", "R"].includes(kpi.units) ? ` ${kpi.units}` : "";
  return `${sign}${trimNum(n)}${suffix}`;
};

const parseNum = (v) => { if (v === null || v === undefined || (typeof v === "string" && !v.trim())) return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const uid = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
const errText = (e) => String(e?.message ?? e ?? "Unknown error");
const fmtDMY = (d) => {
  if (!d) return "";
  const x = new Date(d);
  return Number.isNaN(x.getTime())
    ? ""
    : `${String(x.getDate()).padStart(2, "0")}/${String(x.getMonth() + 1).padStart(2, "0")}/${x.getFullYear()}`;
};
const rollUp = (values, mode) => {
  const nums = values.filter((v) => Number.isFinite(v));
  if (!nums.length) return null;
  const sum = nums.reduce((a, b) => a + b, 0);
  return mode === "sum" ? sum : sum / nums.length;
};
const mean = (arr) => {
  const n = arr.filter((v) => Number.isFinite(v));
  return n.length ? n.reduce((a, b) => a + b, 0) / n.length : null;
};

const S = {
  green: { key: "green", label: "On target", color: T.green, bg: T.greenBg },
  amber: { key: "amber", label: "Needs attention", color: T.amber, bg: T.amberBg },
  red: { key: "red", label: "Critical", color: T.red, bg: T.redBg },
  none: { key: "none", label: "No target", color: T.faint, bg: T.raised },
};

const statusFromPair = (kpi, budget, actual) => {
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

const InfoTip = ({ text, light = false }) => {
  const [rect, setRect] = useState(null);
  if (!text) return null;
  return (
    <span
      style={{ display: "inline-flex" }}
      onMouseEnter={(e) => setRect(e.currentTarget.getBoundingClientRect())}
      onMouseLeave={() => setRect(null)}
    >
      <Info size={13} strokeWidth={2} color={light ? "rgba(255,255,255,0.75)" : T.faint} style={{ cursor: "help" }} />
      {rect && typeof document !== "undefined" && createPortal(
        <div style={{
          position: "fixed", top: rect.bottom + 8,
          left: Math.min(Math.max(rect.left - 110, 12), window.innerWidth - 250),
          width: "236px", background: T.ink, color: "#fff", fontSize: "12.5px",
          padding: "10px 12px", borderRadius: "8px", lineHeight: 1.5, zIndex: 3000,
          pointerEvents: "none", fontWeight: 400, letterSpacing: "normal", textTransform: "none",
          boxShadow: "0 10px 30px rgba(45,32,28,0.3)",
        }}>{text}</div>, document.body)}
    </span>
  );
};

const btnBase = { minHeight: "40px", boxSizing: "border-box", justifyContent: "center", whiteSpace: "nowrap", lineHeight: 1.2,
  padding: "9px 16px", borderRadius: "8px", fontSize: "13.5px", fontWeight: 500,
  cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "7px", fontFamily: "inherit",
};
const btnPrimary = { ...btnBase, background: T.accent, color: "#fff", border: `1px solid ${T.accent}`, fontWeight: 600 };
const btnGhost = { ...btnBase, background: T.bg, color: T.body, border: `1px solid ${T.lineStrong}` };
const btnQuiet = { ...btnBase, background: "transparent", color: T.accent, border: "1px solid transparent" };

const inputS = {
  width: "100%", padding: "9px 11px", border: `1px solid ${T.lineStrong}`, borderRadius: "8px",
  fontSize: "13.5px", fontFamily: "inherit", boxSizing: "border-box",
  color: T.ink, background: T.bg, outline: "none",
};

const selectS = {
  ...inputS,
  cursor: "pointer",
  appearance: "none",
  WebkitAppearance: "none",
  MozAppearance: "none",
  paddingRight: "34px",
};

const Select = ({ value, onChange, children, style, disabled, ...rest }) => (
  <div style={{ position: "relative", width: "100%" }}>
    <select
      value={value}
      onChange={onChange}
      disabled={disabled}
      style={{
        ...selectS,
        background: disabled ? T.panel : T.bg,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.6 : 1,
        ...style,
      }}
      {...rest}
    >
      {children}
    </select>
    <ChevronDown
      size={15}
      color={T.muted}
      style={{
        position: "absolute", right: "11px", top: "50%",
        transform: "translateY(-50%)", pointerEvents: "none",
      }}
    />
  </div>
);

const labelS = { display: "block", fontSize: "12.5px", fontWeight: 600, color: T.accent, marginBottom: "5px" };
const cardS = { background: T.bg, border: `1px solid ${T.line}`, borderRadius: "10px", padding: "14px 16px" };
const panelTh = {
  padding: "9px 12px", fontSize: "11.5px", fontWeight: 700, color: "#fff",
  textTransform: "uppercase", letterSpacing: "0.5px", background: T.header, whiteSpace: "nowrap",
};

const Modal = ({ title, subtitle, icon, onClose, children, width = 640, footer }) => (
  <div onClick={onClose} style={{
    position: "fixed", inset: 0, background: "rgba(45,32,28,0.55)",
    display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1400, padding: "20px",
  }}>
    <div onClick={(e) => e.stopPropagation()} style={{
      background: T.bg, borderRadius: "14px", width: "100%", maxWidth: `${width}px`,
      maxHeight: "94vh", display: "flex", flexDirection: "column",
      boxShadow: "0 24px 60px rgba(45,32,28,0.28)",
    }}>
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "flex-start",
        padding: "18px 22px 14px", borderBottom: `1px solid ${T.line}`,
      }}>
        <div style={{ display: "flex", gap: "11px", alignItems: "flex-start" }}>
          {icon && <span style={{ marginTop: "2px", color: T.accent }}>{icon}</span>}
          <div>
            <h3 style={{ margin: 0, fontSize: "17px", color: T.accent, fontWeight: 600, letterSpacing: "-0.2px" }}>{title}</h3>
            {subtitle && <p style={{ margin: "3px 0 0", fontSize: "13px", color: T.body }}>{subtitle}</p>}
          </div>
        </div>
        <button onClick={onClose} style={{
          background: T.raised, border: "none", cursor: "pointer", color: T.body,
          width: 30, height: 30, borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <X size={15} />
        </button>
      </div>
      <div style={{ padding: "18px 22px", overflowY: "auto", flex: 1 }}>{children}</div>
      {footer && (
        <div style={{
          padding: "13px 22px", borderTop: `1px solid ${T.line}`, display: "flex",
          justifyContent: "flex-end", gap: "10px", alignItems: "center",
          background: T.panel, borderRadius: "0 0 14px 14px",
        }}>{footer}</div>
      )}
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
    <div style={{
      background: T.panel, border: `1px solid ${T.line}`, borderRadius: "8px",
      padding: "13px 15px", fontSize: mono ? "13px" : "14px", lineHeight: 1.65,
      color: v ? T.body : T.faint, fontStyle: v ? "normal" : "italic",
      whiteSpace: "pre-wrap",
      fontFamily: mono && v ? "ui-monospace, SFMono-Regular, Menlo, monospace" : "inherit",
    }}>{v || empty}</div>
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
        {[
          `Units: ${kpi.units}`,
          DIRECTIONS.find((d) => d.value === kpi.direction)?.label,
          kpi.aggregate === "avg" ? "AVERAGE across periods" : "SUM across periods",
          kpi.benchmark !== null ? `Benchmark: ${fmtValue(kpi.benchmark, kpi)}` : null,
          kpi.source ? `Source: ${kpi.source}` : null,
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

const COLUMN_DEFS = {
  category: { label: "Category", width: 178, tip: "The category this KPI sits under.", filter: true, sort: true, hideable: true },
  kpi: { label: "KPI", width: 288, tip: "The metric being tracked. Click the eye to see what it means and how it is measured.", filter: true, sort: true, hideable: false },
  units: { label: "Units", width: 90, align: "center", tip: "The unit every figure in this row is expressed in.", filter: true, sort: true, hideable: true },
  frequency: { label: "Frequency", width: 110, align: "center", tip: "Marketing KPI figures are captured monthly.", hideable: true },
  budget: { label: "Target", width: 132, align: "center", tip: "Your captured target, or the recommended benchmark where none is set.", sort: true, hideable: true },
  actual: { label: "Actual", width: 132, align: "center", tip: "What was recorded for the selected period.", sort: true, hideable: true },
  variance: { label: "Variance", width: 132, align: "center", tip: "Actual minus Target. Green means favourable for this KPI's direction.", sort: true, hideable: true },
  status: { label: "Status", width: 104, align: "center", tip: "Green: on target. Amber: needs attention. Red: well outside target.", filter: true, sort: true, hideable: true },
};
const COLUMN_ORDER = Object.keys(COLUMN_DEFS);
const ACTIONS_KEY = "__actions__";
const columnLines = (key, period) =>
  ["budget", "actual", "variance"].includes(key) ? [PERIOD_PREFIX[period], COLUMN_DEFS[key].label] : [COLUMN_DEFS[key].label];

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
      <button onClick={() => setOpen(!open)} style={{
        background: "none", border: "none", cursor: "pointer", padding: "2px",
        color: value && value !== "All" ? "#fff" : "rgba(255,255,255,0.5)",
        display: "inline-flex", alignItems: "center",
      }}><SlidersHorizontal size={13} /></button>
      {open && (
        <div style={{
          position: "absolute", top: "100%", right: 0, marginTop: "4px", background: T.bg,
          border: `1px solid ${T.lineStrong}`, borderRadius: "8px",
          boxShadow: "0 8px 20px rgba(0,0,0,0.15)", zIndex: 100,
          minWidth: "150px", maxHeight: "200px", overflowY: "auto",
        }}>
          {options.map((opt) => (
            <div key={opt} onClick={() => { onChange(opt); setOpen(false); onClose?.(); }}
              style={{
                padding: "8px 14px", cursor: "pointer", fontSize: "13px", color: T.body,
                background: value === opt ? T.accentTint : "transparent",
                borderBottom: `1px solid ${T.lineSoft}`,
              }}>{opt}</div>
          ))}
        </div>
      )}
    </div>
  );
};

const K = (o) => ({
  id: o.id, name: o.name, units: o.units,
  direction: o.direction || "higher", aggregate: o.aggregate || "avg",
  meaning: o.meaning, measured: o.measured,
  actual: o.actual, budget: o.budget || (() => null),
  benchmark: o.benchmark ?? null, options: o.options || null,
  field: o.field || null, source: o.source || null,
});

const TAB_DEFS = [
  {
    id: "summary",
    name: "Marketing & Sales Performance Summary",
    categories: [
      { name: "Pipeline Sufficiency", kpis: [
        K({ id: "totalPipelineValue", name: "Total Pipeline Value", units: "R", direction: "higher", aggregate: "sum", benchmark: 1000000,
          meaning: "The total value of all opportunities in your pipeline.",
          measured: "=SUM(Rev Potential) for all active opportunities",
          source: "Captured from pipeline records",
          field: { src: "pipeline", a: ["pipelineData", "pipelineValue", "actual"], b: ["pipelineData", "pipelineValue", "budget"] } }),
        K({ id: "riskAdjustedValue", name: "Risk Adjusted Value", units: "R", direction: "higher", aggregate: "sum", benchmark: 500000,
          meaning: "The value of opportunities weighted by their probability of closing.",
          measured: "=SUM(Rev Potential × Probability %) for all active opportunities",
          source: "Captured from pipeline records",
          field: { src: "pipeline", a: ["pipelineData", "riskValue", "actual"], b: ["pipelineData", "riskValue", "budget"] } }),
        K({ id: "pipelineCoverage", name: "Pipeline Coverage", units: "%", direction: "higher", aggregate: "avg", benchmark: 200,
          meaning: "The ratio of risk-adjusted pipeline value to target revenue.",
          measured: "=Risk Adjusted Value ÷ Target Revenue × 100%",
          source: "Calculated from pipeline data",
          field: { src: "pipeline", a: ["pipelineData", "coverage", "actual"], b: ["pipelineData", "coverage", "budget"] } }),
        K({ id: "newLeads", name: "New Leads", units: "#", direction: "higher", aggregate: "sum", benchmark: 50,
          meaning: "The number of new leads added to the pipeline in the period.",
          measured: "=COUNT of new records in the period",
          source: "Captured from pipeline records",
          field: { src: "pipeline", a: ["pipelineData", "newLeads", "actual"], b: ["pipelineData", "newLeads", "budget"] } }),
        K({ id: "conversionRate", name: "Conversion Rate", units: "%", direction: "higher", aggregate: "avg", benchmark: 30,
          meaning: "The percentage of opportunities that convert to closed deals.",
          measured: "=Converted Opportunities ÷ Total Opportunities × 100%",
          source: "Calculated from pipeline data",
          field: { src: "pipeline", a: ["pipelineData", "conversionRate", "actual"], b: ["pipelineData", "conversionRate", "budget"] } }),
        K({ id: "salesVelocity", name: "Sales Velocity", units: "days", direction: "lower", aggregate: "avg", benchmark: 30,
          meaning: "The average number of days from lead creation to close.",
          measured: "=AVERAGE(Days between Created At and Signed Date)",
          source: "Calculated from pipeline records",
          field: { src: "pipeline", a: ["pipelineData", "salesVelocity", "actual"], b: ["pipelineData", "salesVelocity", "budget"] } }),
      ]},
      { name: "Revenue Concentration", kpis: [
        K({ id: "totalMarketingSpend", name: "Total Marketing Spend", units: "R", direction: "lower", aggregate: "sum", benchmark: 100000,
          meaning: "The total amount spent on marketing across all channels.",
          measured: "=SUM of all channel marketing spend",
          source: "Captured from marketing data",
          field: { src: "concentration", a: ["concentrationData", "totalSpend", "actual"], b: ["concentrationData", "totalSpend", "budget"] } }),
        K({ id: "overallROI", name: "Overall ROI", units: "%", direction: "higher", aggregate: "avg", benchmark: 200,
          meaning: "The return on investment from marketing activities.",
          measured: "=(Total Revenue - Total Spend) ÷ Total Spend × 100%",
          source: "Calculated from marketing data",
          field: { src: "concentration", a: ["concentrationData", "totalROI", "actual"], b: ["concentrationData", "totalROI", "budget"] } }),
      ]},
      { name: "Demand Sustainability", kpis: [
        K({ id: "repeatCustomerRate", name: "Repeat Customer Rate", units: "%", direction: "higher", aggregate: "avg", benchmark: 40,
          meaning: "The percentage of customers who make repeat purchases.",
          measured: "=Repeat Customers ÷ Total Customers × 100%",
          source: "Captured from customer data",
          field: { src: "sustainability", a: ["sustainabilityData", "repeatRate", "actual"], b: ["sustainabilityData", "repeatRate", "budget"] } }),
        K({ id: "netRetention", name: "Net Retention", units: "%", direction: "higher", aggregate: "avg", benchmark: 30,
          meaning: "The net customer retention rate (repeat rate minus churn rate).",
          measured: "=Repeat Customer Rate - Churn Rate",
          source: "Calculated from customer data",
          field: { src: "sustainability", a: ["sustainabilityData", "netRetention", "actual"], b: ["sustainabilityData", "netRetention", "budget"] } }),
        K({ id: "campaignROI", name: "Campaign ROI", units: "%", direction: "higher", aggregate: "avg", benchmark: 150,
          meaning: "The return on investment from marketing campaigns.",
          measured: "=(Campaign Revenue - Campaign Cost) ÷ Campaign Cost × 100%",
          source: "Calculated from campaign data",
          field: { src: "sustainability", a: ["sustainabilityData", "campaignROI", "actual"], b: ["sustainabilityData", "campaignROI", "budget"] } }),
      ]},
    ],
  },
  { id: "revenue-concentration", name: "Revenue Concentration", categories: [
    { name: "Top 3 Concentration", panel: "top3", kpis: [], dataEditable: true },
    { name: "Channel Performance", panel: "channelPerf", kpis: [], dataEditable: true },
    { name: "Concentration Risk Analysis", panel: "riskAnalysis", kpis: [], dataEditable: true },
  ]},
  { id: "demand-sustainability", name: "Demand Sustainability", categories: [
    { name: "Campaign Performance", panel: "campaignPerf", kpis: [], dataEditable: true },
  ]},
  { id: "pipeline-visibility", name: "Pipeline Visibility", categories: [
    { name: "Tier Category", panel: "pipelineTable", kpis: [] },
  ]},
];

const DOC = {
  pipeline: "_pipelineData",
  concentration: "_concentrationData",
  sustainability: "_sustainabilityData",
};

const atPath = (obj, path) => path.reduce((o, k) => (o == null ? undefined : o[k]), obj);
const numAt = (docs, src, path, mi) => {
  const arr = atPath(docs[src], path);
  if (!Array.isArray(arr)) return null;
  const n = parseFloat(arr[mi]);
  return Number.isFinite(n) ? n : null;
};

const buildContext = (docs, mi) => ({
  pipelineValue: numAt(docs, "pipeline", ["pipelineData", "pipelineValue", "actual"], mi),
  pipelineBudget: numAt(docs, "pipeline", ["pipelineData", "pipelineValue", "budget"], mi),
  riskValue: numAt(docs, "pipeline", ["pipelineData", "riskValue", "actual"], mi),
  riskBudget: numAt(docs, "pipeline", ["pipelineData", "riskValue", "budget"], mi),
  coverage: numAt(docs, "pipeline", ["pipelineData", "coverage", "actual"], mi),
  coverageBudget: numAt(docs, "pipeline", ["pipelineData", "coverage", "budget"], mi),
  newLeads: numAt(docs, "pipeline", ["pipelineData", "newLeads", "actual"], mi),
  newLeadsBudget: numAt(docs, "pipeline", ["pipelineData", "newLeads", "budget"], mi),
  conversionRate: numAt(docs, "pipeline", ["pipelineData", "conversionRate", "actual"], mi),
  conversionBudget: numAt(docs, "pipeline", ["pipelineData", "conversionRate", "budget"], mi),
  salesVelocity: numAt(docs, "pipeline", ["pipelineData", "salesVelocity", "actual"], mi),
  velocityBudget: numAt(docs, "pipeline", ["pipelineData", "salesVelocity", "budget"], mi),
  totalSpend: numAt(docs, "concentration", ["concentrationData", "totalSpend", "actual"], mi),
  spendBudget: numAt(docs, "concentration", ["concentrationData", "totalSpend", "budget"], mi),
  totalROI: numAt(docs, "concentration", ["concentrationData", "totalROI", "actual"], mi),
  roiBudget: numAt(docs, "concentration", ["concentrationData", "totalROI", "budget"], mi),
  repeatRate: numAt(docs, "sustainability", ["sustainabilityData", "repeatRate", "actual"], mi),
  repeatBudget: numAt(docs, "sustainability", ["sustainabilityData", "repeatRate", "budget"], mi),
  netRetention: numAt(docs, "sustainability", ["sustainabilityData", "netRetention", "actual"], mi),
  netRetentionBudget: numAt(docs, "sustainability", ["sustainabilityData", "netRetention", "budget"], mi),
  campaignROI: numAt(docs, "sustainability", ["sustainabilityData", "campaignROI", "actual"], mi),
  campaignROIBudget: numAt(docs, "sustainability", ["sustainabilityData", "campaignROI", "budget"], mi),
});

const monthEntry = (kpi, year, mi) =>
  kpi.entries?.[`M:${year}-${String(mi + 1).padStart(2, "0")}`] || { actual: null, budget: null };

/* ─── Period resolution — mirrors the other modules ────────────────────── */
const resolveMonth = (kpi, year, month) => monthEntry(kpi, year, month);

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
  const { budget, actual } = periodValues(kpi, period, fy);
  const b = parseNum(budget), a = parseNum(actual);
  return Number.isFinite(b) && Number.isFinite(a) ? a - b : null;
};

/* ─── Split rows for report / CSV ─────────────────────────────────────── */
const buildSplitRows = (kpi, fy) => ({ title: "Monthly split", rows: rangeRows(kpi, ...periodWindow(fy.period || "this_year", fy)) });

const SPREADSHEET_HEADERS=["Section","Category","KPI","Units","Period","Target","Actual","Frequency","Variance","Variance %"];
const spreadsheetSheets = ({tabs,selectedTabs,fy,period},blank=false) => tabs.filter(c=>selectedTabs[c.id]).map(c=>({name:c.name,rows:[SPREADSHEET_HEADERS,...c.categories.flatMap(sub=>(sub.kpis || []).flatMap(k=>rangeRows(k,...periodWindow(period,fy)).map(r=>[c.name,sub.name,k.name,k.units,r.key,blank?null:r.budget,blank?null:r.actual,(k.frequency || "Monthly"),blank||!Number.isFinite(r.actual)||!Number.isFinite(r.budget)?null:r.actual-r.budget,blank||!Number.isFinite(r.actual)||!Number.isFinite(r.budget)||r.budget===0?null:(r.actual-r.budget)/Math.abs(r.budget)])))]}));
const csvEscape = value => {let s=String(value??"");if(typeof value!=="number" && /^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
const spreadsheetCsv = sheets => "\uFEFF"+[SPREADSHEET_HEADERS,...sheets.flatMap(s=>s.rows.slice(1))].map(r=>r.map(csvEscape).join(",")).join("\r\n");
const downloadBlob = (text,name) => {const url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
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
      if (ri > 0 && (ci === 8 || ci === 9)) {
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
      if (format === "csv") downloadBlob(spreadsheetCsv(sheets), `marketing-sales-data-${blank ? "template" : "current"}.csv`);
      else {
        const url = URL.createObjectURL(spreadsheetWorkbook(sheets)), link = document.createElement("a");
        link.href = url; link.download = `marketing-sales-data-${blank ? "template" : "current"}.xlsx`;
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


const MarketingReportGenerator = ({
  tabs, fy, period, onClose, userId, userName, pipelineRecords,
  docs = {}, getStatusFn, periodValuesFn, getVarianceFn, statusFromPairFn,
  trimNumFn, fmtValueFn, fyLabelFn,
}) => {
  const [selectedTabs, setSelectedTabs] = useState(() => Object.fromEntries(tabs.map((t) => [t.id, true])));
  const [includeSummary, setIncludeSummary] = useState(true);
  const [includeCharts, setIncludeCharts] = useState(true);
  const [includeBreakdown, setIncludeBreakdown] = useState(true);
  const [includeAnalysis, setIncludeAnalysis] = useState(true);
  const [includePipeline, setIncludePipeline] = useState(true);
  const [includeConcentration, setIncludeConcentration] = useState(true);
  const [includeCampaigns, setIncludeCampaigns] = useState(true);
  const [includeActions, setIncludeActions] = useState(true);
  const [periodForReport, setPeriodForReport] = useState(period);
  const [generating, setGenerating] = useState(false);
  const [reportTitle, setReportTitle] = useState(`${NGO_VIEW ? "Income and Fundraising" : "Marketing & Sales"} Report - ${new Date().toLocaleDateString()}`);

  const [actions, setActions] = useState([]);
  const [loadingActions, setLoadingActions] = useState(true);

  useEffect(() => {
    const loadActions = async () => {
      if (!userId) { setLoadingActions(false); return; }
      try {
        const snap = await getDoc(doc(db, "governanceCalendar", userId));
        if (snap.exists()) {
          const meetings = snap.data().meetings || [];
          const allActions = meetings.flatMap(m => (m.actions || []).map(a => ({ ...a, meetingTitle: m.title })));
          setActions(allActions);
        }
      } catch (err) { console.error("Failed to load actions:", err); }
      finally { setLoadingActions(false); }
    };
    loadActions();
  }, [userId]);

  const getStatusLocal = (kpi, p, f) => getStatusFn(kpi, p, f);
  const periodValuesLocal = (kpi, p, f) => periodValuesFn(kpi, p, f);
  const getVarianceLocal = (kpi, p, f) => getVarianceFn(kpi, p, f);
  const trimNumLocal = (n) => trimNumFn(n);
  const fmtValueLocal = (raw, kpi, options) => fmtValueFn(raw, kpi, options);
  const fyLabelLocal = (sy, sm) => fyLabelFn(sy, sm);

  const buildBreakdown = useCallback((kpi) => {
    const months = fyMonths(fy.startYear, fy.startMonth);
    const rows = months.map((m) => {
      const entry = kpi.entries?.[m.key] || {};
      const a = parseNum(entry.actual);
      const b = parseNum(entry.budget);
      const v = Number.isFinite(a) && Number.isFinite(b) ? a - b : null;
      return { label: m.long, actual: a, budget: b, variance: v };
    });
    const anyData = rows.some((r) => r.actual !== null || r.budget !== null);
    return anyData ? rows : [];
  }, [fy]);

  const generateReport = async () => {
    setGenerating(true);
    const reportData = {
      title: reportTitle,
      generated: new Date().toISOString(),
      period: PERIOD_LABEL[periodForReport],
      financialYear: fyLabelLocal(fy.startYear, fy.startMonth),
      userName: userName || "User",
      sections: [], summary: null, actions: [],
      pipeline: null, concentration: null, campaigns: null,
    };

    const selectedTabList = tabs.filter(t => selectedTabs[t.id]);

    if (includeSummary) {
      const allKpis = selectedTabList.flatMap(t => t.categories.flatMap(c => c.kpis || []));
      const statusCounts = { green: 0, amber: 0, red: 0, none: 0 };
      allKpis.forEach(k => {
        const s = getStatusLocal(k, periodForReport, fy);
        statusCounts[s.key] = (statusCounts[s.key] || 0) + 1;
      });
      reportData.summary = { totalKpis: allKpis.length, statusCounts, tabs: selectedTabList.map(t => t.name) };
    }

    selectedTabList.forEach(tab => {
      const section = { name: tab.name, categories: [] };
      tab.categories.forEach(cat => {
        const catData = { name: cat.name, kpis: [], isPanel: !!cat.panel };
        if (cat.panel) return;
        (cat.kpis || []).forEach(k => {
          const v = periodValuesLocal(k, periodForReport, fy);
          const status = getStatusLocal(k, periodForReport, fy);
          const variance = getVarianceLocal(k, periodForReport, fy);
          const split = buildSplitRows(k, { ...fy, period: periodForReport });
          catData.kpis.push({
            id: k.id, name: k.name, units: k.units, direction: k.direction, options: k.options, aggregate: k.aggregate,
            meaning: k.meaning, measured: k.measured,
            actual: v.actual, budget: v.budget, variance: variance,
            status: status.label, statusKey: status.key,
            benchmark: k.benchmark, notes: k.notes || "", source: k.source || "",
            splitTitle: split.title, splitRows: split.rows,
          });
        });
        section.categories.push(catData);
      });
      reportData.sections.push(section);
    });

    if (includePipeline && pipelineRecords && pipelineRecords.length) {
      reportData.pipeline = pipelineRecords.map(r => ({
        tier: r.tier || "", accountWebsite: r.accountWebsite || "", sector: r.sector || "",
        revPotential: r.revPotential || 0, probability: r.probability || 0,
        nextCta: r.nextCta || "", byWhen: r.byWhen || "", keyContact: r.keyContact || "", notes: r.notes || "",
      }));
    }
    // These panels have no dated transaction schema: explicitly report a current snapshot.
    if (includeConcentration && docs.concentration?.top3) reportData.concentration = docs.concentration.top3;
    if (includeCampaigns && Array.isArray(docs.sustainability?.campaignPerf)) reportData.campaigns = docs.sustainability.campaignPerf;
    if (includeActions) {
      const marketingActions = actions.filter(a =>
        a.sourceModule === "Marketing & Sales" || a.category === "Marketing & Sales" || a.sourceCategory?.includes("Marketing")
      );
      reportData.actions = marketingActions.map(a => ({
        title: a.title, description: a.description, status: a.status, dueDate: a.dueDate,
        assignedTo: a.assignedTo, category: a.category, sourceKpi: a.sourceKpi, meetingTitle: a.meetingTitle,
      }));
    }

    const htmlContent = generateWordHTML(reportData, includeCharts, includeAnalysis, includeBreakdown);
    const blob = new Blob([htmlContent], { type: "application/msword;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${reportTitle.replace(/[^a-zA-Z0-9]/g, "_")}.doc`;
    document.body.appendChild(link); link.click(); document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setGenerating(false);
    onClose();
  };

  const generateWordHTML = (data, includeCharts, includeAnalysis, includeBreakdown) => {
    const statusColor = (key) => key === "green" ? "#166534" : key === "amber" ? "#92400e" : key === "red" ? "#991b1b" : "#6b5b55";
    const statusBg = (key) => key === "green" ? "#f0fdf4" : key === "amber" ? "#fffbeb" : key === "red" ? "#fef2f2" : "#f2eeec";

    const fmtVal = (v, units) => {
      if (v === null || v === undefined || v === "") return "—";
      if (units === "%") return `${trimNumLocal(Number(v))}%`;
      if (units === "R") {
        const n = Number(v);
        if (Math.abs(n) >= 1_000_000) return `R ${(n / 1_000_000).toFixed(1)}m`;
        if (Math.abs(n) >= 1_000) return `R ${(n / 1_000).toFixed(1)}k`;
        return `R ${n.toFixed(0)}`;
      }
      if (units && !["#", "%", "R"].includes(units)) return `${trimNumLocal(Number(v))} ${units}`;
      return trimNumLocal(Number(v));
    };

    const isFav = (k, v) => {
      if (v === null) return null;
      if (k?.direction === "match") return Math.abs(v) < 0.001;
      return k?.direction === "higher" ? v >= 0 : v <= 0;
    };

    const kpiRows = (kpis) => {
      if (!kpis.length) return "";
      let html = `<table style="width:100%; border-collapse:collapse; font-size:10pt; margin:8px 0;">
        <thead><tr style="background:#33231e; color:#fff;">
          <th style="padding:6px 10px; text-align:left; border:1px solid #ddd;">KPI</th>
          <th style="padding:6px 10px; text-align:center; border:1px solid #ddd;">Units</th>
          <th style="padding:6px 10px; text-align:center; border:1px solid #ddd;">Target</th>
          <th style="padding:6px 10px; text-align:center; border:1px solid #ddd;">Actual</th>
          <th style="padding:6px 10px; text-align:center; border:1px solid #ddd;">Variance</th>
          <th style="padding:6px 10px; text-align:center; border:1px solid #ddd;">Status</th>
        </tr></thead><tbody>`;
      kpis.forEach((k, i) => {
        const bg = i % 2 === 0 ? "#ffffff" : "#faf8f7";
        const fav = isFav(k, k.variance);
        html += `<tr style="background:${bg};">
          <td style="padding:6px 10px; border:1px solid #ddd; font-weight:500;">${k.name}</td>
          <td style="padding:6px 10px; border:1px solid #ddd; text-align:center;">${k.units}</td>
          <td style="padding:6px 10px; border:1px solid #ddd; text-align:center;">${fmtVal(k.budget, k.units)}</td>
          <td style="padding:6px 10px; border:1px solid #ddd; text-align:center; font-weight:600;">${fmtVal(k.actual, k.units)}</td>
          <td style="padding:6px 10px; border:1px solid #ddd; text-align:center; color:${fav === null ? '#6b5b55' : fav ? '#166534' : '#991b1b'};">${k.variance !== null ? fmtVal(k.variance, k.units) : "—"}</td>
          <td style="padding:6px 10px; border:1px solid #ddd; text-align:center;">
            <span style="background:${statusBg(k.statusKey)}; color:${statusColor(k.statusKey)}; padding:2px 12px; border-radius:12px; font-weight:600; font-size:9pt;">${k.status}</span>
          </td></tr>`;
      });
      html += `</tbody></table>`;
      return html;
    };

    /* Split table with running totals */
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
        const variance = Number.isFinite(a) && Number.isFinite(b) ? a - b : null;
        if (Number.isFinite(b)) { totalBudget += b; hasBudget = true; }
        if (Number.isFinite(a)) { totalActual += a; hasActual = true; }
        const fav = isFav(kpi, variance);
        html += `<tr style="background:${bg};">
          <td style="padding:4px 8px; border:1px solid #ddd;">${row.label}</td>
          <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${fmtVal(row.budget, kpi.units)}</td>
          <td style="padding:4px 8px; border:1px solid #ddd; text-align:center; font-weight:600;">${fmtVal(row.actual, kpi.units)}</td>
          <td style="padding:4px 8px; border:1px solid #ddd; text-align:center; color:${fav === null ? '#6b5b55' : fav ? '#166534' : '#991b1b'};">${variance !== null ? fmtVal(variance, kpi.units) : "—"}</td>
        </tr>`;
      });
      totalBudget = parseNum(kpi.budget); totalActual = parseNum(kpi.actual);
      hasBudget = Number.isFinite(totalBudget); hasActual = Number.isFinite(totalActual);
      const totalVar = !kpi.options && hasBudget && hasActual ? totalActual - totalBudget : null;
      const totalFav = isFav(kpi, totalVar);
      html += `<tr style="background:#f4efec; font-weight:700;">
        <td style="padding:4px 8px; border:1px solid #ddd;">Total</td>
        <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${hasBudget ? fmtVal(totalBudget, kpi.units) : "—"}</td>
        <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${hasActual ? fmtVal(totalActual, kpi.units) : "—"}</td>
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

    let sectionsHtml = "";
    data.sections.forEach(section => {
      sectionsHtml += `<h2 style="color:#372C27; border-bottom:2px solid #ded8d4; padding-bottom:6px; margin-top:24px;">${section.name}</h2>`;
      section.categories.forEach(cat => {
        if (cat.kpis.length) {
          sectionsHtml += `<h3 style="color:#372C27; font-size:12pt; margin:12px 0 6px;">${cat.name}</h3>
            ${kpiRows(cat.kpis)}
            ${includeBreakdown ? breakdownTables(cat.kpis) : ""}`;
        }
      });
    });

    let pipelineHtml = "";
    if (data.pipeline && data.pipeline.length) {
      let pipeRows = "";
      data.pipeline.slice(0, 20).forEach((item, i) => {
        const bg = i % 2 === 0 ? "#ffffff" : "#faf8f7";
        pipeRows += `<tr style="background:${bg};">
          <td style="padding:4px 8px; border:1px solid #ddd;">${item.tier || "—"}</td>
          <td style="padding:4px 8px; border:1px solid #ddd;">${item.accountWebsite || "—"}</td>
          <td style="padding:4px 8px; border:1px solid #ddd;">${item.sector || "—"}</td>
          <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${item.revPotential ? fmtVal(item.revPotential, "R") : "—"}</td>
          <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${item.probability || 0}%</td>
          <td style="padding:4px 8px; border:1px solid #ddd;">${item.nextCta || "—"}</td>
        </tr>`;
      });
      pipelineHtml = `<h2 style="color:#372C27; border-bottom:2px solid #ded8d4; padding-bottom:6px; margin-top:24px;">Pipeline Visibility</h2>
        <p style="font-size:10pt; color:#6b5b55;">${data.pipeline.length} opportunities in pipeline</p>
        <table style="width:100%; border-collapse:collapse; font-size:9pt; margin:8px 0;">
          <thead><tr style="background:#33231e; color:#fff;">
            <th style="padding:4px 8px; border:1px solid #ddd; text-align:left;">Tier</th>
            <th style="padding:4px 8px; border:1px solid #ddd; text-align:left;">Account</th>
            <th style="padding:4px 8px; border:1px solid #ddd; text-align:left;">Sector</th>
            <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">Rev Potential</th>
            <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">Probability</th>
            <th style="padding:4px 8px; border:1px solid #ddd; text-align:left;">Next CTA</th>
          </tr></thead><tbody>${pipeRows}</tbody></table>`;
    }

    let concentrationHtml = "";
    if (data.concentration) {
      const c = data.concentration;
      const buildTable = (items, nameLabel, title) => {
        let rows = "";
        items.forEach((item, i) => {
          const bg = i % 2 === 0 ? "#ffffff" : "#faf8f7";
          rows += `<tr style="background:${bg};">
            <td style="padding:4px 8px; border:1px solid #ddd;">${item.name}</td>
            <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${fmtVal(item.revenue, "R")}</td>
            <td style="padding:4px 8px; border:1px solid #ddd; text-align:center; font-weight:600;">${item.percentage}%</td>
          </tr>`;
        });
        return `<div>
          <h4 style="color:#372C27; font-size:11pt; margin:8px 0;">${title}</h4>
          <table style="width:100%; border-collapse:collapse; font-size:9pt;">
            <thead><tr style="background:#33231e; color:#fff;">
              <th style="padding:4px 8px; border:1px solid #ddd; text-align:left;">${nameLabel}</th>
              <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${w("Revenue")}</th>
              <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">%</th>
            </tr></thead><tbody>${rows}</tbody>
          </table>
        </div>`;
      };
      concentrationHtml = `<h2 style="color:#372C27; border-bottom:2px solid #ded8d4; padding-bottom:6px; margin-top:24px;">${w("Revenue Concentration")} — current snapshot (undated)</h2>
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:20px;">
          ${buildTable(c.channels, w("Channel"), w("Top 3 Channels"))}
          ${buildTable(c.customers, w("Customer"), w("Top 3 Customers"))}
          ${buildTable(c.segments, w("Segment"), w("Top 3 Segments"))}
        </div>`;
    }

    let campaignsHtml = "";
    if (data.campaigns && data.campaigns.length) {
      let campRows = "";
      data.campaigns.forEach((item, i) => {
        const bg = i % 2 === 0 ? "#ffffff" : "#faf8f7";
        const roi = item.cost > 0 ? ((item.revenue - item.cost) / item.cost * 100) : 0;
        campRows += `<tr style="background:${bg};">
          <td style="padding:4px 8px; border:1px solid #ddd; font-weight:500;">${item.name}</td>
          <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${fmtVal(item.cost, "R")}</td>
          <td style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${fmtVal(item.revenue, "R")}</td>
          <td style="padding:4px 8px; border:1px solid #ddd; text-align:center; color:${roi >= 0 ? '#166534' : '#991b1b'}; font-weight:600;">${roi.toFixed(1)}%</td>
        </tr>`;
      });
      campaignsHtml = `<h2 style="color:#372C27; border-bottom:2px solid #ded8d4; padding-bottom:6px; margin-top:24px;">${w("Campaign Performance")} — current snapshot (undated)</h2>
        <table style="width:100%; border-collapse:collapse; font-size:9pt; margin:8px 0;">
          <thead><tr style="background:#33231e; color:#fff;">
            <th style="padding:4px 8px; border:1px solid #ddd; text-align:left;">${w("Campaign")}</th>
            <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">Cost</th>
            <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${w("Revenue")}</th>
            <th style="padding:4px 8px; border:1px solid #ddd; text-align:center;">${w("ROI %")}</th>
          </tr></thead><tbody>${campRows}</tbody></table>`;
    }

    let analysisHtml = "";
    if (includeAnalysis) {
      analysisHtml = `<h2 style="color:#372C27; border-bottom:2px solid #ded8d4; padding-bottom:6px; margin-top:24px;">Analysis & Observations</h2>
        <div style="font-size:10pt; line-height:1.6;">`;
      data.sections.forEach(section => {
        section.categories.forEach(cat => {
          cat.kpis.forEach(k => {
            if (k.statusKey === "red" || k.statusKey === "amber") {
              analysisHtml += `<div style="background:${statusBg(k.statusKey)}; padding:8px 12px; margin:6px 0; border-radius:4px; border-left:3px solid ${statusColor(k.statusKey)};">
                <strong>${k.name}</strong> — ${k.status}
                ${k.variance !== null ? ` (${k.variance >= 0 ? "+" : ""}${fmtVal(k.variance, k.units)})` : ""}
                ${k.notes ? `<br><span style="color:#6b5b55; font-size:9pt;">Note: ${k.notes}</span>` : ""}
              </div>`;
            }
          });
        });
      });
      const allKpis = data.sections.flatMap(s => s.categories.flatMap(c => c.kpis || []));
      const reds = allKpis.filter(k => k.statusKey === "red");
      const ambers = allKpis.filter(k => k.statusKey === "amber");
      const greens = allKpis.filter(k => k.statusKey === "green");
      let pipelineSummary = "";
      if (data.pipeline && data.pipeline.length) {
        const totalPipelineValue = data.pipeline.reduce((sum, p) => sum + (p.revPotential || 0), 0);
        const avgProbability = data.pipeline.reduce((sum, p) => sum + (p.probability || 0), 0) / data.pipeline.length;
        pipelineSummary = `<div style="background:#faf8f7; padding:8px 12px; margin:6px 0; border-radius:4px;">
          <strong>Pipeline Summary:</strong> ${data.pipeline.length} opportunities · Total value: ${fmtVal(totalPipelineValue, "R")} · Avg probability: ${avgProbability.toFixed(1)}%
        </div>`;
      }
      analysisHtml += `<div style="background:#faf8f7; padding:12px 16px; margin:12px 0; border-radius:6px;">
        <p><strong>KPI Summary:</strong> ${greens.length} on target · ${ambers.length} needs attention · ${reds.length} critical</p>
        ${reds.length ? `<p style="color:#991b1b;"><strong>Critical items:</strong> ${reds.map(k => k.name).join(", ")}</p>` : ""}
        ${ambers.length ? `<p style="color:#92400e;"><strong>Needs attention:</strong> ${ambers.map(k => k.name).join(", ")}</p>` : ""}
        ${pipelineSummary}
      </div></div>`;
    }

    let actionsHtml = "";
    if (includeActions && data.actions.length) {
      let actionRows = "";
      data.actions.forEach(a => {
        const statusColors = { "Done": "#166534", "In Progress": "#92400e", "Not Done": "#991b1b" };
        const color = statusColors[a.status] || "#6b5b55";
        actionRows += `<tr>
          <td style="padding:6px 10px; border:1px solid #ddd;">${a.title}</td>
          <td style="padding:6px 10px; border:1px solid #ddd; font-size:9pt;">${a.description || "—"}</td>
          <td style="padding:6px 10px; border:1px solid #ddd; text-align:center;">${a.assignedTo || "—"}</td>
          <td style="padding:6px 10px; border:1px solid #ddd; text-align:center;">${a.dueDate || "—"}</td>
          <td style="padding:6px 10px; border:1px solid #ddd; text-align:center; color:${color}; font-weight:600;">${a.status}</td>
        </tr>`;
      });
      actionsHtml = `<h2 style="color:#372C27; border-bottom:2px solid #ded8d4; padding-bottom:6px; margin-top:24px;">Actions</h2>
        <p style="font-size:10pt; color:#6b5b55;">${data.actions.length} actions related to ${NGO_VIEW ? "Income and Fundraising" : "Marketing & Sales"}</p>
        <table style="width:100%; border-collapse:collapse; font-size:9pt; margin:8px 0;">
          <thead><tr style="background:#33231e; color:#fff;">
            <th style="padding:6px 10px; border:1px solid #ddd; text-align:left;">Action</th>
            <th style="padding:6px 10px; border:1px solid #ddd; text-align:left;">Description</th>
            <th style="padding:6px 10px; border:1px solid #ddd; text-align:center;">Owner</th>
            <th style="padding:6px 10px; border:1px solid #ddd; text-align:center;">Due Date</th>
            <th style="padding:6px 10px; border:1px solid #ddd; text-align:center;">Status</th>
          </tr></thead><tbody>${actionRows}</tbody></table>`;
    }

    return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="utf-8"><title>${data.title}</title>
        <!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; padding: 40px; color: #2d201c; }
          h1 { color: #2d201c; font-size: 22pt; font-weight: 600; margin-bottom: 4px; }
          .subtitle { color: #6b5b55; font-size: 11pt; margin-bottom: 24px; }
          table { page-break-inside: auto; }
          tr { page-break-inside: avoid; page-break-after: auto; }
          @page { margin: 2cm; }
        </style>
      </head><body>
        <h1>${data.title}</h1>
        <div class="subtitle">
          Generated ${new Date(data.generated).toLocaleDateString()} · ${data.period} · FY ${data.financialYear}<br>${data.userName}
        </div>
        ${data.summary ? `<div style="background:#faf8f7; padding:12px 16px; border-radius:6px; margin-bottom:16px;">
          <p style="font-size:11pt; margin:0;"><strong>${data.summary.totalKpis} KPIs</strong> across ${data.summary.tabs.length} sections
          · ${data.summary.statusCounts.green} on target · ${data.summary.statusCounts.amber} needs attention · ${data.summary.statusCounts.red} critical</p>
        </div>` : ""}
        ${sectionsHtml}${pipelineHtml}${concentrationHtml}${campaignsHtml}${analysisHtml}${actionsHtml}
        <p style="color:#8a7a74; font-size:8pt; text-align:center; margin-top:40px; border-top:1px solid #ded8d4; padding-top:16px;">
          ${NGO_VIEW ? "Income and Fundraising" : "Marketing & Sales"} Performance Report · Generated from RAPS Platform
        </p>
      </body></html>`;
  };

  return (
    <Modal title={NGO_VIEW ? "Generate Income and Fundraising Report" : "Generate Marketing & Sales Report"} subtitle="Select what to include in the Word document" icon={<FileText size={17} />} onClose={onClose} width={680}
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
          <Select value={periodForReport} onChange={(e) => setPeriodForReport(e.target.value)}>
            {PERIODS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </Select>
        </div>
        <div>
          <label style={labelS}>Financial Year</label>
          <div style={{ padding: "9px 11px", background: T.panel, border: `1px solid ${T.lineStrong}`, borderRadius: "8px", fontSize: "13.5px", color: T.body }}>
            FY {fyLabelLocal(fy.startYear, fy.startMonth)}
          </div>
        </div>
      </div>
      <div style={{ marginBottom: "16px" }}>
        <label style={labelS}>Sections to include</label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
          {tabs.map((t) => (
            <label key={t.id} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13.5px", color: T.body, cursor: "pointer", padding: "4px 0" }}>
              <input type="checkbox" checked={selectedTabs[t.id]} onChange={() => setSelectedTabs(p => ({ ...p, [t.id]: !p[t.id] }))} />
              {t.name}
            </label>
          ))}
        </div>
      </div>
      <div style={{ marginBottom: "16px" }}>
        <label style={labelS}>Include</label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
          {[
            [includeSummary, setIncludeSummary, "Summary header"],
            [includeCharts, setIncludeCharts, "Charts (static view)"],
            [includeBreakdown, setIncludeBreakdown, "Month-by-month detail with running totals"],
            [includeAnalysis, setIncludeAnalysis, "Analysis & observations"],
            [includePipeline, setIncludePipeline, "Pipeline opportunities"],
            [includeConcentration, setIncludeConcentration, "Revenue concentration"],
            [includeCampaigns, setIncludeCampaigns, "Campaign performance"],
            [includeActions, setIncludeActions, "Actions"],
          ].map(([val, setter, label]) => (
            <label key={label} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13.5px", color: T.body, cursor: "pointer", padding: "4px 0" }}>
              <input type="checkbox" checked={val} onChange={() => setter(!val)} />
              {label}
            </label>
          ))}
        </div>
      </div>
      <div style={{ ...cardS, background: T.panel, fontSize: "12.5px", color: T.body }}>
        <Info size={14} color={T.accentSoft} style={{ marginRight: "8px" }} />
        The report includes a month-by-month split table under each KPI with running totals.
      </div>
    </Modal>
  );
};

/* ════════════════════════════════════════════════════════════════════════════
   Pipeline & panels — all preserved (unchanged internals)
   ════════════════════════════════════════════════════════════════════════ */
const SME_FIELDS = [
  { id: "tier", label: "Tier Category", type: "dropdown", options: ["Core anchor", "Land & expand", "Flagship", "Coopetition", "Capital corridor", "Provincial Multiplier"] },
  { id: "accountWebsite", label: "Account Website", type: "text" },
  { id: "targetCategory", label: "Target Category", type: "dropdown", options: ["Strategic", "Tactical", "Operational"] },
  { id: "sector", label: "Sector", type: "dropdown", options: ["Generalist", "Agriculture", "Automotive", "Banking, Finance & Insurance", "Construction", "Consulting", "Education & Training", "Engineering", "Government / Public Sector", "Healthcare / Medical", "Hospitality / Tourism", "Information Technology (IT)", "Legal / Law", "Logistics / Supply Chain", "Manufacturing", "Marketing / Advertising / PR", "Mining", "Non-Profit / NGO", "Property / Real Estate", "Retail / Wholesale", "Telecommunications", "Utilities (Water, Electricity, Waste)"] },
  { id: "publicPrivate", label: "Public / Private", type: "dropdown", options: ["Public", "Private"] },
  { id: "channel", label: "Channel", type: "dropdown", options: ["Direct", "Partner", "Reseller", "Online", "Referral"] },
  { id: "bigHook", label: "BIG Hook", type: "text" },
  { id: "revPotential", label: "Rev potential", type: "currency" },
  { id: "fyEnd", label: "FY End", type: "text" },
  { id: "strategicSignal", label: "Strategic Signal", type: "dropdown", options: ["High", "Medium", "Low"] },
  { id: "targetModel", label: "Target Model", type: "dropdown", options: ["ICP", "Lookalike", "Niche", "Mass Market"] },
  { id: "compliance", label: "Compliance", type: "boolean" },
  { id: "esd", label: "ESD (incl compliance, intelligence)", type: "boolean" },
  { id: "prevettedSupplyChain", label: "Prevetted Supply Chain Pipeline", type: "boolean" },
  { id: "prevettedFunding", label: "Prevetted Funding Pipeline", type: "boolean" },
  { id: "postInvestmentSupport", label: "Post-Investment Support (Growth Suite)", type: "boolean" },
  { id: "portfolioIntelligence", label: "Portfolio Intelligence", type: "boolean" },
  { id: "marketIntelligence", label: "Market Intelligence", type: "boolean" },
  { id: "internSponsorship", label: "InTern Sponsorship", type: "boolean" },
  { id: "likelyBuyer", label: "Likely Buyer", type: "text" },
  { id: "keyContact", label: "Key Contact (Name & Surname)", type: "text" },
  { id: "keyContactRole", label: "Key Contact Role & Department", type: "text" },
  { id: "keyContactEmail", label: "Key Contact email", type: "text" },
  { id: "keyContactPhone", label: "Key Contact Phone", type: "text" },
  { id: "warmIntroPath", label: "Warm Intro Path", type: "text" },
  { id: "lastEngagement", label: "Last Engagement", type: "date" },
  { id: "probability", label: "Probability %", type: "number" },
  { id: "nextCta", label: "Next CTA", type: "text" },
  { id: "byWhom", label: "By Whom", type: "text" },
  { id: "byWhen", label: "By When", type: "date" },
  { id: "notes", label: "Notes", type: "text" },
  { id: "signedDate", label: "Signed Date", type: "date" },
];
const fieldsInView = () => (NGO_VIEW ? SME_FIELDS.map(ngoField) : SME_FIELDS);


const DEFAULT_VISIBLE_FIELDS = ["tier", "accountWebsite", "sector", "revPotential", "probability", "nextCta", "byWhen"];

const PipelineTable = ({ currentUser, isInvestorView, onDataChange, onEditFromDashboard }) => {
  const [records, setRecords] = useState([]);
  const [filteredRecords, setFilteredRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showColumnSelector, setShowColumnSelector] = useState(false);
  const [visibleFields, setVisibleFields] = useState(DEFAULT_VISIBLE_FIELDS);
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({});
  const [filters, setFilters] = useState({});
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });
  const [widths, setWidths] = useState(() => Object.fromEntries(fieldsInView().map((f) => [f.id, 150])));
  const [colOrder, setColOrder] = useState(DEFAULT_VISIBLE_FIELDS);

  useEffect(() => {
    setColOrder((prev) => {
      const kept = prev.filter((f) => visibleFields.includes(f));
      const added = visibleFields.filter((f) => !kept.includes(f));
      return [...kept, ...added];
    });
  }, [visibleFields]);

  const loadRecords = async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const recordsRef = collection(db, "users", currentUser.uid, "pipelineRecords");
      const querySnapshot = await getDocs(recordsRef);
      const recordsData = [];
      querySnapshot.forEach((d) => recordsData.push({ id: d.id, ...d.data() }));
      setRecords(recordsData);
      setFilteredRecords(recordsData);
      if (onDataChange) onDataChange(recordsData);
    } catch (error) { console.error("Error loading records:", error); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (currentUser) loadRecords(); }, [currentUser]);

  useEffect(() => {
    let filtered = [...records];
    Object.entries(filters).forEach(([key, value]) => {
      if (value && value.trim() !== "") {
        filtered = filtered.filter((record) => {
          const recordValue = record[key];
          if (recordValue === undefined || recordValue === null) return false;
          return String(recordValue) === value;
        });
      }
    });
    if (sortConfig.key) {
      filtered.sort((a, b) => {
        const av = a[sortConfig.key] ?? "";
        const bv = b[sortConfig.key] ?? "";
        if (typeof av === "number" && typeof bv === "number") return sortConfig.direction === "asc" ? av - bv : bv - av;
        return sortConfig.direction === "asc" ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
      });
    }
    setFilteredRecords(filtered);
  }, [filters, records, sortConfig]);

  const handleAddRecord = async () => {
    if (!currentUser) return;
    const newRecord = {};
    fieldsInView().forEach((field) => {
      if (field.type === "boolean") newRecord[field.id] = false;
      else if (field.type === "currency" || field.type === "number") newRecord[field.id] = 0;
      else newRecord[field.id] = "";
    });
    newRecord.createdAt = new Date().toISOString();
    try {
      const recordsRef = collection(db, "users", currentUser.uid, "pipelineRecords");
      const docRef = await addDoc(recordsRef, newRecord);
      const updated = [{ id: docRef.id, ...newRecord }, ...records];
      setRecords(updated);
      if (onDataChange) onDataChange(updated);
      setEditingId(docRef.id);
      setEditData({ ...newRecord });
    } catch (error) { console.error("Error adding record:", error); alert("Failed to add record"); }
  };

  const handleSaveEdit = async () => {
    if (!currentUser || !editingId) return;
    try {
      const recordRef = doc(db, "users", currentUser.uid, "pipelineRecords", editingId);
      await updateDoc(recordRef, editData);
      const updated = records.map((r) => r.id === editingId ? { ...r, ...editData } : r);
      setRecords(updated);
      if (onDataChange) onDataChange(updated);
      setEditingId(null); setEditData({});
    } catch (error) { console.error("Error saving record:", error); alert("Failed to save changes"); }
  };

  const handleCancelEdit = () => { setEditingId(null); setEditData({}); };
  const handleDeleteRecord = async (id) => {
    if (!currentUser) return;
    try {
      const recordRef = doc(db, "users", currentUser.uid, "pipelineRecords", id);
      await deleteDoc(recordRef);
      const updated = records.filter((r) => r.id !== id);
      setRecords(updated);
      if (onDataChange) onDataChange(updated);
      setShowDeleteConfirm(null);
    } catch (error) { console.error("Error deleting record:", error); alert("Failed to delete record"); }
  };

  const handleEditChange = (fieldId, value) => setEditData({ ...editData, [fieldId]: value });

  const toggleField = (fieldId) => {
    if (visibleFields.includes(fieldId)) setVisibleFields(visibleFields.filter((f) => f !== fieldId));
    else setVisibleFields([...visibleFields, fieldId]);
  };

  const getFieldConfig = (fieldId) => fieldsInView().find((f) => f.id === fieldId);
  const getFilterOptions = (fieldId) => {
    const values = records.map((r) => r[fieldId]).filter((v) => v !== undefined && v !== null && v !== "");
    const unique = Array.from(new Set(values.map((v) => String(v)))).sort();
    return ["All", ...unique];
  };

  const handleDragStart = (e, key) => { e.dataTransfer.setData("text/plain", key); e.dataTransfer.effectAllowed = "move"; };
  const handleDragOver = (e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; };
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
    e.preventDefault(); e.stopPropagation();
    const startX = e.clientX, startWidth = widths[key];
    const onMove = (ev) => setWidths((p) => ({ ...p, [key]: Math.max(80, startWidth + (ev.clientX - startX)) }));
    const onUp = () => {
      document.body.style.cursor = ""; document.body.style.userSelect = "";
      window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp);
    };
    document.body.style.cursor = "col-resize"; document.body.style.userSelect = "none";
    window.addEventListener("mousemove", onMove); window.addEventListener("mouseup", onUp);
  };

  const toggleSort = (key) => setSortConfig((p) => ({ key, direction: p.key === key && p.direction === "asc" ? "desc" : "asc" }));

  const thS = {
    padding: 0, background: T.header, borderBottom: `2px solid ${T.header}`,
    borderRight: "1px solid rgba(255,255,255,0.14)", position: "relative", verticalAlign: "top",
  };

  const BooleanCell = ({ value, onChange, isEditing }) => {
    if (isEditing) {
      return (
        <Select value={value ? "yes" : "no"} onChange={(e) => onChange(e.target.value === "yes")} style={{ padding: "4px 24px 4px 6px", fontSize: "12px" }}>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </Select>
      );
    }
    return <span style={{ fontSize: "13px", fontWeight: 500, color: value ? T.green : T.red }}>{value ? "✓ Yes" : "✗ No"}</span>;
  };

  const DropdownCell = ({ value, options, onChange, isEditing }) => {
    if (isEditing) {
      return (
        <Select value={value || ""} onChange={(e) => onChange(e.target.value)} style={{ padding: "4px 24px 4px 6px", fontSize: "12px" }}>
          <option value="">Select...</option>
          {options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
        </Select>
      );
    }
    return <span style={{ fontSize: "13px", color: T.body }}>{value || "-"}</span>;
  };

  const TextCell = ({ value, onChange, isEditing, type }) => {
    if (isEditing) {
      if (type === "currency" || type === "number") {
        return <input type="number" step="0.01" value={value || ""} onChange={(e) => onChange(parseFloat(e.target.value) || 0)} style={{ ...inputS, padding: "4px 6px", fontSize: "12px" }} />;
      }
      if (type === "date") {
        return <input type="date" value={value || ""} onChange={(e) => onChange(e.target.value)} style={{ ...inputS, padding: "4px 6px", fontSize: "12px" }} />;
      }
      return <input type="text" value={value || ""} onChange={(e) => onChange(e.target.value)} style={{ ...inputS, padding: "4px 6px", fontSize: "12px" }} />;
    }
    if (type === "currency") return <span style={{ fontSize: "13px", color: T.body }}>{value ? `R ${Number(value).toLocaleString()}` : "-"}</span>;
    return <span style={{ fontSize: "13px", color: T.body }}>{value || "-"}</span>;
  };

  const renderCell = (record, fieldId, isEditing) => {
    const fieldConfig = getFieldConfig(fieldId);
    if (!fieldConfig) return null;
    const value = isEditing ? editData[fieldId] : record[fieldId];
    if (fieldConfig.type === "boolean") return <BooleanCell value={value} onChange={(v) => handleEditChange(fieldId, v)} isEditing={isEditing} />;
    if (fieldConfig.type === "dropdown") return <DropdownCell value={value} options={fieldConfig.options} onChange={(v) => handleEditChange(fieldId, v)} isEditing={isEditing} />;
    return <TextCell value={value} onChange={(v) => handleEditChange(fieldId, v)} isEditing={isEditing} type={fieldConfig.type} />;
  };

  return (
    <div style={{ marginTop: "20px" }}>
      {showColumnSelector && (
        <div onClick={() => setShowColumnSelector(false)} style={{ position: "fixed", inset: 0, background: "rgba(45,32,28,0.55)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1400, padding: "20px" }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: T.bg, borderRadius: "14px", padding: "20px", maxWidth: "600px", width: "100%", maxHeight: "80vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h3 style={{ margin: 0, fontSize: "16px", color: T.accent, fontWeight: 600 }}>Select Columns to Display</h3>
              <button onClick={() => setShowColumnSelector(false)} style={{ background: "none", border: "none", cursor: "pointer", color: T.body }}><X size={20} /></button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              {fieldsInView().map((field) => (
                <label key={field.id} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: T.body, cursor: "pointer" }}>
                  <input type="checkbox" checked={visibleFields.includes(field.id)} onChange={() => toggleField(field.id)} />
                  {field.label}
                </label>
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "16px" }}>
              <button onClick={() => setShowColumnSelector(false)} style={btnPrimary}>Done</button>
            </div>
          </div>
        </div>
      )}
      {showDeleteConfirm && (
        <div onClick={() => setShowDeleteConfirm(null)} style={{ position: "fixed", inset: 0, background: "rgba(45,32,28,0.55)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1400, padding: "20px" }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: T.bg, borderRadius: "14px", padding: "20px", maxWidth: "400px", width: "100%" }}>
            <h3 style={{ margin: "0 0 10px", fontSize: "16px", color: T.accent }}>Confirm Delete</h3>
            <p style={{ color: T.body, marginBottom: "16px", fontSize: "13px" }}>Are you sure you want to delete this record? This action cannot be undone.</p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
              <button onClick={() => setShowDeleteConfirm(null)} style={btnGhost}>Cancel</button>
              <button onClick={() => handleDeleteRecord(showDeleteConfirm)} style={{ ...btnPrimary, background: T.red, borderColor: T.red }}>Delete</button>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "12px" }}>
        <div style={{ display: "flex", gap: "8px" }}>
          {!isInvestorView && (
            <button onClick={handleAddRecord} style={btnPrimary}><Plus size={14} /> Add Record</button>
          )}
          <button onClick={() => setShowColumnSelector(true)} style={btnGhost}><Settings size={14} /> Columns</button>
          {!isInvestorView && onEditFromDashboard && (
            <button onClick={onEditFromDashboard} style={btnGhost}><Pencil size={14} /> Edit from Dashboard</button>
          )}
        </div>
      </div>

      <div style={{ overflowX: "auto", background: T.bg, borderRadius: "10px", border: `1px solid ${T.lineStrong}` }}>
        <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: 0, tableLayout: "fixed" }}>
          <thead>
            <tr>
              {colOrder.map((fieldId) => {
                const fieldConfig = getFieldConfig(fieldId);
                const sorted = sortConfig.key === fieldId;
                const currentFilter = filters[fieldId] || "All";
                const filterOpts = getFilterOptions(fieldId);
                return (
                  <th key={fieldId} draggable onDragStart={(e) => handleDragStart(e, fieldId)} onDragOver={handleDragOver} onDrop={(e) => handleDrop(e, fieldId)}
                    style={{ ...thS, width: widths[fieldId] || 150, userSelect: "none" }}>
                    <div style={{ padding: "10px 12px 8px", display: "flex", flexDirection: "column", gap: "4px", alignItems: "flex-start" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "4px", width: "100%" }}>
                        <span style={{ fontSize: "12px", fontWeight: 600, whiteSpace: "nowrap", color: "#fff", cursor: "grab" }}>{fieldConfig?.label || fieldId}</span>
                        <InfoTip text={fieldConfig?.label} light />
                        <button onClick={() => toggleSort(fieldId)} style={{ background: "none", border: "none", cursor: "pointer", padding: "2px", color: sorted ? "#fff" : "rgba(255,255,255,0.6)" }}>
                          {sorted ? (sortConfig.direction === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ArrowUpDown size={12} />}
                        </button>
                        <FilterDropdown options={filterOpts} value={currentFilter} onChange={(val) => setFilters((p) => ({ ...p, [fieldId]: val === "All" ? "" : val }))} onClose={() => {}} />
                      </div>
                    </div>
                    <div onMouseDown={(e) => startResize(e, fieldId)} style={{ position: "absolute", top: 0, right: 0, width: "6px", height: "100%", cursor: "col-resize", zIndex: 5 }} />
                  </th>
                );
              })}
              {!isInvestorView && (
                <th style={{ ...thS, width: 100, borderRight: "none" }}>
                  <div style={{ padding: "10px 12px 8px", display: "flex", flexDirection: "column", gap: "4px", alignItems: "center" }}>
                    <span style={{ fontSize: "12px", fontWeight: 600, color: "#fff" }}>Actions</span>
                    <div style={{ height: "20px" }} />
                  </div>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {filteredRecords.length === 0 ? (
              <tr><td colSpan={colOrder.length + (isInvestorView ? 0 : 1)} style={{ padding: "30px", textAlign: "center", color: T.muted, fontSize: "13px" }}>
                {loading ? "Loading..." : "No records found. Click 'Add Record' to get started."}
              </td></tr>
            ) : filteredRecords.map((record, idx) => (
              <tr key={record.id} style={{ borderBottom: `1px solid ${T.lineSoft}`, background: idx % 2 === 0 ? T.bg : T.panel }}>
                {colOrder.map((fieldId) => (
                  <td key={fieldId} style={{ padding: "10px", verticalAlign: "middle" }}>{renderCell(record, fieldId, editingId === record.id)}</td>
                ))}
                {!isInvestorView && (
                  <td style={{ padding: "10px", textAlign: "center", whiteSpace: "nowrap" }}>
                    {editingId === record.id ? (
                      <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                        <button onClick={handleSaveEdit} style={{ ...btnPrimary, padding: "4px 8px" }}><Check size={14} /></button>
                        <button onClick={handleCancelEdit} style={{ ...btnGhost, padding: "4px 8px" }}><X size={14} /></button>
                      </div>
                    ) : (
                      <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                        <button onClick={() => { setEditingId(record.id); setEditData({ ...record }); }} style={{ ...btnGhost, padding: "4px 8px" }} title="Edit"><Pencil size={13} /></button>
                        <button onClick={() => setShowDeleteConfirm(record.id)} style={{ ...btnGhost, padding: "4px 8px", color: T.red }} title="Delete"><Trash2 size={13} /></button>
                      </div>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ marginTop: "12px", background: T.raised, padding: "10px 14px", borderRadius: "8px", fontSize: "12.5px", color: T.body }}>
        Showing {filteredRecords.length} of {records.length} records
      </div>
    </div>
  );
};

/* ── Top 3 Concentration ─────────────────────────────────────────────── */
const Top3Concentration = ({ data, isInvestorView, onDataChange, onUpdate, onDeleteItem }) => {
  const [localData, setLocalData] = useState(data || {channels:[],customers:[],segments:[]});
  const [editingKey, setEditingKey] = useState(null);
  const [editDraft, setEditDraft] = useState({});

  useEffect(() => { if (data) setLocalData(data); }, [data]);

  const startEdit = (group, idx, item) => {
    setEditingKey(`${group}:${idx}`);
    setEditDraft({ ...item });
  };
  const cancelEdit = () => { setEditingKey(null); setEditDraft({}); };
  const saveEdit = (group, idx) => {
    setLocalData(prev => {
      const next = { ...prev, [group]: [...(prev[group] || [])] };
      next[group][idx] = { ...editDraft };
      const total = next[group].reduce((s, x) => s + (Number(x.revenue) || 0), 0);
      next[group] = next[group].map(x => ({
        ...x,
        percentage: total > 0 ? Number(((Number(x.revenue) || 0) / total * 100).toFixed(1)) : 0,
      }));
      if (onUpdate) onUpdate("top3", next);
      return next;
    });
    setEditingKey(null);
    setEditDraft({});
  };
  const deleteItem = (group, idx) => {
    if (!window.confirm("Remove this row?")) return;
    setLocalData(prev => {
      const next = { ...prev, [group]: [...(prev[group] || [])] };
      next[group].splice(idx, 1);
      const total = next[group].reduce((s, x) => s + (Number(x.revenue) || 0), 0);
      next[group] = next[group].map(x => ({
        ...x,
        percentage: total > 0 ? Number(((Number(x.revenue) || 0) / total * 100).toFixed(1)) : 0,
      }));
      if (onDeleteItem) onDeleteItem("top3", next);
      return next;
    });
  };

  const renderTable = (groupKey, title) => {
    const items = localData[groupKey] || [];
    return (
      <div>
        <h4 style={{ color: T.body, fontSize: "13px", marginBottom: "10px", fontWeight: 600 }}>{title}</h4>
        <div style={{ border: `1px solid ${T.lineSoft}`, borderRadius: "8px", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr style={{ background: T.header }}>
              <th style={{ padding: "8px 12px", color: "#fff", fontSize: "11px", textAlign: "left" }}>Name</th>
              <th style={{ padding: "8px 12px", color: "#fff", fontSize: "11px", textAlign: "right" }}>{w("Revenue")}</th>
              <th style={{ padding: "8px 12px", color: "#fff", fontSize: "11px", textAlign: "right" }}>%</th>
              {!isInvestorView && (
                <th style={{ padding: "8px 12px", color: "#fff", fontSize: "11px", textAlign: "center", width: 90 }}>Actions</th>
              )}
            </tr></thead>
            <tbody>
              {items.map((item, i) => {
                const key = `${groupKey}:${i}`;
                const editing = editingKey === key;
                return (
                  <tr key={key} style={{ borderBottom: `1px solid ${T.lineSoft}`, background: i % 2 ? T.panel : T.bg }}>
                    <td style={{ padding: "6px 12px", fontSize: "13px", color: T.body }}>
                      {editing ? (
                        <input value={editDraft.name || ""} onChange={e => setEditDraft(d => ({ ...d, name: e.target.value }))}
                          style={{ ...inputS, padding: "4px 6px", fontSize: "12px" }} />
                      ) : (item.name || "—")}
                    </td>
                    <td style={{ padding: "6px 12px", fontSize: "13px", color: T.body, textAlign: "right" }}>
                      {editing ? (
                        <input type="number" value={editDraft.revenue ?? 0} onChange={e => setEditDraft(d => ({ ...d, revenue: Number(e.target.value) || 0 }))}
                          style={{ ...inputS, padding: "4px 6px", fontSize: "12px", textAlign: "right" }} />
                      ) : (`R ${Number(item.revenue || 0).toLocaleString()}`)}
                    </td>
                    <td style={{ padding: "6px 12px", fontSize: "13px", color: T.body, textAlign: "right" }}>
                      {editing ? (
                        <input type="number" step="0.1" value={editDraft.percentage ?? 0} onChange={e => setEditDraft(d => ({ ...d, percentage: Number(e.target.value) || 0 }))}
                          style={{ ...inputS, padding: "4px 6px", fontSize: "12px", textAlign: "right" }} />
                      ) : (`${item.percentage ?? 0}%`)}
                    </td>
                    {!isInvestorView && (
                      <td style={{ padding: "6px 12px", textAlign: "center", whiteSpace: "nowrap" }}>
                        {editing ? (
                          <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                            <button onClick={() => saveEdit(groupKey, i)} style={{ ...btnPrimary, padding: "3px 7px" }} title="Save"><Check size={13} /></button>
                            <button onClick={cancelEdit} style={{ ...btnGhost, padding: "3px 7px" }} title="Cancel"><X size={13} /></button>
                          </div>
                        ) : (
                          <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                            <button onClick={() => startEdit(groupKey, i, item)} style={{ ...btnGhost, padding: "3px 7px" }} title="Edit"><Pencil size={13} /></button>
                            <button onClick={() => deleteItem(groupKey, i)} style={{ ...btnGhost, padding: "3px 7px", color: T.red }} title="Delete"><Trash2 size={13} /></button>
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
      </div>
    );
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "20px" }}>
      {renderTable("channels", w("Top 3 Channels"))}
      {renderTable("customers", w("Top 3 Customers"))}
      {renderTable("segments", w("Top 3 Segments"))}
    </div>
  );
};

/* ── Channel Performance Table ─────────────────────────────────────── */
const ChannelPerformanceTable = ({ data, isInvestorView, onDataChange, onUpdate, onDeleteItem }) => {
  const [localData, setLocalData] = useState(data || []);
  const [filters, setFilters] = useState({});
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });
  const [filteredData, setFilteredData] = useState(localData);
  const [widths, setWidths] = useState(() => ({ name: 200, revenue: 150, spend: 150, net: 120, roi: 120, pct: 120, actions: 100 }));
  const [colOrder, setColOrder] = useState(["name", "revenue", "spend", "net", "roi", "pct"]);
  const [editingIdx, setEditingIdx] = useState(null);
  const [editDraft, setEditDraft] = useState({});

  useEffect(() => { if (data) setLocalData(data); }, [data]);

  useEffect(() => {
    let filtered = [...localData];
    Object.entries(filters).forEach(([key, value]) => {
      if (value && value.trim() !== "") {
        filtered = filtered.filter((item) => {
          const itemVal = item[key];
          if (itemVal === undefined || itemVal === null) return false;
          return String(itemVal) === value;
        });
      }
    });
    if (sortConfig.key) {
      filtered.sort((a, b) => {
        const av = a[sortConfig.key] ?? "";
        const bv = b[sortConfig.key] ?? "";
        if (typeof av === "number" && typeof bv === "number") return sortConfig.direction === "asc" ? av - bv : bv - av;
        return sortConfig.direction === "asc" ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
      });
    }
    setFilteredData(filtered);
  }, [filters, sortConfig, localData]);

  const getFilterOptions = (key) => {
    const values = localData.map((item) => item[key]).filter((v) => v !== undefined && v !== null && v !== "");
    return ["All", ...Array.from(new Set(values.map((v) => String(v)))).sort()];
  };
  const toggleSort = (key) => setSortConfig((p) => ({ key, direction: p.key === key && p.direction === "asc" ? "desc" : "asc" }));
  const thS = { padding: 0, background: T.header, borderBottom: `2px solid ${T.header}`, borderRight: "1px solid rgba(255,255,255,0.14)", position: "relative", verticalAlign: "top" };
  const labels = { name: w("Channel"), revenue: w("Revenue"), spend: w("Marketing Spend"), net: w("Net Profit"), roi: w("ROI %"), pct: w("% of Revenue") };
  const totalRevenue = localData.reduce((s, i) => s + i.revenue, 0);

  const startEdit = (idx, item) => { setEditingIdx(idx); setEditDraft({ ...item }); };
  const cancelEdit = () => { setEditingIdx(null); setEditDraft({}); };
  const saveEdit = (idx) => {
    setLocalData(prev => {
      const next = [...prev];
      next[idx] = { ...editDraft };
      if (onUpdate) onUpdate("channelPerf", next);
      return next;
    });
    setEditingIdx(null); setEditDraft({});
  };
  const deleteItem = (idx) => {
    if (!window.confirm("Remove this channel?")) return;
    setLocalData(prev => {
      const next = prev.filter((_, i) => i !== idx);
      if (onDeleteItem) onDeleteItem("channelPerf", next);
      return next;
    });
  };

  return (
    <div style={{ overflowX: "auto", border: `1px solid ${T.lineStrong}`, borderRadius: "10px" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
        <thead><tr>
          {colOrder.map((key) => {
            const sorted = sortConfig.key === key;
            const currentFilter = filters[key] || "All";
            return (
              <th key={key} style={{ ...thS, width: widths[key] || 150 }}>
                <div style={{ padding: "10px 12px 8px", display: "flex", alignItems: "center", gap: "4px" }}>
                  <span style={{ fontSize: "12px", fontWeight: 600, color: "#fff" }}>{labels[key] || key}</span>
                  <button onClick={() => toggleSort(key)} style={{ background: "none", border: "none", cursor: "pointer", color: sorted ? "#fff" : "rgba(255,255,255,0.6)" }}>
                    {sorted ? (sortConfig.direction === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ArrowUpDown size={12} />}
                  </button>
                  <FilterDropdown options={getFilterOptions(key)} value={currentFilter} onChange={(val) => setFilters((p) => ({ ...p, [key]: val === "All" ? "" : val }))} onClose={() => {}} />
                </div>
              </th>
            );
          })}
          {!isInvestorView && (
            <th style={{ ...thS, width: widths.actions, borderRight: "none" }}>
              <div style={{ padding: "10px 12px 8px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ fontSize: "12px", fontWeight: 600, color: "#fff" }}>Actions</span>
              </div>
            </th>
          )}
        </tr></thead>
        <tbody>
          {filteredData.map((item, idx) => {
            const net = item.revenue - item.spend;
            const roi = item.spend > 0 ? (net / item.spend) * 100 : 0;
            const pct = totalRevenue > 0 ? (item.revenue / totalRevenue) * 100 : 0;
            const editing = editingIdx === idx;
            return (
              <tr key={idx} style={{ borderBottom: `1px solid ${T.lineSoft}`, background: idx % 2 ? T.panel : T.bg }}>
                {colOrder.map((key) => (
                  <td key={key} style={{ padding: "8px 12px", fontSize: "13px", color: T.body, textAlign: key === "name" ? "left" : "right" }}>
                    {key === "name" && (
                      editing ? (
                        <input value={editDraft.name || ""} onChange={e => setEditDraft(d => ({ ...d, name: e.target.value }))}
                          style={{ ...inputS, padding: "4px 6px", fontSize: "12px" }} />
                      ) : <span style={{ fontWeight: 600 }}>{item.name}</span>
                    )}
                    {key === "revenue" && (
                      editing ? (
                        <input type="number" value={editDraft.revenue ?? 0} onChange={e => setEditDraft(d => ({ ...d, revenue: Number(e.target.value) || 0 }))}
                          style={{ ...inputS, padding: "4px 6px", fontSize: "12px", textAlign: "right" }} />
                      ) : `R ${item.revenue.toLocaleString()}`
                    )}
                    {key === "spend" && (
                      editing ? (
                        <input type="number" value={editDraft.spend ?? 0} onChange={e => setEditDraft(d => ({ ...d, spend: Number(e.target.value) || 0 }))}
                          style={{ ...inputS, padding: "4px 6px", fontSize: "12px", textAlign: "right" }} />
                      ) : `R ${item.spend.toLocaleString()}`
                    )}
                    {key === "net" && (
                      editing ? (
                        <span style={{ color: (editDraft.revenue - editDraft.spend) >= 0 ? T.green : T.red, fontWeight: 600 }}>
                          R {((editDraft.revenue || 0) - (editDraft.spend || 0)).toLocaleString()}
                        </span>
                      ) : <span style={{ color: net >= 0 ? T.green : T.red, fontWeight: 600 }}>R {net.toLocaleString()}</span>
                    )}
                    {key === "roi" && (
                      editing ? (
                        <span style={{ color: roi >= 0 ? T.green : T.red, fontWeight: 600 }}>{roi.toFixed(1)}%</span>
                      ) : <span style={{ color: roi >= 0 ? T.green : T.red, fontWeight: 600 }}>{roi.toFixed(1)}%</span>
                    )}
                    {key === "pct" && `${pct.toFixed(1)}%`}
                  </td>
                ))}
                {!isInvestorView && (
                  <td style={{ padding: "6px 8px", textAlign: "center", whiteSpace: "nowrap" }}>
                    {editing ? (
                      <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                        <button onClick={() => saveEdit(idx)} style={{ ...btnPrimary, padding: "3px 7px" }} title="Save"><Check size={13} /></button>
                        <button onClick={cancelEdit} style={{ ...btnGhost, padding: "3px 7px" }} title="Cancel"><X size={13} /></button>
                      </div>
                    ) : (
                      <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                        <button onClick={() => startEdit(idx, item)} style={{ ...btnGhost, padding: "3px 7px" }} title="Edit"><Pencil size={13} /></button>
                        <button onClick={() => deleteItem(idx)} style={{ ...btnGhost, padding: "3px 7px", color: T.red }} title="Delete"><Trash2 size={13} /></button>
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
  );
};

/* ── Campaign Performance Table ───────────────────────────────────── */
const CampaignPerformanceTable = ({ data, isInvestorView, onDataChange, onUpdate, onDeleteItem }) => {
  const [localData, setLocalData] = useState(data || []);
  const [filters, setFilters] = useState({});
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });
  const [filteredData, setFilteredData] = useState(localData);
  const [widths, setWidths] = useState(() => ({ name: 200, cost: 150, revenue: 150, roi: 120, actions: 100 }));
  const [colOrder] = useState(["name", "cost", "revenue", "roi"]);
  const [editingIdx, setEditingIdx] = useState(null);
  const [editDraft, setEditDraft] = useState({});

  useEffect(() => { if (data) setLocalData(data); }, [data]);

  useEffect(() => {
    let filtered = [...localData];
    Object.entries(filters).forEach(([key, value]) => {
      if (value && value.trim() !== "") {
        filtered = filtered.filter((item) => {
          const itemVal = item[key];
          if (itemVal === undefined || itemVal === null) return false;
          return String(itemVal) === value;
        });
      }
    });
    if (sortConfig.key) {
      filtered.sort((a, b) => {
        const av = a[sortConfig.key] ?? "";
        const bv = b[sortConfig.key] ?? "";
        if (typeof av === "number" && typeof bv === "number") return sortConfig.direction === "asc" ? av - bv : bv - av;
        return sortConfig.direction === "asc" ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
      });
    }
    setFilteredData(filtered);
  }, [filters, sortConfig, localData]);

  const getFilterOptions = (key) => {
    const values = localData.map((item) => item[key]).filter((v) => v !== undefined && v !== null && v !== "");
    return ["All", ...Array.from(new Set(values.map((v) => String(v)))).sort()];
  };
  const toggleSort = (key) => setSortConfig((p) => ({ key, direction: p.key === key && p.direction === "asc" ? "desc" : "asc" }));
  const thS = { padding: 0, background: T.header, borderBottom: `2px solid ${T.header}`, borderRight: "1px solid rgba(255,255,255,0.14)", position: "relative", verticalAlign: "top" };
  const labels = { name: w("Campaign"), cost: "Cost", revenue: w("Revenue"), roi: w("ROI %") };

  const startEdit = (idx, item) => { setEditingIdx(idx); setEditDraft({ ...item }); };
  const cancelEdit = () => { setEditingIdx(null); setEditDraft({}); };
  const saveEdit = (idx) => {
    setLocalData(prev => {
      const next = [...prev];
      next[idx] = { ...editDraft };
      if (onUpdate) onUpdate("campaignPerf", next);
      return next;
    });
    setEditingIdx(null); setEditDraft({});
  };
  const deleteItem = (idx) => {
    if (!window.confirm("Remove this campaign?")) return;
    setLocalData(prev => {
      const next = prev.filter((_, i) => i !== idx);
      if (onDeleteItem) onDeleteItem("campaignPerf", next);
      return next;
    });
  };

  return (
    <div style={{ overflowX: "auto", border: `1px solid ${T.lineStrong}`, borderRadius: "10px" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
        <thead><tr>
          {colOrder.map((key) => {
            const sorted = sortConfig.key === key;
            return (
              <th key={key} style={{ ...thS, width: widths[key] || 150 }}>
                <div style={{ padding: "10px 12px 8px", display: "flex", alignItems: "center", gap: "4px" }}>
                  <span style={{ fontSize: "12px", fontWeight: 600, color: "#fff" }}>{labels[key] || key}</span>
                  <button onClick={() => toggleSort(key)} style={{ background: "none", border: "none", cursor: "pointer", color: sorted ? "#fff" : "rgba(255,255,255,0.6)" }}>
                    {sorted ? (sortConfig.direction === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ArrowUpDown size={12} />}
                  </button>
                  <FilterDropdown options={getFilterOptions(key)} value={filters[key] || "All"} onChange={(val) => setFilters((p) => ({ ...p, [key]: val === "All" ? "" : val }))} onClose={() => {}} />
                </div>
              </th>
            );
          })}
          {!isInvestorView && (
            <th style={{ ...thS, width: widths.actions, borderRight: "none" }}>
              <div style={{ padding: "10px 12px 8px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ fontSize: "12px", fontWeight: 600, color: "#fff" }}>Actions</span>
              </div>
            </th>
          )}
        </tr></thead>
        <tbody>
          {filteredData.map((item, idx) => {
            const roi = item.cost > 0 ? ((item.revenue - item.cost) / item.cost) * 100 : 0;
            const editing = editingIdx === idx;
            return (
              <tr key={idx} style={{ borderBottom: `1px solid ${T.lineSoft}`, background: idx % 2 ? T.panel : T.bg }}>
                {colOrder.map((key) => (
                  <td key={key} style={{ padding: "8px 12px", fontSize: "13px", color: T.body, textAlign: key === "name" ? "left" : "right" }}>
                    {key === "name" && (
                      editing ? (
                        <input value={editDraft.name || ""} onChange={e => setEditDraft(d => ({ ...d, name: e.target.value }))}
                          style={{ ...inputS, padding: "4px 6px", fontSize: "12px" }} />
                      ) : <span style={{ fontWeight: 600 }}>{item.name}</span>
                    )}
                    {key === "cost" && (
                      editing ? (
                        <input type="number" value={editDraft.cost ?? 0} onChange={e => setEditDraft(d => ({ ...d, cost: Number(e.target.value) || 0 }))}
                          style={{ ...inputS, padding: "4px 6px", fontSize: "12px", textAlign: "right" }} />
                      ) : `R ${item.cost.toLocaleString()}`
                    )}
                    {key === "revenue" && (
                      editing ? (
                        <input type="number" value={editDraft.revenue ?? 0} onChange={e => setEditDraft(d => ({ ...d, revenue: Number(e.target.value) || 0 }))}
                          style={{ ...inputS, padding: "4px 6px", fontSize: "12px", textAlign: "right" }} />
                      ) : `R ${item.revenue.toLocaleString()}`
                    )}
                    {key === "roi" && (
                      editing ? (
                        <span style={{ color: ((editDraft.revenue - editDraft.cost) >= 0) ? T.green : T.red, fontWeight: 600 }}>
                          {(editDraft.cost > 0 ? (((editDraft.revenue - editDraft.cost) / editDraft.cost) * 100) : 0).toFixed(1)}%
                        </span>
                      ) : <span style={{ color: roi >= 0 ? T.green : T.red, fontWeight: 600 }}>{roi.toFixed(1)}%</span>
                    )}
                  </td>
                ))}
                {!isInvestorView && (
                  <td style={{ padding: "6px 8px", textAlign: "center", whiteSpace: "nowrap" }}>
                    {editing ? (
                      <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                        <button onClick={() => saveEdit(idx)} style={{ ...btnPrimary, padding: "3px 7px" }} title="Save"><Check size={13} /></button>
                        <button onClick={cancelEdit} style={{ ...btnGhost, padding: "3px 7px" }} title="Cancel"><X size={13} /></button>
                      </div>
                    ) : (
                      <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                        <button onClick={() => startEdit(idx, item)} style={{ ...btnGhost, padding: "3px 7px" }} title="Edit"><Pencil size={13} /></button>
                        <button onClick={() => deleteItem(idx)} style={{ ...btnGhost, padding: "3px 7px", color: T.red }} title="Delete"><Trash2 size={13} /></button>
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
  );
};

/* ── Concentration Risk Bar Chart ───────────────────────────────────── */
const ConcentrationRiskBarChart = ({ data, isInvestorView, onDataChange, onUpdate, onDeleteItem }) => {
  const [localData, setLocalData] = useState(data || {channels:[]});
  const [editingIdx, setEditingIdx] = useState(null);
  const [editDraft, setEditDraft] = useState({});

  useEffect(() => { if (data) setLocalData(data); }, [data]);

  const chartData = useMemo(() => {
    const sorted = [...localData.channels].sort((a, b) => b.revenue - a.revenue);
    return {
      labels: sorted.map(ch => ch.name),
      datasets: [
        { label: w("Revenue"), data: sorted.map(ch => ch.revenue),
          backgroundColor: sorted.map((_, i) => ["#2563eb", "#3b82f6", "#60a5fa", "#93c5fd", "#bfdbfe", "#dbeafe"][i % 6]),
          borderColor: sorted.map((_, i) => ["#1d4ed8", "#2563eb", "#3b82f6", "#60a5fa", "#93c5fd", "#bfdbfe"][i % 6]),
          borderWidth: 1, borderRadius: 4, barPercentage: 0.6 },
        { label: w("Marketing Spend"), data: sorted.map(ch => ch.spend),
          backgroundColor: "rgba(234, 88, 12, 0.8)", borderColor: "#c2410c",
          borderWidth: 1, borderRadius: 4, barPercentage: 0.6 },
      ],
    };
  }, [localData, NGO_VIEW]); // NGO_VIEW: legend in NGO words once the NGO check finishes

  const options = {
    responsive: true, maintainAspectRatio: false,
    plugins: {
      legend: { position: "top", labels: { font: { size: 12, weight: "500" }, color: T.body, padding: 16, usePointStyle: true, pointStyle: "circle" } },
      tooltip: { backgroundColor: T.ink, padding: 12, cornerRadius: 8,
        callbacks: { label: (ctx) => `${ctx.dataset.label}: R ${ctx.parsed.y.toLocaleString()}` } },
    },
    scales: {
      y: { beginAtZero: true, grid: { color: T.lineSoft }, ticks: { color: T.body, font: { size: 11 }, callback: (v) => `R ${(v / 1000).toFixed(0)}k` } },
      x: { grid: { display: false }, ticks: { color: T.body, font: { size: 11 }, maxRotation: 45 } },
    },
  };

  const totalRevenue = localData.channels.reduce((s, ch) => s + ch.revenue, 0);
  const totalSpend = localData.channels.reduce((s, ch) => s + ch.spend, 0);
  const avgROI = localData.channels.length > 0
    ? localData.channels.reduce((s, ch) => s + ((ch.revenue - ch.spend) / ch.spend * 100), 0) / localData.channels.length
    : 0;
  const top3Revenue = [...localData.channels].sort((a, b) => b.revenue - a.revenue).slice(0, 3).reduce((s, ch) => s + ch.revenue, 0);
  const top3Concentration = totalRevenue > 0 ? (top3Revenue / totalRevenue) * 100 : 0;

  const startEdit = (idx, item) => { setEditingIdx(idx); setEditDraft({ ...item }); };
  const cancelEdit = () => { setEditingIdx(null); setEditDraft({}); };
  const saveEdit = (idx) => {
    setLocalData(prev => {
      const next = { ...prev, channels: [...prev.channels] };
      next.channels[idx] = { ...editDraft };
      if (onUpdate) onUpdate("riskAnalysis", next);
      return next;
    });
    setEditingIdx(null); setEditDraft({});
  };
  const deleteItem = (idx) => {
    if (!window.confirm("Remove this channel?")) return;
    setLocalData(prev => {
      const next = { ...prev, channels: prev.channels.filter((_, i) => i !== idx) };
      if (onDeleteItem) onDeleteItem("riskAnalysis", next);
      return next;
    });
  };

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "12px", marginBottom: "20px" }}>
        <div style={{ ...cardS, padding: "12px 14px" }}>
          <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: T.muted }}>{w("Total Revenue")}</div>
          <div style={{ fontSize: "18px", fontWeight: 700, color: T.ink }}>R {totalRevenue.toLocaleString()}</div>
        </div>
        <div style={{ ...cardS, padding: "12px 14px" }}>
          <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: T.muted }}>{w("Total Spend")}</div>
          <div style={{ fontSize: "18px", fontWeight: 700, color: T.ink }}>R {totalSpend.toLocaleString()}</div>
        </div>
        <div style={{ ...cardS, padding: "12px 14px" }}>
          <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: T.muted }}>{w("Top 3 Concentration")}</div>
          <div style={{ fontSize: "18px", fontWeight: 700, color: top3Concentration > 70 ? T.red : top3Concentration > 50 ? T.amber : T.green }}>{top3Concentration.toFixed(1)}%</div>
        </div>
        <div style={{ ...cardS, padding: "12px 14px" }}>
          <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: T.muted }}>{w("Avg ROI")}</div>
          <div style={{ fontSize: "18px", fontWeight: 700, color: avgROI > 100 ? T.green : avgROI > 50 ? T.amber : T.red }}>{avgROI.toFixed(1)}%</div>
        </div>
      </div>
      <div style={{ height: "320px", marginBottom: "20px" }}>
        <Chart type="bar" data={chartData} options={options} />
      </div>

      <div style={{ fontSize: "12.5px", color: T.muted, padding: "12px 14px", background: T.panel, borderRadius: "8px", border: `1px solid ${T.lineSoft}`, marginBottom: "16px" }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
          <Info size={14} style={{ marginTop: "2px", flexShrink: 0 }} />
          <div>
            <strong>{w("Concentration Risk Analysis")}:</strong> Top 3 {NGO_VIEW ? "income channels" : "channels"} represent {top3Concentration.toFixed(1)}% of total {NGO_VIEW ? "income" : "revenue"}.
            {top3Concentration > 70 ? (NGO_VIEW ? " High concentration risk — look for more funders and income sources." : " High concentration risk — consider diversifying revenue streams.")
              : top3Concentration > 50 ? (NGO_VIEW ? " Moderate concentration risk — keep a close eye on your main funders." : " Moderate concentration risk — monitor top channels closely.")
              : (NGO_VIEW ? " Low concentration risk — income is well spread across funders." : " Low concentration risk — revenue is well distributed.")}
          </div>
        </div>
      </div>

      <div style={{ border: `1px solid ${T.lineSoft}`, borderRadius: "8px", overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr style={{ background: T.header }}>
            <th style={{ padding: "8px 12px", color: "#fff", fontSize: "11px", textAlign: "left" }}>{w("Channel")}</th>
            <th style={{ padding: "8px 12px", color: "#fff", fontSize: "11px", textAlign: "right" }}>{w("Revenue")}</th>
            <th style={{ padding: "8px 12px", color: "#fff", fontSize: "11px", textAlign: "right" }}>{w("Spend")}</th>
            <th style={{ padding: "8px 12px", color: "#fff", fontSize: "11px", textAlign: "right" }}>{w("ROI %")}</th>
            {!isInvestorView && (
              <th style={{ padding: "8px 12px", color: "#fff", fontSize: "11px", textAlign: "center", width: 100 }}>Actions</th>
            )}
          </tr></thead>
          <tbody>
            {localData.channels.map((item, i) => {
              const net = item.revenue - item.spend;
              const roi = item.spend > 0 ? (net / item.spend) * 100 : 0;
              const editing = editingIdx === i;
              return (
                <tr key={i} style={{ borderBottom: `1px solid ${T.lineSoft}`, background: i % 2 ? T.panel : T.bg }}>
                  <td style={{ padding: "6px 12px", fontSize: "13px", color: T.body }}>
                    {editing ? (
                      <input value={editDraft.name || ""} onChange={e => setEditDraft(d => ({ ...d, name: e.target.value }))}
                        style={{ ...inputS, padding: "4px 6px", fontSize: "12px" }} />
                    ) : item.name}
                  </td>
                  <td style={{ padding: "6px 12px", fontSize: "13px", color: T.body, textAlign: "right" }}>
                    {editing ? (
                      <input type="number" value={editDraft.revenue ?? 0} onChange={e => setEditDraft(d => ({ ...d, revenue: Number(e.target.value) || 0 }))}
                        style={{ ...inputS, padding: "4px 6px", fontSize: "12px", textAlign: "right" }} />
                    ) : `R ${item.revenue.toLocaleString()}`}
                  </td>
                  <td style={{ padding: "6px 12px", fontSize: "13px", color: T.body, textAlign: "right" }}>
                    {editing ? (
                      <input type="number" value={editDraft.spend ?? 0} onChange={e => setEditDraft(d => ({ ...d, spend: Number(e.target.value) || 0 }))}
                        style={{ ...inputS, padding: "4px 6px", fontSize: "12px", textAlign: "right" }} />
                    ) : `R ${item.spend.toLocaleString()}`}
                  </td>
                  <td style={{ padding: "6px 12px", fontSize: "13px", textAlign: "right", color: roi >= 0 ? T.green : T.red, fontWeight: 600 }}>
                    {editing
                      ? `${(editDraft.spend > 0 ? ((editDraft.revenue - editDraft.spend) / editDraft.spend * 100) : 0).toFixed(1)}%`
                      : `${roi.toFixed(1)}%`}
                  </td>
                  {!isInvestorView && (
                    <td style={{ padding: "6px 12px", textAlign: "center", whiteSpace: "nowrap" }}>
                      {editing ? (
                        <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                          <button onClick={() => saveEdit(i)} style={{ ...btnPrimary, padding: "3px 7px" }} title="Save"><Check size={13} /></button>
                          <button onClick={cancelEdit} style={{ ...btnGhost, padding: "3px 7px" }} title="Cancel"><X size={13} /></button>
                        </div>
                      ) : (
                        <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                          <button onClick={() => startEdit(i, item)} style={{ ...btnGhost, padding: "3px 7px" }} title="Edit"><Pencil size={13} /></button>
                          <button onClick={() => deleteItem(i)} style={{ ...btnGhost, padding: "3px 7px", color: T.red }} title="Delete"><Trash2 size={13} /></button>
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
    </div>
  );
};

/* ════════════════════════════════════════════════════════════════════════════
   AddChooser + AddKpiWizard
   ════════════════════════════════════════════════════════════════════════ */
const AddChooser = ({ onClose, onPick }) => {
  return (
    <Modal title="What would you like to do?" icon={<Plus size={17} />} onClose={onClose} width={580}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
        {[
          {
            key: "data",
            icon: <Database size={22} />,
            title: "Add Data",
            body: "Capture actual and target figures across all your KPIs. Choose a section, then open the KPI's capture sheet.",
          },
          {
            key: "kpi",
            icon: <Sparkles size={22} />,
            title: "Add KPI",
            body: "Create a new metric under an existing category, or start a category of your own.",
          },
        ].map((o) => (
          <button
            key={o.key}
            onClick={() => onPick(o.key)}
            style={{
              padding: "22px 20px", borderRadius: "12px", border: `1px solid ${T.lineStrong}`,
              background: T.bg, cursor: "pointer", textAlign: "left", fontFamily: "inherit",
              display: "flex", flexDirection: "column", gap: "10px",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = T.accent; e.currentTarget.style.background = T.accentTint; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = T.lineStrong; e.currentTarget.style.background = T.bg; }}
          >
            <span style={{ color: T.accent }}>{o.icon}</span>
            <span style={{ fontSize: "15.5px", fontWeight: 600, color: T.accent }}>{o.title}</span>
            <span style={{ fontSize: "13px", color: T.body, lineHeight: 1.5 }}>{o.body}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
};

const AddKpiWizard = ({ tabs, currentTabId, onBack, onClose, onSave }) => {
  const [step, setStep] = useState(1);
  const [selectedTabId, setSelectedTabId] = useState(currentTabId || tabs[0]?.id);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [kpiName, setKpiName] = useState("");
  const [kpiUnits, setKpiUnits] = useState("%");
  const [kpiDirection, setKpiDirection] = useState("higher");
  const [kpiAggregate, setKpiAggregate] = useState("avg");
  const [kpiMeaning, setKpiMeaning] = useState("");
  const [kpiMeasured, setKpiMeasured] = useState("");

  const selectedTab = tabs.find(t => t.id === selectedTabId);
  const categories = selectedTab?.categories?.map(c => c.name) || [];

  const handleSave = () => {
    if (!kpiName.trim()) return;
    const category = newCategory.trim() || selectedCategory;
    if (!category) return;
    onSave({
      id: `custom_${uid()}`, name: kpiName.trim(), units: kpiUnits,
      direction: kpiDirection, aggregate: kpiAggregate,
      meaning: kpiMeaning.trim(), measured: kpiMeasured.trim(),
      tabId: selectedTabId, category, custom: true,
    });
    onClose();
  };

  return (
    <Modal title="Add Custom KPI" icon={<Plus size={17} />} onClose={onClose} width={580}
      footer={<>
        {step > 1 && <button onClick={() => setStep(s => s - 1)} style={btnGhost}>Back</button>}
        {step < 2 && <button onClick={() => setStep(2)} style={btnPrimary} disabled={!selectedTabId || (!selectedCategory && !newCategory.trim())}>Next</button>}
        {step === 2 && (
          <>
            <button onClick={onClose} style={btnGhost}>Cancel</button>
            <button onClick={handleSave} style={btnPrimary} disabled={!kpiName.trim()}>Create KPI</button>
          </>
        )}
      </>}>
      {step === 1 && (
        <div>
          <div style={{ marginBottom: "16px" }}>
            <label style={labelS}>Select Tab</label>
            <Select value={selectedTabId} onChange={(e) => setSelectedTabId(e.target.value)}>
              {tabs.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          </div>
          <div style={{ marginBottom: "16px" }}>
            <label style={labelS}>Category</label>
            <Select value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)}>
              <option value="">Select existing category</option>
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </Select>
            <div style={{ marginTop: "8px", display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontSize: "13px", color: T.muted }}>or create new:</span>
              <input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="New category name" style={{ ...inputS, flex: 1 }} />
            </div>
          </div>
        </div>
      )}
      {step === 2 && (
        <div>
          <div style={{ marginBottom: "12px" }}>
            <label style={labelS}>KPI Name</label>
            <input value={kpiName} onChange={(e) => setKpiName(e.target.value)} placeholder="e.g. Customer Acquisition Cost" style={inputS} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
            <div>
              <label style={labelS}>Units</label>
              <Select value={kpiUnits} onChange={(e) => setKpiUnits(e.target.value)}>
                <option value="%">%</option><option value="R">R</option><option value="#">#</option>
                <option value="days">days</option><option value="hours">hours</option><option value="custom">Custom</option>
              </Select>
            </div>
            <div>
              <label style={labelS}>Direction</label>
              <Select value={kpiDirection} onChange={(e) => setKpiDirection(e.target.value)}>
                {DIRECTIONS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
              </Select>
            </div>
          </div>
          <div style={{ marginBottom: "12px" }}>
            <label style={labelS}>Aggregation</label>
            <Select value={kpiAggregate} onChange={(e) => setKpiAggregate(e.target.value)}>
              <option value="avg">Average across periods</option>
              <option value="sum">Sum across periods</option>
            </Select>
          </div>
          <div style={{ marginBottom: "12px" }}>
            <label style={labelS}>Meaning</label>
            <textarea value={kpiMeaning} onChange={(e) => setKpiMeaning(e.target.value)} rows="2" placeholder="What does this KPI mean?" style={{ ...inputS, resize: "vertical" }} />
          </div>
          <div>
            <label style={labelS}>Measurement</label>
            <textarea value={kpiMeasured} onChange={(e) => setKpiMeasured(e.target.value)} rows="3" placeholder="How is it measured?" style={{ ...inputS, resize: "vertical", fontFamily: "monospace" }} />
          </div>
        </div>
      )}
    </Modal>
  );
};

/* ════════════════════════════════════════════════════════════════════════════
   Add Data Wizard — Dual rows + month-count selector + focus-safe
   ════════════════════════════════════════════════════════════════════════ */
const AddDataWizard = ({ tabs, fy, docs, prefs, onSavePrefs, onBack: backWizard, onClose: closeWizard, onSaveField, onBatchSaveFields, onSavePanel, currentTabId, profileData }) => {
  const editableTabs = tabs.filter((t) => {
    const hasEditableKpis = t.categories.some((c) => (c.kpis || []).some((k) => k.field));
    const hasPanel = t.categories.some((c) =>
      c.panel === "top3" || c.panel === "channelPerf" || c.panel === "riskAnalysis" ||
      c.panel === "campaignPerf" || c.panel === "pipelineTable");
    return hasEditableKpis || hasPanel;
  });

  const [tabId, setTabId] = useState(
    prefs?.tabId && editableTabs.some((t) => t.id === prefs.tabId) ? prefs.tabId
      : editableTabs.some((t) => t.id === currentTabId) ? currentTabId
      : editableTabs[0]?.id
  );
  const [startYear, setStartYear] = useState(prefs?.startYear ?? fy.startYear);
  const [monthCount, setMonthCount] = useState(prefs?.monthCount ?? 12);
  const [monthStart, setMonthStart] = useState(prefs?.monthStart ?? 0);
  const [entryRange, setEntryRange] = useState(null);
  const [draft, setDraft] = useState({});
  const draftRef = useRef({});
  draftRef.current = draft;
  const [saveState, setSaveState] = useState("idle");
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
      const hasPanel = cat.panel === "top3" || cat.panel === "channelPerf" ||
                       cat.panel === "riskAnalysis" || cat.panel === "campaignPerf" ||
                       cat.panel === "pipelineTable";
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
    c.panel === "top3" || c.panel === "channelPerf" ||
    c.panel === "riskAnalysis" || c.panel === "campaignPerf" ||
    c.panel === "pipelineTable");

  const panelToOpen = tab?.categories.find((c) =>
    c.panel === "top3" || c.panel === "channelPerf" ||
    c.panel === "riskAnalysis" || c.panel === "campaignPerf" ||
    c.panel === "pipelineTable")?.panel;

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
      console.error("Commercial AI data apply failed:", err);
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

  const renderPanelEditor = () => {
    if (!panelToOpen) return null;
    const srcKey =
      panelToOpen === "top3" || panelToOpen === "channelPerf" || panelToOpen === "riskAnalysis"
        ? "concentration"
        : panelToOpen === "campaignPerf"
        ? "sustainability"
        : "pipeline";
    const currentData = docs?.[srcKey]?.[panelToOpen];

    switch (panelToOpen) {
      case "top3":
        return <Top3PanelEditor data={currentData} onSave={(d) => onSavePanel("top3", d)} />;
      case "channelPerf":
        return <ChannelPerfPanelEditor data={currentData} onSave={(d) => onSavePanel("channelPerf", d)} />;
      case "riskAnalysis":
        return <RiskAnalysisPanelEditor data={currentData} onSave={(d) => onSavePanel("riskAnalysis", d)} />;
      case "campaignPerf":
        return <CampaignPanelEditor data={currentData} onSave={(d) => onSavePanel("campaignPerf", d)} />;
      case "pipelineTable":
        return <PipelinePanelEditor data={currentData} onSave={(d) => onSavePanel("pipelineTable", d)} />;
      default:
        return <div>Unknown panel type</div>;
    }
  };

  if (!tab) {
    return (
      <Modal title="Add Data" icon={<Database size={17} />} onClose={onClose} width={520}
        footer={<button onClick={onClose} style={btnPrimary}>Close</button>}>
        <p style={{ fontSize: "14px", color: T.body, margin: 0 }}>Nothing here takes direct input.</p>
      </Modal>
    );
  }

  const kpiRowsOnly = kpiRows.filter((r) => !r.isPanel);

  /* Colour tokens — same as the other modules */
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
              title="Generate realistic commercial, marketing & sales KPI data using AI conditioned on SME profile"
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

      {hasPanelData && kpiRowsOnly.length === 0 && (
        <div style={{ marginBottom: "12px" }}>
          <div style={{ ...cardS, background: T.panel, marginBottom: "12px", display: "flex",
            alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <Info size={16} color={T.accentSoft} />
            <span style={{ flex: 1, minWidth: "220px", fontSize: "12.5px", color: T.body }}>
              This section contains panel data ({tab.categories.find(c => c.panel)?.name}). Edit it directly below and it will save automatically.
            </span>
          </div>
          {renderPanelEditor()}
        </div>
      )}

      {hasPanelData && kpiRowsOnly.length > 0 && (
        <div style={{ ...cardS, background: T.panel, marginBottom: "12px", display: "flex",
          alignItems: "center", gap: "12px", flexWrap: "wrap", fontSize: "12.5px", color: T.body }}>
          <Info size={16} color={T.accentSoft} />
          <span style={{ flex: 1, minWidth: "220px" }}>
            This section also has panel data — scroll down to edit it. It saves automatically.
          </span>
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
                {kpiRowsOnly.length} KPIs · each shows Target above, Actual below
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
                                letterSpacing: "0.3px" }}>TARGET</span>
                              <span style={{ fontSize: "12px", color: T.ink }}>{kpi.name}</span>
                            </div>
                            <div style={{ fontSize: "10px", color: T.muted, marginTop: "2px", paddingLeft: "2px" }}>
                              {category} · {kpi.units}
                              {isScalar && <span style={{ fontStyle: "italic" }}> · once for all months</span>}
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
                              {isScalar && <span style={{ fontStyle: "italic" }}> · once for all months</span>}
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
            Every KPI shows two rows — Target above, Actual below — across the whole period. Use the month range controls at the top to narrow or widen the view.
          </div>
        </>
      )}

      {hasPanelData && kpiRowsOnly.length > 0 && (
        <div style={{ marginTop: "18px" }}>
          <div style={{ fontSize: "13px", fontWeight: 600, color: T.accent, marginBottom: "8px" }}>
            Panel data — {tab.categories.find(c => c.panel)?.name}
          </div>
          {renderPanelEditor()}
        </div>
      )}

      {kpiRowsOnly.length === 0 && !hasPanelData && (
        <div style={{ textAlign: "center", padding: "30px", color: T.muted, fontSize: "13.5px" }}>
          Nothing on this tab takes direct input.
        </div>
      )}

      <AiDataGenModal
        moduleType="commercial"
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

/* ── Panel editors used inside AddDataWizard ─────────────────────────── */
const Top3PanelEditor = ({ data, onSave }) => {
  const [local, setLocal] = useState(data || {channels:[],customers:[],segments:[]});
  useEffect(() => { if (data) setLocal(data); }, [data]);

  const updateItem = (group, idx, field, val) => {
    setLocal(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      next[group][idx][field] = val;
      return next;
    });
  };

  const renderGroup = (group, title) => (
    <div style={{ marginBottom: "16px" }}>
      <h4 style={{ fontSize: "13px", fontWeight: 600, color: T.body, marginBottom: "6px" }}>{title}</h4>
      <div style={{ border: `1px solid ${T.lineSoft}`, borderRadius: "8px", overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr style={{ background: T.header }}>
            <th style={{ padding: "6px 10px", color: "#fff", fontSize: "11px", textAlign: "left" }}>Name</th>
            <th style={{ padding: "6px 10px", color: "#fff", fontSize: "11px", textAlign: "right" }}>{w("Revenue")}</th>
            <th style={{ padding: "6px 10px", color: "#fff", fontSize: "11px", textAlign: "right" }}>%</th>
          </tr></thead>
          <tbody>
            {local[group].map((item, i) => (
              <tr key={i} style={{ borderBottom: `1px solid ${T.lineSoft}`, background: i % 2 ? T.panel : T.bg }}>
                <td style={{ padding: "4px 6px" }}>
                  <input value={item.name} onChange={e => updateItem(group, i, "name", e.target.value)} style={{ ...inputS, padding: "4px 6px", fontSize: "12px" }} />
                </td>
                <td style={{ padding: "4px 6px" }}>
                  <input type="number" value={item.revenue} onChange={e => updateItem(group, i, "revenue", Number(e.target.value) || 0)} style={{ ...inputS, padding: "4px 6px", fontSize: "12px", textAlign: "right" }} />
                </td>
                <td style={{ padding: "4px 6px" }}>
                  <input type="number" step="0.1" value={item.percentage} onChange={e => updateItem(group, i, "percentage", Number(e.target.value) || 0)} style={{ ...inputS, padding: "4px 6px", fontSize: "12px", textAlign: "right" }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div>
      {renderGroup("channels", w("Top 3 Channels"))}
      {renderGroup("customers", w("Top 3 Customers"))}
      {renderGroup("segments", w("Top 3 Segments"))}
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button onClick={() => onSave(local)} style={btnPrimary}><Save size={13} /> Save Panel</button>
      </div>
    </div>
  );
};

const ChannelPerfPanelEditor = ({ data, onSave }) => {
  const [local, setLocal] = useState(data || []);
  useEffect(() => { if (data) setLocal(data); }, [data]);

  const updateItem = (idx, field, val) => {
    setLocal(prev => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: val };
      return next;
    });
  };
  const addRow = () => setLocal(prev => [...prev, { name: "New Channel", revenue: 0, spend: 0 }]);
  const removeRow = (idx) => setLocal(prev => prev.filter((_, i) => i !== idx));

  return (
    <div>
      <div style={{ border: `1px solid ${T.lineSoft}`, borderRadius: "8px", overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr style={{ background: T.header }}>
            <th style={{ padding: "6px 10px", color: "#fff", fontSize: "11px", textAlign: "left" }}>{w("Channel")}</th>
            <th style={{ padding: "6px 10px", color: "#fff", fontSize: "11px", textAlign: "right" }}>{w("Revenue")}</th>
            <th style={{ padding: "6px 10px", color: "#fff", fontSize: "11px", textAlign: "right" }}>{w("Spend")}</th>
            <th style={{ padding: "6px 10px", color: "#fff", fontSize: "11px", textAlign: "center" }}>—</th>
          </tr></thead>
          <tbody>
            {local.map((item, i) => (
              <tr key={i} style={{ borderBottom: `1px solid ${T.lineSoft}`, background: i % 2 ? T.panel : T.bg }}>
                <td style={{ padding: "4px 6px" }}>
                  <input value={item.name} onChange={e => updateItem(i, "name", e.target.value)} style={{ ...inputS, padding: "4px 6px", fontSize: "12px" }} />
                </td>
                <td style={{ padding: "4px 6px" }}>
                  <input type="number" value={item.revenue} onChange={e => updateItem(i, "revenue", Number(e.target.value) || 0)} style={{ ...inputS, padding: "4px 6px", fontSize: "12px", textAlign: "right" }} />
                </td>
                <td style={{ padding: "4px 6px" }}>
                  <input type="number" value={item.spend} onChange={e => updateItem(i, "spend", Number(e.target.value) || 0)} style={{ ...inputS, padding: "4px 6px", fontSize: "12px", textAlign: "right" }} />
                </td>
                <td style={{ padding: "4px 6px", textAlign: "center" }}>
                  <button onClick={() => removeRow(i)} style={{ ...btnGhost, padding: "2px 6px", color: T.red }} title="Remove"><Trash2 size={12} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: "8px" }}>
        <button onClick={addRow} style={{ ...btnGhost, padding: "5px 10px", fontSize: "12px" }}><Plus size={12} /> Add Channel</button>
        <button onClick={() => onSave(local)} style={btnPrimary}><Save size={13} /> Save Panel</button>
      </div>
    </div>
  );
};

const RiskAnalysisPanelEditor = ({ data, onSave }) => {
  const [local, setLocal] = useState(data?.channels || [
    { name: "Social Media", revenue: 150000, spend: 45000 },
    { name: "Email", revenue: 120000, spend: 30000 },
    { name: "PPC", revenue: 80000, spend: 35000 },
    { name: "SEO", revenue: 60000, spend: 15000 },
    { name: "Referral", revenue: 50000, spend: 10000 },
    { name: "Direct", revenue: 40000, spend: 5000 },
  ]);
  useEffect(() => { if (data?.channels) setLocal(data.channels); }, [data]);

  const updateItem = (idx, field, val) => {
    setLocal(prev => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: val };
      return next;
    });
  };

  return (
    <div>
      <div style={{ border: `1px solid ${T.lineSoft}`, borderRadius: "8px", overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr style={{ background: T.header }}>
            <th style={{ padding: "6px 10px", color: "#fff", fontSize: "11px", textAlign: "left" }}>{w("Channel")}</th>
            <th style={{ padding: "6px 10px", color: "#fff", fontSize: "11px", textAlign: "right" }}>{w("Revenue")}</th>
            <th style={{ padding: "6px 10px", color: "#fff", fontSize: "11px", textAlign: "right" }}>{w("Spend")}</th>
          </tr></thead>
          <tbody>
            {local.map((item, i) => (
              <tr key={i} style={{ borderBottom: `1px solid ${T.lineSoft}`, background: i % 2 ? T.panel : T.bg }}>
                <td style={{ padding: "4px 6px" }}>
                  <input value={item.name} onChange={e => updateItem(i, "name", e.target.value)} style={{ ...inputS, padding: "4px 6px", fontSize: "12px" }} />
                </td>
                <td style={{ padding: "4px 6px" }}>
                  <input type="number" value={item.revenue} onChange={e => updateItem(i, "revenue", Number(e.target.value) || 0)} style={{ ...inputS, padding: "4px 6px", fontSize: "12px", textAlign: "right" }} />
                </td>
                <td style={{ padding: "4px 6px" }}>
                  <input type="number" value={item.spend} onChange={e => updateItem(i, "spend", Number(e.target.value) || 0)} style={{ ...inputS, padding: "4px 6px", fontSize: "12px", textAlign: "right" }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "8px" }}>
        <button onClick={() => onSave({ channels: local })} style={btnPrimary}><Save size={13} /> Save Panel</button>
      </div>
    </div>
  );
};

const CampaignPanelEditor = ({ data, onSave }) => {
  const [local, setLocal] = useState(data || []);
  useEffect(() => { if (data) setLocal(data); }, [data]);

  const updateItem = (idx, field, val) => {
    setLocal(prev => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: val };
      return next;
    });
  };
  const addRow = () => setLocal(prev => [...prev, { name: "New Campaign", cost: 0, revenue: 0 }]);
  const removeRow = (idx) => setLocal(prev => prev.filter((_, i) => i !== idx));

  return (
    <div>
      <div style={{ border: `1px solid ${T.lineSoft}`, borderRadius: "8px", overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr style={{ background: T.header }}>
            <th style={{ padding: "6px 10px", color: "#fff", fontSize: "11px", textAlign: "left" }}>{w("Campaign")}</th>
            <th style={{ padding: "6px 10px", color: "#fff", fontSize: "11px", textAlign: "right" }}>Cost</th>
            <th style={{ padding: "6px 10px", color: "#fff", fontSize: "11px", textAlign: "right" }}>{w("Revenue")}</th>
            <th style={{ padding: "6px 10px", color: "#fff", fontSize: "11px", textAlign: "center" }}>—</th>
          </tr></thead>
          <tbody>
            {local.map((item, i) => (
              <tr key={i} style={{ borderBottom: `1px solid ${T.lineSoft}`, background: i % 2 ? T.panel : T.bg }}>
                <td style={{ padding: "4px 6px" }}>
                  <input value={item.name} onChange={e => updateItem(i, "name", e.target.value)} style={{ ...inputS, padding: "4px 6px", fontSize: "12px" }} />
                </td>
                <td style={{ padding: "4px 6px" }}>
                  <input type="number" value={item.cost} onChange={e => updateItem(i, "cost", Number(e.target.value) || 0)} style={{ ...inputS, padding: "4px 6px", fontSize: "12px", textAlign: "right" }} />
                </td>
                <td style={{ padding: "4px 6px" }}>
                  <input type="number" value={item.revenue} onChange={e => updateItem(i, "revenue", Number(e.target.value) || 0)} style={{ ...inputS, padding: "4px 6px", fontSize: "12px", textAlign: "right" }} />
                </td>
                <td style={{ padding: "4px 6px", textAlign: "center" }}>
                  <button onClick={() => removeRow(i)} style={{ ...btnGhost, padding: "2px 6px", color: T.red }} title="Remove"><Trash2 size={12} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: "8px" }}>
        <button onClick={addRow} style={{ ...btnGhost, padding: "5px 10px", fontSize: "12px" }}><Plus size={12} /> Add Campaign</button>
        <button onClick={() => onSave(local)} style={btnPrimary}><Save size={13} /> Save Panel</button>
      </div>
    </div>
  );
};

const PipelinePanelEditor = ({ data, onSave }) => {
  return (
    <div>
      <div style={{ fontSize: "12.5px", color: T.muted, marginBottom: "8px" }}>
        Pipeline visibility data is managed via the Pipeline Table on the Pipeline Visibility tab.
        You can edit it there with full add/edit/delete capabilities.
      </div>
      <div style={{ ...cardS, background: T.panel }}>
        <Info size={14} style={{ marginRight: "6px" }} />
        Use the <strong>Pipeline Visibility</strong> tab in the main dashboard for full pipeline record management.
      </div>
    </div>
  );
};

/* ── Trend chart — dynamic base type + focus-safe ──────────────────── */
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

const TrendChartModal = ({ kpi, period: initialPeriod, fy, readOnly, onClose, onSaveNote, onSaveChart }) => {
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
          placeholder="e.g. Pipeline dipped in March because two large deals slipped into April."
          style={{ ...inputS, resize: "vertical" }} />
      </div>
    </Modal>
  );
};

const AnalysisModal = ({ kpi, period, fy, onClose }) => {
  const months = fyMonths(fy.startYear, fy.startMonth);
  const data = months.map(m => {
    const entry = kpi.entries?.[m.key] || { actual: null, budget: null };
    return { ...m, actual: Number(entry.actual), budget: Number(entry.budget) };
  });

  const actuals = data.map(d => d.actual).filter(v => Number.isFinite(v));
  const budgets = data.map(d => d.budget).filter(v => Number.isFinite(v));
  const avgActual = actuals.length ? actuals.reduce((a, b) => a + b, 0) / actuals.length : null;
  const avgBudget = budgets.length ? budgets.reduce((a, b) => a + b, 0) / budgets.length : null;
  const totalActual = actuals.length ? actuals.reduce((a, b) => a + b, 0) : null;
  const totalBudget = budgets.length ? budgets.reduce((a, b) => a + b, 0) : null;
  const maxActual = actuals.length ? Math.max(...actuals) : null;
  const maxBudget = budgets.length ? Math.max(...budgets) : null;
  const minActual = actuals.length ? Math.min(...actuals) : null;
  const minBudget = budgets.length ? Math.min(...budgets) : null;
  const lastActual = actuals.length ? actuals[actuals.length - 1] : null;
  const lastBudget = budgets.length ? budgets[budgets.length - 1] : null;
  const variance = getVariance(kpi, period, fy);

  const statCard = (label, actual, budget, fmt) => (
    <div style={{ ...cardS, padding: "10px 14px", textAlign: "center" }}>
      <div style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", color: T.muted }}>{label}</div>
      <div style={{ fontSize: "15px", fontWeight: 600, color: T.ink }}>{fmt(actual)}</div>
      {budget !== null && <div style={{ fontSize: "11px", color: T.muted }}>Target: {fmt(budget)}</div>}
    </div>
  );

  return (
    <Modal title={`Analysis: ${kpi.name}`} subtitle={`${kpi.units} · ${DIRECTIONS.find(d => d.value === kpi.direction)?.label}`} icon={<Lightbulb size={17} />} onClose={onClose} width={680} footer={<button onClick={onClose} style={btnPrimary}>Close</button>}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: "8px", marginBottom: "18px" }}>
        {statCard("Status", getStatus(kpi, period, fy).label, null, (val) => val)}
        {statCard("Variance", variance !== null ? fmtValue(variance, kpi, { signed: true, bare: true }) : "—", null, (val) => val)}
        {statCard("Avg Actual", avgActual, avgBudget, (val) => val !== null ? fmtValue(val, kpi, { bare: true }) : "—")}
        {statCard("Total Actual", totalActual, totalBudget, (val) => val !== null ? fmtValue(val, kpi, { bare: true }) : "—")}
        {statCard("Last Actual", lastActual, lastBudget, (val) => val !== null ? fmtValue(val, kpi, { bare: true }) : "—")}
        {statCard("Max Actual", maxActual, maxBudget, (val) => val !== null ? fmtValue(val, kpi, { bare: true }) : "—")}
        {statCard("Min Actual", minActual, minBudget, (val) => val !== null ? fmtValue(val, kpi, { bare: true }) : "—")}
      </div>
      <div style={{ ...cardS, background: T.panel, marginBottom: "12px" }}>
        <div style={{ fontSize: "12.5px", color: T.body, lineHeight: 1.7 }}>
          <strong>KPI Details:</strong> {kpi.meaning || "No meaning defined."}
          {kpi.measured && <><br /><strong>Measurement:</strong> {kpi.measured}</>}
          {kpi.source && <><br /><strong>Source:</strong> {kpi.source}</>}
        </div>
      </div>
      <div style={{ fontSize: "12.5px", color: T.muted, padding: "10px 14px", background: T.raised, borderRadius: "8px" }}>
        {actuals.length === 0 ? "No data recorded yet." : `${actuals.length} months of data`}
        {kpi.notes && <><br /><strong>Notes:</strong> {kpi.notes}</>}
      </div>
    </Modal>
  );
};

const AddActionModal = ({ kpi, period, fy, categoryName, tabName, userId, onClose, onSaved }) => {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!title.trim() || !userId) return;
    setSaving(true);
    try {
      const action = {
        id: uid(), title: title.trim(), description: description.trim(),
        status: "Not Done", assignedTo: assignedTo.trim() || "", dueDate: dueDate || "",
        sourceKpi: kpi.name, sourceCategory: categoryName, sourceTab: tabName,
        sourceModule: "Marketing & Sales",
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      };
      const gcRef = doc(db, "governanceCalendar", userId);
      const gcSnap = await getDoc(gcRef);
      let data = gcSnap.exists() ? gcSnap.data() : { meetings: [] };
      let meetings = data.meetings || [];
      let marketingMeeting = meetings.find(m => m.title?.includes("Marketing") || m.title?.includes("Sales") || m.category === "Marketing & Sales");
      if (!marketingMeeting) {
        marketingMeeting = { id: uid(), title: "Marketing & Sales Review", date: new Date().toISOString().split("T")[0], category: "Marketing & Sales", actions: [], attendees: [] };
        meetings.push(marketingMeeting);
      }
      if (!marketingMeeting.actions) marketingMeeting.actions = [];
      marketingMeeting.actions.push(action);
      await setDoc(gcRef, { ...data, meetings, updatedAt: new Date().toISOString() }, { merge: true });
      onSaved?.(marketingMeeting.title);
      onClose();
    } catch (err) { console.error("Error saving action:", err); alert("Failed to save action"); }
    finally { setSaving(false); }
  };

  return (
    <Modal title={`Action for ${kpi.name}`} subtitle={`${categoryName} · Status: ${getStatus(kpi, period, fy).label}`} icon={<Plus size={17} />} onClose={onClose} width={520}
      footer={<>
        <button onClick={onClose} style={btnGhost}>Cancel</button>
        <button onClick={handleSave} disabled={!title.trim() || saving} style={{ ...btnPrimary, opacity: !title.trim() || saving ? 0.6 : 1 }}>
          {saving ? "Saving..." : "Add Action"}
        </button>
      </>}>
      <div style={{ marginBottom: "12px" }}>
        <label style={labelS}>Action Title *</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Increase marketing spend" style={inputS} />
      </div>
      <div style={{ marginBottom: "12px" }}>
        <label style={labelS}>Description</label>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows="3" placeholder="What needs to be done?" style={{ ...inputS, resize: "vertical" }} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
        <div>
          <label style={labelS}>Assigned To</label>
          <input value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} placeholder="Person responsible" style={inputS} />
        </div>
        <div>
          <label style={labelS}>Due Date</label>
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} style={inputS} />
        </div>
      </div>
      <div style={{ ...cardS, background: T.panel, marginTop: "12px", fontSize: "12.5px", color: T.muted }}>
        <Info size={13} style={{ marginRight: "6px" }} />
        This action will be added to the Integrated Actions module and tracked in your {NGO_VIEW ? "Income and Fundraising" : "Marketing & Sales"} review.
      </div>
    </Modal>
  );
};

const NotesModal = ({ kpi, readOnly, onClose, onSave }) => {
  const [notes, setNotes] = useState(kpi.notes || "");
  return (
    <Modal title={`Notes for ${kpi.name}`} icon={<StickyNote size={17} />} onClose={onClose} width={480}
      footer={<>
        {!readOnly && <button onClick={() => { onSave(notes); onClose(); }} style={btnPrimary}><Save size={13} /> Save Notes</button>}
        <button onClick={onClose} style={btnGhost}>Close</button>
      </>}>
      <div>
        <label style={labelS}>General notes</label>
        {readOnly ? (
          <div style={{ ...cardS, minHeight: "100px", whiteSpace: "pre-wrap", fontSize: "13.5px", color: notes ? T.body : T.faint }}>
            {notes || "No notes yet."}
          </div>
        ) : (
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows="6" placeholder="Add general notes about this KPI..." style={{ ...inputS, resize: "vertical" }} />
        )}
      </div>
    </Modal>
  );
};

/* ════════════════════════════════════════════════════════════════════════════
   Main
   ════════════════════════════════════════════════════════════════════════ */
const PREFS_KEY = "marketingSales.addData.prefs.v2";
const META_DOC = "marketingSalesKpiMeta";

const MarketingSales = () => {
  const ngo = useNgoAccount();
  NGO_VIEW = !ngo.loading && ngo.isNgo;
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
  const [dataPrefs, setDataPrefs] = useState(null);
  const [showAbout, setShowAbout] = useState(false);

  const [isInvestorView, setIsInvestorView] = useState(false);
  const [viewingSMEId, setViewingSMEId] = useState(null);
  const [viewingSMEName, setViewingSMEName] = useState("");
  const [viewOrigin, setViewOrigin] = useState("investor");

  const [activeTabId, setActiveTabId] = usePerformanceSection("commercial-performance")
  useEffect(() => { 
    setFilters({ category: "all", kpi: "all", units: "all", status: "all" });
    setSortConfig({ key: null, direction: "asc" });
   }, [activeTabId]);
  const [period, setPeriod] = useState("this_month");

  const [filters, setFilters] = useState({ category: "all", kpi: "all", units: "all", status: "all" });
  const [openFilter, setOpenFilter] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });
  const [widths, setWidths] = useState(() => ({
    ...Object.fromEntries(COLUMN_ORDER.map((k) => [k, COLUMN_DEFS[k].width])),
    [ACTIONS_KEY]: 196,
  }));
  const [visibility, setVisibility] = useState(() => Object.fromEntries(COLUMN_ORDER.map((k) => [k, true])));
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const resizing = useRef(null);

  const [colOrder, setColOrder] = useState(COLUMN_ORDER);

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
  const [marketingPanel, setMarketingPanel] = useState(null);
  const [showReport, setShowReport] = useState(false);

  const [pipelineRecords, setPipelineRecords] = useState([]);

  const fy = useMemo(() => ({ startMonth: fyStartMonth, startYear: fyStartYearOf(new Date(), fyStartMonth), range: dateRange, period }), [fyStartMonth, dateRange, period]);

  const notify = (type, message) => {
    setNotification({ type, message: String(message) });
    setTimeout(() => setNotification(null), 4000);
  };

  const savePrefs = (p) => {
    setDataPrefs(p);
    try { window.localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch { /* ignore */ }
  };
  useEffect(() => {
    try { const raw = window.localStorage.getItem(PREFS_KEY); if (raw) setDataPrefs(JSON.parse(raw)); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    window.__setMarketingPanel = (mode) => { setMarketingPanel(mode); };
    return () => { delete window.__setMarketingPanel; };
  }, []);

  useEffect(() => {
    const mode = sessionStorage.getItem("investorViewMode");
    const smeId = sessionStorage.getItem("viewingSMEId");
    if (mode === "true" && smeId) {
      setIsInvestorView(true);
      setViewingSMEId(smeId);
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
    const keys = ["pipeline", "concentration", "sustainability"];
    await Promise.all(keys.map(async (k) => {
      try {
        const snap = await getDoc(doc(db, "marketingData", `${uid_}${DOC[k]}`));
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
        const [loaded, metaSnap] = await Promise.all([loadAll(user.uid), getDoc(doc(db, "marketingData", `${user.uid}_${META_DOC}`))]);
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
          if (!isInvestorView) await setDoc(doc(db,"marketingData",`${user.uid}_${META_DOC}`),loadedMeta,{merge:true});
        }
        setMeta(loadedMeta);
      } catch (err) {
        console.error("Error loading marketing data:", err);
        notify("error", `Could not load your marketing data: ${errText(err)}`);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, loadAll]);

  const persistMeta = async (next) => {
    setMeta(next);
    if (!user?.uid || isInvestorView) return;
    try {
      await setDoc(doc(db, "marketingData", `${user.uid}_${META_DOC}`), { ...next, userId: user.uid, updatedAt: new Date().toISOString() }, { merge: true });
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
      await setDoc(doc(db, "marketingData", `${user.uid}${DOC[src]}`), next, { merge: true });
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

  const batchSaveCommercialKpiFields = async (updates) => {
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
    notify("success", `Successfully generated and saved ${updates.length} Commercial KPI entries.`);
  };

  const saveMarketingPanelData = async (mode, data) => {
    if (!user?.uid || isInvestorView) return;
    try {
      const srcMap = { top3: "concentration", channelPerf: "concentration", riskAnalysis: "concentration", campaignPerf: "sustainability", pipelineTable: "pipeline" };
      const src = srcMap[mode];
      if (!src) { notify("error", "Unknown panel type"); return; }
      await writeDoc(src, (d) => { d[mode] = data; });
      notify("success", "Marketing data saved.");
    } catch (err) {
      console.error("Error saving marketing data:", err);
      notify("error", `Could not save: ${errText(err)}`);
    }
  };

  const handlePanelRowUpdate = async (mode, nextData) => { await saveMarketingPanelData(mode, nextData); };
  const handlePanelRowDelete = async (mode, nextData) => { await saveMarketingPanelData(mode, nextData); };

  const tabs = useMemo(() => {
    // NGOs: names translated first, so custom measures and category order stay consistent for them.
    const defs = NGO_VIEW
      ? TAB_DEFS.map((tab) => ({ ...tab, name: ngoWord(tab.name), categories: tab.categories.map((c) => ({ ...c, name: ngoWord(c.name), kpis: (c.kpis || []).map(ngoKpi) })) }))
      : TAB_DEFS;
    const withCustom = defs.map((tab) => {
      const cats = tab.categories.map((c) => ({ ...c, kpis: [...(c.kpis || [])] }));
      (meta.custom || []).filter((c) => c.tabId === tab.id).forEach((c) => {
        const kpi = K({ ...c, actual: () => null });
        kpi.custom = true;
        kpi.field = { src: "custom" };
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
            } else if (kpi.field?.src && kpi.field?.a) {
              const src = kpi.field.src;
              const aPath = kpi.field.a;
              const bPath = kpi.field.b;
              const aRaw = aPath ? atPath(yearDocs(Number(m.key.slice(2,6)))[src], aPath)?.[m.month] : null;
              const bRaw = bPath ? atPath(yearDocs(Number(m.key.slice(2,6)))[src], bPath)?.[m.month] : null;
              const aVal = parseNum(aRaw);
              const bVal = parseNum(bRaw);
              entries[m.key] = {
                actual: aVal,
                budget: bVal !== null ? bVal : kpi.benchmark,
              };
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
          return {
            ...kpi,
            entries,
            meaning: saved.meaning ?? kpi.meaning,
            measured: saved.measured ?? kpi.measured,
            notes: saved.notes || "",
            periodNotes: saved.periodNotes || {},
            chart: saved.chart || null,
            source: kpi.source || null,
          };
        }),
      })),
    }));
  }, [docs, meta, fy, ngo.loading, ngo.isNgo]);

  const visibleTabs = useMemo(() => tabs.filter((t) => t.id === activeTabId || !(meta.hiddenTabs || []).includes(t.id)), [tabs, meta.hiddenTabs, activeTabId]);

  useEffect(() => {
    if (!visibleTabs.length) return;
    if (!visibleTabs.some((t) => t.id === activeTabId)) setActiveTabId(visibleTabs[0].id);
  }, [visibleTabs, activeTabId]);

  const activeTab = visibleTabs.find((t) => t.id === activeTabId) || visibleTabs[0];
  const isKpiTableTab = activeTab?.id === "summary";

  const updateKpiMeta = (kpiId, patch) => persistMeta({ ...meta, kpis: { ...meta.kpis, [kpiId]: { ...(meta.kpis[kpiId] || {}), ...patch } } });

  const allRows = useMemo(() => {
    if (!activeTab) return [];
    const rows = [];
    activeTab.categories.forEach((cat) => {
      (cat.kpis || []).forEach((kpi) =>
        rows.push({
          kpi, categoryName: cat.name, tabName: activeTab.name,
          status: getStatus(kpi, period, fy),
          variance: getVariance(kpi, period, fy),
          values: periodValues(kpi, period, fy),
        })
      );
    });
    return rows;
  }, [activeTab, period, fy, docs, meta]);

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
      (filters.status === "all" || r.status.label === filters.status)
    );

    const get = {
      category: (r) => r.categoryName,
      kpi: (r) => r.kpi.name,
      units: (r) => r.kpi.units,
      budget: (r) => Number(r.values.budget) || 0,
      actual: (r) => Number(r.values.actual) || 0,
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

  const visibleColumns = colOrder.filter((k) => visibility[k]);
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

  const handleDragStart = (e, key) => { e.dataTransfer.setData("text/plain", key); e.dataTransfer.effectAllowed = "move"; };
  const handleDragOver = (e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; };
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

  const toggleSort = (key) => setSortConfig((p) => ({ key, direction: p.key === key && p.direction === "asc" ? "desc" : "asc" }));
  const clearFilters = () => {
    setFilters({ category: "all", kpi: "all", units: "all", status: "all" });
    setSortConfig({ key: null, direction: "asc" });
  };

  /* ── CSV: proper quoting + BOM + split rows ── */
  const exitInvestorView = () => {
    const origin = sessionStorage.getItem("viewOrigin");
    ["viewingSMEId", "viewingSMEName", "investorViewMode", "viewOrigin"].forEach((k) => sessionStorage.removeItem(k));
    window.location.href = origin === "cmf" ? "/cmf-cohorts" : origin === "catalyst" ? "/catalyst/cohorts" : "/my-cohorts";
  };

  const thS = {
    padding: 0, background: T.header, borderBottom: `2px solid ${T.header}`,
    borderRight: "1px solid rgba(255,255,255,0.14)", position: "relative", verticalAlign: "top",
  };
  const tdS = { padding: "13px 14px", color: T.body, fontSize: "14px", overflow: "hidden", borderRight: `1px solid ${T.lineSoft}` };
  const iconBtn = (c) => ({ background: "none", border: "none", cursor: "pointer", padding: "5px", borderRadius: "6px", color: c, display: "inline-flex", alignItems: "center" });

  const handlePipelineRecordsChange = (records) => setPipelineRecords(records);

  if (loading) {
    return <div style={{ padding: "80px", textAlign: "center", color: T.body, fontSize: "14px" }}>Loading marketing & sales performance…</div>;
  }

  const panels = (activeTab?.categories || []).map((c) => c.panel).filter(Boolean);
  const userName = user?.displayName || user?.email || "User";

  return (
    <div style={{ minHeight: "100vh", padding: "28px", boxSizing: "border-box", background: T.bg, color: T.body }}>
      {isInvestorView && (
        <div style={{ background: T.panel, border: `1px solid ${T.line}`, borderLeft: `3px solid ${T.accent}`, padding: "13px 18px", borderRadius: "10px", marginBottom: "20px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <span style={{ display: "flex", alignItems: "center", gap: "10px", color: T.accent, fontWeight: 500, fontSize: "14px" }}>
            <Eye size={15} />
            {viewOrigin === "catalyst" ? "Catalyst view" : viewOrigin === "cmf" ? "Facilitator view" : "Investor view"}: {viewingSMEName}'s Marketing & Sales Performance
          </span>
          <button onClick={exitInvestorView} style={btnGhost}><ArrowLeft size={13} /> Back</button>
        </div>
      )}

      {notification && (
        <div style={{ padding: "12px 16px", borderRadius: "10px", marginBottom: "16px", fontSize: "14px", display: "flex", alignItems: "center", justifyContent: "space-between", background: notification.type === "error" ? T.redBg : T.greenBg, border: `1px solid ${notification.type === "error" ? T.red : T.green}33`, color: notification.type === "error" ? T.red : T.green }}>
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
        <div style={{ background: T.panel, border: `1px solid ${T.line}`, padding: "22px", borderRadius: "12px", marginBottom: "22px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "24px" }}>
          <div>
            <h3 style={{ color: T.accent, marginTop: 0, marginBottom: "10px", fontSize: "14.5px", fontWeight: 600 }}>What this dashboard does</h3>
            <ul style={{ color: T.body, fontSize: "13.5px", lineHeight: 1.75, margin: 0, paddingLeft: "18px" }}>
              <li>Assesses pipeline visibility, quality, and concentration</li>
              {meta.legacyDateNotice && <li>{meta.legacyDateNotice}</li>}
              <li>Evaluates demand risk and market exposure</li>
              <li>Monitors lead generation effectiveness and conversion rates</li>
              <li>Measures customer acquisition cost and marketing ROI</li>
              <li>Tracks sales cycle efficiency and pipeline velocity</li>
            </ul>
          </div>
          <div>
            <h3 style={{ color: T.accent, marginTop: 0, marginBottom: "10px", fontSize: "14.5px", fontWeight: 600 }}>What it doesn't do</h3>
            <ul style={{ color: T.body, fontSize: "13.5px", lineHeight: 1.75, margin: 0, paddingLeft: "18px" }}>
              <li>Run marketing campaigns or ad management</li>
              <li>Manage CRM or customer relationship tracking</li>
              <li>Track social media engagement or content scheduling</li>
              <li>Email marketing automation or lead nurturing</li>
              <li>SEO optimization or website analytics management</li>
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
                  <div style={{ position: "absolute", right: 0, top: "calc(100% + 6px)", width: "250px", background: T.bg, border: `1px solid ${T.lineStrong}`, borderRadius: "10px", boxShadow: "0 12px 30px rgba(45,32,28,0.16)", padding: "8px", zIndex: 401 }}>
                    {COLUMN_ORDER.map((key) => {
                      const def = COLUMN_DEFS[key];
                      return (
                        <div key={key} onClick={() => def.hideable && setVisibility((p) => ({ ...p, [key]: !p[key] }))} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 9px", borderRadius: "7px", cursor: def.hideable ? "pointer" : "not-allowed", opacity: def.hideable ? 1 : 0.5, fontSize: "13.5px", color: T.body }}>
                          {visibility[key] ? <CheckSquare size={14} color={T.accent} /> : <Square size={14} color={T.muted} />}
                          <span style={{ flex: 1 }}>{def.label}</span>
                        </div>
                      );
                    })}
                    <button onClick={() => setVisibility(Object.fromEntries(COLUMN_ORDER.map((k) => [k, true])))} style={{ ...btnGhost, width: "100%", justifyContent: "center", marginTop: "6px", fontSize: "12.5px", padding: "7px" }}>Show all</button>
                  </div>
                </>
              )}
            </div>
          )}
          {isKpiTableTab && !isInvestorView && activeTab?.categories.length > 1 && <button onClick={() => setOrderingTabId(activeTab.id)} style={btnGhost}><ArrowUpDown size={14} /> Order categories</button>}
          {isKpiTableTab && <button onClick={() => setShowSpreadsheet(true)} style={btnGhost}><FileSpreadsheet size={14} /> Spreadsheet</button>}
          <button onClick={() => { window.location.href = "/raps-actions"; }} style={btnGhost}>
            <ClipboardList size={14} /> {w("Marketing & Sales Overview")} <ExternalLink size={11} />
          </button>
          <button onClick={() => setShowReport(true)} title="Generate a Word report" style={btnGhost}>
            <FileText size={14} /> Report
          </button>
          {!isInvestorView && (
            <button onClick={() => setAddFlow("choose")} style={btnPrimary}><Plus size={14} /> Add Data/KPI</button>
          )}
        </div>
      </div>

      {isKpiTableTab && <DateRangeControls fy={fy} onChange={range => { setDateRange(range); setPeriod("custom"); }} />}
      {isKpiTableTab && (
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "12px" }}>
          <div style={{ display: "inline-flex", background: T.raised, borderRadius: "10px", padding: "3px", flexWrap: "wrap" }}>
            {PERIODS.map((p) => {
              const on = p.key === period;
              return (
                <button key={p.key} disabled={p.key === "custom" && !dateRange} onClick={() => setPeriod(p.key)} style={{ padding: "7px 13px", borderRadius: "8px", cursor: "pointer", fontSize: "13px", fontWeight: 600, border: "none", fontFamily: "inherit", background: on ? T.bg : "transparent", color: on ? T.accent : T.body, boxShadow: on ? "0 1px 3px rgba(45,32,28,0.14)" : "none" }}>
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
                      <th key={key} draggable onDragStart={(e) => handleDragStart(e, key)} onDragOver={handleDragOver} onDrop={(e) => handleDrop(e, key)} style={{ ...thS, width: widths[key], userSelect: "none" }}>
                        <div style={{ padding: "10px 12px 8px", display: "flex", flexDirection: "column", gap: "6px", alignItems: align }}>
                          <span style={{ display: "flex", alignItems: "flex-start", gap: "5px" }}>
                            <span style={{ display: "inline-flex", flexDirection: "column", alignItems: align, lineHeight: 1.3, cursor: "grab" }}>
                              {lines.map((l, i) => (
                                <span key={i} style={{ fontSize: "13px", fontWeight: 600, whiteSpace: "nowrap", color: i < lines.length - 1 ? "rgba(255,255,255,0.82)" : "#ffffff" }}>{l}</span>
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
                              <FilterDropdown options={optionsFor(key)} value={filters[key] || "All"} onChange={(val) => setFilters(p => ({ ...p, [key]: val === "All" ? "" : val }))} onClose={() => {}} />
                            )}
                          </span>
                        </div>
                        <div onMouseDown={(e) => startResize(e, key)} title="Drag to resize" style={{ position: "absolute", top: 0, right: 0, width: "6px", height: "100%", cursor: "col-resize", zIndex: 5 }} />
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
                    <div onMouseDown={(e) => startResize(e, ACTIONS_KEY)} style={{ position: "absolute", top: 0, right: 0, width: "6px", height: "100%", cursor: "col-resize", zIndex: 5 }} />
                  </th>
                </tr>
              </thead>

              <tbody>
                {groupedRows.length === 0 ? (
                  <tr><td colSpan={visibleColumns.length + 1} style={{ ...tdS, textAlign: "center", padding: "56px 16px", color: T.muted, borderRight: "none" }}>No KPIs match the current filters.</td></tr>
                ) : (
                  groupedRows.map((group) =>
                    group.items.map((row, idx) => {
                      const { kpi, categoryName, tabName, status, variance, values } = row;
                      const fav = varianceFavourable(kpi, variance);
                      const last = idx === group.items.length - 1;
                      const rowTd = { ...tdS, borderBottom: last ? `2px solid ${T.lineStrong}` : `1px solid ${T.lineSoft}` };
                      const cell = (key, content) =>
                        visibility[key] ? (
                          <td key={key} style={{ ...rowTd, width: widths[key], textAlign: COLUMN_DEFS[key].align === "center" ? "center" : "left" }}>{content}</td>
                        ) : null;

                      return (
                        <tr key={kpi.id}>
                          {visibility.category && idx === 0 && (
                            <td rowSpan={group.items.length} style={{ ...tdS, width: widths.category, background: T.panel, fontWeight: 700, color: T.accent, verticalAlign: "middle", borderBottom: `2px solid ${T.lineStrong}`, borderRight: `1px solid ${T.lineStrong}`, fontSize: "13.5px" }}>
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
                          {cell("variance", variance === null || kpi.options ? <span style={{ color: T.faint }}>—</span> : <span style={{ fontWeight: 700, color: fav ? T.green : T.red, fontVariantNumeric: "tabular-nums" }}>{fmtValue(variance, kpi, { signed: true, bare: true })}</span>)}
                          {cell("status", <span style={{ display: "inline-flex" }} title={status.label}><StatusIcon status={status} size={22} /></span>)}

                          <td style={{ ...rowTd, width: widths[ACTIONS_KEY], textAlign: "center", borderRight: "none" }}>
                            <div style={{ display: "flex", gap: "1px", justifyContent: "center", alignItems: "center" }}>
                              <button onClick={() => setChartKpi(kpi)} style={iconBtn(T.body)} title="Trend chart"><LineChartIcon size={16} /></button>
                              <button onClick={() => setAnalysisKpi(kpi)} style={iconBtn(T.body)} title="Summary analysis across all timeframes"><Lightbulb size={16} /></button>
                              {!isInvestorView && (
                                <button onClick={() => setActionKpi({ kpi, categoryName, tabName })} style={iconBtn(status.color)} title={`Add action (${status.label})`}><Plus size={16} /></button>
                              )}
                              <button onClick={() => setNotesKpi(kpi)} style={iconBtn(kpi.notes ? T.amber : T.body)} title="Notes"><StickyNote size={16} /></button>
                              {!isInvestorView && (
                                <button onClick={() => deleteKpi(kpi.id)} style={iconBtn(T.red)} title="Delete KPI"><Trash2 size={16} /></button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )
                )}
              </tbody>
            </table>
          </div>

          <div style={{ padding: "11px 16px", borderTop: `1px solid ${T.lineStrong}`, background: T.panel, fontSize: "12px", color: T.body, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
            <span>{activeTab?.categories.length} categories · a "Benchmark" target is the published figure, not one you set</span>
            <span style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              <span style={{ display: "flex", alignItems: "center", gap: "5px" }}><CheckCircle2 size={13} color={T.green} /> On target</span>
              <span style={{ display: "flex", alignItems: "center", gap: "5px" }}><AlertTriangle size={13} color={T.amber} /> Needs attention</span>
              <span style={{ display: "flex", alignItems: "center", gap: "5px" }}><XCircle size={13} color={T.red} /> Critical</span>
            </span>
          </div>
        </div>
      )}

      {!isKpiTableTab && panels.includes("top3") && (
        <div style={{ ...cardS, marginBottom: "20px" }}>
          <h3 style={{ color: T.accent, marginTop: 0, marginBottom: "15px", fontSize: "15px", fontWeight: 600 }}>{w("Top 3 Concentration")}</h3>
          <Top3Concentration
            isInvestorView={isInvestorView}
            onUpdate={handlePanelRowUpdate}
            onDeleteItem={handlePanelRowDelete}
          />
        </div>
      )}
      {!isKpiTableTab && panels.includes("channelPerf") && (
        <div style={{ ...cardS, marginBottom: "20px" }}>
          <h3 style={{ color: T.accent, marginTop: 0, marginBottom: "15px", fontSize: "15px", fontWeight: 600 }}>{w("Channel Performance")}</h3>
          <ChannelPerformanceTable
            isInvestorView={isInvestorView}
            onUpdate={handlePanelRowUpdate}
            onDeleteItem={handlePanelRowDelete}
          />
        </div>
      )}
      {!isKpiTableTab && panels.includes("riskAnalysis") && (
        <div style={{ ...cardS, background: T.panel, marginBottom: "20px" }}>
          <h3 style={{ color: T.accent, marginTop: 0, marginBottom: "15px", fontSize: "15px", fontWeight: 600 }}>{w("Concentration Risk Analysis")}</h3>
          <ConcentrationRiskBarChart
            isInvestorView={isInvestorView}
            onUpdate={handlePanelRowUpdate}
            onDeleteItem={handlePanelRowDelete}
          />
        </div>
      )}
      {!isKpiTableTab && panels.includes("campaignPerf") && (
        <div style={{ ...cardS, marginBottom: "20px" }}>
          <h3 style={{ color: T.accent, marginTop: 0, marginBottom: "15px", fontSize: "15px", fontWeight: 600 }}>{w("Campaign Performance")}</h3>
          <CampaignPerformanceTable
            isInvestorView={isInvestorView}
            onUpdate={handlePanelRowUpdate}
            onDeleteItem={handlePanelRowDelete}
          />
        </div>
      )}
      {activeTabId === "pipeline-visibility" && (
        <PipelineTable
          currentUser={user}
          isInvestorView={isInvestorView}
          onDataChange={handlePipelineRecordsChange}
          onEditFromDashboard={!isInvestorView ? () => setAddFlow("data") : undefined}
        />
      )}

      {infoKpi && <KpiInfoModal kpi={infoKpi} readOnly={isInvestorView} onClose={() => setInfoKpi(null)} onSave={(patch) => { updateKpiMeta(infoKpi.id, patch); setInfoKpi({ ...infoKpi, ...patch }); notify("success", "KPI details updated."); }} />}
      {chartKpi && <TrendChartModal kpi={chartKpi} period={period} fy={fy} readOnly={isInvestorView} onClose={() => setChartKpi(null)} onSaveNote={(key, text) => { const notes = { ...(chartKpi.periodNotes || {}) }; if (text.trim()) notes[key] = text.trim(); else delete notes[key]; updateKpiMeta(chartKpi.id, { periodNotes: notes }); setChartKpi({ ...chartKpi, periodNotes: notes }); }} onSaveChart={(chart) => { updateKpiMeta(chartKpi.id, { chart }); setChartKpi({ ...chartKpi, chart }); }} />}
      {analysisKpi && <AnalysisModal kpi={analysisKpi} period={period} fy={fy} onClose={() => setAnalysisKpi(null)} />}
      {actionKpi && <AddActionModal kpi={actionKpi.kpi} period={period} fy={fy} categoryName={actionKpi.categoryName} tabName={actionKpi.tabName} userId={user?.uid} onClose={() => setActionKpi(null)} onSaved={(m) => notify("success", `Action added to "${m}" and Integrated Actions.`)} />}
      {notesKpi && <NotesModal kpi={notesKpi} readOnly={isInvestorView} onClose={() => setNotesKpi(null)} onSave={(notes) => { updateKpiMeta(notesKpi.id, { notes }); setNotesKpi({ ...notesKpi, notes }); }} />}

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
        <Modal title="Manage Dashboard Tabs" subtitle="Show or hide a tab from the dashboard" icon={<Settings2 size={17} />} onClose={() => setManageTabs(false)} width={560} footer={<button onClick={() => setManageTabs(false)} style={btnPrimary}>Done</button>}>
          {tabs.map((t) => {
            const hidden = (meta.hiddenTabs || []).includes(t.id);
            const count = t.categories.flatMap((c) => c.kpis || []).length;
            return (
              <div key={t.id} style={{ ...cardS, marginBottom: "10px", opacity: hidden ? 0.6 : 1, display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                <div style={{ flex: 1, minWidth: "180px" }}>
                  <div style={{ fontSize: "14.5px", fontWeight: 600, color: T.accent }}>{t.name} {hidden && <span style={{ fontSize: "11.5px", fontWeight: 500, color: T.muted }}>· hidden</span>}</div>
                  <div style={{ fontSize: "12.5px", color: T.muted }}>{t.categories.length} categories · {count} KPIs</div>
                </div>
                <button onClick={() => persistMeta({ ...meta, hiddenTabs: hidden ? (meta.hiddenTabs || []).filter((x) => x !== t.id) : [...(meta.hiddenTabs || []), t.id] })} disabled={!hidden && visibleTabs.length <= 1} style={{ ...btnGhost, padding: "7px 12px", fontSize: "12.5px", opacity: !hidden && visibleTabs.length <= 1 ? 0.4 : 1 }}>
                  {hidden ? <><Eye size={13} /> Show</> : <><EyeOff size={13} /> Hide</>}
                </button>
              </div>
            );
          })}
          <p style={{ fontSize: "12.5px", color: T.muted, marginTop: "10px", marginBottom: 0, display: "flex", alignItems: "flex-start", gap: "6px" }}>
            <Info size={12} style={{ marginTop: "2px", flexShrink: 0 }} />
            Tabs are built in, so they hide rather than delete — the underlying marketing data is shared with the rest of the platform.
          </p>
        </Modal>
      )}

      {addFlow === "choose" && <AddChooser onClose={() => setAddFlow(null)} onPick={(k) => setAddFlow(k)} />}

      {addFlow === "data" && (
        <AddDataWizard
          tabs={tabs} fy={fy} docs={docs} currentTabId={activeTabId}
          prefs={dataPrefs} onSavePrefs={savePrefs}
          onBack={() => setAddFlow("choose")} onClose={() => setAddFlow(null)}
          onSaveField={saveKpiField}
          onBatchSaveFields={batchSaveCommercialKpiFields}
          onSavePanel={saveMarketingPanelData}
          profileData={userProfile}
        />
      )}

      {addFlow === "kpi" && (
        <AddKpiWizard tabs={tabs} currentTabId={activeTabId} onBack={() => setAddFlow("choose")} onClose={() => setAddFlow(null)} onSave={async (kpi) => { await persistMeta({ ...meta, custom: [...(meta.custom || []), kpi] }); notify("success", "KPI created."); }} />
      )}

      {showReport && (
        <MarketingReportGenerator
          tabs={visibleTabs} fy={fy} period={period} docs={docs}
          userId={user?.uid} userName={userName}
          pipelineRecords={pipelineRecords}
          getStatusFn={getStatus}
          periodValuesFn={periodValues}
          getVarianceFn={getVariance}
          statusFromPairFn={statusFromPair}
          trimNumFn={trimNum}
          fmtValueFn={fmtValue}
          fyLabelFn={fyLabel}
          onClose={() => setShowReport(false)}
        />
      )}
    </div>
  );
};

export default MarketingSales;
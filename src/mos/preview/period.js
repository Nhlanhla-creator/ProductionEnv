/**
 * Period filter with comparisons, and a plan-versus-actual chart that also shows the
 * forecast for future periods and can switch to a variance-only view.
 */
import React, { useState } from "react";
import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Cell, Legend, ReferenceLine } from "recharts";
import { ResponsiveContainer } from "./chartKit";
import { CalendarRange } from "lucide-react";
import { T } from "./ui";
import { BENCHMARKS, BENCHMARK_TYPES, benchName } from "./data";

export const PRESETS = ["Today", "This week", "This month", "This quarter", "This year", "Year to date", "Last month", "Last quarter", "Last year", "Last 12 months", "Custom"];
export const COMPARE = [
  { id: "none", label: "No comparison" },
  { id: "previous", label: "Previous period" },
  { id: "last_year", label: "Same period last year" },
  { id: "budget", label: "Budget or plan" },
  { id: "baseline", label: "Diagnostic baseline" },
];

export function usePeriod() {
  const [period, setPeriod] = useState({ preset: "This quarter", from: "2026-10-01", to: "2026-12-31", compare: "none" });
  return [period, setPeriod];
}

const sel = { border: `1px solid ${T.line}`, borderRadius: 9, padding: "7px 10px", fontSize: 13, color: T.ink, background: "#fff" };

export function PeriodBar({ period, onChange }) {
  const set = (k) => (e) => onChange({ ...period, [k]: e.target.value });
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, background: "#fff", border: `1px solid ${T.line}`, borderRadius: 12, padding: "8px 10px" }}>
      <CalendarRange size={17} color={T.brand} aria-hidden="true" />
      <label style={{ fontSize: 12, color: T.muted }}>Period{" "}
        <select style={sel} value={period.preset} onChange={set("preset")}>{PRESETS.map((p) => <option key={p}>{p}</option>)}</select>
      </label>
      {period.preset === "Custom" && (
        <>
          <label style={{ fontSize: 12, color: T.muted }}>From <input type="date" style={sel} value={period.from} onChange={set("from")} /></label>
          <label style={{ fontSize: 12, color: T.muted }}>To <input type="date" style={sel} value={period.to} onChange={set("to")} /></label>
        </>
      )}
      <label style={{ fontSize: 12, color: T.muted, marginLeft: "auto" }}>Compare with{" "}
        <select style={sel} value={period.compare} onChange={set("compare")}>{COMPARE.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
      </label>
    </div>
  );
}

export const compareLabel = (c) => ({ previous: "Previous period", last_year: "Last year", budget: "Budget", baseline: "Baseline" }[c] || null);

const axis = { tick: { fontSize: 11, fill: T.muted }, axisLine: false, tickLine: false };
// Legend text stays readable even when a series is pale (the forecast).
export const legend = { wrapperStyle: { fontSize: 12 }, formatter: (v) => <span style={{ color: T.body }}>{v}</span> };

/** Fan out labels of benchmarks that sit close together so their text never overlaps. */
export function benchLabels(list) {
  const sorted = [...list].sort((a, b) => b.value - a.value);
  const span = Math.max(1, Math.abs(sorted[0] ? sorted[0].value : 1));
  let prev = null;
  return sorted.map((b) => {
    let dy = 0;
    if (prev && Math.abs(prev.value - b.value) / span < 0.12) dy = prev.dy + 13;
    const out = { ...b, dy };
    prev = out;
    return out;
  });
}

const tip = { contentStyle: { borderRadius: 10, border: `1px solid ${T.line}`, fontSize: 12 }, cursor: { fill: "rgba(62,39,35,0.04)" } };

/**
 * rows: [{ x, plan, actual?, forecast?, compare? }] — actual missing for future periods, forecast present.
 * better: "up" or "down". bench: a key into BENCHMARKS; each benchmark is drawn as a labelled line.
 */
export function PlanActualChart({ rows, better = "up", unit = "", height = 260, compareName, bench }) {
  const [view, setView] = useState("values");
  const benches = (bench && BENCHMARKS[bench]) || [];
  const [showBench, setShowBench] = useState(true);
  const good = (r) => (better === "up" ? r.actual >= r.plan : r.actual <= r.plan);
  const data = rows.map((r) => ({
    ...r,
    variance: r.actual != null ? +(r.actual - r.plan).toFixed(2) : null,
    forecastVariance: r.actual == null && r.forecast != null ? +(r.forecast - r.plan).toFixed(2) : null,
  }));
  const hasForecast = rows.some((r) => r.actual == null && r.forecast != null);
  return (
    <div>
      <div role="tablist" aria-label="Chart view" style={{ display: "inline-flex", gap: 4, padding: 3, background: "#F2F2F2", borderRadius: 10, marginBottom: 8 }}>
        {[["values", "Plan and actual"], ["variance", "Variance only"]].map(([id, label]) => (
          <button key={id} role="tab" aria-selected={view === id} onClick={() => setView(id)} style={{ border: "none", cursor: "pointer", borderRadius: 8, padding: "5px 12px", fontSize: 12, fontWeight: 600, background: view === id ? T.shale : "transparent", color: view === id ? "#fff" : T.body }}>{label}</button>
        ))}
      </div>
      {benches.length > 0 && view === "values" && (
        <button aria-pressed={showBench} onClick={() => setShowBench(!showBench)} style={{ marginLeft: 8, border: `1px solid ${T.line}`, cursor: "pointer", borderRadius: 8, padding: "5px 12px", fontSize: 12, fontWeight: 600, background: showBench ? T.creamDeep : "#fff", color: T.body }}>
          {showBench ? "Hide benchmarks" : "Show benchmarks"}
        </button>
      )}
      <ResponsiveContainer width="100%" height={height}>
        {view === "values" ? (
          <ComposedChart data={data} margin={{ top: 10, right: showBench && benches.length ? 92 : 10, left: -10 }}>
            <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="x" {...axis} /><YAxis {...axis} unit={unit} />
            <Tooltip {...tip} /><Legend {...legend} />
            <Bar dataKey="actual" name="Actual" fill={T.shale2} radius={[6, 6, 0, 0]} barSize={24}>
              {data.map((r) => <Cell key={r.x} fill={r.actual == null ? "transparent" : good(r) ? T.good : T.bad} />)}
            </Bar>
            {hasForecast && <Bar dataKey="forecast" name="Forecast" fill="#D6D6D6" radius={[6, 6, 0, 0]} barSize={24} />}
            <Line dataKey="plan" name="Plan" stroke={T.ink} strokeDasharray="5 4" strokeWidth={2} dot={false} />
            {compareName && <Line dataKey="compare" name={compareName} stroke="#A1887F" strokeWidth={2} dot={{ r: 2 }} />}
            {showBench && benchLabels(benches).map((b) => {
              const bt = BENCHMARK_TYPES[b.type];
              return <ReferenceLine key={b.type} y={b.value} stroke={bt.color} strokeDasharray={bt.dash} strokeWidth={1.5} ifOverflow="extendDomain"
                label={{ value: `${b.type === "best" ? `Best ${b.period || "month"}` : bt.label}: ${b.value}${unit}`, position: "right", dy: b.dy, fontSize: 11, fontWeight: 600, fill: bt.color }} />;
            })}
          </ComposedChart>
        ) : (
          <ComposedChart data={data} margin={{ top: 10, right: 10, left: -10 }}>
            <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="x" {...axis} /><YAxis {...axis} unit={unit} />
            <Tooltip {...tip} /><Legend {...legend} />
            <ReferenceLine y={0} stroke={T.ink} />
            <Bar dataKey="variance" name="Variance to plan" fill={T.shale2} radius={[4, 4, 4, 4]} barSize={24}>
              {data.map((r) => <Cell key={r.x} fill={r.variance == null ? "transparent" : (better === "up" ? r.variance >= 0 : r.variance <= 0) ? T.good : T.bad} />)}
            </Bar>
            {hasForecast && <Bar dataKey="forecastVariance" name="Forecast variance" fill="#D6D6D6" radius={[4, 4, 4, 4]} barSize={24} />}
          </ComposedChart>
        )}
      </ResponsiveContainer>
      {hasForecast && <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>Grey bars are the forecast for periods still to come.</div>}
      {showBench && view === "values" && <BenchmarkNote items={benches} unit={unit} />}
    </div>
  );
}

/** Names where each benchmark comes from, so nobody mistakes a sample for a published figure. */
export function BenchmarkNote({ items, unit = "" }) {
  if (!items || !items.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", marginTop: 8, fontSize: 12, color: T.muted }}>
      {items.map((b) => {
        const bt = BENCHMARK_TYPES[b.type];
        return (
          <span key={b.type + b.source} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <svg width="18" height="6" aria-hidden="true"><line x1="0" y1="3" x2="18" y2="3" stroke={bt.color} strokeWidth="2" strokeDasharray={bt.dash} /></svg>
            <strong style={{ color: T.body, fontWeight: 600 }}>{benchName(b)}: {b.value}{unit}</strong> {b.source}{b.date ? `, ${b.date}` : ""}
          </span>
        );
      })}
      <span style={{ fontStyle: "italic" }}>Sample benchmarks for the preview.</span>
    </div>
  );
}

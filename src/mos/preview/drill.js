/**
 * Drill-down charts: select a bar to go one level down (corporate, site, contract, equipment group,
 * equipment type, asset) and use the trail to roll back up. Works for production, downtime,
 * availability and procurement spend from one asset register.
 */
import React, { useState } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, ReferenceLine } from "recharts";
import { ChevronRight, CornerLeftUp } from "lucide-react";
import { T, PALETTE as P } from "./ui";

// [site, contract, group, type, asset, tonnes kt (4 wks), downtime h, availability %, spend R thousand]
const REGISTER = [
  ["Pit 2, Mpumalanga", "Inyanga Coal: load and haul", "Haul trucks", "Cat 777G", "HT-03", 96, 22, 94, 1240],
  ["Pit 2, Mpumalanga", "Inyanga Coal: load and haul", "Haul trucks", "Cat 777G", "HT-05", 88, 41, 89, 1310],
  ["Pit 2, Mpumalanga", "Inyanga Coal: load and haul", "Haul trucks", "Cat 777G", "HT-07", 51, 118, 61, 1720],
  ["Pit 2, Mpumalanga", "Inyanga Coal: load and haul", "Haul trucks", "Cat 777G", "HT-09", 79, 55, 84, 1290],
  ["Pit 2, Mpumalanga", "Inyanga Coal: load and haul", "Haul trucks", "Komatsu HD785", "HT-12", 92, 28, 91, 1150],
  ["Pit 2, Mpumalanga", "Inyanga Coal: load and haul", "Haul trucks", "Komatsu HD785", "HT-14", 85, 36, 88, 1180],
  ["Pit 2, Mpumalanga", "Inyanga Coal: load and haul", "Excavators", "Komatsu PC2000", "EX-01", null, 31, 92, 980],
  ["Pit 2, Mpumalanga", "Inyanga Coal: load and haul", "Excavators", "Komatsu PC2000", "EX-02", null, 49, 86, 1060],
  ["Pit 2, Mpumalanga", "Inyanga Coal: drill and blast", "Drill rigs", "Epiroc SmartROC D65", "DR-01", null, 19, 90, 420],
  ["Pit 2, Mpumalanga", "Inyanga Coal: drill and blast", "Drill rigs", "Epiroc SmartROC D65", "DR-02", null, 34, 88, 460],
  ["Pit 5, Limpopo", "Sable Coal: overburden trial", "Haul trucks", "Bell B45E", "AT-01", 41, 18, 90, 610],
  ["Pit 5, Limpopo", "Sable Coal: overburden trial", "Haul trucks", "Bell B45E", "AT-02", 38, 24, 87, 640],
  ["Pit 5, Limpopo", "Sable Coal: overburden trial", "Excavators", "Liebherr R 9100", "EX-04", null, 26, 89, 720],
];
const LEVELS = ["Corporate", "Site", "Contract", "Equipment group", "Equipment type", "Asset"];

export const DRILL_METRICS = {
  tonnes: { col: 5, label: "Tonnes hauled", unit: "kt", agg: "sum", better: "up", note: "Last 4 weeks, thousand tonnes" },
  downtime: { col: 6, label: "Downtime", unit: "h", agg: "sum", better: "down", note: "Last 4 weeks, hours" },
  availability: { col: 7, label: "Availability", unit: "%", agg: "avg", better: "up", target: 88, note: "Last 4 weeks, % of hours" },
  spend: { col: 8, label: "Procurement spend", unit: "R k", agg: "sum", better: "down", note: "Fuel, parts and tyres, last 4 weeks, R thousand" },
};
const fmtV = (v, unit) => (unit === "R k" ? `R${Math.round(v).toLocaleString("en-ZA")}k` : unit === "%" ? `${v.toFixed(1)}%` : `${Math.round(v).toLocaleString("en-ZA")} ${unit}`);

function aggregate(rows, col, agg) {
  const vals = rows.map((r) => r[col]).filter((v) => v != null);
  if (!vals.length) return null;
  const sum = vals.reduce((a, b) => a + b, 0);
  return agg === "avg" ? sum / vals.length : sum;
}

export default function DrillChart({ metric = "tonnes", height = 260 }) {
  const m = DRILL_METRICS[metric];
  const [path, setPath] = useState([]); // chosen names at each level below Corporate
  const depth = path.length; // 0: showing sites
  const rows = REGISTER.filter((r) => path.every((name, i) => r[i] === name) && r[m.col] != null);
  const groups = [...new Set(rows.map((r) => r[depth]))].map((name) => ({ name, value: aggregate(rows.filter((r) => r[depth] === name), m.col, m.agg) }))
    .sort((a, b) => b.value - a.value);
  const total = aggregate(rows, m.col, m.agg);
  const atAsset = depth === 4;
  const drill = (name) => { if (!atAsset && name) setPath([...path, name]); };
  const max = Math.max(...groups.map((g) => g.value), 1);
  const color = (v) => (m.target ? (v >= m.target ? T.good : v >= m.target - 8 ? T.warn : T.bad) : P.petrol);
  return (
    <div>
      <nav aria-label="Drill-down level" style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 4, marginBottom: 10, fontSize: 13 }}>
        {["Ocean Blue group", ...path].map((name, i) => (
          <React.Fragment key={i}>
            {i > 0 && <ChevronRight size={14} color={T.muted} aria-hidden="true" />}
            <button onClick={() => setPath(path.slice(0, i))} disabled={i === depth} style={{ border: "none", background: i === depth ? T.creamDeep : "transparent", color: i === depth ? T.ink : P.petrol, fontWeight: i === depth ? 700 : 600, borderRadius: 7, padding: "3px 8px", cursor: i === depth ? "default" : "pointer", fontSize: 13 }}>{name}</button>
          </React.Fragment>
        ))}
        {depth > 0 && <button onClick={() => setPath(path.slice(0, -1))} style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 4, border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: "4px 9px", fontSize: 12, fontWeight: 600, cursor: "pointer", color: T.ink }}><CornerLeftUp size={13} aria-hidden="true" /> Roll up to {LEVELS[depth]}</button>}
      </nav>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: T.muted, marginBottom: 4 }}>
        <span>By {LEVELS[depth + 1].toLowerCase()}{atAsset ? " (lowest level)" : ": select a bar to go deeper"}</span>
        <span>{m.agg === "avg" ? "Average" : "Total"} <strong style={{ color: T.ink }}>{total != null ? fmtV(total, m.unit) : "–"}</strong></span>
      </div>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={groups} margin={{ top: 10, right: 10, left: -10 }}>
          <CartesianGrid vertical={false} stroke={T.line} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: T.muted }} axisLine={false} tickLine={false} interval={0} />
          <YAxis tick={{ fontSize: 11, fill: T.muted }} axisLine={false} tickLine={false} />
          <Tooltip formatter={(v) => [fmtV(v, m.unit), m.label]} contentStyle={{ borderRadius: 10, border: `1px solid ${T.line}`, fontSize: 12 }} cursor={{ fill: "rgba(62,39,35,0.05)" }} />
          {m.target && <ReferenceLine y={m.target} stroke={T.good} strokeDasharray="4 3" label={{ value: `Target ${m.target}%`, position: "insideTopRight", fontSize: 11, fill: T.good }} />}
          <Bar dataKey="value" name={m.label} radius={[6, 6, 0, 0]} barSize={36} cursor={atAsset ? "default" : "pointer"} onClick={(d) => drill(d && (d.name || (d.payload && d.payload.name)))}>
            {groups.map((g) => <Cell key={g.name} fill={color(g.value)} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <div style={{ display: "grid", gap: 4, marginTop: 8 }}>
        {groups.map((g) => (
          <button key={g.name} onClick={() => drill(g.name)} disabled={atAsset} style={{ all: "unset", cursor: atAsset ? "default" : "pointer", display: "grid", gridTemplateColumns: "minmax(140px, 1fr) 2fr 90px 16px", gap: 10, alignItems: "center", padding: "4px 6px", borderRadius: 6, fontSize: 13 }}>
            <span style={{ color: T.ink, fontWeight: 600 }}>{g.name}</span>
            <span style={{ height: 8, background: "#F0F0F0", borderRadius: 5 }}><span style={{ display: "block", width: `${(g.value / max) * 100}%`, height: "100%", background: color(g.value), borderRadius: 5 }} /></span>
            <span style={{ textAlign: "right", fontWeight: 700, color: T.ink }}>{fmtV(g.value, m.unit)}</span>
            {!atAsset ? <ChevronRight size={14} color={T.muted} aria-hidden="true" /> : <span />}
          </button>
        ))}
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>{m.note}. The same register rolls up from each asset to the group.</div>
    </div>
  );
}

/**
 * Drill-down charts: select a bar to go one level down (corporate, site, contract, equipment group,
 * equipment type, asset) and use the trail to roll back up. Works for production, downtime,
 * availability and procurement spend from one asset register.
 */
import React, { createContext, useContext, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, ReferenceLine } from "recharts";
import { ResponsiveContainer } from "./chartKit";
import { ChevronRight, CornerLeftUp } from "lucide-react";
import { T, PALETTE as P } from "./ui";
import { SAMPLE_REGISTERS } from "./sample";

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
// Karoo Ridge Group sample: [division, site, contract, group, type, asset, tonnes kt, downtime h, availability %, spend R thousand]
const KAROO_REGISTER = [
  ["Karoo Ridge Mining", "Mine site A", "Customer A: load and haul", "Haul trucks", "Cat 777G", "KM-HT-01", 92, 30, 91, 1210],
  ["Karoo Ridge Mining", "Mine site A", "Customer A: load and haul", "Haul trucks", "Cat 777G", "KM-HT-02", 81, 52, 85, 1290],
  ["Karoo Ridge Mining", "Mine site A", "Customer A: load and haul", "Excavators", "Komatsu PC2000", "KM-EX-01", null, 28, 92, 990],
  ["Karoo Ridge Mining", "Mine site B", "Customer B: box-cut and overburden", "Haul trucks", "Komatsu HD785", "KM-HT-07", 74, 61, 82, 1180],
  ["Karoo Ridge Mining", "Mine site B", "Customer B: box-cut and overburden", "Dozers", "Cat D10T", "KM-DZ-02", null, 22, 90, 540],
  ["Karoo Ridge Drilling", "Exploration camp", "Exploration programme: core", "Drill rigs", "Sandvik DE710", "KD-CR-01", null, 34, 87, 380],
  ["Karoo Ridge Drilling", "Exploration camp", "Exploration programme: RC", "Drill rigs", "Schramm T685", "KD-RC-02", null, 41, 84, 420],
  ["Karoo Ridge Drilling", "Mine site A", "Customer A: production drilling", "Drill rigs", "Epiroc SmartROC D65", "KD-PD-04", null, 19, 92, 450],
  ["Karoo Ridge Engineering and Construction", "Plant upgrade project", "Plant upgrade: structural", "Cranes", "Liebherr LTM 1100", "KE-CR-01", null, 12, 94, 310],
  ["Karoo Ridge Engineering and Construction", "Plant upgrade project", "Plant upgrade: earthworks", "Excavators", "Volvo EC480", "KE-EX-03", null, 26, 88, 360],
  ["Karoo Ridge Logistics", "Depot, Witbank", "Bulk coal to Richards Bay", "Side tippers", "Scania G460", "KL-ST-11", 38, 16, 93, 880],
  ["Karoo Ridge Logistics", "Depot, Witbank", "Bulk coal to Richards Bay", "Side tippers", "Scania G460", "KL-ST-12", 35, 29, 89, 910],
  ["Karoo Ridge Logistics", "Depot, Witbank", "Abnormal loads", "Lowbeds", "Mercedes Actros 4157", "KL-LB-02", null, 9, 95, 260],
];
// One register per sample structure; a structure with no data yet shows a note instead of a chart.
export const REGISTERS = {
  ob: { root: "Ocean Blue group", levels: ["Corporate", "Site", "Contract", "Equipment group", "Equipment type", "Asset"], rows: REGISTER },
  karoo: { root: "Karoo Ridge Group", levels: ["Group", "Division", "Site", "Contract", "Equipment group", "Equipment type", "Asset"], rows: KAROO_REGISTER },
  ...SAMPLE_REGISTERS,
};
// The service a contract delivers, so the same service can be seen across every site and division.
export const serviceOf = (contract) => { const c = contract.toLowerCase(); return c.includes("load and haul") ? "Load and haul" : c.includes("overburden") || c.includes("box-cut") ? "Overburden and box-cut" : c.includes("drill") || c.includes("core") || c.includes("rc") ? "Drilling" : c.includes("structural") || c.includes("earthworks") ? "Construction" : c.includes("coal to") || c.includes("abnormal") ? "Haulage" : "Other"; };
// Ownership per asset; leased and rented machines are marked here.
const OWNED = { "HT-12": "Leased", "HT-14": "Leased", "EX-04": "Leased", "AT-01": "Rented", "AT-02": "Rented", "KL-ST-12": "Leased", "KE-CR-01": "Rented" };
// How each measure splits between day and night shift in the sample.
const SHIFT_SPLIT = { 5: [0.56, 0.44], 6: [0.45, 0.55], 7: [1, 1], 8: [0.5, 0.5] };
/** The header's "where" selection: a path into the structure. */
export const ScopeContext = createContext(null);

export const DRILL_METRICS = {
  tonnes: { col: 5, label: "Tonnes hauled", unit: "kt", agg: "sum", better: "up", note: "Last 4 weeks, thousand tonnes hauled by the trucks listed. The monthly KPI is tonnes billed for the calendar month, so the two differ." },
  downtime: { col: 6, label: "Downtime", unit: "h", agg: "sum", better: "down", note: "Last 4 weeks, asset-hours of all downtime: breakdowns, operating delays and standby. The Breakdown downtime KPI counts breakdowns only." },
  availability: { col: 7, label: "Availability", unit: "%", agg: "avg", better: "up", target: 88, note: "Last 4 weeks; every asset counts equally because all are scheduled for the same hours. The monthly KPI (86.2%) is the calendar month." },
  spend: { col: 8, label: "Procurement spend", unit: "R k", agg: "sum", better: "down", note: "Fuel, parts and tyres, last 4 weeks, R thousand" },
};
const fmtV = (v, unit) => (unit === "R k" ? `R${Math.round(v).toLocaleString("en-ZA")}k` : unit === "%" ? `${v.toFixed(1)}%` : `${Math.round(v).toLocaleString("en-ZA")}${unit ? ` ${unit}` : ""}`);

function aggregate(rows, col, agg) {
  const vals = rows.map((r) => r[col]).filter((v) => v != null);
  if (!vals.length) return null;
  const sum = vals.reduce((a, b) => a + b, 0);
  return agg === "avg" ? sum / vals.length : sum;
}

const chip = (on) => ({ border: `1px solid ${on ? T.shale : T.line}`, background: on ? T.shale : "#fff", color: on ? "#fff" : T.ink, borderRadius: 999, padding: "4px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer" });

export default function DrillChart({ metric = "tonnes", height = 260 }) {
  const scope = useContext(ScopeContext);
  const reg = scope && scope.register === null ? null : REGISTERS[scope?.register || "ob"];
  // A company whose output is not tonnes (machines washed, litres) names its own output measure.
  const m0 = metric === "tonnes" && reg?.out ? { ...DRILL_METRICS.tonnes, ...reg.out } : DRILL_METRICS[metric];
  const base = scope ? scope.path : [];
  const [picked, setPicked] = useState([]); // levels chosen below the header scope
  const [shift, setShift] = useState("all");
  const [own, setOwn] = useState("all");
  const [types, setTypes] = useState([]);
  if (!reg) return <div style={{ fontSize: 13, color: T.muted, padding: "18px 4px" }}>No asset data loaded for this structure yet. Upload the asset register and history under Setup, Data and history, and this chart drills from the group down to each machine.</div>;
  const PC = reg.levels.length - 1; // path columns before the measures
  const m = { ...m0, col: m0.col + (PC - 5) };
  const LEVELS = reg.levels;
  const siteCol = reg === REGISTERS.karoo ? 1 : 0, contractCol = siteCol + 1;
  const sliced = reg.rows.filter((r) => r[m.col] != null && (own === "all" || (OWNED[r[PC - 1]] || "Owned") === own) && (!types.length || types.includes(r[PC - 2]))
    && (!scope?.siteAcross || r[siteCol] === scope.siteAcross) && (!scope?.service || (reg.svcOf ? (reg.svcOf[r[contractCol]] || []).includes(scope.service) : serviceOf(r[contractCol]) === scope.service)) && (!scope?.sites || scope.sites.includes(r[siteCol])))
    .map((r) => { if (shift === "all") return r; const f = (SHIFT_SPLIT[m0.col] || [0.5, 0.5])[shift === "day" ? 0 : 1]; const c = [...r]; c[m.col] = r[m.col] * f; return c; });
  // Fold any level with a single member, so nobody clicks through one bar.
  const path = [...base, ...picked];
  const auto = [];
  for (;;) {
    const p = [...path, ...auto];
    if (p.length >= PC - 1) break;
    const names = [...new Set(sliced.filter((r) => p.every((n, i) => r[i] === n)).map((r) => r[p.length]))];
    if (names.length !== 1) break;
    auto.push(names[0]);
  }
  const full = [...path, ...auto];
  const depth = full.length;
  const rows = sliced.filter((r) => full.every((name, i) => r[i] === name));
  const groups = [...new Set(rows.map((r) => r[depth]))].map((name) => ({ name, value: aggregate(rows.filter((r) => r[depth] === name), m.col, m.agg) }))
    .sort((a, b) => b.value - a.value);
  const total = aggregate(rows, m.col, m.agg);
  const atAsset = depth >= PC - 1;
  const drill = (name) => { if (!atAsset && name) setPicked([...picked, ...auto, name]); };
  const goTo = (i) => setPicked(full.slice(base.length, i));
  const max = Math.max(...groups.map((g) => g.value), 1);
  const color = (v) => (m.target ? (v >= m.target ? T.good : v >= m.target - 8 ? T.warn : T.bad) : P.petrol);
  const allTypes = [...new Set(reg.rows.filter((r) => r[m.col] != null).map((r) => r[PC - 2]))];
  const active = (shift !== "all") + (own !== "all") + types.length;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 190px", gap: 16 }}>
      <div style={{ minWidth: 0 }}>
        <nav aria-label="Drill-down level" style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 4, marginBottom: 10, fontSize: 13 }}>
          {[reg.root, ...full].map((name, i) => {
            const here = i === depth; const locked = base.length > 0 && i <= base.length && !here; const folded = i > path.length && i <= depth && !here;
            return (
              <React.Fragment key={i}>
                {i > 0 && <ChevronRight size={14} color={T.muted} aria-hidden="true" />}
                <button onClick={() => goTo(i)} disabled={here || locked} title={locked ? "Set by the Where selector in the header" : folded ? "Only one at this level, so it opens automatically" : undefined}
                  style={{ border: "none", background: here ? T.creamDeep : "transparent", color: here ? T.ink : locked ? T.muted : P.petrol, fontWeight: here ? 700 : 600, fontStyle: folded ? "italic" : "normal", borderRadius: 7, padding: "3px 8px", cursor: here || locked ? "default" : "pointer", fontSize: 13 }}>{name}</button>
              </React.Fragment>
            );
          })}
          {picked.length > 0 && <button onClick={() => setPicked(picked.slice(0, -1))} style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 4, border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: "4px 9px", fontSize: 12, fontWeight: 600, cursor: "pointer", color: T.ink }}><CornerLeftUp size={13} aria-hidden="true" /> Roll up</button>}
        </nav>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: T.muted, marginBottom: 4 }}>
          <span>By {LEVELS[Math.min(depth + 1, PC)].toLowerCase()}{atAsset ? " (lowest level)" : ": select a bar to go deeper"}</span>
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
            <button key={g.name} onClick={() => drill(g.name)} disabled={atAsset} style={{ all: "unset", cursor: atAsset ? "default" : "pointer", display: "grid", gridTemplateColumns: "minmax(120px, 1fr) 2fr 90px 16px", gap: 10, alignItems: "center", padding: "4px 6px", borderRadius: 6, fontSize: 13 }}>
              <span style={{ color: T.ink, fontWeight: 600 }}>{g.name}</span>
              <span style={{ height: 8, background: "#F0F0F0", borderRadius: 5 }}><span style={{ display: "block", width: `${(g.value / max) * 100}%`, height: "100%", background: color(g.value), borderRadius: 5 }} /></span>
              <span style={{ textAlign: "right", fontWeight: 700, color: T.ink }}>{fmtV(g.value, m.unit)}</span>
              {!atAsset ? <ChevronRight size={14} color={T.muted} aria-hidden="true" /> : <span />}
            </button>
          ))}
          {!groups.length && <div style={{ fontSize: 13, color: T.muted }}>Nothing matches these slicers.</div>}
        </div>
        <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>{m.note}. Drill down the structure; slice across it on the right.</div>
      </div>
      <aside aria-label="Slicers" style={{ borderLeft: `1px solid ${T.line}`, paddingLeft: 14, display: "grid", gap: 14, alignContent: "start" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <strong style={{ fontSize: 13, color: T.ink }}>Slicers</strong>
          {active > 0 && <button onClick={() => { setShift("all"); setOwn("all"); setTypes([]); }} style={{ border: "none", background: "none", color: P.petrol, fontSize: 12, fontWeight: 600, cursor: "pointer" }}>Clear {active}</button>}
        </div>
        <div><div style={{ fontSize: 12, color: T.muted, marginBottom: 4 }}>Shift</div>
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{[["all", "Both"], ["day", "Day"], ["night", "Night"]].map(([id, l]) => <button key={id} aria-pressed={shift === id} onClick={() => setShift(id)} style={chip(shift === id)}>{l}</button>)}</div></div>
        <div><div style={{ fontSize: 12, color: T.muted, marginBottom: 4 }}>Ownership</div>
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{["all", "Owned", "Leased", "Rented"].map((id) => <button key={id} aria-pressed={own === id} onClick={() => setOwn(id)} style={chip(own === id)}>{id === "all" ? "All" : id}</button>)}</div></div>
        <div><div style={{ fontSize: 12, color: T.muted, marginBottom: 4 }}>Equipment type</div>
          <div style={{ display: "grid", gap: 4 }}>{allTypes.map((t) => (
            <label key={t} style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12, color: T.ink }}><input type="checkbox" checked={types.includes(t)} onChange={() => setTypes(types.includes(t) ? types.filter((x) => x !== t) : [...types, t])} /> {t}</label>
          ))}</div></div>
      </aside>
    </div>
  );
}

/**
 * Value driver tree, built for the sector and the service. Growth Suite starts from a standard tree for the
 * service (load and haul, drill and blast…) that AI fills from the sector pack, contracts and assets. People edit
 * it: rename, change values, change how children combine (+ − × ÷), add, hide or delete nodes.
 * To keep it readable it shows two levels at a time: select "Break down" on a node and that node becomes the top
 * of its own tree. Sample values for Ocean Blue.
 */
import React, { useMemo, useState } from "react";
import { ChevronRight, Plus, EyeOff, Eye, Trash2, Sparkles, Pencil, Home } from "lucide-react";
import { T, Card, Pill, Banner, tint, PALETTE as P } from "./ui";
import { moduleById } from "./data";
import { useSetup } from "./setup";
import { useSession, peekSession } from "./session";

// Node: [id, parent, label, value, module, kind (out|in), op (how it joins its siblings: + − × ÷)]
const LOAD_AND_HAUL = [
  ["n0", null, "Contract EBITDA", "R7.3m a month", "finance", "out"],
  ["n1", "n0", "Revenue", "R40.8m", "finance", "out", ""], ["n2", "n0", "Operating cost", "R33.5m", "finance", "out", "−"],
  ["n3", "n1", "Tonnes billed", "741 kt", "production", "out", ""], ["n4", "n1", "Rate per tonne", "R52.40", "commercial", "in", "×"], ["n5", "n1", "Claims and standby", "R1.9m", "commercial", "in", "+"],
  ["n6", "n3", "Truck hours worked", "6 240 h", "production", "out", ""], ["n7", "n3", "Loads per truck hour", "1.32", "production", "out", "×"], ["n8", "n3", "Payload per load", "90 t", "production", "out", "×"],
  ["n9", "n6", "Trucks available", "11.6 of 14", "engineering", "out", ""], ["n10", "n6", "Shift hours", "24 h a day", "production", "in", "×"], ["n11", "n6", "Utilisation", "71.5%", "production", "out", "×"],
  ["n12", "n9", "Fleet size", "14 trucks", "engineering", "in", ""], ["n13", "n9", "Physical availability", "86.2%", "engineering", "out", "×"],
  ["n14", "n13", "MTBF", "142 h", "engineering", "out", ""], ["n15", "n13", "MTBF + MTTR", "148 h", "engineering", "out", "÷"],
  ["n16", "n15", "MTTR", "6.1 h", "engineering", "out", ""], ["n17", "n14", "PM adherence", "92%", "engineering", "in", ""], ["n18", "n16", "Parts available first time", "81%", "supply", "in", ""],
  ["n19", "n11", "Available hours", "8 320 h", "production", "out", ""], ["n20", "n11", "Delay hours", "2 370 h", "production", "out", "−"],
  ["n21", "n20", "No operator", "31 h a week", "people", "in", ""], ["n22", "n20", "Waiting on blast", "22 h", "production", "in", "+"], ["n23", "n20", "Weather", "18 h", "production", "in", "+"], ["n24", "n20", "Hot-seat changes", "11 min each", "production", "in", "+"],
  ["n25", "n7", "60 minutes", "60", "production", "in", ""], ["n26", "n7", "Cycle time", "45.5 min", "production", "out", "÷"],
  ["n27", "n26", "Queue at the loader", "6.2 min", "production", "in", ""], ["n28", "n26", "Load time", "4.1 min", "production", "in", "+"], ["n29", "n26", "Haul and return", "31.4 min", "production", "out", "+"], ["n30", "n26", "Dump time", "3.8 min", "production", "in", "+"],
  ["n31", "n29", "Haul distance", "3.2 km", "production", "in", ""], ["n32", "n29", "Average speed", "12.2 km/h", "production", "out", "÷"], ["n33", "n32", "Road condition score", "3.1 of 5", "engineering", "in", ""],
  ["n34", "n8", "Rated payload", "90.7 t", "engineering", "in", ""], ["n35", "n8", "Fill factor", "91%", "production", "in", "×"],
  ["n36", "n2", "Fuel", "R6.2m", "supply", "out", ""], ["n37", "n2", "Labour", "R11.6m", "people", "out", "+"], ["n38", "n2", "Maintenance and tyres", "R6.3m", "engineering", "out", "+"], ["n39", "n2", "Fleet finance", "R8.9m", "finance", "in", "+"], ["n40", "n2", "Overheads", "R0.9m", "finance", "in", "+"],
  ["n41", "n36", "Litres used", "0.52 L/t", "production", "out", ""], ["n42", "n36", "Price per litre", "R22.10", "supply", "in", "×"], ["n43", "n41", "Engine hours", "8 900 h", "production", "out", ""], ["n44", "n41", "Burn rate", "46 L/h", "engineering", "out", "×"], ["n45", "n44", "Idle time", "1.3 h a shift", "production", "in", ""],
  ["n46", "n37", "Head count", "186", "people", "in", ""], ["n47", "n37", "Cost per person", "R55k", "people", "in", "×"], ["n48", "n37", "Overtime", "11% of hours", "people", "in", "+"],
  ["n49", "n38", "Planned maintenance", "R2.6m", "engineering", "in", ""], ["n50", "n38", "Breakdowns", "R2.1m", "engineering", "out", "+"], ["n51", "n38", "Tyres", "R1.6m", "engineering", "out", "+"],
];
const DRILL_AND_BLAST = [
  ["d0", null, "Drill and blast margin", "R0.6m a month", "finance", "out"],
  ["d1", "d0", "Revenue", "R4.1m", "finance", "out", ""], ["d2", "d0", "Cost", "R3.5m", "finance", "out", "−"],
  ["d3", "d1", "Metres drilled", "18 400 m", "production", "out", ""], ["d4", "d1", "Rate per metre", "R223", "commercial", "in", "×"],
  ["d5", "d3", "Drill hours", "520 h", "production", "out", ""], ["d6", "d3", "Metres per drill hour", "35.4", "production", "out", "×"],
  ["d7", "d2", "Explosives", "R1.4m", "supply", "out", ""], ["d8", "d2", "Labour", "R1.2m", "people", "out", "+"], ["d9", "d2", "Drill consumables", "R0.9m", "engineering", "out", "+"],
  ["d10", "d7", "Powder factor", "0.62 kg/bcm", "production", "in", ""], ["d11", "d7", "Volume blasted", "2.2 Mbcm", "production", "out", "×"], ["d12", "d7", "Price per kg", "R1.02", "supply", "in", "×"],
];
const EXPLORATION_DRILLING = [
  ["e0", null, "Drilling margin", "R7.4m a month", "finance", "out"],
  ["e1", "e0", "Revenue", "R46m", "finance", "out", ""], ["e2", "e0", "Cost", "R38.6m", "finance", "out", "−"],
  ["e3", "e1", "Metres drilled", "41 200 m", "production", "out", ""], ["e4", "e1", "Rate per metre", "R1 080", "commercial", "in", "×"], ["e5", "e1", "Standby and mobilisation", "R1.5m", "commercial", "in", "+"],
  ["e6", "e3", "Rig shifts worked", "350", "production", "out", ""], ["e7", "e3", "Metres per rig shift", "118 m", "production", "out", "×"],
  ["e8", "e6", "Rigs available", "87%", "engineering", "out", ""], ["e9", "e6", "Shifts planned", "400", "production", "in", "×"],
  ["e10", "e7", "Penetration rate", "14 m/h", "production", "in", ""], ["e11", "e7", "Productive hours a shift", "8.4 h", "production", "out", "×"],
  ["e12", "e11", "Moving between holes", "1.6 h", "production", "in", ""], ["e13", "e11", "Waiting on water or consumables", "0.9 h", "supply", "in", "+"],
  ["e14", "e2", "Crew", "R14.2m", "people", "out", ""], ["e15", "e2", "Bits, rods and consumables", "R9.8m", "supply", "out", "+"], ["e16", "e2", "Rig maintenance", "R6.1m", "engineering", "out", "+"], ["e17", "e2", "Fuel and camp", "R8.5m", "supply", "out", "+"],
  ["e18", "e15", "Metres per bit", "290 m", "production", "in", ""], ["e19", "e15", "Price per bit", "R9 600", "supply", "in", "÷"],
];
const CONSTRUCTION = [
  ["c0", null, "Project margin", "R6.1m a month", "finance", "out"],
  ["c1", "c0", "Value certified", "R61m", "commercial", "out", ""], ["c2", "c0", "Cost to date", "R54.9m", "finance", "out", "−"],
  ["c3", "c1", "Work done", "94% of programme", "production", "out", ""], ["c4", "c1", "Contract value per % complete", "R0.65m", "commercial", "in", "×"], ["c5", "c1", "Variations approved", "R1.8m", "commercial", "in", "+"],
  ["c6", "c3", "Planned progress", "100%", "production", "in", ""], ["c7", "c3", "Productivity factor", "0.94", "production", "out", "×"],
  ["c8", "c7", "Crew hours on productive work", "68%", "people", "out", ""], ["c9", "c7", "Rework", "3.1%", "production", "in", "−"], ["c10", "c7", "Waiting for materials", "4.2%", "supply", "in", "−"],
  ["c11", "c2", "Labour", "R21.4m", "people", "out", ""], ["c12", "c2", "Materials", "R18.6m", "supply", "out", "+"], ["c13", "c2", "Plant", "R9.2m", "engineering", "out", "+"], ["c14", "c2", "Subcontractors", "R5.7m", "commercial", "out", "+"],
  ["c15", "c13", "Plant hours", "4 100 h", "engineering", "out", ""], ["c16", "c13", "Cost per plant hour", "R2 240", "engineering", "in", "×"],
];
const ROAD_HAULAGE = [
  ["r0", null, "Haulage margin", "R8.6m a month", "finance", "out"],
  ["r1", "r0", "Revenue", "R72m", "finance", "out", ""], ["r2", "r0", "Cost", "R63.4m", "finance", "out", "−"],
  ["r3", "r1", "Tonnes delivered", "410 kt", "production", "out", ""], ["r4", "r1", "Rate per tonne", "R172", "commercial", "in", "×"], ["r5", "r1", "Abnormal loads", "R1.5m", "commercial", "in", "+"],
  ["r6", "r3", "Trips", "11 700", "production", "out", ""], ["r7", "r3", "Payload per trip", "35 t", "production", "out", "×"],
  ["r8", "r6", "Trucks on the road", "45 of 50", "engineering", "out", ""], ["r9", "r6", "Trips per truck", "5.2 a week", "production", "out", "×"],
  ["r10", "r9", "Turnaround at the mine", "2.4 h", "production", "in", ""], ["r11", "r9", "Turnaround at the siding", "1.8 h", "production", "in", "+"], ["r12", "r9", "Driving time", "7.6 h", "production", "in", "+"],
  ["r13", "r2", "Fuel", "R24.8m", "supply", "out", ""], ["r14", "r2", "Drivers", "R13.1m", "people", "out", "+"], ["r15", "r2", "Tyres and maintenance", "R9.4m", "engineering", "out", "+"], ["r16", "r2", "Truck finance", "R12.6m", "finance", "in", "+"], ["r17", "r2", "Tolls and permits", "R3.5m", "legal", "in", "+"],
  ["r18", "r13", "Litres per 100 km", "48", "engineering", "out", ""], ["r19", "r13", "Kilometres", "1.9 million", "production", "out", "×"], ["r20", "r13", "Price per litre", "R22.10", "supply", "in", "×"], ["r21", "r19", "Empty kilometres", "38%", "production", "in", ""],
];
const FUEL_MANAGEMENT = [
  ["f0", null, "Fuel services margin", "R4.9m a month", "finance", "out"],
  ["f1", "f0", "Revenue", "R96m", "finance", "out", ""], ["f2", "f0", "Cost", "R91.1m", "finance", "out", "−"],
  ["f3", "f1", "Litres sold", "4.1 million", "production", "out", ""], ["f4", "f1", "Margin per litre", "R1.20", "commercial", "in", "×"], ["f5", "f1", "Management fee", "R0.8m", "commercial", "in", "+"],
  ["f6", "f3", "Customer demand", "4.2 million L", "commercial", "in", ""], ["f7", "f3", "Run-outs avoided", "99.6%", "supply", "out", "×"],
  ["f8", "f2", "Fuel bought", "R82.4m", "supply", "out", ""], ["f9", "f2", "Stock losses", "0.4%", "finance", "out", "+"], ["f10", "f2", "Delivery and site costs", "R7.9m", "supply", "out", "+"],
  ["f11", "f9", "Tank dips reconciled daily", "92%", "production", "in", ""], ["f12", "f9", "Dispensing by tag only", "96%", "it", "in", "+"],
];
const SHUTDOWN = [
  ["s0", null, "Shutdown margin", "R2.2m this quarter", "finance", "out"],
  ["s1", "s0", "Contract value earned", "R14.5m", "commercial", "out", ""], ["s2", "s0", "Cost", "R12.3m", "finance", "out", "−"],
  ["s3", "s1", "Shutdowns delivered", "3", "production", "out", ""], ["s4", "s1", "Value per shutdown", "R4.2m", "commercial", "in", "×"], ["s5", "s1", "Approved variations", "R1.9m", "commercial", "in", "+"],
  ["s6", "s2", "Labour hours", "R6.8m", "people", "out", ""], ["s7", "s2", "Equipment and tooling", "R3.1m", "engineering", "out", "+"], ["s8", "s2", "Overruns", "R0.9m", "production", "out", "+"],
  ["s9", "s8", "Days over schedule", "1.5", "production", "in", ""], ["s10", "s8", "Crew cost per day", "R0.6m", "people", "in", "×"],
  ["s11", "s6", "Planned hours", "9 800", "production", "in", ""], ["s12", "s6", "Rate per hour", "R690", "people", "in", "×"],
];
const WASH_BAY = [
  ["w0", null, "Wash bay margin", "R0.4m a month", "finance", "out"],
  ["w1", "w0", "Revenue", "R1.6m", "finance", "out", ""], ["w2", "w0", "Cost", "R1.2m", "finance", "out", "−"],
  ["w3", "w1", "Machines washed", "1 120", "production", "out", ""], ["w4", "w1", "Rate per wash", "R1 430", "commercial", "in", "×"],
  ["w5", "w3", "Bays available", "3 of 3", "engineering", "out", ""], ["w6", "w3", "Washes per bay per shift", "6.2", "production", "out", "×"], ["w7", "w6", "Turnaround per machine", "38 min", "production", "in", ""],
  ["w8", "w2", "Water", "R0.2m", "esg", "out", ""], ["w9", "w2", "Labour", "R0.7m", "people", "out", "+"], ["w10", "w2", "Chemicals and power", "R0.3m", "supply", "out", "+"], ["w11", "w8", "Water recycled", "76%", "esg", "in", ""],
];
export const VDT_TEMPLATES = {
  mining: { label: "Mining", services: { loadhaul: ["Load and haul", LOAD_AND_HAUL], drillblast: ["Drill and blast", DRILL_AND_BLAST], exploration: ["Exploration drilling", EXPLORATION_DRILLING], fuel: ["Fuel supply and management", FUEL_MANAGEMENT], shutdown: ["Shutdowns", SHUTDOWN], washbay: ["Wash bays", WASH_BAY] } },
  construction: { label: "Construction", services: { project: ["Construction project", CONSTRUCTION] } },
  logistics: { label: "Logistics", services: { haulage: ["Road haulage", ROAD_HAULAGE] } },
  energy: { label: "Energy and fuel", services: { fuel: ["Fuel supply and management", FUEL_MANAGEMENT] } },
};
const toNodes = (rows) => rows.map(([id, parent, label, value, module, kind, op]) => ({ id, parent, label, value, module, kind, op: op || "", hidden: false }));
const OPS = ["+", "−", "×", "÷"];
const OP_WORD = { "+": "plus", "−": "minus", "×": "times", "÷": "divided by" };
const fld = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: T.ink, width: "100%", boxSizing: "border-box" };
const btn = { display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "5px 9px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };

export function ValueDriverTree() {
  const { divisions } = useSetup();
  const [divId, setDivId] = useState(divisions[0]?.id);
  const div = divisions.find((d) => d.id === divId) || divisions[0];
  return <VdtFor key={div.id} div={div} divisions={divisions} setDivId={setDivId} />;
}

// The best-fitting standard tree for a division's services.
const firstService = (pack, div) => {
  const sv = (div.sel.services || []).join(" ").toLowerCase();
  if (pack.services.exploration && /core|reverse/.test(sv) && !/load and haul/.test(sv)) return "exploration";
  if (pack.services.fuel && /fuel supply/.test(sv) && !/load and haul/.test(sv)) return "fuel";
  if (pack.services.shutdown && /shutdowns/.test(sv) && !/load and haul/.test(sv)) return "shutdown";
  if (pack.services.washbay && /wash bays/.test(sv) && !/load and haul/.test(sv)) return "washbay";
  return Object.keys(pack.services)[0];
};

function VdtFor({ div, divisions, setDivId }) {
  const sector = div.sector;
  const pack = VDT_TEMPLATES[sector] || VDT_TEMPLATES.mining;
  const [service, setService] = useSession(`vdt:${div.id}:${sector}:service`, () => firstService(pack, div));
  const [nodes, setNodes] = useSession(`vdt:${div.id}:${sector}:${service}`, () => toNodes(pack.services[service][1]));
  const root = nodes.find((n) => !n.parent);
  const [focus, setFocus] = useState(root.id);
  const [sel, setSel] = useState(null);
  const [showHidden, setShowHidden] = useState(false);
  const byId = useMemo(() => Object.fromEntries(nodes.map((n) => [n.id, n])), [nodes]);
  const kids = (id) => nodes.filter((n) => n.parent === id && (showHidden || !n.hidden));
  const allKids = (id) => nodes.filter((n) => n.parent === id);
  const trail = []; for (let n = byId[focus]; n; n = byId[n.parent]) trail.unshift(n);
  const f = byId[focus] || root;
  const set = (id, patch) => setNodes(nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)));
  const pickService = (s) => { const ns = peekSession(`vdt:${div.id}:${sector}:${s}`) || toNodes(pack.services[s][1]); setService(s); setFocus(ns.find((n) => !n.parent).id); setSel(null); };
  const addChild = (pid) => { const id = `x${Date.now()}`; setNodes([...nodes, { id, parent: pid, label: "New driver", value: "", module: byId[pid].module, kind: "in", op: allKids(pid).length ? "+" : "", hidden: false }]); setSel(id); };
  const remove = (id) => { const gone = new Set([id]); let grew = true; while (grew) { grew = false; nodes.forEach((n) => { if (n.parent && gone.has(n.parent) && !gone.has(n.id)) { gone.add(n.id); grew = true; } }); } setNodes(nodes.filter((n) => !gone.has(n.id))); setSel(null); };
  const formula = (id) => { const k = kids(id); return k.length ? `${byId[id].label} = ${k.map((c, i) => `${i ? `${c.op || "+"} ` : ""}${c.label}`).join(" ")}` : ""; };
  const hiddenCount = nodes.filter((n) => n.hidden).length;
  const s = sel && byId[sel];

  const Box = ({ n, big }) => {
    const m = moduleById(n.module); const deeper = allKids(n.id).length;
    const out = n.kind === "out";
    return (
      <div style={{ position: "relative", display: "grid", gap: 4, justifyItems: "center", textAlign: "center", minWidth: big ? 220 : 130, maxWidth: big ? 300 : 170, background: out ? (m ? m.color : T.shale) : "#fff", color: out ? "#fff" : T.ink, border: `2px solid ${sel === n.id ? T.ink : m ? m.color : T.line}`, borderRadius: 12, padding: big ? "12px 16px" : "9px 10px", opacity: n.hidden ? 0.45 : 1, boxShadow: "0 2px 6px rgba(0,0,0,0.08)" }}>
        <button onClick={() => setSel(sel === n.id ? null : n.id)} style={{ all: "unset", cursor: "pointer", display: "grid", gap: 2, justifyItems: "center" }}>
          <span style={{ fontWeight: 800, fontSize: big ? 16 : 13, lineHeight: 1.25 }}>{n.label}</span>
          {n.value && <span style={{ fontSize: big ? 14 : 12, fontWeight: 600, opacity: 0.9 }}>{n.value}</span>}
          <span style={{ fontSize: 10, opacity: 0.8 }}>{m ? m.short || m.label : ""} · {out ? "result" : "input"}</span>
        </button>
        {!big && deeper > 0 && <button onClick={() => { setFocus(n.id); setSel(null); }} style={{ ...btn, padding: "2px 8px", fontSize: 11, background: out ? "rgba(255,255,255,0.2)" : tint(m ? m.color : T.shale, "14"), color: out ? "#fff" : T.ink, border: "none" }}>Break down ({deeper}) <ChevronRight size={11} aria-hidden="true" /></button>}
      </div>
    );
  };

  const level1 = kids(f.id);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Banner title="Value driver tree" sub="Standard for your sector and service, built by AI from your sector pack, contracts and assets. Edit it to fit." icon="grid" />
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", background: "#fff", border: `1px solid ${T.line}`, borderRadius: 12, padding: "10px 14px" }}>
        {divisions.length > 1 && <><span style={{ fontSize: 12, color: T.muted }}>Division</span><select aria-label="Division" value={div.id} onChange={(e) => setDivId(e.target.value)} style={{ border: `1px solid ${T.line}`, borderRadius: 8, padding: "5px 8px", fontSize: 13, fontWeight: 700 }}>{divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></>}
        <span style={{ fontSize: 12, color: T.muted }}>Sector</span><Pill color="#fff" bg={T.shale}>{pack.label}</Pill>
        <span style={{ fontSize: 12, color: T.muted, marginLeft: 6 }}>Service</span>
        <div role="tablist" aria-label="Service" style={{ display: "inline-flex", gap: 3, padding: 3, background: "#F2F2F2", borderRadius: 9 }}>
          {Object.entries(pack.services).map(([k, [l]]) => <button key={k} role="tab" aria-selected={service === k} onClick={() => pickService(k)} style={{ border: "none", borderRadius: 7, padding: "5px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer", background: service === k ? T.shale : "transparent", color: service === k ? "#fff" : T.body }}>{l}</button>)}
        </div>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, color: P.violet, fontWeight: 600 }}><Sparkles size={13} aria-hidden="true" /> Drafted by AI, {nodes.length} drivers</span>
        <span style={{ flex: 1 }} />
        {hiddenCount > 0 && <button style={btn} onClick={() => setShowHidden(!showHidden)}>{showHidden ? <EyeOff size={13} aria-hidden="true" /> : <Eye size={13} aria-hidden="true" />} {showHidden ? "Hide" : "Show"} {hiddenCount} hidden</button>}
        <button style={btn} onClick={() => pickService(service)}>Reset to the standard tree</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: s ? "minmax(0, 1fr) 280px" : "minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
        <Card title={f.label} aside="Showing two levels. Select a box to edit it; Break down opens its own tree.">
          <nav aria-label="Tree path" style={{ display: "flex", gap: 4, alignItems: "center", flexWrap: "wrap", marginBottom: 14, fontSize: 12 }}>
            {trail.map((n, i) => (
              <React.Fragment key={n.id}>
                {i > 0 && <ChevronRight size={12} color={T.muted} aria-hidden="true" />}
                <button onClick={() => { setFocus(n.id); setSel(null); }} disabled={n.id === focus} style={{ border: "none", background: n.id === focus ? tint(T.shale, "14") : "transparent", borderRadius: 6, padding: "3px 7px", fontSize: 12, fontWeight: n.id === focus ? 800 : 600, color: n.id === focus ? T.ink : T.brand, cursor: n.id === focus ? "default" : "pointer", display: "inline-flex", alignItems: "center", gap: 4 }}>{i === 0 && <Home size={12} aria-hidden="true" />}{n.label}</button>
              </React.Fragment>
            ))}
          </nav>
          <div style={{ overflowX: "auto", paddingBottom: 6 }}>
            <div style={{ display: "grid", justifyItems: "center", gap: 0, minWidth: "max-content", padding: "0 8px" }}>
              <Box n={f} big />
              {level1.length > 0 && <>
                <div style={{ fontSize: 12, color: T.body, background: T.cream, borderRadius: 999, padding: "4px 12px", margin: "10px 0 0", fontWeight: 600 }}>{formula(f.id)}</div>
                <div style={{ width: 2, height: 14, background: T.line }} />
                <div style={{ display: "flex", alignItems: "flex-start", gap: 0, borderTop: `2px solid ${T.line}`, paddingTop: 14 }}>
                  {level1.map((c, i) => {
                    const g = kids(c.id);
                    return (
                      <React.Fragment key={c.id}>
                        {i > 0 && <OpBadge op={c.op || "+"} onPick={(op) => set(c.id, { op })} />}
                        <div style={{ display: "grid", justifyItems: "center", padding: "0 6px" }}>
                          <Box n={c} />
                          {g.length > 0 && <>
                            <div style={{ width: 2, height: 12, background: T.line }} />
                            <div style={{ display: "flex", alignItems: "flex-start", gap: 0, background: tint(moduleById(c.module)?.color || T.shale, "0D"), borderRadius: 12, padding: 8 }}>
                              {g.map((gc, j) => (
                                <React.Fragment key={gc.id}>
                                  {j > 0 && <OpBadge small op={gc.op || "+"} onPick={(op) => set(gc.id, { op })} />}
                                  <div style={{ padding: "0 3px" }}><Box n={gc} /></div>
                                </React.Fragment>
                              ))}
                            </div>
                          </>}
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
              </>}
              {!level1.length && <div style={{ fontSize: 13, color: T.muted, marginTop: 12 }}>No drivers under {f.label} yet. <button style={btn} onClick={() => addChild(f.id)}><Plus size={12} aria-hidden="true" /> Add one</button></div>}
            </div>
          </div>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 12, color: T.muted, marginTop: 10 }}>
            <span><span style={{ display: "inline-block", width: 12, height: 12, borderRadius: 3, background: T.shale, marginRight: 5, verticalAlign: -2 }} />Result (output KPI), coloured by function</span>
            <span><span style={{ display: "inline-block", width: 12, height: 12, borderRadius: 3, border: `2px solid ${T.shale}`, marginRight: 5, verticalAlign: -3 }} />Input KPI: what a team does</span>
            <span>Select an operator to change how drivers combine.</span>
          </div>
        </Card>
        {s && (
          <Card title="Edit driver" aside={s.parent ? `Under ${byId[s.parent]?.label}` : "Top of the tree"}>
            <div style={{ display: "grid", gap: 8 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: T.body }}>Name<input style={fld} value={s.label} onChange={(e) => set(s.id, { label: e.target.value })} /></label>
              <label style={{ fontSize: 12, fontWeight: 700, color: T.body }}>Value now<input style={fld} value={s.value} onChange={(e) => set(s.id, { value: e.target.value })} /></label>
              <label style={{ fontSize: 12, fontWeight: 700, color: T.body }}>Result or input<select style={fld} value={s.kind} onChange={(e) => set(s.id, { kind: e.target.value })}><option value="out">Result (output)</option><option value="in">Input: something a team does</option></select></label>
              <label style={{ fontSize: 12, fontWeight: 700, color: T.body }}>Function<select style={fld} value={s.module} onChange={(e) => set(s.id, { module: e.target.value })}>{["finance", "commercial", "production", "engineering", "supply", "safety", "people", "esg", "legal", "it"].map((id) => <option key={id} value={id}>{moduleById(id).label}</option>)}</select></label>
              {s.parent && allKids(s.parent)[0]?.id !== s.id && (
                <div style={{ fontSize: 12, fontWeight: 700, color: T.body }}>Joins the drivers before it by
                  <div style={{ display: "flex", gap: 4, marginTop: 4 }}>{OPS.map((o) => <button key={o} onClick={() => set(s.id, { op: o })} aria-pressed={s.op === o} title={OP_WORD[o]} style={{ ...btn, flex: 1, justifyContent: "center", fontSize: 15, fontWeight: 800, background: s.op === o ? T.shale : "#fff", color: s.op === o ? "#fff" : T.ink }}>{o}</button>)}</div>
                </div>
              )}
              {formula(s.id) && <div style={{ fontSize: 12, color: T.body, background: T.cream, borderRadius: 8, padding: "6px 8px" }}>{formula(s.id)}</div>}
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
                <button style={btn} onClick={() => addChild(s.id)}><Plus size={12} aria-hidden="true" /> Add driver under it</button>
                {allKids(s.id).length > 0 && s.id !== focus && <button style={btn} onClick={() => { setFocus(s.id); setSel(null); }}>Open its tree <ChevronRight size={12} aria-hidden="true" /></button>}
                {s.parent && <button style={btn} onClick={() => set(s.id, { hidden: !s.hidden })}>{s.hidden ? <Eye size={12} aria-hidden="true" /> : <EyeOff size={12} aria-hidden="true" />} {s.hidden ? "Show" : "Hide"}</button>}
                {s.parent && <button style={{ ...btn, color: T.bad }} onClick={() => remove(s.id)}><Trash2 size={12} aria-hidden="true" /> Delete</button>}
              </div>
              <div style={{ fontSize: 11, color: T.muted, display: "flex", gap: 4, alignItems: "center" }}><Pencil size={11} aria-hidden="true" /> Hidden drivers stay in the maths but drop off the picture. Deleting removes the drivers under it too.</div>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

function OpBadge({ op, onPick, small }) {
  const [open, setOpen] = useState(false);
  const size = small ? 22 : 28;
  return (
    <div style={{ position: "relative", alignSelf: "center", margin: small ? "0 1px" : "0 2px" }}>
      <button onClick={() => setOpen(!open)} aria-label={`Operator: ${OP_WORD[op]}. Change it`} style={{ width: size, height: size, borderRadius: size / 2, border: `2px solid ${T.shale}`, background: "#fff", color: T.shale, fontWeight: 900, fontSize: small ? 13 : 16, cursor: "pointer", display: "grid", placeItems: "center", padding: 0 }}>{op}</button>
      {open && (
        <div style={{ position: "absolute", top: size + 4, left: "50%", transform: "translateX(-50%)", zIndex: 5, display: "flex", gap: 3, background: "#fff", border: `1px solid ${T.line}`, borderRadius: 9, padding: 4, boxShadow: "0 6px 18px rgba(0,0,0,0.15)" }}>
          {OPS.map((o) => <button key={o} onClick={() => { onPick(o); setOpen(false); }} style={{ width: 26, height: 26, borderRadius: 6, border: "none", background: o === op ? T.shale : "#F2F2F2", color: o === op ? "#fff" : T.ink, fontWeight: 800, cursor: "pointer" }}>{o}</button>)}
        </div>
      )}
    </div>
  );
}

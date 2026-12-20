/**
 * Pictorial views for the MOS ERP preview:
 *  - DiagramTree: a top-down diagram (site structure, org chart). With `editable`, nodes can be
 *    dragged onto another node to move them. Changes are saved with the company.
 *  - ValueChainMap: the whole mining operation from plan to client, with support functions.
 */
import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, RotateCcw, Move } from "lucide-react";
import { T, Icon, Pill, StatusDot, ModuleTag } from "./ui";
import { moduleById } from "./data";
import { useSession } from "./session";

const TREE_CSS = `
.mos-tree, .mos-tree ul { list-style: none; margin: 0; padding: 0; }
.mos-tree { display: flex; justify-content: center; min-width: max-content; padding: 6px 12px 12px; }
.mos-tree ul { display: flex; justify-content: center; padding-top: 22px; position: relative; }
.mos-tree li { position: relative; padding: 22px 6px 0; display: flex; flex-direction: column; align-items: center; }
.mos-tree > li { padding-top: 0; }
.mos-tree li::before, .mos-tree li::after { content: ""; position: absolute; top: 0; width: 50%; height: 22px; border-top: 2px solid #D6D6D6; }
.mos-tree li::before { right: 50%; }
.mos-tree li::after { left: 50%; border-left: 2px solid #D6D6D6; }
.mos-tree li:only-child::before, .mos-tree li:only-child::after { display: none; }
.mos-tree li:only-child { padding-top: 0; }
.mos-tree li:first-child::before, .mos-tree li:last-child::after { border: 0 none; }
.mos-tree li:last-child::before { border-right: 2px solid #D6D6D6; border-radius: 0 8px 0 0; }
.mos-tree li:first-child::after { border-radius: 8px 0 0 0; }
.mos-tree > li::before, .mos-tree > li::after { display: none; }
.mos-tree ul::before { content: ""; position: absolute; top: 0; left: 50%; height: 22px; border-left: 2px solid #D6D6D6; }
.mos-tree-node { transition: box-shadow 120ms ease, transform 120ms ease; }
.mos-tree-node.drop { box-shadow: 0 0 0 3px #9E9E9E; transform: translateY(-1px); }
@media (prefers-reduced-motion: reduce) { .mos-tree-node { transition: none; } }
`;

const KIND_STYLE = {
  company: { bg: T.shale, fg: "#fff", sub: "#E0E0E0", icon: "building" },
  site: { bg: T.brand, fg: "#fff", sub: "#E0E0E0", icon: "compass" },
  pit: { bg: T.creamDeep, fg: T.ink, sub: T.muted, icon: "excavator" },
  area: { bg: "#fff", fg: T.ink, sub: T.muted, icon: "dozer" },
  person: { bg: "#fff", fg: T.ink, sub: T.muted, icon: "users" },
  lead: { bg: T.shale, fg: "#fff", sub: "#E0E0E0", icon: "users" },
  manager: { bg: T.creamDeep, fg: T.ink, sub: T.muted, icon: "users" },
  crew: { bg: T.cream, fg: T.ink, sub: T.muted, icon: "users" },
  kpiOut: { bg: T.shale, fg: "#fff", sub: "#E0E0E0", icon: "gauge" },
  kpiIn: { bg: "#fff", fg: T.ink, sub: T.muted, icon: "trending" },
};

function isDescendant(nodes, id, maybeChild) {
  let cur = nodes.find((n) => n.id === maybeChild);
  while (cur && cur.parent) {
    if (cur.parent === id) return true;
    cur = nodes.find((n) => n.id === cur.parent);
  }
  return false;
}

export function DiagramTree({ initial, saveAs, editable = false, note }) {
  // Only trees with a saveAs name can be edited, and their changes are saved with the company.
  const [saved, setNodes] = useSession(saveAs || "tree:readOnly", null);
  const nodes = (saveAs && saved) || initial;
  const [dragId, setDragId] = useState(null);
  const [overId, setOverId] = useState(null);
  const [msg, setMsg] = useState(null);
  const root = nodes.find((n) => !n.parent);
  const scroller = useRef(null);
  // Wide charts open centred on the top box.
  useEffect(() => {
    const el = scroller.current;
    if (el && el.scrollWidth > el.clientWidth) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, []);
  const children = (id) => nodes.filter((n) => n.parent === id);

  const drop = (targetId, draggedId) => {
    setOverId(null);
    const id = draggedId || dragId;
    if (!id || id === targetId || isDescendant(nodes, id, targetId)) return;
    const moved = nodes.find((n) => n.id === id), target = nodes.find((n) => n.id === targetId);
    if (!moved || !target || moved.parent === targetId) return;
    setNodes(nodes.map((n) => (n.id === id ? { ...n, parent: targetId } : n)));
    setMsg(`Moved ${moved.label} under ${target.label}.`);
    setDragId(null);
  };

  const renderNode = (n) => {
    const k = KIND_STYLE[n.kind] || KIND_STYLE.area;
    const kids = children(n.id);
    const canDrag = editable && n.parent;
    return (
      <li key={n.id}>
        <div
          className={`mos-tree-node${overId === n.id ? " drop" : ""}`}
          draggable={canDrag || undefined}
          onDragStart={canDrag ? (e) => { setDragId(n.id); e.dataTransfer.setData("text/plain", n.id); e.dataTransfer.effectAllowed = "move"; } : undefined}
          onDragEnd={() => { setDragId(null); setOverId(null); }}
          onDragOver={editable ? (e) => { e.preventDefault(); if (overId !== n.id) setOverId(n.id); } : undefined}
          onDragLeave={editable ? () => setOverId(null) : undefined}
          onDrop={editable ? (e) => { e.preventDefault(); drop(n.id, e.dataTransfer.getData("text/plain")); } : undefined}
          style={{
            minWidth: 112, maxWidth: 168, userSelect: "none", background: k.bg, color: k.fg, border: `1px solid ${k.bg === "#fff" ? T.line : "transparent"}`,
            borderRadius: 12, padding: "10px 12px", boxShadow: "0 1px 2px rgba(62,39,35,0.08)", cursor: canDrag ? "grab" : "default",
            opacity: dragId === n.id ? 0.5 : 1, textAlign: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
            <Icon name={n.icon || k.icon} size={15} color={k.fg} />
            <span style={{ fontWeight: 700, fontSize: 13, lineHeight: 1.25 }}>{n.label}</span>
          </div>
          {n.sub && <div style={{ fontSize: 11, color: k.sub, marginTop: 3, lineHeight: 1.3 }}>{n.sub}</div>}
          {n.badge && <div style={{ marginTop: 6 }}><Pill color={k.fg === "#fff" ? T.ink : T.body} bg={k.fg === "#fff" ? "#fff" : "#F2F2F2"} style={{ fontSize: 11, padding: "2px 8px" }}>{n.badge}</Pill></div>}
        </div>
        {kids.length > 0 && <ul>{kids.map(renderNode)}</ul>}
      </li>
    );
  };

  return (
    <div>
      <style>{TREE_CSS}</style>
      {editable && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10, fontSize: 12, color: T.muted }}>
          <Move size={15} aria-hidden="true" /> Drag a box onto another box to move it there.
          <button onClick={() => { setNodes(initial); setMsg(null); }} style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "5px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
            <RotateCcw size={13} aria-hidden="true" /> Reset
          </button>
        </div>
      )}
      <div ref={scroller} style={{ overflowX: "auto", background: T.cream, border: `1px solid ${T.line}`, borderRadius: 14, padding: "18px 0" }}>
        {root && <ul className="mos-tree">{renderNode(root)}</ul>}
      </div>
      {(msg || note) && <div role="status" style={{ fontSize: 12, color: msg ? T.brand : T.muted, marginTop: 10, fontWeight: msg ? 600 : 400 }}>{msg || note}</div>}
    </div>
  );
}

// ─── Value chain ──────────────────────────────────────────────────────────────
export const CHAIN_STAGES = [
  { id: "plan", label: "Plan and survey", icon: "compass", module: "production", assets: "Survey drone, GPS base", people: 4, kpi: "Plan issued on time", value: "5 of 5 days", status: "green" },
  { id: "drill", label: "Drill", icon: "drill", module: "production", assets: "3 drill rigs", people: 9, kpi: "Metres drilled vs plan", value: "97%", status: "amber" },
  { id: "blast", label: "Blast", icon: "shield", module: "safety", assets: "Explosives magazine", people: 6, kpi: "Blasts on schedule", value: "3 of 3", status: "green" },
  { id: "load", label: "Load", icon: "excavator", module: "production", assets: "4 excavators", people: 16, kpi: "Loads per hour", value: "5.4 (plan 6)", status: "amber" },
  { id: "haul", label: "Haul", icon: "truck", module: "production", assets: "14 haul trucks", people: 52, kpi: "Trucks available", value: "11 of 14", status: "red", bottleneck: "HT-07 down, HT-09 no night operator" },
  { id: "rom", label: "ROM and weighbridge", icon: "building", module: "commercial", assets: "Weighbridge, 2 dozers", people: 7, kpi: "Tonnes measured today", value: "26 100 t", status: "green" },
  { id: "customer", label: "Customer plant", icon: "handshake", module: "commercial", assets: "Customer's", people: 0, kpi: "Monthly SLA", value: "9 of 10 met", status: "amber" },
];
export const CHAIN_SUPPORT = [
  { module: "engineering", what: "Keeps the fleet available: services, breakdowns, tyres" },
  { module: "safety", what: "Risk assessments, area clearances, blast exclusion" },
  { module: "supply", what: "Fuel, explosives, parts and tyres on site" },
  { module: "people", what: "Rosters, operator training, licences and medicals" },
  { module: "finance", what: "Costs, invoicing from measured tonnes, margin" },
];

export function ValueChainMap({ go, stages = CHAIN_STAGES, support = CHAIN_SUPPORT, flow = "Material flow: about 28 000 tonnes a day, from bench to customer" }) {
  return (
    <div>
      <div style={{ display: "flex", alignItems: "stretch", gap: 0, overflowX: "auto", padding: "16px 2px 6px" }}>
        {stages.map((s, i) => {
          const sc = s.status === "red" ? T.bad : s.status === "amber" ? T.warn : T.good;
          return (
            <React.Fragment key={s.id}>
              <button onClick={() => go && go("/mos/execute", s.module)} style={{
                flex: "1 0 150px", textAlign: "left", cursor: "pointer", background: "#fff", border: `1px solid ${s.bottleneck ? "#F3C9C3" : T.line}`,
                borderTop: `5px solid ${sc}`, borderRadius: 14, padding: 12, display: "flex", flexDirection: "column", gap: 8, position: "relative",
              }}>
                {s.bottleneck && <span style={{ position: "absolute", top: -14, right: 10 }}><Pill color="#fff" bg={T.bad} style={{ fontSize: 11 }}>Bottleneck today</Pill></span>}
                <span style={{ width: 42, height: 42, borderRadius: 12, background: T.creamDeep, display: "grid", placeItems: "center" }}><Icon name={s.icon} size={22} color={T.shale} /></span>
                <span style={{ fontWeight: 700, color: T.ink, fontSize: 15 }}>{s.label}</span>
                <span style={{ fontSize: 12, color: T.body }}>{s.assets}{s.people ? ` · ${s.people} people` : ""}</span>
                <span style={{ marginTop: "auto", fontSize: 12, color: T.muted }}>{s.kpi}</span>
                <span style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, color: sc, fontSize: 14 }}><StatusDot status={s.status} /> {s.value}</span>
                {s.bottleneck && <span style={{ fontSize: 11, color: T.bad, lineHeight: 1.35 }}>{s.bottleneck}</span>}
              </button>
              {i < stages.length - 1 && (
                <span aria-hidden="true" style={{ flex: "0 0 26px", display: "grid", placeItems: "center" }}><ArrowRight size={20} color="#BDBDBD" /></span>
              )}
            </React.Fragment>
          );
        })}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "8px 0 14px", fontSize: 12, color: T.muted }}>
        <span style={{ flex: 1, height: 0, borderTop: `2px dashed #CFCFCF` }} />
        {flow}
        <span style={{ flex: 1, height: 0, borderTop: `2px dashed #CFCFCF` }} />
      </div>
      <div style={{ display: "grid", gap: 8 }}>
        {support.map((s) => (
          <button key={s.module} onClick={() => go && go("/mos", s.module)} style={{ display: "grid", gridTemplateColumns: "150px 1fr", gap: 12, alignItems: "center", textAlign: "left", cursor: "pointer", background: T.cream, border: `1px solid ${T.line}`, borderRadius: 10, padding: "8px 12px" }}>
            <ModuleTag module={moduleById(s.module)} />
            <span style={{ fontSize: 13, color: T.body }}>{s.what}</span>
          </button>
        ))}
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 10 }}>Top row: the core activities that deliver the work. Below: the support modules that keep every stage running. Click a stage or module to open it.</div>
    </div>
  );
}

// ─── Sample trees ─────────────────────────────────────────────────────────────
export const STRUCTURE_NODES = [
  { id: "co", parent: null, label: "Ocean Blue Mine", sub: "Contract miner", kind: "company" },
  { id: "s1", parent: "co", label: "Pit 2", sub: "Mpumalanga coalfield", kind: "site" },
  { id: "p1", parent: "s1", label: "Pit 2 North", sub: "Coal and overburden", kind: "pit", badge: "8 machines" },
  { id: "p2", parent: "s1", label: "Pit 2 South", sub: "Coal", kind: "pit", badge: "6 machines" },
  { id: "a0", parent: "s1", label: "ROM and weighbridge", sub: "Measure and stockpile", kind: "area", icon: "building" },
  { id: "a4", parent: "s1", label: "Workshop and stores", sub: "Engineering and supply", kind: "area", icon: "wrench" },
  { id: "a1", parent: "p1", label: "Coal benches", sub: "Benches 1 to 4", kind: "area" },
  { id: "a2", parent: "p1", label: "Overburden dump", sub: "Dump 3", kind: "area" },
  { id: "a3", parent: "p2", label: "Coal benches", sub: "Benches 1 to 3", kind: "area" },
];

export const ORG_NODES = [
  { id: "md", parent: null, label: "Managing director", sub: "L. Ndaba", kind: "lead" },
  { id: "cm", parent: "md", label: "Contract manager", sub: "R. Pillay", kind: "manager", badge: "Commercial" },
  { id: "mo", parent: "md", label: "Mine overseer", sub: "T. Mokoena", kind: "manager", badge: "Production" },
  { id: "em", parent: "md", label: "Engineering manager", sub: "B. Mthembu (acting)", kind: "manager", badge: "Engineering" },
  { id: "sh", parent: "md", label: "SHEQ officer", sub: "Z. Khoza", kind: "manager", badge: "Safety" },
  { id: "fm", parent: "md", label: "Financial manager", sub: "A. Naidoo", kind: "manager", badge: "Finance" },
  { id: "hr", parent: "md", label: "HR officer", sub: "L. Botha", kind: "manager", badge: "People" },
  { id: "so", parent: "fm", label: "Stores officer", sub: "N. Mabaso", kind: "person", badge: "Supply" },
  { id: "sa", parent: "mo", label: "Crew A", sub: "S. Dlamini · 34", kind: "crew" },
  { id: "sb", parent: "mo", label: "Crew B", sub: "J. Mahlangu · 33", kind: "crew" },
  { id: "sc", parent: "mo", label: "Crew C", sub: "P. Nkosi · 33", kind: "crew" },
  { id: "sd", parent: "mo", label: "Crew D", sub: "M. Khumalo · 32", kind: "crew" },
  { id: "ef", parent: "em", label: "Mechanical foreman", sub: "K. Venter · 22", kind: "crew" },
  { id: "ee", parent: "em", label: "Electrical foreman", sub: "D. Molefe · 9", kind: "crew" },
  { id: "ep", parent: "em", label: "Maintenance planner", sub: "C. Smith", kind: "person" },
];

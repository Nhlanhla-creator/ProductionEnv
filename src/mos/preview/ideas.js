/**
 * Continuous improvement: gates the company can rename or add to, value sitting at each gate,
 * a register of ideas with IDs, a detail panel per idea with benefit tracking, and a
 * template to record new ideas. Preview only: changes stay on screen.
 */
import React, { useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, LineChart, Line, Legend } from "recharts";
import { ResponsiveContainer } from "./chartKit";
import { Pencil, Plus, X, Check, Lightbulb } from "lucide-react";
import { T, Card, Grid, Pill, ModuleTag, ViewSwitch, th, td, rands } from "./ui";
import { CranfieldGrid, PipelineSummary, Classifier, SessionSteps, QUADRANTS, TYPE_COLORS } from "./cranfield";
import { MODULES, moduleById } from "./data";
import { useSession } from "./session";

const TRACKS = ["Opex", "Capex", "Growth", "Management processes"];
// Default gates follow BIG's business-improvement method; every company can rename or add gates.
const START_GATES = [
  { id: "g1", name: "Idea", exit: "Idea form complete and signed off" },
  { id: "g2", name: "Evaluation", exit: "Business case, risks, action plan and KPIs agreed" },
  { id: "g3", name: "Implementation", exit: "Owner runs the action plan; weekly review" },
  { id: "g4", name: "Cash flowing", exit: "At least 50% of the expected benefit achieved" },
  { id: "g5", name: "Locked in", exit: "100% of the benefit sustained for 3 months" },
];
const RENAME = { Raised: "Idea", Assessed: "Evaluation", Approved: "Implementation", "In trial": "Cash flowing", Proven: "Locked in" };
const SEED = [
  { id: "CI-031", title: "Hot-seat changes at the pit instead of the workshop", gate: "g5", track: "Opex", module: "production", owner: "T. Mokoena", sponsor: "Managing director", value: 410000, realised: 290000,
    problem: "Operators drive trucks to the workshop for shift change, losing 25 minutes per truck per shift.", idea: "Change operators at a marked bay at the pit edge, with a bus bringing the next crew.",
    kpi: "Loads per hour", baseline: "5.2", target: "5.6", cost: 60000, raised: "2 Aug", history: [["Raised", "2 Aug"], ["Assessed", "16 Aug"], ["Approved", "23 Aug"], ["In trial", "1 Sep"], ["Proven", "1 Nov"]] },
  { id: "CI-034", title: "Hydraulic hose inspection in the pre-shift check", gate: "g4", track: "Opex", module: "engineering", owner: "B. Mthembu", sponsor: "Engineering manager", value: 260000, realised: 40000,
    problem: "Hose failures cause 46 hours of breakdowns a month on haul trucks.", idea: "Add a 2-minute hose check with photos to the pre-shift checklist.",
    kpi: "MTBF, haul trucks", baseline: "142 h", target: "170 h", cost: 15000, raised: "20 Oct", history: [["Raised", "20 Oct"], ["Assessed", "27 Oct"], ["Approved", "3 Nov"], ["In trial", "10 Nov"]] },
  { id: "CI-036", title: "Lease two extra trucks for rain-season recovery", gate: "g2", track: "Capex", module: "commercial", owner: "R. Pillay", sponsor: "Managing director", value: 900000, realised: 0,
    problem: "Rain season costs 3 to 4 weeks of tonnes we cannot recover with the current fleet.", idea: "Lease two trucks for January to March to catch up after rain days.",
    kpi: "Tonnes vs plan", baseline: "94%", target: "99%", cost: 1800000, raised: "5 Nov", history: [["Raised", "5 Nov"], ["Assessed", "19 Nov"]] },
  { id: "CI-038", title: "Bid for the customer's new east pit overburden", gate: "g2", track: "Growth", module: "commercial", owner: "R. Pillay", sponsor: "Managing director", value: 6200000, realised: 0,
    problem: "Growth goal needs new work; the customer is opening an east pit in 2027.", idea: "Prepare a bid using the second excavator team and two leased trucks.",
    kpi: "Revenue", baseline: "R412m", target: "R470m", cost: 250000, raised: "12 Nov", history: [["Raised", "12 Nov"], ["Assessed", "26 Nov"]] },
  { id: "CI-040", title: "Shorter daily RAP with a one-page pack", gate: "g4", track: "Management processes", module: null, owner: "L. Ndaba", sponsor: "Managing director", value: 0, realised: 0,
    problem: "The daily RAP runs 55 minutes against 30 and starts late.", idea: "One-page pack, standing meeting, timekeeper, actions captured live.",
    kpi: "RAP attendance on time", baseline: "72%", target: "95%", cost: 0, raised: "1 Nov", history: [["Raised", "1 Nov"], ["Assessed", "4 Nov"], ["Approved", "6 Nov"], ["In trial", "10 Nov"]] },
  { id: "CI-041", title: "Fuel bowser at ramp 3 to cut queueing", gate: "g1", track: "Opex", module: "supply", owner: "N. Mabaso", sponsor: "Financial manager", value: 180000, realised: 0,
    problem: "Trucks queue 12 minutes on average at the main diesel bay.", idea: "Station a fuel bowser at ramp 3 during peak refuelling.",
    kpi: "Fuel litres per tonne", baseline: "0.52", target: "0.50", cost: 35000, raised: "3 Dec", history: [["Raised", "3 Dec"]] },
  { id: "CI-042", title: "Night-shift relief operator pool", gate: "g1", track: "Management processes", module: "people", owner: "L. Botha", sponsor: "HR manager", value: 120000, realised: 0,
    problem: "Night shift loses tonnes when operators are absent.", idea: "Train six relief operators who can drive any haul truck.",
    kpi: "Operator coverage per shift", baseline: "93%", target: "99%", cost: 90000, raised: "6 Dec", history: [["Raised", "6 Dec"]] },
];

// Cranfield quadrant, value score (1 to 10) and ease (1 to 10, 10 = easiest) for each seed idea.
const CLASS = {
  "CI-031": ["efficiency", 7, 9], "CI-034": ["efficiency", 6, 9], "CI-036": ["keyop", 8, 5], "CI-038": ["strategic", 9, 4],
  "CI-040": ["efficiency", 5, 8], "CI-041": ["efficiency", 4, 7], "CI-042": ["keyop", 7, 7],
};
const MORE = [
  { id: "CI-043", title: "Renew the water use licence and fix dust-suppression runoff", gate: "g2", track: "Opex", module: "legal", owner: "P. Zulu", sponsor: "Managing director", value: 0, realised: 0, cranfield: "keyop", score: 9, ease: 6,
    problem: "The water use licence expires in March and runoff from dust suppression breaches a condition.", idea: "Lodge the renewal now and add a silt trap at the haul road low point.",
    kpi: "Compliance obligations met", baseline: "94%", target: "100%", cost: 140000, raised: "1 Dec", history: [["Idea", "1 Dec"], ["Evaluation", "8 Dec"]] },
  { id: "CI-044", title: "Second coal customer: mobilise a mini-fleet for a 6-month trial", gate: "g1", track: "Growth", module: "commercial", owner: "R. Pillay", sponsor: "Managing director", value: 4800000, realised: 0, cranfield: "strategic", score: 8, ease: 3,
    problem: "One customer brings 97% of revenue (two Inyanga contracts), which blocks debt and equity funding.", idea: "Offer a second miner a 6-month trial with three trucks and one excavator.",
    kpi: "Top customer share of revenue", baseline: "100%", target: "80%", cost: 600000, raised: "4 Dec", history: [["Idea", "4 Dec"]] },
  { id: "CI-045", title: "Trial payload monitoring to stop underloading", gate: "g2", track: "Capex", module: "engineering", owner: "B. Mthembu", sponsor: "Engineering manager", value: 950000, realised: 0, cranfield: "highpot", score: 7, ease: 5,
    problem: "Trucks carry 6 to 8% below rated payload on average; we cannot see it per load.", idea: "Fit payload monitors to two trucks for 3 months and compare tonnes per load.",
    kpi: "Tonnes per load", baseline: "84 t", target: "89 t", cost: 220000, raised: "15 Nov", history: [["Idea", "15 Nov"], ["Evaluation", "29 Nov"]] },
  { id: "CI-046", title: "Solar and battery for the workshop", gate: "g1", track: "Capex", module: "esg", owner: "M. Khumalo", sponsor: "Financial manager", value: 380000, realised: 0, cranfield: "highpot", score: 5, ease: 4,
    problem: "Load shedding stops the workshop and diesel generators cost R31 000 a month.", idea: "Size a solar and battery system for the workshop and stores.",
    kpi: "Generator diesel per month", baseline: "R31 000", target: "R8 000", cost: 1900000, raised: "28 Nov", history: [["Idea", "28 Nov"]] },
  { id: "CI-047", title: "Rebuild HT-07 hydraulics with the OEM kit", gate: "g3", track: "Capex", module: "engineering", owner: "B. Mthembu", sponsor: "Engineering manager", value: 520000, realised: 0, cranfield: "keyop", score: 8, ease: 8,
    problem: "HT-07 has failed twice in three weeks on the same pump.", idea: "Replace the pump, hoses and cooler with the OEM rebuild kit, not patch repairs.",
    kpi: "Availability HT-07", baseline: "61%", target: "88%", cost: 310000, raised: "25 Nov", history: [["Idea", "25 Nov"], ["Evaluation", "27 Nov"], ["Implementation", "2 Dec"]] },
];
MORE.push(
  { id: "CI-048", title: "Invoice weekly on measured tonnes, not monthly", gate: "g2", track: "Opex", module: "finance", owner: "A. Venter", sponsor: "Financial manager", value: 450000, realised: 0, cranfield: "efficiency", score: 6, ease: 8,
    problem: "Invoices wait for month-end survey, so cash arrives 45 days after the work.", idea: "Agree weekly provisional invoices on weighbridge tonnes, trued up at month-end.",
    kpi: "Debtors days", baseline: "45", target: "32", cost: 20000, raised: "2 Dec", history: [["Idea", "2 Dec"], ["Evaluation", "9 Dec"]] },
  { id: "CI-049", title: "Fatigue monitoring trial on night-shift trucks", gate: "g1", track: "Capex", module: "safety", owner: "S. Nkosi", sponsor: "SHEQ officer", value: 300000, realised: 0, cranfield: "highpot", score: 6, ease: 5,
    problem: "Two night-shift near misses this quarter involved drowsy operators.", idea: "Fit fatigue cameras to four trucks for 3 months and compare alerts with near misses.",
    kpi: "Night-shift near misses", baseline: "2 a quarter", target: "0", cost: 180000, raised: "5 Dec", history: [["Idea", "5 Dec"]] },
  { id: "CI-050", title: "Tablet shift capture at both pits", gate: "g3", track: "Capex", module: "it", owner: "J. Smit", sponsor: "Engineering manager", value: 200000, realised: 0, cranfield: "keyop", score: 7, ease: 7,
    problem: "Paper tally sheets mean 9% of shift data arrives after the 08:00 RAP.", idea: "Supervisors capture loads, hours and delays on rugged tablets that sync at the pit office.",
    kpi: "Shift data captured by 08:00", baseline: "91%", target: "98%", cost: 95000, raised: "20 Nov", history: [["Idea", "20 Nov"], ["Evaluation", "26 Nov"], ["Implementation", "3 Dec"]] },
);
export const SEED_IDEAS = [...SEED.map((i) => ({ ...i, cranfield: CLASS[i.id][0], score: CLASS[i.id][1], ease: CLASS[i.id][2], history: i.history.map(([g, d]) => [RENAME[g] || g, d]) })), ...MORE];

const axis = { tick: { fontSize: 11, fill: T.muted }, axisLine: false, tickLine: false };
const tip = { contentStyle: { borderRadius: 10, border: `1px solid ${T.line}`, fontSize: 12 }, cursor: { fill: "rgba(62,39,35,0.04)" } };
const field = { width: "100%", border: `1px solid ${T.line}`, borderRadius: 8, padding: "8px 10px", fontSize: 13, color: T.ink, background: "#fff", boxSizing: "border-box" };
const lbl = { fontSize: 12, fontWeight: 600, color: T.body, display: "grid", gap: 4 };

function Gates({ gates, setGates, ideas }) {
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState("");
  const sum = (g) => ideas.filter((i) => i.gate === g).reduce((n, i) => n + i.value, 0);
  const addGate = () => {
    const id = `g${Date.now()}`;
    const copy = [...gates]; copy.splice(gates.length - 1, 0, { id, name: "New gate" });
    setGates(copy); setEditing(id); setDraft("New gate");
  };
  return (
    <Card title="Gates and the value at each" aside="Rename gates to match your own process, or add one">
      <div style={{ display: "flex", alignItems: "stretch", overflowX: "auto", gap: 0 }}>
        {gates.map((g, i) => {
          const v = sum(g.id), n = ideas.filter((x) => x.gate === g.id).length, last = i === gates.length - 1;
          return (
            <div key={g.id} style={{ flex: "1 0 150px", padding: "14px 22px 14px 28px", marginLeft: i ? -6 : 0, background: last ? T.good : i % 2 ? "#5D4037" : "#3E2723", color: "#fff",
              clipPath: i === 0 ? "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)" : "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%, 14px 50%)" }}>
              {editing === g.id ? (
                <form onSubmit={(e) => { e.preventDefault(); setGates(gates.map((x) => (x.id === g.id ? { ...x, name: draft.trim() || x.name } : x))); setEditing(null); }} style={{ display: "flex", gap: 4 }}>
                  <input aria-label="Gate name" autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} style={{ width: "100%", border: "none", borderRadius: 6, padding: "3px 6px", fontSize: 13 }} />
                  <button type="submit" aria-label="Save name" style={{ border: "none", borderRadius: 6, background: "#fff", cursor: "pointer", display: "inline-flex", alignItems: "center" }}><Check size={14} color={T.ink} aria-hidden="true" /></button>
                </form>
              ) : (
                <button onClick={() => { setEditing(g.id); setDraft(g.name); }} title="Rename gate" style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "none", border: "none", color: "#fff", cursor: "pointer", padding: 0, fontSize: 13, fontWeight: 700 }}>
                  {g.name} <Pencil size={12} aria-hidden="true" />
                </button>
              )}
              <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{v ? rands(v) : "R0"}</div>
              <div style={{ fontSize: 12, opacity: 0.85 }}>{n === 1 ? "1 idea" : `${n} ideas`}, value a year</div>
              {g.exit && <div style={{ fontSize: 11, opacity: 0.8, marginTop: 4, lineHeight: 1.35 }}>Exit: {g.exit}</div>}
            </div>
          );
        })}
      </div>
      <button onClick={addGate} style={{ marginTop: 12, display: "inline-flex", alignItems: "center", gap: 6, border: `1px dashed #BDBDBD`, background: "#fff", color: T.ink, borderRadius: 9, padding: "7px 12px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
        <Plus size={15} aria-hidden="true" /> Add a gate
      </button>
    </Card>
  );
}

function IdeaDetail({ idea, gates, onClose }) {
  const gateName = (id) => gates.find((g) => g.id === id)?.name || id;
  const months = ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb"];
  const monthly = idea.value / 12;
  let exp = 0, act = 0;
  const tracking = months.map((m, i) => {
    exp += monthly;
    if (i < 4 && idea.realised) act += idea.realised / 4;
    return { m, expected: Math.round(exp / 1000), realised: i < 4 && idea.realised ? Math.round(act / 1000) : null };
  });
  return (
    <div role="dialog" aria-modal="true" aria-label={`Idea ${idea.id}`} onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 1000, display: "flex", justifyContent: "flex-end" }}>
      <aside onClick={(e) => e.stopPropagation()} style={{ width: "min(620px, 100%)", height: "100%", overflowY: "auto", background: "#fff", padding: 22, boxShadow: "-10px 0 40px rgba(0,0,0,0.2)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
          <div>
            <div style={{ fontSize: 12, color: T.muted }}>{idea.id} · {idea.track} · raised {idea.raised}</div>
            <h2 style={{ margin: "4px 0 8px", fontSize: 20, color: T.ink }}>{idea.title}</h2>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><ModuleTag module={moduleById(idea.module)} /><Pill color="#fff" bg={T.shale}>{gateName(idea.gate)}</Pill>
              {idea.cranfield && <Pill color="#fff" bg={QUADRANTS[idea.cranfield].color}>{QUADRANTS[idea.cranfield].name}</Pill>}
              <Pill color="#fff" bg={TYPE_COLORS[idea.track]}>{idea.track}</Pill>
              {idea.score && <Pill>Value {idea.score}/10 · ease {idea.ease}/10</Pill>}</div>
          </div>
          <button onClick={onClose} aria-label="Close" style={{ background: "none", border: "none", cursor: "pointer" }}><X size={20} color={T.muted} aria-hidden="true" /></button>
        </div>
        <Grid min={170} gap={10} style={{ margin: "16px 0" }}>
          {[["Owner", idea.owner], ["Sponsor", idea.sponsor], ["Expected value a year", idea.value ? rands(idea.value) : "Not money: behaviour"], ["Cost to implement", idea.cost ? rands(idea.cost) : "None"], ["Realised so far", idea.realised ? rands(idea.realised) : "R0"], ["KPI it should move", idea.kpi]].map(([k, v]) => (
            <div key={k} style={{ background: "#FCFBF8", border: `1px solid ${T.line}`, borderRadius: 10, padding: 10 }}><div style={{ fontSize: 11, color: T.muted }}>{k}</div><div style={{ fontWeight: 700, color: T.ink, fontSize: 14 }}>{v}</div></div>
          ))}
        </Grid>
        {[["The problem", idea.problem], ["The idea", idea.idea], ["How we will know it worked", `${idea.kpi} moves from ${idea.baseline} to ${idea.target}.`]].map(([k, v]) => (
          <div key={k} style={{ marginBottom: 14 }}><div style={{ fontWeight: 700, color: T.ink, fontSize: 14, marginBottom: 4 }}>{k}</div><div style={{ fontSize: 14, color: T.body, lineHeight: 1.55 }}>{v}</div></div>
        ))}
        <div style={{ fontWeight: 700, color: T.ink, fontSize: 14, margin: "6px 0" }}>Gate history</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
          {idea.history.map(([g, d]) => <Pill key={g}>{g}: {d}</Pill>)}
        </div>
        {idea.value > 0 && (
          <>
            <div style={{ fontWeight: 700, color: T.ink, fontSize: 14, marginBottom: 4 }}>Benefit tracking</div>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={tracking} margin={{ top: 10, right: 10, left: -10 }}>
                <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="m" {...axis} /><YAxis {...axis} unit="k" /><Tooltip {...tip} /><Legend wrapperStyle={{ fontSize: 12 }} />
                <Line dataKey="expected" name="Expected, cumulative" stroke="#9E9E9E" strokeDasharray="5 4" strokeWidth={2} dot={false} />
                <Line dataKey="realised" name="Realised, signed off" stroke={T.good} strokeWidth={3} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
            <div style={{ fontSize: 12, color: T.muted, lineHeight: 1.5 }}>Realised value is measured each month from the KPI against its baseline and signed off by Finance before it counts.</div>
          </>
        )}
      </aside>
    </div>
  );
}

function NewIdeaForm({ gates, onAdd, onClose }) {
  const [f, setF] = useState({ title: "", problem: "", idea: "", track: "Opex", cranfield: "efficiency", score: "5", ease: "5", module: "production", owner: "", kpi: "", baseline: "", target: "", value: "", cost: "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const valid = f.title.trim() && f.problem.trim() && f.owner.trim();
  return (
    <div role="dialog" aria-modal="true" aria-label="New idea" onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 1000, display: "grid", placeItems: "center", padding: 16 }}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); if (valid) onAdd(f); }} style={{ background: "#fff", borderRadius: 16, padding: 20, width: "min(720px, 100%)", maxHeight: "90vh", overflowY: "auto", display: "grid", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <div><div style={{ fontSize: 18, fontWeight: 700, color: T.ink }}>New idea</div><div style={{ fontSize: 12, color: T.muted }}>It starts at the first gate, {gates[0].name.toLowerCase()}, and gets the next idea number.</div></div>
          <button type="button" onClick={onClose} aria-label="Close" style={{ background: "none", border: "none", cursor: "pointer" }}><X size={18} color={T.muted} aria-hidden="true" /></button>
        </div>
        <label style={lbl}>Idea in one line<input autoFocus style={field} value={f.title} onChange={set("title")} placeholder="e.g. Fuel bowser at ramp 3 to cut queueing" /></label>
        <label style={lbl}>What is the problem?<textarea rows={2} style={field} value={f.problem} onChange={set("problem")} placeholder="What goes wrong, how often, and what it costs" /></label>
        <label style={lbl}>What is the idea?<textarea rows={2} style={field} value={f.idea} onChange={set("idea")} placeholder="What will be done differently" /></label>
        <Grid min={160} gap={10}>
          <label style={lbl}>Type<select style={field} value={f.track} onChange={set("track")}>{TRACKS.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label style={lbl}>Cranfield quadrant<select style={field} value={f.cranfield} onChange={set("cranfield")}>{Object.entries(QUADRANTS).map(([id, q]) => <option key={id} value={id}>{q.name}</option>)}</select></label>
          <label style={lbl}>Value, 1 to 10<input type="number" min={1} max={10} style={field} value={f.score} onChange={set("score")} /></label>
          <label style={lbl}>Ease, 1 to 10 (10 = easiest)<input type="number" min={1} max={10} style={field} value={f.ease} onChange={set("ease")} /></label>
          <label style={lbl}>Module<select style={field} value={f.module} onChange={set("module")}>{MODULES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
          <label style={lbl}>Owner<input style={field} value={f.owner} onChange={set("owner")} placeholder="Who drives it" /></label>
          <label style={lbl}>KPI it should move<input style={field} value={f.kpi} onChange={set("kpi")} placeholder="e.g. Fuel litres per tonne" /></label>
          <label style={lbl}>Baseline<input style={field} value={f.baseline} onChange={set("baseline")} placeholder="Today" /></label>
          <label style={lbl}>Target<input style={field} value={f.target} onChange={set("target")} placeholder="After" /></label>
          <label style={lbl}>Expected value a year (R)<input inputMode="numeric" style={field} value={f.value} onChange={set("value")} placeholder="e.g. 180000" /></label>
          <label style={lbl}>Cost to implement (R)<input inputMode="numeric" style={field} value={f.cost} onChange={set("cost")} placeholder="e.g. 35000" /></label>
        </Grid>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button type="button" onClick={onClose} style={{ border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "8px 14px", fontWeight: 600, cursor: "pointer" }}>Cancel</button>
          <button type="submit" disabled={!valid} style={{ border: "none", background: valid ? T.shale : "#BDBDBD", color: "#fff", borderRadius: 8, padding: "8px 14px", fontWeight: 700, cursor: valid ? "pointer" : "not-allowed" }}>Add idea</button>
        </div>
      </form>
    </div>
  );
}

export default function ImprovementPage({ mod, go }) {
  const [gates, setGates] = useSession("ideas:gates", START_GATES);
  const [ideas, setIdeas] = useSession("ideas:list", SEED_IDEAS);
  const [view, setView] = useState("pipeline");
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);
  const list = mod ? ideas.filter((i) => i.module === mod.id) : ideas;
  const gateName = (id) => gates.find((g) => g.id === id)?.name || "Removed gate";
  const byTrack = TRACKS.map((t) => ({ track: t, value: list.filter((i) => i.track === t).reduce((n, i) => n + i.value, 0) / 1e6 }));
  const add = (f) => {
    const num = 31 + ideas.length + 12;
    setIdeas([...ideas, { ...f, id: `CI-0${num}`, gate: gates[0].id, value: Number(f.value) || 0, cost: Number(f.cost) || 0, score: Math.min(10, Math.max(1, Number(f.score) || 5)), ease: Math.min(10, Math.max(1, Number(f.ease) || 5)), realised: 0, sponsor: "To be agreed", raised: "Today", history: [[gates[0].name, "Today"]] }]);
    setAdding(false);
  };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <ViewSwitch views={[{ id: "pipeline", label: "Pipeline and gates" }, { id: "grid", label: "Prioritise: Cranfield grid" }]} active={view} onPick={setView} />
        <button onClick={() => setAdding(true)} style={{ display: "inline-flex", alignItems: "center", gap: 6, background: T.shale, color: "#fff", border: "none", borderRadius: 10, padding: "8px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
          <Lightbulb size={15} aria-hidden="true" /> New idea
        </button>
      </div>
      {view === "grid" && (
        <>
          <CranfieldGrid ideas={list} onOpen={setOpen} />
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
            <Classifier ideas={list} onApply={(id, q) => setIdeas(ideas.map((i) => (i.id === id ? { ...i, cranfield: q } : i)))} />
            <SessionSteps go={go} />
          </div>
          <PipelineSummary ideas={list} gates={gates} />
        </>
      )}
      {view === "pipeline" && <>
      <Gates gates={gates} setGates={setGates} ideas={list} />
      <Card title="Idea register" aside="Click an idea to see the full detail">
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["ID", "Idea", "Type", "Quadrant", "Module", "Owner", "Gate", "Value a year", "Realised"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{list.map((i) => (
              <tr key={i.id} onClick={() => setOpen(i)} onKeyDown={(e) => { if (e.key === "Enter") setOpen(i); }} tabIndex={0} style={{ cursor: "pointer" }}>
                <td style={{ ...td, fontWeight: 700, color: T.brand, whiteSpace: "nowrap" }}>{i.id}</td>
                <td style={{ ...td, color: T.ink, minWidth: 220 }}>{i.title}</td>
                <td style={td}><span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span style={{ width: 9, height: 9, borderRadius: "50%", background: TYPE_COLORS[i.track] }} />{i.track}</span></td>
                <td style={td}>{i.cranfield ? <Pill color={QUADRANTS[i.cranfield].color} bg={`${QUADRANTS[i.cranfield].color}1A`}>{QUADRANTS[i.cranfield].name}</Pill> : "–"}</td>
                <td style={td}><ModuleTag module={moduleById(i.module)} /></td>
                <td style={td}>{i.owner}</td>
                <td style={td}><Pill>{gateName(i.gate)}</Pill></td>
                <td style={{ ...td, fontWeight: 700, color: T.ink }}>{i.value ? rands(i.value) : "—"}</td>
                <td style={{ ...td, color: i.realised ? T.good : T.muted, fontWeight: 600 }}>{i.realised ? rands(i.realised) : "R0"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
      <Grid min={320}>
        <Card title="Value by type" aside="R million a year">
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={byTrack} margin={{ top: 10, right: 10, left: -20 }}>
              <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="track" {...axis} /><YAxis {...axis} />
              <Tooltip {...tip} formatter={(v) => [`R${v.toFixed(2)}m`, "Value"]} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={46}>{byTrack.map((b) => <Cell key={b.track} fill={TYPE_COLORS[b.track]} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card title="How benefits are tracked">
          <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: T.body, lineHeight: 1.7 }}>
            <li>Every idea names the KPI it should move, with a baseline before it starts.</li>
            <li>Each month the MOS measures the KPI and works out the value: change from baseline × volume × rate.</li>
            <li>Finance checks and signs off the value before it counts as realised.</li>
            <li>Benefits count only after the idea passes the last gate, and for 12 months after that.</li>
            <li>Realised value rolls up to the improvement and savings KPIs in each module.</li>
          </ol>
        </Card>
      </Grid>
      </>}
      {open && <IdeaDetail idea={open} gates={gates} onClose={() => setOpen(null)} />}
      {adding && <NewIdeaForm gates={gates} onAdd={add} onClose={() => setAdding(false)} />}
    </div>
  );
}

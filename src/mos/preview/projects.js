/**
 * Projects and shutdowns: every "Project or shutdown" contract from Setup, run through four phases
 * (plan, mobilise, execute, close-out). Pick a project to see what its phase needs. Sample figures.
 */
import React, { useState } from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { T, Card, Pill, tint, PALETTE as P, th, td } from "./ui";
import { useSetup } from "./setup";
import { useSession } from "./setupEdit";

const PHASES = ["Plan", "Mobilise", "Execute", "Close-out"];
const PHASE_COLORS = [P.violet, P.sienna, P.petrol, P.olive];
// What each phase has to get done before the next starts.
const GATES = {
  Plan: ["Scope and work packs signed by the customer", "Critical path schedule baselined", "Permits and isolations planned", "People, cranes and scaffolding booked", "Long-lead spares ordered"],
  Mobilise: ["People inducted and medically fit", "Lifting equipment certified on site", "Tools calibrated and tagged", "Laydown area and site office set up", "Pre-start risk assessment signed"],
  Execute: ["Daily progress against the critical path", "Permits closed at the end of every shift", "Changes to scope approved before work", "Quality hold points signed off"],
  "Close-out": ["Punch list cleared", "Handover certificate signed by the customer", "Final invoice and variations raised", "Equipment demobilised and returned", "Lessons learned captured"],
};
// Sample state per project, in order: phase, % gate items done, budget R m, forecast R m, planned %, actual %, days to go (negative is late).
const SAMPLE = [[2, 3, 8.4, 9.1, 62, 55, 6], [1, 3, 3.1, 3.0, 0, 0, 12], [0, 2, 6.8, 6.8, 0, 0, 140], [3, 3, 4.2, 4.5, 100, 100, -19], [2, 2, 120, 126, 48, 44, 190]];
// Start and end from the "Runs" text (e.g. "3 to 21 Feb 2027", "Jul 2026 to Jun 2027", "May 2027").
const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
function span(when = "") {
  const t = when.toLowerCase();
  const months = [...t.matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/g)].map((m) => MON.indexOf(m[1]));
  const years = [...t.matchAll(/\b(20\d\d)\b/g)].map((m) => +m[1]);
  const days = [...t.matchAll(/\b(\d{1,2})\b/g)].map((m) => +m[1]);
  if (!months.length || !years.length) return null;
  const y1 = years[0], y2 = years[years.length - 1];
  const start = new Date(y1, months[0], days.length ? days[0] : 1);
  const end = new Date(y2, months[months.length - 1], days.length > 1 ? days[days.length - 1] : new Date(y2, months[months.length - 1] + 1, 0).getDate());
  return [start, end];
}
// The phase follows the dates: not started and far off is planning; within six weeks is mobilising.
const stateFor = (c, i) => {
  const s = span(c.when), now = new Date(), day = 86400000;
  const base = SAMPLE[i % SAMPLE.length];
  if (!s) return SAMPLE[i % 3];
  const [start, end] = s;
  if (end < now) return [3, 3, base[2], +(base[2] * 1.07).toFixed(1), 100, 100, -Math.round((now - end) / day)];
  if (start <= now) { const plan = Math.round(((now - start) / (end - start)) * 100); return [2, 2 + (i % 2), base[2], +(base[2] * 1.05).toFixed(1), plan, Math.max(0, plan - 4 - (i % 3) * 2), Math.round((end - now) / day)]; }
  const toGo = Math.round((start - now) / day);
  return [toGo <= 60 ? 1 : 0, toGo <= 60 ? 3 : 2, base[2], base[3], 0, 0, toGo];
};

const d0 = (c) => `${c.div}|${c.id}`;
const numIn = { border: `1px solid ${T.line}`, borderRadius: 7, padding: "4px 6px", fontSize: 12, fontFamily: "inherit", width: 70 };
export function ProjectsBoard() {
  const { divisions } = useSetup();
  const projects = divisions.flatMap((d) => (d.contracts || []).filter((c) => c.type === "Project or shutdown").map((c) => ({ ...c, div: d.name })));
  const [edits, setEdits] = useSession("projects:edits", {});
  const list = projects.map((c, i) => { const [phase, done, budget, forecast, plan, actual, days] = stateFor(c, i); return { ...c, phase, done, budget, forecast, plan, actual, days, ...(edits[`${d0(c)}`] || {}) }; });
  const [pick, setPick] = useState(list[0]?.id ? `${list[0].div}|${list[0].id}` : null);
  const setP = (x, patch) => setEdits({ ...edits, [d0(x)]: { ...(edits[d0(x)] || {}), ...patch } });
  if (!list.length) return null;
  const p = list.find((x) => `${x.div}|${x.id}` === pick) || list[0];
  const gates = GATES[PHASES[p.phase]];
  const over = p.forecast - p.budget;
  return (
    <Card title="Projects and shutdowns" aside={`${list.length} from Setup: plan, mobilise, execute, close out`}>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Project", "Customer and site", "Runs", "Phase", "Budget vs forecast", "Progress"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{list.map((x) => {
            const on = x === p;
            return (
              <tr key={`${x.div}|${x.id}`} onClick={() => setPick(`${x.div}|${x.id}`)} style={{ cursor: "pointer", background: on ? tint(PHASE_COLORS[x.phase], "12") : "transparent" }}>
                <td style={{ ...td, fontWeight: 700, color: T.ink, borderLeft: `4px solid ${on ? PHASE_COLORS[x.phase] : "transparent"}` }}><button onClick={() => setPick(`${x.div}|${x.id}`)} aria-pressed={on} style={{ all: "unset", cursor: "pointer" }}>{x.name}</button></td>
                <td style={td}>{x.client}, {x.site}</td>
                <td style={{ ...td, whiteSpace: "nowrap" }}>{x.when || "Dates not set"}</td>
                <td style={td}>
                  <div style={{ display: "flex", gap: 2 }} aria-label={`Phase: ${PHASES[x.phase]}`}>{PHASES.map((ph, i) => <span key={ph} title={ph} style={{ width: 26, height: 8, borderRadius: 4, background: i <= x.phase ? PHASE_COLORS[i] : "#E8E8E8" }} />)}</div>
                  <div style={{ fontSize: 11, color: T.muted, marginTop: 3 }}>{PHASES[x.phase]}</div>
                </td>
                <td style={{ ...td, whiteSpace: "nowrap", color: x.forecast > x.budget ? T.bad : T.good, fontWeight: 700 }}>R{x.budget}m / R{x.forecast}m</td>
                <td style={td}>{x.phase < 2 ? <span style={{ fontSize: 12, color: T.muted }}>Not started</span> : (
                  <div style={{ minWidth: 120 }}>
                    <div style={{ position: "relative", height: 8, background: "#EEE", borderRadius: 4 }}><span style={{ position: "absolute", inset: 0, width: `${x.actual}%`, background: x.actual >= x.plan ? T.good : T.warn, borderRadius: 4 }} /><span style={{ position: "absolute", left: `${x.plan}%`, top: -3, bottom: -3, width: 2, background: T.ink }} /></div>
                    <div style={{ fontSize: 11, color: T.muted, marginTop: 3 }}>{x.actual}% done, {x.plan}% planned</div>
                  </div>
                )}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14, marginTop: 14 }}>
        <div style={{ border: `1px solid ${T.line}`, borderTop: `4px solid ${PHASE_COLORS[p.phase]}`, borderRadius: 12, padding: 12 }}>
          <div style={{ fontSize: 12, color: T.muted }}>{p.div}</div>
          <strong style={{ color: T.ink, fontSize: 15 }}>{p.name}</strong>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "8px 0" }}>
            <Pill color="#fff" bg={PHASE_COLORS[p.phase]}>{PHASES[p.phase]}</Pill>
            <Pill color={over > 0 ? T.bad : T.good} bg={over > 0 ? T.badSoft : T.goodSoft}>{over > 0 ? `R${over.toFixed(1)}m over budget` : over < 0 ? `R${(-over).toFixed(1)}m under budget` : "On budget"}</Pill>
            <Pill>{p.days < 0 ? `Closed ${-p.days} days ago` : `${p.days} days to ${p.phase === 3 ? "close" : p.phase === 2 ? "handover" : "start"}`}</Pill>
          </div>
          <div style={{ fontSize: 12, color: T.body }}>{p.phase === 2 ? `Work is ${p.plan - p.actual > 0 ? `${p.plan - p.actual} points behind the critical path; recover it before handover or agree a new date with ${p.client}.` : "on the critical path."}` : p.phase === 3 ? "Done on site. Finish the paperwork so the final invoice can go out." : "Not started on site yet. The gate list must be complete before the next phase."}</div>
        </div>
        <div style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: T.ink, marginBottom: 6 }}>{PHASES[p.phase]} gate: {p.done} of {gates.length} done</div>
          {gates.map((g, i) => (
            <button key={g} onClick={() => setP(p, { done: i < p.done ? i : i + 1 })} aria-pressed={i < p.done} style={{ all: "unset", cursor: "pointer", display: "flex", gap: 7, alignItems: "center", fontSize: 13, color: i < p.done ? T.body : T.ink, padding: "3px 0" }}>
              {i < p.done ? <CheckCircle2 size={15} color={T.good} aria-hidden="true" /> : <Circle size={15} color={T.bad} aria-hidden="true" />}{g}
            </button>
          ))}
          <div style={{ fontSize: 11, color: T.muted, marginTop: 4 }}>Click an item to tick it off. Items are done in order.</div>
        </div>
        <div style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 12, display: "grid", gap: 8, alignContent: "start" }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: T.ink }}>Update this project</div>
          <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, color: T.muted }}>Phase
            <select aria-label={`Phase of ${p.name}`} value={p.phase} onChange={(e) => setP(p, { phase: Number(e.target.value), done: 0 })} style={{ ...numIn, width: 120 }}>{PHASES.map((ph, i) => <option key={ph} value={i}>{ph}</option>)}</select>
          </label>
          {[["budget", "Budget (R m)"], ["forecast", "Forecast (R m)"], ["plan", "Planned progress (%)"], ["actual", "Actual progress (%)"]].map(([k, l]) => (
            <label key={k} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, color: T.muted }}>{l}
              <input aria-label={`${l}, ${p.name}`} value={p[k]} onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, ""); setP(p, { [k]: v === "" ? 0 : Number(v) }); }} style={numIn} />
            </label>
          ))}
        </div>
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 10 }}>Projects come from contracts marked "Project or shutdown" in Setup. Ongoing and call-off contracts are run through the normal plan and execute rhythm instead.</div>
    </Card>
  );
}

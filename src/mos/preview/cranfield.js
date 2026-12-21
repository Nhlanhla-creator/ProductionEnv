/**
 * Prioritising the improvement pipeline with the Cranfield grid (after Prof. C. Edwards).
 * Projects are first classified by why we are doing them, then prioritised by value against
 * ease inside their own quadrant, so a safety must-do is never ranked against a cost saving.
 */
import React, { useState } from "react";
import { CircleCheck } from "lucide-react";
import { T, Card, Pill, PALETTE as P, tint, th, td, rands } from "./ui";

export const QUADRANTS = {
  strategic: { name: "Strategic", flower: "Orchids: wonderful, but hard to grow", color: P.plum, row: 0, col: 0,
    says: "Critical to sustaining the business strategy. A small number of proven themes that set us apart; use them across the company.",
    value: "Strategic contribution: market share, new revenue, customer reward" },
  highpot: { name: "High potential", flower: "Nursery: careful tending of delicate seedlings", color: P.violet, row: 0, col: 1,
    says: "May be important for the strategy but not proven. High uncertainty, so prove them small before scaling.",
    value: "Upside if it is proven" },
  keyop: { name: "Key operational", flower: "Daffodils: the reliable foundation", color: P.teal, row: 1, col: 0,
    says: "The organisation depends on them today. Reliability, compliance and maintenance; often we are forced to do them.",
    value: "Business and risk protected" },
  efficiency: { name: "Efficiency", flower: "Weeds: sprout everywhere unless diligently fought", color: P.copper, row: 1, col: 1,
    says: "Valuable but not critical. Usually numerous, small cost and productivity gains that can consume endless resources.",
    value: "Cash saved within 12 months" },
};
export const TYPE_COLORS = { Opex: P.copper, Capex: P.petrol, Growth: P.plum, "Management processes": P.sage };
const order = ["strategic", "highpot", "keyop", "efficiency"];
export const priorityScore = (i) => (i.score || 0) * (i.ease || 0);

/** One quadrant: a value-against-ease plot with numbered priorities. Top left goes first. */
function Quadrant({ q, ideas, onOpen }) {
  const Q = QUADRANTS[q];
  const ranked = [...ideas].sort((a, b) => priorityScore(b) - priorityScore(a));
  const rank = (id) => ranked.findIndex((x) => x.id === id) + 1;
  const W = 320, H = 210, pad = 26;
  const x = (ease) => pad + ((10 - ease) / 9) * (W - pad * 2);
  const y = (score) => H - pad - ((score - 1) / 9) * (H - pad * 2);
  const maxV = Math.max(...ideas.map((i) => i.value || 0), 1);
  // Nudge bubbles that would sit on top of each other.
  const placed = [];
  ideas.forEach((i) => {
    const r = 7 + ((i.value || 0) / maxV) * 9;
    let cx = x(i.ease); const cy = y(i.score);
    while (placed.some((p) => Math.hypot(p.cx - cx, p.cy - cy) < p.r + r)) cx += 8;
    placed.push({ i, cx, cy, r });
  });
  return (
    <div style={{ background: tint(Q.color, "0D"), border: `2px solid ${tint(Q.color, "55")}`, borderRadius: 14, padding: 12, display: "grid", gap: 8, alignContent: "start" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
        <div><div style={{ fontSize: 16, fontWeight: 800, color: Q.color }}>{Q.name}</div><div style={{ fontSize: 11, color: T.muted, fontStyle: "italic" }}>{Q.flower}</div></div>
        <Pill color={Q.color} bg={tint(Q.color, "1A")}>{ideas.length} · {rands(ideas.reduce((n, i) => n + (i.value || 0), 0))}</Pill>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${Q.name} projects plotted by value and ease`} style={{ background: "#fff", borderRadius: 10 }}>
        <rect x={pad} y={pad} width={(W - pad * 2) / 2} height={(H - pad * 2) / 2} fill={tint(Q.color, "14")} />
        <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="#CFCFCF" /><line x1={pad} y1={pad} x2={pad} y2={H - pad} stroke="#CFCFCF" />
        <line x1={W / 2} y1={pad} x2={W / 2} y2={H - pad} stroke="#E6E6E6" strokeDasharray="3 3" /><line x1={pad} y1={H / 2} x2={W - pad} y2={H / 2} stroke="#E6E6E6" strokeDasharray="3 3" />
        <text x={pad + 4} y={pad + 12} fontSize="9" fill={Q.color} fontWeight="700">Do first</text>
        <text x={pad} y={H - 8} fontSize="9" fill={T.muted}>Easy</text><text x={W - pad} y={H - 8} fontSize="9" fill={T.muted} textAnchor="end">Hard</text>
        <text x={8} y={pad + 4} fontSize="9" fill={T.muted} transform={`rotate(-90 8 ${pad + 4})`} textAnchor="end">High value</text>
        {placed.map(({ i, cx, cy, r }) => (
          <g key={i.id} onClick={() => onOpen(i)} style={{ cursor: "pointer" }}>
            <title>{`${i.id} ${i.title}: value ${i.score}/10, ease ${i.ease}/10`}</title>
            <circle cx={cx} cy={cy} r={r} fill={TYPE_COLORS[i.track]} fillOpacity="0.85" stroke="#fff" strokeWidth="2" />
            <text x={cx} y={cy + 4} textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff">{rank(i.id)}</text>
          </g>
        ))}
      </svg>
      <ol style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: T.ink, lineHeight: 1.6 }}>
        {ranked.slice(0, 4).map((i) => <li key={i.id}><button onClick={() => onOpen(i)} style={{ all: "unset", cursor: "pointer" }}><strong>{i.id}</strong> {i.title}</button></li>)}
        {!ranked.length && <li style={{ listStyle: "none", marginLeft: -18, color: T.muted }}>No projects here yet.</li>}
      </ol>
      <div style={{ fontSize: 11, color: T.muted }}>Value here means: {Q.value.toLowerCase()}.</div>
    </div>
  );
}

export function CranfieldGrid({ ideas, onOpen }) {
  const inQ = (q) => ideas.filter((i) => i.cranfield === q);
  const axisLbl = { fontSize: 12, fontWeight: 700, color: T.muted, textAlign: "center" };
  return (
    <Card title="Cranfield grid: what kind of project, and which first?" aside="Classify by why we are doing it, then rank by value and ease inside each quadrant">
      <div style={{ display: "grid", gridTemplateColumns: "28px 1fr 1fr", gridTemplateRows: "auto 1fr 1fr", gap: 10 }}>
        <div /><div style={axisLbl}>Big or integrated</div><div style={axisLbl}>Small and discrete</div>
        <div style={{ ...axisLbl, writingMode: "vertical-rl", transform: "rotate(180deg)" }}>Gains competitive advantage</div>
        <Quadrant q="strategic" ideas={inQ("strategic")} onOpen={onOpen} />
        <Quadrant q="highpot" ideas={inQ("highpot")} onOpen={onOpen} />
        <div style={{ ...axisLbl, writingMode: "vertical-rl", transform: "rotate(180deg)" }}>Avoids competitive disadvantage</div>
        <Quadrant q="keyop" ideas={inQ("keyop")} onOpen={onOpen} />
        <Quadrant q="efficiency" ideas={inQ("efficiency")} onOpen={onOpen} />
      </div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12, color: T.muted, marginTop: 12 }}>
        {Object.entries(TYPE_COLORS).map(([t, c]) => <span key={t}><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: c, marginRight: 5, verticalAlign: -1 }} />{t}</span>)}
        <span>Bubble size: value a year. Number: priority inside the quadrant. Start top left, fill gaps with quick wins.</span>
      </div>
    </Card>
  );
}

export function PipelineSummary({ ideas, gates }) {
  const approvedFrom = gates.length > 2 ? gates.slice(2).map((g) => g.id) : [];
  return (
    <Card title="Pipeline by quadrant" aside="Value a year">
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Quadrant", "Projects", "Value", `${gates[2] ? gates[2].name : "Approved"} and beyond`, "Top priority"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>
            {order.map((q) => {
              const list = ideas.filter((i) => i.cranfield === q); const Q = QUADRANTS[q];
              const top = [...list].sort((a, b) => priorityScore(b) - priorityScore(a))[0];
              return (
                <tr key={q}>
                  <td style={{ ...td, fontWeight: 700, color: Q.color }}>{Q.name}</td><td style={td}>{list.length}</td>
                  <td style={{ ...td, fontWeight: 700, color: T.ink }}>{rands(list.reduce((n, i) => n + (i.value || 0), 0))}</td>
                  <td style={td}>{list.filter((i) => approvedFrom.includes(i.gate)).length}</td>
                  <td style={td}>{top ? `${top.id}: ${top.title}` : "–"}</td>
                </tr>
              );
            })}
            <tr><td style={{ ...td, fontWeight: 800, color: T.ink }}>Total</td><td style={{ ...td, fontWeight: 700 }}>{ideas.length}</td><td style={{ ...td, fontWeight: 800, color: T.ink }}>{rands(ideas.reduce((n, i) => n + (i.value || 0), 0))}</td><td style={td}>{ideas.filter((i) => approvedFrom.includes(i.gate)).length}</td><td style={td} /></tr>
          </tbody>
        </table>
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>"Just do it" purchases, such as a new printer, go straight to procurement and stay out of the pipeline.</div>
    </Card>
  );
}

/** The tough questions that place a project in its quadrant. */
export function Classifier({ ideas, onApply }) {
  const [pick, setPick] = useState(ideas[0] ? ideas[0].id : "");
  const [a, setA] = useState({ strategic: null, proven: null, keyop: null, cost: null });
  const result = a.strategic === true ? (a.proven === true ? "strategic" : a.proven === false ? "highpot" : null)
    : a.strategic === false ? (a.keyop === true ? "keyop" : a.keyop === false ? (a.cost === true ? "efficiency" : a.cost === false ? "park" : null) : null) : null;
  const Q = (k, text, show = true) => show && (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 10, alignItems: "center", padding: "8px 0", borderBottom: `1px solid ${T.line}` }}>
      <span style={{ fontSize: 13, color: T.ink }}>{text}</span>
      <span style={{ display: "flex", gap: 4 }}>{[[true, "Yes"], [false, "No"]].map(([v, l]) => (
        <button key={l} aria-pressed={a[k] === v} onClick={() => setA({ ...a, [k]: v, ...(k === "strategic" ? { proven: null, keyop: null, cost: null } : k === "keyop" ? { cost: null } : {}) })}
          style={{ border: `1px solid ${a[k] === v ? T.shale : T.line}`, background: a[k] === v ? T.shale : "#fff", color: a[k] === v ? "#fff" : T.ink, borderRadius: 8, padding: "4px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>{l}</button>
      ))}</span>
    </div>
  );
  const R = result && result !== "park" ? QUADRANTS[result] : null;
  return (
    <Card title="Classify a project" aside="Answer honestly: why are we doing it?">
      <label style={{ fontSize: 12, color: T.muted, display: "grid", gap: 4, marginBottom: 6 }}>Project
        <select value={pick} onChange={(e) => { setPick(e.target.value); setA({ strategic: null, proven: null, keyop: null, cost: null }); }} style={{ border: `1px solid ${T.line}`, borderRadius: 8, padding: "7px 10px", fontSize: 13 }}>
          {ideas.map((i) => <option key={i.id} value={i.id}>{i.id}: {i.title}</option>)}
        </select>
      </label>
      {Q("strategic", "Will it deliver a strategic objective? Will customers reward us, or competitors worry?")}
      {Q("proven", "Is it proven: done before, here or elsewhere?", a.strategic === true)}
      {Q("keyop", "Will we lose business we want to keep, carry a significant risk, or are we forced to do it?", a.strategic === false)}
      {Q("cost", "Will costs come down within 12 months?", a.keyop === false)}
      {result && (
        <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: R ? tint(R.color, "14") : T.badSoft, borderLeft: `4px solid ${R ? R.color : T.bad}` }}>
          {R ? (
            <>
              <div style={{ fontWeight: 800, color: R.color, fontSize: 15 }}>{R.name}</div>
              <div style={{ fontSize: 13, color: T.body, margin: "4px 0 8px" }}>{R.says}</div>
              <button onClick={() => onApply(pick, result)} style={{ display: "inline-flex", alignItems: "center", gap: 6, border: "none", background: R.color, color: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}><CircleCheck size={14} aria-hidden="true" /> Put {pick} in {R.name}</button>
            </>
          ) : <div style={{ fontSize: 13, color: T.bad, fontWeight: 600 }}>None of the reasons apply. Question whether to do this project at all.</div>}
        </div>
      )}
    </Card>
  );
}

export function SessionSteps({ go }) {
  const steps = [
    ["Draft the grid", "Review every project, agree the evaluation criteria with management, classify each project and check the quadrant with its manager. Keep \"just do it\" purchases out."],
    ["Run the prioritisation session", "Senior managers and the project office. Strict rules so nobody dominates; keep the draft grid as a reference but do not show it. Rate each project on the grid together, then decide how many projects each resource can carry."],
    ["Plan the pipeline", "Turn the agreed list into a 1 to 3 year pipeline plan that smooths resources. Start closest to the top left of each quadrant; fill gaps with quick wins. Get sign-off from the same managers."],
  ];
  return (
    <Card title="Running the prioritisation" aside="From the BIG Academy module on the Cranfield grid">
      <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 10 }}>
        {steps.map(([h, t], i) => (
          <li key={h} style={{ display: "grid", gridTemplateColumns: "30px 1fr", gap: 10 }}>
            <span style={{ width: 28, height: 28, borderRadius: "50%", background: [P.teal, P.copper, P.plum][i], color: "#fff", fontWeight: 800, display: "grid", placeItems: "center", fontSize: 13 }}>{i + 1}</span>
            <div><div style={{ fontWeight: 700, fontSize: 14, color: T.ink }}>{h}</div><div style={{ fontSize: 13, color: T.body, lineHeight: 1.5 }}>{t}</div></div>
          </li>
        ))}
      </ol>
      {go && <button onClick={() => go("/mos/academy")} style={{ marginTop: 12, border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer", color: T.ink }}>Open the course in the Academy</button>}
    </Card>
  );
}

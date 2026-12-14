/**
 * Maturity curve for the diagnostic: where the company and each function sit on a five-stage curve, where they
 * started at the baseline, and what it takes to reach the next stage. Uses the health scores (0 to 100).
 */
import React, { useState } from "react";
import { ArrowRight } from "lucide-react";
import { T, Card, Pill, Banner, tint, th, td } from "./ui";
import { MODULES, HEALTH_CATS, HEALTH } from "./data";
import { useLeadership, LeadershipEffectiveness, GrowthReadiness } from "./leadership";

export const LEVELS = [
  { n: 1, name: "Reactive", from: 0, color: "#C2352B", says: "Firefighting. Numbers arrive after the month, if at all. Problems are found by the customer." },
  { n: 2, name: "Planned", from: 40, color: "#B86E00", says: "Plans and budgets exist and are reported monthly. Owners are named, but follow-up is patchy." },
  { n: 3, name: "Managed", from: 55, color: "#2F7A8C", says: "A weekly MOS rhythm. KPIs have owners and targets, actions are tracked to closure, causes are found." },
  { n: 4, name: "Optimised", from: 70, color: "#2A8077", says: "Forecasts drive decisions. Root causes are fixed for good, and improvement is part of the job." },
  { n: 5, name: "Leading", from: 85, color: "#5E5A8C", says: "Benchmarked best in the sector. Predictive, data-led, and the standard others copy." },
];
export const levelOf = (s) => [...LEVELS].reverse().find((l) => s >= l.from) || LEVELS[0];

// What moves each function to its next stage.
const MOVE_UP = {
  finance: "Run a 13-week cash forecast every week and bring debtors under 35 days.",
  commercial: "Win a second customer so no customer brings more than 70% of revenue; keep a scored pipeline.",
  production: "Plan by shift against the forecast and close delay causes within the week.",
  engineering: "Move to condition-based maintenance on the haul fleet; PM adherence above 95%.",
  supply: "Put 90% of spend on contracts or catalogues and forecast stock from the production plan.",
  safety: "Act on leading indicators: observations, critical control checks, near-miss trends.",
  people: "Link training and succession to each role's critical skills; turnover under 8%.",
  esg: "Measure emissions and water monthly with targets, and report to the customer's standard.",
  legal: "Keep every obligation in one register with owners and alerts; no overdue items.",
  it: "One source of truth for shift data, with backups tested and access reviewed quarterly.",
};

// S-curve: x in 0..1 (score / 100), y rises slowly, then steeply, then flattens.
const W = 760, H = 300, L = 40, R = 20, TOP = 20, B = 46;
const sx = (s) => L + (s / 100) * (W - L - R);
const sy = (s) => { const v = 1 / (1 + Math.exp(-(s - 55) / 11)); return TOP + (1 - v) * (H - TOP - B); };
const path = Array.from({ length: 101 }, (_, s) => `${s ? "L" : "M"}${sx(s).toFixed(1)},${sy(s).toFixed(1)}`).join(" ");

export function MaturityCurve({ mod }) {
  const [focus, setFocus] = useState(mod ? mod.id : null);
  const lead = useLeadership();
  const fns = MODULES.map((m) => ({ m, hc: HEALTH_CATS.find((c) => c.module === m.id) })).filter((x) => x.hc && x.hc.now != null);
  const co = levelOf(HEALTH.score), coBase = levelOf(HEALTH.baseline);
  const sel = focus ? fns.find((x) => x.m.id === focus) : null;
  const next = sel ? LEVELS[Math.min(levelOf(sel.hc.now).n, 4)] : LEVELS[Math.min(co.n, 4)];
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Banner title="Maturity curve" sub={`Ocean Blue moved from ${coBase.name} (${HEALTH.baseline}) at the baseline to ${co.name} (${HEALTH.score}). Next stage: ${LEVELS[Math.min(co.n, 4)].name} at ${LEVELS[Math.min(co.n, 4)].from}.`} icon="trending" />
      <Card title="Where we sit on the curve" aside="Health score 0 to 100. Hollow dot is the baseline, solid dot is now; the diamond is leadership effectiveness.">
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Maturity curve. Company at ${co.name}, score ${HEALTH.score}. ${fns.map((x) => `${x.m.short || x.m.label} ${x.hc.now}`).join(", ")}.`}>
          {LEVELS.map((l, i) => {
            const x0 = sx(l.from), x1 = sx(LEVELS[i + 1] ? LEVELS[i + 1].from : 100);
            return (
              <g key={l.n}>
                <rect x={x0} y={TOP} width={x1 - x0} height={H - TOP - B} fill={tint(l.color, l.n === co.n ? "1F" : "0C")} />
                <text x={(x0 + x1) / 2} y={H - B + 18} textAnchor="middle" fontSize="12" fontWeight="800" fill={l.color}>{l.n}. {l.name}</text>
                <text x={(x0 + x1) / 2} y={H - B + 33} textAnchor="middle" fontSize="10" fill={T.muted}>{l.from} to {LEVELS[i + 1] ? LEVELS[i + 1].from - 1 : 100}</text>
              </g>
            );
          })}
          <text x={12} y={(H - B + TOP) / 2} transform={`rotate(-90 12 ${(H - B + TOP) / 2})`} textAnchor="middle" fontSize="11" fill={T.muted}>Performance and value</text>
          <path d={path} fill="none" stroke={T.ink} strokeWidth="3" />
          {fns.map(({ m, hc }, i) => {
            const dim = focus && focus !== m.id; const up = i % 2 === 0;
            return (
              <g key={m.id} opacity={dim ? 0.25 : 1} style={{ cursor: "pointer" }} onClick={() => setFocus(focus === m.id ? null : m.id)}>
                {hc.base != null && <circle cx={sx(hc.base)} cy={sy(hc.base)} r="5" fill="#fff" stroke={m.color} strokeWidth="2" />}
                <circle cx={sx(hc.now)} cy={sy(hc.now)} r="7" fill={m.color} stroke="#fff" strokeWidth="2"><title>{`${m.label}: ${hc.base ?? "–"} at baseline, ${hc.now} now (${levelOf(hc.now).name})`}</title></circle>
                <line x1={sx(hc.now)} y1={sy(hc.now)} x2={sx(hc.now) + (up ? -14 : 14)} y2={sy(hc.now) + (up ? -22 : 22)} stroke={m.color} strokeWidth="1" />
                <text x={sx(hc.now) + (up ? -16 : 16)} y={sy(hc.now) + (up ? -25 : 33)} textAnchor={up ? "end" : "start"} fontSize="11" fontWeight="700" fill={m.color}>{m.short || m.label} {hc.now}</text>
              </g>
            );
          })}
          <g opacity={focus ? 0.25 : 1}>
            <rect x={sx(lead.score) - 7} y={sy(lead.score) - 7} width="14" height="14" transform={`rotate(45 ${sx(lead.score)} ${sy(lead.score)})`} fill="#7E4F7A" stroke="#fff" strokeWidth="2"><title>{`Leadership effectiveness: ${lead.score} (${levelOf(lead.score).name})`}</title></rect>
            <text x={sx(lead.score) - 12} y={sy(lead.score) - 14} textAnchor="end" fontSize="11" fontWeight="800" fill="#7E4F7A">Leadership {lead.score}</text>
          </g>
          <circle cx={sx(HEALTH.baseline)} cy={sy(HEALTH.baseline)} r="8" fill="#fff" stroke={T.ink} strokeWidth="2.5" />
          <circle cx={sx(HEALTH.score)} cy={sy(HEALTH.score)} r="11" fill={T.ink} stroke="#fff" strokeWidth="3" />
          <text x={sx(HEALTH.score) + 16} y={sy(HEALTH.score) + 4} fontSize="13" fontWeight="800" fill={T.ink}>Company {HEALTH.score}</text>
        </svg>
        <div style={{ fontSize: 12, color: T.muted }}>Select a function on the curve or in the table to focus on it. Moving from Managed to Optimised is where the curve is steepest: each point of score is worth the most here.</div>
      </Card>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.5fr) minmax(260px, 1fr)", gap: 16, alignItems: "start" }}>
        <Card title="Stage by function" aside="Baseline, now, and what moves it up">
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>{["Function", "Baseline", "Now", "Next stage at", "What moves it up"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{fns.map(({ m, hc }) => {
                const lb = hc.base != null ? levelOf(hc.base) : null, ln = levelOf(hc.now), nx = LEVELS[Math.min(ln.n, 4)];
                return (
                  <tr key={m.id} onClick={() => setFocus(focus === m.id ? null : m.id)} style={{ cursor: "pointer", background: focus === m.id ? tint(m.color, "14") : "transparent" }}>
                    <td style={{ ...td, fontWeight: 700, color: T.ink }}><span style={{ display: "inline-block", width: 9, height: 9, borderRadius: 3, background: m.color, marginRight: 6 }} />{m.short || m.label}</td>
                    <td style={{ ...td, whiteSpace: "nowrap" }}>{lb ? <Pill color={lb.color} bg={tint(lb.color, "14")}>{lb.n}. {lb.name}</Pill> : "–"}</td>
                    <td style={{ ...td, whiteSpace: "nowrap" }}><Pill color="#fff" bg={ln.color}>{ln.n}. {ln.name}</Pill> <span style={{ fontSize: 12, color: T.muted }}>{hc.now}</span></td>
                    <td style={{ ...td, whiteSpace: "nowrap" }}>{ln.n === 5 ? "Top stage" : <>{nx.name}, {nx.from} <span style={{ color: T.muted, fontSize: 12 }}>(+{nx.from - hc.now})</span></>}</td>
                    <td style={{ ...td, fontSize: 12 }}>{MOVE_UP[m.id]}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        </Card>
        <Card title="The five stages" aside={sel ? `${sel.m.label}: from ${levelOf(sel.hc.now).name} to ${next.name}` : `Company: from ${co.name} to ${next.name}`}>
          <div style={{ display: "grid", gap: 8 }}>
            {LEVELS.map((l) => {
              const here = l.n === levelOf(sel ? sel.hc.now : HEALTH.score).n, goal = l.n === next.n && !here;
              return (
                <div key={l.n} style={{ borderLeft: `4px solid ${l.color}`, background: here ? tint(l.color, "14") : "#fff", border: `1px solid ${here || goal ? l.color : T.line}`, borderLeftWidth: 4, borderRadius: 10, padding: "8px 10px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}><strong style={{ color: l.color, fontSize: 13 }}>{l.n}. {l.name}</strong>{here ? <Pill color="#fff" bg={l.color}>{sel ? sel.m.short || sel.m.label : "We are here"}</Pill> : goal ? <Pill color={l.color} bg={tint(l.color, "14")}><ArrowRight size={11} aria-hidden="true" /> Next</Pill> : null}</div>
                  <div style={{ fontSize: 12, color: T.body, marginTop: 3, lineHeight: 1.45 }}>{l.says}</div>
                </div>
              );
            })}
          </div>
          {sel && <div style={{ marginTop: 10, fontSize: 13, color: T.ink, background: T.cream, borderRadius: 10, padding: "8px 10px" }}><strong>To reach {next.name}:</strong> {MOVE_UP[sel.m.id]}</div>}
        </Card>
      </div>
      <GrowthReadiness leadership={lead.score} openness={lead.openness} />
      <LeadershipEffectiveness state={lead} />
    </div>
  );
}

/**
 * Every chart in Growth Suite goes through this wrapper (agreed 12 Dec 2026, from the old Growth Suite audit):
 * - "Analyse this chart": observations, trends, issues, opportunities and recommended actions for the period shown.
 *   Each recommendation can become an action in one click. The analysis also feeds report packs.
 * - Chart type: one default type per chart; people can switch to bars or lines, or back to the default.
 * Front-end round: the analysis is worked out from the chart's own numbers with fixed rules. The backend round sends
 * the same numbers to the AI service the old Growth Suite uses (generateKpiAnalysis) and shows its answer here.
 */
import React, { useContext, useState } from "react";
import { ResponsiveContainer as RC, ComposedChart, BarChart, LineChart, Bar, Line } from "recharts";
import { Sparkles, X } from "lucide-react";
import { T, Pill, CardTitle } from "./ui";
import { useAccess } from "./access";
import { useSession } from "./setupEdit";
import { useActions } from "./actions";

const LOWER = /cost|downtime|injur|incident|fuel burn|days|turnover|overdue|debt|rework|defect|stock-out|late|absent|overtime|lead time|waste|emission|grievance|breakdown|vacan/i;
const PLAN_KEYS = /^(plan|target|budget|goal|required|contract)$/i;
const FORECAST_KEYS = /^(forecast|f|projected|outlook)$/i;
const SKIP_KEYS = /^(id|key|color|fill|colour)$/i;

const fmt = (v) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString("en-ZA") : Math.round(v * 10) / 10);

/** Works out the analysis from the chart's rows. Returns null when there is nothing to analyse. */
export function analyseRows(rows, title = "this chart", lowerIsBetter) {
  if (!Array.isArray(rows) || rows.length < 2) return null;
  const keys = Object.keys(rows[0] || {});
  const xKey = keys.find((k) => typeof rows[0][k] === "string") || null;
  const num = keys.filter((k) => !SKIP_KEYS.test(k) && rows.some((r) => typeof r[k] === "number"));
  if (!num.length) return null;
  const planKey = num.find((k) => PLAN_KEYS.test(k));
  const fcKey = num.find((k) => FORECAST_KEYS.test(k));
  const actKey = num.find((k) => /^(actual|a|value|v|amount|total)$/i.test(k)) || num.find((k) => /^(balance|closing|close|cash|net)$/i.test(k)) || num.find((k) => k !== planKey && k !== fcKey) || fcKey;
  if (!actKey) return null;
  const lower = typeof lowerIsBetter === "boolean" ? lowerIsBetter : LOWER.test(title);
  const label = (r, i) => (xKey ? r[xKey] : `point ${i + 1}`);
  const pts = rows.map((r, i) => ({ x: label(r, i), a: r[actKey], p: planKey ? r[planKey] : null, f: fcKey ? r[fcKey] : null })).filter((p) => typeof p.a === "number");
  if (pts.length < 2) return null;
  const last = pts[pts.length - 1];
  const better = (a, b) => (lower ? a < b : a > b);
  const best = pts.reduce((m, p) => (better(p.a, m.a) ? p : m), pts[0]);
  const worst = pts.reduce((m, p) => (better(m.a, p.a) ? p : m), pts[0]);
  const avg = pts.reduce((s, p) => s + p.a, 0) / pts.length;
  const half = Math.max(1, Math.floor(pts.length / 2));
  const early = pts.slice(0, half).reduce((s, p) => s + p.a, 0) / half;
  const late = pts.slice(-half).reduce((s, p) => s + p.a, 0) / half;
  const change = early ? ((late - early) / Math.abs(early)) * 100 : 0;
  const improving = lower ? change < -2 : change > 2;
  const worsening = lower ? change > 2 : change < -2;
  const vsPlan = pts.filter((p) => typeof p.p === "number");
  const misses = vsPlan.filter((p) => better(p.p, p.a));
  let streak = 0; for (let i = vsPlan.length - 1; i >= 0 && better(vsPlan[i].p, vsPlan[i].a); i -= 1) streak += 1;
  const lastGap = typeof last.p === "number" && last.p ? ((last.a - last.p) / Math.abs(last.p)) * 100 : null;

  const observations = [`Latest (${last.x}): ${fmt(last.a)}${typeof last.p === "number" ? ` against a plan of ${fmt(last.p)} (${lastGap >= 0 ? "+" : ""}${fmt(lastGap)}%)` : ""}.`, `Best: ${best.x} at ${fmt(best.a)}. Weakest: ${worst.x} at ${fmt(worst.a)}. Average ${fmt(avg)}.`];
  if (vsPlan.length) observations.push(`${misses.length} of ${vsPlan.length} periods missed plan.`);
  const trends = [Math.abs(change) <= 2 ? `Flat: the second half is within 2% of the first.` : `${improving ? "Improving" : "Getting worse"}: the second half is ${fmt(Math.abs(change))}% ${change > 0 ? "higher" : "lower"} than the first.`];
  if (typeof last.f === "number") trends.push(`The forecast for ${last.x} is ${fmt(last.f)}${typeof last.p === "number" ? `, ${better(last.f, last.p) || last.f === last.p ? "on or ahead of" : "behind"} plan` : ""}.`);
  const issues = [];
  if (streak >= 2) issues.push(`Behind plan for the last ${streak} periods in a row.`);
  if (worsening) issues.push(`The trend is moving the wrong way for ${title.toLowerCase()}.`);
  if (!issues.length) issues.push("No pattern of misses in the period shown.");
  const gapToBest = Math.abs(best.a - last.a);
  const opportunities = [gapToBest > 0 ? `Repeating ${best.x}'s result would be ${fmt(gapToBest)} ${better(best.a, last.a) ? "better" : "different"} than the latest period.` : `The latest period is the best in the range; find out what went right and keep it.`];
  if (misses.length && vsPlan.length) opportunities.push(`Closing the gap in the ${misses.length} missed periods is the quickest route to plan.`);
  const actions = [];
  if (streak >= 2 || worsening) actions.push(`Find the main cause of the gap in ${title} since ${vsPlan[vsPlan.length - streak]?.x || worst.x}, and agree one fix`);
  actions.push(`Compare ${best.x} with ${worst.x} for ${title} and write down what was different`);
  if (typeof last.f === "number" && typeof last.p === "number" && !better(last.f, last.p) && last.f !== last.p) actions.push(`Review the plan or the forecast for ${title} before the next weekly meeting`);
  return { title, range: `${pts[0].x} to ${last.x}`, observations, trends, issues, opportunities, actions };
}

const SECTIONS = [["observations", "Observations"], ["trends", "Trends"], ["issues", "Issues"], ["opportunities", "Opportunities"]];

function AnalysisPanel({ a, onClose, module }) {
  const ctx = useActions();
  const [added, setAdded] = useState([]);
  return (
    <div role="region" aria-label={`Analysis: ${a.title}`} style={{ marginTop: 8, border: `1px solid ${T.line}`, borderRadius: 12, background: T.cream, padding: 12, display: "grid", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
        <span style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13, fontWeight: 800, color: T.shale }}><Sparkles size={14} aria-hidden="true" /> Analysis: {a.title} <Pill>{a.range}</Pill><Pill color="#6A4C93" bg="#EDE7F6">AI analysis</Pill></span>
        <button onClick={onClose} aria-label="Close the analysis" style={{ border: "none", background: "none", cursor: "pointer", color: T.muted }}><X size={16} aria-hidden="true" /></button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
        {SECTIONS.map(([k, l]) => <div key={k}><div style={{ fontSize: 12, fontWeight: 800, color: T.ink, marginBottom: 3 }}>{l}</div><ul style={{ margin: 0, paddingLeft: 16, fontSize: 13, color: T.body, display: "grid", gap: 3 }}>{a[k].map((x) => <li key={x}>{x}</li>)}</ul></div>)}
      </div>
      <div><div style={{ fontSize: 12, fontWeight: 800, color: T.ink, marginBottom: 3 }}>Recommended actions</div>
        {a.actions.map((x) => <div key={x} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", fontSize: 13, color: T.body, padding: "3px 0" }}><span>{x}</span>{ctx && (added.includes(x) ? <span role="status" style={{ fontSize: 12, color: T.good, fontWeight: 700 }}>Added</span> : <button onClick={() => { ctx.add({ text: x, owner: "To assign", module: module || "production", due: "Next RAP", original: "Next RAP", tier: 2, source: `Analysis: ${a.title}` }); setAdded([...added, x]); }} style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: "3px 8px", fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>Add as action</button>)}</div>)}
      </div>
      <div style={{ fontSize: 11, color: T.muted }}>Worked out from the numbers on this chart. Check it before you act; the live version uses the same AI service as before.</div>
    </div>
  );
}

const SERIES_KINDS = [Bar, Line];
function convert(chart, kind) {
  const kids = React.Children.map(chart.props.children, (c) => {
    if (!React.isValidElement(c) || !SERIES_KINDS.includes(c.type)) return c;
    const { dataKey, name, stackId, yAxisId } = c.props;
    const colour = c.props.stroke || c.props.fill || T.brand;
    const common = { key: `${dataKey}`, dataKey, name, yAxisId };
    return kind === "bars" ? <Bar {...common} fill={colour} stackId={stackId} radius={[3, 3, 0, 0]} /> : <Line {...common} stroke={colour} strokeWidth={2} dot={{ r: 2 }} type="monotone" />;
  });
  return <ComposedChart {...chart.props}>{kids}</ComposedChart>;
}

/** Drop-in for recharts' ResponsiveContainer. */
export function ResponsiveContainer({ children, ...rest }) {
  const title = useContext(CardTitle) || "this chart";
  const mod = useAccess()?.mod;
  const chart = React.Children.only(children);
  const rows = chart?.props?.data;
  const switchable = [ComposedChart, BarChart, LineChart].includes(chart?.type) && chart?.props?.layout !== "vertical";
  const [kinds, setKinds] = useSession("chart:kinds", {});
  const [open, setOpen] = useState(false);
  const kind = kinds[title] || "default";
  const a = open ? analyseRows(rows, title) : null;
  const canAnalyse = Array.isArray(rows) && rows.length >= 2;
  const shown = kind === "default" || !switchable ? chart : convert(chart, kind);
  return (
    <div style={{ width: rest.width || "100%" }}>
      {(canAnalyse || switchable) && (
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 6, marginBottom: 4, flexWrap: "wrap" }}>
          {switchable && <select aria-label={`Chart type: ${title}`} value={kind} onChange={(e) => setKinds({ ...kinds, [title]: e.target.value })} style={{ border: `1px solid ${T.line}`, borderRadius: 8, padding: "2px 6px", fontSize: 12, color: T.body, background: "#fff" }}><option value="default">Default chart</option><option value="bars">Bars</option><option value="lines">Lines</option></select>}
          {canAnalyse && <button onClick={() => setOpen(!open)} aria-expanded={open} style={{ display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: open ? T.shale : "#fff", color: open ? "#fff" : T.shale, borderRadius: 8, padding: "3px 9px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}><Sparkles size={13} aria-hidden="true" /> Analyse this chart</button>}
        </div>
      )}
      <RC {...rest}>{shown}</RC>
      {open && (a ? <AnalysisPanel a={a} module={mod?.id} onClose={() => setOpen(false)} /> : <div style={{ marginTop: 8, fontSize: 13, color: T.muted }}>Not enough numbers on this chart to analyse yet.</div>)}
    </div>
  );
}

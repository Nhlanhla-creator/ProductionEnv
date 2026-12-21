/**
 * Readiness to grow and to change, and leadership effectiveness, for the diagnostic.
 * The leadership questionnaire starts with the six BIG Score leadership behaviour questions (same answers and
 * points as the BIG Score) and adds ten effectiveness questions, rated by the leader and by the team.
 * Sample answers for Ocean Blue.
 */
import React from "react";
import { T, Card, Pill, Banner, tint, PALETTE as P, th, td } from "./ui";
import { useSession } from "./session";

// ─── BIG Score leadership behaviour, Q1 to Q6 (points as in the BIG Score) ───
export const BEHAVIOUR_QS = [
  ["ownerLed", "Who runs the business day to day?", [["founder_led", "The founder", 3], ["founder_plus_management", "The founder with a management team", 5], ["professionally_managed", "Professional managers", 4]]],
  ["primaryMotivation", "What mainly drives the organisation?", [["secure_income", "A secure income", 1], ["stable_long_term", "A stable long-term business", 3], ["scale_nationally", "Scaling nationally", 5], ["build_to_sell", "Building it to sell", 4], ["procurement_contracts", "Winning procurement contracts", 2]]],
  ["growthAmbition", "How much do you want to grow in 3 years?", [["maintain_current", "Keep it as it is", 1], ["moderate_growth", "Moderate growth", 3], ["significant_expansion", "Significant expansion", 5], ["build_to_sell_investors", "Grow to attract investors or a buyer", 4]]],
  ["founderFullTime", "Is the founder in the organisation full time?", [["yes_full_time", "Yes, full time", 5], ["yes_multiple_businesses", "Yes, but across several SMEs/NGOs", 3], ["no_not_daily", "No, not daily", 1]]],
  ["opennessToAdvice", "How open is leadership to outside advice?", [["very_open", "Very open, and acts on it", 5], ["open_evaluate", "Open, weighs it up", 4], ["sometimes_open", "Sometimes", 3], ["prefer_own", "Prefers own judgement", 2]]],
  ["decisionGovernance", "How are big decisions made?", [["founder_all", "The founder decides everything", 2], ["founder_with_team", "The founder, with the team's input", 4], ["management_founder_oversight", "Management decides, founder oversees", 5], ["board_led", "A board decides", 5]]],
];
const BEHAVIOUR_SEED = { ownerLed: "founder_plus_management", primaryMotivation: "scale_nationally", growthAmbition: "significant_expansion", founderFullTime: "yes_full_time", opennessToAdvice: "sometimes_open", decisionGovernance: "founder_all" };
// Same bands as the BIG Score.
export const bandOf = (pct) => (pct >= 91 ? ["Scaler", "#1B5E20"] : pct >= 81 ? ["Builder", "#4CAF50"] : pct >= 61 ? ["Visionary", "#B86E00"] : pct >= 41 ? ["Survivalist", "#C2352B"] : ["Passenger", "#8E1B1B"]);

// ─── Leadership effectiveness: [question, what good looks like, self, team] ──
const EFFECT = [
  ["Sets clear direction", "Anyone on site can name the top three priorities for the year", 4, 3],
  ["Keeps the rhythm", "Daily and weekly meetings happen on time and end with owners and dates", 4, 3.4],
  ["Delegates", "Decisions are made at the right level without waiting for the owner", 3, 2.1],
  ["Holds people to account", "Missed actions are followed up, fairly and every time", 4, 2.8],
  ["Decides from the numbers", "Decisions start from the KPIs, not from the loudest voice", 4, 3.6],
  ["Takes advice", "Asks for help and acts on it; changes course when the facts change", 4, 3.8],
  ["Leads change", "Past changes stuck: the new system, the new shift pattern, the new process", 3, 2.5],
  ["Builds the team", "Develops and recognises people; successors named for key roles", 3, 2.6],
  ["Communicates", "The front line knows what is happening and why", 3, 2.4],
  ["Works on the organisation", "The founder spends at least a day a week on strategy, not firefighting", 2, 2.2],
];

/** Shared state so the questionnaire, the readiness view and the curve all use the same answers. */
export function useLeadership() {
  const [ans, setAns] = useSession("leadership:answers", BEHAVIOUR_SEED);
  const [eff, setEff] = useSession("leadership:effect", EFFECT);
  const beh = BEHAVIOUR_QS.reduce((n, [k, , opts]) => n + ((opts.find((o) => o[0] === ans[k]) || [0, 0, 0])[2]), 0);
  const team = eff.reduce((n, e) => n + e[3], 0) / (eff.length * 5), self = eff.reduce((n, e) => n + e[2], 0) / (eff.length * 5);
  const score = Math.round(0.2 * (beh / 30) * 100 + 0.2 * self * 100 + 0.6 * team * 100);
  const openness = ((BEHAVIOUR_QS[4][2].find((o) => o[0] === ans.opennessToAdvice) || [0, 0, 0])[2] / 5) * 100;
  return { ans, setAns, eff, setEff, score, openness };
}

export function LeadershipEffectiveness({ state }) {
  const { ans, setAns, eff, setEff } = state;
  const beh = BEHAVIOUR_QS.reduce((n, [k, , opts]) => n + ((opts.find((o) => o[0] === ans[k]) || [0, 0, 0])[2]), 0);
  const behPct = Math.round((beh / 30) * 100);
  const selfPct = Math.round((eff.reduce((n, e) => n + e[2], 0) / (eff.length * 5)) * 100);
  const teamPct = Math.round((eff.reduce((n, e) => n + e[3], 0) / (eff.length * 5)) * 100);
    const overall = state.score;
  const [band, bc] = bandOf(behPct);
  const blind = eff.filter((e) => e[2] - e[3] >= 1);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Banner title="Leadership effectiveness" sub="Starts from the BIG Score leadership questions, then asks the leader and the team how well leadership works day to day" icon="users" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
        {[["Leadership effectiveness", `${overall}`, "of 100: 60% team view, 20% leader, 20% BIG Score", P.violet], ["BIG Score behaviour", `${beh} of 30`, band, bc], ["Leader's own view", `${selfPct}%`, "10 questions", P.teal], ["Team's view", `${teamPct}%`, "14 people answered", P.copper]].map(([l, v, u, c]) => (
          <div key={l} style={{ background: "#fff", border: `1px solid ${T.line}`, borderTop: `4px solid ${c}`, borderRadius: 14, padding: "12px 14px" }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: T.body }}>{l}</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: T.ink }}>{v}</div>
            <div style={{ fontSize: 12, color: l === "BIG Score behaviour" ? c : T.muted, fontWeight: l === "BIG Score behaviour" ? 700 : 400 }}>{u}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.3fr)", gap: 16, alignItems: "start" }}>
        <Card title="Part 1: BIG Score leadership questions" aside="Same answers and points as your BIG Score">
          <div style={{ display: "grid", gap: 10 }}>
            {BEHAVIOUR_QS.map(([k, q, opts], i) => (
              <label key={k} style={{ fontSize: 13, color: T.ink, fontWeight: 600 }}>Q{i + 1}. {q}
                <select value={ans[k]} onChange={(e) => setAns({ ...ans, [k]: e.target.value })} style={{ display: "block", width: "100%", marginTop: 4, border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: T.ink }}>
                  {opts.map(([v, l, pts]) => <option key={v} value={v}>{l} ({pts} points)</option>)}
                </select>
              </label>
            ))}
          </div>
          <div style={{ marginTop: 10, fontSize: 13, color: T.ink, background: tint(bc, "14"), borderRadius: 10, padding: "8px 10px" }}><strong style={{ color: bc }}>{band}.</strong> {band === "Builder" || band === "Scaler" ? "Strong commitment and execution: leadership helps the case for growth." : band === "Visionary" ? "High ambition, weaker oversight: expect questions about who checks the founder." : "Ambition or commitment is limited: growth support may not land."}</div>
        </Card>
        <Card title="Part 2: how well leadership works" aside="Rated 1 to 5 by the leader and by the team">
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>{["Question", "Leader", "Team", "Gap"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{eff.map(([q, good, self, team], i) => {
                const gap = +(self - team).toFixed(1);
                return (
                  <tr key={q}>
                    <td style={td}><strong style={{ color: T.ink, fontSize: 13 }}>{q}</strong><div style={{ fontSize: 11, color: T.muted }}>{good}</div></td>
                    <td style={td}><select aria-label={`${q}, leader's rating`} value={self} onChange={(e) => setEff(eff.map((x, j) => (j === i ? [x[0], x[1], Number(e.target.value), x[3]] : x)))} style={{ border: `1px solid ${T.line}`, borderRadius: 6, padding: "3px 4px", fontSize: 13 }}>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select></td>
                    <td style={td}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}><span style={{ width: 60, height: 7, background: "#EEE", borderRadius: 4 }}><span style={{ display: "block", width: `${(team / 5) * 100}%`, height: 7, background: team >= 3.5 ? T.good : team >= 2.5 ? T.warn : T.bad, borderRadius: 4 }} /></span><strong style={{ fontSize: 13 }}>{team}</strong></div>
                    </td>
                    <td style={td}>{gap >= 1 ? <Pill color={T.bad} bg={T.badSoft}>+{gap} blind spot</Pill> : <span style={{ fontSize: 12, color: T.muted }}>{gap > 0 ? `+${gap}` : gap}</span>}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
          <div style={{ marginTop: 10, fontSize: 13, color: T.ink, background: T.cream, borderRadius: 10, padding: "8px 10px", lineHeight: 1.5 }}>
            <strong>What this tells us.</strong> {blind.length ? `The team rates ${blind.map((b) => b[0].toLowerCase()).join(", ")} at least a point lower than the leader does. ` : ""}Delegation and working on the organisation score lowest: the founder is still the bottleneck, which will slow any growth programme until it changes.
          </div>
        </Card>
      </div>
    </div>
  );
}

// ─── Readiness to grow, and to take support and change ───────────────────────
// [factor, score 0-100, evidence]
const GROW = [
  ["Market demand", 78, "R180m a year in the pipeline; customer wants 5% more coal from Q3"],
  ["Capacity", 58, "Fleet at 86% availability; one more pit needs 4 trucks"],
  ["Funding readiness", 64, "Fundability 64: nearly ready for asset finance"],
  ["Systems and MOS maturity", 62, "Managed on the maturity curve; weekly rhythm in place"],
  ["Management depth", 52, "Two of six key roles have a named successor"],
];
const ADAPT = [
  ["Openness to advice", null, "BIG Score Q5, from the leadership questionnaire"],
  ["Leadership effectiveness", null, "From the leadership questionnaire"],
  ["Track record of change", 55, "New shift pattern stuck; the maintenance system was half adopted"],
  ["Team engagement", 61, "Pulse survey: 61% would recommend Ocean Blue as an employer"],
  ["Time to give to change", 40, "Founder spends about half a day a week on the organisation"],
  ["Data discipline", 66, "Shift data captured daily; 2 of 10 functions still on paper"],
];
const avg = (l) => Math.round(l.reduce((n, x) => n + x[1], 0) / l.length);

export function GrowthReadiness({ leadership = 60, openness = 60 }) {
  const adapt = ADAPT.map((a) => (a[1] != null ? a : [a[0], a[0] === "Openness to advice" ? Math.round(openness) : leadership, a[2]]));
  const g = avg(GROW), a = avg(adapt);
  const quad = g >= 60 && a >= 60 ? ["Ready to scale", P.sage, "Back the growth: contracts, asset finance and a growth programme will land."]
    : g >= 60 ? ["Opportunity outruns the organisation", P.copper, "The demand and money are there, but change won't stick yet. Coach leadership and free up the founder's time before a big growth programme."]
      : a >= 60 ? ["Willing, not yet able", P.petrol, "Leadership will take support well. Build capacity, systems and funding readiness first."]
        : ["Stabilise first", P.wine, "Fix the basics before adding growth: cash, safety, a weekly rhythm."];
  const S = 260, pad = 30, px = (v) => pad + (v / 100) * (S - pad * 1.5), py = (v) => S - pad - (v / 100) * (S - pad * 1.5);
  const bar = (rows) => rows.map(([k, v, ev]) => (
    <div key={k} style={{ padding: "6px 0", borderBottom: `1px solid ${T.line}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><strong style={{ color: T.ink }}>{k}</strong><strong style={{ color: v >= 60 ? T.good : v >= 45 ? T.warn : T.bad }}>{v}</strong></div>
      <div style={{ height: 6, background: "#EEE", borderRadius: 3, marginTop: 4 }}><div style={{ width: `${v}%`, height: 6, borderRadius: 3, background: v >= 60 ? T.good : v >= 45 ? T.warn : T.bad }} /></div>
      <div style={{ fontSize: 11, color: T.muted, marginTop: 3 }}>{ev}</div>
    </div>
  ));
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Banner title="Ready to grow, ready to change" sub="Is there room to grow, and will the organisation take support and adapt?" icon="compass" />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(280px, 0.9fr) minmax(0, 1fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
        <Card title="Where Ocean Blue sits" aside={`Grow ${g}, change ${a}`}>
          <svg viewBox={`0 0 ${S} ${S}`} width="100%" role="img" aria-label={`Readiness to grow ${g}, adaptability ${a}: ${quad[0]}`}>
            {[[0, 60, 60, 100, "Willing, not yet able", P.petrol], [60, 60, 100, 100, "Ready to scale", P.sage], [0, 0, 60, 60, "Stabilise first", P.wine], [60, 0, 100, 60, "Opportunity outruns the organisation", P.copper]].map(([x0, y0, x1, y1, l, c]) => (
              <g key={l}>
                <rect x={px(x0)} y={py(y1)} width={px(x1) - px(x0)} height={py(y0) - py(y1)} fill={tint(c, l === quad[0] ? "2E" : "12")} />
                <text x={(px(x0) + px(x1)) / 2} y={y0 === 0 ? py(y0) - 22 : py(y1) + 14} textAnchor="middle" fontSize="9" fontWeight="700" fill={c}>{(l.length > 18 ? [l.split(" ").slice(0, 2).join(" "), l.split(" ").slice(2).join(" ")] : [l]).map((t, k) => <tspan key={k} x={(px(x0) + px(x1)) / 2} dy={k ? 11 : 0}>{t}</tspan>)}</text>
              </g>
            ))}
            <line x1={pad} y1={S - pad} x2={S - pad / 2} y2={S - pad} stroke={T.muted} /><line x1={pad} y1={S - pad} x2={pad} y2={pad / 2} stroke={T.muted} />
            <text x={(S + pad) / 2} y={S - 8} textAnchor="middle" fontSize="10" fill={T.muted}>Ready to grow</text>
            <text x={10} y={S / 2} transform={`rotate(-90 10 ${S / 2})`} textAnchor="middle" fontSize="10" fill={T.muted}>Ready to change</text>
            <circle cx={px(g)} cy={py(a)} r="9" fill={T.ink} stroke="#fff" strokeWidth="3" />
          </svg>
          <div style={{ marginTop: 6, padding: "8px 10px", borderRadius: 10, background: tint(quad[1], "18"), fontSize: 13, color: T.ink, lineHeight: 1.45 }}><strong style={{ color: quad[1] }}>{quad[0]}.</strong> {quad[2]}</div>
        </Card>
        <Card title={`Ready to grow: ${g}`} aside="Room and means to grow">{bar(GROW)}</Card>
        <Card title={`Ready to change: ${a}`} aside="Will support land and stick?">{bar(adapt)}</Card>
      </div>
    </div>
  );
}

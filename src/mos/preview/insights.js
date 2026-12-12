/**
 * Analysis and insights: every page explains what its numbers are telling us, in the same
 * shape everywhere: what it tells us, observations, complications, recommendations.
 */
import React, { useState } from "react";
import { Lightbulb, Eye, TriangleAlert, ArrowRightCircle, ChevronDown, Plus, X } from "lucide-react";
import { T } from "./ui";

export const INSIGHTS = {
  "/mos": {
    headline: "The plan is slipping in haulage, and it is starting to show in margin.",
    observations: ["Tonnes are 7% behind plan this week and behind in 4 of the last 5 weeks.", "Availability is 86.2% against 88%; one truck, HT-07, accounts for most of the gap.", "Safety leading indicators are on track; no LTIs this month."],
    complications: ["Two of the four overdue actions have slipped twice, so the RAPs are not closing the loop.", "Night-shift operator gaps and HT-07 hit the same shifts, so the losses stack up."],
    recommendations: ["Make HT-07's pump failure a root-cause action at Monday's contract RAP.", "Ask People for a relief-operator pool before the rain season.", "Escalate the two twice-slipped actions to the monthly executive RAP."],
  },
  "/mos/strategy": {
    headline: "Most goals are on track; growth and the workforce are the ones to watch.",
    observations: ["Revenue is at 82% of the R500m ambition with four years to go.", "Staff turnover at 11% is above the 8% goal.", "Safety and fleet goals are within reach."],
    complications: ["Growth needs a second customer, but bids depend on people we are already short of.", "Margin is below 16%, which limits money for growth."],
    recommendations: ["Set a 2027 growth milestone: one new bid a quarter.", "Link the workforce goal to the growth plan: who do we need for a second site?", "Review the roadmap each quarter at the board RAP."],
  },
  "/mos/operating-model": {
    headline: "We earn on tonnes moved, but most of our cost is fixed, so lost hours hurt margin directly.",
    observations: ["Coal and overburden haulage bring in 87% of revenue.", "Fixed costs (fleet finance, salaries) are 58% of total cost.", "The customer pays in 45 days on average against 30 in the contract."],
    complications: ["When tonnes drop, revenue falls but most cost stays, so margin falls faster.", "Slow payment ties up about R12m of cash."],
    recommendations: ["Protect hours first: availability and operator coverage are the biggest margin levers.", "Agree a payment-terms plan with the customer at the next monthly meeting.", "Look at leasing versus owning for the next fleet replacement."],
  },
  "/mos/strategy-execution": {
    headline: "Every goal has a KPI and an owner, but three KPIs are red and need actions.",
    observations: ["16 objectives are linked to 8 goals across all seven modules.", "Red: tonnes vs plan, stock-outs, cost per tonne and staff turnover."],
    complications: ["Stock-outs and turnover both feed the tonnes problem, so fixing tonnes alone will not hold."],
    recommendations: ["Raise actions for each red KPI from this page.", "Review this cascade at the monthly executive RAP."],
  },
  "/mos/diagnostic": {
    headline: "The diagnostic found a credible business losing margin to fleet failures and unclaimed delays.",
    observations: ["BIG Score 64: legitimacy (82) is strong, governance (52) is weakest.", "Performance IQ was 61 at baseline and is 72 now.", "Margin has closed 57% of its gap to target since July; staff turnover only 50%."],
    complications: ["Most BIG Score evidence is at V0 or V1, so funders will discount it until it is verified.", "Truck failures sit behind both the tonnes gap and the cost gap, so fixing them pays twice."],
    recommendations: ["Finish the truck root-cause programme first: it carries R3.4m of the R9.6m roadmap.", "Scope V2 verification for governance and capital appeal before the next funding application.", "Re-run Performance IQ in January to confirm the gains hold."],
  },
  "/mos/health": {
    headline: "Health is improving but still in the watch band, held back by fleet and governance.",
    observations: ["Score is 72, up 11 points since July.", "Safety (88) and Customer (79) are healthy; Fleet (64) and Governance (66) are lowest.", "Coverage is 78%, so the score is mostly measured, not guessed."],
    complications: ["Governance is low because actions slip, which also slows the fleet fixes."],
    recommendations: ["Target Fleet and Governance to reach 75 by March.", "Raise coverage to 90% by connecting the downtime capture."],
  },
  "/mos/fundability": {
    headline: "Fundable today for asset finance and contract funding; invoice discounting is close; equity is not yet.",
    observations: ["Asset finance scores 88: good fleet, contract cover and records.", "Term debt is held back by one customer bringing 97% of revenue.", "Equity scores lowest: governance at 52 and no proof the model scales."],
    complications: ["Most evidence is V0 or V1, so funders will discount it until verified.", "The same issue, one customer, blocks both term debt and equity."],
    recommendations: ["Close the two disputed invoices to open invoice discounting and bring debtors days down.", "Make the second customer the lead priority: it lifts debt and equity together.", "Scope V2 verification of governance before approaching equity investors."],
  },
  "/mos/documents": {
    headline: "20 documents in one vault: 3 waiting to be checked would add 1.5 BIG Score points; 5 need attention.",
    observations: ["The tax compliance status came in from the profile and the funding application: it is stored once, with three versions.", "The customer reference from Inyanga Coal was confirmed with the issuer and added 0.8 points.", "The BIG Score is 65.9, up 0.6 since 30 November from checked evidence only."],
    complications: ["The COIDA letter expired on 30 November: it cost 0.6 points and blocks the Pit 6 bid and the Nkangala tender.", "The bank rating letter is missing and the Pit 6 bid closes on 18 December.", "The business plan's 2027 revenue does not match the Commercial forecast."],
    recommendations: ["Renew the COIDA letter this week.", "Ask the bank for the rating letter today.", "Update the business plan before the next funding application."],
  },
  "/mos/passport": {
    headline: "Nearly ready for corporates and other SMEs; government tenders need three more documents.",
    observations: ["Corporate: registration, tax and B-BBEE are source-verified (V2); ISO systems are missing for majors.", "SMEs on BIG: a 4.3 of 5 supplier rating from 11 jobs, but we pay our own suppliers late.", "Government: CSD, tax PIN and a Level 3 certificate are in place."],
    complications: ["The expired COIDA letter blocks both corporate and government work.", "Construction tenders in the growth plan need a CIDB grading we do not have."],
    recommendations: ["Renew the COIDA letter this week.", "Get the municipal rates clearance and sign the SBD 4 declarations.", "Start the CIDB application before bidding for earthworks."],
  },
  "/mos/risk": {
    headline: "The biggest risks sit outside the pit: coal demand and finance costs.",
    observations: ["Three business-level risks rate 12 or more: coal demand, interest rates and rail limits.", "Truck failures (R1) are the highest operational risk at 16 and rising."],
    complications: ["Coal demand risk could cut volumes at the same time as finance costs rise.", "Seven risks are rising, two of them people risks."],
    recommendations: ["Diversify: the construction growth goal also reduces coal-demand risk.", "Fix truck reliability before the rain season.", "Start wage talks early to reduce strike risk."],
  },
  "/mos/kpis": {
    headline: "Most KPIs have targets, but people and IT lean on output measures with too few inputs.",
    observations: ["Every function has KPIs from strategy, the business model, the sector pack or its own list.", "OEM benchmarks come straight from the asset register; bests are calculated from history."],
    complications: ["Without enough input KPIs, RAPs see problems only after the result is missed."],
    recommendations: ["Add one leading (input) KPI for People and for IT.", "Check every red KPI has an owner and a RAP where it is reviewed."],
  },
  "/mos/forecast": {
    headline: "The year is achievable except in February and November, and haul trucks are short.",
    observations: ["Forecast is 98.7% of contract volume for the year.", "Haul trucks are 350 hours a month short of what the plan needs.", "The plan earns R3.62 a tonne; every R1 of extra cost per tonne takes 28% of the margin."],
    complications: ["The shortfall lands in the rain season, when catching up is hardest."],
    recommendations: ["Decide on leasing two trucks for the rain season by end January.", "Build the excavator rebuild into November's plan now."],
  },
  "/mos/plan": {
    headline: "Tomorrow's line-up has two gaps that will cost about 1 600 tonnes if not fixed.",
    observations: ["HT-07 is in the workshop; HT-09 has no night operator.", "Seven of the eight efficiency drivers the plan depends on are below plan.", "Three blasts are planned this week."],
    complications: ["Without HT-09 at night, two excavators will wait for trucks."],
    recommendations: ["Fill HT-09 from the relief pool or move an operator from day shift.", "Confirm HT-07's return time before the 17:30 handover."],
  },
  "/mos/execute": {
    headline: "Most lost time today is breakdowns and standby, not slow operating.",
    observations: ["HT-07 lost the whole shift to a breakdown.", "HT-09 stood for 3.6 hours with no operator.", "Productive time on running machines is 76%."],
    complications: ["Standby for no operator counts against us, not the customer, so it cannot be claimed."],
    recommendations: ["Log HT-07 as a repeat failure for root-cause analysis.", "Track operator coverage as an input KPI at the daily RAP."],
  },
  "/mos/review": {
    headline: "The RAPs are meeting on time, but actions are slipping and attendance in two functions is low.",
    observations: ["Nine tiered meetings; the action register holds 7 open actions, 3 of them moved at least once.", "Two actions have slipped twice.", "Finance and Supply attend fewer than 75% of the RAPs they should."],
    complications: ["Low attendance means hand-overs (parts, costs) are agreed without the people who deliver them."],
    recommendations: ["Escalate twice-slipped actions to the next tier.", "Make attendance and punctuality a KPI for every function.", "Send the pack 24 hours before, every time."],
  },
  "/mos/report": {
    headline: "Tonnes are below plan in 4 of the last 5 weeks; most lost hours are our own and cannot be claimed.",
    observations: ["Hydraulics and no-operator delays are 53% of lost hours.", "Customer-caused delays (12 h) are claimable.", "Margin is 1.8 points below plan; lower tonnes explain 1.1 points."],
    complications: ["The forecast for the next three weeks stays below plan unless availability recovers."],
    recommendations: ["Claim the 12 customer hours this week.", "Focus the improvement team on hydraulics.", "Report the recovery plan to the customer with the SLA scorecard."],
  },
  "/mos/actions": {
    headline: "One register for every action, wherever it was raised.",
    observations: ["Actions come from RAPs, risks, ideas, KPIs and setup.", "Four are overdue; two have slipped twice."],
    complications: ["Actions raised outside meetings are easy to forget unless they land in a RAP."],
    recommendations: ["Every action is reviewed at the owner's next RAP.", "Close only with evidence checked by someone else."],
  },
  "/mos/improvement": {
    headline: "R15.7m is in the pipeline: most of it is two strategic growth bets, and the must-dos need resourcing first.",
    observations: ["Strategic: R11m in two growth projects (east pit bid, second customer).", "Key operational: five must-dos, led by the HT-07 rebuild, tablet capture and the water use licence.", "Efficiency: five quick wins worth R1.3m a year; the hot-seat change is locked in."],
    complications: ["Most value sits at Idea and Evaluation, so little is cash flowing yet.", "The two growth projects need the same commercial team and leased trucks."],
    recommendations: ["Resource the key operational projects first: we cannot do business without them.", "Pick one strategic bet for 2027 and prove payload monitoring small before scaling.", "Run the prioritisation session with the Cranfield grid before the January board."],
  },
  "/mos/academy": {
    headline: "Your team has access to every BIG course; start with the MOS basics.",
    observations: ["3 of 12 supervisors have finished Running a RAP.", "Financial literacy is the most requested course."],
    complications: ["Courses compete with shift time, so short modules work best."],
    recommendations: ["Assign Running a RAP to every supervisor this quarter.", "Use the 15-minute modules at shift start."],
  },
};

const ROWS = [
  { key: "observations", label: "Observations", icon: Eye },
  { key: "complications", label: "Complications", icon: TriangleAlert },
  { key: "recommendations", label: "Recommendations", icon: ArrowRightCircle },
];

const ROW_COLORS = { observations: "#2F7A8C", complications: "#B0683A", recommendations: "#2A8077" };

// What the team adds, kept per page for the session (saved with the company once the backend is connected).
const TEAM = new Map();
const AUTHOR = "Jomo Khomo";

function AddPoint({ label, color, onAdd }) {
  const [v, setV] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onAdd(v.trim()); setV(""); } }} style={{ display: "flex", gap: 6, marginTop: 8 }}>
      <input aria-label={`Add your own ${label.toLowerCase().replace(/s$/, "")}`} placeholder={`Add your own ${label.toLowerCase().replace(/s$/, "")}`} value={v} onChange={(e) => setV(e.target.value)} style={{ flex: 1, minWidth: 0, border: `1px solid ${T.line}`, borderRadius: 8, padding: "5px 8px", fontSize: 12, fontFamily: "inherit" }} />
      <button type="submit" disabled={!v.trim()} aria-label={`Add ${label.toLowerCase().replace(/s$/, "")}`} style={{ border: "none", borderRadius: 8, padding: "5px 10px", fontSize: 12, fontWeight: 700, background: v.trim() ? color : "#E0E0E0", color: "#fff", cursor: v.trim() ? "pointer" : "not-allowed" }}><Plus size={13} aria-hidden="true" /></button>
    </form>
  );
}

const tag = (team) => ({ fontSize: 10, fontWeight: 800, borderRadius: 5, padding: "1px 5px", marginRight: 6, background: team ? "#EFEBE9" : "#E0F2F1", color: team ? "#4E342E" : "#00695C" });

export function InsightPanel({ path, insight, defaultOpen = true }) {
  const data = insight || INSIGHTS[path];
  const [open, setOpen] = useState(defaultOpen);
  const [team, setTeamState] = useState(() => TEAM.get(path) || {});
  const setTeam = (next) => { TEAM.set(path, next); setTeamState(next); };
  if (!data) return null;
  return (
    <section aria-label="Analysis and insights" style={{ borderRadius: 16, overflow: "hidden", boxShadow: "0 2px 8px rgba(28,28,28,0.10)", border: `1px solid ${T.shale}` }}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} style={{ width: "100%", display: "flex", alignItems: "center", gap: 14, textAlign: "left", background: `linear-gradient(120deg, ${T.shale} 0%, ${T.shale2} 100%)`, border: "none", padding: "16px 20px", cursor: "pointer", color: "#fff" }}>
        <span style={{ width: 40, height: 40, borderRadius: 12, background: "#B0683A", display: "grid", placeItems: "center", flexShrink: 0 }}><Lightbulb size={21} color="#fff" aria-hidden="true" /></span>
        <span style={{ flex: 1 }}>
          <span style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#FFCCBC", letterSpacing: 0.2 }}>What this is telling us</span>
          <span style={{ display: "block", fontSize: 18, fontWeight: 700, lineHeight: 1.3, marginTop: 2 }}>{data.headline}</span>
        </span>
        <span style={{ display: "grid", justifyItems: "end", gap: 4, flexShrink: 0 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, background: open ? "rgba(255,255,255,0.14)" : "#FFCCBC", color: open ? "#fff" : T.ink, borderRadius: 999, padding: "5px 12px", fontSize: 12, fontWeight: 800 }}>{open ? "Hide the detail" : "Show the detail"}<ChevronDown size={15} aria-hidden="true" style={{ transform: open ? "rotate(180deg)" : "none" }} /></span>
          <span style={{ fontSize: 11, color: "#D7CCC8" }}>AI analysis plus your team's{Object.values(team).flat().length ? ` (${Object.values(team).flat().length} added)` : ""}</span>
        </span>
      </button>
      {open && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10, padding: 12, background: "#F7F7F7" }}>
          {ROWS.map(({ key, label, icon: I }) => (
            <div key={key} style={{ background: "#fff", borderRadius: 12, borderTop: `4px solid ${ROW_COLORS[key]}`, padding: "12px 14px", boxShadow: "0 1px 2px rgba(28,28,28,0.05)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, color: ROW_COLORS[key], fontSize: 14, marginBottom: 8 }}>
                <I size={17} aria-hidden="true" /> {label}
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, color: T.body, fontSize: 13, lineHeight: 1.6 }}>
                {data[key].map((x) => <li key={x}><span style={tag(false)}>AI</span>{x}</li>)}
                {(team[key] || []).map((x, i) => (
                  <li key={`t${i}`}><span style={tag(true)}>{x.by}</span>{x.text}
                    <button onClick={() => setTeam({ ...team, [key]: team[key].filter((_, j) => j !== i) })} aria-label={`Remove: ${x.text}`} style={{ border: "none", background: "none", cursor: "pointer", color: T.muted, padding: "0 4px", verticalAlign: "middle" }}><X size={12} aria-hidden="true" /></button>
                  </li>
                ))}
              </ul>
              <AddPoint label={label} color={ROW_COLORS[key]} onAdd={(text) => setTeam({ ...team, [key]: [...(team[key] || []), { text, by: AUTHOR }] })} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

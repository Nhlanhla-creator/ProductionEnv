/**
 * Bid assistant (Growth Suite on Premium). For a tender the SME is responding to:
 *  1. Disqualification check: pass or fail on the mandatory items.
 *  2. Estimated points: functionality per criterion with the evidence from Growth Suite, then price and preference
 *     points under the tender's own scheme. Estimated points and a band; no win percentage until outcome data
 *     supports one.
 *  3. Help to apply: a Word bid pack, a portal copy mode, and a review before submission.
 * The AI never submits, never invents experience, references or people, and the SME confirms every declaration.
 * Front-end round: the tender's scoring and the drafts are sample content for Ocean Blue's NDM/2027/04 tender. The
 * backend round reads the tender pack and drafts from the company's own Growth Suite records.
 */
import React, { useState } from "react";
import { T, Card, Pill, th, td } from "./ui";
import { useSession } from "./setupEdit";

const btn = { display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "5px 11px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" };
const dark = { ...btn, background: T.shale, color: "#fff", border: `1px solid ${T.shale}` };
const fld = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: T.ink, width: "100%", boxSizing: "border-box" };
const GATE = { pass: [T.good, T.goodSoft, "Pass"], risk: [T.warn, T.warnSoft, "At risk"], fail: [T.bad, T.badSoft, "Fails"] };
const R = (n) => `R${(n / 1e6).toFixed(2)}m`;

// NDM/2027/04, as read from the tender document and confirmed by a person.
export const ASSIST = {
  "NDM/2027/04": {
    buyer: "Nkangala District Municipality", title: "Rehabilitation of a gravel access road (14 km)", scheme: "80/20", value: 18e6, closes: "29 Jan 2027, 11:00", briefing: "14 Jan 2027, 10:00 (compulsory)", submission: "physical",
    submissionWhere: "Tender box, Nkangala District Municipality offices, Middelburg", validity: "90 days", threshold: 70,
    costToDeliver: 14.9e6, needMargin: 0.2,
    // [mandatory item, status alone, status with the joint venture, evidence or fix]
    gates: [
      ["Active CSD registration", "pass", "pass", "MAAA0874412, active. Each joint venture member needs its own."],
      ["Tax compliance status PIN", "pass", "pass", "Valid to 14 Mar 2027, after the closing date."],
      ["CIDB grading 4CE or higher", "fail", "pass", "Alone: no CIDB grading. Joint venture: Mahlangu Civils holds 6CE PE; Ocean Blue must still register with the CIDB."],
      ["Compulsory briefing, 14 Jan 2027", "risk", "risk", "Not yet attended. Added to the calendar; bring the attendance certificate into the pack."],
      ["COIDA letter of good standing", "fail", "fail", "Expired 30 Nov 2026. People to renew it with the Compensation Fund."],
      ["Municipal rates and taxes clearance", "fail", "fail", "Not obtained. Ask Emalahleni municipality for a clearance certificate."],
      ["SBD 1, SBD 4 and SBD 6.1 completed and signed", "risk", "risk", "Pre-filled below. Directors confirm and sign the SBD 4 declarations."],
      ["Priced bill of quantities", "risk", "risk", "Drafted from Growth Suite cost rates; one line does not add up (see the review)."],
    ],
    // [criterion, points, what the tender asks, evidence from Growth Suite, [min, max] alone, [min, max] with JV, gap]
    criteria: [
      ["Company experience", 30, "Similar road works in the last 5 years, with completion certificates", "Haul road construction and upkeep at Inyanga Pit 2 (Contracts); Pit 5 trial at Sable Coal. No public-sector road contracts.", [8, 14], [21, 26], "No public-sector roads alone. Mahlangu Civils brings four municipal road contracts."],
      ["Key personnel", 20, "Site agent with a civil qualification and 5 years' experience; foreman; safety officer", "Mine overseer (12 years), haul road foreman (8 years), SHE officer (People). No registered civil technologist.", [10, 14], [15, 18], "A registered civil technologist or engineer: Mahlangu's contracts manager covers it in the JV."],
      ["Plant and equipment", 25, "Own or hired grader, dozer, roller, water cart, tipper trucks", "Grader 16M, two D8 dozers, two water bowsers, six ADTs (asset register). No roller.", [19, 22], [21, 24], "A roller: add a hire letter or the partner's roller."],
      ["Method statement and programme", 15, "Approach, sequence, quality control, 6-month programme", "Drafted from the haul road maintenance method and fleet availability (Engineering).", [9, 12], [10, 13], "Show the gravel testing and compaction checks."],
      ["Health and safety", 10, "SHE plan and safety record", "LTIFR 0.42 over 12 months; SHE plan reviewed Sep 2026 (Safety).", [8, 9], [8, 9], ""],
    ],
    // [specific goal, points, met | pending | no, evidence]
    goals: [
      ["At least 51% black-owned", 10, "met", "B-BBEE certificate checked in My Documents"],
      ["At least 30% women-owned", 4, "no", "Share register shows 18% women ownership"],
      ["Exempted micro or qualifying small enterprise", 3, "no", "Turnover above R50m"],
      ["Business located in the Nkangala district", 3, "pending", "Proof of address uploaded, not yet checked"],
    ],
  },
};

// Bid pack sections: [id, title, how it was made, status, sample draft]
const SECTIONS = [
  ["cover", "Covering letter and bid summary", "Drafted from the tender and the Universal Profile", "drafted", "Ocean Blue Mining Services (Pty) Ltd, in joint venture with Mahlangu Civils (Pty) Ltd, submits this bid for the rehabilitation of a 14 km gravel access road (NDM/2027/04). We offer a 6-month programme with our own grader, dozers, water bowsers and articulated dump trucks, a team that maintains haul roads every day, and a lost-time injury frequency rate of 0.42 over the last 12 months. Our price is valid for 90 days from the closing date."],
  ["sbd1", "SBD 1: Invitation to bid", "Pre-filled from the Universal Profile", "prefilled", "Bidder: Ocean Blue Mining Services (Pty) Ltd and Mahlangu Civils (Pty) Ltd (joint venture). Registration: 2014/123456/07. CSD supplier number: MAAA0874412. Tax compliance status PIN: valid to 14 Mar 2027. B-BBEE status level: 3. Contact: Commercial manager, tenders@oceanblue.example."],
  ["sbd4", "SBD 4: Bidder's disclosure", "Directors from the share register; declarations need your confirmation", "confirm", "Directors: T. Mokoena, S. Mabena, R. Govender. Each director confirms whether they, or a family member, are employed by the state or have a relationship with anyone involved in evaluating this bid, and whether the business has been involved in any collusion."],
  ["sbd61", "SBD 6.1: Preference points claim", "Specific goals worked out from the B-BBEE certificate and share register", "confirm", "Claimed: at least 51% black-owned (10 points). Claimed subject to the proof of address being accepted: located in the Nkangala district (3 points). Not claimed: women-owned 30% (18% held), EME or QSE (turnover above R50m)."],
  ["profile", "Company profile and track record", "From Contracts and the operating model", "drafted", "Ocean Blue Mining Services has run load and haul for Inyanga Coal since 2022, building and maintaining 11 km of haul roads at Pit 2 to the mine's standard. In 2026 we completed a load and haul trial at Sable Coal's Pit 5. Our joint venture partner, Mahlangu Civils, has completed four municipal gravel and paved road contracts in Mpumalanga since 2021."],
  ["jv", "Joint venture agreement summary", "From the partner route on the supplier passport", "drafted", "Ocean Blue (60%) leads the joint venture and supplies plant, operators and site management. Mahlangu Civils (40%) supplies the CIDB 6CE grading, the contracts manager and the roller. The joint venture's members are jointly and severally liable. A signed agreement is attached."],
  ["people", "Key personnel and CVs", "From People: names, qualifications and years of experience", "drafted", "Site agent: mine overseer, 12 years, Mine Overseer's Certificate. Foreman: haul road foreman, 8 years. Contracts manager (Mahlangu Civils): civil technologist, 15 years. SHE officer: SAMTRAC, 6 years. CVs attached, each signed by the person."],
  ["plant", "Plant and equipment schedule", "From the asset register", "drafted", "Owned: Cat 16M grader (2019), two Cat D8 dozers (2018, 2020), two 18 000 l water bowsers, six Bell B40E articulated dump trucks. Partner: one 12 t smooth drum roller. All units have current service records in Engineering."],
  ["method", "Method statement and programme", "Drafted from the haul road maintenance method and fleet plan", "drafted", "Work runs in 2 km sections: blade and rip the existing surface, import and place G5 gravel in 150 mm layers, water and compact to 95% Mod AASHTO, then test each layer before the next. Drainage and mitre drains go in as each section closes. A 26-week programme is attached."],
  ["she", "Health and safety plan summary", "From Safety", "drafted", "Our SHE plan covers traffic management on a live road, plant operation near the public and dust control. Lost-time injury frequency rate: 0.42 over 12 months. Every operator holds a valid competency certificate."],
  ["index", "Returnables index, in the tender's order", "From the tender document and My Documents", "drafted", "1. SBD 1  2. SBD 4  3. SBD 6.1  4. CSD report  5. Tax compliance status  6. CIDB certificates (both members)  7. JV agreement  8. COIDA letters  9. Rates clearance  10. Briefing certificate  11. Priced bill of quantities  12. Company profiles and references"],
];
const SECTION_STATUS = { drafted: [T.good, T.goodSoft, "Drafted: review it"], prefilled: [T.good, T.goodSoft, "Pre-filled"], confirm: [T.warn, T.warnSoft, "Needs your confirmation"] };

// Portal fields as a buyer's portal asks them, for copy and paste: [field, limit in characters, section to copy from]
const PORTAL = [["Company legal name", 120, "sbd1"], ["Describe similar work in the last 5 years", 2000, "profile"], ["Key personnel", 1500, "people"], ["Plant and equipment you will use", 1500, "plant"], ["Method statement", 3000, "method"], ["Health and safety approach", 1000, "she"]];

// Bill of quantities: [item, unit, quantity, rate, line total as typed]. Line 3 does not add up on purpose: the review finds it.
const BOQ = [["Blade and rip existing surface", "km", 14, 95000, 1330000], ["Import, place and compact G5 gravel", "m³", 21000, 410, 8610000], ["Mitre drains and side drains", "m", 6000, 260, 1650000], ["Traffic management", "month", 6, 145000, 870000], ["Preliminary and general", "sum", 1, 2440000, 2440000], ["Contingency (10%)", "sum", 1, 1490000, 1490000]];

function download(name, html) {
  const blob = new Blob([`<html><head><meta charset="utf-8"><title>${name}</title></head><body style="font-family:Calibri,Arial,sans-serif;font-size:11pt">${html}</body></html>`], { type: "application/msword" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = `${name}.doc`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export default function BidAssistant({ tenderId }) {
  const a = ASSIST[tenderId];
  const [p, setP] = useSession("passport:partnership", { type: "jv", partner: null, items: {}, tenders: ["NDM/2027/04"], posted: false, uploads: {} });
  const jv = p.partner === "p1" && p.tenders.includes(tenderId);
  const setJv = (on) => setP({ ...p, type: "jv", partner: on ? "p1" : null, tenders: on ? [...new Set([...p.tenders, tenderId])] : p.tenders });
  const [tab, setTab] = useState("assess");
  const [gap, setGap] = useState(10);
  const [price, setPrice] = useState(17.4);
  const [texts, setTexts] = useSession(`bid:${tenderId}:texts`, Object.fromEntries(SECTIONS.map((s) => [s[0], s[4]])));
  const [confirmed, setConfirmed] = useSession(`bid:${tenderId}:confirmed`, {});
  const [copied, setCopied] = useState("");
  const [reviewed, setReviewed] = useState(false);
  if (!a) return <Card title="Bid assistant"><div style={{ fontSize: 13, color: T.muted }}>The bid assistant needs this tender's pack read first. Sample shown for Ocean Blue's Nkangala road tender (NDM/2027/04).</div></Card>;

  const gates = a.gates.map(([g, alone, withJv, ev]) => [g, jv ? withJv : alone, ev]);
  const fails = gates.filter((g) => g[1] === "fail");
  const crit = a.criteria.map(([c, pts, asks, ev, al, wj, gp]) => [c, pts, asks, ev, jv ? wj : al, gp]);
  const fMin = crit.reduce((n, c) => n + c[4][0], 0), fMax = crit.reduce((n, c) => n + c[4][1], 0);
  const funcVerdict = fMin >= a.threshold ? "Likely to pass" : fMax >= a.threshold ? "Borderline" : "Likely to fail";
  const pricePts = (g) => Math.max(0, Math.round(80 * (1 - g / 100) * 10) / 10);
  const prefMet = a.goals.filter((g) => g[2] === "met").reduce((n, g) => n + g[1], 0);
  const prefPending = a.goals.filter((g) => g[2] === "pending").reduce((n, g) => n + g[1], 0);
  const totalMin = pricePts(gap) + prefMet, totalMax = pricePts(gap) + prefMet + prefPending;
  const band = fails.length ? ["Not eligible yet", T.bad, T.badSoft] : funcVerdict === "Likely to fail" ? ["Long shot", T.bad, T.badSoft] : totalMin >= 85 && funcVerdict === "Likely to pass" ? ["Strong", T.good, T.goodSoft] : totalMin >= 75 ? ["Competitive", T.warn, T.warnSoft] : ["Long shot", T.bad, T.badSoft];
  const margin = (price * 1e6 - a.costToDeliver) / (price * 1e6);
  const priceForMargin = a.costToDeliver / (1 - a.needMargin);
  const boqBad = BOQ.filter(([, , q, r, tot]) => Math.round(q * r) !== tot);
  const needConfirm = SECTIONS.filter((s) => s[3] === "confirm" && !confirmed[s[0]]);

  const review = [
    ...gates.filter((g) => g[1] !== "pass").map((g) => [g[1] === "fail" ? "fail" : "risk", g[0], g[2]]),
    ...needConfirm.map((s) => ["fail", `${s[1]} not confirmed`, "A director must confirm the declarations before the pack is complete."]),
    ...boqBad.map(([it, , q, r, tot]) => ["fail", `Bill of quantities: ${it}`, `${q.toLocaleString("en-ZA")} × R${r} = ${R(q * r)}, but the line says ${R(tot)}.`]),
    ["pass", "Names and numbers match", "The registered name and number on SBD 1 match the CIPC certificate and the CSD report."],
    ["pass", "Documents still valid at closing", "Tax PIN valid to 14 Mar 2027; B-BBEE certificate valid to 30 Jun 2027."],
    [jv ? "pass" : "risk", "Joint venture paperwork", jv ? "JV agreement drafted; both members' CIDB, CSD, tax and COIDA documents listed in the index." : "Bidding alone: the CIDB gate fails without a partner."],
    ["pass", "Validity and closing", `Price valid ${a.validity}. Deliver to ${a.submissionWhere} by ${a.closes}.`],
  ];

  const tabs = [["assess", "Chances: estimated points"], ["pack", "Bid pack (Word)"], ["portal", "Portal copy mode"], ["review", "Review before submission"]];
  return (
    <Card title="Bid assistant" aside="Growth Suite on Premium. AI estimates and drafts; you check, sign and submit.">
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
        <Pill color={band[1]} bg={band[2]}>{band[0]}</Pill>
        <span style={{ fontSize: 13, color: T.body }}>{fails.length ? `${fails.length} mandatory item${fails.length === 1 ? "" : "s"} would disqualify the bid today.` : `Functionality ${fMin} to ${fMax} of 100 (pass mark ${a.threshold}); price and preference about ${totalMin.toFixed(0)} to ${totalMax.toFixed(0)} of 100 if we are ${gap}% above the lowest bid.`}</span>
        <label style={{ marginLeft: "auto", display: "flex", gap: 6, alignItems: "center", fontSize: 13, color: T.ink, fontWeight: 700 }}><input type="checkbox" checked={jv} onChange={(e) => setJv(e.target.checked)} />Bid as a joint venture with Mahlangu Civils</label>
      </div>
      <div role="tablist" aria-label="Bid assistant" style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
        {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} style={tab === k ? dark : btn}>{l}</button>)}
      </div>

      {tab === "assess" && (
        <div style={{ display: "grid", gap: 16 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 800, color: T.ink, marginBottom: 6 }}>1. Would anything disqualify the bid?</div>
            {gates.map(([g, st, ev]) => { const [fg, bg, l] = GATE[st]; return (
              <div key={g} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 10, alignItems: "center", padding: "6px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}>
                <span><strong style={{ color: T.ink, fontWeight: 600 }}>{g}</strong><span style={{ display: "block", fontSize: 12, color: T.muted }}>{ev}</span></span><Pill color={fg} bg={bg}>{l}</Pill>
              </div>
            ); })}
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 800, color: T.ink, marginBottom: 6 }}>2. Functionality: estimated {fMin} to {fMax} of 100, pass mark {a.threshold}. {funcVerdict}.</div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
                <thead><tr>{["Criterion", "Points", "Our evidence in Growth Suite", "Estimate", "To score higher"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
                <tbody>{crit.map(([c, pts, asks, ev, [lo, hi], gp]) => (
                  <tr key={c}><td style={{ ...td, color: T.ink, fontWeight: 600 }}>{c}<div style={{ fontSize: 11, color: T.muted, fontWeight: 400 }}>{asks}</div></td><td style={td}>{pts}</td><td style={{ ...td, fontSize: 12 }}>{ev}</td><td style={{ ...td, fontWeight: 800, color: T.ink, whiteSpace: "nowrap" }}>{lo} to {hi}</td><td style={{ ...td, fontSize: 12 }}>{gp || "–"}</td></tr>
                ))}</tbody>
              </table>
            </div>
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 800, color: T.ink, marginBottom: 6 }}>3. Price and preference: {a.scheme} (value about {R(a.value)}, under R50m)</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 14 }}>
              <div style={{ border: `1px solid ${T.line}`, borderRadius: 10, padding: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: T.ink }}>Price points (of 80)</div>
                <div style={{ fontSize: 12, color: T.muted, margin: "2px 0 8px" }}>They depend on the lowest acceptable bid, which nobody knows before the award. So this shows a range.</div>
                <label style={{ fontSize: 13, color: T.body, display: "grid", gap: 4 }}>If our price is {gap}% above the lowest bid<input type="range" min={0} max={30} step={1} value={gap} onChange={(e) => setGap(Number(e.target.value))} aria-label="Percent above the lowest bid" /></label>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>{[0, 5, 10, 15, 20].map((g) => <Pill key={g} color={g === gap ? "#fff" : T.body} bg={g === gap ? T.shale : "#F2F2F2"}>{g}% above: {pricePts(g)}</Pill>)}</div>
              </div>
              <div style={{ border: `1px solid ${T.line}`, borderRadius: 10, padding: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: T.ink }}>Preference points (of 20): {prefMet}{prefPending ? `, ${prefMet + prefPending} once checked` : ""}</div>
                {a.goals.map(([g, pts, st, ev]) => <div key={g} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, padding: "4px 0", borderBottom: `1px solid ${T.line}` }}><span style={{ color: T.body }}>{g}<span style={{ display: "block", color: T.muted }}>{ev}</span></span><strong style={{ color: st === "met" ? T.good : st === "pending" ? T.warn : T.muted, whiteSpace: "nowrap" }}>{st === "met" ? pts : st === "pending" ? `${pts} pending` : `0 of ${pts}`}</strong></div>)}
                {jv && <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>An unincorporated joint venture claims on a consolidated B-BBEE scorecard; check it before claiming.</div>}
              </div>
              <div style={{ border: `1px solid ${T.line}`, borderRadius: 10, padding: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: T.ink }}>Can we win it and still make money?</div>
                <label style={{ fontSize: 13, color: T.body, display: "flex", gap: 6, alignItems: "center", marginTop: 6 }}>Our price (R m, excl. VAT) <input type="number" step={0.1} value={price} onChange={(e) => setPrice(Number(e.target.value) || 0)} style={{ ...fld, width: 90 }} aria-label="Our price in millions" /></label>
                <div style={{ fontSize: 13, color: T.body, marginTop: 6 }}>Cost to deliver, from Growth Suite rates: <strong>{R(a.costToDeliver)}</strong>. Margin at this price: <strong style={{ color: margin >= a.needMargin ? T.good : T.warn }}>{(margin * 100).toFixed(0)}%</strong>; the business needs {a.needMargin * 100}% ({R(priceForMargin)}).</div>
                <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>You set the price. Price benchmarks from past awards come with the backend round.</div>
              </div>
            </div>
          </div>
          <div style={{ fontSize: 12, color: T.muted }}>Estimated points, not a win percentage: a percentage comes once enough bid outcomes are recorded on BIG to support one. AI read the scoring from the tender document; a person confirmed it. The tender's own scheme and goals apply, so the estimate is for this tender only.</div>
        </div>
      )}

      {tab === "pack" && (
        <div style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ fontSize: 13, color: T.body }}>Drafted from Growth Suite and the Universal Profile. Edit any section; nothing is invented, so gaps show as gaps. <em>Sample drafts until the backend round.</em></span>
            <button style={dark} onClick={() => download(`Ocean Blue ${tenderId.replace(/\//g, "-")} bid pack`, `<h1>${esc(a.title)}</h1><p>${esc(a.buyer)}, ${esc(tenderId)}. Closes ${esc(a.closes)}.</p>${SECTIONS.map(([id, title, , kind]) => `<h2>${esc(title)}</h2>${kind === "confirm" && !confirmed[id] ? "<p><b>NOT YET CONFIRMED BY A DIRECTOR</b></p>" : ""}<p>${esc(texts[id] || "")}</p>`).join("")}<h2>Bill of quantities</h2><table border="1" cellpadding="4" style="border-collapse:collapse"><tr><th>Item</th><th>Unit</th><th>Quantity</th><th>Rate</th><th>Total</th></tr>${BOQ.map(([i, u, q, r, t]) => `<tr><td>${esc(i)}</td><td>${u}</td><td>${q}</td><td>R${r}</td><td>R${t}</td></tr>`).join("")}</table>`)}>Download Word bid pack</button>
          </div>
          {needConfirm.length > 0 && <div style={{ fontSize: 12, color: T.ink, background: T.warnSoft, borderRadius: 8, padding: "8px 10px" }}>{needConfirm.length} declaration{needConfirm.length === 1 ? "" : "s"} still to confirm. A false declaration can disqualify the bid, so a director confirms each one.</div>}
          {SECTIONS.map(([id, title, how, kind]) => { const [fg, bg, l] = SECTION_STATUS[kind === "confirm" && confirmed[id] ? "prefilled" : kind]; return (
            <div key={id} style={{ border: `1px solid ${T.line}`, borderRadius: 10, padding: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}><strong style={{ fontSize: 13, color: T.ink }}>{title}</strong><span style={{ display: "flex", gap: 6, alignItems: "center" }}><Pill color={fg} bg={bg}>{kind === "confirm" && confirmed[id] ? "Confirmed" : l}</Pill>{kind === "confirm" && <label style={{ fontSize: 12, color: T.ink, display: "flex", gap: 4, alignItems: "center" }}><input type="checkbox" checked={!!confirmed[id]} onChange={(e) => setConfirmed({ ...confirmed, [id]: e.target.checked })} />A director confirms this is true</label>}</span></div>
              <div style={{ fontSize: 11, color: T.muted, margin: "2px 0 6px" }}>{how}</div>
              <textarea aria-label={title} value={texts[id] || ""} onChange={(e) => setTexts({ ...texts, [id]: e.target.value })} rows={3} style={fld} />
            </div>
          ); })}
          <div style={{ fontSize: 12, color: T.muted }}>The pack downloads as a Word document. Save it as a PDF yourself if the buyer wants one.</div>
        </div>
      )}

      {tab === "portal" && (
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ fontSize: 13, color: T.body }}>For tenders submitted on the buyer's portal: each field with the answer to paste, checked against the portal's character limit.{a.submission === "physical" ? " This tender is delivered by hand, so use the Word pack; the copy mode is here for portal tenders." : ""}</div>
          {PORTAL.map(([field, limit, from]) => { const txt = texts[from] || ""; const over = txt.length > limit; return (
            <div key={field} style={{ border: `1px solid ${T.line}`, borderRadius: 10, padding: 10, display: "grid", gap: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}><strong style={{ fontSize: 13, color: T.ink }}>{field}</strong><span style={{ display: "flex", gap: 8, alignItems: "center" }}><span style={{ fontSize: 12, color: over ? T.bad : T.muted }}>{txt.length} of {limit} characters</span><button style={btn} onClick={() => { try { navigator.clipboard.writeText(field === "Company legal name" ? "Ocean Blue Mining Services (Pty) Ltd" : txt); } catch { /* clipboard unavailable */ } setCopied(field); }} aria-label={`Copy ${field}`}>{copied === field ? "Copied" : "Copy"}</button></span></div>
              <div style={{ fontSize: 13, color: T.body, background: T.cream, borderRadius: 8, padding: "6px 8px" }}>{field === "Company legal name" ? "Ocean Blue Mining Services (Pty) Ltd" : txt}</div>
            </div>
          ); })}
        </div>
      )}

      {tab === "review" && (
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ fontSize: 13, color: T.body }}>Checks the pack against the tender before you submit: what would disqualify it, what is unsigned, and what does not add up.</span>
            <button style={dark} onClick={() => setReviewed(true)}>{reviewed ? "Run the review again" : "Run the review"}</button>
          </div>
          {reviewed && <>
            <div style={{ fontSize: 13, fontWeight: 700, color: review.some((r) => r[0] === "fail") ? T.bad : T.good }}>{review.filter((r) => r[0] === "fail").length} to fix, {review.filter((r) => r[0] === "risk").length} to check, {review.filter((r) => r[0] === "pass").length} fine.</div>
            {[...review].sort((x, y) => ["fail", "risk", "pass"].indexOf(x[0]) - ["fail", "risk", "pass"].indexOf(y[0])).map(([st, what, note]) => { const [fg, bg, l] = GATE[st]; return (
              <div key={what} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 10, alignItems: "center", border: `1px solid ${T.line}`, borderLeft: `4px solid ${fg}`, borderRadius: 8, padding: "7px 10px", fontSize: 13 }}>
                <span><strong style={{ color: T.ink, fontWeight: 600 }}>{what}</strong><span style={{ display: "block", fontSize: 12, color: T.muted }}>{note}</span></span><Pill color={fg} bg={bg}>{st === "fail" ? "Fix" : st === "risk" ? "Check" : "Fine"}</Pill>
              </div>
            ); })}
            <div style={{ fontSize: 12, color: T.muted }}>BIG never submits for you. You sign, then deliver or upload the bid yourself.</div>
          </>}
        </div>
      )}
    </Card>
  );
}

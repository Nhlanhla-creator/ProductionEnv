/**
 * Readiness for opportunities, after the BIG Score says the business can be trusted:
 *  - Fundability: is the company fundable for each type of funding, and what must change?
 *  - Supplier passport: is the company ready for corporate supply chains?
 */
import React, { useState } from "react";
import { CircleCheck, CircleDashed, CircleX, ArrowRight, Landmark, Truck, FileText, ShoppingCart, PieChart, Globe, Gift, BadgeCheck } from "lucide-react";
import { T, Card, Pill, Banner, PALETTE as P, tint, th, td } from "./ui";

const MARK = { met: [CircleCheck, T.good, "Met"], partly: [CircleDashed, T.warn, "Partly"], no: [CircleX, T.bad, "Not met"] };
const VERDICT = (score) => (score >= 80 ? ["Fundable", T.good, T.goodSoft] : score >= 60 ? ["Nearly", T.warn, T.warnSoft] : ["Not yet", T.bad, T.badSoft]);

// Each check: [what the funder looks for, what they need, where we are, status]
export const FUNDING = [
  { id: "debt", name: "Term debt", icon: Landmark, color: P.wine, who: "Banks and debt funds", what: "A loan repaid from cash flow over 3 to 7 years", checks: [
    ["Trading history", "3 years or more", "5 years", "met"], ["Audited financial statements", "2 years", "3 years, unqualified", "met"],
    ["Debt service cover", "1.3x or better", "1.6x", "met"], ["Debt to equity", "1.5x or lower", "1.3x", "met"],
    ["Security available", "Unencumbered assets", "70% of the fleet already pledged", "partly"], ["Client concentration", "No client above 60% of revenue", "One client, 100%", "no"]],
    fix: ["Win a second client or show a long contract with cession of proceeds", "Release security as fleet loans are paid down in 2027"] },
  { id: "asset", name: "Asset finance", icon: Truck, color: P.petrol, who: "Dealer finance, banks, leasing houses", what: "Finance secured on the equipment itself", checks: [
    ["Asset quality and resale value", "Mainstream makes, under 30 000 hours", "Cat and Komatsu, average 18 000 hours", "met"], ["Deposit", "10 to 20% of the price", "Cash cover 5.5 weeks covers a 15% deposit", "partly"],
    ["Work for the asset", "Contract covering the term", "Contract to 2028", "met"], ["Maintenance records", "Complete service history", "PM adherence 92%, full records", "met"]],
    fix: ["Keep cash cover above 6 weeks before the next fleet purchase"] },
  { id: "invoice", name: "Invoice discounting", icon: FileText, color: P.teal, who: "Banks and trade-finance funds", what: "Cash against approved invoices before the client pays", checks: [
    ["Creditworthy client", "Investment-grade or listed debtor", "Inyanga Coal, listed", "met"], ["Undisputed invoices", "No disputes over 30 days", "Two invoices disputed", "partly"],
    ["Debtors days", "Under 60 days", "45 days", "met"], ["Contract allows cession", "Cession of receivables permitted", "Clause 18.3 allows it; client consent to confirm", "partly"]],
    fix: ["Close the two disputed invoices", "Get the client's written consent to cession"] },
  { id: "po", name: "Purchase-order and contract funding", icon: ShoppingCart, color: P.copper, who: "PO and contract-finance funders", what: "Funding to deliver a confirmed order or contract", checks: [
    ["Confirmed order from a credible buyer", "Signed PO or contract", "Signed 5-year contract", "met"], ["Gross margin on the work", "20% or more", "21.5%", "met"],
    ["Capacity to deliver", "Fleet and people in place", "Availability 86%, six vacancies", "partly"], ["Track record on similar work", "At least one completed job", "Two years on this contract", "met"]],
    fix: ["Fill the night-shift vacancies before taking on more volume"] },
  { id: "equity", name: "Equity", icon: PieChart, color: P.plum, who: "Private equity, angel and impact investors", what: "Investment for a share of the business", checks: [
    ["Growth story", "Clear plan to grow 3x or more", "R412m to R500m plan, second client", "partly"], ["Management depth and governance", "Board, controls, succession", "Governance score 52; no succession plan", "no"],
    ["Scalable model", "Proven beyond one client", "One client so far", "no"], ["Clean shareholding", "Clear cap table, no disputes", "Clean, two shareholders", "met"],
    ["Exit route", "Sale or buy-back within 5 to 7 years", "Not yet defined", "partly"]],
    fix: ["Lift governance to V2 evidence: board charter, risk committee, succession plan", "Win the second client to prove the model scales", "Agree an exit view with shareholders"] },
  { id: "dfi", name: "Development finance", icon: Globe, color: P.sage, who: "DFIs and blended-finance funds", what: "Patient, often cheaper finance for impact", checks: [
    ["Transformation", "B-BBEE Level 2 or better", "Level 3", "partly"], ["Jobs and local impact", "Measured local jobs", "78% local, 186 jobs", "met"],
    ["ESG management system", "Policy, register and reporting", "ESG reported quarterly, partly manual", "partly"], ["Bankable plan", "Financial model and strategy", "In Growth Suite", "met"]],
    fix: ["Reach B-BBEE Level 2 (priority in the ESG strategy)", "Connect the ESG data feeds"] },
  { id: "grant", name: "Grants and support programmes", icon: Gift, color: P.violet, who: "Government, ESD and enterprise programmes", what: "Non-repayable support for a defined project", checks: [
    ["Eligibility", "SME size and ownership rules", "Qualifies", "met"], ["Project with clear impact", "Jobs, skills or innovation", "Operator academy proposal", "met"], ["Matching funds", "Often 30 to 50% of the project", "Not yet set aside", "partly"]],
    fix: ["Set aside matching funds in the 2027 budget"] },
];
const scoreOf = (f) => Math.round((f.checks.reduce((n, c) => n + (c[3] === "met" ? 1 : c[3] === "partly" ? 0.5 : 0), 0) / f.checks.length) * 100);

export function FundabilityPage({ go }) {
  const [pick, setPick] = useState(null);
  const f = FUNDING.find((x) => x.id === pick);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Card title="Is the business fundable?" aside="Select a funding type to see its assessment">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10 }}>
          {FUNDING.map((x) => {
            const s = scoreOf(x); const [v, fg, bg] = VERDICT(s); const I = x.icon; const on = x.id === pick;
            return (
              <button key={x.id} onClick={() => setPick(on ? null : x.id)} aria-pressed={on} style={{ all: "unset", cursor: "pointer", border: `2px solid ${on ? x.color : T.line}`, borderRadius: 14, padding: 14, background: on ? tint(x.color, "10") : "#fff", display: "grid", gap: 8 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ width: 32, height: 32, borderRadius: 9, background: tint(x.color, "22"), display: "grid", placeItems: "center" }}><I size={17} color={x.color} aria-hidden="true" /></span>
                  <strong style={{ fontSize: 14, color: T.ink, lineHeight: 1.25 }}>{x.name}</strong>
                </span>
                <span style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
                  <span style={{ fontSize: 26, fontWeight: 800, color: T.ink }}>{s}<span style={{ fontSize: 12, color: T.muted, fontWeight: 500 }}> /100</span></span>
                  <Pill color={fg} bg={bg}>{v}</Pill>
                </span>
                <span style={{ height: 6, background: "#EEE", borderRadius: 4 }}><span style={{ display: "block", width: `${s}%`, height: "100%", background: fg, borderRadius: 4 }} /></span>
                <span style={{ fontSize: 12, color: T.muted }}>{x.who}</span>
              </button>
            );
          })}
        </div>
      </Card>
      {f && (() => {
        const s = scoreOf(f); const [v, fg, bg] = VERDICT(s);
        return (
          <>
            <Banner title={`${f.name}: ${v.toLowerCase()} (${s} of 100)`} sub={`${f.what}. Typical funders: ${f.who}.`} color={f.color} />
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.6fr) minmax(260px, 1fr)", gap: 16, alignItems: "start" }}>
              <Card title="What funders check" aside="Our position against each requirement">
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead><tr>{["Check", "Funders want", "Where we are", "Result"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
                    <tbody>{f.checks.map(([c, need, now, st]) => { const [I, col, label] = MARK[st]; return (
                      <tr key={c}><td style={{ ...td, fontWeight: 600, color: T.ink }}>{c}</td><td style={td}>{need}</td><td style={td}>{now}</td>
                        <td style={td}><span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: col, fontWeight: 700, fontSize: 12, whiteSpace: "nowrap" }}><I size={16} aria-hidden="true" />{label}</span></td></tr>
                    ); })}</tbody>
                  </table>
                </div>
              </Card>
              <Card title="What to fix first">
                <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: T.ink, lineHeight: 1.7 }}>{f.fix.map((x) => <li key={x}>{x}</li>)}</ol>
                <div style={{ marginTop: 12, padding: "10px 12px", background: bg, color: fg, borderRadius: 10, fontSize: 13, fontWeight: 600 }}>{v === "Fundable" ? "Ready to apply. Matching funders are on BIG Marketplace." : "Fix these, then re-run the assessment."}</div>
                <button onClick={() => go("/applications/funding", undefined, true)} style={{ marginTop: 10, display: "inline-flex", alignItems: "center", gap: 6, border: "none", background: T.shale, color: "#fff", borderRadius: 9, padding: "8px 12px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>See matching funders <ArrowRight size={14} aria-hidden="true" /></button>
              </Card>
            </div>
          </>
        );
      })()}
      {!f && <div style={{ fontSize: 13, color: T.muted }}>Each assessment uses the same evidence as the BIG Score and the diagnostic, so improving health and evidence levels lifts fundability too.</div>}
    </div>
  );
}

// ─── Supplier passport ────────────────────────────────────────────────────────
// [requirement, group, status, evidence level, expiry or note, which buyers require it]
export const PASSPORT = [
  ["Company registration (CIPC)", "Legal and registration", "met", "V2", "Current", "all"],
  ["Central Supplier Database (CSD)", "Legal and registration", "met", "V2", "Current", "all"],
  ["Tax compliance status (SARS)", "Legal and registration", "met", "V2", "Expires 14 Mar 2027", "all"],
  ["Bank confirmation letter", "Financial", "met", "V2", "Issued Nov 2026", "all"],
  ["Audited financial statements", "Financial", "met", "V1", "FY2026 signed", "major"],
  ["B-BBEE certificate", "Transformation", "met", "V1", "Level 3, expires 30 Jun 2027", "all"],
  ["COIDA letter of good standing", "Safety and people", "no", "V0", "Expired 30 Nov 2026", "all"],
  ["Safety file and SHE policy (MHSA)", "Safety and people", "met", "V1", "Reviewed Sep 2026", "mining"],
  ["ISO 45001 safety management", "Safety and people", "no", "V0", "Not certified", "major"],
  ["ISO 9001 quality management", "Quality", "partly", "V0", "Gap assessment done", "major"],
  ["Environmental management plan or ISO 14001", "Environment and ESG", "partly", "V1", "EMPr approved; no ISO 14001", "mining"],
  ["ESG and sustainability policy", "Environment and ESG", "met", "V0", "Self-declared", "major"],
  ["Public liability insurance", "Insurance", "met", "V1", "Expires 31 Jan 2027", "all"],
  ["POPIA compliance", "Governance", "met", "V1", "Information officer registered", "all"],
  ["Anti-bribery and code of conduct", "Governance", "met", "V0", "Self-declared", "major"],
  ["Client references", "Track record", "partly", "V3", "One reference; two needed", "major"],
];
const TIERS = [
  { id: "all", name: "Registered vendor", detail: "What every corporate checks before a first order" },
  { id: "mining", name: "Mining contractor", detail: "Adds mine safety and environmental requirements" },
  { id: "major", name: "Preferred supplier to a major", detail: "Adds ISO systems, audited accounts, governance and references" },
];
const LEVEL_SHADE = { V0: "#BDBDBD", V1: "#8FC1BB", V2: "#4E9A91", V3: "#2A8077", V4: "#1B5650" };

// Other SMEs on BIG Marketplace mostly ask one thing: will this supplier deliver? That is the BIG Score supplier rating.
const SME_ITEMS = [
  ["BIG Score supplier rating", "Rating", "met", "V4", "4.3 of 5 from 11 completed jobs"],
  ["On-time delivery on BIG jobs", "Rating", "met", "V4", "10 of 11 jobs on time"],
  ["Quality and rework", "Rating", "met", "V4", "No rework claims in 12 months"],
  ["Pays its own suppliers on time", "Rating", "partly", "V2", "Average 38 days against 30 promised"],
  ["Registration and bank details verified", "Trust", "met", "V2", "CIPC and bank letter confirmed at source"],
  ["Responds to RFQs", "Responsiveness", "partly", "V4", "Median 3 days; buyers on BIG expect 2"],
  ["Profile complete: services, capacity, areas served", "Profile", "met", "V1", "Updated Nov 2026"],
];
// Government and public entities: the bid pack every organ of state checks.
const GOV_ITEMS = [
  ["Central Supplier Database (CSD) registration", "Registration", "met", "V2", "Active; bank and directors verified by CSD"],
  ["Tax compliance status PIN (SARS)", "Registration", "met", "V2", "Compliant; expires 14 Mar 2027"],
  ["B-BBEE: SANAS-accredited certificate", "Preference points", "met", "V2", "Level 3. Turnover is above R50m, so a sworn affidavit does not apply"],
  ["Standard bidding documents ready (SBD 1, SBD 4, SBD 6.1)", "Bid pack", "partly", "V1", "Templates filled; directors' declarations of interest to sign"],
  ["COIDA letter of good standing", "Compliance", "no", "V0", "Expired 30 Nov 2026"],
  ["Municipal rates and taxes clearance", "Compliance", "no", "V0", "Needed for municipal tenders; not obtained"],
  ["CIDB grading (construction works only)", "Sector registration", "no", "V0", "Needed for road and earthworks tenders in the growth plan"],
  ["Audited financial statements, 3 years", "Financial", "met", "V1", "FY2024 to FY2026"],
  ["Public liability insurance", "Financial", "met", "V1", "Expires 31 Jan 2027"],
  ["Past public-sector work and references", "Track record", "partly", "V1", "One municipal subcontract; no direct award yet"],
];
const AUDIENCES = [
  { id: "corporate", name: "Corporate buyers", asks: "Is this supplier compliant, safe and low risk for us?", color: "#2F7A8C" },
  { id: "sme", name: "SMEs on BIG Marketplace", asks: "Will this supplier deliver, on time and as promised?", color: "#B0683A" },
  { id: "gov", name: "Government and public entities", asks: "Is the bid pack complete, and how many preference points can it earn?", color: "#5E5A8C" },
];
const scoreRows = (rows) => Math.round((rows.reduce((n, r) => n + (r[2] === "met" ? 1 : r[2] === "partly" ? 0.5 : 0), 0) / rows.length) * 100);

function RequirementTable({ rows, color }) {
  const groups = [...new Set(rows.map((r) => r[1]))];
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{["Requirement", "Status", "Evidence", "Expiry or note"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
        <tbody>{groups.map((g) => (
          <React.Fragment key={g}>
            <tr><td colSpan={4} style={{ padding: "10px 10px 4px", fontSize: 12, fontWeight: 800, color }}>{g}</td></tr>
            {rows.filter((r) => r[1] === g).map((r) => { const [I, col, label] = MARK[r[2]]; const warn = /Expired|not obtained/.test(r[4]); return (
              <tr key={r[0]}>
                <td style={{ ...td, color: T.ink, fontWeight: 600 }}>{r[0]}</td>
                <td style={td}><span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: col, fontWeight: 700, fontSize: 12, whiteSpace: "nowrap" }}><I size={16} aria-hidden="true" />{label}</span></td>
                <td style={td}><span style={{ fontSize: 11, fontWeight: 700, color: "#fff", background: LEVEL_SHADE[r[3]], borderRadius: 6, padding: "2px 7px" }}>{r[3]}</span></td>
                <td style={{ ...td, color: warn ? T.bad : T.body, fontWeight: warn ? 700 : 400 }}>{r[4]}</td>
              </tr>
            ); })}
          </React.Fragment>
        ))}</tbody>
      </table>
    </div>
  );
}

function FixList({ rows, note }) {
  const blockers = rows.filter((r) => r[2] !== "met");
  return (
    <Card title="To be ready for this buyer">
      {blockers.length ? <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: T.ink, lineHeight: 1.7 }}>{blockers.map((r) => <li key={r[0]}><strong>{r[0]}</strong>: {r[4]}</li>)}</ol>
        : <div style={{ fontSize: 13, color: T.good, fontWeight: 700 }}>Nothing outstanding.</div>}
      <div style={{ fontSize: 12, color: T.muted, marginTop: 10, lineHeight: 1.5 }}>{note}</div>
    </Card>
  );
}

export function PassportPage() {
  const [aud, setAud] = useState("corporate");
  const [tier, setTier] = useState("major");
  const order = ["all", "mining", "major"];
  const corpRows = PASSPORT.filter((r) => order.indexOf(r[5]) <= order.indexOf(tier));
  const rowsFor = (id) => (id === "corporate" ? corpRows : id === "sme" ? SME_ITEMS : GOV_ITEMS);
  const A = AUDIENCES.find((a) => a.id === aud);
  const rows = rowsFor(aud);
  const score = scoreRows(rows);
  const verdict = score >= 90 ? "Ready" : score >= 70 ? "Nearly ready" : "Not ready yet";
  const pts = (r) => (r[2] === "met" ? 1 : r[2] === "partly" ? 0.5 : 0);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div role="radiogroup" aria-label="Who is buying" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
        {AUDIENCES.map((a) => {
          const sc = scoreRows(a.id === "corporate" ? PASSPORT : rowsFor(a.id)); const on = a.id === aud;
          return (
            <button key={a.id} role="radio" aria-checked={on} onClick={() => setAud(a.id)} style={{ all: "unset", cursor: "pointer", borderRadius: 14, padding: 14, background: on ? a.color : "#fff", color: on ? "#fff" : T.ink, border: `2px solid ${a.color}`, display: "grid", gap: 6 }}>
              <span style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                <strong style={{ fontSize: 15 }}>{a.name}</strong>
                <span style={{ fontSize: 26, fontWeight: 800 }}>{sc}</span>
              </span>
              <span style={{ fontSize: 12, opacity: 0.85 }}>{a.asks}</span>
            </button>
          );
        })}
      </div>
      <section style={{ background: `linear-gradient(120deg, ${T.shale}, ${A.color})`, color: "#fff", borderRadius: 16, padding: 20, display: "grid", gridTemplateColumns: "auto minmax(0, 1fr) auto", gap: 20, alignItems: "center" }}>
        <span style={{ width: 60, height: 60, borderRadius: 16, background: "rgba(255,255,255,0.14)", display: "grid", placeItems: "center" }}><BadgeCheck size={32} color="#fff" aria-hidden="true" /></span>
        <div>
          <div style={{ fontSize: 12, color: "rgba(255,255,255,0.8)" }}>BIG supplier passport: {A.name.toLowerCase()}</div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{verdict}{aud === "corporate" ? ` as a ${TIERS.find((t) => t.id === tier).name.toLowerCase()}` : ""}</div>
          <div style={{ fontSize: 13, color: "rgba(255,255,255,0.88)", marginTop: 4 }}>{rows.filter((r) => r[2] !== "met").length} items to fix. Every item shows its evidence level, from V0 (self-declared) to V4 (performance-backed).</div>
        </div>
        <div style={{ textAlign: "center" }}><div style={{ fontSize: 40, fontWeight: 800 }}>{score}</div><div style={{ fontSize: 12, color: "rgba(255,255,255,0.8)" }}>passport score</div></div>
      </section>
      {aud === "corporate" && (
        <div role="radiogroup" aria-label="Corporate buyer type" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
          {TIERS.map((t) => {
            const r = PASSPORT.filter((x) => order.indexOf(x[5]) <= order.indexOf(t.id));
            const sc = Math.round((r.reduce((n, x) => n + pts(x), 0) / r.length) * 100); const on = t.id === tier;
            return (
              <button key={t.id} role="radio" aria-checked={on} onClick={() => setTier(t.id)} style={{ all: "unset", cursor: "pointer", border: `2px solid ${on ? A.color : T.line}`, background: "#fff", borderRadius: 12, padding: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><strong style={{ fontSize: 14, color: T.ink }}>{t.name}</strong><span style={{ fontSize: 20, fontWeight: 800, color: sc >= 90 ? T.good : sc >= 70 ? T.warn : T.bad }}>{sc}</span></div>
                <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>{t.detail}</div>
              </button>
            );
          })}
        </div>
      )}
      {aud === "gov" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
          {[["Price points", "80 out of 100 for tenders up to R50m; 90 above R50m"], ["Preference points", "The other 20 or 10 go to the specific goals each organ of state sets in the tender, often B-BBEE level or ownership"], ["Our position", "Level 3 B-BBEE today; Level 2 would earn more points where B-BBEE is the specific goal"]].map(([h, t]) => (
            <div key={h} style={{ background: "#fff", border: `1px solid ${T.line}`, borderLeft: `4px solid ${A.color}`, borderRadius: 10, padding: "10px 12px" }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: A.color }}>{h}</div><div style={{ fontSize: 12, color: T.body, marginTop: 2, lineHeight: 1.45 }}>{t}</div>
            </div>
          ))}
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.7fr) minmax(250px, 1fr)", gap: 16, alignItems: "start" }}>
        <Card title={`What ${A.name.toLowerCase()} check`} aside={`${rows.length} items`}><RequirementTable rows={rows} color={A.color} /></Card>
        <FixList rows={rows} note={aud === "sme" ? "The supplier rating comes from completed jobs on BIG Marketplace, so it builds with every job delivered." : aud === "gov" ? "Each tender lists its own returnable documents and specific goals; check the tender before submitting." : "Raising evidence from V0 or V1 to V2 (source-verified) makes the passport count with corporate buyers. Verification is scoped separately."} />
      </div>
    </div>
  );
}

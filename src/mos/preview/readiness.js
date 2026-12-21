/**
 * Readiness for opportunities, after the BIG Score says the business can be trusted:
 *  - Fundability: is the company fundable for each type of funding, and what must change?
 *  - Supplier passport: is the company ready for corporate supply chains?
 */
import React, { useState } from "react";
import { CircleCheck, CircleDashed, CircleX, ArrowRight, Landmark, Truck, FileText, ShoppingCart, PieChart, Globe, Gift, BadgeCheck } from "lucide-react";
import { T, Card, Pill, Banner, ModuleTag, PALETTE as P, tint, th, td, ScoreRing } from "./ui";
import { moduleById } from "./data";
import { useSession } from "./setupEdit";
import { useNavigate } from "react-router-dom";
import { partnerRule, RULE_LABEL, PartnerGuidance, PartnerRoute, usePartnerCover } from "./partner";

// Documents live in My Documents (main menu), not in the MOS. Evidence links there.
function OpenMyDocuments({ label = "Open My Documents" }) {
  const navigate = useNavigate();
  return <button type="button" onClick={() => navigate("/my-documents")} style={{ display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}><FileText size={13} aria-hidden="true" />{label}</button>;
}

const MARK = { met: [CircleCheck, T.good, "Met"], partly: [CircleDashed, T.warn, "Partly"], no: [CircleX, T.bad, "Not met"] };
const VERDICT = (score) => (score >= 80 ? ["Fundable", T.good, T.goodSoft] : score >= 60 ? ["Nearly", T.warn, T.warnSoft] : ["Not yet", T.bad, T.badSoft]);

// Each check: [what the funder looks for, what they need, where we are, status]
// Easiest to reach first: secured on invoices, equipment or a confirmed order, then lenders who look at the whole business, then equity.
export const FUNDING_ORDER = ["invoice", "asset", "po", "debt", "dfi", "grant", "equity"];
export const FUNDING = [
  { id: "debt", name: "Term debt", icon: Landmark, color: P.wine, who: "Banks and debt funds", what: "A loan repaid from cash flow over 3 to 7 years", checks: [
    ["Trading history", "3 years or more", "5 years", "met", "finance"],
    ["Audited financial statements", "2 years", "3 years, unqualified", "met", "finance"],
    ["Debt service cover", "1.3x or better (bank formula)", "1.5x on the bank's formula (1.6x on ours)", "met", "finance"],
    ["Debt to equity", "1.5x or lower", "1.3x", "met", "finance"],
    ["Security available", "Unencumbered assets", "70% of the fleet already pledged", "partly", "finance"],
    ["Customer concentration", "No customer above 60% of revenue", "One customer (two contracts), 97%", "no", "commercial"]],
    fix: ["Win a second customer or show a long contract with cession of proceeds", "Release security as fleet loans are paid down in 2027"] },
  { id: "asset", name: "Asset finance", icon: Truck, color: P.petrol, who: "Dealer finance, banks, leasing houses", what: "Finance secured on the equipment itself", checks: [
    ["Asset quality and resale value", "Mainstream makes, under 30 000 hours", "Cat and Komatsu, average 18 000 hours", "met", "engineering"],
    ["Deposit", "10 to 20% of the price", "Cash cover 5.5 weeks covers a 15% deposit", "partly", "finance"],
    ["Work for the asset", "Contract covering the term", "Contract to 2028", "met", "commercial"],
    ["Maintenance records", "Complete service history", "PM adherence 92%, full records", "met", "engineering"]],
    fix: ["Keep cash cover above 6 weeks before the next fleet purchase"] },
  { id: "invoice", name: "Invoice discounting", icon: FileText, color: P.teal, who: "Banks and trade-finance funds", what: "Cash against approved invoices before the customer pays", checks: [
    ["Creditworthy customer", "Investment-grade or listed debtor", "Inyanga Coal, listed", "met", "commercial"],
    ["Undisputed invoices", "No disputes over 30 days", "Two invoices disputed", "partly", "finance"],
    ["Debtors days", "Under 60 days", "45 days", "met", "finance"],
    ["Contract allows cession", "Cession of receivables permitted", "Clause 18.3 allows it; customer consent to confirm", "partly", "legal"]],
    fix: ["Close the two disputed invoices", "Get the customer's written consent to cession"] },
  { id: "po", name: "Purchase-order and contract funding", icon: ShoppingCart, color: P.copper, who: "PO and contract-finance funders", what: "Funding to deliver a confirmed order or contract", checks: [
    ["Confirmed order from a credible buyer", "Signed PO or contract", "Signed 5-year contract", "met", "commercial"],
    ["Gross margin on the work", "20% or more", "21.5%", "met", "finance"],
    ["Capacity to deliver", "Fleet and people in place", "Availability 86%, six vacancies", "partly", "production"],
    ["Track record on similar work", "At least one completed job", "Two years on this contract", "met", "commercial"],
    ["Supplier terms in place", "Supply agreements cover the order", "Fuel, tyres and parts contracted", "met", "supply"]],
    fix: ["Fill the night-shift vacancies before taking on more volume"] },
  { id: "equity", name: "Equity", icon: PieChart, color: P.plum, who: "Private equity, angel and impact investors", what: "Investment for a share of the organisation", checks: [
    ["Growth story", "Clear plan to grow 3x or more", "R412m to R500m plan, second customer", "partly", "commercial"],
    ["Management depth and governance", "Board, controls, succession", "Governance score 52; no succession plan", "no", "legal"],
    ["Scalable model", "Proven beyond one customer", "One customer so far", "no", "commercial"],
    ["Clean shareholding", "Clear cap table, no disputes", "Clean, two shareholders", "met", "legal"],
    ["Exit route", "Sale or buy-back within 5 to 7 years", "Not yet defined", "partly", "finance"],
    ["Reliable management information", "Monthly numbers from systems, not spreadsheets", "Shift data 91% on time; finance on spreadsheets", "partly", "it"]],
    fix: ["Lift governance to V2 evidence: board charter, risk committee, succession plan", "Win the second customer to prove the model scales", "Agree an exit view with shareholders"] },
  { id: "dfi", name: "Development finance", icon: Globe, color: P.sage, who: "DFIs and blended-finance funds", what: "Patient, often cheaper finance for impact", checks: [
    ["Transformation", "B-BBEE Level 2 or better", "Level 3", "partly", "esg"],
    ["Jobs and local impact", "Measured local jobs", "78% local, 186 jobs", "met", "people"],
    ["ESG management system", "Policy, register and reporting", "ESG reported quarterly, partly manual", "partly", "esg"],
    ["Bankable plan", "Financial model and strategy", "In Growth Suite", "met", "finance"],
    ["Safety record", "No fatalities; LTIs tracked", "No LTIs in 18 months", "met", "safety"]],
    fix: ["Reach B-BBEE Level 2 (priority in the ESG strategy)", "Connect the ESG data feeds"] },
  { id: "grant", name: "Grants and support programmes", icon: Gift, color: P.violet, who: "Government, ESD and enterprise programmes", what: "Non-repayable support for a defined project", checks: [
    ["Eligibility", "SME size and ownership rules", "Qualifies", "met", "legal"],
    ["Project with clear impact", "Jobs, skills or innovation", "Operator academy proposal", "met", "people"],
    ["Matching funds", "Often 30 to 50% of the project", "Not yet set aside", "partly", "finance"]],
    fix: ["Set aside matching funds in the 2027 budget"] },
];
// Which instruments fit each funding need, best fit first. With no need chosen, the order is easiest to hardest.
export const NEEDS = [
  ["", "No need chosen: easiest to hardest", FUNDING_ORDER],
  ["cash", "Bridge a cash shortfall", ["invoice", "po", "debt", "grant", "dfi", "asset", "equity"]],
  ["equipment", "Buy equipment", ["asset", "debt", "dfi", "po", "invoice", "grant", "equity"]],
  ["contract", "Deliver a new contract or order", ["po", "invoice", "asset", "debt", "dfi", "grant", "equity"]],
  ["growth", "Grow into new customers or regions", ["equity", "dfi", "debt", "asset", "po", "invoice", "grant"]],
  ["impact", "A jobs, skills or impact project", ["grant", "dfi", "debt", "equity", "asset", "po", "invoice"]],
];
// How sure we are of the evidence behind each assessment, and when it was last checked.
const EVIDENCE = { invoice: ["High", "Debtors ledger and contract, synced daily", "10 Dec"], asset: ["High", "Asset register and service history", "8 Dec"], po: ["Medium", "Contract on file; capacity from last month's availability", "1 Dec"], debt: ["Medium", "Audited FY2026; management accounts to November", "5 Dec"], dfi: ["Medium", "B-BBEE certificate; ESG data partly manual", "20 Nov"], grant: ["Low", "Self-declared eligibility", "2 Nov"], equity: ["Low", "Governance self-assessment", "2 Nov"] };
const CONF_COLOR = { High: T.good, Medium: T.warn, Low: T.bad };

// A funding case: one need, the instrument we are pursuing and where it stands. Asked, offered and received are kept apart.
const STAGES = ["Draft", "Ready", "Submitted", "Diligence", "Offer", "Conditions", "Signed", "Available", "Drawn"];
export const CASES = [
  { id: "fc1", need: "equipment", title: "Two haul trucks for the Sable expansion", use: "2 × Cat 777G, delivered April 2027", by: "1 Mar 2027", owner: "Financial manager", instrument: "asset", backup: "debt", stage: 0, asked: 19.2, offered: null, received: 0, tasks: [["Supplier quotes", "done"], ["Deposit plan (15%)", "done"], ["Management accounts to November", "open"], ["Board approval", "open"]], next: "Upload November management accounts to the funder pack" },
  { id: "fc2", need: "cash", title: "Cover the February cash low point", use: "Wages and the VAT payment in W6 while Inyanga pays on day 45", by: "26 Jan 2027", owner: "Financial manager", instrument: "invoice", backup: "debt", stage: 5, asked: 15, offered: 12, received: 0, tasks: [["Facility offer accepted", "done"], ["Customer consent to cession (clause 18.3)", "open"], ["Two disputed invoices closed", "open"]], conditions: "Customer consent to cession; no invoice in dispute over 30 days", next: "Get Inyanga's written consent to cession" },
];

// Evidence behind the assessments, filled in from the Universal Profile and Documents. [evidence, from, state, used for]
const FUND_EVIDENCE = [
  ["Audited financial statements FY2026", "My Documents, checked 5 Dec", "Checked", "Term debt, DFI, equity"],
  ["Management accounts to November", "Universal Profile: books up to date", "Uploaded, not checked", "Term debt, asset finance"],
  ["Debtors ledger and customer contract", "Accounting system, synced daily", "Checked", "Invoice discounting"],
  ["Asset register and service history", "Setup: assets", "Checked", "Asset finance"],
  ["B-BBEE certificate, level 3", "Universal Profile: legal and compliance", "Checked", "DFI, grants"],
  ["Tax compliance status PIN", "Universal Profile: legal and compliance", "Checked", "All funders"],
  ["Overdraft facility and bank letter", "Universal Profile: financial overview", "Checked", "Term debt, invoice discounting"],
  ["Governance: board and succession", "Universal Profile: governance (self-assessed)", "Self-declared", "Equity"],
];
function FundabilityEvidence() {
  const [rows, setRows] = useSession("fund:evidence", FUND_EVIDENCE);
  const [msg, setMsg] = useState("");
  const tone = { Checked: [T.good, T.goodSoft], "Uploaded, not checked": [T.warn, T.warnSoft], "Self-declared": [T.bad, T.badSoft] };
  const checked = rows.filter((x) => x[2] === "Checked").length;
  return (
    <Card title="Evidence behind these assessments" aside={`${checked} of ${rows.length} checked; confidence rises as more is checked`}>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Evidence", "Fills in from", "State", "Used for"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((x) => <tr key={x[0]}><td style={{ ...td, color: T.ink, fontWeight: 600 }}>{x[0]}</td><td style={{ ...td, fontSize: 12 }}>{x[1]}</td><td style={td}><Pill color={tone[x[2]][0]} bg={tone[x[2]][1]}>{x[2]}</Pill></td><td style={{ ...td, fontSize: 12 }}>{x[3]}</td></tr>)}</tbody>
        </table>
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10, flexWrap: "wrap" }}>
        <button onClick={() => { setRows(rows.map((x) => (x[1].startsWith("Universal Profile") && x[2] === "Uploaded, not checked" ? [x[0], x[1], "Checked", x[3]] : x))); setMsg("Refreshed from the Universal Profile: November management accounts now checked."); }} style={btnS}>Refresh from the profile</button>
        <OpenMyDocuments />
        {msg && <span role="status" style={{ fontSize: 12, color: T.good, fontWeight: 600 }}>{msg}</span>}
      </div>
    </Card>
  );
}

// Funding applications and accepted funding matches from My Opportunities: Funding become cases.
const FROM_OPPORTUNITIES = [
  { id: "mo1", kind: "Application", funder: "Business Partners", what: "Working capital facility", ask: 8, when: "submitted 2 Dec", need: "cash", instrument: "debt", backup: "invoice", stage: 2 },
  { id: "mo2", kind: "Match accepted", funder: "IDC", what: "Asset finance for rebuild equipment", ask: 6.5, when: "accepted 9 Dec", need: "equipment", instrument: "asset", backup: "dfi", stage: 0 },
];
const btnS = { display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "5px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
export function FundingCases({ need }) {
  const [cases, setCases] = useSession("finance:fundingCases", () => CASES.map((c) => ({ ...c, tasks: c.tasks.map((t) => [...t]) })));
  const [inbox, setInbox] = useSession("finance:fundingInbox", FROM_OPPORTUNITIES);
  const [note, setNote] = useState({});
  const upd = (id, patch) => setCases(cases.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const list = need ? cases.filter((c) => c.need === need) : cases;
  const waiting = inbox.filter((x) => !need || x.need === need);
  return (
    <Card title="Funding cases" aside="One per need: what we are asking for, what was offered and what has arrived are kept apart">
      {waiting.length > 0 && (
        <div style={{ display: "grid", gap: 6, background: tint(T.good, "10"), borderRadius: 10, padding: 10, marginBottom: 12 }}>
          <strong style={{ fontSize: 13, color: T.ink }}>From My Opportunities: Funding</strong>
          {waiting.map((x) => (
            <div key={x.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", fontSize: 13, flexWrap: "wrap" }}>
              <span><Pill>{x.kind}</Pill> {x.funder}: {x.what}, R{x.ask}m <span style={{ color: T.muted }}>· {x.when}</span></span>
              <button onClick={() => { setCases([...cases, { id: `fc-${x.id}`, need: x.need, title: `${x.what} (${x.funder})`, use: "To confirm", by: "To confirm", owner: "Financial manager", instrument: x.instrument, backup: x.backup, stage: x.stage, asked: x.ask, offered: null, received: 0, tasks: [["Use of funds confirmed", "open"], ["Funder pack complete", "open"]], next: `Confirm the use of funds and the date it is needed`, from: `My Opportunities: ${x.kind.toLowerCase()} ${x.when}` }]); setInbox(inbox.filter((y) => y.id !== x.id)); }} style={{ ...btnS, background: T.shale, color: "#fff", border: `1px solid ${T.shale}` }}>Create funding case</button>
            </div>
          ))}
        </div>
      )}
      {!list.length && <div style={{ fontSize: 13, color: T.muted }}>No funding case for this need yet. Start one from a cash gap in Forecast, an approved investment in Plan, or a funding match in My Opportunities.</div>}
      <div style={{ display: "grid", gap: 12 }}>
        {list.map((c) => { const f = FUNDING.find((x) => x.id === c.instrument), b = FUNDING.find((x) => x.id === c.backup); return (
          <div key={c.id} style={{ border: `1px solid ${T.line}`, borderLeft: `5px solid ${f.color}`, borderRadius: 12, padding: 12, display: "grid", gap: 8 }}>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "baseline" }}>
              <strong style={{ fontSize: 15, color: T.ink }}>{c.title}</strong>
              <span style={{ fontSize: 12, color: T.muted }}>{NEEDS.find((n) => n[0] === c.need)[1]} · needed by {c.by} · owner {c.owner}{c.from ? ` · from ${c.from}` : ""}</span>
            </div>
            <div style={{ fontSize: 13, color: T.body }}>Use of funds: {c.use}. Pursuing <strong style={{ color: T.ink }}>{f.name.toLowerCase()}</strong>; backup {b.name.toLowerCase()}.</div>
            <div role="radiogroup" style={{ display: "flex", gap: 2, flexWrap: "wrap" }} aria-label={`Stage of ${c.title}`}>
              {STAGES.map((st, i) => <button key={st} role="radio" aria-checked={i === c.stage} onClick={() => upd(c.id, { stage: i })} title="Move the case to this stage" style={{ all: "unset", cursor: "pointer", fontSize: 10.5, fontWeight: 700, padding: "3px 7px", borderRadius: 5, background: i < c.stage ? tint(f.color, "33") : i === c.stage ? f.color : "#EEE", color: i === c.stage ? "#fff" : i < c.stage ? T.ink : T.muted }}>{st}</button>)}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
              {[["Asked for", "asked"], ["Offered", "offered"], ["Received in the bank", "received"]].map(([l, k]) => (
                <label key={k} style={{ background: "#FAFAFA", border: `1px solid ${T.line}`, borderRadius: 10, padding: "8px 10px", display: "grid", gap: 2 }}>
                  <span style={{ fontSize: 11, color: T.muted }}>{l} (R m)</span>
                  <input aria-label={`${l}, ${c.title}`} value={c[k] == null ? "" : c[k]} placeholder={k === "offered" ? "No offer yet" : "0"} onChange={(e) => { const v = e.target.value.replace(/[^\d.]/g, ""); upd(c.id, { [k]: v === "" ? (k === "offered" ? null : 0) : v }); }} style={{ all: "unset", fontSize: 18, fontWeight: 800, color: T.ink, width: "100%" }} />
                </label>
              ))}
            </div>
            {c.conditions && <div style={{ fontSize: 12, color: T.body }}>Conditions before drawing: {c.conditions}.</div>}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{c.tasks.map(([t, st], i) => <button key={t} onClick={() => upd(c.id, { tasks: c.tasks.map((x, j) => (j === i ? [x[0], x[1] === "done" ? "open" : "done"] : x)) })} aria-pressed={st === "done"} style={{ all: "unset", cursor: "pointer" }}><Pill color={st === "done" ? T.good : T.bad} bg={st === "done" ? T.goodSoft : T.badSoft}>{st === "done" ? "Done" : "To do"}: {t}</Pill></button>)}</div>
            <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: T.ink }}>Next: {c.next}</span>
              <input aria-label={`Note or next step, ${c.title}`} placeholder="Change the next step or add a note" value={note[c.id] || ""} onChange={(e) => setNote({ ...note, [c.id]: e.target.value })} style={{ flex: "1 1 220px", border: `1px solid ${T.line}`, borderRadius: 8, padding: "5px 8px", fontSize: 12, fontFamily: "inherit" }} />
              <button disabled={!(note[c.id] || "").trim()} onClick={() => { upd(c.id, { next: note[c.id].trim() }); setNote({ ...note, [c.id]: "" }); }} style={btnS}>Save</button>
            </div>
          </div>
        ); })}
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Click a stage to move the case and a task to tick it off. Amounts are R million.</div>
    </Card>
  );
}
const scoreOf = (f) => Math.round((f.checks.reduce((n, c) => n + (c[3] === "met" ? 1 : c[3] === "partly" ? 0.5 : 0), 0) / f.checks.length) * 100);

/** On a function's view: every check or item that function owns, across all funding types or buyer types. */
function OwnedBy({ mod, rows, title, intro }) {
  const open = rows.filter((r) => r.status !== "met").length;
  return (
    <Card title={title} aside={`${rows.length} owned · ${open} to fix`} accent={mod.color}>
      <div style={{ fontSize: 13, color: T.body, marginBottom: 10 }}>{intro}</div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Where it counts", "Item", "Where we are", "Result"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => { const [I, col, label] = MARK[r.status]; return (
            <tr key={r.where + r.item}><td style={{ ...td, fontWeight: 600, color: T.ink }}>{r.where}</td><td style={td}>{r.item}</td><td style={td}>{r.now}</td>
              <td style={td}><span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: col, fontWeight: 700, fontSize: 12, whiteSpace: "nowrap" }}><I size={16} aria-hidden="true" />{label}</span></td></tr>
          ); })}</tbody>
        </table>
      </div>
    </Card>
  );
}

export function FundabilityPage({ mod, go }) {
  const [pick, setPick] = useState(null);
  const [need, setNeed] = useState("");
  const order = NEEDS.find((n) => n[0] === need)[2];
  const f = FUNDING.find((x) => x.id === pick);
  const owned = mod ? FUNDING.flatMap((x) => x.checks.filter((c) => c[4] === mod.id).map((c) => ({ where: x.name, item: c[0], now: c[2], status: c[3] }))) : [];
  return (
    <div style={{ display: "grid", gap: 16 }}>
      {mod && <OwnedBy mod={mod} rows={owned} title={`What ${mod.label} owns in fundability`} intro={mod.id === "finance" ? "Finance leads fundability. These are the checks Finance owns directly; the rest sit with the functions shown in each assessment." : `Finance leads fundability, but funders also check things ${mod.label} delivers. These are the checks ${mod.label} owns across every funding type.`} />}
      <Card title="Is the organisation fundable?" aside={need ? "Best fit for this need first. Select one to see its assessment." : "From the easiest funding to get to the hardest. Select one to see its assessment."}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
          <label style={{ fontSize: 13, fontWeight: 700, color: T.ink, display: "inline-flex", gap: 8, alignItems: "center" }}>What do you need funding for?
            <select aria-label="Funding need" value={need} onChange={(e) => setNeed(e.target.value)} style={{ border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit" }}>{NEEDS.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select>
          </label>
          <span style={{ flex: 1, display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 700, minWidth: 220 }}>
            <span style={{ color: T.good }}>{need ? "Best fit" : "Easiest"}</span>
            <span style={{ flex: 1, height: 6, borderRadius: 3, background: `linear-gradient(90deg, ${T.good}, ${T.warn}, ${T.bad})` }} />
            <span style={{ color: T.bad }}>{need ? "Poor fit" : "Hardest"}</span>
          </span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10 }}>
          {[...FUNDING].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)).map((x, rank) => {
            const s = scoreOf(x); const [v, fg, bg] = VERDICT(s); const I = x.icon; const on = x.id === pick;
            const blocker = x.checks.find((c) => c[3] === "no") || x.checks.find((c) => c[3] === "partly"); const [conf, , checked] = EVIDENCE[x.id];
            return (
              <button key={x.id} onClick={() => setPick(on ? null : x.id)} aria-pressed={on} style={{ all: "unset", cursor: "pointer", border: `2px solid ${on ? x.color : T.line}`, borderRadius: 14, padding: 14, background: on ? tint(x.color, "10") : "#fff", display: "grid", gap: 8 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ width: 32, height: 32, borderRadius: 9, background: tint(x.color, "22"), display: "grid", placeItems: "center" }}><I size={17} color={x.color} aria-hidden="true" /></span>
                  <strong style={{ fontSize: 14, color: T.ink, lineHeight: 1.25, flex: 1 }}>{x.name}</strong>
                  <span title={need ? "Order by fit to the need" : "Order from easiest to hardest to get"} style={{ fontSize: 11, fontWeight: 800, color: T.muted }}>{rank + 1}</span>
                </span>
                <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <ScoreRing value={s} color={fg} size={60} />
                  <Pill color={fg} bg={bg}>{v}</Pill>
                </span>
                <span style={{ fontSize: 12, color: T.muted }}>{x.who}</span>
                <span style={{ fontSize: 12, color: T.body }}><span style={{ fontWeight: 700, color: CONF_COLOR[conf] }}>{conf} confidence</span> · checked {checked}</span>
                {blocker && <span style={{ fontSize: 12, color: T.ink, borderTop: `1px solid ${T.line}`, paddingTop: 6 }}><strong>Blocker:</strong> {blocker[0].toLowerCase()} ({blocker[2]})</span>}
              </button>
            );
          })}
        </div>
      </Card>
      {(!mod || mod.id === "finance") && <FundabilityEvidence />}
      {(!mod || mod.id === "finance") && <FundingCases need={need} />}
      {f && (() => {
        const s = scoreOf(f); const [v, fg, bg] = VERDICT(s);
        return (
          <>
            <Banner title={`${f.name}: ${v.toLowerCase()} (${s} of 100)`} sub={`${f.what}. Typical funders: ${f.who}.`} color={f.color} />
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.6fr) minmax(260px, 1fr)", gap: 16, alignItems: "start" }}>
              <Card title="What funders check" aside="Our position against each requirement">
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead><tr>{["Check", "Funders want", "Where we are", "Owner", "Result"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
                    <tbody>{f.checks.map(([c, need, now, st, own]) => { const [I, col, label] = MARK[st]; return (
                      <tr key={c} style={{ background: mod && own === mod.id ? tint(mod.color, "12") : "transparent" }}><td style={{ ...td, fontWeight: 600, color: T.ink }}>{c}</td><td style={td}>{need}</td><td style={td}>{now}</td><td style={td}><ModuleTag module={moduleById(own)} /></td>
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
  ["Company registration (CIPC)", "Legal and registration", "met", "V2", "Current", "all", "legal"],
  ["Central Supplier Database (CSD)", "Legal and registration", "met", "V2", "Current", "all", "finance"],
  ["Tax compliance status (SARS)", "Legal and registration", "met", "V2", "Expires 14 Mar 2027", "all", "finance"],
  ["Bank confirmation letter", "Financial", "met", "V2", "Issued Nov 2026", "all", "finance"],
  ["Audited financial statements", "Financial", "met", "V1", "FY2026 signed", "major", "finance"],
  ["B-BBEE certificate", "Transformation", "met", "V1", "Level 3, expires 30 Jun 2027", "all", "esg"],
  ["COIDA letter of good standing", "Safety and people", "no", "V0", "Expired 30 Nov 2026", "all", "people"],
  ["Safety file and SHE policy (MHSA)", "Safety and people", "met", "V1", "Reviewed Sep 2026", "mining", "safety"],
  ["ISO 45001 safety management", "Safety and people", "no", "V0", "Not certified", "major", "safety"],
  ["ISO 9001 quality management", "Quality", "partly", "V0", "Gap assessment done", "major", "production"],
  ["Environmental management plan or ISO 14001", "Environment and ESG", "partly", "V1", "EMPr approved; no ISO 14001", "mining", "esg"],
  ["ESG and sustainability policy", "Environment and ESG", "met", "V0", "Self-declared", "major", "esg"],
  ["Public liability insurance", "Insurance", "met", "V1", "Expires 31 Jan 2027", "all", "finance"],
  ["POPIA compliance", "Governance", "met", "V1", "Information officer registered", "all", "it"],
  ["Anti-bribery and code of conduct", "Governance", "met", "V0", "Self-declared", "major", "legal"],
  ["Customer references", "Track record", "partly", "V3", "One reference; two needed", "major", "commercial"],
];
const TIERS = [
  { id: "all", name: "Registered vendor", detail: "What every corporate checks before a first order" },
  { id: "mining", name: "Mining contractor", detail: "Adds mine safety and environmental requirements" },
  { id: "major", name: "Preferred supplier to a major", detail: "Adds ISO systems, audited accounts, governance and references" },
];
const LEVEL_SHADE = { V0: "#BDBDBD", V1: "#8FC1BB", V2: "#4E9A91", V3: "#2A8077", V4: "#1B5650" };

// Other SMEs on BIG Marketplace mostly ask one thing: will this supplier deliver? That is the BIG Score supplier rating.
export const SME_ITEMS = [
  ["BIG Score supplier rating", "Rating", "met", "V4", "4.3 of 5 from 11 completed jobs", "commercial"],
  ["On-time delivery on BIG jobs", "Rating", "met", "V4", "10 of 11 jobs on time", "production"],
  ["Quality and rework", "Rating", "met", "V4", "No rework claims in 12 months", "production"],
  ["Pays its own suppliers on time", "Rating", "partly", "V2", "Average 38 days against 30 promised", "finance"],
  ["Registration and bank details verified", "Trust", "met", "V2", "CIPC and bank letter confirmed at source", "finance"],
  ["Responds to RFQs", "Responsiveness", "partly", "V4", "Median 3 days; buyers on BIG expect 2", "commercial"],
  ["Profile complete: services, capacity, areas served", "Profile", "met", "V1", "Updated Nov 2026", "commercial"],
];
// Government and public entities: the bid pack every organ of state checks.
export const GOV_ITEMS = [
  ["Central Supplier Database (CSD) registration", "Registration", "met", "V2", "Active; bank and directors verified by CSD", "finance"],
  ["Tax compliance status PIN (SARS)", "Registration", "met", "V2", "Compliant; expires 14 Mar 2027", "finance"],
  ["B-BBEE: SANAS-accredited certificate", "Preference points", "met", "V2", "Level 3. Turnover is above R50m, so a sworn affidavit does not apply", "esg"],
  ["Standard bidding documents ready (SBD 1, SBD 4, SBD 6.1)", "Bid pack", "partly", "V1", "Templates filled; directors' declarations of interest to sign", "legal"],
  ["COIDA letter of good standing", "Compliance", "no", "V0", "Expired 30 Nov 2026", "people"],
  ["Municipal rates and taxes clearance", "Compliance", "no", "V0", "Needed for municipal tenders; not obtained", "finance"],
  ["CIDB grading (construction works only)", "Sector registration", "no", "V0", "Needed for road and earthworks tenders in the growth plan", "legal"],
  ["Audited financial statements, 3 years", "Financial", "met", "V1", "FY2024 to FY2026", "finance"],
  ["Public liability insurance", "Financial", "met", "V1", "Expires 31 Jan 2027", "finance"],
  ["Past public-sector work and references", "Track record", "partly", "V1", "One municipal subcontract; no direct award yet", "commercial"],
];
const AUDIENCES = [
  { id: "corporate", name: "Corporate buyers", asks: "Is this supplier compliant, safe and low risk for us?", color: "#2F7A8C" },
  { id: "gov", name: "Government and public entities", asks: "Is the bid pack complete, and which preference points can we evidence?", color: "#5E5A8C" },
  { id: "sme", name: "SMEs on BIG Marketplace", asks: "Will this supplier deliver, on time and as promised?", color: "#B0683A" },
];
const scoreRows = (rows) => Math.round((rows.reduce((n, r) => n + (r[2] === "met" ? 1 : r[2] === "partly" ? 0.5 : 0), 0) / rows.length) * 100);

// How each requirement counts for the profile: Required (a gap can stop the buyer), Scored (adds or loses points), Optional.
const KIND = {
  "ISO 45001 safety management": "Scored", "ISO 9001 quality management": "Scored", "ESG and sustainability policy": "Optional", "Customer references": "Scored",
  "Environmental management plan or ISO 14001": "Scored", "Pays its own suppliers on time": "Scored", "Responds to RFQs": "Scored", "Quality and rework": "Scored",
  "Past public-sector work and references": "Scored", "Municipal rates and taxes clearance": "Required for municipal tenders", "CIDB grading (construction works only)": "Required for construction tenders",
};
const kindOf = (r) => KIND[r[0]] || "Required";
// Gap: [due, next action]. The owner is the function on the requirement.
const NEXT = {
  "COIDA letter of good standing": ["18 Dec", "Renew the letter of good standing with the Compensation Fund"],
  "ISO 45001 safety management": ["Jun 2027", "Gap assessment, then a certification audit"],
  "ISO 9001 quality management": ["Mar 2027", "Close the six gaps from the assessment"],
  "Environmental management plan or ISO 14001": ["Sep 2027", "Decide whether to certify to ISO 14001"],
  "Customer references": ["31 Jan", "Ask Sable Coal for a reference from the Pit 5 trial"],
  "Pays its own suppliers on time": ["31 Jan", "Bring supplier payments back to 30 days"],
  "Responds to RFQs": ["Ongoing", "Reply to every request for quotation within 2 days"],
  "Standard bidding documents ready (SBD 1, SBD 4, SBD 6.1)": ["15 Dec", "Directors sign the SBD 4 declarations of interest"],
  "Municipal rates and taxes clearance": ["15 Jan", "Ask Emalahleni municipality for a clearance certificate"],
  "CIDB grading (construction works only)": ["31 Jan", "Apply for a CIDB grading in civil engineering"],
  "Past public-sector work and references": ["Mar 2027", "Get a reference from the municipal subcontract"],
};

// A government tender, read by AI from its document and confirmed by a person. The tender sets its own scheme and specific goals.
const TENDER = {
  id: "NDM/2027/04", buyer: "Nkangala District Municipality", title: "Rehabilitation of a gravel access road", value: "About R18m", closes: "29 Jan 2027", scheme: "80/20",
  doc: "NDM-2027-04 tender document, 46 pages",
  // [goal, points, our evidence, status: met | pending | no]
  goals: [
    ["At least 51% black-owned", 10, "B-BBEE certificate: checked in My Documents", "met"],
    ["At least 30% women-owned", 4, "Share register shows 18% women ownership", "no"],
    ["Exempted micro or qualifying small enterprise", 3, "Turnover above R50m, so not an EME or QSE", "no"],
    ["Business located in the Nkangala district", 3, "Proof of address uploaded, not yet checked", "pending"],
  ],
  // [returnable, status, note, mandatory]
  returnables: [
    ["CSD registration", "met", "Active", true], ["Tax compliance status PIN", "met", "Expires 14 Mar 2027", true],
    ["SBD 1, SBD 4 and SBD 6.1", "partly", "SBD 4 declarations to sign", true], ["CIDB grading 4CE or higher", "no", "No CIDB grading", true],
    ["Municipal rates and taxes clearance", "no", "Not obtained", true], ["Compulsory briefing, 14 Jan 2027", "partly", "Not yet attended", true],
    ["COIDA letter of good standing", "no", "Expired 30 Nov 2026", true], ["Priced bill of quantities", "partly", "Commercial to prepare", true],
  ],
};

function TenderCheck({ color }) {
  const [confirmed, setConfirmed] = useState(false);
  const pc = usePartnerCover();
  const t = { ...TENDER, returnables: TENDER.returnables.map((x) => (x[1] !== "met" && partnerRule(x[0])[0] !== "each" && pc.covers(x[0], TENDER.id) ? [x[0], "met", `Met through the partnership with ${pc.partner.name}`, x[3]] : x)) };
  const met = t.goals.filter((g) => g[3] === "met").reduce((n, g) => n + g[1], 0);
  const pending = t.goals.filter((g) => g[3] === "pending").reduce((n, g) => n + g[1], 0);
  const max = t.goals.reduce((n, g) => n + g[1], 0);
  const blocking = t.returnables.filter((r) => r[3] && r[1] === "no");
  return (
    <Card title={`Tender check: ${t.title}`} aside={`${t.buyer}, ${t.id}. Closes ${t.closes}.`} accent={color}>
      <div style={{ fontSize: 12, color: T.ink, background: confirmed ? T.goodSoft : T.warnSoft, borderRadius: 8, padding: "8px 10px", marginBottom: 12, display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <span>{confirmed ? "Scheme, specific goals and returnables confirmed by you." : `AI read the scheme, specific goals and returnables from the ${t.doc}. A person confirms them before they are used.`}</span>
        {!confirmed && <button onClick={() => setConfirmed(true)} style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: "3px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Confirm extraction</button>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10, marginBottom: 12 }}>
        {[["Scheme", `${t.scheme}: 80 points for price, 20 for specific goals (${t.value}, under R50m)`], ["Goals we can evidence", `${met} of ${max} points; ${pending} more once checked`], ["Price points", "Not estimated: they depend on the lowest acceptable bid"], ["Eligible to bid?", blocking.length ? `Not yet: ${blocking.length} mandatory returnables missing` : "Yes"]].map(([h, v], i) => (
          <div key={h} style={{ background: "#fff", border: `1px solid ${T.line}`, borderLeft: `4px solid ${i === 3 && blocking.length ? T.bad : color}`, borderRadius: 10, padding: "8px 10px" }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: i === 3 && blocking.length ? T.bad : color }}>{h}</div><div style={{ fontSize: 12, color: T.body, marginTop: 2, lineHeight: 1.45 }}>{v}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 800, color: T.ink, marginBottom: 6 }}>Specific goals in this tender</div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["Goal", "Points", "Our evidence"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{t.goals.map(([g, p, ev, st]) => (
              <tr key={g}><td style={{ ...td, color: T.ink, fontWeight: 600 }}>{g}</td><td style={{ ...td, fontWeight: 800, color: st === "met" ? T.good : st === "pending" ? T.warn : T.muted }}>{st === "met" ? p : st === "pending" ? `${p} pending` : `0 of ${p}`}</td><td style={{ ...td, fontSize: 12 }}>{ev}</td></tr>
            ))}</tbody>
          </table>
        </div>
        <div>
          <div style={{ fontSize: 13, fontWeight: 800, color: T.ink, marginBottom: 6 }}>Returnables, mandatory first</div>
          {t.returnables.map(([r, st, note]) => { const [I, col, label] = MARK[st]; return (
            <div key={r} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}>
              <span><strong style={{ color: T.ink, fontWeight: 600 }}>{r}</strong><span style={{ display: "block", fontSize: 11, color: T.muted }}>{note}</span></span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: col, fontWeight: 700, fontSize: 12, whiteSpace: "nowrap" }}><I size={15} aria-hidden="true" />{label}</span>
            </div>
          ); })}
        </div>
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 10 }}>Each tender sets its own scheme and goals, so this check is for this tender only. It is separate from the general readiness score above.</div>
    </Card>
  );
}

function GapList({ rows, color, partnerRoute }) {
  const [tasks, setTasks] = useSession("passport:gapTasks", {});
  const [partnerOpen, setPartnerOpen] = useState(false);
  const gaps = rows.filter((r) => r[2] !== "met").sort((a, b) => (kindOf(a) === "Required" ? 0 : 1) - (kindOf(b) === "Required" ? 0 : 1));
  if (!gaps.length) return <Card title="Gaps"><div style={{ fontSize: 13, color: T.good, fontWeight: 700 }}>Nothing outstanding for this profile.</div></Card>;
  return (
    <>
    <Card title="Gaps to close, mandatory first" aside={partnerRoute ? "Close each gap yourselves, or with a partner where that is allowed" : "Each gap has an owner, a date and one next step"}>
      <div style={{ display: "grid", gap: 8 }}>
        {gaps.map((r) => { const kind = kindOf(r); const [due, step] = NEXT[r[0]] || ["Set a date", "Agree the next step"]; const owner = r[r.length - 1]; return (
          <div key={r[0]} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 10, alignItems: "center", border: `1px solid ${T.line}`, borderLeft: `4px solid ${kind === "Required" ? T.bad : color}`, borderRadius: 10, padding: "8px 10px" }}>
            <div>
              <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}><strong style={{ fontSize: 13, color: T.ink }}>{r[0]}</strong><Pill color={kind === "Required" ? T.bad : T.body} bg={kind === "Required" ? T.badSoft : "#F2F2F2"}>{kind === "Required" ? "Mandatory" : kind}</Pill></div>
              <div style={{ fontSize: 12, color: T.body, marginTop: 2 }}>{r[4]}</div>
              <div style={{ fontSize: 12, color: T.muted, marginTop: 2, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><ModuleTag module={moduleById(owner)} /> Due {due}. Next: {step}</div>
              {partnerRoute && (() => { const [k, why] = partnerRule(r[0]); const [lab, fg, bg] = RULE_LABEL[k]; return (
                <div style={{ fontSize: 12, marginTop: 4, display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                  <Pill color={fg} bg={bg}>{lab}</Pill><span style={{ color: T.body }}>{why}</span>
                  {k !== "each" && <button onClick={() => setPartnerOpen(true)} style={{ border: `1px solid ${fg}`, background: "#fff", color: fg, borderRadius: 8, padding: "3px 9px", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Or close it with a partner</button>}
                </div>
              ); })()}
            </div>
            {tasks[r[0]] ? <Pill color={T.good} bg={T.goodSoft}>Task created</Pill> : <button onClick={() => setTasks({ ...tasks, [r[0]]: true })} style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: "5px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap" }}>Create task</button>}
          </div>
        ); })}
      </div>
      {partnerRoute && <div style={{ fontSize: 12, color: T.muted, marginTop: 10 }}>Too small to close every gap alone? Some gaps can be closed by partnering with a company that has what is missing. <button onClick={() => setPartnerOpen(!partnerOpen)} style={{ border: "none", background: "none", color: T.brand, fontWeight: 700, cursor: "pointer", padding: 0, fontFamily: "inherit", fontSize: 12 }}>{partnerOpen ? "Hide the partner route" : "See the partner route"}</button></div>}
    </Card>
    {partnerRoute && partnerOpen && <PartnerGuidance rows={rows} />}
    {partnerRoute && partnerOpen && <PartnerRoute rows={rows} gaps={gaps.map((g) => g[0])} onClose={() => setPartnerOpen(false)} />}
    </>
  );
}

// Where each requirement fills in from: the Universal Profile, Documents or BIG Marketplace ratings.
const SOURCE_OF = (name) => (/CIPC|CSD|Tax|B-BBEE|COIDA|CIDB|rates and taxes|registration and bank|Registration and bank/i.test(name) ? "Universal Profile: legal and compliance"
  : /Bank confirmation|Audited|insurance/i.test(name) ? "Universal Profile: financial overview, with the file in My Documents"
  : /ISO|Safety file|Environmental|ESG|POPIA|Anti-bribery|code of conduct|bidding documents/i.test(name) ? "My Documents (policies and certificates)"
  : /BIG Score|On-time|Quality and rework|Pays its own|Responds/i.test(name) ? "BIG Marketplace ratings"
  : /Profile complete/i.test(name) ? "Universal Profile: products and services"
  : /reference|Past public/i.test(name) ? "My Documents (reference letters)" : "Entered here");
function RequirementTable({ rows, color, mod }) {
  const groups = [...new Set(rows.map((r) => r[1]))];
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{["Requirement", "Counts as", "Owner", "Status", "Evidence", "Expiry or note", "Fills in from"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
        <tbody>{groups.map((g) => (
          <React.Fragment key={g}>
            <tr><td colSpan={7} style={{ padding: "10px 10px 4px", fontSize: 12, fontWeight: 800, color }}>{g}</td></tr>
            {rows.filter((r) => r[1] === g).map((r) => { const [I, col, label] = MARK[r[2]]; const warn = /Expired|not obtained/.test(r[4]); return (
              <tr key={r[0]} style={{ background: mod && r[r.length - 1] === mod.id ? tint(mod.color, "12") : "transparent" }}>
                <td style={{ ...td, color: T.ink, fontWeight: 600 }}>{r[0]}</td>
                <td style={{ ...td, fontSize: 12 }}>{kindOf(r) === "Required" ? "Mandatory" : kindOf(r)}</td>
                <td style={td}><ModuleTag module={moduleById(r[r.length - 1])} /></td>
                <td style={td}><span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: col, fontWeight: 700, fontSize: 12, whiteSpace: "nowrap" }}><I size={16} aria-hidden="true" />{label}</span></td>
                <td style={td}><span style={{ fontSize: 11, fontWeight: 700, color: "#fff", background: LEVEL_SHADE[r[3]], borderRadius: 6, padding: "2px 7px" }}>{r[3]}</span></td>
                <td style={{ ...td, color: warn ? T.bad : T.body, fontWeight: warn ? 700 : 400 }}>{r[4]}</td>
                <td style={{ ...td, fontSize: 11, color: T.muted }}>{SOURCE_OF(r[0])}</td>
              </tr>
            ); })}
          </React.Fragment>
        ))}</tbody>
      </table>
    </div>
  );
}

export function PassportPage({ mod }) {
  const [aud, setAud] = useState("corporate");
  const [tier, setTier] = useState("major");
  const [showAll, setShowAll] = useState(false);
  const order = ["all", "mining", "major"];
  const corpRows = PASSPORT.filter((r) => order.indexOf(r[5]) <= order.indexOf(tier));
  const rowsFor = (id) => (id === "corporate" ? corpRows : id === "sme" ? SME_ITEMS : GOV_ITEMS);
  const A = AUDIENCES.find((a) => a.id === aud);
  const rows = rowsFor(aud);
  const score = scoreRows(rows);
  const mandatory = rows.filter((r) => r[2] !== "met" && kindOf(r) === "Required").length;
  const verdict = mandatory ? "Not ready yet" : score >= 90 ? "Ready" : "Nearly ready";
  const ownerOf = (r) => r[r.length - 1];
  const owned = mod ? [["Corporate buyers", PASSPORT], ["Government", GOV_ITEMS], ["SMEs on BIG", SME_ITEMS]].flatMap(([where, list]) => list.filter((r) => ownerOf(r) === mod.id).map((r) => ({ where, item: r[0], now: r[4], status: r[2] }))) : [];
  return (
    <div style={{ display: "grid", gap: 16 }}>
      {mod && (owned.length ? <OwnedBy mod={mod} rows={owned} title={`What ${mod.label} owns in the supplier passport`} intro={`These passport items are ${mod.label}'s to keep current, across all three kinds of buyer.`} />
        : <Card title={`${mod.label} and the supplier passport`} accent={mod.color}><div style={{ fontSize: 13, color: T.body }}>{mod.label} owns no passport items directly. Its numbers still feed the BIG Score supplier rating that other SMEs see.</div></Card>)}
      <div role="radiogroup" aria-label="Who is buying" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
        {AUDIENCES.map((a) => {
          const list = a.id === "corporate" ? corpRows : rowsFor(a.id);
          const sc = scoreRows(list); const mg = list.filter((r) => r[2] !== "met" && kindOf(r) === "Required").length; const on = a.id === aud;
          return (
            <button key={a.id} role="radio" aria-checked={on} onClick={() => setAud(a.id)} style={{ all: "unset", cursor: "pointer", borderRadius: 14, padding: 14, background: on ? a.color : "#fff", color: on ? "#fff" : T.ink, border: `2px solid ${a.color}`, display: "grid", gap: 6 }}>
              <span style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                <strong style={{ fontSize: 15 }}>{a.name}</strong>
                <span style={{ fontSize: 26, fontWeight: 800 }}>{sc}</span>
              </span>
              <span style={{ fontSize: 12, opacity: 0.85 }}>{a.asks}</span>
              <span style={{ fontSize: 12, fontWeight: 700, color: on ? "#fff" : mg ? T.bad : T.good }}>{mg ? `${mg} mandatory ${mg === 1 ? "gap" : "gaps"}` : "No mandatory gaps"}</span>
            </button>
          );
        })}
      </div>
      {aud === "corporate" && (
        <div role="radiogroup" aria-label="Buyer profile" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
          {TIERS.map((t) => {
            const r = PASSPORT.filter((x) => order.indexOf(x[5]) <= order.indexOf(t.id));
            const sc = scoreRows(r); const on = t.id === tier;
            return (
              <button key={t.id} role="radio" aria-checked={on} onClick={() => setTier(t.id)} style={{ all: "unset", cursor: "pointer", border: `2px solid ${on ? A.color : T.line}`, background: "#fff", borderRadius: 12, padding: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><strong style={{ fontSize: 14, color: T.ink }}>{t.name}</strong><span style={{ fontSize: 20, fontWeight: 800, color: sc >= 90 ? T.good : sc >= 70 ? T.warn : T.bad }}>{sc}</span></div>
                <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>{t.detail}</div>
              </button>
            );
          })}
        </div>
      )}
      <section style={{ background: `linear-gradient(120deg, ${T.shale}, ${A.color})`, color: "#fff", borderRadius: 16, padding: 18, display: "grid", gridTemplateColumns: "auto minmax(0, 1fr) auto", gap: 18, alignItems: "center" }}>
        <span style={{ width: 52, height: 52, borderRadius: 14, background: "rgba(255,255,255,0.14)", display: "grid", placeItems: "center" }}><BadgeCheck size={28} color="#fff" aria-hidden="true" /></span>
        <div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>{verdict}{aud === "corporate" ? ` as a ${TIERS.find((t) => t.id === tier).name.toLowerCase()}` : ""}</div>
          <div style={{ fontSize: 13, color: "rgba(255,255,255,0.88)", marginTop: 4 }}>{mandatory ? `${mandatory} mandatory ${mandatory === 1 ? "gap" : "gaps"} first, then ${rows.filter((r) => r[2] !== "met").length - mandatory} scored or optional.` : `${rows.filter((r) => r[2] !== "met").length} scored or optional items to improve.`} This is passport readiness: it is not the match strength in My Matches, and not the buyer's own approval.</div>
        </div>
        <div style={{ textAlign: "center" }}><div style={{ fontSize: 36, fontWeight: 800 }}>{score}</div><div style={{ fontSize: 12, color: "rgba(255,255,255,0.8)" }}>readiness</div></div>
      </section>
      {aud === "gov" && <TenderCheck color={A.color} />}
      <GapList key={aud + tier} rows={rows} color={A.color} partnerRoute={aud !== "sme"} />
      <div style={{ display: "grid", gap: 8 }}>
        <button onClick={() => setShowAll(!showAll)} aria-expanded={showAll} style={{ justifySelf: "start", border: `1px solid ${T.line}`, background: "#fff", borderRadius: 999, padding: "6px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", color: T.ink }}>
          {showAll ? "Hide" : "Show"} all {rows.length} requirements and their evidence
        </button>
        {showAll && <Card title={`What ${A.name.toLowerCase()} check`} aside="Evidence from V0 (self-declared) to V4 (performance-backed)"><RequirementTable rows={rows} color={A.color} mod={mod} /></Card>}
      </div>
      <div style={{ fontSize: 12, color: T.muted }}>{aud === "sme" ? "The supplier rating comes from completed jobs on BIG Marketplace: 11 jobs in the last 12 months." : aud === "gov" ? "The general readiness score and a tender's preference points are separate results." : "Profiles are starting points. A specific buyer's pack or onboarding form can add, drop or tighten requirements."} Evidence lives once in My Documents and is reused across profiles.</div>
      <div style={{ marginTop: 6 }}><OpenMyDocuments label="Upload or update in My Documents" /></div>
    </div>
  );
}

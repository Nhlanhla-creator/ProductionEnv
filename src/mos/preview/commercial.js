/**
 * Commercial workspace (MOS Execute): find work, respond to tenders, manage the contracts that are won.
 * Opportunities use the same stages and Match % as My Matches: Customers. The tender response follows the PRISM
 * tender component: pick the tender, answer price, lead time and local content, and returnables attach from the
 * Universal Profile. Contracts are assessed on how good or onerous their terms are. Sample data.
 */
import React, { useState } from "react";
import { Target, Send, FileCheck, Award, CircleCheck, TriangleAlert, FileText, Clock, MapPin, ShieldCheck, ThumbsUp, ThumbsDown } from "lucide-react";
import { T, Card, Pill, StatCard, Banner, ViewSwitch, PALETTE as P, th, td } from "./ui";
import { useSession } from "./setupEdit";
import { useKpiSource } from "./report";
import { COMMERCIAL_BY } from "./commercialData";
import BidAssistant, { ASSIST } from "./bidAssistant";

const fld = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "7px 9px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: T.ink, width: "100%", boxSizing: "border-box" };
const btn = { display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 9, padding: "6px 11px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const dark = { ...btn, background: T.shale, color: "#fff", border: `1px solid ${T.shale}` };
const grid = (cols) => ({ display: "grid", gridTemplateColumns: cols, gap: 16, alignItems: "start" });

// Same stages as My Matches: Customers.
export const CUSTOMER_STAGES = ["New Match", "Viewed", "Shortlisted", "Contacted", "Application Started", "Applied", "Under Review", "Accepted"];
const STAGE_COLOR = { "New Match": P.slate, Viewed: P.slate, Shortlisted: P.petrol, Contacted: P.petrol, "Application Started": P.teal, Applied: P.violet, "Under Review": P.violet, Accepted: P.sage, Declined: "#9E9E9E", Closed: "#9E9E9E" };

// [id, customer, need, type, value, closes, sales stage, match strength, source, location, term, buyer approval]
const OPPS = [
  ["O-101", "Sable Coal", "Load and haul, Pit 5 full scope", "Tender", "R150m", "15 Dec", "Under Review", 94, "Direct invitation", "Limpopo", "36 months", "Approved vendor"],
  ["O-102", "Inyanga Coal", "Pit 6 extension, new scope", "Tender", "R72m", "18 Dec", "Application Started", 97, "Existing customer", "Mpumalanga", "36 months", "Approved vendor"],
  ["O-103", "Mafube Colliery", "Overburden stripping, east block", "Tender", "R58m", "20 Jan", "Applied", 88, "BIG Marketplace match", "Mpumalanga", "24 months", "Not registered"],
  ["O-104", "Kriel Aggregates", "Drill and blast services", "Quotation", "R19m", "12 Jan", "Contacted", 81, "BIG Marketplace match", "Mpumalanga", "24 months", "Registration pending"],
  ["O-105", "Leeuwpan Mining", "Coal haulage to rail siding", "Tender", "R54m", "Feb", "Shortlisted", 79, "eTenders portal", "Mpumalanga", "36 months", "Not registered"],
  ["O-106", "Msobo Coal", "Rehabilitation and dozing", "Quotation", "R11m", "14 Jan", "Viewed", 72, "BIG Marketplace match", "Mpumalanga", "18 months", "Not registered"],
  ["O-107", "Exxaro Belfast", "Contractor panel: overburden and coal", "Panel", "R58m", "Q1", "New Match", 76, "Supplier development programme", "Mpumalanga", "48 months", "Panel application due"],
  ["O-108", "Glencore Tweefontein", "Supplier development: load and haul", "Panel", "R72m", "Q1", "New Match", 70, "Supplier portal", "Mpumalanga", "36 months", "Portal registration due"],
  ["O-109", "Inyanga Coal", "Weighbridge and stockpile management", "Quotation", "R7m", "–", "Accepted", 92, "Existing customer", "Mpumalanga", "12 months", "Approved vendor"],
  ["O-110", "Kangra Coal", "Load and haul, Savmore", "Tender", "R130m", "Nov", "Declined", 84, "Direct invitation", "Mpumalanga", "36 months", "Approved vendor"],
];
const toOpp = (r) => ({ id: r[0], customer: r[1], need: r[2], type: r[3], value: r[4], closes: r[5], status: r[6], match: r[7], source: r[8], location: r[9], term: r[10], approval: r[11] });

// Tenders we are responding to.
const TENDERS = [
  {
    id: "SBC-T-2026-14", opp: "O-101", title: "Load and haul, Pit 5 full scope", customer: "Sable Coal", value: "R150m over 36 months", closes: "15 Dec 2026", site: "Pit 5, Limpopo", submitted: true,
    price: "R4.2m a month", lead: "21 days to mobilise", local: "68%",
    gonogo: [["We can do the work with our fleet", 4], ["Margin at the rates we need", 3], ["Customer pays on time", 4], ["Fits our strategy (second customer)", 5], ["Chance of winning", 4]],
  },
  {
    id: "INY-T-2026-31", opp: "O-102", title: "Pit 6 extension, new scope", customer: "Inyanga Coal", value: "R72m over 36 months", closes: "18 Dec 2026", site: "Pit 6, Mpumalanga", submitted: false,
    price: "R2.0m a month", lead: "14 days to mobilise", local: "72%",
    gonogo: [["We can do the work with our fleet", 3], ["Margin at the rates we need", 4], ["Customer pays on time", 3], ["Fits our strategy (grow with the customer)", 4], ["Chance of winning", 5]],
  },
  {
    id: "NDM/2027/04", opp: "O-105", title: "Gravel access road rehabilitation, 14 km", customer: "Nkangala District Municipality", value: "About R18m over 6 months", closes: "29 Jan 2027", site: "Nkangala district, Mpumalanga", submitted: false,
    price: "R17.4m", lead: "21 days to mobilise", local: "90%",
    gonogo: [["We can do the work with our fleet", 4], ["Margin at the rates we need", 3], ["Customer pays on time", 2], ["Fits our strategy (first public-sector work)", 4], ["Chance of winning", 3]],
  },
];
// Returnables come from the document vault. [document, vault status, note]
// Status: ok = checked and current; unchecked = uploaded, not yet checked; expired; missing.
const RETURNABLES = [
  ["Tax compliance status (SARS PIN)", "ok", "Checked; expires 14 Mar 2027"], ["B-BBEE certificate, level 3", "ok", "Checked; expires 30 Jun 2027"], ["CSD supplier number", "ok", "MAAA0874412"],
  ["Company registration (CIPC)", "ok", "Checked at source"], ["COIDA letter of good standing", "expired", "Expired 30 Nov 2026: People to renew"], ["Safety file and SHE plan", "ok", "Reviewed Sep 2026"],
  ["Audited financials FY2026", "ok", "Signed"], ["Fleet list and age", "unchecked", "From the asset register; not yet checked"], ["Bank rating letter", "missing", "Finance to ask the bank: 5 working days"],
  ["Mine Health and Safety Act appointments", "ok", "From People"],
];
// Contract assessment: [criterion, weight, what good looks like]
export const CRITERIA = [
  ["Margin at contract rates", 25, "EBITDA margin of 20% or more at the agreed rates"],
  ["Payment terms", 15, "Paid within 30 days of invoice"],
  ["Rate escalation", 15, "Fuel and labour escalate monthly on published indices"],
  ["Penalties and liquidated damages", 15, "Capped, and only for causes we control"],
  ["Volume commitment", 10, "Minimum tonnes or standby paid if the customer stops"],
  ["Termination rights", 10, "Notice of 90 days or more, and fleet costs covered"],
  ["Liability and guarantees", 10, "Liability capped at contract value; guarantee 10% or less"],
];
const CONTRACTS = [
  {
    id: "C-INY-LH", client: "Inyanga Coal", name: "Load and haul, Pit 2", monthly: 35.5, start: "Feb 2024", end: "Jan 2030", notice: "Renewal talks from Jul 2029", next: "Annual rate review 1 Mar 2027", owner: "Lindiwe N.",
    scores: [4, 2, 4, 2, 4, 3, 3],
    notes: ["Paid at 45 days: holds back about R20m of cash.", "Penalty of 2% of the month's invoice for each day below 95% of plan, uncapped, including rain days.", "Diesel escalates monthly on the published price; labour annually."],
  },
  {
    id: "C-INY-DB", client: "Inyanga Coal", name: "Drill and blast, Pit 2", monthly: 4.1, start: "Feb 2024", end: "Jan 2027", notice: "Notice to renew by 31 Dec 2026", next: "Renewal decision due", owner: "Thabo M.",
    scores: [2, 2, 2, 3, 2, 3, 3],
    notes: ["Fixed rate for 3 years with no escalation: explosives up 18% since start.", "No minimum metres; blasting stopped for 9 days in October unpaid.", "Renew only with escalation and a minimum."],
  },
  {
    id: "C-SAB-TR", client: "Sable Coal", name: "Pit 5 trial", monthly: 1.2, start: "Sep 2026", end: "Feb 2027", notice: "Converts if the Pit 5 tender is won", next: "Trial review 20 Jan 2027", owner: "Thabo M.",
    scores: [4, 5, 4, 4, 3, 2, 4],
    notes: ["Paid at 21 days.", "Customer can end the trial with 14 days' notice, so mobilisation costs are at risk."],
  },
  {
    id: "C-INY-WB", client: "Inyanga Coal", name: "Weighbridge and stockpile", monthly: 0.6, start: "Jan 2027", end: "Dec 2027", notice: "–", next: "Mobilise 4 Jan 2027", owner: "Lindiwe N.",
    scores: [5, 3, 4, 4, 4, 4, 4],
    notes: ["Low-risk services contract with a 26% margin."],
  },
];
const scoreOf = (c) => Math.round(CRITERIA.reduce((n, [, w], i) => n + (c.scores[i] / 5) * w, 0));
const verdict = (s) => (s >= 75 ? ["Strong deal", T.good, T.goodSoft] : s >= 55 ? ["Fair", T.warn, T.warnSoft] : ["Onerous", T.bad, T.badSoft]);

// New in My Opportunities (customer and tender matches) and direct enquiries, not yet qualified.
const INBOX = [
  { id: "N-1", customer: "Mafube Colliery", need: "Coal haulage, west block", type: "Tender", value: "R41m", closes: "29 Jan", match: 86, source: "My Opportunities: Tenders", location: "Mpumalanga", term: "24 months", approval: "Not registered" },
  { id: "N-2", customer: "Universal Coal", need: "Rehabilitation dozing, Kangala", type: "Quotation", value: "R9m", closes: "15 Jan", match: 74, source: "My Opportunities: Customers", location: "Mpumalanga", term: "12 months", approval: "Not registered" },
];
/** The commercial lists for the company chosen in Setup: Ocean Blue's, a sample company's, or none yet. */
function useCommercialSet() {
  const reg = useKpiSource().sc.register || "none";
  const c = COMMERCIAL_BY[reg];
  const toInbox = (x) => ({ id: x[0], customer: x[1], need: x[2], type: x[3], value: x[4], closes: x[5], match: x[6], source: x[7], location: x[8], term: x[9], approval: x[10] });
  if (reg === "ob") return { reg, opps: OPPS, inbox: INBOX, tenders: TENDERS };
  return { reg, opps: c ? c.opps : [], inbox: c ? c.inbox.map(toInbox) : [], tenders: c ? [c.tender] : [] };
}

function Opportunities() {
  const set = useCommercialSet();
  return <OpportunitiesFor key={set.reg} set={set} />;
}
function OpportunitiesFor({ set }) {
  const OPPS = set.opps;
  const [opps, setOpps] = useSession(`commercial:opps:${set.reg}`, () => OPPS.map(toOpp));
  const [inbox, setInbox] = useSession(`commercial:inbox:${set.reg}`, set.inbox);
  const [enq, setEnq] = useState(null);
  const [drop, setDrop] = useState(null);
  const [stage, setStage] = useState("all");
  const rows = opps.filter((o) => stage === "all" || o.status === stage);
  const counts = CUSTOMER_STAGES.map((s) => [s, opps.filter((o) => o.status === s).length]);
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", gap: 4, overflowX: "auto", paddingBottom: 2 }}>
        {counts.map(([s, n], i) => (
          <React.Fragment key={s}>
            <button onClick={() => setStage(stage === s ? "all" : s)} aria-pressed={stage === s} style={{ all: "unset", cursor: "pointer", flex: "1 0 96px", background: stage === s ? STAGE_COLOR[s] : "#fff", color: stage === s ? "#fff" : T.ink, border: `1px solid ${T.line}`, borderTop: `4px solid ${STAGE_COLOR[s]}`, borderRadius: 10, padding: "8px 10px" }}>
              <div style={{ fontSize: 20, fontWeight: 800 }}>{n}</div>
              <div style={{ fontSize: 11, fontWeight: 600, color: stage === s ? "#fff" : T.muted }}>{s}</div>
            </button>
            {i < counts.length - 1 && <span style={{ alignSelf: "center", color: T.line }} aria-hidden="true">›</span>}
          </React.Fragment>
        ))}
      </div>
      <Card title="New opportunities to qualify" aside="From My Opportunities and direct enquiries; qualify to add to the list below, or drop with a reason">
        {inbox.length ? inbox.map((o) => (
          <div key={o.id} style={{ display: "grid", gap: 6, padding: "8px 0", borderBottom: `1px solid ${T.line}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 13 }}>
              <span><strong style={{ color: T.ink }}>{o.customer}</strong>: {o.need} · {o.value} · closes {o.closes} <span style={{ color: T.muted }}>· {o.source}{o.match ? ` · ${o.match}% match` : ""}</span></span>
              <span style={{ display: "flex", gap: 6 }}>
                <button onClick={() => { setOpps([{ ...o, id: o.id.replace("N-", "O-"), status: "Shortlisted" }, ...opps]); setInbox(inbox.filter((x) => x.id !== o.id)); }} style={dark}><ThumbsUp size={13} aria-hidden="true" /> Qualify</button>
                <button onClick={() => setDrop({ id: o.id, why: "" })} style={btn}><ThumbsDown size={13} aria-hidden="true" /> Drop</button>
              </span>
            </div>
            {drop?.id === o.id && (
              <div style={{ display: "flex", gap: 6 }}>
                <input aria-label="Why drop it" placeholder="Why, e.g. outside our region" value={drop.why} onChange={(e) => setDrop({ ...drop, why: e.target.value })} style={fld} />
                <button disabled={!drop.why.trim()} onClick={() => { setOpps([...opps, { ...o, id: o.id.replace("N-", "O-"), status: "Declined", approval: `Dropped: ${drop.why.trim()}` }]); setInbox(inbox.filter((x) => x.id !== o.id)); setDrop(null); }} style={drop.why.trim() ? dark : { ...btn, opacity: 0.5 }}>Drop</button>
                <button onClick={() => setDrop(null)} style={btn}>Cancel</button>
              </div>
            )}
          </div>
        )) : <div style={{ fontSize: 13, color: T.muted }}>Nothing new to qualify.</div>}
        <div style={{ marginTop: 10 }}>
          {enq ? (
            <form onSubmit={(e) => { e.preventDefault(); if (enq.customer.trim() && enq.need.trim()) { setInbox([...inbox, { ...enq, id: `N-${inbox.length + 3}`, type: "Quotation", match: null, source: "Direct enquiry", location: "", term: "", approval: "Not registered" }]); setEnq(null); } }} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 6, background: T.cream, borderRadius: 10, padding: 10 }}>
              <input aria-label="Customer" placeholder="Customer" value={enq.customer} onChange={(e) => setEnq({ ...enq, customer: e.target.value })} style={fld} />
              <input aria-label="What they need" placeholder="What they need" value={enq.need} onChange={(e) => setEnq({ ...enq, need: e.target.value })} style={fld} />
              <input aria-label="Estimated value" placeholder="Estimated value" value={enq.value} onChange={(e) => setEnq({ ...enq, value: e.target.value })} style={fld} />
              <input aria-label="Closing" placeholder="Closing" value={enq.closes} onChange={(e) => setEnq({ ...enq, closes: e.target.value })} style={fld} />
              <span style={{ display: "flex", gap: 6 }}><button type="submit" style={dark}>Add</button><button type="button" onClick={() => setEnq(null)} style={btn}>Cancel</button></span>
            </form>
          ) : <button onClick={() => setEnq({ customer: "", need: "", value: "", closes: "" })} style={btn}>Log a direct enquiry</button>}
        </div>
      </Card>
      <Card title="Opportunities" aside="From My Opportunities: Customers and Tenders, tender portals and existing customers. Click a stage to filter.">
        <div style={{ fontSize: 12, color: T.muted, marginBottom: 8 }}>Four different things, kept apart: match strength (how well the need fits us), sales stage (where we are), bid status (in Tender responses) and buyer approval (whether the buyer has registered us).</div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1080 }}>
            <thead><tr>{["Match strength", "Customer", "Product or service required", "Type", "Estimated value", "Term", "Closing", "Source", "Buyer approval", "Sales stage"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{rows.map((o) => (
              <tr key={o.id}>
                <td style={td}><span style={{ display: "inline-grid", placeItems: "center", width: 40, height: 40, borderRadius: 20, border: `3px solid ${o.match >= 85 ? T.good : o.match >= 75 ? P.petrol : T.muted}`, fontSize: 12, fontWeight: 800, color: T.ink }}>{o.match == null ? "–" : `${o.match}%`}</span></td>
                <td style={{ ...td, color: T.ink, fontWeight: 700 }}>{o.customer}<div style={{ fontSize: 11, color: T.muted, fontWeight: 400 }}>{o.location}</div></td>
                <td style={td}>{o.need}</td>
                <td style={td}><Pill>{o.type}</Pill></td>
                <td style={{ ...td, fontWeight: 700, whiteSpace: "nowrap" }}>{o.value}</td>
                <td style={{ ...td, whiteSpace: "nowrap" }}>{o.term}</td>
                <td style={{ ...td, whiteSpace: "nowrap" }}>{o.closes}</td>
                <td style={{ ...td, fontSize: 12 }}>{o.source}</td>
                <td style={{ ...td, fontSize: 12, color: /^Approved/.test(o.approval) ? T.good : T.body, fontWeight: /^Approved/.test(o.approval) ? 700 : 400 }}>{o.approval}</td>
                <td style={td}>
                  <select aria-label={`Status of ${o.customer}`} value={o.status} onChange={(e) => setOpps(opps.map((x) => (x.id === o.id ? { ...x, status: e.target.value } : x)))} style={{ ...fld, width: "auto", padding: "4px 6px", borderLeft: `4px solid ${STAGE_COLOR[o.status]}` }}>
                    {[...CUSTOMER_STAGES, "Declined", "Closed"].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function TenderResponse() {
  const set = useCommercialSet();
  if (!set.tenders.length) return <Card title="Tender responses"><div style={{ fontSize: 13, color: T.muted }}>No tenders being responded to yet. Qualify a tender under Opportunities to start a response.</div></Card>;
  return <TenderResponseFor key={set.reg} reg={set.reg} list={set.tenders} />;
}
function TenderResponseFor({ reg, list }) {
  const [tenders, setTenders] = useSession(`commercial:tenders:${reg}`, list);
  const [pick, setPick] = useState((list.find((x) => ASSIST[x.id]) || list[1] || list[0]).id);
  const t = tenders.find((x) => x.id === pick) || tenders[0];
  const set = (patch) => setTenders(tenders.map((x) => (x.id === t.id ? { ...x, ...patch } : x)));
  const go = Math.round((t.gonogo.reduce((n, g) => n + g[1], 0) / (t.gonogo.length * 5)) * 100);
  const missing = RETURNABLES.filter((r) => r[1] !== "ok");
  const [confirmed, setConfirmed] = useState(false);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap", background: "#fff", border: `1px solid ${T.line}`, borderRadius: 14, padding: "14px 16px" }}>
        <label style={{ flex: "1 1 360px", fontSize: 12, fontWeight: 700, color: T.muted }}>Tender we are responding to
          <select value={pick} onChange={(e) => setPick(e.target.value)} style={{ ...fld, marginTop: 4, fontWeight: 700, border: `1.5px solid ${T.shale}` }}>
            {tenders.map((x) => <option key={x.id} value={x.id}>{x.id}: {x.title} ({x.customer}, closes {x.closes})</option>)}
          </select>
        </label>
        <div style={{ display: "flex", gap: 14, fontSize: 13, color: T.body, flexWrap: "wrap" }}>
          <span style={{ display: "inline-flex", gap: 5, alignItems: "center" }}><MapPin size={14} aria-hidden="true" /> {t.site}</span>
          <span style={{ display: "inline-flex", gap: 5, alignItems: "center" }}><Clock size={14} aria-hidden="true" /> Closes {t.closes}</span>
          <strong style={{ color: T.ink }}>{t.value}</strong>
        </div>
      </div>
      <div style={grid("minmax(0, 1.2fr) minmax(0, 1fr)")}>
        <div style={{ display: "grid", gap: 16 }}>
          <Card title="Go or no-go" aside="Decide before spending time on the bid">
            {t.gonogo.map(([q, v], i) => (
              <div key={q} style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "center", padding: "5px 0", fontSize: 13 }}>
                <span style={{ color: T.body }}>{q}</span>
                <span style={{ display: "flex", gap: 3 }}>{[1, 2, 3, 4, 5].map((n) => <button key={n} aria-label={`${q}: ${n} of 5`} onClick={() => set({ gonogo: t.gonogo.map((g, j) => (j === i ? [g[0], n] : g)) })} style={{ width: 22, height: 22, borderRadius: 6, border: `1px solid ${T.line}`, background: n <= v ? P.teal : "#fff", cursor: "pointer" }} />)}</span>
              </div>
            ))}
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8, padding: "8px 10px", borderRadius: 10, background: go >= 70 ? T.goodSoft : go >= 50 ? T.warnSoft : T.badSoft }}>
              {go >= 50 ? <ThumbsUp size={16} color={go >= 70 ? T.good : T.warn} aria-hidden="true" /> : <ThumbsDown size={16} color={T.bad} aria-hidden="true" />}
              <strong style={{ color: T.ink, fontSize: 13 }}>{go}%: {go >= 70 ? "Go" : go >= 50 ? "Go, with the risks priced in" : "No-go"}</strong>
            </div>
          </Card>
          <Card title="Our bid" aside={t.submitted ? "Submitted" : "Draft"}>
            {t.submitted ? (
              <div style={{ background: T.goodSoft, borderRadius: 10, padding: 14, color: T.ink, fontSize: 13 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 800 }}><CircleCheck size={18} color={T.good} aria-hidden="true" /> Bid submitted to {t.customer} (by us, on their portal or by hand)</div>
                <div style={{ marginTop: 6 }}>Price <strong>{t.price}</strong>, mobilisation <strong>{t.lead}</strong>, local content <strong>{t.local}</strong>.</div>
                <div style={{ marginTop: 4, color: T.muted }}>Status: Under Review, technical evaluation.</div>
              </div>
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                <div style={grid("1fr 1fr 1fr")}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: T.ink }}>Price, excl. VAT<input value={t.price} onChange={(e) => set({ price: e.target.value })} style={{ ...fld, marginTop: 4 }} /></label>
                  <label style={{ fontSize: 12, fontWeight: 700, color: T.ink }}>Mobilisation time<input value={t.lead} onChange={(e) => set({ lead: e.target.value })} style={{ ...fld, marginTop: 4 }} /></label>
                  <label style={{ fontSize: 12, fontWeight: 700, color: T.ink }}>Local content<input value={t.local} onChange={(e) => set({ local: e.target.value })} style={{ ...fld, marginTop: 4 }} /></label>
                </div>
                <div style={{ fontSize: 12, color: T.muted }}>Price check: at R2.0m a month and our cost of R1.62m, the margin is 19%, just below the 20% the business needs.</div>
                <button style={{ ...dark, justifyContent: "center", padding: "9px 12px", opacity: missing.some((m) => ["missing", "expired"].includes(m[1])) ? 0.6 : 1 }} onClick={() => set({ submitted: true })}><Send size={14} aria-hidden="true" /> Mark as submitted with the profile pack</button>
                {missing.some((m) => ["missing", "expired"].includes(m[1])) && <div style={{ fontSize: 12, color: T.bad }}>{missing.filter((m) => ["missing", "expired"].includes(m[1])).length} required returnables are missing or expired. You can still submit, but the bid may be disqualified.</div>}
              </div>
            )}
          </Card>
        </div>
        <Card title="Returnables" aside="Checked against My Documents">
          <div style={{ fontSize: 12, color: T.ink, background: confirmed ? T.goodSoft : T.warnSoft, borderRadius: 8, padding: "8px 10px", marginBottom: 8, display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
            <span>{confirmed ? "List confirmed by you. It now drives the bid checks." : "AI read this list from the tender document. A person confirms it before it drives the bid checks."}</span>
            {!confirmed && <button style={{ ...btn, padding: "3px 9px" }} onClick={() => setConfirmed(true)}>Confirm list</button>}
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            {RETURNABLES.map(([d, st, note]) => (
              <div key={d} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", border: `1px solid ${T.line}`, borderRadius: 8, padding: "7px 10px", fontSize: 13 }}>
                <span style={{ display: "flex", gap: 8, alignItems: "center" }}><FileText size={14} color={T.muted} aria-hidden="true" /><span><strong style={{ color: T.ink, fontWeight: 600 }}>{d}</strong><span style={{ display: "block", fontSize: 11, color: T.muted }}>{note}</span></span></span>
                {st === "ok" ? <Pill color={T.good} bg={T.goodSoft}>Checked</Pill> : st === "unchecked" ? <Pill color={T.warn} bg={T.warnSoft}>Not checked</Pill> : st === "expired" ? <Pill color={T.bad} bg={T.badSoft}>Expired</Pill> : <Pill color={T.bad} bg={T.badSoft}>Missing</Pill>}
              </div>
            ))}
          </div>
          <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Each document lives once in My Documents and attaches to every bid that needs it. Renew it there and every bid picks it up.</div>
        </Card>
      </div>
      {ASSIST[t.id] ? <BidAssistant key={t.id} tenderId={t.id} /> : <Card title="Bid assistant" aside="Growth Suite plan"><div style={{ fontSize: 13, color: T.muted }}>Estimated points and AI drafting start once this tender's pack has been read. Open Nkangala District Municipality's road tender (NDM/2027/04) to see the sample.</div></Card>}
    </div>
  );
}

function Contracts() {
  const [pick, setPick] = useState(CONTRACTS[0].id);
  const c = CONTRACTS.find((x) => x.id === pick);
  const s = scoreOf(c); const [v, fg, bg] = verdict(s);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Card title="Contract register" aside="Select a contract to see its assessment">
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["Contract", "Customer", "Per month", "Runs", "Next key date", "Owner", "Assessment"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{CONTRACTS.map((x) => { const sc = scoreOf(x); const [vv, f, b] = verdict(sc); return (
              <tr key={x.id} onClick={() => setPick(x.id)} style={{ cursor: "pointer", background: x.id === pick ? T.cream : "transparent" }}>
                <td style={{ ...td, color: T.ink, fontWeight: 700 }}>{x.name}<div style={{ fontSize: 11, color: T.muted, fontWeight: 400 }}>{x.id}</div></td>
                <td style={td}>{x.client}</td>
                <td style={{ ...td, fontWeight: 700 }}>R{x.monthly}m</td>
                <td style={{ ...td, whiteSpace: "nowrap" }}>{x.start} to {x.end}</td>
                <td style={{ ...td, fontSize: 12 }}>{x.next}<div style={{ color: T.muted }}>{x.notice}</div></td>
                <td style={td}>{x.owner}</td>
                <td style={td}><Pill color={f} bg={b}>{vv}, {sc}</Pill></td>
              </tr>
            ); })}</tbody>
          </table>
        </div>
      </Card>
      <div style={grid("minmax(0, 1.3fr) minmax(0, 1fr)")}>
        <Card title={`Assessment: ${c.name}`} aside="How good are the terms? Each scored out of 5, weighted">
          {CRITERIA.map(([k, w, good], i) => (
            <div key={k} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 120px 44px", gap: 10, alignItems: "center", padding: "6px 0", borderBottom: `1px solid ${T.line}` }}>
              <div><strong style={{ fontSize: 13, color: T.ink }}>{k}</strong> <span style={{ fontSize: 11, color: T.muted }}>weight {w}</span><div style={{ fontSize: 11, color: T.muted }}>Good: {good}</div></div>
              <div style={{ height: 8, background: "#EEE", borderRadius: 4 }}><div style={{ width: `${(c.scores[i] / 5) * 100}%`, height: 8, borderRadius: 4, background: c.scores[i] >= 4 ? T.good : c.scores[i] === 3 ? T.warn : T.bad }} /></div>
              <strong style={{ fontSize: 13, color: T.ink, textAlign: "right" }}>{c.scores[i]}/5</strong>
            </div>
          ))}
          <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 12, padding: "10px 12px", borderRadius: 10, background: bg }}>
            {s >= 55 ? <Award size={18} color={fg} aria-hidden="true" /> : <TriangleAlert size={18} color={fg} aria-hidden="true" />}
            <div style={{ fontSize: 14, color: T.ink }}><strong>{v}: {s} out of 100.</strong> Strong deal 75 and above, onerous below 55.</div>
          </div>
        </Card>
        <Card title="What to watch" aside={`${c.client}, R${c.monthly}m a month`}>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: T.body, lineHeight: 1.6 }}>{c.notes.map((n) => <li key={n}>{n}</li>)}</ul>
          <div style={{ display: "grid", gap: 6, marginTop: 12, fontSize: 13 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: T.muted }}>Next key date</span><strong>{c.next}</strong></div>
            <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: T.muted }}>Renewal</span><strong>{c.notice}</strong></div>
          </div>
          {s < 55 && <div style={{ marginTop: 10, fontSize: 13, color: T.ink, background: T.cream, borderRadius: 10, padding: "8px 10px" }}><strong>Before renewal:</strong> ask for monthly escalation and a minimum, or let it lapse.</div>}
        </Card>
      </div>
    </div>
  );
}

export function BidsAndContracts({ views }) {
  const all = [{ id: "opps", label: "Opportunities" }, { id: "tenders", label: "Tender responses" }, { id: "contracts", label: "Contracts" }];
  const list = views ? all.filter((v) => views.includes(v.id)) : all;
  const [view, setView] = useState(list[0].id);
  const cset = useCommercialSet();
  const won = CONTRACTS.reduce((n, c) => n + c.monthly, 0);
  const onerous = CONTRACTS.filter((c) => scoreOf(c) < 55).length;
  return (
    <>
      <Banner title="Bids and contracts" sub="Find customers, respond to their tenders, and manage the contracts we win" icon="handshake" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
        <StatCard icon={Target} color={P.petrol} label="Open opportunities" value={`${cset.opps.filter((o) => !["Accepted", "Declined", "Closed"].includes(o[6])).length}`} unit={`matched or invited${cset.inbox.length ? `; ${cset.inbox.length} new to qualify` : ""}`} />
        <StatCard icon={FileCheck} color={P.violet} label="Bids in progress" value={`${cset.tenders.length}`} unit={cset.tenders.length ? `closing ${cset.tenders.map((x) => x.closes.replace(/ 20\d\d$/, "")).join(" and ")}` : "none yet"} delta={`${cset.tenders.filter((x) => x.submitted).length} submitted`} />
        <StatCard icon={ShieldCheck} color={P.copper} label="Returnables ready" value={`${RETURNABLES.filter((r) => r[1] === "ok").length} of ${RETURNABLES.length}`} unit="1 missing, 1 expired, 1 not checked" good={false} />
        <StatCard icon={Award} color={P.sage} label="Contracts live" value={`R${won.toFixed(1)}m`} unit="a month" delta={`${onerous} onerous`} good={onerous === 0} />
      </div>
      {list.length > 1 && <ViewSwitch views={list} active={view} onPick={setView} />}
      {view === "opps" && <Opportunities />}
      {view === "tenders" && <TenderResponse />}
      {view === "contracts" && <Contracts />}
    </>
  );
}

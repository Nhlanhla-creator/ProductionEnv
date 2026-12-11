/**
 * Commercial MOS, round 5. One Commercial function with four views led by the same executive:
 * All Commercial, Marketing, Sales and bids, Accounts and contracts. The view is a filter chip inside the
 * function and is kept as the user moves between Forecast, Plan, Execute and Report.
 *
 * Forecast leads with secured work rolling off, the phased pipeline and coverage against target.
 * Plan shows commitments by workstream, with a campaign and asset calendar.
 * Execute holds the lead-to-contract handoff, the editable pipeline, bids, contracts, marketing assets and the
 * contract exceptions Production raises (read-only here).
 * Report reads the same records: funnel, revenue bridge and bid outcomes with a stated denominator.
 * Sample data for Ocean Blue.
 */
import React, { useEffect, useState } from "react";
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import { Megaphone, Inbox, CalendarRange, ShieldAlert, Filter, Check, Undo2, XCircle, ArrowRight, Lock, Sparkles } from "lucide-react";
import { T, Card, Pill, StatCard, Banner, PALETTE as P, th, td, tint } from "./ui";
import { PIPELINE, PipelineSection } from "./pipeline";
import { BidsAndContracts } from "./commercial";

// ─── The view chips ───────────────────────────────────────────────────────────
export const COM_VIEWS = [
  { id: "all", label: "All Commercial" },
  { id: "marketing", label: "Marketing" },
  { id: "sales", label: "Sales and bids" },
  { id: "accounts", label: "Accounts and contracts" },
];
let current = "all";
const listeners = new Set();
/** The selected view, shared across the Commercial stage pages. */
export function useComView() {
  const [v, setV] = useState(current);
  useEffect(() => { const f = (x) => setV(x); listeners.add(f); return () => listeners.delete(f); }, []);
  return [v, (x) => { current = x; listeners.forEach((f) => f(x)); }];
}
/** True when a section tagged with these views should show. */
export const shows = (view, ...tags) => view === "all" || tags.includes(view);

export function ComViewChips() {
  const [view, setView] = useComView();
  return (
    <div role="radiogroup" aria-label="Commercial view" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: T.muted }}><Filter size={14} aria-hidden="true" /> Show</span>
      {COM_VIEWS.map((v) => (
        <button key={v.id} role="radio" aria-checked={view === v.id} onClick={() => setView(v.id)}
          style={{ border: `1.5px solid ${view === v.id ? T.shale : T.line}`, background: view === v.id ? T.shale : "#fff", color: view === v.id ? "#fff" : T.ink, borderRadius: 999, padding: "5px 13px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
          {v.label}
        </button>
      ))}
      <span style={{ fontSize: 12, color: T.muted }}>One Commercial function, led by the commercial manager. The view filters what you see.</span>
    </div>
  );
}

const btn = { display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "4px 9px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const axis = { tick: { fontSize: 11, fill: T.muted }, axisLine: false, tickLine: false };
const rm = (v) => `R${v.toFixed(1)}m`;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// ─── Secured work: signed contracts, R m a month, months of 2027 they run (0 = Jan) ──
// The same four contracts as the contract register. Today's R40.8m = 35.5 + 4.1 + 1.2.
export const SECURED = [
  { name: "Load and haul, Pit 2", client: "Inyanga Coal", monthly: 35.5, from: 0, to: 11, ends: "Jan 2030", note: "Renewal talks from Jul 2029" },
  { name: "Drill and blast, Pit 2", client: "Inyanga Coal", monthly: 4.1, from: 0, to: 0, ends: "Jan 2027", note: "Notice to renew by 31 Dec 2026" },
  { name: "Pit 5 trial", client: "Sable Coal", monthly: 1.2, from: 0, to: 1, ends: "Feb 2027", note: "Converts if the Pit 5 tender is won" },
  { name: "Weighbridge and stockpile", client: "Inyanga Coal", monthly: 0.6, from: 0, to: 11, ends: "Dec 2027", note: "Mobilise 4 Jan 2027" },
];
const RENEWAL = { name: "Drill and blast renewal", monthly: 4.1, prob: 70, from: 1 }; // Base case: renewed from Feb at 70%.
export const TARGET_MONTH = 45; // Today's R40.8m plus the R4m a month growth goal, rounded.

/** Months of 2027: secured, renewal (weighted) and open pipeline (weighted). Won deals are already secured, so they are left out. */
export function revenue2027() {
  const open = PIPELINE.filter((r) => r[4] !== "Won" && r[4] !== "Lost");
  return MON.map((m, i) => {
    const secured = SECURED.reduce((n, c) => n + (i >= c.from && i <= c.to ? c.monthly : 0), 0);
    const renewal = i >= RENEWAL.from ? (RENEWAL.monthly * RENEWAL.prob) / 100 : 0;
    const pipeline = open.reduce((n, r) => n + (i >= r[8] && i < r[8] + r[7] ? (r[6] * r[5]) / 100 : 0), 0);
    const upside = open.filter((r) => ["P-01", "P-02"].includes(r[0])).reduce((n, r) => n + (i >= r[8] && i < r[8] + r[7] ? r[6] : 0), 0);
    return { m, secured: +secured.toFixed(1), renewal: +renewal.toFixed(2), pipeline: +pipeline.toFixed(2), upside, target: TARGET_MONTH };
  });
}

// ─── Forecast ────────────────────────────────────────────────────────────────
const READINESS_DATES = [
  ["18 Dec", "Pit 6 extension bid, Inyanga Coal", "Bank rating letter missing", "Finance", "Required returnable"],
  ["18 Dec", "Pit 6 extension bid, Inyanga Coal", "COIDA letter of good standing expired 30 Nov", "People", "Required returnable"],
  ["29 Jan", "Gravel access road tender, Nkangala District Municipality", "No CIDB grading", "Legal", "Mandatory: the bid is not eligible without it"],
  ["Feb", "Coal haulage request for tender, Leeuwpan Mining", "ISO 45001 not certified", "Safety", "Scored, not mandatory"],
];
const DEMAND = [
  ["Coal miners: load and haul, overburden", "6", "3", "2 bids a month (bid team of 2)"],
  ["Quarries and aggregates: drill and blast", "3", "1", "Within capacity"],
  ["Civil works and earthworks (new)", "2", "1", "No CIDB grading yet"],
  ["SMEs on BIG Marketplace: support services", "4", "2", "Within capacity"],
];

export function CommercialForecast() {
  const [view] = useComView();
  const months = revenue2027();
  const sum = (k) => months.reduce((n, r) => n + r[k], 0);
  const secured = sum("secured"), renewal = sum("renewal"), pipe = sum("pipeline"), target = TARGET_MONTH * 12;
  const base = secured + renewal + pipe;
  const down = secured;
  const up = secured + RENEWAL.monthly * 11 + sum("upside");
  const cover = Math.round((base / target) * 100);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      {shows(view, "sales", "accounts") && <>
        <Banner title="Commercial forecast, 2027" sub="Secured work, what rolls off, and how much of the target the pipeline covers" icon="handshake" />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
          <StatCard color={P.sage} label="Secured, 2027" value={rm(secured)} unit="signed contracts only" />
          <StatCard color={P.violet} label="Weighted pipeline and renewal" value={rm(pipe + renewal)} unit="weighted, by start month" />
          <StatCard color={P.copper} label="Target, 2027" value={rm(target)} unit={`R${TARGET_MONTH}m a month`} />
          <StatCard color={cover >= 100 ? P.sage : P.wine} label="Coverage of target" value={`${cover}%`} unit="secured plus weighted" good={cover >= 100} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.6fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
          <Card title="Revenue by month, 2027" aside="R million a month. Secured is signed work; the rest is weighted.">
            <ResponsiveContainer width="100%" height={260}>
              <ComposedChart data={months} margin={{ top: 10, right: 10, left: -10 }}>
                <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="m" {...axis} /><YAxis {...axis} domain={[0, 50]} />
                <Tooltip contentStyle={{ borderRadius: 10, border: `1px solid ${T.line}`, fontSize: 12 }} formatter={(v, n) => [rm(Number(v)), n]} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="secured" name="Secured" stackId="r" fill={T.shale} barSize={22} />
                <Bar dataKey="renewal" name="Drill and blast renewal (70%)" stackId="r" fill={P.copper} />
                <Bar dataKey="pipeline" name="Open pipeline, weighted" stackId="r" fill={P.violet} radius={[4, 4, 0, 0]} />
                <Line dataKey="target" name="Target" stroke={T.bad} strokeDasharray="5 4" dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
            <div style={{ fontSize: 13, color: T.ink, background: T.cream, borderRadius: 10, padding: "10px 12px", marginTop: 8, lineHeight: 1.5 }}>
              <strong>What this tells us.</strong> Secured work drops from R41.4m in January to R36.1m from March, when drill and blast and the Pit 5 trial end. Secured work plus the weighted pipeline covers {cover}% of the 2027 target; secured work alone covers {Math.round((secured / target) * 100)}%. At least one of the Pit 5 or Pit 6 bids has to be won.
            </div>
          </Card>
          <Card title="Scenarios, 2027" aside="Revenue for the year">
            {[["Downside", down, "Drill and blast lapses; no new work is won.", T.bad], ["Base", base, "Renewal at 70% and the pipeline at its probabilities.", P.violet], ["Upside", up, "Drill and blast renewed; Pit 5 and Pit 6 won in full from their start months.", T.good]].map(([k, v, why, c]) => (
              <div key={k} style={{ padding: "8px 0", borderBottom: `1px solid ${T.line}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><strong style={{ color: c }}>{k}</strong><strong style={{ color: T.ink }}>{rm(v)} <span style={{ color: T.muted, fontWeight: 500 }}>({Math.round((v / target) * 100)}% of target)</span></strong></div>
                <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>{why}</div>
              </div>
            ))}
            <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Finance takes the base case as its revenue forecast. Finance remains the source of recognised revenue.</div>
          </Card>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
          <Card title="Secured work rolling off" aside="Signed contracts, by end date">
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>{["Contract", "R m a month", "Ends", "What happens"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{[...SECURED].sort((a, b) => a.to - b.to).map((c) => (
                <tr key={c.name}><td style={{ ...td, color: T.ink, fontWeight: 700 }}>{c.name}<div style={{ fontSize: 11, color: T.muted, fontWeight: 400 }}>{c.client}</div></td><td style={td}>{c.monthly}</td><td style={{ ...td, whiteSpace: "nowrap" }}>{c.ends}</td><td style={{ ...td, fontSize: 12 }}>{c.note}</td></tr>
              ))}</tbody>
            </table>
          </Card>
          <Card title="Readiness gaps before upcoming buyer dates" aside="From the supplier passport">
            {READINESS_DATES.map(([d, what, gap, owner, kind]) => (
              <div key={what + gap} style={{ display: "grid", gridTemplateColumns: "52px 1fr", gap: 10, padding: "7px 0", borderBottom: `1px solid ${T.line}` }}>
                <strong style={{ fontSize: 12, color: T.ink }}>{d}</strong>
                <div><div style={{ fontSize: 13, color: T.ink, fontWeight: 600 }}>{gap}</div><div style={{ fontSize: 12, color: T.muted }}>{what}. Owner: {owner}. {kind}.</div></div>
              </div>
            ))}
          </Card>
        </div>
      </>}
      {shows(view, "marketing") && (
        <Card title="Demand by buyer segment, Q1 2027" aside="Marketing: enquiries expected and what the team can take on">
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["Segment", "Enquiries expected", "Qualified needed", "Capacity"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{DEMAND.map((r) => <tr key={r[0]}>{r.map((c, j) => <td key={j} style={{ ...td, color: j === 0 ? T.ink : T.body, fontWeight: j === 0 ? 700 : 400 }}>{c}</td>)}</tr>)}</tbody>
          </table>
          <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>The bid team can prepare two bids a month. More qualified leads than that need a no-bid decision or more bid capacity.</div>
        </Card>
      )}
    </div>
  );
}

// ─── Plan ────────────────────────────────────────────────────────────────────
// [workstream view, commitment, owner, date, source]
const COMMITMENTS = [
  ["marketing", "Approve capability statement v3 with the Pit 5 trial results", "R. Pillay (agency drafts)", "18 Dec", "Campaign plan"],
  ["marketing", "Decide whether to exhibit at Mining Indaba", "Managing director", "18 Dec", "Campaign plan"],
  ["marketing", "Construction capability statement for civil works buyers", "R. Pillay", "29 Jan", "Growth plan: enter construction"],
  ["sales", "Price review for the Pit 6 extension bid", "Jomo K.", "15 Dec", "Pipeline P-02"],
  ["sales", "Bid or no-bid: Leeuwpan coal haulage", "Commercial manager", "20 Jan", "Pipeline P-05"],
  ["sales", "Register on the Glencore supplier portal", "Jomo K.", "15 Jan", "Pipeline P-07"],
  ["sales", "Find the Exxaro Belfast procurement lead", "Thabo M.", "31 Jan", "Pipeline P-08"],
  ["accounts", "Written renewal terms for drill and blast: escalation and a minimum", "Thabo M.", "22 Dec", "Inyanga contract, notice by 31 Dec"],
  ["accounts", "Monthly client meeting and scorecard", "Contract manager", "16 Dec", "Inyanga Coal, clause 9.4"],
  ["accounts", "Sable Coal trial review", "Thabo M.", "20 Jan", "Pit 5 trial agreement"],
  ["accounts", "Annual rate review", "Jomo K.", "1 Mar", "Inyanga Coal, clause 11.2"],
];
// Campaign and asset calendar: [item, view kind, start month index from Dec 2026, months, status]
const CAL_MONTHS = ["Dec", "Jan", "Feb", "Mar"];
const CALENDAR = [
  ["Capability statement v3", "Asset", 0, 1, "In review"],
  ["LinkedIn: second coal client", "Campaign", 1, 3, "Planned"],
  ["Mining Indaba, Cape Town", "Event", 2, 1, "Decision due"],
  ["Construction capability statement", "Asset", 1, 1, "Not started"],
  ["Pit 5 trial case study", "Asset", 2, 1, "Needs client permission"],
  ["Website: civil works page", "Asset", 1, 2, "Planned"],
];
const VIEW_LABEL = { marketing: "Marketing", sales: "Sales and bids", accounts: "Accounts and contracts" };

export function CommercialPlan() {
  const [view] = useComView();
  const rows = COMMITMENTS.filter((c) => shows(view, c[0]));
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Card title="Commercial commitments" aside={`${rows.length} commitments, each with an owner, a date and where it comes from`}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["Workstream", "Commitment", "Owner", "Date", "Source"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{rows.map((c) => (
              <tr key={c[1]}><td style={td}><Pill>{VIEW_LABEL[c[0]]}</Pill></td><td style={{ ...td, color: T.ink, fontWeight: 600 }}>{c[1]}</td><td style={td}>{c[2]}</td><td style={{ ...td, whiteSpace: "nowrap", fontWeight: 700 }}>{c[3]}</td><td style={{ ...td, fontSize: 12 }}>{c[4]}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
      {shows(view, "marketing") && (
        <Card title="Campaign and asset calendar" aside="December 2026 to March 2027">
          <div style={{ display: "grid", gridTemplateColumns: `minmax(170px, 1.4fr) repeat(${CAL_MONTHS.length}, minmax(0, 1fr))`, gap: 4, alignItems: "center", fontSize: 12 }}>
            <span />{CAL_MONTHS.map((m) => <strong key={m} style={{ color: T.muted, textAlign: "center" }}>{m}</strong>)}
            {CALENDAR.map(([item, kind, s, n, st]) => (
              <React.Fragment key={item}>
                <span style={{ color: T.ink, fontWeight: 600 }}>{item}<span style={{ display: "block", fontSize: 11, color: T.muted, fontWeight: 400 }}>{kind}</span></span>
                {CAL_MONTHS.map((m, i) => (
                  <span key={m} style={{ height: 26, borderRadius: 6, background: i >= s && i < s + n ? tint(kind === "Event" ? P.violet : kind === "Campaign" ? P.teal : P.copper, "CC") : "#F3F3F3", color: "#fff", fontSize: 11, display: "grid", placeItems: "center", fontWeight: 700 }}>{i === s ? st : ""}</span>
                ))}
              </React.Fragment>
            ))}
          </div>
          <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>An outsourced agency drafts and runs campaigns; the commercial manager approves spend, claims and anything published.</div>
        </Card>
      )}
    </div>
  );
}

// ─── Execute: lead-to-contract handoff ──────────────────────────────────────
// [id, received, source, campaign, company, need, status, reason, opportunity]
const LEADS = [
  ["L-31", "2 Dec", "Website enquiry", "Capability statement v2", "Msobo Coal", "Rehabilitation and dozing", "Converted", "", "O-106"],
  ["L-32", "4 Dec", "BIG Marketplace match", "–", "Kriel Aggregates", "Drill and blast services", "Converted", "", "O-104"],
  ["L-33", "7 Dec", "Referral", "–", "Zibulo Colliery", "Haul road repairs, 3 months", "New", "", ""],
  ["L-34", "8 Dec", "LinkedIn", "Second coal client (test post)", "Highveld Mining Supplies", "Wants to sell us PPE", "Disqualified", "A supplier, not a buyer: passed to Supply", ""],
  ["L-35", "9 Dec", "Unknown", "–", "Seriti Klipspruit", "Haul road maintenance", "Returned", "Need site and volumes before qualifying", ""],
];
const LEAD_TONE = { New: [P.petrol, "#E3F0F4"], Accepted: [T.good, T.goodSoft], Converted: [T.good, T.goodSoft], Returned: [T.warn, T.warnSoft], Disqualified: ["#757575", "#EEEEEE"] };

function LeadHandoff() {
  const [leads, setLeads] = useState(LEADS);
  const set = (id, status, reason = "", opp = "") => setLeads(leads.map((l) => (l[0] === id ? [...l.slice(0, 6), status, reason, opp] : l)));
  const converted = leads.filter((l) => l[6] === "Converted").length;
  const unknown = leads.filter((l) => l[2] === "Unknown").length;
  return (
    <Card title="Leads: from Marketing to Sales" aside="Marketing records the enquiry and its source. Sales accepts, returns or disqualifies it, with a reason.">
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        <Pill>{leads.length} leads this month</Pill><Pill color={T.good} bg={T.goodSoft}>{converted} became opportunities</Pill><Pill color={T.warn} bg={T.warnSoft}>{unknown} with an unknown source</Pill>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 860 }}>
          <thead><tr>{["Received", "Company and need", "Source", "Campaign", "Status", "Sales decision"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{leads.map((l) => { const [fg, bg] = LEAD_TONE[l[6]]; return (
            <tr key={l[0]}>
              <td style={{ ...td, whiteSpace: "nowrap" }}>{l[1]}</td>
              <td style={td}><strong style={{ color: T.ink }}>{l[4]}</strong><div style={{ fontSize: 12 }}>{l[5]}</div></td>
              <td style={{ ...td, fontSize: 12, color: l[2] === "Unknown" ? T.warn : T.body, fontWeight: l[2] === "Unknown" ? 700 : 400 }}>{l[2]}</td>
              <td style={{ ...td, fontSize: 12 }}>{l[3]}</td>
              <td style={td}><Pill color={fg} bg={bg}>{l[6]}</Pill>{l[7] && <div style={{ fontSize: 11, color: T.muted, marginTop: 3 }}>{l[7]}</div>}{l[8] && <div style={{ fontSize: 11, color: T.muted, marginTop: 3 }}>Opportunity {l[8]}</div>}</td>
              <td style={td}>{l[6] === "New" ? (
                <span style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  <button style={btn} onClick={() => set(l[0], "Converted", "", "O-111")}><Check size={13} aria-hidden="true" /> Accept</button>
                  <button style={btn} onClick={() => set(l[0], "Returned", "Returned to Marketing for more detail")}><Undo2 size={13} aria-hidden="true" /> Return</button>
                  <button style={btn} onClick={() => set(l[0], "Disqualified", "Not a fit")}><XCircle size={13} aria-hidden="true" /> Disqualify</button>
                </span>
              ) : <span style={{ fontSize: 12, color: T.muted }}>Decided</span>}</td>
            </tr>
          ); })}</tbody>
        </table>
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Cost per qualified lead shows only once Finance posts campaign spend that matches the lead dates. December spend is not posted yet.</div>
    </Card>
  );
}

// ─── Execute: marketing materials library ───────────────────────────────────
// [asset, audience, owner, version, status, review, BIG Score criterion, verification]
const ASSETS = [
  ["Capability statement, mining", "Coal miners", "R. Pillay", "v2, Mar 2026", "Review due", "31 Dec 2026", "Legitimacy: company profile", "Uploaded, not checked"],
  ["Website: home and services", "All buyers", "Agency, approved by R. Pillay", "Live", "Current", "Mar 2027", "Legitimacy: digital presence", "Checked"],
  ["Client reference letter, Inyanga Coal", "Major buyers", "R. Pillay", "Oct 2026", "Current", "Oct 2027", "Legitimacy: third-party references", "Confirmed with the issuer"],
  ["Pit 2 case study", "Coal miners", "R. Pillay", "v1, Jan 2025", "Expired", "Client permission lapsed Nov 2026", "Legitimacy: track record", "Needs client permission"],
  ["Capability statement, civil works", "Civil contractors", "Not assigned", "–", "Missing", "–", "Legitimacy: company profile", "–"],
];
const ASSET_TONE = { Current: [T.good, T.goodSoft], "Review due": [T.warn, T.warnSoft], Expired: [T.bad, T.badSoft], Missing: [T.bad, T.badSoft] };
const CAMPAIGNS = [
  ["Second coal client, LinkedIn", "Jan to Mar 2027", "R45k", "0 of 6 posts", "0", "Planned"],
  ["Capability statement v2 mail-out", "Oct to Nov 2026", "R12k", "3 of 3 sent", "1 (Msobo Coal)", "Done"],
  ["Mining Indaba stand", "Feb 2027", "R120k", "Decision due 18 Dec", "–", "Decision due"],
];

function MarketingAssets({ go }) {
  const [tasks, setTasks] = useState({});
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Card title="Approved materials" aside="Each asset has an owner, a version and a review date. An expired or missing asset becomes a task.">
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
            <thead><tr>{["Asset", "Audience", "Owner and version", "Status", "BIG Score link", "Next step"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{ASSETS.map((a) => { const [fg, bg] = ASSET_TONE[a[4]]; const gap = a[4] !== "Current"; return (
              <tr key={a[0]}>
                <td style={{ ...td, color: T.ink, fontWeight: 700 }}>{a[0]}</td>
                <td style={td}>{a[1]}</td>
                <td style={{ ...td, fontSize: 12 }}>{a[2]}<div style={{ color: T.muted }}>{a[3]}</div></td>
                <td style={td}><Pill color={fg} bg={bg}>{a[4]}</Pill><div style={{ fontSize: 11, color: T.muted, marginTop: 3 }}>Review: {a[5]}</div></td>
                <td style={{ ...td, fontSize: 12 }}>{a[6]}<div style={{ color: a[7] === "Checked" || a[7].startsWith("Confirmed") ? T.good : T.warn, fontWeight: 600 }}>{a[7]}</div></td>
                <td style={td}>{!gap ? <span style={{ fontSize: 12, color: T.muted }}>Nothing due</span> : tasks[a[0]] ? <Pill color={T.good} bg={T.goodSoft}>Task created</Pill> : (
                  <span style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                    <button style={btn} onClick={() => setTasks({ ...tasks, [a[0]]: true })}>Create task</button>
                    {a[4] === "Missing" && <button style={{ ...btn, borderColor: P.copper, color: P.copper }} onClick={() => go && go("/growth/improve-big-score")}><Sparkles size={13} aria-hidden="true" /> Get it done: First Impressions</button>}
                  </span>
                )}</td>
              </tr>
            ); })}</tbody>
          </table>
        </div>
        <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>A brochure or website can support a BIG Score criterion once it is checked. It does not prove the claims written in it. Only checked evidence moves the score.</div>
      </Card>
      <Card title="Campaigns" aside="Spend comes from Finance; leads from the lead list above">
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Campaign", "When", "Budget", "Delivered", "Leads", "Status"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{CAMPAIGNS.map((c) => <tr key={c[0]}>{c.map((x, j) => <td key={j} style={{ ...td, color: j === 0 ? T.ink : T.body, fontWeight: j === 0 ? 700 : 400 }}>{j === 5 ? <Pill>{x}</Pill> : x}</td>)}</tr>)}</tbody>
        </table>
      </Card>
    </div>
  );
}

// ─── Execute: contract exceptions raised by Production (read-only here) ─────
// [date, contract, what happened, hours, clause, notice, claim]
const EXCEPTIONS = [
  ["9 Dec", "Load and haul, Pit 2", "Client weighbridge down", "4", "14.3 (client delay)", "Due 16 Dec", "Not claimed yet"],
  ["2 Dec", "Load and haul, Pit 2", "Waiting on the client's blast", "6", "14.3 (client delay)", "Sent 3 Dec", "Claimed, R46k"],
  ["14 Oct", "Load and haul, Pit 2", "Rain: ramp closed", "72", "16.1 (force majeure: standby rate)", "Sent 15 Oct", "R0.4m, awaiting sign-off"],
];

function ContractExceptions() {
  return (
    <Card title="Contract exceptions raised by Production" aside="Read-only here. Production raises them in Execute; Commercial and Finance see them.">
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 820 }}>
          <thead><tr>{["Date", "Contract", "What happened", "Hours", "Clause", "Notice", "Claim"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{EXCEPTIONS.map((e) => (
            <tr key={e[0] + e[2]}>{e.map((c, j) => <td key={j} style={{ ...td, color: j === 2 ? T.ink : T.body, fontWeight: j === 2 ? 600 : 400, whiteSpace: j === 0 ? "nowrap" : "normal" }}>{j === 5 && c.startsWith("Due") ? <Pill color={T.warn} bg={T.warnSoft}>{c}</Pill> : c}</td>)}</tr>
          ))}</tbody>
        </table>
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 8, display: "flex", gap: 6, alignItems: "center" }}><Lock size={13} aria-hidden="true" /> Notice timing is tracked apart from the claim. A claim moves from likely to approved, billed and paid; Finance bills it.</div>
    </Card>
  );
}

/** Commercial Execute below the work queue and the delivery captures, filtered by the view. */
export function CommercialExecute({ go }) {
  const [view] = useComView();
  return (
    <>
      {shows(view, "marketing", "sales") && <LeadHandoff />}
      {shows(view, "sales") && <PipelineSection />}
      {shows(view, "sales", "accounts") && <BidsAndContracts key={view} views={view === "sales" ? ["opps", "tenders"] : view === "accounts" ? ["contracts"] : undefined} />}
      {shows(view, "accounts") && <ContractExceptions />}
      {shows(view, "marketing") && <MarketingAssets go={go} />}
    </>
  );
}

// ─── Report: same records, read-only ─────────────────────────────────────────
// Bids decided or open in the last 12 months. Win rate = awarded ÷ (awarded + lost). No-bid and withdrawn are not decided bids.
const BID_OUTCOMES = [["Submitted", 5], ["Awarded", 1], ["Lost", 2], ["Awaiting a decision", 2], ["No-bid", 1], ["Withdrawn", 0]];
const FUNNEL = [["Leads", 14], ["Qualified", 9], ["Opportunities", 8], ["Bids submitted", 5], ["Awarded", 1]];

export function CommercialReport({ go }) {
  const [view] = useComView();
  const won = BID_OUTCOMES[1][1], lost = BID_OUTCOMES[2][1];
  const months = revenue2027();
  const secured = months.reduce((n, r) => n + r.secured, 0), weighted = months.reduce((n, r) => n + r.renewal + r.pipeline, 0), target = TARGET_MONTH * 12;
  const max = FUNNEL[0][1];
  if (view === "marketing") return null;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 13, color: T.body, background: T.cream, borderRadius: 10, padding: "8px 12px" }}>
        <ShieldAlert size={16} aria-hidden="true" /> Report reads the same pipeline, bids and contracts as Execute. To change a record, open it in Execute.
        {go && <button style={btn} onClick={() => go("/mos/execute")}>Go to Execute <ArrowRight size={13} aria-hidden="true" /></button>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16, alignItems: "start" }}>
        <Card title="Lead to award, last 12 months" aside="Counts of unique records">
          {FUNNEL.map(([k, n], i) => (
            <div key={k} style={{ display: "grid", gridTemplateColumns: "120px 1fr 32px", gap: 8, alignItems: "center", padding: "5px 0" }}>
              <span style={{ fontSize: 13, color: T.ink, fontWeight: 600 }}>{k}</span>
              <div style={{ height: 14, background: "#F0F0F0", borderRadius: 7 }}><div style={{ width: `${(n / max) * 100}%`, height: 14, borderRadius: 7, background: [P.slate, P.petrol, P.teal, P.violet, P.sage][i] }} /></div>
              <strong style={{ fontSize: 13, color: T.ink, textAlign: "right" }}>{n}</strong>
            </div>
          ))}
        </Card>
        <Card title="Bid outcomes, last 12 months" aside={`Win rate ${Math.round((won / (won + lost)) * 100)}%: ${won} awarded of ${won + lost} decided bids`}>
          {BID_OUTCOMES.map(([k, n]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}><span style={{ color: T.ink }}>{k}</span><strong>{n}</strong></div>
          ))}
          <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Decided bids are awarded plus lost. No-bid and withdrawn are counted apart, not as losses.</div>
        </Card>
        <Card title="2027 revenue against target" aside="R million for the year">
          {[["Secured", secured, T.shale], ["Weighted pipeline and renewal", weighted, P.violet], ["Gap to target", Math.max(0, target - secured - weighted), T.bad]].map(([k, v, c]) => (
            <div key={k} style={{ padding: "6px 0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><span style={{ color: T.ink, fontWeight: 600 }}>{k}</span><strong>{rm(v)}</strong></div>
              <div style={{ height: 10, background: "#F0F0F0", borderRadius: 5, marginTop: 4 }}><div style={{ width: `${(v / target) * 100}%`, height: 10, borderRadius: 5, background: c }} /></div>
            </div>
          ))}
          <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Target {rm(target)}. Won work counts once, as secured; it leaves the open pipeline.</div>
        </Card>
      </div>
      <PipelineSection readOnly />
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: T.muted }}><Inbox size={14} aria-hidden="true" /> Marketing measures sit in the Marketing view of Execute until campaign spend is posted.</div>
    </div>
  );
}

/** Marketing view of Report. */
export function MarketingReport() {
  const [view] = useComView();
  if (view !== "marketing") return null;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
      <StatCard icon={Megaphone} color={P.teal} label="Leads, last 30 days" value="5" unit="1 with an unknown source" />
      <StatCard icon={Check} color={P.sage} label="Became opportunities" value="2 of 5" unit="40%" />
      <StatCard icon={CalendarRange} color={P.copper} label="Assets current" value="2 of 5" unit="1 review due, 1 expired, 1 missing" good={false} />
      <StatCard color={P.violet} label="Cost per qualified lead" value="Not shown" unit="December spend not posted by Finance" />
    </div>
  );
}

/** Shows its children only in the given Commercial views. */
export function ComShow({ tags, children }) {
  const [view] = useComView();
  return shows(view, ...tags) ? children : null;
}

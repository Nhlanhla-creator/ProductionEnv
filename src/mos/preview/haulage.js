/**
 * The haulage replay: made-up data in the layout of a client's tally workbook (daily tally by truck and trip,
 * weekly report typed on Mondays, monthly invoice from the client's weighbridge statement, weekly RAP pack).
 * The same figures are in "Haulage replay workbook (made-up).xlsx", so the Excel "before" can sit next to this.
 * Ordinary shift: Tuesday 24 November 2026. Difficult shift: Thursday 26 into Friday 27 November.
 */
import React, { useState } from "react";
import { Clock, Gavel, FileWarning } from "lucide-react";
import { T, Card, Pill, StatCard, Banner, PALETTE as P, th, td, tint } from "./ui";

const btn = { display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const dark = { ...btn, background: T.shale, color: "#fff", border: `1px solid ${T.shale}` };
const t1 = (kg) => (kg / 1000).toFixed(2);

// [truck, trip, tare kg, gross kg, note]
const SHIFTS = {
  ordinary: {
    label: "Ordinary: Tue 24 Nov", target: 4,
    trips: [["TR-01", 1, 15520, 48200, ""], ["TR-01", 2, 15480, 39560, "Short-loaded: loader ran out of stockpiled ore. Reason captured once."], ["TR-02", 1, 15610, 48020, ""], ["TR-02", 2, 15590, 47870, ""]],
    events: [],
    handover: ["Nothing carried over."],
  },
  difficult: {
    label: "Difficult: Thu 26 to Fri 27 Nov", target: 8,
    trips: [["TR-01", 1, 15430, 47690, "Thu"], ["TR-01", 2, 15500, 47940, "Thu"], ["TR-02", 1, 15660, 48130, "Thu"], ["TR-01", 1, 15440, 47810, "Fri"], ["TR-01", 2, 15470, 46090, "Fri. Corrected: the tally says 46 990 kg gross; the customer's re-weighed ticket says 46 090 kg."]],
    events: [
      { id: "DT-H11", what: "TR-02 stopped on trip 2, Thu 17:40", cause: "Unknown at the end of the shift; Fri 08:30 workshop found the fuel lift pump", clocks: "Technical: 7.6 truck-hours inside shift hours (Thu 17:40 to 18:00, Fri 06:00 to 13:20). Work lost: TR-02's trip 2 on Thursday and both trips on Friday.", owner: "Workshop foreman", status: "Restored Fri 13:20", contract: "Ours: no customer relief" },
      { id: "DT-H10", what: "Customer loading bay closed, Thu 09:00 to 11:30", cause: "Customer's front-end loader under repair", clocks: "Elapsed: 2.5 h. Truck-hours: 5.0 (both trucks waiting). Claimable under the standby clause (after the first 60 min): 3.0 truck-hours.", owner: "Operations manager", status: "Disputed", contract: "Customer says the closure was emailed Wed 16:10. Evidence: gate log and the email. Notice sent Fri 27 Nov." },
    ],
    handover: ["Thu night to Fri day: TR-02 stopped, cause unknown; workshop first thing (DT-H11).", "Standby notice for the loading bay to go out Friday (DT-H10).", "Friday's daily report reissued after the corrected ticket (version 2)."],
  },
};

export function HaulageReplay() {
  const [pick, setPick] = useState("ordinary");
  const s = SHIFTS[pick];
  const nett = s.trips.reduce((n, t) => n + (t[3] - t[2]), 0);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Banner title="Haulage replay: two shifts from the tally workbook" sub="Made-up data in a customer's layout. Each weighbridge ticket is captured once; the weekly report, the RAP and the invoice read the same records." icon="truck" />
      <div role="radiogroup" aria-label="Shift to replay" style={{ display: "flex", gap: 6 }}>{Object.entries(SHIFTS).map(([id, x]) => <button key={id} role="radio" aria-checked={pick === id} onClick={() => setPick(id)} style={pick === id ? dark : btn}>{x.label}</button>)}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
        <StatCard color={P.teal} label="Loads" value={`${s.trips.length} of ${s.target}`} unit="target 2 a truck a weekday" good={s.trips.length >= s.target} />
        <StatCard color={P.copper} label="Weighed tonnes" value={`${(nett / 1000).toFixed(1)} t`} unit={`the weekly report would say ${s.trips.length * 35} t (loads x 35 t)`} />
        <StatCard color={P.wine} label="Stops and delays" value={`${s.events.length}`} unit={s.events.length ? "one event each, shared with Engineering and Commercial" : "none"} good={!s.events.length} />
      </div>
      <Card title="Weighbridge tickets" aside="Imported from the customer's weighbridge, not retyped">
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Truck", "Trip", "Tare (t)", "Gross (t)", "Nett (t)", "Note"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{s.trips.map(([tk, n, ta, g, note]) => (
            <tr key={tk + n + note} style={{ background: /Corrected|Short/.test(note) ? tint(T.warn, "0D") : "transparent" }}>
              <td style={{ ...td, color: T.ink, fontWeight: 700 }}>{tk}</td><td style={td}>{n}</td><td style={td}>{t1(ta)}</td><td style={td}>{t1(g)}</td><td style={{ ...td, fontWeight: 700 }}>{t1(g - ta)}</td><td style={{ ...td, fontSize: 12 }}>{note}</td>
            </tr>
          ))}</tbody>
        </table>
      </Card>
      {s.events.length > 0 && (
        <Card title="Stops and delays" aside="The same event in Production, Engineering and the contract case">
          {s.events.map((e) => (
            <div key={e.id} style={{ padding: "8px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><strong style={{ color: T.ink }}>{e.id}: {e.what}</strong><Pill color={e.status === "Disputed" ? T.bad : T.good} bg={e.status === "Disputed" ? T.badSoft : T.goodSoft}>{e.status}</Pill></div>
              <div><span style={{ color: T.muted }}>Cause:</span> {e.cause}</div>
              <div style={{ display: "flex", gap: 5 }}><Clock size={13} color={T.muted} aria-hidden="true" style={{ marginTop: 2 }} /><span>{e.clocks}</span></div>
              <div style={{ display: "flex", gap: 5 }}><Gavel size={13} color={T.muted} aria-hidden="true" style={{ marginTop: 2 }} /><span>{e.contract}</span></div>
              <div style={{ color: T.muted, fontSize: 12 }}>Next action: {e.owner}</div>
            </div>
          ))}
        </Card>
      )}
      <Card title="Handover to the next shift" aside="Carried into the daily RAP">
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.7 }}>{s.handover.map((h) => <li key={h}>{h}</li>)}</ul>
      </Card>
    </div>
  );
}

// ─── Reconciliation: daily tally, weekly report, RAP pack and invoice ─────────
// [measure, daily tally, weekly report, monthly invoice, what explains it]
const RECON = [
  ["Loads, own trucks, 1 to 30 Nov", "83", "80 (2 to 29 Nov only)", "83", "The weekly report skips 1 and 30 Nov (4 loads) and counts TR-01's Wed 25 Nov load twice (3 typed, 2 on the tally)."],
  ["Tonnes, own trucks", "2 680.84 (weighed)", "2 800 (loads x 35 t)", "2 679.94", "The weekly report estimates 35 t a load; trucks average 32.3 t. The invoice has Friday 27 Nov's corrected ticket, 0.90 t lower."],
  ["Loads, subcontracted trucks TR-03 and TR-04", "Not on the tally", "Not on the report", "71", "Only on the customer's weighbridge statement. Growth Suite adds them as subcontracted trucks with weighbridge-only records."],
  ["Tonnes, subcontracted trucks", "–", "–", "2 292.10", "Same: the invoice is 85% higher than the tally because of these trucks."],
  ["Invoice, November", "–", "–", "4 972.04 t, R969 547.80 at R195 a tonne", "Growth Suite's total for all four trucks equals the invoice to the cent."],
  ["Weekly RAP, week of 23 Nov: loads", "18", "19", "–", "The double-counted Wednesday load reached the RAP pack. The RAP judged the week on 19."],
  ["Weekly RAP, week of 23 Nov: tonnage", "575.95 (weighed)", "665 (19 x 35 t)", "–", "The RAP pack overstated the week by 89 t (15%)."],
];

export function HaulageRecon() {
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
        <StatCard color={P.sage} label="Invoice, November" value="4 972 t" unit="all four trucks; Growth Suite agrees to the cent" good />
        <StatCard color={P.wine} label="Not on the tally" value="2 292 t" unit="two subcontracted trucks: 46% of the invoice" good={false} />
        <StatCard color={P.copper} label="RAP pack overstated week 4" value="+89 t" unit="one load typed twice, and 35 t a load assumed" good={false} />
      </div>
      <Card title="Reconcile the workbook, November 2026" aside="Daily tally, weekly report, RAP pack and invoice against the same records">
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 980 }}>
            <thead><tr>{["Measure", "Daily tally", "Weekly report", "Invoice", "What explains it"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{RECON.map((r) => <tr key={r[0]}>{r.map((c, j) => <td key={j} style={{ ...td, fontSize: j === 4 ? 12 : 13, color: j === 0 ? T.ink : T.body, fontWeight: j === 0 ? 700 : 400 }}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12, color: T.muted, marginTop: 8 }}><FileWarning size={13} aria-hidden="true" /> Friday 27 Nov's daily report is kept as version 1 (31.52 t on TR-01's trip) and version 2 (30.62 t). The invoice uses version 2.</div>
      </Card>
    </div>
  );
}

// Mapping rows for the import review, in the same shape as acceptance.js MAPPING.
export const HAULAGE_MAPPING = [
  ["Daily tally", "Truck (one block per truck)", "TR-01, TR-02", "Asset", "–", "mapped", "", []],
  ["Daily tally", "Dates across the top", "1 to 30 Nov", "Shift date", "–", "mapped", "", []],
  ["Daily tally", "Trip 1 to 4: Tare, Gross", "15 520, 48 200", "Tare and gross mass", "kg to t", "ask", "The values look like kilograms. Convert to tonnes?", ["Yes, they are kilograms", "No, they are tonnes"]],
  ["Daily tally", "Nett", "=Gross - Tare", "Payload, weighed", "kg to t", "mapped", "A formula in the sheet; Growth Suite works it out the same way.", []],
  ["Daily tally", "Breakdown, Downtime hours", "Filled 3 times in November", "Downtime event", "h", "ask", "Capture stops in the downtime register instead?", ["Use the downtime register", "Keep the rows"]],
  ["Weekly report", "Loads Mon to Sun by truck", "TR-01, Wed 25 Nov: 3", "Loads a day", "loads", "ask", "The tally has 2 loads for TR-01 on Wed 25 Nov. Which is right?", ["The tally (2)", "The weekly report (3)"]],
  ["Weekly report", "Tonnage", "loads x 35 t", "Tonnes delivered, week", "t", "ask", "Estimated, not weighed. Which should Growth Suite report?", ["Weighed nett", "Loads x 35 t, labelled estimated"]],
  ["Weekly report", "Target loads", "2 a truck a weekday", "Target: loads a week", "loads", "mapped", "", []],
  ["Monthly invoice", "TR-03, TR-04", "71 loads, 2 292.10 t", "Subcontracted trucks", "t", "ask", "Not on the tally. Add them as subcontracted trucks with weighbridge-only records?", ["Add as subcontracted trucks", "Leave out of operations"]],
  ["Monthly invoice", "Rate", "R195 a tonne", "Contract rate (Commercial)", "R/t", "mapped", "", []],
  ["Weekly RAP pack", "Measures", "Loads, tonnage, availability, customer delays", "KPIs", "–", "mapped", "", []],
  ["Weekly RAP pack", "Action log", "6 actions: 1 overdue, 1 carried over", "Actions", "–", "mapped", "Owners and due dates carried over as they are.", []],
];

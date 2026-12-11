/**
 * Execute is where the work is done and captured, not where results are reported.
 * Each function shows three things:
 *   1. What must be captured today, and how complete it is (coverage rings).
 *   2. The processes it runs, step by step (month-end, payroll, inspections), with owners and dates.
 *   3. Its capture table: the records themselves, with what is still missing.
 * The KPIs that come out of this are reported in Report. Sample data for Ocean Blue.
 */
import React, { useState } from "react";
import { CircleCheck, Circle, CircleDot, TriangleAlert, ClipboardList } from "lucide-react";
import { T, Card, Pill, Banner, tint, PALETTE as P, th, td } from "./ui";

// [what is captured, captured, expected, source, what is missing]
// processes: { name, cadence, due, owner, steps: [[step, status, who, when]] } status: done | doing | todo | late
// table: { title, aside, cols, rows, flag: index of a column whose "Missing"/"No"/"Late" cells are flagged }
export const EXECUTE = {
  finance: {
    lead: "Month-end close runs from 3 days before to 5 days after month end; invoices and approvals every day.",
    captures: [["Client invoices raised", 9, 11, "Weighbridge tonnes and claims", "Standby claim and Pit 5 trial not yet invoiced"], ["Supplier invoices approved", 42, 51, "Supplier invoices matched to orders", "9 waiting for a goods receipt"], ["Bank lines reconciled", 188, 196, "Bank feed", "8 lines from 9 December"], ["Petty cash and cards coded", 37, 37, "Card statements", ""]],
    processes: [
      { name: "December month-end close", cadence: "Monthly", due: "Pack to the board 8 Jan", owner: "Finance manager", steps: [["Cut-off: tonnes and claims", "doing", "Commercial", "31 Dec"], ["Accruals and prepayments", "todo", "Accountant", "2 Jan"], ["Bank and loan reconciliations", "todo", "Accountant", "3 Jan"], ["Stock count and valuation", "todo", "Stores", "31 Dec"], ["Payroll journal", "todo", "Payroll", "2 Jan"], ["Depreciation and fleet finance", "todo", "Accountant", "4 Jan"], ["Review and sign-off", "todo", "Finance manager", "6 Jan"], ["Management pack", "todo", "Finance manager", "8 Jan"]] },
      { name: "Weekly payment run", cadence: "Every Thursday", due: "17 Dec", owner: "Accountant", steps: [["Invoices matched to orders and receipts", "done", "Accountant", "Tue"], ["Payment list approved", "doing", "Finance manager", "Wed"], ["Released to the bank", "todo", "Managing director", "Thu"], ["Remittances sent", "todo", "Accountant", "Thu"]] },
      { name: "Debtor follow-up", cadence: "Weekly", due: "Every Monday", owner: "Credit controller", steps: [["Age analysis run", "done", "Accountant", "Mon"], ["Statements sent", "done", "Credit controller", "Mon"], ["Calls on anything over 30 days", "late", "Credit controller", "Tue"], ["Escalate over 60 days", "todo", "Finance manager", "Fri"]] },
    ],
    table: { title: "Invoices to raise", aside: "From tonnes, timesheets and claims", cols: ["Client", "What for", "Amount", "Evidence", "Status"], flag: 3, rows: [["Inyanga Coal", "Load and haul, 1 to 10 Dec", "R11.6m", "Signed weighbridge summary", "Raised"], ["Inyanga Coal", "Drill and blast, 1 to 10 Dec", "R1.3m", "Blast reports", "Raised"], ["Inyanga Coal", "Standby claim, 14 to 16 Oct rain", "R0.4m", "Missing", "Waiting for client sign-off"], ["Sable Coal", "Pit 5 trial, November", "R1.2m", "Timesheets signed", "To raise"]] },
  },
  commercial: {
    lead: "Daily delivery to the client is evidenced, claimed and invoiced; bids and contracts are managed below.",
    captures: [["Daily reports sent to the client by 08:00", 9, 10, "Shift summary", "Report for 4 Dec sent at 10:40"], ["Client timesheets signed", 8, 10, "Client supervisor", "Two night shifts unsigned"], ["Claim notices within 7 days", 3, 3, "Delay log", ""], ["Client meetings minuted", 2, 2, "Meeting notes", ""]],
    processes: [{ name: "Monthly client review", cadence: "Monthly", due: "16 Dec", owner: "Contract manager", steps: [["Scorecard data pulled", "done", "Contract manager", "12 Dec"], ["Claims and variations listed", "doing", "Commercial", "14 Dec"], ["Pack sent to the client", "todo", "Contract manager", "15 Dec"], ["Meeting held and minuted", "todo", "Managing director", "16 Dec"]] }],
    table: { title: "Delay and claim log", aside: "Every hour the client causes is claimed", cols: ["Date", "What happened", "Hours", "Notice sent", "Claim"], flag: 3, rows: [["14 Oct", "Rain: ramp closed (force majeure)", "72", "Yes, 15 Oct", "R0.4m, awaiting sign-off"], ["2 Dec", "Waiting on client blast", "6", "Yes, 3 Dec", "R46k"], ["9 Dec", "Client weighbridge down", "4", "Missing", "Not claimed yet"]] },
  },
  production: {
    lead: "Every shift captures loads, hours and delays by machine; the time model and tonnes come from this.",
    captures: [["Shift logs submitted", 26, 28, "Supervisor tablets", "Night shift 9 Dec: HT-04, HT-09"], ["Loads captured by truck", 1840, 1902, "Truck dispatch", "62 loads from paper tickets"], ["Delays coded to a cause", 41, 47, "Shift log", "6 delays coded as 'other'"], ["Pre-start checks done", 27, 28, "Operator app", "LD-02 missing on day shift"]],
    processes: [{ name: "Shift handover", cadence: "Every shift", due: "18:00 today", owner: "Shift supervisor", steps: [["Loads and hours closed", "done", "Supervisor", "17:30"], ["Delays coded", "doing", "Supervisor", "17:45"], ["Machine status handed over", "todo", "Supervisor", "18:00"], ["Night plan confirmed", "todo", "Night supervisor", "18:15"]] }],
    table: { title: "Shift log, day shift today", aside: "By machine", cols: ["Machine", "Operator", "Loads", "Hours worked", "Delays coded", "Pre-start"], flag: 4, rows: [["HT-01", "S. Nkosi", "38", "10.5", "Yes", "Done"], ["HT-04", "M. Dube", "31", "9.0", "Missing", "Done"], ["HT-07", "–", "0", "0", "Yes: breakdown", "Done"], ["EX-01", "T. Mahlangu", "214", "10.8", "Yes", "Done"], ["LD-02", "B. Zulu", "–", "8.0", "Yes", "Missing"]] },
  },
  engineering: {
    lead: "Every stoppage is captured with a cause and a work order; planned work is scheduled and closed with evidence.",
    captures: [["Breakdowns with a cause captured", 11, 13, "Downtime capture", "HT-07, DR-02"], ["Breakdowns with a work order", 10, 13, "Maintenance system", "3 without a job card"], ["Services done on time this week", 9, 10, "Service schedule", "HT-03 250 h service 2 days late"], ["Job cards closed with parts and hours", 18, 22, "Job cards", "4 open with no parts booked"]],
    processes: [{ name: "Weekly maintenance plan", cadence: "Weekly", due: "Friday 12:00", owner: "Maintenance planner", steps: [["Backlog reviewed", "done", "Planner", "Mon"], ["Parts confirmed", "doing", "Stores", "Wed"], ["Plan agreed with Production", "todo", "Engineering manager", "Thu"], ["Plan issued to crews", "todo", "Planner", "Fri"]] }],
    table: { title: "Downtime capture", aside: "Machines stopped in the last 48 hours", cols: ["Machine", "Down since", "Cause", "Work order", "Parts", "Back in"], flag: 3, rows: [["HT-07", "Today 04:10", "Hydraulic pump, second failure", "WO-4471", "Waiting: pump from OEM", "Thu"], ["DR-02", "Yesterday 15:30", "Missing", "Missing", "–", "Unknown"], ["HT-03", "Yesterday 09:00", "Service overrun", "WO-4466", "In stock", "Today 16:00"], ["EX-02", "Today 07:20", "Bucket teeth", "Missing", "In stock", "Today 12:00"]] },
  },
  supply: {
    lead: "Requests become orders, orders are received and matched, and stock is counted; sourcing and suppliers are below.",
    captures: [["Requests turned into orders within 2 days", 31, 36, "Requisitions", "5 waiting for quotes"], ["Deliveries received and booked", 44, 47, "Goods received notes", "3 delivered, not booked"], ["Cycle counts done this week", 40, 60, "Stores", "Tyres and lubes bays not counted"], ["Fuel issues captured by machine", 412, 420, "Fuel bowser app", "8 issues from paper"]],
    processes: [{ name: "Monthly stock count", cadence: "Monthly", due: "31 Dec", owner: "Stores controller", steps: [["Count sheets issued", "done", "Stores", "29 Dec"], ["Count done", "todo", "Stores", "31 Dec"], ["Variances checked", "todo", "Stores controller", "2 Jan"], ["Adjustments approved", "todo", "Finance manager", "3 Jan"]] }],
    table: { title: "Requests waiting", aside: "Oldest first", cols: ["Request", "For", "Raised", "Route", "Order"], flag: 4, rows: [["Hydraulic pump, PC2000", "Engineering", "8 Dec", "Quotes", "Missing"], ["Air filters x 20", "Engineering", "9 Dec", "Catalogue", "PO-2291"], ["Reflective vests x 40", "Safety", "9 Dec", "Quotes", "Missing"], ["Diesel 60 kL", "Production", "10 Dec", "Contract", "PO-2293"]] },
  },
  safety: {
    lead: "Checks, observations and inspections are captured every shift; incidents are reported and investigated.",
    captures: [["Task observations", 18, 20, "Safety app", "2 for night shift"], ["Critical control checks", 46, 48, "Checklists", "Berms on ramp 3, isolation on HT-07"], ["Workplace inspections", 5, 6, "Inspection forms", "Workshop inspection due"], ["Near misses investigated within 48 h", 5, 6, "Incident register", "Near miss 8 Dec still open"]],
    processes: [{ name: "Incident investigation: light vehicle near miss", cadence: "Per incident", due: "12 Dec", owner: "Safety officer", steps: [["Reported", "done", "Operator", "8 Dec"], ["Scene secured and photos", "done", "Supervisor", "8 Dec"], ["Root cause (5 whys)", "late", "Safety officer", "10 Dec"], ["Actions agreed", "todo", "Mine manager", "12 Dec"], ["Lessons shared at pre-shift", "todo", "Supervisors", "13 Dec"]] }],
    table: { title: "Critical control checks, today", aside: "By control", cols: ["Control", "Area", "Checked by", "Result"], flag: 3, rows: [["Haul road berms", "Ramp 3", "–", "Missing"], ["Isolation and lock-out", "Workshop, HT-07", "–", "Missing"], ["Speed limits", "Haul road", "J. Mokoena", "Pass"], ["Tip edge windrow", "Dump 2", "J. Mokoena", "Pass"]] },
  },
  people: {
    lead: "Who is here, who is not, who joined and who left. Capacity is checked against the plan every shift.",
    captures: [["Attendance captured, today", 172, 186, "Clock-in", "14 not clocked: 9 leave, 3 sick, 2 unknown"], ["Leave approved before the day", 9, 11, "Leave forms", "2 same-day requests"], ["Exit interviews done", 1, 2, "HR", "Resigned operator, 4 Dec"], ["Medicals and licences current", 178, 186, "HR register", "8 expire within 30 days"]],
    processes: [
      { name: "Monthly payroll", cadence: "Monthly", due: "Pay day 24 Dec", owner: "Payroll officer", steps: [["Timesheets closed", "done", "Supervisors", "15 Dec"], ["Overtime approved", "doing", "Managers", "17 Dec"], ["Payroll run and checked", "todo", "Payroll officer", "19 Dec"], ["Approved and paid", "todo", "Finance manager", "23 Dec"]] },
      { name: "Recruit 2 night-shift operators", cadence: "Vacancy", due: "15 Jan", owner: "HR officer", steps: [["Request approved", "done", "Managing director", "1 Dec"], ["Advertised", "done", "HR officer", "3 Dec"], ["Interviews and trade tests", "doing", "Production", "16 Dec"], ["Offer and medical", "todo", "HR officer", "8 Jan"], ["Induction", "todo", "Safety", "15 Jan"]] },
    ],
    table: { title: "Attendance and capacity by crew, today", aside: "Seats to fill against operators here", cols: ["Crew", "Rostered", "Here", "Absent", "Seats to fill", "Cover"], flag: 5, rows: [["Day: trucks", "28", "26", "1 sick, 1 leave", "14", "Yes"], ["Day: loading", "8", "8", "–", "4", "Yes"], ["Night: trucks", "26", "22", "2 unknown, 2 leave", "14", "Missing"], ["Workshop", "22", "21", "1 sick", "–", "Yes"], ["Drill and blast", "14", "13", "1 leave", "4", "Yes"]] },
  },
  esg: {
    lead: "Meter readings, monitoring and community contacts are captured as they happen.",
    captures: [["Meter readings: diesel, water, power", 28, 30, "Meters", "Water meter at the dam, 2 days"], ["Dust monitoring samples", 4, 4, "Monitors", ""], ["Waste manifests filed", 6, 7, "Waste contractor", "Used oil collection 5 Dec"], ["Community contacts logged", 3, 3, "Grievance log", ""]],
    processes: [{ name: "Quarterly environmental report", cadence: "Quarterly", due: "15 Jan", owner: "ESG officer", steps: [["Readings closed for the quarter", "doing", "ESG officer", "31 Dec"], ["Emissions calculated", "todo", "ESG officer", "5 Jan"], ["Client template filled", "todo", "ESG officer", "10 Jan"], ["Signed off and sent", "todo", "Mine manager", "15 Jan"]] }],
    table: { title: "Readings this week", aside: "By meter", cols: ["Meter", "Last reading", "Taken", "Status"], flag: 3, rows: [["Diesel tank 1", "62 400 L", "Today", "Captured"], ["Dam water", "–", "8 Dec", "Missing"], ["Workshop power", "18 420 kWh", "Today", "Captured"]] },
  },
  legal: {
    lead: "Obligations, permits and contract dates are worked through as they fall due.",
    captures: [["Obligations due this month done", 14, 16, "Obligations register", "Water use return; COIDA renewal"], ["Permits current", 11, 12, "Permit register", "Blasting permit renews 20 Dec"], ["Contracts with owners and dates", 18, 18, "Contract register", ""]],
    processes: [{ name: "Drill and blast contract renewal", cadence: "Contract", due: "31 Dec notice", owner: "Contract manager", steps: [["Terms reviewed (onerous, 47)", "done", "Legal", "5 Dec"], ["New terms proposed: escalation and minimum", "doing", "Contract manager", "14 Dec"], ["Client response", "todo", "Client", "21 Dec"], ["Renew or give notice", "todo", "Managing director", "31 Dec"]] }],
    table: { title: "Due in the next 30 days", aside: "From the obligations register", cols: ["Obligation", "To", "Due", "Owner", "Status"], flag: 4, rows: [["Water use return", "Water and Sanitation", "15 Dec", "ESG officer", "Late"], ["Blasting permit renewal", "Mineral resources", "20 Dec", "Drill and blast manager", "In progress"], ["COIDA letter of good standing", "Labour", "31 Dec", "HR officer", "Late"], ["Drill and blast notice", "Inyanga Coal", "31 Dec", "Contract manager", "In progress"]] },
  },
  it: {
    lead: "Data flows in from site every shift, backups run and access is kept tidy.",
    captures: [["Tablets synced by 08:00", 21, 23, "Device sync", "Tablets T-14 and T-19"], ["Backups completed", 7, 7, "Backup log", ""], ["Access requests handled within a day", 5, 6, "Service desk", "New planner's login"], ["Support requests closed", 17, 20, "Service desk", "3 open over 2 days"]],
    processes: [{ name: "Quarterly access review", cadence: "Quarterly", due: "20 Dec", owner: "IT administrator", steps: [["User list pulled", "done", "IT", "10 Dec"], ["Managers confirm access", "doing", "Managers", "17 Dec"], ["Leavers removed", "todo", "IT", "19 Dec"], ["Signed off", "todo", "Finance manager", "20 Dec"]] }],
    table: { title: "Devices on site", aside: "Shift data capture", cols: ["Device", "Used by", "Last sync", "Status"], flag: 3, rows: [["T-11", "Day supervisor", "Today 06:12", "Synced"], ["T-14", "Night supervisor", "8 Dec", "Missing"], ["T-19", "Workshop", "9 Dec", "Missing"], ["Bowser app", "Fuel attendant", "Today 07:40", "Synced"]] },
  },
};

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 100);
const tone = (p) => (p >= 95 ? T.good : p >= 85 ? T.warn : T.bad);
export const captureScore = (id) => { const c = EXECUTE[id].captures; return Math.round(c.reduce((n, x) => n + pct(x[1], x[2]), 0) / c.length); };

function Ring({ value, color, size = 64 }) {
  const r = size / 2 - 6, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#EEE" strokeWidth="7" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${(value / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fontSize="14" fontWeight="800" fill={T.ink}>{value}%</text>
    </svg>
  );
}

const STEP = { done: [T.good, CircleCheck, "Done"], doing: [P.petrol, CircleDot, "In progress"], todo: ["#BDBDBD", Circle, "To do"], late: [T.bad, TriangleAlert, "Late"] };

function Process({ p, color }) {
  const done = p.steps.filter((s) => s[1] === "done").length;
  return (
    <div style={{ background: "#fff", border: `1px solid ${T.line}`, borderLeft: `5px solid ${color}`, borderRadius: 12, padding: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "baseline" }}>
        <strong style={{ color: T.ink, fontSize: 14 }}>{p.name}</strong>
        <span style={{ fontSize: 12, color: T.muted }}>{p.cadence}. {p.due}. Owner: {p.owner}</span>
      </div>
      <div style={{ display: "flex", alignItems: "flex-start", marginTop: 12, overflowX: "auto", paddingBottom: 2 }}>
        {p.steps.map(([s, st, who, when], i) => {
          const [c, I, l] = STEP[st];
          return (
            <React.Fragment key={s}>
              <div style={{ flex: "1 0 110px", display: "grid", justifyItems: "center", textAlign: "center", gap: 4 }} title={`${s}: ${l}`}>
                <span style={{ width: 30, height: 30, borderRadius: 15, background: st === "todo" ? "#fff" : tint(c, "1F"), border: `2px solid ${c}`, display: "grid", placeItems: "center" }}><I size={15} color={c} aria-hidden="true" /></span>
                <div style={{ fontSize: 12, fontWeight: 600, color: T.ink, lineHeight: 1.3 }}>{s}</div>
                <div style={{ fontSize: 11, color: st === "late" ? T.bad : T.muted }}>{who}, {when}</div>
              </div>
              {i < p.steps.length - 1 && <div style={{ flex: "0 0 18px", height: 2, background: st === "done" ? T.good : T.line, marginTop: 15 }} />}
            </React.Fragment>
          );
        })}
      </div>
      <div style={{ height: 5, background: "#EEE", borderRadius: 3, marginTop: 10 }}><div style={{ width: `${(done / p.steps.length) * 100}%`, height: 5, background: color, borderRadius: 3 }} /></div>
      <div style={{ fontSize: 11, color: T.muted, marginTop: 4 }}>{done} of {p.steps.length} steps done</div>
    </div>
  );
}

const BAD = /^(Missing|No|Late|Unknown|To raise)/;

/** One function's Execute workspace. */
export function ExecuteWorkspace({ mod }) {
  const e = EXECUTE[mod.id];
  const [rows, setRows] = useState(e.table.rows);
  // Each capture is counted against what was expected today; the banner counts complete captures, not an average of unlike things.
  const complete = e.captures.filter((x) => x[1] >= x[2]).length;
  const gaps = rows.filter((r) => r.some((c) => BAD.test(c))).length;
  return (
    <>
      <Banner title={`${mod.label}: doing the work`} sub={e.lead} icon={mod.icon} color={mod.color} aside={<Pill color="#fff" bg="rgba(255,255,255,0.18)">{complete} of {e.captures.length} captures complete today</Pill>} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12 }}>
        {e.captures.map(([what, got, of, src, missing]) => {
          const p = pct(got, of);
          return (
            <div key={what} style={{ display: "grid", gridTemplateColumns: "64px 1fr", gap: 12, alignItems: "center", background: "#fff", border: `1px solid ${T.line}`, borderRadius: 14, padding: 12 }}>
              <Ring value={p} color={tone(p)} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: T.ink, lineHeight: 1.3 }}>{what}</div>
                <div style={{ fontSize: 12, color: T.body }}>{got.toLocaleString("en-ZA")} of {of.toLocaleString("en-ZA")}</div>
                <div style={{ fontSize: 11, color: missing ? T.bad : T.good, marginTop: 2 }}>{missing || "Complete"}</div>
                <div style={{ fontSize: 11, color: T.muted }}>From: {src}</div>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
        <div style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, color: T.ink, fontSize: 15 }}><ClipboardList size={18} color={mod.color} aria-hidden="true" /> Processes running</div>
          {e.processes.map((p) => <Process key={p.name} p={p} color={mod.color} />)}
        </div>
        <Card title={e.table.title} aside={`${e.table.aside}. ${gaps} with gaps.`}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>{e.table.cols.map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{rows.map((r, i) => (
                <tr key={i} style={{ background: r.some((c) => BAD.test(c)) ? tint(T.bad, "0A") : "transparent" }}>
                  {r.map((c, j) => (
                    <td key={j} style={{ ...td, fontWeight: j === 0 ? 700 : 400, color: j === 0 ? T.ink : T.body }}>
                      {BAD.test(c) ? (
                        <button onClick={() => setRows(rows.map((x, k) => (k === i ? x.map((y, m) => (m === j ? "Captured" : y)) : x)))} title="Capture now" style={{ border: `1px dashed ${T.bad}`, background: T.badSoft, color: T.bad, borderRadius: 999, padding: "2px 9px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{c}: capture</button>
                      ) : c === "Captured" ? <Pill color={T.good} bg={T.goodSoft}>Captured</Pill> : c}
                    </td>
                  ))}
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Red cells are still to capture. In the live Growth Suite each opens the capture form or the source system.</div>
        </Card>
      </div>
    </>
  );
}

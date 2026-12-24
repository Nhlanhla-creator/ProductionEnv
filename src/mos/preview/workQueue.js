/**
 * "My work and exceptions": the first thing on Execute for every function. One queue of what needs doing, who has it
 * now and by when. Each step says whether a Person does it, the System does it, or it is a Handoff to someone else.
 * Statuses: due, overdue, missing (expected record not in), failed (record in, check failed), waiting on someone else,
 * passed or done, and not applicable (with a reason). Sample starting items; changes are saved with the company.
 */
import React, { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { T, Card, Pill, ModuleTag, tint, th, td, PREVIEW_TODAY, actionState, actionDue, todayFor } from "./ui";
import { moduleById } from "./data";
import { useSetup } from "./setup";
import { useSessionPart, peekSession } from "./session";
import { ActionEditor, useActions } from "./actions";

// [id, title, next step, step type, who has it now, accountable owner, days from today (negative = late), status, primary action, source, evidence]
const Q = {
  finance: [
    ["f1", "Claim for November load and haul not yet invoiced", "Get the signed weighbridge summary from Production", "Handoff", "Production: T. Mokoena", "Financial manager", -2, "overdue", "Mark summary received", "Billing calendar", "Signed weighbridge summary"],
    ["f2", "Inyanga receipt R6.2m expected Monday", "Confirm the payment date with the customer's creditors clerk", "Person", "Credit controller", "Financial manager", 1, "due", "Record confirmed date", "13-week cash forecast", "Customer remittance or email"],
    ["f3", "Bank statement for 10 December not matched", "Match 14 unallocated receipts", "System", "Bank import", "Bookkeeper", 0, "missing", "Re-run the bank match", "Bank feed", "Bank statement"],
    ["f4", "Supplier payment run, Thursday 17 December", "Approve 23 invoices (R3.1m) by Wednesday", "Person", "Managing director", "Financial manager", 5, "due", "Approve the run", "Payables", "Matched order, delivery and invoice"],
    ["f5", "Covenant certificate to the bank", "Prepare DSCR workings for Q4", "Person", "Financial manager", "Managing director", 12, "waiting", "Open workings", "Facility agreement, clause 14", "Signed covenant certificate"],
    ["f6", "Asset finance application: two haul trucks", "Upload management accounts to the funder pack", "Person", "Financial manager", "Managing director", 4, "due", "Open the funding case", "Funding case", "Management accounts, quotes"],
  ],
  commercial: [
    ["c1", "Pit 6 extension bid due 18 December", "Get the bank guarantee letter", "Handoff", "Bank: relationship manager", "Commercial manager", 7, "waiting", "Chase the bank", "Bid register", "Bank guarantee letter"],
    ["c2", "Monthly customer scorecard from Inyanga", "Record the score and comments", "Person", "Contract manager", "Commercial manager", -1, "missing", "Record scorecard", "Customer contract, schedule 3", "Customer scorecard"],
    ["c3", "Rate review notice for 2027", "Send the fuel escalation claim", "Person", "Commercial manager", "Managing director", 5, "due", "Draft the claim", "Contract, clause 9 (escalation)", "Escalation calculation"],
    ["c4", "Drill and blast renewal notice", "Decide renew or renegotiate", "Person", "Managing director", "Commercial manager", 20, "due", "Record decision", "Contract register", "Board decision"],
  ],
  production: [
    ["p1", "Night shift loads for 10 December not captured for HT-04 and HT-09", "Supervisor completes the shift log", "Person", "Night supervisor: M. Dube", "Mine overseer", -1, "missing", "Open shift log", "Supervisor tablet", "Shift log"],
    ["p2", "Six delays coded as 'other'", "Recode to a real cause", "Person", "Day supervisor: S. Nkosi", "Mine overseer", 0, "failed", "Recode delays", "Delay codes", "Delay record"],
    ["p3", "Weekly tonnes recovery plan, week 51", "Submit the plan to the weekly RAP", "Person", "Mine overseer", "Contract manager", 3, "due", "Open plan", "Weekly plan", "Approved plan"],
    ["p4", "Weighbridge file for 10 December", "Imports automatically at 06:00", "System", "Weighbridge import", "Tally clerk", 0, "passed", "View import", "Weighbridge", "Weighbridge file"],
  ],
  engineering: [
    ["e1", "HT-07 hydraulic pump: second failure", "Fit the new pump when it arrives (expected 13 Dec)", "Person", "Fitter: K. Venter", "Engineering manager", 0, "due", "Record job done", "Work order WO-4471", "Job card and photos"],
    ["e2", "DR-02 250-hour service not in the line-up", "Book it into Friday night", "Handoff", "Mine overseer", "Maintenance planner", 1, "waiting", "Book service", "Service plan", "Updated line-up"],
    ["e3", "Five jobs waiting for parts", "Expedite with Stores", "Handoff", "Stores officer", "Engineering manager", -3, "overdue", "Open jobs", "Work orders", "Parts received"],
    ["e4", "Lifting equipment load test, crane CR-01", "Book the competent person", "Person", "Maintenance planner", "Engineering manager", 26, "due", "Book test", "Critical events", "Load test certificate"],
  ],
  supply: [
    ["s1", "Tyre tender: recommendation made, award not yet approved", "Managing director approves the award (above R250k)", "Person", "Managing director", "Supply manager", 2, "due", "Record approval", "Sourcing event TND-07", "Signed adjudication report"],
    ["s2", "Hydraulic pumps: none in stock, HT-07 down", "Chase the third quote, then order two pumps", "Person", "Buyer", "Stores officer", -1, "overdue", "Chase quote", "Request for quotes, 8 Dec", "Purchase order"],
    ["s3", "Delivery note not matched to invoice (Tyre Corp SA)", "Get the signed delivery note from site", "Handoff", "Site clerk", "Buyer", 0, "missing", "Mark received", "Three-way match", "Signed delivery note"],
    ["s5", "Reflective vests request waiting 2 days for approval", "Approve or send back", "Person", "Financial manager", "Buyer", -1, "overdue", "Approve", "Delegations register: up to R250k", "Approval record"],
    ["s4", "PPE quotes close 18 December", "Compare quotes", "Person", "Buyer", "Stores officer", 7, "due", "Open quotes", "Sourcing event RFQ-12", "Quote comparison"],
  ],
  safety: [
    ["sa1", "Berm height check, Pit 2 ramp 3: not done on day shift", "Supervisor does the check before loading starts", "Person", "Day supervisor: S. Nkosi", "SHEQ officer", 0, "missing", "Record check", "Critical control plan", "Check record and photo"],
    ["sa2", "Isolation check, workshop bay 2: failed", "Stop the job and re-isolate; engineering foreman to verify", "Handoff", "Engineering foreman", "SHEQ officer", 0, "failed", "Record re-isolation", "Critical control plan", "Signed isolation card"],
    ["sa3", "Near miss NM-118: light vehicle and haul truck at intersection", "Classify and start the investigation", "Person", "SHEQ officer", "Mine overseer", 2, "due", "Classify", "Incident register", "Statements, photos"],
    ["sa4", "Two new operators: induction and competency sign-off", "Trainer signs off competency", "Handoff", "Trainer: P. Sithole", "SHEQ officer", 3, "waiting", "Record sign-off", "Readiness register", "Competency certificate"],
    ["sa5", "Pre-start checks, day shift", "26 of 28 done", "System", "Operator app", "Day supervisor", 0, "passed", "View checks", "Operator app", "Pre-start records"],
  ],
  people: [
    ["pe1", "Two night-shift trucks without operators", "Assign relief operators", "Person", "Mine overseer", "HR manager", 0, "failed", "Assign relief", "Roster and attendance", "Updated roster"],
    ["pe2", "Clock-ins for 14 people on day shift not matched", "Supervisor confirms present or absent", "Person", "Day supervisor", "HR officer", 0, "missing", "Confirm attendance", "Clock-in system", "Attendance record"],
    ["pe3", "Payroll inputs close Monday", "Approve overtime for week 50", "Person", "Mine overseer", "Payroll officer", 2, "due", "Approve overtime", "Payroll calendar", "Approved timesheets"],
    ["pe4", "Offer accepted: two operators", "Start onboarding: medicals and induction", "System", "Growth Suite", "HR officer", 5, "waiting", "Open onboarding", "Recruitment", "Signed offers"],
    ["pe5", "Payroll submission to Payroll Plus", "Submit by Tuesday 12:00", "Handoff", "Payroll Plus (supplier)", "Payroll officer", 4, "due", "Mark submitted", "Payroll calendar", "Submission reference"],
  ],
  esg: [
    ["es1", "Dam water reading for November missing", "Site operator takes and logs the reading", "Person", "Site operator", "Environmental officer", -4, "missing", "Log reading", "Monitoring plan", "Reading and photo"],
    ["es2", "Community grievance G-031: dust at Leeukop village", "Respond to the complainant", "Person", "Corporate affairs lead", "Managing director", 3, "due", "Record response", "Grievance register", "Response letter"],
    ["es3", "Waste manifest for used oil, November", "Get the manifest from the waste contractor", "Handoff", "Waste contractor", "Environmental officer", -2, "overdue", "Mark received", "Waste register", "Safe disposal certificate"],
    ["es4", "Quarterly ESG report to the customer", "Compile the pack", "Person", "Corporate affairs lead", "Managing director", 14, "due", "Open pack", "Customer report profile", "Approved pack"],
  ],
  legal: [
    ["l1", "Water use licence renewal", "Lodge the renewal application", "Handoff", "Mokoena Attorneys (supplier)", "Company secretary", 62, "waiting", "Chase counsel", "Obligations register", "Lodged application and receipt"],
    ["l2", "Drill and blast contract: notice deadline 31 December", "Decide renew or exit by 20 December (our cut-off)", "Person", "Managing director", "Company secretary", 9, "due", "Record decision", "Contract, clause 21", "Signed notice"],
    ["l3", "CIPC annual return", "File the return", "Person", "Company secretary", "Managing director", 33, "due", "Mark filed", "Obligations register", "CIPC confirmation"],
    ["l4", "Advice: subcontracting the Sable trial", "Counsel to reply", "Handoff", "Mokoena Attorneys (supplier)", "Commercial manager", -2, "overdue", "Chase counsel", "Legal request LR-14", "Written advice"],
  ],
  it: [
    ["i1", "Weighbridge PC patch", "Patch on Sunday's change window", "Handoff", "Netsure IT Services (supplier)", "IT coordinator", 2, "waiting", "Confirm window", "Change calendar", "Patch report"],
    ["i2", "Leaver: R. Pillay (last day 10 December)", "Remove access; laptop LT-022 not yet returned", "Person", "IT coordinator", "HR officer", -1, "overdue", "Record laptop returned", "Leaver checklist", "Access removal log, signed return"],
    ["i3", "Backup restore test, November", "Restore last night's backup to a test machine", "Person", "Netsure IT Services (supplier)", "IT coordinator", -6, "missing", "Record test result", "Backup plan", "Restore test record"],
    ["i4", "Tablet sync, Pit 5", "Two tablets have not synced since 06:00", "System", "Device monitor", "IT coordinator", 0, "failed", "Open devices", "Device register", "Sync log"],
  ],
};

export const QSTATUS = {
  overdue: ["Overdue", T.bad], failed: ["Failed check", T.bad], missing: ["Missing record", "#B0683A"], due: ["Due", T.warn],
  waiting: ["Waiting on someone else", "#5F7D95"], passed: ["Done", T.good], na: ["Not applicable", "#9E9E9E"],
};
const NEEDS = ["overdue", "failed", "missing", "due"];
const TYPE_COLOR = { Person: "#3E2723", System: "#5F7D95", Handoff: "#7E4F7A" };
const when = (d) => (d < 0 ? `${-d} day${d < -1 ? "s" : ""} late` : d === 0 ? "Today" : d === 1 ? "Tomorrow" : `In ${d} days`);
const dateOf = (d) => { const x = new Date(PREVIEW_TODAY); x.setDate(x.getDate() + d); return x.toLocaleDateString("en-ZA", { day: "numeric", month: "short" }); };

function itemsFor(mod) {
  const ids = mod ? [mod.id] : Object.keys(Q);
  return ids.flatMap((id) => (Q[id] || []).map(([key, title, next, type, now, owner, d, status, action, source, evidence]) => ({ key, module: id, title, next, type, now, owner, d, status, action, source, evidence })));
}

/** Open actions from the one register, shown as work. They are changed in the register, never copied here. */
function actionItems(actions, mod) {
  return actions.filter((a) => a.status !== "done" && (!mod || a.module === mod.id)).map((a) => {
    const late = actionState(a) === "overdue", due = actionDue(a);
    return { key: `action:${a.home ? `${a.home.meetingId}/${a.home.actionId}` : a.id}`, act: a, module: a.module, title: a.text, next: "Update it, or close it with evidence", type: "Person", now: a.owner, owner: a.owner,
      d: due ? Math.round((due - todayFor(a)) / 86400000) : 0, day: a.due, noDate: !due, status: late ? "overdue" : "due", source: `Action ${a.id}, raised in ${a.source}`, evidence: "What shows it is done" };
  }).filter((x) => mod || x.status === "overdue");
}

/** The queue for one function, or the exceptions across every function on the whole-company view. */
export function WorkQueue({ mod }) {
  const { sourcing } = useSetup();
  // The whole-company view keeps the exceptions it opened with, so one you have just dealt with moves to Done instead of vanishing.
  const [exceptions] = useState(() => new Set((peekSession("queue:items") || itemsFor(null)).filter((x) => NEEDS.slice(0, 3).includes(x.status)).map((x) => x.key)));
  const [edit, setEdit] = useState(null);
  const register = useActions();
  const [tasks, setItems] = useSessionPart("queue:items", () => itemsFor(null), (x) => (mod ? x.module === mod.id : exceptions.has(x.key)));
  const items = [...tasks, ...actionItems(register ? register.actions : [], mod)];
  const [view, setView] = useState("needs");
  const [open, setOpen] = useState(null);
  const [reason, setReason] = useState("");
  const set = (key, patch) => setItems(tasks.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const counts = { needs: items.filter((x) => NEEDS.includes(x.status)).length, waiting: items.filter((x) => x.status === "waiting").length, done: items.filter((x) => ["passed", "na"].includes(x.status)).length, all: items.length };
  const rows = items.filter((x) => (view === "needs" ? NEEDS.includes(x.status) : view === "waiting" ? x.status === "waiting" : view === "done" ? ["passed", "na"].includes(x.status) : true))
    .sort((a, b) => NEEDS.indexOf(a.status) - NEEDS.indexOf(b.status) || a.d - b.d);
  const outsourced = mod && sourcing[mod.id] && sourcing[mod.id].how !== "inhouse" ? sourcing[mod.id] : null;
  const chip = (id, label) => <button key={id} aria-pressed={view === id} onClick={() => setView(id)} style={{ border: `1px solid ${view === id ? T.shale : T.line}`, background: view === id ? T.shale : "#fff", color: view === id ? "#fff" : T.ink, borderRadius: 999, padding: "5px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{label} ({counts[id]})</button>;
  return (
    <Card title={mod ? `${mod.label}: my work and exceptions` : "Exceptions across every function"} aside={mod ? "What needs doing, who has it now and by when" : "Overdue, failed and missing items only; open a function for its full queue"} accent={mod?.color}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
        {chip("needs", "Needs action")}{chip("waiting", "Waiting on others")}{chip("done", "Done")}{chip("all", "All")}
        {outsourced && <span style={{ marginLeft: "auto", fontSize: 12, color: T.muted, alignSelf: "center" }}>{outsourced.supplier} does part of this work; you stay accountable.</span>}
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
          <thead><tr>{["", "Status", "Item and next step", "Who has it now", "Accountable", "Due"].map((h, i) => <th key={i} style={th}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((x) => {
            const [label, c] = QSTATUS[x.status]; const isOpen = open === x.key;
            return (
              <React.Fragment key={x.key}>
                <tr style={{ background: isOpen ? tint(c, "0D") : "transparent" }}>
                  <td style={{ ...td, width: 28 }}><button onClick={() => setOpen(isOpen ? null : x.key)} aria-expanded={isOpen} aria-label={`${isOpen ? "Hide" : "Show"} details: ${x.title}`} style={{ border: "none", background: "none", cursor: "pointer", padding: 0, display: "grid" }}>{isOpen ? <ChevronDown size={16} color={T.muted} /> : <ChevronRight size={16} color={T.muted} />}</button></td>
                  <td style={{ ...td, whiteSpace: "nowrap" }}><span style={{ display: "inline-block", borderLeft: `4px solid ${c}`, paddingLeft: 7, fontSize: 12, fontWeight: 800, color: c }}>{label}</span></td>
                  <td style={{ ...td, minWidth: 260 }}>
                    <div style={{ fontWeight: 700, color: T.ink }}>{x.title}</div>
                    <div style={{ fontSize: 12, color: T.body, marginTop: 2 }}>Next: {x.next}</div>
                    {!mod && <div style={{ marginTop: 4 }}><ModuleTag module={moduleById(x.module)} /></div>}
                  </td>
                  <td style={td}><span style={{ fontSize: 10, fontWeight: 800, color: "#fff", background: TYPE_COLOR[x.type], borderRadius: 5, padding: "1px 6px", marginRight: 6 }}>{x.type}</span><span style={{ fontSize: 13, color: T.ink }}>{x.now}</span></td>
                  <td style={{ ...td, fontSize: 13 }}>{x.owner}</td>
                  <td style={{ ...td, whiteSpace: "nowrap", fontWeight: 700, color: x.d < 0 && NEEDS.includes(x.status) ? T.bad : T.ink }}>{x.act ? x.day : dateOf(x.d)}<div style={{ fontSize: 11, fontWeight: 500, color: T.muted }}>{x.noDate ? "" : when(x.d)}</div></td>
                </tr>
                {isOpen && (
                  <tr><td colSpan={6} style={{ ...td, background: tint(c, "0D") }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10, fontSize: 13, marginBottom: 10 }}>
                      <div><div style={{ fontSize: 11, color: T.muted }}>Comes from</div>{x.source}</div>
                      <div><div style={{ fontSize: 11, color: T.muted }}>Evidence needed to close</div>{x.evidence}</div>
                      <div><div style={{ fontSize: 11, color: T.muted }}>Step type</div>{x.type === "Person" ? "A person does this step" : x.type === "System" ? "Growth Suite or a connected system does this step" : "Handed to someone else; we follow up"}</div>
                    </div>
                    {x.act ? <button onClick={() => setEdit(x.act)} style={{ border: "none", background: T.shale, color: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Update this action</button> : <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                      <button onClick={() => { set(x.key, { status: "passed" }); setOpen(null); }} style={{ border: "none", background: T.shale, color: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{x.action}</button>
                      {x.status !== "waiting" && <button onClick={() => set(x.key, { status: "waiting", type: "Handoff" })} style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer", color: T.ink }}>Hand off</button>}
                      <input aria-label="Reason it does not apply" placeholder="Reason it does not apply" value={reason} onChange={(e) => setReason(e.target.value)} style={{ border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 12, minWidth: 200 }} />
                      <button disabled={!reason.trim()} onClick={() => { set(x.key, { status: "na", next: `Not applicable: ${reason.trim()}` }); setReason(""); setOpen(null); }} style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: reason.trim() ? "pointer" : "not-allowed", color: reason.trim() ? T.ink : T.muted }}>Mark not applicable</button>
                    </div>}
                  </td></tr>
                )}
              </React.Fragment>
            );
          })}
          {!rows.length && <tr><td colSpan={6} style={{ ...td, color: T.muted }}>{view === "needs" ? "Nothing needs action right now." : "Nothing here."}</td></tr>}</tbody>
        </table>
      </div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 11, color: T.muted, marginTop: 8 }}>
        <span>Missing record: we expected it and it is not in. Failed check: it is in, but the check failed. Not applicable needs a reason.</span>
        <span><Pill color="#fff" bg={TYPE_COLOR.Person}>Person</Pill> <Pill color="#fff" bg={TYPE_COLOR.System}>System</Pill> <Pill color="#fff" bg={TYPE_COLOR.Handoff}>Handoff</Pill></span>
      </div>
      {edit && <ActionEditor a={edit} onClose={() => setEdit(null)} />}
    </Card>
  );
}

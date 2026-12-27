/**
 * Start here: step-by-step guides by role (agreed 12 Dec 2026).
 * MD and company admin: setup order, then baseline, direction, rhythm and improvement.
 * Functional heads and supervisors: their own routines. Data capturers: one short, phone-friendly card per task.
 * The guide follows the person's Growth Suite role (Access and roles); the MD and admins can open any role's guide.
 */
import React from "react";
import { T, Card, Pill } from "./ui";
import { useSession } from "./setupEdit";
import { useCompany } from "./setup";
import { useAccess } from "./access";

const btn = { display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "5px 10px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" };
const dark = { ...btn, background: T.shale, color: "#fff", border: `1px solid ${T.shale}` };

// [id, title, why, path, when]
const SETUP = [
  ["sector", "Choose your sector pack", "It sets the words, equipment groups, downtime codes and starting KPIs for every other step.", "/mos/setup/sector-pack", "Day 1"],
  ["company", "Company and structure", "Sites, divisions and the names your organisation uses for them.", "/mos/setup/company", "Day 1"],
  ["contracts", "Contracts", "Scope, rates, volumes, service levels and who owns each kind of delay. Reports and invoices check against these.", "/mos/setup/contracts", "Week 1"],
  ["assets", "Assets and OEM data", "The fleet and each model's capacity, fuel burn and other maker figures, so targets are realistic.", "/mos/setup/assets", "Week 1"],
  ["teams", "Teams and shifts", "Shift pattern, crews and rosters, so every capture belongs to a shift.", "/mos/setup/teams", "Week 1"],
  ["people", "People and roles", "Who does what, and who reports to whom.", "/mos/setup/people", "Week 1"],
  ["access", "Access and roles", "Give each person a Growth Suite role, their functions and sites. Use Preview as to check what they see.", "/mos/setup/access", "Week 1"],
  ["data", "Data and history", "Connect your feeds and load up to 12 months of history for the baseline.", "/mos/setup/data-sources", "Week 1 to 2"],
  ["import", "Import and mapping review", "Answer every unclear mapping before anything is published.", "/mos/setup/import", "Week 2"],
  ["fields", "Capture fields", "Decide what is captured, by whom and by when. This becomes the capturers' daily work.", "/mos/setup/capture-fields", "Week 2"],
];
const BASELINE = [
  ["capture", "Capture every shift", "Two to four weeks of complete captures give you an honest starting point.", "/mos/execute", "Weeks 2 to 5"],
  ["reconcile", "Reconcile with what you had before", "Check the report against your old spreadsheets and invoices, and fix the gaps.", "/mos/report", "Week 4"],
];
const DIRECTION = [
  ["goals", "Vision and goals", "Where the organisation is going over three years, and the few goals that matter.", "/mos/strategy", "Week 4 to 6"],
  ["kpis", "KPIs and targets", "Start from the baseline. Each function head proposes; the MD approves.", "/mos/kpis", "Week 5 to 6"],
  ["forecast", "Forecast", "What you expect to deliver against contracts and capacity.", "/mos/forecast", "Week 6"],
  ["plan", "Plan", "Weekly and shift plans that add up to the forecast.", "/mos/plan", "Week 6"],
];
const RHYTHM = [
  ["meetings", "Meeting setup", "Choose the daily, weekly and monthly meetings that fit your size. Each function presents its own section.", "/mos/review", "From week 6"],
  ["actions", "Actions", "Every exception gets an owner and a date, and is followed from meeting to meeting.", "/mos/review", "Every meeting"],
];
const IMPROVE = [
  ["ci", "Continuous improvement", "Pick the constraint, value it, and run one improvement at a time.", "/mos/improvement", "From month 3"],
  ["academy", "Academy", "Close skills gaps, starting with supervisors who chair meetings.", "/mos/academy", "Ongoing"],
  ["fund", "Fundability and supplier passport", "Use the evidence you now have to approach funders and buyers.", "/mos/fundability", "From month 3"],
];

export const GUIDES = {
  md: { label: "Managing director", intro: "You set Growth Suite up once, build a baseline, then run the business on it. Delegate steps to the owners shown in Setup, and keep the approvals.", phases: [["Set up", [["checklist", "Finish the setup checklist", "Four short steps to start, three more when you have time.", "/mos/setup", "Week 1 to 2"]]], ["Baseline", BASELINE], ["Direction", DIRECTION], ["Rhythm", RHYTHM], ["Improve", IMPROVE]] },
  admin: { label: "Company admin", intro: "You manage who can use Growth Suite and what they can do, and you keep setup tidy.", phases: [["People and access", [
    ["invite", "Invite people", "Logins and invitations are in Settings, Team.", "", "As people join"],
    ["roles", "Give each person a role", "Choose the role, functions and sites. Add a custom role if none fits.", "/mos/setup/access", "As people join"],
    ["preview", "Check with Preview as", "Open a person's view and confirm they see only what they need.", "/mos/setup/access", "After every change"],
    ["leavers", "Remove leavers the same day", "Mark the person as left in People and roles.", "/mos/setup/people", "On the last day"],
  ]], ["Setup", SETUP.filter((s) => ["people", "fields", "import"].includes(s[0]))]] },
  head: { label: "Functional head", intro: "You run your own function in Growth Suite: targets, plans, approvals and your section of each meeting.", phases: [["Get ready", [
    ["check", "Check your function's setup", "Make sure your assets, people and capture fields are right before the baseline starts.", "/mos/setup", "Week 1 to 2"],
    ["kpis", "Propose your KPIs and targets", "Start from the baseline and the goals.", "/mos/kpis", "Week 5"],
    ["plan", "Plan and forecast", "Weekly plans that add up to the forecast.", "/mos/plan", "Every week"],
  ]], ["Every week", [
    ["approve", "Approve sign-offs and change requests", "Records are locked after sign-off; changes need your approval with a reason.", "/mos/execute", "Daily"],
    ["present", "Present your section", "Use the meeting screens in Review.", "/mos/review", "Weekly and monthly"],
    ["own", "Close your actions", "Every action you own has a date. Overdue ones show in the queue.", "/mos/review", "Weekly"],
  ]], ["Improve", IMPROVE.slice(0, 2)]] },
  supervisor: { label: "Supervisor", intro: "You make sure every shift is captured correctly and signed off, and you run the shift and daily meetings.", phases: [["Each shift", [
    ["before", "Before the shift: check the plan", "Know the targets, crews and machines for the shift.", "/mos/plan", "Start of shift"],
    ["during", "During the shift: check captures", "Make sure tally sheets and downtime are captured as they happen.", "/mos/execute", "During the shift"],
    ["signoff", "End of shift: sign off", "Check each draft and sign it off. After sign-off it is locked.", "/mos/execute", "End of shift"],
    ["changes", "Approve or reject change requests", "Check the reason and evidence. You cannot approve your own request.", "/mos/execute", "Same day"],
  ]], ["Each day", [
    ["daily", "Run the daily meeting", "Exceptions first; give each one an owner and a date.", "/mos/review", "Daily"],
    ["handover", "Hand over", "Carry open breakdowns and actions to the next shift.", "/mos/execute", "End of shift"],
  ]]] },
};

// One card per capture task, written for a phone on site.
export const TASKS = [
  { id: "tally", title: "Tally sheet: loads and tonnes", by: "Within an hour of shift end", need: ["Your shift and site", "Load count per truck", "Weighbridge tickets, if your site has one"], steps: ["Open Execute and choose your shift.", "Enter loads per truck, as they happen if you can.", "Add weighbridge ticket numbers next to the loads they belong to.", "Check the totals against your paper sheet.", "Save. Your supervisor signs it off."] },
  { id: "downtime", title: "Downtime", by: "When the machine stops, and again when it starts", need: ["Machine number", "Start and end time", "What happened, in a few words"], steps: ["Open Execute and choose Downtime.", "Pick the machine and the start time.", "Choose the reason code. If unsure, choose Unknown and describe it.", "Add the end time when it runs again.", "Save. Engineering confirms the cause later."] },
  { id: "fuel", title: "Fuel issued", by: "End of shift", need: ["Machine number", "Litres from the pump meter", "Hour meter reading"], steps: ["Open Execute and choose Fuel.", "Enter litres and the hour meter for each machine.", "Check the total against the pump meter.", "Save. Your supervisor signs it off."] },
  { id: "attendance", title: "Attendance", by: "Within 30 minutes of shift start", need: ["Crew list", "Who is present, absent or on leave"], steps: ["Open Execute and choose Attendance.", "Mark each person present, absent, sick or on leave.", "Add anyone standing in for someone else.", "Save. Your supervisor signs it off."] },
];
const AFTER = "If something is wrong after sign-off, do not re-enter it. Choose Request a change, enter the correct value and the reason. Someone else approves it.";

function TaskCard({ t, go }) {
  return (
    <article style={{ maxWidth: 520, border: `1px solid ${T.line}`, borderRadius: 14, padding: 16, background: "#fff", display: "grid", gap: 8 }}>
      <strong style={{ fontSize: 17, color: T.ink }}>{t.title}</strong>
      <span style={{ fontSize: 13, color: T.body }}><strong>By when:</strong> {t.by}</span>
      <div style={{ fontSize: 13, color: T.body }}><strong>You need:</strong> {t.need.join("; ")}</div>
      <ol style={{ margin: 0, paddingLeft: 20, fontSize: 14, color: T.ink, display: "grid", gap: 4 }}>{t.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      <div style={{ fontSize: 13, color: T.body, background: T.cream, borderRadius: 10, padding: "8px 10px" }}>{AFTER}</div>
      <button onClick={() => go("/mos/execute")} style={{ ...dark, justifySelf: "start" }}>Go to Execute</button>
    </article>
  );
}

export default function StartHerePage({ go }) {
  const co = useCompany();
  const access = useAccess();
  const own = access.superuser ? (access.person ? "admin" : "md") : access.role?.id;
  const canPick = access.superuser;
  const [pick, setPick] = useSession("guide:pick", "");
  const role = (canPick && pick) || own || "md";
  const [done, setDone] = useSession(`guide:${co.key}:${role}`, []);
  if (role === "capturer" || role === "viewer") {
    return (
      <div style={{ display: "grid", gap: 14 }}>
        <Card title={role === "capturer" ? "Your capture tasks" : "Start here"}>{role === "capturer" ? <div style={{ fontSize: 14, color: T.body }}>One card per task. Capture as close to the event as you can; your supervisor signs off at the end of the shift.</div> : <div style={{ fontSize: 14, color: T.body }}>You have read-only access to the reports and meeting screens for your functions. Open Report for the numbers and Review and actions for the meeting screens.</div>}</Card>
        {role === "capturer" && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 340px), 1fr))", gap: 14 }}>{TASKS.map((t) => <TaskCard key={t.id} t={t} go={go} />)}</div>}
        {canPick && <RolePicker role={role} setPick={setPick} />}
      </div>
    );
  }
  const g = GUIDES[role] || GUIDES.md;
  const all = g.phases.flatMap(([, steps]) => steps);
  const pct = Math.round((all.filter((s) => done.includes(s[0])).length / all.length) * 100);
  const nextStep = all.find((s) => !done.includes(s[0]));
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <Card title={`Start here: ${g.label}`} aside={`${pct}% done`}>
        <div style={{ fontSize: 14, color: T.body, marginBottom: 8 }}>{g.intro}</div>
        <div style={{ background: T.cream, borderRadius: 6, height: 10 }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Guide progress"><div style={{ width: `${pct}%`, height: 10, borderRadius: 6, background: T.good }} /></div>
        {nextStep && <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 10, fontSize: 14, color: T.ink }}><strong>Next:</strong> {nextStep[1]}{nextStep[3] && <button onClick={() => go(nextStep[3])} style={dark}>Go there</button>}</div>}
        {canPick && <RolePicker role={role} setPick={setPick} />}
      </Card>
      {g.phases.map(([phase, steps], pi) => (
        <Card key={phase} title={`${pi + 1}. ${phase}`} aside={`${steps.filter((s) => done.includes(s[0])).length} of ${steps.length}`}>
          {steps.map(([id, title, why, path, when]) => { const ok = done.includes(id); return (
            <div key={id} style={{ display: "grid", gridTemplateColumns: "24px minmax(0, 1fr) auto", gap: 10, alignItems: "start", padding: "8px 0", borderBottom: `1px solid ${T.line}` }}>
              <input type="checkbox" aria-label={`Done: ${title}`} checked={ok} onChange={(e) => setDone(e.target.checked ? [...done, id] : done.filter((x) => x !== id))} style={{ marginTop: 3 }} />
              <div><div style={{ fontSize: 14, fontWeight: 700, color: ok ? T.muted : T.ink, textDecoration: ok ? "line-through" : "none" }}>{title}</div><div style={{ fontSize: 13, color: T.body }}>{why}</div></div>
              <div style={{ display: "grid", gap: 4, justifyItems: "end" }}><Pill>{when}</Pill>{path && <button onClick={() => go(path)} style={btn} aria-label={`Go to ${title}`}>Go there</button>}</div>
            </div>
          ); })}
        </Card>
      ))}
    </div>
  );
}

function RolePicker({ role, setPick }) {
  const opts = [["md", "Managing director"], ["admin", "Company admin"], ["head", "Functional head"], ["supervisor", "Supervisor"], ["capturer", "Data capturer"]];
  return (
    <div role="group" aria-label="Show the guide for" style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginTop: 10, fontSize: 12, color: T.muted }}>
      Show the guide for:{opts.map(([k, l]) => <button key={k} onClick={() => setPick(k)} aria-pressed={role === k} style={role === k ? dark : btn}>{l}</button>)}
    </div>
  );
}

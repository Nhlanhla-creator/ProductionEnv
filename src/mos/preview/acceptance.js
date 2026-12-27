/**
 * Round 10: what the MOS ERP acceptance checks need in the front end.
 *  01 Import and mapping review     (Setup)       ImportReview
 *  02 Capture fields                (Setup)       CaptureFields
 *  03 KPI trace                     (KPIs)        KpiTrace
 *  05 Daily RAP room                (Review)      DailyRapRoom
 *  06 Reconcile to the Excel pack   (Report)      Reconciliation
 *  07 As-at replay                  (Review)      AsAtReplay
 *  09 One action across meetings    (Review)      ActionAcrossMeetings
 * The fixtures are Ocean Blue sample data in the layout of a typical tally workbook. A client's own files are
 * replayed outside the demo site and never stored in the code. Friday 11 December 2026.
 */
import React, { useState } from "react";
import { Upload, CircleCheck, CircleHelp, Ban, Monitor, Clock, Eye, Gavel, History, ArrowRight } from "lucide-react";
import { T, Card, Pill, StatCard, Banner, PALETTE as P, th, td, tint } from "./ui";
import { useKpiSource } from "./report";
import { useActions } from "./actions";
import { OwnerPicker } from "./owners";
import { HAULAGE_MAPPING } from "./haulage";
import { useSession } from "./session";

const btn = { display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const dark = { ...btn, background: T.shale, color: "#fff", border: `1px solid ${T.shale}` };
const fld = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "5px 8px", fontSize: 12, fontFamily: "inherit", background: "#fff", color: T.ink };

// ─── 01 Import and mapping review ────────────────────────────────────────────
// [source, column, sample, maps to, unit, status, question, options]
const MAPPING = [
  ["Tally workbook: daily sheet", "Truck (one block per truck)", "HT-01, HT-03", "Asset", "–", "mapped", "", []],
  ["Tally workbook: daily sheet", "Date across the top", "1 to 31 Dec", "Shift date (day shift)", "–", "mapped", "", []],
  ["Tally workbook: daily sheet", "Trip 1 to 4", "Trip 2", "Load number", "–", "mapped", "", []],
  ["Tally workbook: daily sheet", "Tare and Gross", "48 620, 135 300", "Tare and gross mass", "kg to t", "ask", "The values look like kilograms. Convert to tonnes?", ["Yes, they are kilograms", "No, they are tonnes"]],
  ["Tally workbook: daily sheet", "Nett", "86 680", "Payload, weighed", "kg to t", "mapped", "Gross minus tare equals Nett on every row checked.", []],
  ["Tally workbook: daily sheet", "Breakdown, Downtime hours", "Empty in every row", "Downtime event", "h", "ask", "These rows were never filled. Capture stops in the downtime register instead?", ["Use the downtime register", "Keep the rows"]],
  ["Tally workbook: weekly report", "Total loads delivered", "2 067", "Loads delivered, week", "loads", "mapped", "Within 2 loads of the daily sheet; Report, Reconcile shows why.", []],
  ["Tally workbook: weekly report", "Total tonnage", "188 097", "Tonnes delivered, week", "t", "ask", "This is loads x 91 t, not weighed. Which should Growth Suite report?", ["Weighed nett", "Loads x 91 t, labelled estimated"]],
  ["Tally workbook: weekly report", "Target", "196 kt", "Target: tonnes a week", "t", "ask", "Who set it, and from when does it apply?", ["Contract schedule, from Feb 2024", "Internal stretch target"]],
  ["Tally workbook: monthly", "Invoiced", "R40.8m", "Invoiced amount (Finance)", "R", "mapped", "Finance owns it. Growth Suite shows it, does not change it.", []],
  ["Tally workbook: expenses", "Card expenses", "–", "Not imported", "–", "ignored", "Finance keeps these in its own system.", []],
  ["RAP pack: cover sheet", "Meeting, day, chair", "Weekly contract RAP, Monday, contract manager", "RAP cadence and chair", "–", "mapped", "", []],
];

export function ImportReview() {
  const haul = useKpiSource().sc.register === "h1";
  return <ImportReviewFor key={haul ? "h1" : "ob"} haul={haul} />;
}

function ImportReviewFor({ haul }) {
  const [rows, setRows] = useSession(`import:mapping:${haul ? "h1" : "ob"}`, () => (haul ? HAULAGE_MAPPING : MAPPING).map((r) => ({ src: r[0], col: r[1], sample: r[2], to: r[3], unit: r[4], status: r[5], q: r[6], opts: r[7], answer: "" })));
  const scopes = haul ? ["Haulage (made-up data): Mine to rail siding route, Ore haulage contract"] : ["Ocean Blue: Pit 2, Inyanga load and haul", "Ocean Blue: Pit 5, Sable trial", "Ocean Blue: all sites"];
  const [scope, setScope] = useState(scopes[0]);
  const [published, setPublished] = useState(false);
  const open = rows.filter((r) => r.status === "ask" && !r.answer).length;
  const set = (i, answer) => setRows(rows.map((r, j) => (j === i ? { ...r, answer } : r)));
  const tone = { mapped: [CircleCheck, T.good, "Mapped"], ask: [CircleHelp, T.warn, "Needs your answer"], ignored: [Ban, T.muted, "Not imported"] };
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Banner title="Import and mapping review" sub="AI reads your tally workbook and RAP pack and proposes where each column goes. You check it before anything is published." icon="list" />
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", background: "#fff", border: `1px solid ${T.line}`, borderRadius: 12, padding: "10px 12px" }}>
        <Upload size={16} aria-hidden="true" /><strong style={{ fontSize: 13 }}>{haul ? "Haulage replay workbook (made-up).xlsx" : "Tally workbook.xlsx and RAP pack, week 49.pdf"}</strong>
        <span style={{ fontSize: 12, color: T.muted }}>{haul ? "Read 11 Dec 15:40. 5 sheets: daily tally, weekly report, monthly invoice, weekly RAP pack, read me." : "Read 11 Dec 08:12. 4 sheets, 12 months of history."}</span>
        <span style={{ flex: 1 }} />
        <label style={{ fontSize: 12, fontWeight: 700, color: T.muted }}>Lands in <select aria-label="Lands in" value={scope} onChange={(e) => setScope(e.target.value)} style={fld}>{scopes.map((s) => <option key={s}>{s}</option>)}</select></label>
      </div>
      <Card title="Proposed mapping" aside={`${rows.length} columns. ${open} need your answer before publishing.`}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 960 }}>
            <thead><tr>{["Source", "Column", "Example", "Goes to", "Unit", "Status"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{rows.map((r, i) => { const [I, c, l] = tone[r.status]; return (
              <tr key={r.src + r.col} style={{ background: r.status === "ask" && !r.answer ? tint(T.warn, "0D") : "transparent" }}>
                <td style={{ ...td, fontSize: 12 }}>{r.src}</td>
                <td style={{ ...td, color: T.ink, fontWeight: 700 }}>{r.col}</td>
                <td style={{ ...td, fontSize: 12 }}>{r.sample}</td>
                <td style={td}>{r.to}</td>
                <td style={{ ...td, fontSize: 12 }}>{r.unit}</td>
                <td style={{ ...td, fontSize: 12, minWidth: 240 }}>
                  <span style={{ display: "inline-flex", gap: 5, alignItems: "center", color: r.answer ? T.good : c, fontWeight: 700 }}><I size={14} aria-hidden="true" />{r.answer ? "Answered" : l}</span>
                  {r.q && <div style={{ color: T.body, marginTop: 2 }}>{r.q}</div>}
                  {r.opts.length > 0 && <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 4 }}>{r.opts.map((o) => <button key={o} aria-pressed={r.answer === o} onClick={() => set(i, o)} style={r.answer === o ? { ...dark, padding: "2px 8px" } : { ...btn, padding: "2px 8px" }}>{o}</button>)}</div>}
                </td>
              </tr>
            ); })}</tbody>
          </table>
        </div>
      </Card>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        {published
          ? <Pill color={T.good} bg={T.goodSoft}>Published to {scope}: {haul ? "November tickets, targets, the invoice and 6 open actions" : "12 months of loads, payloads and targets"}</Pill>
          : <button style={{ ...dark, opacity: open ? 0.5 : 1 }} disabled={open > 0} onClick={() => setPublished(true)}>Publish the mapping</button>}
        {!published && open > 0 && <span style={{ fontSize: 12, color: T.bad }}>Answer the {open} open {open === 1 ? "question" : "questions"} first.</span>}
      </div>
      <div style={{ fontSize: 12, color: T.muted }}>A customer's own workbook is read in a private session and never stored on the demo site. {haul ? "This replay uses made-up figures in a customer's layout." : "This example uses Ocean Blue sample figures in the same layout."}</div>
    </div>
  );
}

// ─── 02 Capture fields ───────────────────────────────────────────────────────
// [field, why it is needed, where it comes from, owner, when, how it is captured]
const FIELDS = [
  ["Machine and operator", "Handover, operator coverage (People)", "Prefilled from the line-up", "Shift supervisor", "Start of shift", "Prefilled"],
  ["Loads by truck", "Tonnes KPI, customer invoice", "Truck dispatch; paper ticket as fallback", "Dispatcher", "Every load", "Every shift"],
  ["Weighed payload", "Customer invoice, delay claims", "Customer weighbridge import", "System", "Every load", "Imported"],
  ["Stop: start, end, reason", "Downtime register, claims under clause 14.3", "Supervisor tablet", "Shift supervisor", "When a stop happens", "Exception only"],
  ["Fuel issued by machine", "Fuel KPI, Supply stock", "Fuel bowser app", "System", "Each issue", "Imported"],
  ["Pre-start check", "Mine Health and Safety Act obligation", "Operator app", "Operator", "Before the machine starts", "Every shift"],
  ["Hours worked by machine", "Availability and utilisation", "Prefilled from the roster and stops", "System", "End of shift", "Prefilled"],
  ["Rain or other weather stop", "Force majeure claims", "Supervisor tablet", "Shift supervisor", "When it stops work", "Exception only"],
  ["Handover note", "Next shift's carry-overs", "Supervisor tablet", "Shift supervisor", "End of shift", "Every shift, optional"],
  ["Breakdown and downtime hours per trip (old tally)", "None found: never filled; stops are in the downtime register", "–", "–", "–", "Remove"],
  ["Weather description every shift (old tally)", "None found: only stops matter", "–", "–", "–", "Remove"],
];
const MODE_TONE = { Prefilled: [P.sage, "#E9F2EA"], Imported: [P.teal, "#E3F2F0"], "Exception only": [P.petrol, "#E3F0F4"], "Every shift": [T.ink, "#EEEEEE"], "Every shift, optional": [T.body, "#F2F2F2"], Remove: [T.bad, T.badSoft] };

export function CaptureFields() {
  const typed = FIELDS.filter((f) => ["Every shift", "Every shift, optional"].includes(f[5])).length;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Banner title="Capture fields" sub="Every field a shift fills in, with the decision, report or obligation that needs it. Anything with no use is removed." icon="list" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
        <StatCard color={P.slate} label="Fields in the old tally" value="14" unit="typed every shift" />
        <StatCard color={P.sage} label="Typed every shift now" value={`${typed}`} unit="the rest is prefilled, imported or exception only" good />
        <StatCard color={P.wine} label="Removed" value={`${FIELDS.filter((f) => f[5] === "Remove").length}`} unit="no decision, report or obligation uses them" />
      </div>
      <Card title="Field register" aside="Pilot: time per shift to be measured with the supervisor">
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 960 }}>
            <thead><tr>{["Field", "Why it is needed", "Where it comes from", "Owner", "When", "How"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{FIELDS.map((f) => { const [fg, bg] = MODE_TONE[f[5]]; return (
              <tr key={f[0]}><td style={{ ...td, color: T.ink, fontWeight: 700 }}>{f[0]}</td><td style={{ ...td, fontSize: 12 }}>{f[1]}</td><td style={{ ...td, fontSize: 12 }}>{f[2]}</td><td style={{ ...td, fontSize: 12 }}>{f[3]}</td><td style={{ ...td, fontSize: 12 }}>{f[4]}</td><td style={td}><Pill color={fg} bg={bg}>{f[5]}</Pill></td></tr>
            ); })}</tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

// ─── 03 KPI trace ────────────────────────────────────────────────────────────
const TRACES = {
  tonnes: {
    name: "Tonnes moved, week", definition: "Weighed nett tonnes of coal and waste loaded at Pit 2 and Pit 5, by shift date", unit: "t", period: "Monday to Sunday",
    scope: "Ocean Blue, all sites, load and haul only", denominator: "None: a total", baseline: "184 kt a week (average Jul to Sep 2026)",
    target: "196 kt a week, from 1 Feb 2024, set by the Inyanga contract schedule", plan: "Approved plan v1 (1 Dec): 196 kt", forecast: "Forecast v3 (10 Dec): 188 kt; the plan stays at 196 kt",
    report: "Week 50 to date: 182.4 kt, 93% of plan", days: [["Sun 29 Nov, night", "0", "Confirmed zero: rain stop, force majeure"], ["Mon 7 Dec", "27.1 kt", "Value"], ["Thu 10 Dec, night", "Unknown", "Loads for HT-04 and HT-09 not captured"], ["Sat 12 Dec", "Empty", "Not happened yet"]],
  },
  avail: {
    name: "Physical availability", definition: "Scheduled machine hours less technical downtime, over scheduled machine hours", unit: "%", period: "Calendar month",
    scope: "Haul trucks and loading tools, Pit 2 and Pit 5", denominator: "Scheduled machine hours: 14 trucks, 2 shifts of 12 h", baseline: "84.0% (Jul to Sep 2026)",
    target: "88% internal, from 1 Jul 2026; 85% guaranteed to the customer; 90% OEM benchmark, shown apart", plan: "Approved plan v1 (1 Dec): 88%", forecast: "Forecast v3 (10 Dec): 86.5%; the plan stays at 88%",
    report: "December to date: 86.2%", days: [["HT-07, 11 Dec", "Down", "Counted against availability: technical"], ["HT-03, 10 Dec", "Planned window", "Planned maintenance: kept out of technical downtime"], ["DR-02, 11 Dec", "Unclassified", "Cause not captured yet: shown in coverage"]],
  },
};

export function KpiTrace() {
  const [k, setK] = useState("tonnes");
  const t = TRACES[k];
  const steps = [["Definition", t.definition], ["Unit and period", `${t.unit}, ${t.period}`], ["Scope", t.scope], ["Denominator", t.denominator], ["Baseline", t.baseline], ["Target", t.target], ["Plan", t.plan], ["Forecast", t.forecast], ["Report", t.report]];
  return (
    <Card title="Trace a KPI from definition to report" aside="Same KPI, same scope, every step">
      <div role="radiogroup" aria-label="KPI to trace" style={{ display: "flex", gap: 6, marginBottom: 10 }}>
        {Object.entries(TRACES).map(([id, x]) => <button key={id} role="radio" aria-checked={k === id} onClick={() => setK(id)} style={k === id ? dark : btn}>{x.name}</button>)}
      </div>
      <div style={{ display: "grid", gap: 4 }}>
        {steps.map(([s, v], i) => (
          <div key={s} style={{ display: "grid", gridTemplateColumns: "26px 130px 1fr", gap: 8, alignItems: "start", fontSize: 13, padding: "5px 0", borderBottom: `1px solid ${T.line}` }}>
            <span style={{ width: 22, height: 22, borderRadius: 11, background: tint(P.petrol, "22"), color: P.petrol, fontSize: 11, fontWeight: 800, display: "grid", placeItems: "center" }}>{i + 1}</span>
            <strong style={{ color: T.ink }}>{s}</strong><span style={{ color: T.body }}>{v}</span>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 13, fontWeight: 800, color: T.ink, margin: "12px 0 6px" }}>Zero, unknown and empty are different</div>
      <div style={{ display: "grid", gap: 4 }}>{t.days.map(([d, v, why]) => <div key={d} style={{ display: "grid", gridTemplateColumns: "140px 120px 1fr", gap: 8, fontSize: 12 }}><span style={{ color: T.muted }}>{d}</span><strong style={{ color: T.ink }}>{v}</strong><span>{why}</span></div>)}</div>
    </Card>
  );
}

// ─── 05 Daily RAP room ───────────────────────────────────────────────────────
const SHIFTS = {
  day: { label: "Day shift, Friday 11 Dec", updated: "14:20", age: 12, tiles: [["Tonnes so far", "9.1 kt", "plan to 14:20: 9.7 kt; 14.0 kt by 18:00", false], ["Loads an hour", "5.4", "plan 6.0", false], ["Machines down", "2", "HT-07, DR-02", false], ["Injuries", "0", "2 near misses this week", true]],
    exceptions: [
      ["HT-07 down since 04:10: hydraulic pump, second failure", "Buyer, with the Cat dealer", "DT-2041: diagnosis 04:10 to 06:00, waiting for parts since 06:00. Pump expected 13 Dec 14:00, not confirmed."],
      ["DR-02 stopped 23:30, cause unknown", "Engineering foreman", "DT-2040: no cause, no work order, no expected return. Drilling for the 14 Dec blast is 9 holes behind."],
      ["Berm check, ramp 3, not done", "Day supervisor", "Critical control plan: check missing on today's sheet."],
    ],
    carry: [["Night shift: loads for HT-04 and HT-09 not captured", "Night supervisor"], ["DR-02 service booking on hold until triage (A-108)", "Engineering foreman"]] },
  night: { label: "Night shift, Thursday 10 Dec", updated: "06:05", age: 507, tiles: [["Tonnes", "11.8 kt", "plan 13.5 kt", false], ["Loads an hour", "5.1", "plan 6.0", false], ["Machines down", "1", "DR-02 from 23:30", false], ["Injuries", "0", "", true]],
    exceptions: [["DR-02 stopped 23:30, cause unknown", "Engineering foreman", "DT-2040 captured by the night supervisor."]],
    carry: [["HT-11 back at 11:00 after customer ramp closure (DT-2039)", "Day supervisor"]] },
};

export function DailyRapRoom() {
  const [shift, setShift] = useState("day");
  const [wall, setWall] = useState(false);
  const [open, setOpen] = useState(null);
  const [decisions, setDecisions] = useSession("rapRoom:decisions", {});
  const [draft, setDraft] = useState({ text: "", owner: "", ownerUid: null, due: "" });
  const register = useActions();
  const ready = draft.text.trim() && draft.owner.trim() && draft.due;
  // One step saves the decision here and puts the action in the shared register.
  const saveDecision = (key) => {
    if (!ready || !register) return;
    const due = new Date(`${draft.due}T00:00:00`).toLocaleDateString("en-ZA", { day: "numeric", month: "short" });
    register.add({ text: draft.text.trim(), owner: draft.owner.trim(), ownerUid: draft.ownerUid, module: "production", due, original: due, dueISO: draft.due, originalISO: draft.due, tier: 1, source: "Daily RAP room" });
    setDecisions({ ...decisions, [key]: { ...draft, due } });
    setOpen(null);
  };
  const s = SHIFTS[shift];
  const stale = s.age > 30;
  const big = wall ? 1.45 : 1;
  const fs = (n) => Math.round(n * big);
  return (
    <div style={{ display: "grid", gap: 12, background: wall ? "#1C1C1C" : "transparent", color: wall ? "#fff" : T.ink, borderRadius: 16, padding: wall ? 20 : 0 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <strong style={{ fontSize: fs(20) }}>Daily production RAP, Pit 2</strong>
        <span style={{ fontSize: fs(12), fontWeight: 700, border: `1px solid ${wall ? "#777" : T.line}`, borderRadius: 999, padding: "2px 9px" }}>Sample shifts, December 2026</span>
        <span style={{ display: "flex", gap: 4 }}>{Object.entries(SHIFTS).map(([id, x]) => <button key={id} aria-pressed={shift === id} onClick={() => { setShift(id); setOpen(null); }} style={shift === id ? dark : btn}>{x.label}</button>)}</span>
        <span style={{ flex: 1 }} />
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: fs(13), fontWeight: 700, color: stale ? T.warn : wall ? "#C8E6C9" : T.good }}><Clock size={fs(15)} aria-hidden="true" /> Updated {s.updated}{stale ? `: ${Math.round(s.age / 60)} hours old, not live` : `, ${s.age} min ago`}</span>
        <button style={btn} aria-pressed={wall} onClick={() => setWall(!wall)}><Monitor size={14} aria-hidden="true" /> {wall ? "Leave wall view" : "Wall monitor view"}</button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10 }}>
        {s.tiles.map(([l, v, sub, ok]) => (
          <div key={l} style={{ background: wall ? "#2B2B2B" : "#fff", border: `1px solid ${wall ? "#444" : T.line}`, borderTop: `5px solid ${ok ? T.good : T.bad}`, borderRadius: 12, padding: 12 }}>
            <div style={{ fontSize: fs(13), opacity: 0.8 }}>{l}</div>
            <div style={{ fontSize: fs(34), fontWeight: 800 }}>{v}</div>
            <div style={{ fontSize: fs(12), opacity: 0.75 }}>{sub}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.6fr) minmax(0, 1fr)", gap: 12, alignItems: "start" }}>
        <div style={{ background: wall ? "#2B2B2B" : "#fff", border: `1px solid ${wall ? "#444" : T.line}`, borderRadius: 12, padding: 12 }}>
          <strong style={{ fontSize: fs(16) }}>Critical exceptions</strong>
          {s.exceptions.map(([what, owner, ev], i) => { const key = `${shift}-${i}`; const d = decisions[key]; return (
            <div key={key} style={{ padding: "8px 0", borderBottom: `1px solid ${wall ? "#444" : T.line}` }}>
              <div style={{ display: "flex", gap: 8, alignItems: "baseline", justifyContent: "space-between" }}>
                <span style={{ fontSize: fs(15), fontWeight: 700 }}>{what}</span><span style={{ fontSize: fs(12), opacity: 0.8, whiteSpace: "nowrap" }}>{owner}</span>
              </div>
              <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                <button style={btn} aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)}><Eye size={13} aria-hidden="true" /> Evidence</button>
                {!d && <button style={btn} onClick={() => { setOpen(`d-${key}`); setDraft({ text: "", owner, ownerUid: null, due: "" }); }}><Gavel size={13} aria-hidden="true" /> Record decision</button>}
              </div>
              {open === key && <div style={{ fontSize: fs(13), marginTop: 6, opacity: 0.9 }}>{ev}</div>}
              {open === `d-${key}` && (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                  <input aria-label="Decision" placeholder="Decision" value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} style={{ ...fld, flex: "1 1 220px" }} />
                  <OwnerPicker label="Owner" owner={draft.owner} onPick={(p) => setDraft({ ...draft, ...p })} style={{ ...fld, width: 170 }} />
                  <input aria-label="Due" type="date" value={draft.due} onChange={(e) => setDraft({ ...draft, due: e.target.value })} style={{ ...fld, width: 140 }} />
                  <button disabled={!ready} style={{ ...dark, opacity: ready ? 1 : 0.5 }} onClick={() => saveDecision(key)}>Save as action</button>
                </div>
              )}
              {d && <div style={{ fontSize: fs(12), marginTop: 4, color: wall ? "#C8E6C9" : T.good }}>Decision: {d.text}. {d.owner}{d.due ? `, due ${d.due}` : ""}. Added to the action register.</div>}
            </div>
          ); })}
        </div>
        <div style={{ background: wall ? "#2B2B2B" : "#fff", border: `1px solid ${wall ? "#444" : T.line}`, borderRadius: 12, padding: 12 }}>
          <strong style={{ fontSize: fs(16) }}>Carried over</strong>
          {s.carry.map(([c, o]) => <div key={c} style={{ fontSize: fs(14), padding: "6px 0", borderBottom: `1px solid ${wall ? "#444" : T.line}` }}>{c}<div style={{ fontSize: fs(12), opacity: 0.75 }}>{o}</div></div>)}
        </div>
      </div>
      <div style={{ fontSize: 12, opacity: 0.75 }}>Shared display: no pay, medical or disciplinary details, and no names except owners. Data older than 30 minutes is marked as not live.</div>
    </div>
  );
}

// ─── 06 Reconcile to the Excel pack ─────────────────────────────────────────
// Week 49, Pit 2 and Pit 5. [day, loads GS, loads Excel, weighed nett t GS]
const RECON = [["Mon 30 Nov", 298, 298, 25750], ["Tue 1 Dec", 305, 305, 26350], ["Wed 2 Dec", 311, 312, 26870], ["Thu 3 Dec", 290, 290, 25060], ["Fri 4 Dec", 301, 302, 26010], ["Sat 5 Dec", 284, 262, 24540], ["Sun 6 Dec", 276, 298, 23850]];
const RATED = 91;
const WHY = {
  "Wed 2 Dec": "One load appears twice in the Excel daily sheet (row copied). Growth Suite counts it once.",
  "Fri 4 Dec": "A load was cancelled at the weighbridge after the report was sent. Restated in the week 49 report v2; v1 is kept.",
  "Sat 5 Dec": "Excel puts Saturday's night-shift loads on Sunday. Growth Suite puts them on the shift's date.",
  "Sun 6 Dec": "Same night-shift loads as Saturday, in the other direction.",
};

export function Reconciliation() {
  const tot = (i) => RECON.reduce((n, r) => n + r[i], 0);
  const gsT = tot(3), xlT = tot(2) * RATED;
  return (
    <Card title="Reconcile to the customer's Excel pack, week 49" aside="Same records, the customer's familiar daily and weekly view">
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
          <thead><tr>{["Day", "Loads: Growth Suite", "Loads: Excel", "Tonnes: Growth Suite (weighed)", "Tonnes: Excel (loads x 91 t)", "Why they differ"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{RECON.map(([d, g, x, t]) => (
            <tr key={d} style={{ background: g !== x ? tint(T.warn, "0D") : "transparent" }}>
              <td style={{ ...td, color: T.ink, fontWeight: 700 }}>{d}</td><td style={td}>{g}</td><td style={{ ...td, fontWeight: g !== x ? 800 : 400, color: g !== x ? T.warn : T.body }}>{x}</td>
              <td style={td}>{t.toLocaleString("en-ZA")}</td><td style={td}>{(x * RATED).toLocaleString("en-ZA")}</td><td style={{ ...td, fontSize: 12 }}>{WHY[d] || "Agrees"}</td>
            </tr>
          ))}</tbody>
          <tfoot><tr><td style={{ ...td, fontWeight: 800 }}>Week</td><td style={{ ...td, fontWeight: 800 }}>{tot(1)}</td><td style={{ ...td, fontWeight: 800 }}>{tot(2)}</td><td style={{ ...td, fontWeight: 800 }}>{gsT.toLocaleString("en-ZA")}</td><td style={{ ...td, fontWeight: 800 }}>{xlT.toLocaleString("en-ZA")}</td><td style={{ ...td, fontSize: 12 }}>Excel is {((xlT / gsT - 1) * 100).toFixed(1)}% higher on tonnes</td></tr></tfoot>
        </table>
      </div>
      <div style={{ display: "grid", gap: 4, marginTop: 10, fontSize: 13 }}>
        <div><strong>Intentional difference:</strong> the Excel pack works tonnes out as loads x 91 t rated payload. Growth Suite reports weighed nett ({(gsT / tot(1)).toFixed(1)} t a load). The customer agrees which one is invoiced before go-live.</div>
        <div><strong>Denominator:</strong> loads an hour uses available truck hours (Growth Suite), not scheduled hours (Excel).</div>
        <div><strong>Exports:</strong> the CSV and PDF of this report carry the same totals and the report version (week 49 v2).</div>
      </div>
    </Card>
  );
}

// ─── 07 As-at replay ─────────────────────────────────────────────────────────
export function AsAtReplay() {
  const [later, setLater] = useState(false);
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <Banner title="Replay: weekly contract RAP, week 49" sub="As at Monday 7 Dec 10:00. Only data available then is used; later events are hidden until you show them." icon="list" />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 12, alignItems: "start" }}>
        <Card title="AI assessment, as at 7 Dec 10:00" aside="Data window: 30 Nov to 6 Dec">
          <div style={{ fontSize: 13, color: T.ink, fontWeight: 700, marginBottom: 6 }}>Material issue: tonnes 7% behind plan; about 60% of the loss is haul truck availability.</div>
          <div style={{ fontSize: 12, fontWeight: 800, color: T.ink, marginTop: 6 }}>Observations (from the records)</div>
          <ul style={{ margin: "2px 0", paddingLeft: 18, fontSize: 12, lineHeight: 1.6 }}>
            <li>HT-07 and HT-04 lost 41 hours to hydraulic failures (DT-2028, DT-2031).</li>
            <li>Availability 84.9% against 88% (scheduled hours, both pits).</li>
            <li>Loads an hour held at 5.4 on the trucks that ran.</li>
          </ul>
          <div style={{ fontSize: 12, fontWeight: 800, color: T.ink, marginTop: 6 }}>Possible explanations (not proven)</div>
          <ul style={{ margin: "2px 0", paddingLeft: 18, fontSize: 12, lineHeight: 1.6 }}>
            <li>Pumps from the new supplier fail early. Test: compare pump hours by supplier.</li>
            <li>Oil contamination. Test: oil analysis on HT-07 and HT-04.</li>
          </ul>
          <div style={{ fontSize: 12, fontWeight: 800, color: T.bad, marginTop: 6 }}>Missing</div>
          <ul style={{ margin: "2px 0", paddingLeft: 18, fontSize: 12, lineHeight: 1.6 }}>
            <li>Night-shift loads for 4 Dec (HT-04, HT-09).</li>
            <li>No oil analysis results for either truck.</li>
            <li>Only 3 weeks of pump history: too short to rank the explanations.</li>
          </ul>
        </Card>
        <div style={{ display: "grid", gap: 12 }}>
          <Card title="Adviser input" aside="BIG Consulting adviser, 7 Dec 09:40">
            <div style={{ fontSize: 13 }}>Disagrees with changing pump supplier. Same-model pumps failed on the old supplier too. Recommends oil analysis and a filter-change check before any supplier change.</div>
          </Card>
          <Card title="Management decision" aside="Mine overseer, 7 Dec 10:45">
            <div style={{ fontSize: 13 }}><strong>Decided:</strong> order a replacement pump for HT-07 and fit it on arrival (A-112), send an oil sample for analysis now, keep the supplier until results are in.</div>
            <div style={{ fontSize: 13, marginTop: 4 }}><strong>Where it differs from the adviser:</strong> keeps HT-07 running until the new pump arrives, where the adviser would park it.</div>
            <div style={{ fontSize: 13, marginTop: 4 }}><strong>Check the effect on:</strong> 8 Jan. Measure: haul truck mean time between failures back above 150 h.</div>
          </Card>
          <button style={btn} aria-expanded={later} onClick={() => setLater(!later)}><History size={13} aria-hidden="true" /> {later ? "Hide" : "Show"} what happened later</button>
          {later && <div style={{ fontSize: 13, background: T.cream, borderRadius: 10, padding: "8px 12px" }}>11 Dec: HT-07 failed again before the new pump arrived (DT-2041), as the adviser warned. The oil analysis is still pending, and the effect stays unverified until 8 Jan.</div>}
        </div>
      </div>
      <div style={{ fontSize: 12, color: T.muted }}>The adviser sees only the records the company shared with them. AI, adviser and manager are each credited, and a disagreement is kept, not overwritten.</div>
    </div>
  );
}

// ─── 09 One action across meetings ───────────────────────────────────────────
const TRAIL = [
  ["Mon 7 Dec", "Weekly contract RAP", "Raised: order and fit a replacement pump on HT-07; send an oil sample", "Due 9 Dec"],
  ["Wed 9 Dec", "Daily production RAP", "Slipped: pump not in stock; new date 11 Dec", "Moved once"],
  ["Fri 11 Dec", "Daily production RAP", "HT-07 failed again (DT-2041); pump expected 13 Dec", "At risk"],
  ["Mon 14 Dec", "Weekly contract RAP", "Next review: confirm fitting and analysis results", "Planned"],
];

export function ActionAcrossMeetings() {
  return (
    <Card title="A-112 across meetings" aside="One action, one owner, followed from meeting to meeting">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 8, marginBottom: 10, fontSize: 12 }}>
        {[["Owner", "B. Mthembu, Engineering"], ["Measure", "Haul truck MTBF above 150 h"], ["Review date", "8 Jan 2027"], ["Execution", "Not done: pump not yet arrived"], ["Effect", "Unverified until 8 Jan"]].map(([k, v]) => <div key={k} style={{ border: `1px solid ${T.line}`, borderRadius: 10, padding: "6px 9px" }}><div style={{ color: T.muted }}>{k}</div><strong style={{ color: T.ink }}>{v}</strong></div>)}
      </div>
      {TRAIL.map(([d, m, what, st], i) => (
        <div key={d} style={{ display: "grid", gridTemplateColumns: "90px 170px 1fr 90px", gap: 8, alignItems: "center", fontSize: 12, padding: "6px 0", borderBottom: `1px solid ${T.line}` }}>
          <strong style={{ color: T.ink }}>{d}</strong><span>{m}</span><span style={{ display: "flex", gap: 6, alignItems: "center" }}>{i > 0 && <ArrowRight size={12} color={T.muted} aria-hidden="true" />}{what}</span><Pill>{st}</Pill>
        </div>
      ))}
      <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Closing the action records that it was done. Whether it worked is checked separately against the baseline once the review window ends.</div>
    </Card>
  );
}

/**
 * People MOS pieces built from the People review:
 *  - Forecast: what drives demand for people, the supply we expect, and the gap by month, with its cost.
 *  - Plan: a coverage schedule (required, assigned, leave, relief, gap by crew and role) and the HR delivery dates.
 *  - Execute: today's coverage, keeping "unknown" (not clocked, not on leave) apart from "uncovered".
 * Sample data; nothing saves yet.
 */
import React, { useState } from "react";
import { T, Card, tint, th, td } from "./ui";
import { EditableCard, useSession } from "./setupEdit";

// Haul truck operators: [month, required, available now and confirmed, known exits, hires and trainees ready]
const OUTLOOK = [["Jan", 52, 46, 0, 2], ["Feb", 52, 46, 1, 2], ["Mar", 54, 45, 0, 4], ["Apr", 62, 45, 1, 6], ["May", 62, 44, 0, 8], ["Jun", 62, 44, 1, 10]];
const DRIVERS = [
  ["Volume plan", "9.8 Mt in 2027; trucks run 2 × 12-hour shifts", "Production"],
  ["Sable expansion", "Second crew from April: +8 operators", "Commercial (signed variation pending)"],
  ["Leave peaks", "18 Dec to 8 Jan and Easter: relief needed for 6 seats", "People"],
  ["Exits", "Two artisans retire in 2027; one operator resigned (last day 15 Jan)", "People"],
];
export function PeopleForecast() {
  const [role, setRole] = useState("Haul truck operators");
  const rows = OUTLOOK.map(([m, req, now, exits, add]) => { const avail = now - exits + add; return { m, req, avail, gap: avail - req }; });
  const worst = rows.reduce((a, b) => (b.gap < a.gap ? b : a));
  return (
    <Card title="People needed, people we will have, and the gap" aside="Demand from the volume plan; supply from the roster, known exits and hiring" accent="#7E4F7A">
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.2fr)", gap: 16, alignItems: "start" }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 800, color: T.ink, marginBottom: 6 }}>What drives the demand</div>
          {DRIVERS.map(([d, what, owner]) => (
            <div key={d} style={{ padding: "6px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}>
              <strong style={{ color: T.ink }}>{d}</strong>: {what}<div style={{ fontSize: 11, color: T.muted }}>Source: {owner}</div>
            </div>
          ))}
          <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>Confirmed inputs (roster, resignations, signed offers) are counted; the Sable crew is an assumption until the variation is signed.</div>
        </div>
        <div>
          <label style={{ fontSize: 12, fontWeight: 700, color: T.body, display: "inline-flex", gap: 6, alignItems: "center", marginBottom: 6 }}>Role
            <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)} style={{ border: `1px solid ${T.line}`, borderRadius: 8, padding: "4px 8px", fontSize: 13 }}><option>Haul truck operators</option></select>
          </label>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["Month", "Needed", "We will have", "Gap"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.m}><td style={{ ...td, fontWeight: 700, color: T.ink }}>{r.m} 2027</td><td style={td}>{r.req}</td><td style={td}>{r.avail}</td><td style={{ ...td, fontWeight: 800, color: r.gap < 0 ? T.bad : T.good }}>{r.gap < 0 ? `${-r.gap} short` : "Covered"}</td></tr>
            ))}</tbody>
          </table>
          <div style={{ marginTop: 8, fontSize: 13, color: T.ink, background: tint(T.bad, "10"), borderRadius: 10, padding: "8px 10px" }}>
            Biggest gap: <strong>{-worst.gap} operators short in {worst.m}</strong>. Covering it with overtime would cost about R{(-worst.gap * 0.06).toFixed(2)}m a month; hiring now costs R{(-worst.gap * 0.045).toFixed(2)}m a month once they start. Recruiting takes about 10 weeks, so the decision is needed by mid-January.
          </div>
        </div>
      </div>
    </Card>
  );
}

// Coverage: [crew and shift, role, seats needing a qualified person, assigned, planned leave, not eligible (licence or medical), relief available]
const COVER = [
  ["A crew, day", "Haul truck operators", 14, 14, 1, 0, 1],
  ["A crew, day", "Excavator and loader operators", 4, 4, 0, 0, 0],
  ["B crew, night", "Haul truck operators", 14, 12, 1, 1, 1],
  ["B crew, night", "Excavator and loader operators", 4, 4, 0, 1, 1],
  ["Workshop, day", "Fitters", 8, 8, 1, 0, 1],
  ["Drill and blast, day", "Drill operators and blasters", 6, 6, 0, 0, 0],
];
// HR delivery: [what, due, owner, needed first, status]
const HR_PLAN = [
  ["Payroll inputs close (December)", "15 Dec", "Payroll officer", "Overtime approved by managers", "Due"],
  ["Two night-shift operators start", "15 Jan", "HR officer", "Medicals and induction booked", "On track"],
  ["Sable crew: 8 operators recruited", "1 Apr", "HR officer", "Signed variation from Sable", "Waiting"],
  ["Mid-year appraisals and development plans", "28 Feb", "Line managers", "Appraisal forms issued", "Planned"],
  ["Licence renewals (3 in January)", "20 Jan", "Training officer", "Bookings with the licensing office", "Due"],
  ["Workplace Skills Plan to the SETA", "30 Apr", "HR manager", "Training records for 2026", "Planned"],
];
export function CoverageSchedule() {
  const [cover, setCover] = useSession("people:cover", () => COVER.map(([c, r, seats, asg, leave, inel, relief]) => ({ c, r, seats, asg, leave, inel, relief, intern: c === "Workshop, day" ? 1 : 0 })));
  const [plan, setPlan] = useSession("people:hrPlan", () => HR_PLAN.map(([w, d, o, pre, st]) => ({ w, d, o, pre, st })));
  const n = (v) => Number(v) || 0;
  const gapOf = (x) => Math.min(0, n(x.asg) - n(x.leave) - n(x.inel) + n(x.relief) + n(x.intern) - n(x.seats));
  const stTone = { Due: T.warn, Waiting: T.warn, "On track": T.good, Planned: T.body, Done: T.good };
  return (
    <>
      <EditableCard title="Coverage schedule: next week" aside="Seats that need a qualified person, against who is assigned; leave and eligibility taken off" accent="#7E4F7A" label="roster line"
        cols={[{ key: "c", label: "Crew and shift" }, { key: "r", label: "Role", width: 170 }, { key: "seats", label: "Seats", num: true }, { key: "asg", label: "Assigned", num: true }, { key: "leave", label: "On leave", num: true }, { key: "inel", label: "Not eligible", num: true }, { key: "relief", label: "Relief", num: true }, { key: "intern", label: "Placed interns", num: true }, { key: "gap", label: "Gap" }]}
        rows={cover.map((x) => ({ ...x, gap: gapOf(x) }))} setRows={(rs) => setCover(rs.map(({ gap, ...x }) => x))} blank={{ c: "", r: "", seats: "", asg: "", leave: "0", inel: "0", relief: "0", intern: "0" }}
        render={{ leave: (v) => n(v) || "–", inel: (v) => n(v) || "–", relief: (v) => n(v) || "–", intern: (v) => n(v) || "–", gap: (v) => <strong style={{ color: v < 0 ? T.bad : T.good }}>{v < 0 ? `${-v} seat${v < -1 ? "s" : ""} uncovered` : "Covered"}</strong> }}
        note="Placed interns come from My Requests: Interns once they are added under Setup, People. Machine availability comes from Engineering's line-up; this view is about people. Gaps go to the mine overseer to assign relief or overtime." />
      <EditableCard title="HR delivery schedule" aside="Owned dates; each becomes work in Execute" label="item"
        cols={[{ key: "w", label: "What", width: 220 }, { key: "d", label: "Due" }, { key: "o", label: "Owner" }, { key: "pre", label: "Needed first", width: 200 }, { key: "st", label: "Status", options: ["Planned", "Due", "On track", "Waiting", "Done"] }]}
        rows={plan} setRows={setPlan} blank={{ w: "", d: "", o: "HR officer", pre: "", st: "Planned" }}
        render={{ st: (v) => <strong style={{ color: stTone[v] || T.body }}>{v}</strong> }} />
    </>
  );
}

// Today: [crew, seats needing a qualified person, here and qualified, unknown (not clocked, not on the leave list), on approved leave]
const TODAY = [["A crew, day: trucks", 14, 14, 0, 1], ["A crew, day: loading", 4, 4, 0, 0], ["B crew, night: trucks", 14, 11, 2, 1], ["Workshop", 8, 7, 0, 1], ["Drill and blast", 6, 6, 0, 0]];
export function CoverageToday() {
  const [rows, setRows] = useState(TODAY);
  return (
    <Card title="Coverage today" aside="Unknown is someone we have not heard from; uncovered is a seat with nobody qualified in it" accent="#7E4F7A">
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 680 }}>
          <thead><tr>{["Crew", "Seats", "Here and qualified", "Unknown", "On leave", "State", ""].map((h, i) => <th key={i} style={th}>{h}</th>)}</tr></thead>
          <tbody>{rows.map(([c, seats, here, unknown, leave], i) => {
            const gap = seats - here;
            const state = gap <= 0 ? ["Covered", T.good] : unknown > 0 ? [`${gap} uncovered, ${unknown} unknown`, T.bad] : [`${gap} uncovered`, T.bad];
            return (
              <tr key={c} style={{ background: gap > 0 ? tint(T.bad, "08") : "transparent" }}>
                <td style={{ ...td, fontWeight: 700, color: T.ink }}>{c}</td><td style={td}>{seats}</td><td style={td}>{here}</td>
                <td style={{ ...td, fontWeight: unknown ? 800 : 400, color: unknown ? T.warn : T.body }}>{unknown || "–"}</td><td style={td}>{leave || "–"}</td>
                <td style={{ ...td, fontWeight: 800, color: state[1] }}>{state[0]}</td>
                <td style={td}>{gap > 0 && <span style={{ display: "inline-flex", gap: 4 }}>
                  {unknown > 0 && <button onClick={() => setRows(rows.map((r, k) => (k === i ? [r[0], r[1], r[2] + 1, r[3] - 1, r[4]] : r)))} style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 7, padding: "3px 8px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>Mark one present</button>}
                  <button onClick={() => setRows(rows.map((r, k) => (k === i ? [r[0], r[1], r[2] + 1, r[3], r[4]] : r)))} style={{ border: "none", background: T.shale, color: "#fff", borderRadius: 7, padding: "3px 8px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>Assign relief</button>
                </span>}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>Here and qualified comes from clock-ins matched to the roster and to current licences. Clock-in coverage (172 of 186) is tracked separately above.</div>
    </Card>
  );
}

/**
 * Safety MOS pieces built from the Safety review:
 *  - Forecast: exposure hours and the safety workload ahead; any injury-rate outlook says what it is based on.
 *  - Execute: events start provisional and are confirmed by the SHEQ officer, with dated investigation steps;
 *    readiness (induction, competency, fitness, licences) by role, with medical detail kept out of view.
 *  - Report: every rate shows what it is divided by; no hours means no rate, never zero.
 * Sample starting data; changes are saved with the company.
 */
import React, { useState } from "react";
import { T, Card, Pill, tint, th, td } from "./ui";
import { EditableCard, useSession } from "./setupEdit";
import { useSetup } from "./setup";
import { appointmentRows, APPOINTED } from "./sectorSetup";

// Exposure: hours worked by everyone on site (thousand), and the safety work the volume plan brings.
const EXPOSURE = [["Jan", 142, 12, 4, 3], ["Feb", 131, 11, 6, 2], ["Mar", 158, 13, 2, 5], ["Apr", 166, 14, 8, 2], ["May", 171, 14, 3, 4], ["Jun", 168, 14, 2, 6]];
export function SafetyForecast() {
  const total = EXPOSURE.reduce((n, r) => n + r[1], 0);
  const max = Math.max(...EXPOSURE.map((r) => r[1]));
  return (
    <Card title="Exposure and safety workload: the next six months" aside="From the volume plan and the roster; this is what the safety plan has to cover" accent="#2F7A8C">
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.3fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
        <div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["Month", "Hours worked (thousand)", "Critical-control checks a week", "Inductions due", "Certificates expiring"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{EXPOSURE.map(([m, h, c, ind, exp]) => (
              <tr key={m}>
                <td style={{ ...td, fontWeight: 700, color: T.ink }}>{m} 2027</td>
                <td style={td}><span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><span style={{ display: "inline-block", width: 90, height: 8, background: "#EEE", borderRadius: 4 }}><span style={{ display: "block", width: `${(h / max) * 100}%`, height: 8, background: "#2F7A8C", borderRadius: 4 }} /></span>{h}</span></td>
                <td style={td}>{c * 10}</td>
                <td style={{ ...td, fontWeight: ind >= 6 ? 800 : 400, color: ind >= 6 ? T.warn : T.body }}>{ind}</td>
                <td style={{ ...td, fontWeight: exp >= 5 ? 800 : 400, color: exp >= 5 ? T.warn : T.body }}>{exp}</td>
              </tr>
            ))}</tbody>
          </table>
          <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>{total.toLocaleString("en-ZA")} thousand hours in six months. April's eight inductions come from the second crew for the Sable expansion.</div>
        </div>
        <div style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 12, fontSize: 13, color: T.body, display: "grid", gap: 6 }}>
          <strong style={{ color: T.ink }}>Recordable injury rate outlook</strong>
          <div>Now <strong style={{ color: T.ink }}>0.8</strong> per 200 000 hours (rolling 12 months). Target <strong style={{ color: T.ink }}>1.0</strong>.</div>
          <div>Projection for June 2027: <strong style={{ color: T.ink }}>0.6 to 1.1</strong>.</div>
          <div style={{ fontSize: 12, color: T.muted }}>Based on the last six months' rate applied to the forecast hours. At this exposure one recordable injury moves the rate by about 0.1 (200 000 ÷ about 1.8 million hours a year), so a few injuries swing it. A low projected rate does not mean a crew is ready: readiness is checked in Execute.</div>
        </div>
      </div>
    </Card>
  );
}

// Events: [id, what, where, when, provisional class, confirmed class (or null), potential, steps [label, date, done], notify note]
const EVENTS = [
  ["NM-118", "Light vehicle and haul truck at the ramp 3 intersection", "Pit 2", "10 Dec, 14:20", "Near miss", null, "High", [["Reported", "10 Dec", true], ["Classified", "12 Dec", false], ["Investigation", "17 Dec", false], ["Actions agreed", "18 Dec", false], ["Actions checked", "15 Jan", false]], "Check with the SHEQ officer whether this must be reported, and to whom"],
  ["MT-031", "Fitter's hand cut changing a hydraulic hose", "Workshop", "4 Dec, 09:10", "First aid", "Medical treatment", "Low", [["Reported", "4 Dec", true], ["Classified", "5 Dec", true], ["Investigation", "9 Dec", true], ["Actions agreed", "10 Dec", true], ["Actions checked", "8 Jan", false]], "Not reportable outside the company (SHEQ officer, 5 Dec)"],
  ["PD-014", "Dozer track damaged on a buried boulder", "Pit 5", "28 Nov, 22:40", "Property damage", "Property damage", "Medium", [["Reported", "28 Nov", true], ["Classified", "29 Nov", true], ["Investigation", "3 Dec", true], ["Actions agreed", "4 Dec", true], ["Actions checked", "4 Dec", true]], "Customer informed under the Sable contract (2 Dec)"],
];
export function IncidentRegister() {
  const [events, setEvents] = useSession("safety:events", EVENTS);
  const [form, setForm] = useState({ what: "", where: "Pit 2", done: "" });
  const add = () => {
    if (!form.what.trim()) return;
    setEvents([[`EV-${120 + events.length}`, form.what.trim(), form.where, "11 Dec, now", "To classify", null, "Not set", [["Reported", "11 Dec", true], ["Classified", "Due 13 Dec", false], ["Investigation", "–", false], ["Actions agreed", "–", false], ["Actions checked", "–", false]], `Immediate action: ${form.done.trim() || "not recorded"}`], ...events]);
    setForm({ what: "", where: "Pit 2", done: "" });
  };
  const inp = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit" };
  return (
    <Card title="Events and investigations" aside="Anyone reports in a minute; the SHEQ officer confirms the class and owns the investigation" accent="#2F7A8C">
      <form onSubmit={(e) => { e.preventDefault(); add(); }} style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", background: T.cream, borderRadius: 10, padding: "8px 10px", marginBottom: 12 }}>
        <strong style={{ fontSize: 13, color: T.ink }}>Report an event</strong>
        <input aria-label="What happened" placeholder="What happened" value={form.what} onChange={(e) => setForm({ ...form, what: e.target.value })} style={{ ...inp, flex: "1 1 220px" }} />
        <select aria-label="Where" value={form.where} onChange={(e) => setForm({ ...form, where: e.target.value })} style={inp}>{["Pit 2", "Pit 5", "Workshop", "Office"].map((x) => <option key={x}>{x}</option>)}</select>
        <input aria-label="What was done straight away" placeholder="What was done straight away" value={form.done} onChange={(e) => setForm({ ...form, done: e.target.value })} style={{ ...inp, flex: "1 1 200px" }} />
        <button type="submit" disabled={!form.what.trim()} style={{ border: "none", background: form.what.trim() ? T.shale : "#E0E0E0", color: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: form.what.trim() ? "pointer" : "not-allowed" }}>Report event</button>
      </form>
      <div style={{ display: "grid", gap: 10 }}>
        {events.map(([id, what, where, when, prov, conf, pot, steps, note]) => (
          <div key={id} style={{ border: `1px solid ${T.line}`, borderLeft: `5px solid ${pot === "High" ? T.bad : pot === "Medium" ? T.warn : "#9E9E9E"}`, borderRadius: 10, padding: "10px 12px", display: "grid", gap: 6 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "baseline" }}>
              <strong style={{ color: T.ink }}>{id}</strong><span style={{ color: T.ink }}>{what}</span><span style={{ fontSize: 12, color: T.muted }}>{where} · {when}</span>
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", fontSize: 12 }}>
              {conf ? <Pill color={T.good} bg={T.goodSoft}>Confirmed: {conf}</Pill> : <Pill color={T.warn} bg={T.warnSoft}>Provisional: {prov}</Pill>}
              {conf && conf !== prov && <Pill>Reported as: {prov}</Pill>}
              <Pill color={pot === "High" ? T.bad : T.body} bg={pot === "High" ? T.badSoft : "#F2F2F2"}>Potential: {pot}</Pill>
            </div>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              {steps.map(([l, d, done]) => <span key={l} style={{ fontSize: 11, borderRadius: 6, padding: "3px 7px", background: done ? tint(T.good, "1F") : "#F2F2F2", color: done ? T.good : T.body, fontWeight: 700 }}>{done ? "Done" : "Due"} · {l} · {d}</span>)}
            </div>
            <div style={{ fontSize: 12, color: T.muted }}>{note}</div>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Names and medical detail stay with the SHEQ officer; this view shows the facts, the class and the dates. A closed action keeps the date it was checked; a new finding at the same place opens a new item.</div>
    </Card>
  );
}

// Readiness by role: [role, people, inducted, competent, fit for work, licences current, next expiry]
const READY = [
  ["Haul truck operators", 48, 48, 46, 47, 45, "3 licences in January"],
  ["Excavator operators", 12, 12, 12, 12, 11, "1 licence on 20 Dec"],
  ["Drill and blast crew", 10, 10, 9, 10, 10, "Blasting certificate, March"],
  ["Fitters and artisans", 22, 22, 22, 21, 22, "Trade test records complete"],
  ["New starters (Sable crew)", 8, 2, 0, 6, 0, "Induction 14 to 18 Dec"],
];
export function SafetyReadiness() {
  const [rows, setRows] = useSession("safety:ready", () => READY.map(([r, n, ind, comp, fit, lic, next]) => ({ r, n, ind, comp, fit, lic, next })));
  const { divisions, siteInfo } = useSetup();
  const ap = appointmentRows(divisions, siteInfo).rows;
  const filled = ap.filter((x) => (APPOINTED[x.key] || "").trim()).length;
  const num = (v) => Number(v) || 0;
  const cell = (k) => (v, r) => <strong style={{ color: num(v) < num(r.n) ? T.bad : T.good }}>{num(v)} of {num(r.n)}</strong>;
  return (
    <EditableCard title="Who is ready to work" aside="Induction, competency, fitness and licences by role. Fitness shows fit or not fit only." accent="#2F7A8C" label="role"
      cols={[{ key: "r", label: "Role", width: 180 }, { key: "n", label: "People", num: true }, { key: "ind", label: "Inducted", num: true }, { key: "comp", label: "Competency signed off", num: true }, { key: "fit", label: "Fit for work", num: true }, { key: "lic", label: "Licences current", num: true }, { key: "ready", label: "Ready to work" }, { key: "next", label: "Next", width: 170 }]}
      rows={rows.map((x) => ({ ...x, ready: Math.min(num(x.ind), num(x.comp), num(x.fit), num(x.lic)) }))} setRows={(rs) => setRows(rs.map(({ ready, ...x }) => x))} blank={{ r: "", n: "", ind: "0", comp: "0", fit: "0", lic: "0", next: "" }}
      render={{ ind: cell("ind"), comp: cell("comp"), fit: cell("fit"), lic: cell("lic"), ready: (v, r) => <strong style={{ color: v < num(r.n) ? T.bad : T.good }}>{v} of {num(r.n)}</strong> }}
      note={`Legal appointments from Setup: ${filled} of ${ap.length} filled${ap.length - filled ? `; ${ap.length - filled} still needed before work starts at those sites` : ""}. Production sees who is ready when it builds the line-up; anyone not ready cannot be rostered on that machine.`} />
  );
}

// Rate basis by site: [site, recordable cases (12 months), hours worked (12 months) or null if not loaded]
const BASIS = [["Pit 2, Mpumalanga", 5, 1050000], ["Pit 5, Limpopo", 1, null], ["Workshop and office", 0, 180000]];
export function RateBasis() {
  const rate = (c, h) => (h ? ((c * 200000) / h).toFixed(2) : null);
  const totalH = BASIS.reduce((n, r) => n + (r[2] || 0), 0), totalC = BASIS.reduce((n, r) => n + r[1], 0);
  return (
    <Card title="Recordable injury rate: what it is divided by" aside="Cases × 200 000 ÷ hours worked, rolling 12 months, employees and contractors">
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{["Where", "Recordable cases", "Hours worked", "Rate"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
        <tbody>{BASIS.map(([s, c, h]) => (
          <tr key={s}><td style={{ ...td, fontWeight: 600, color: T.ink }}>{s}</td><td style={td}>{c}</td><td style={td}>{h ? h.toLocaleString("en-ZA") : <span style={{ color: T.bad, fontWeight: 700 }}>Not loaded for November</span>}</td>
            <td style={{ ...td, fontWeight: 800, color: h ? T.ink : T.muted }}>{rate(c, h) || "No rate"}</td></tr>
        ))}
          <tr><td style={{ ...td, fontWeight: 800, color: T.ink }}>Sites with hours</td><td style={td}>{totalC - 1}</td><td style={td}>{totalH.toLocaleString("en-ZA")}</td><td style={{ ...td, fontWeight: 800, color: T.ink }}>{rate(totalC - 1, totalH)}</td></tr>
        </tbody>
      </table>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>Pit 5's hours for November are not in, so it has no rate and is left out of the total rather than counted as zero hours. Owner of the gap: Pit 5 time keeper.</div>
    </Card>
  );
}

// Plan: [what, how often or when, where, owner, why (requirement), before it can start, goes to]
const SAFETY_PLAN = [
  ["Berm height and windrow checks, every haul road", "Every shift", "Pit 2, Pit 5", "Shift supervisors", "Critical control: vehicle interaction", "Survey of the new ramp at Pit 5", "Work queue"],
  ["Isolation checks before maintenance", "Every job", "Workshop", "Engineering foreman", "Critical control: energy isolation", "Lock-out kits issued to the second crew", "Work queue"],
  ["Planned task observations", "20 a week", "All sites", "SHEQ officer and supervisors", "Strategy: leading safety work every shift", "–", "Work queue"],
  ["Highwall inspection", "Wednesday, weekly", "Pit 2", "Mine overseer", "Geotechnical plan", "–", "Work queue"],
  ["Sable crew induction and competency sign-off", "14 to 18 Dec", "Pit 5", "Trainer", "Sable site safety schedule", "Medicals booked", "Work queue and calendar"],
  ["Customer safety audit, Inyanga", "28 Jan 2027", "Pit 2", "SHEQ officer", "Inyanga contract, schedule 4", "Close the berm findings first", "Critical events calendar"],
  ["Emergency drill: pit evacuation", "4 Feb 2027", "Pit 2", "SHEQ officer", "Emergency plan", "–", "Critical events calendar"],
];
export function SafetyPlan() {
  const [rows, setRows] = useSession("safety:plan", () => SAFETY_PLAN.map(([w, when, where, own, why, pre, to]) => ({ w, when, where, own, why, pre, to })));
  return (
    <EditableCard title="Safety plan: checks, inspections and dates" aside="Each line has an owner and lands in the work queue or the calendar" accent="#2F7A8C" label="plan line"
      cols={[{ key: "w", label: "What", width: 220 }, { key: "when", label: "When" }, { key: "where", label: "Where" }, { key: "own", label: "Owner" }, { key: "why", label: "Why", width: 180 }, { key: "pre", label: "Needed first", width: 170 }, { key: "to", label: "Goes to", options: ["Work queue", "Critical events calendar", "Work queue and calendar"] }]}
      rows={rows} setRows={setRows} blank={{ w: "", when: "", where: "", own: "SHEQ officer", why: "", pre: "–", to: "Work queue" }} render={{ why: (v) => <span style={{ fontSize: 12 }}>{v}</span> }} />
  );
}

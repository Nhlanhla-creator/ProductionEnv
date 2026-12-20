/**
 * Production and Engineering, round 7.
 *  - One downtime register for both functions. Production captures the stop and the restart; Engineering triages,
 *    repairs and releases. Technical condition, operating effect, blocker, next owner and contract responsibility
 *    are kept apart, and each event shows two clocks: technical asset-hours and the interruption to the work.
 *  - Contract cases are raised and run by Production (Operations). Commercial and Finance see them read-only.
 *  - Forecast leads with demand against capacity; Engineering explains the haul-truck hours gap.
 *  - Plan shows maintenance windows with distinct provisional, booked, in-progress and released states.
 *  - The construction example shows work packages in cubic metres and monthly payment certificates with retention.
 * Sample data for Ocean Blue (and the earthworks and civils example), Friday 11 December 2026.
 */
import React, { useState } from "react";
import { Plus, Clock, Wrench, Truck, Lock } from "lucide-react";
import { T, Card, Pill, StatCard, Banner, PALETTE as P, th, td, tint } from "./ui";
import { EditableCard, useSession } from "./setupEdit";

const btn = { display: "inline-flex", alignItems: "center", gap: 5, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 8, padding: "4px 9px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const dark = { ...btn, background: T.shale, color: "#fff", border: `1px solid ${T.shale}` };
const fld = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: T.ink };

// ─── One downtime register ───────────────────────────────────────────────────
// tech: technical asset-hours unavailable so far; op: hours the work was interrupted (a spare can shorten this).
export const DOWNTIME_EVENTS = [
  {
    id: "DT-2041", asset: "HT-07", what: "Cat 777G haul truck, Pit 2", kind: "Breakdown", stopped: "Today 04:10", status: "open",
    technical: "Down: hydraulic pump, second failure", operating: "Pit 2 short one truck; HT-12 moved in from standby at 07:00",
    blocker: "Waiting for parts: no pump in stock", owner: "Buyer, with the Cat dealer", wo: "WO-4471", eta: "13 Dec 14:00, estimated",
    contract: "Ours: no customer relief. Cat dealer's 48-hour parts promise is being watched (case CX-09).", tech: 10.2, op: 2.8,
    segments: [["04:10", "06:00", "Diagnosis", "Engineering"], ["06:00", "now", "Waiting for parts (Cat dealer)", "Supply"]],
  },
  {
    id: "DT-2040", asset: "DR-02", what: "Drill rig, Pit 2", kind: "Unknown", stopped: "10 Dec 23:30", status: "open",
    technical: "Unknown: not yet triaged", operating: "Drilling for the 14 Dec blast is behind by 9 holes",
    blocker: "Cause and expected return not captured", owner: "Engineering foreman", wo: "Not raised", eta: "Unknown",
    contract: "Not assessed yet", tech: 12.7, op: 12.7, missing: ["Cause", "Expected return", "Work order"],
    segments: [["23:30", "now", "Not classified", "Engineering"]],
  },
  {
    id: "DT-2039", asset: "HT-11", what: "Cat 777G haul truck, Pit 2", kind: "Breakdown", stopped: "10 Dec 06:00", status: "restored",
    technical: "Released by Engineering 10:00", operating: "Spare truck restored the work at 08:00; HT-11 back at 11:00 once the customer reopened ramp 3",
    blocker: "None", owner: "Closed", wo: "WO-4466", eta: "Restored 10 Dec 11:00",
    contract: "Proposed: 1 hour customer delay (ramp access, 10:00 to 11:00), clause 14.3", tech: 4, op: 2,
    segments: [["06:00", "10:00", "Repair: alternator", "Engineering"], ["10:00", "11:00", "Waiting for customer access to ramp 3", "Customer"]],
  },
  {
    id: "DT-2037", asset: "HT-03", what: "Cat 777G haul truck, Pit 2", kind: "Planned service", stopped: "10 Dec 06:00", status: "restored",
    technical: "250-hour service; released 17:00", operating: "Planned: no loss against the plan for the first 8 hours",
    blocker: "None", owner: "Closed", wo: "WO-4460", eta: "Restored 10 Dec 17:00",
    contract: "None: planned work", tech: 11, op: 3, overrun: "Planned 06:00 to 14:00; overran 3 hours (seized drain plug)",
    segments: [["06:00", "14:00", "Planned service window", "Engineering"], ["14:00", "17:00", "Overrun", "Engineering"]],
  },
  {
    id: "DT-2038", asset: "HT-05", what: "Cat 777G haul truck, Pit 5", kind: "Operating delay", stopped: "10 Dec 02:10", status: "restored",
    technical: "Not a technical stop", operating: "Waited for the dozer to clear a spill on the Pit 5 ramp",
    blocker: "None", owner: "Closed", wo: "Not needed", eta: "Restored 10 Dec 03:40",
    contract: "Ours: no customer relief", tech: 0, op: 1.5,
    capture: "Captured offline on tablet T-19 at 02:12 (no signal in Pit 5); synced at 06:05. Event time and capture time are kept apart.",
    segments: [["02:10", "03:40", "Waiting for the ramp to be cleared", "Production"]],
  },
  {
    id: "DT-2036", asset: "Weighbridge", what: "Customer weighbridge, Pit 2", kind: "Operating delay", stopped: "9 Dec 13:00", status: "restored",
    technical: "Not our asset", operating: "Loads held for 4 hours; 6 trucks queued, then re-routed (9 truck-hours)",
    blocker: "None", owner: "Closed", wo: "Not needed", eta: "Restored 9 Dec 17:00",
    contract: "Customer delay, clause 14.3: notice due 16 Dec (case CX-12)", tech: 0, op: 4,
    segments: [["13:00", "17:00", "Customer weighbridge down", "Customer"]],
  },
];

export function DowntimeRegister({ role }) {
  const [events, setEvents] = useSession("ops:downtime", DOWNTIME_EVENTS);
  const [pick, setPick] = useState(events[0].id);
  const [show, setShow] = useState("open");
  const [form, setForm] = useState(null);
  const [fix, setFix] = useState(null);
  const [fixForm, setFixForm] = useState(null);
  const ev = events.find((e) => e.id === pick) || events[0];
  const rows = events.filter((e) => show === "all" || e.status === show);
  const open = events.filter((e) => e.status === "open");
  const add = () => {
    if (!form.asset.trim()) return;
    const n = { id: `DT-20${42 + events.length - DOWNTIME_EVENTS.length}`, asset: form.asset.trim(), what: form.where, kind: "Unknown", stopped: `Today ${form.time}`, status: "open", technical: "Not yet triaged", operating: form.effect || "Not captured", blocker: "Waiting for Engineering triage", owner: "Engineering foreman", wo: "Not raised", eta: "Unknown", contract: "Not assessed yet", tech: 0, op: 0, missing: ["Cause", "Expected return"], segments: [[form.time, "now", form.symptom || "Not classified", "Engineering"]] };
    setEvents([n, ...events]); setPick(n.id); setForm(null); setShow("open");
  };
  const eng = role === "engineering";
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <Banner title="Downtime register" sub={eng ? "Engineering view: triage, repair and technical release. Production sees the same events." : "Production view: capture the stop and the restart. Engineering triages and releases the same events."} icon={eng ? "wrench" : "truck"} aside={<Pill color="#fff" bg="rgba(255,255,255,0.18)">{open.length} open now</Pill>} />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.5fr) minmax(300px, 1fr)", gap: 16, alignItems: "start" }}>
        <Card title={eng ? "Triage and restoration queue" : "Stops, newest first"} aside="One event ID for both functions">
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
            {[["open", "Open"], ["restored", "Restored"], ["all", "All"]].map(([id, l]) => <button key={id} aria-pressed={show === id} onClick={() => setShow(id)} style={show === id ? { ...dark, padding: "3px 10px" } : { ...btn, padding: "3px 10px" }}>{l}</button>)}
            <span style={{ flex: 1 }} />
            {!eng && <button style={dark} onClick={() => setForm({ asset: "", where: "Pit 2", time: "14:20", symptom: "", effect: "" })}><Plus size={13} aria-hidden="true" /> Capture a stop</button>}
          </div>
          {form && (
            <div style={{ display: "grid", gap: 6, background: T.cream, borderRadius: 10, padding: 10, marginBottom: 10 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 90px", gap: 6 }}>
                <input aria-label="Machine or service" placeholder="Machine, for example HT-04" value={form.asset} onChange={(e) => setForm({ ...form, asset: e.target.value })} style={fld} />
                <input aria-label="Where" value={form.where} onChange={(e) => setForm({ ...form, where: e.target.value })} style={fld} />
                <input aria-label="Stopped at" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} style={fld} />
              </div>
              <input aria-label="What you saw" placeholder="What you saw (unknown is fine)" value={form.symptom} onChange={(e) => setForm({ ...form, symptom: e.target.value })} style={fld} />
              <input aria-label="Effect on the work" placeholder="Effect on the work" value={form.effect} onChange={(e) => setForm({ ...form, effect: e.target.value })} style={fld} />
              <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}><button style={btn} onClick={() => setForm(null)}>Cancel</button><button style={dark} onClick={add}>Capture</button></div>
            </div>
          )}
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
              <thead><tr>{(eng ? ["Event", "Stopped", "Technical condition", "Blocker now", "Next owner", "Expected back"] : ["Event", "Stopped", "Effect on the work", "Blocker now", "Next owner", "Expected back"]).map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{rows.map((e) => (
                <tr key={e.id} onClick={() => setPick(e.id)} style={{ cursor: "pointer", background: e.id === ev.id ? T.cream : "transparent" }}>
                  <td style={{ ...td, color: T.ink, fontWeight: 700 }}>{e.asset}<div style={{ fontSize: 11, color: T.muted, fontWeight: 400 }}>{e.id}. {e.kind}</div></td>
                  <td style={{ ...td, whiteSpace: "nowrap", fontSize: 12 }}>{e.stopped}</td>
                  <td style={{ ...td, fontSize: 12 }}>{eng ? e.technical : e.operating}</td>
                  <td style={{ ...td, fontSize: 12, color: e.missing ? T.bad : T.body, fontWeight: e.missing ? 700 : 400 }}>{e.blocker}</td>
                  <td style={{ ...td, fontSize: 12 }}>{e.owner}</td>
                  <td style={{ ...td, fontSize: 12 }}>{e.status === "restored" ? <Pill color={T.good} bg={T.goodSoft}>{e.eta}</Pill> : e.eta}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
        <Card title={`${ev.asset}: ${ev.id}`} aside={ev.what}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
            <div style={{ background: tint(P.wine, "12"), borderRadius: 10, padding: "8px 10px" }}><div style={{ fontSize: 11, color: T.muted, display: "flex", gap: 4, alignItems: "center" }}><Wrench size={12} aria-hidden="true" /> Technical, asset-hours</div><strong style={{ fontSize: 20, color: T.ink }}>{ev.tech}</strong></div>
            <div style={{ background: tint(P.teal, "12"), borderRadius: 10, padding: "8px 10px" }}><div style={{ fontSize: 11, color: T.muted, display: "flex", gap: 4, alignItems: "center" }}><Truck size={12} aria-hidden="true" /> Work interrupted, hours</div><strong style={{ fontSize: 20, color: T.ink }}>{ev.op}</strong></div>
          </div>
          {[["Technical condition", ev.technical, "Engineering"], ["Effect on the work", ev.operating, "Production"], ["Blocker now", ev.blocker, ""], ["Next action owner", ev.owner, ""], ["Work order", ev.wo, ""], ["Contract responsibility", ev.contract, "Operations"]].map(([k, v, who]) => (
            <div key={k} style={{ display: "grid", gridTemplateColumns: "130px 1fr", gap: 8, padding: "5px 0", borderBottom: `1px solid ${T.line}`, fontSize: 12 }}><span style={{ color: T.muted }}>{k}{who && <span style={{ display: "block", fontSize: 10 }}>{who}</span>}</span><span style={{ color: T.ink }}>{v}</span></div>
          ))}
          {ev.overrun && <div style={{ fontSize: 12, color: T.warn, marginTop: 6 }}>{ev.overrun}</div>}
          <div style={{ fontSize: 12, fontWeight: 800, color: T.ink, margin: "10px 0 4px", display: "flex", gap: 5, alignItems: "center" }}><Clock size={13} aria-hidden="true" /> Time segments, no overlaps</div>
          {ev.segments.map(([a, b, what, who]) => <div key={a + what} style={{ display: "grid", gridTemplateColumns: "92px 1fr auto", gap: 6, fontSize: 12, padding: "3px 0" }}><span style={{ color: T.muted }}>{a} to {b}</span><span style={{ color: T.ink }}>{what}</span><Pill>{who}</Pill></div>)}
          {ev.capture && <div style={{ marginTop: 8, fontSize: 12, color: T.ink, background: T.cream, borderRadius: 8, padding: "6px 8px" }}>{ev.capture}</div>}
          {(ev.revisions || []).length > 0 && <div style={{ marginTop: 8, fontSize: 12 }}><strong>Corrections</strong>{ev.revisions.map((r) => <div key={r} style={{ color: T.body }}>{r}</div>)}<div style={{ color: T.muted }}>The original record is kept; reports built on it show which version they used.</div></div>}
          {fix === ev.id ? (
            <div style={{ display: "grid", gap: 6, marginTop: 8, background: T.cream, borderRadius: 8, padding: 8 }}>
              <select aria-label="Field to correct" value={fixForm?.field || "Stop time"} onChange={(e) => setFixForm({ ...(fixForm || {}), field: e.target.value })} style={fld}>{["Stop time", "Effect on the work", "Cause"].map((x) => <option key={x}>{x}</option>)}</select>
              <input aria-label="Corrected value" placeholder="Corrected value" value={fixForm?.value || ""} onChange={(e) => setFixForm({ ...(fixForm || {}), value: e.target.value })} style={fld} />
              <input aria-label="Reason" placeholder="Reason" value={fixForm?.reason || ""} onChange={(e) => setFixForm({ ...(fixForm || {}), reason: e.target.value })} style={fld} />
              <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}><button style={btn} onClick={() => { setFix(null); setFixForm(null); }}>Cancel</button><button style={dark} onClick={() => { if (!fixForm?.value || !fixForm?.reason) return; const n = (ev.revisions || []).length + 2; setEvents(events.map((x) => (x.id === ev.id ? { ...x, revisions: [...(x.revisions || []), `Version ${n}: ${form.field || "Stop time"} changed to "${form.value}". ${form.reason}. By ${eng ? "Engineering" : "the shift supervisor"}, just now.`] } : x))); setFix(null); setFixForm(null); }}>Save correction</button></div>
            </div>
          ) : <button style={{ ...btn, marginTop: 8 }} onClick={() => { setFix(ev.id); setFixForm({ field: "Stop time", value: "", reason: "" }); }}>Correct this record</button>}
          {ev.missing && <div style={{ marginTop: 8, fontSize: 12, color: T.ink, background: T.badSoft, borderRadius: 8, padding: "6px 8px" }}><strong>Still to capture:</strong> {ev.missing.join(", ")}. The interval counts as unclassified until then.</div>}
          {eng && ev.status === "open" && <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
            <button style={btn} onClick={() => setEvents(events.map((x) => (x.id === ev.id ? { ...x, technical: x.technical.startsWith("Unknown") ? "Triaged: cause being confirmed" : x.technical, missing: x.missing ? x.missing.filter((m) => m !== "Cause") : x.missing } : x)))}>Record triage</button>
            <button style={dark} onClick={() => setEvents(events.map((x) => (x.id === ev.id ? { ...x, technical: "Released by Engineering just now", blocker: "Waiting for Production to restart", owner: "Production supervisor", missing: undefined } : x)))}>Release to Production</button>
          </div>}
          {!eng && ev.status === "open" && ev.blocker.startsWith("Waiting for Production") && <button style={{ ...dark, marginTop: 10 }} onClick={() => setEvents(events.map((x) => (x.id === ev.id ? { ...x, status: "restored", eta: "Restarted just now", owner: "Closed", blocker: "None" } : x)))}>Record restart</button>}
        </Card>
      </div>
      <div style={{ fontSize: 12, color: T.muted }}>Technical hours are what Engineering reports against availability. Interrupted hours are what the work lost; a spare machine shortens them. A line stop that affects several machines counts each machine's hours and the interruption once.</div>
    </div>
  );
}

// ─── Contract cases, owned by Operations (Production) ───────────────────────
// [id, direction, what, clause, events, countable time, amount, notice, status, next decision, evidence missing]
export const CONTRACT_CASES = [
  ["CX-12", "Customer relief", "Customer weighbridge down, 9 Dec", "Inyanga Coal 14.3, customer delay", "DT-2036", "4 h", "R72k standby (estimate)", "Due 16 Dec: not yet approved", "Notice to approve", "Commercial approves the notice by 14 Dec", ""],
  ["CX-11", "Customer relief", "Waiting on the customer's blast, 2 Dec", "Inyanga Coal 14.3, customer delay", "Shift log, 2 Dec", "6 h", "R46k claimed", "Issued 3 Dec; acknowledged 4 Dec", "Submitted to the customer", "Customer decision at the 16 Dec meeting", ""],
  ["CX-10", "Penalty against us", "Tonnes below 95% of plan, December", "Inyanga Coal 12.2, 2% of the month's invoice a day, uncapped", "3 days so far", "3 days", "Up to R2.1m if all three count", "No notice needed", "Assessing", "One day overlaps the customer's ramp closure (DT-2039): Legal to confirm whether it is excluded", "Signed shift reports for 7 and 8 Dec"],
  ["CX-09", "Recovery from a supplier", "HT-07 pump: Cat dealer's 48-hour parts promise", "Cat parts and support agreement 6.1", "DT-2041", "Clock from 06:00 today", "Not set up: the agreement's credit rate is not verified", "Write to the dealer if not delivered by 06:00 13 Dec", "Watching", "Supply confirms the delivery date", "Credit rate from the agreement"],
  ["CX-08", "Customer relief", "Rain: ramp closed, 14 Oct", "Inyanga Coal 16.1, force majeure: standby rate", "Shift log, 14 Oct", "72 h", "R0.4m", "Issued 15 Oct", "Awaiting customer sign-off", "Follow up at the 16 Dec meeting", ""],
];
const DIR_TONE = { "Customer relief": [P.teal, "#E3F2F0"], "Penalty against us": [T.bad, T.badSoft], "Recovery from a supplier": [P.violet, "#ECEBF4"] };

export function ContractCases({ readOnly = false, who }) {
  const [cases, setCases] = useSession("ops:cases", CONTRACT_CASES);
  const approve = (id) => setCases(cases.map((c) => (c[0] === id ? [...c.slice(0, 7), "Approved 11 Dec; to issue", "Notice approved", "Issue the notice to the customer by 16 Dec", c[10]] : c)));
  return (
    <Card title={readOnly ? "Contract cases raised by Operations" : "Contract cases"} aside={readOnly ? `Read-only for ${who}. Operations raises and runs them; Commercial and Legal check the clause; Finance posts approved amounts.` : "Raised from downtime and delivery events. One live case per clause and period; every linked event is listed."}>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1080 }}>
          <thead><tr>{["Case", "Direction", "Clause", "Time and amount", "Notice", "Status and next decision", ""].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{cases.map((c) => { const [fg, bg] = DIR_TONE[c[1]]; return (
            <tr key={c[0]}>
              <td style={{ ...td, color: T.ink, fontWeight: 700 }}>{c[2]}<div style={{ fontSize: 11, color: T.muted, fontWeight: 400 }}>{c[0]}. Events: {c[4]}</div></td>
              <td style={td}><Pill color={fg} bg={bg}>{c[1]}</Pill></td>
              <td style={{ ...td, fontSize: 12 }}>{c[3]}</td>
              <td style={{ ...td, fontSize: 12 }}>{c[5]}<div style={{ fontWeight: 700, color: T.ink }}>{c[6]}</div></td>
              <td style={{ ...td, fontSize: 12, color: /^Due/.test(c[7]) ? T.bad : T.body, fontWeight: /^Due/.test(c[7]) ? 700 : 400 }}>{c[7]}</td>
              <td style={{ ...td, fontSize: 12 }}><strong style={{ color: T.ink }}>{c[8]}</strong><div>{c[9]}</div>{c[10] && <div style={{ color: T.bad }}>Missing: {c[10]}</div>}</td>
              <td style={td}>{readOnly ? <Lock size={14} color={T.muted} aria-label="Read-only" /> : c[8] === "Notice to approve" ? <button style={btn} onClick={() => approve(c[0])}>Record approval</button> : null}</td>
            </tr>
          ); })}</tbody>
        </table>
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Estimated exposure, approved amounts and posted amounts are kept apart. A penalty against us and a recovery from a supplier on the same event show both amounts, never netted. Notice deadlines stay live during a dispute.</div>
    </Card>
  );
}

// ─── Forecast ────────────────────────────────────────────────────────────────
// Haul truck hours a month: required by the plan against what the fleet can give.
const HOURS = [["Jan", 8600], ["Feb", 8700], ["Mar", 9040], ["Apr", 9040], ["May", 9200], ["Jun", 9300]];
const AVAILABLE = 8690;

export function ProductionDemand() {
  return (
    <Card title="Demand against capacity, Jan to Jun 2027" aside="Haul truck hours a month. Demand is the contract plan plus the Pit 5 ramp-up.">
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Month", "Hours the plan needs", "Hours the fleet can give", "Gap", "What it affects"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{HOURS.map(([m, need]) => { const gap = AVAILABLE - need; return (
            <tr key={m}><td style={{ ...td, color: T.ink, fontWeight: 700 }}>{m}</td><td style={td}>{need.toLocaleString("en-ZA")}</td><td style={td}>{AVAILABLE.toLocaleString("en-ZA")}</td>
              <td style={{ ...td, fontWeight: 800, color: gap < 0 ? T.bad : T.good }}>{gap < 0 ? `${Math.abs(gap)} short` : `${gap} spare`}</td>
              <td style={{ ...td, fontSize: 12 }}>{gap < -100 ? "Pit 5 ramp-up and the Inyanga plan from March" : gap < 0 ? "Absorbed by overtime" : "–"}</td></tr>
          ); })}</tbody>
        </table>
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Engineering's forecast shows how the 8 690 available hours are worked out. Unit economics are Finance's, under Finance, Forecast.</div>
    </Card>
  );
}

export function EngineeringCapacity() {
  const bridge = [["Scheduled hours: 14 trucks, two 12-hour shifts, 30 days", 10080], ["Less planned maintenance windows", -560], ["Less expected breakdowns at today's 86.2% availability", -830], ["Hours the fleet can give", 8690], ["Hours the plan needs from March", 9040]];
  const options = [["Rebuild the HT-07 and HT-04 hydraulic systems", "Fewer repeat failures: about 250 hours back", 100, "R1.1m, 3 weeks"], ["Reach the 88% availability target", "About 180 hours back", 170, "Root-cause programme already under way"], ["Lease two trucks for the rain season", "About 1 300 extra hours", -950, "R0.9m for 4 months (idea CI-036)"]];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
      <Card title="Why the fleet is 350 hours short from March" aside="Haul truck hours a month">
        {bridge.map(([k, v], i) => (
          <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13, fontWeight: i >= 3 ? 800 : 400 }}><span style={{ color: T.ink }}>{k}</span><span style={{ color: v < 0 ? T.bad : T.ink, whiteSpace: "nowrap" }}>{v < 0 ? "−" : ""}{Math.abs(v).toLocaleString("en-ZA")}</span></div>
        ))}
        <div style={{ fontSize: 13, color: T.bad, fontWeight: 800, marginTop: 8 }}>Gap: 350 hours a month</div>
        <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>Uses today's 86.2%. If availability reaches 88% by March, as the KPI outlook projects, the gap falls to about 170 hours.</div>
      </Card>
      <Card title="Options to close the gap" aside="Scenarios, not commitments">
        {options.map(([k, how, left, cost]) => (
          <div key={k} style={{ padding: "7px 0", borderBottom: `1px solid ${T.line}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13 }}><strong style={{ color: T.ink }}>{k}</strong><span style={{ fontWeight: 800, color: left <= 0 ? T.good : T.warn, whiteSpace: "nowrap" }}>{left <= 0 ? "Gap closed" : `${left} h still short`}</span></div>
            <div style={{ fontSize: 12, color: T.muted }}>{how}. {cost}.</div>
          </div>
        ))}
        <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>The rebuild is part of reaching 88%, so the two overlap rather than add up. Leasing closes the gap for the rain season with room to spare.</div>
      </Card>
    </div>
  );
}

// ─── Plan: maintenance windows, with states kept apart ──────────────────────
const WINDOWS = [
  ["HT-03", "250-hour service", "10 Dec, 06:00 to 14:00", "Released", "Released 17:00 after a 3-hour overrun"],
  ["DR-02", "250-hour service", "Fri 11 Dec, night shift", "On hold", "Booked with Production, but DR-02 stopped at 23:30; held until triage (action A-108)"],
  ["HT-05", "500-hour service", "Tue 15 Dec, day shift", "Provisional", "Parts to confirm with Stores"],
  ["PC2000", "Hose kit change", "Tue 22 Dec, day shift", "Provisional", "One hose kit short: request raised"],
  ["HT-07", "Breakdown repair", "Expected back 13 Dec 14:00", "In progress", "Not a planned window: waiting for the pump"],
];
const WIN_TONE = { Released: [T.good, T.goodSoft], "On hold": [T.bad, T.badSoft], Provisional: [T.warn, T.warnSoft], Booked: [P.petrol, "#E3F0F4"], "In progress": [P.violet, "#ECEBF4"] };

export function MaintenanceWindows() {
  const [wins, setWins] = useSession("ops:windows", () => WINDOWS.map(([m, w, win, st, note]) => ({ m, w, win, st, note })));
  return (
    <EditableCard title="Maintenance windows and machine release" aside="Shared by Production and Engineering. Provisional, booked, in progress and released are different states." label="window"
      cols={[{ key: "m", label: "Machine" }, { key: "w", label: "Work" }, { key: "win", label: "Window" }, { key: "st", label: "State", options: ["Provisional", "Booked", "In progress", "Released", "On hold"] }, { key: "note", label: "Note", width: 240 }]}
      rows={wins} setRows={setWins} blank={{ m: "", w: "", win: "", st: "Provisional", note: "" }}
      render={{ st: (v) => <Pill color={(WIN_TONE[v] || WIN_TONE.Provisional)[0]} bg={(WIN_TONE[v] || WIN_TONE.Provisional)[1]}>{v}</Pill>, note: (v) => <span style={{ fontSize: 12 }}>{v}</span> }}
      note="Production books the window; Engineering releases the machine. Moving a booked window is logged for both." />
  );
}

// ─── Construction example: work packages and payment certificates ────────────
// [package, contract, unit, programme to date, measured, accepted by the engineer, next milestone]
const PACKAGES = [
  ["Cut to fill, km 0 to 3.2", "Road upgrade, phase 2", "k m³", 64, 61, 58, "Layer works handover, 29 Jan"],
  ["Selected layer, km 0 to 1.8", "Road upgrade, phase 2", "k m³", 22, 19, 16, "Engineer's density tests, 17 Dec"],
  ["Access road earthworks", "Mine access road", "k m³", 48, 47, 47, "Drainage culverts start, 6 Jan"],
  ["Stormwater channels", "Mine access road", "m", 1200, 860, 820, "Concrete lining, 20 Jan"],
  ["Terrace platforms 1 to 3", "Plant yard terraces", "k m³", 30, 27, 25, "Platform 3 sign-off, 18 Dec"],
];
// [certificate, contract, period, certified R m, retention R m, status]
const CERTS = [
  ["PC-05", "Road upgrade, phase 2", "November", 5.4, 0.54, "Certified 4 Dec; due 3 Jan"],
  ["PC-04", "Road upgrade, phase 2", "October", 5.1, 0.51, "Paid 30 Nov"],
  ["PC-02", "Mine access road", "November", 3.9, 0.39, "Submitted; engineer to certify by 15 Dec"],
  ["PC-01", "Plant yard terraces", "November", 1.8, 0.18, "Paid 9 Dec"],
];

export function ConstructionWork() {
  const [pk, setPk] = useSession("ops:packages", () => PACKAGES.map(([p, c, u, plan, meas, acc, next]) => ({ p, c, u, plan, meas, acc, next })));
  const [ct, setCt] = useSession("ops:certs", () => CERTS.map(([n, c, per, cert, ret, st]) => ({ n, c, per, cert, ret, st })));
  const PK = pk.map((x) => [x.p, x.c, x.u, Number(x.plan) || 0, Number(x.meas) || 0, Number(x.acc) || 0, x.next]);
  const held = ct.reduce((n, r) => n + (Number(r.ret) || 0), 0) + 1.12; // earlier certificates on these contracts hold R1.12m
  const sum = (i) => PK.filter((r) => r[2] === "k m³").reduce((n, r) => n + r[i], 0);
  const pct = Math.round((sum(5) / sum(3)) * 100);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Banner title="Work packages and payment certificates" sub="Earthworks and civils: cubic metres measured and accepted against the programme; paid monthly by certificate, less 10% retention" icon="gauge" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
        <StatCard color={P.teal} label="Accepted against programme" value={`${pct}%`} unit="of the cubic metres due to date" />
        <StatCard color={P.copper} label="Claimed for November" value={`R${ct.filter((r) => r.per === "November").reduce((n, r) => n + (Number(r.cert) || 0), 0).toFixed(1)}m`} unit={`${ct.filter((r) => r.per === "November").length} certificates; before retention`} />
        <StatCard color={P.violet} label="Retention held by customers" value={`R${held.toFixed(1)}m`} unit="half released at practical completion" />
        <StatCard color={P.wine} label="Measured, not yet accepted" value={`${sum(4) - sum(5)}k m³`} unit="waiting for the engineer" good={false} />
      </div>
      <EditableCard title="Work packages" aside="Measured is our survey; accepted is the customer's engineer" label="package"
        cols={[{ key: "p", label: "Package", width: 190 }, { key: "c", label: "Contract" }, { key: "u", label: "Unit", options: ["k m³", "m", "m²", "t", "each"] }, { key: "plan", label: "Programme to date", num: true }, { key: "meas", label: "Measured", num: true }, { key: "acc", label: "Accepted", num: true }, { key: "next", label: "Next milestone", width: 180 }]}
        rows={pk} setRows={setPk} blank={{ p: "", c: "", u: "k m³", plan: "", meas: "", acc: "", next: "" }}
        render={{ plan: (v, r) => `${Number(v || 0).toLocaleString("en-ZA")} ${r.u}`, meas: (v, r) => `${Number(v || 0).toLocaleString("en-ZA")} ${r.u}`, acc: (v, r) => { const a = Number(v) || 0, pl = Number(r.plan) || 1; return <strong style={{ color: a / pl >= 0.95 ? T.good : a / pl >= 0.85 ? T.warn : T.bad }}>{a.toLocaleString("en-ZA")} {r.u} ({Math.round((a / pl) * 100)}%)</strong>; } }}
        note="Cubic metres and metres of channel are kept apart; they are never added together. Measured quantities come from the survey export when it is connected." />
      <EditableCard title="Payment certificates" aside="Certified, retained and paid are separate amounts" label="certificate"
        cols={[{ key: "n", label: "Certificate" }, { key: "c", label: "Contract" }, { key: "per", label: "Period" }, { key: "cert", label: "Certified (R m)", num: true }, { key: "ret", label: "Retention (R m)", num: true }, { key: "st", label: "Status", width: 200 }]}
        rows={ct} setRows={(rows) => setCt(rows.map((r) => ({ ...r, ret: r.ret === "" && r.cert !== "" ? +(Number(r.cert) * 0.1).toFixed(2) : r.ret })))} blank={{ n: `PC-0${ct.length + 2}`, c: "", per: "", cert: "", ret: "", st: "Draft" }}
        render={{ cert: (v) => (v === "" ? "–" : `R${Number(v).toFixed(1)}m`), ret: (v) => (v === "" ? "–" : `R${Number(v).toFixed(2)}m`) }}
        note="Retention fills in at 10% of the certified amount unless the contract says otherwise." />
    </div>
  );
}

// ─── Plant example: one line, one stop that idles several machines ───────────
const PLANT_HOURS = [["06:00", 640], ["07:00", 655], ["08:00", 290], ["09:00", 648], ["10:00", 470], ["11:00", 662], ["12:00", 651], ["13:00", 644]];
const PLANT_STOPS = [
  ["07:40 to 08:25", "CV-03 belt torn at the transfer chute", "Line stop", "45 min", "CV-03: 0.75 h technical. JC-01, CC-01, SC-01 idle: 0.75 h each, operating loss", "Engineering"],
  ["10:10 to 10:40", "Cone crusher CC-01 choked: wet feed", "Reduced rate, not a stop", "30 min at about 70%", "No machine down; lost tonnes counted against throughput", "Production"],
];

export function PlantRun() {
  const target = 650;
  const tonnes = PLANT_HOURS.reduce((n, h) => n + h[1], 0);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Banner title="Plant run, mine processing plant, day shift" sub="Crushing and screening: tonnes an hour by belt scale; one line stop counted once, each idle machine's hours counted apart" icon="gauge" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
        <StatCard color={P.teal} label="Product to stockpile so far" value={`${(tonnes / 1000).toFixed(2)} kt`} unit={`plan ${(target * PLANT_HOURS.length / 1000).toFixed(2)} kt by 14:00`} good={false} />
        <StatCard color={P.copper} label="Line interruptions" value="45 min" unit="1 stop, counted once" good={false} />
        <StatCard color={P.wine} label="Machine-hours lost" value="3.0 h" unit="CV-03 down 0.75 h; 3 machines idle 0.75 h each" good={false} />
        <StatCard color={P.sage} label="Oversize in product" value="3.6%" unit="12:00 sample, target 2%" good={false} />
      </div>
      <Card title="Tonnes an hour" aside={`Target ${target} tph`}>
        <div style={{ display: "grid", gap: 4 }}>{PLANT_HOURS.map(([h, t]) => (
          <div key={h} style={{ display: "grid", gridTemplateColumns: "50px 1fr 60px", gap: 8, alignItems: "center", fontSize: 12 }}>
            <span style={{ color: T.muted }}>{h}</span>
            <div style={{ height: 12, background: "#F0F0F0", borderRadius: 6, position: "relative" }}><div style={{ width: `${(t / 700) * 100}%`, height: 12, borderRadius: 6, background: t >= target * 0.97 ? T.good : T.warn }} /><span style={{ position: "absolute", left: `${(target / 700) * 100}%`, top: -2, height: 16, width: 2, background: T.ink }} /></div>
            <strong style={{ color: T.ink, textAlign: "right" }}>{t}</strong>
          </div>
        ))}</div>
      </Card>
      <Card title="Stops and slowdowns" aside="Same downtime register as every other operation">
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 860 }}>
            <thead><tr>{["When", "What happened", "Kind", "Line lost", "Machine hours", "Owner"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{PLANT_STOPS.map((r) => <tr key={r[0]}>{r.map((c, j) => <td key={j} style={{ ...td, fontSize: j === 4 ? 12 : 13, color: j === 1 ? T.ink : T.body, fontWeight: j === 1 ? 700 : 400 }}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

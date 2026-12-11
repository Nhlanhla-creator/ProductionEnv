/**
 * Module views. Every module shares a frame (KPIs, actions, alerts, hand-overs, meetings),
 * but each has its own panels that fit how that function actually works.
 */
import React, { useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, Legend, AreaChart, Area, ReferenceLine,
} from "recharts";
import { T, Card, Grid, KpiCard, Pill, Progress, Icon, ActionStatus, ViewSwitch, th, td } from "./ui";
import { KPIS, ALERTS, TIERS, COURSES, TRAINING, IDPS, BENCHMARKS, BENCHMARK_TYPES } from "./data";
import { AlertList, HandoffMap, TierTable } from "./parts";
import { PlanActualChart, BenchmarkNote, benchLabels } from "./period";
import { InsightPanel } from "./insights";
import { useActions, AddActionButton } from "./actions";
import { FunctionStrategyPanel } from "./strategy";

const axis = { tick: { fontSize: 11, fill: T.muted }, axisLine: false, tickLine: false };
const tip = { contentStyle: { borderRadius: 10, border: `1px solid ${T.line}`, fontSize: 12 }, cursor: { fill: "rgba(62,39,35,0.04)" } };
const Table = ({ children }) => <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse" }}>{children}</table></div>;
const Note = ({ children }) => <div style={{ fontSize: 12, color: T.muted, marginTop: 10, lineHeight: 1.5 }}>{children}</div>;
const Tone = (ok) => (ok ? T.good : T.bad);

// ─── Sales and commercial ─────────────────────────────────────────────────────
function Commercial() {
  const pipeline = [
    { stage: "Leads", n: 6, value: 310 }, { stage: "Qualified", n: 4, value: 220 }, { stage: "Bidding", n: 2, value: 140 }, { stage: "Negotiating", n: 1, value: 62 }, { stage: "Won", n: 0, value: 0 },
  ];
  const slas = [["Monthly volume delivered", false], ["Haul fleet availability 85%+", true], ["Zero LTIs", true], ["Shift report by 08:00", true], ["Claims within 7 days", true], ["Dust suppression", true], ["Road maintenance", true], ["Blast notices 24 h", true], ["Monthly safety stats", true], ["Survey reconciliation", true]];
  return (
    <>
      <Card title="Sales pipeline" aside="New work, R million contract value">
        <div style={{ display: "flex", gap: 0, overflowX: "auto" }}>
          {pipeline.map((p, i) => (
            <div key={p.stage} style={{ flex: "1 0 140px", padding: "14px 20px 14px 26px", marginLeft: i ? -6 : 0, background: i === pipeline.length - 1 ? T.good : i % 2 ? "#5D4037" : "#3E2723", color: "#fff",
              clipPath: i === 0 ? "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)" : "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%, 14px 50%)" }}>
              <div style={{ fontSize: 12, opacity: 0.85 }}>{p.stage}</div>
              <div style={{ fontSize: 20, fontWeight: 700 }}>R{p.value}m</div>
              <div style={{ fontSize: 12, opacity: 0.85 }}>{p.n} opportunities</div>
            </div>
          ))}
        </div>
        <Note>Growth goal: win a second client. Two bids are live; the strategy needs four this year.</Note>
      </Card>
      <Card title="Client service levels" aside="Inyanga Coal, this month: 9 of 10 met">
        <Grid min={220} gap={8}>
          {slas.map(([name, ok]) => (
            <div key={name} style={{ display: "flex", alignItems: "center", gap: 8, border: `1px solid ${T.line}`, borderRadius: 10, padding: "8px 10px", fontSize: 13 }}>
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: Tone(ok) }} /> <span style={{ color: T.ink }}>{name}</span>
            </div>
          ))}
        </Grid>
      </Card>
    </>
  );
}

// ─── Production ───────────────────────────────────────────────────────────────
function Production() {
  const crews = [{ crew: "Crew A, day", t: 27.4 }, { crew: "Crew B, night", t: 23.1 }, { crew: "Crew C, day", t: 26.2 }, { crew: "Crew D, night", t: 21.8 }];
  return (
    <>
      <Card title="Tonnes by week: plan, actual and forecast" aside="Thousand tonnes">
        <PlanActualChart rows={[
          { x: "W46", plan: 190, actual: 186 }, { x: "W47", plan: 196, actual: 193 }, { x: "W48", plan: 196, actual: 184 }, { x: "W49", plan: 196, actual: 189 },
          { x: "W50", plan: 196, actual: 182 }, { x: "W51", plan: 196, forecast: 188 }, { x: "W52", plan: 150, forecast: 146 },
        ]} bench="tonnes_week" />
      </Card>
      <Card title="Average tonnes per shift by crew" aside="Last 4 weeks, thousand tonnes">
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={crews} margin={{ top: 10, right: 10, left: -20 }}>
            <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="crew" {...axis} /><YAxis {...axis} /><Tooltip {...tip} />
            <Bar dataKey="t" name="Tonnes per shift" radius={[6, 6, 0, 0]} barSize={40}>{crews.map((c) => <Cell key={c.crew} fill={c.crew.includes("night") ? "#6D4C41" : T.shale} />)}</Bar>
          </BarChart>
        </ResponsiveContainer>
        <Note>Night shifts move about 15% less. Operator gaps and slower hot-seat changes explain most of it.</Note>
      </Card>
    </>
  );
}

// ─── Engineering ──────────────────────────────────────────────────────────────
function Engineering() {
  const avail = [{ m: "HT-03", a: 94 }, { m: "EX-01", a: 92 }, { m: "HT-12", a: 91 }, { m: "DR-02", a: 88 }, { m: "EX-02", a: 86 }, { m: "HT-09", a: 84 }, { m: "HT-07", a: 61 }];
  const wo = [{ s: "Requested", n: 14 }, { s: "Planned", n: 9 }, { s: "Scheduled", n: 7 }, { s: "In progress", n: 4 }, { s: "Waiting parts", n: 5 }];
  const fuel = [{ m: "HT-12", l: 47 }, { m: "HT-03", l: 49 }, { m: "HT-09", l: 52 }, { m: "HT-05", l: 53 }, { m: "HT-07", l: 56 }];
  const due = [["DR-02", "250-hour service", "38 h", true], ["HT-03", "500-hour service", "72 h", false], ["EX-01", "Track inspection", "4 days", false], ["HT-12", "Tyre rotation", "6 days", false]];
  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)", gap: 16 }}>
        <Card title="Availability by machine" aside="Last 4 weeks, target 88%">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={avail} layout="vertical" margin={{ top: 34, left: 0, right: 20 }}>
              <CartesianGrid horizontal={false} stroke={T.line} /><XAxis type="number" domain={[0, 100]} {...axis} /><YAxis type="category" dataKey="m" width={52} {...axis} /><Tooltip {...tip} />
              <Bar dataKey="a" name="Availability %" radius={[0, 6, 6, 0]} barSize={16}>{avail.map((x) => <Cell key={x.m} fill={x.a >= 88 ? T.good : x.a >= 80 ? T.warn : T.bad} />)}</Bar>
              {benchLabels(BENCHMARKS.availability).map((b, i) => <ReferenceLine key={b.type} x={b.value} stroke={BENCHMARK_TYPES[b.type].color} strokeDasharray={BENCHMARK_TYPES[b.type].dash} strokeWidth={1.5}
                label={{ value: `${b.type === "best" ? `Best ${b.period || "month"}` : BENCHMARK_TYPES[b.type].label}: ${b.value}`, position: "top", dy: -i * 13, fontSize: 11, fontWeight: 600, fill: BENCHMARK_TYPES[b.type].color }} />)}
            </BarChart>
          </ResponsiveContainer>
          <BenchmarkNote items={BENCHMARKS.availability} unit="%" />
        </Card>
        <Card title="Work order backlog" aside="39 open · 3.1 crew-weeks">
          {wo.map((w) => (
            <div key={w.s} style={{ display: "grid", gridTemplateColumns: "110px 1fr 28px", gap: 10, alignItems: "center", padding: "6px 0" }}>
              <span style={{ fontSize: 13, color: T.ink }}>{w.s}</span>
              <div style={{ height: 12, background: "#F2F2F2", borderRadius: 9 }}><div style={{ width: `${(w.n / 14) * 100}%`, height: "100%", background: w.s === "Waiting parts" ? T.warn : T.shale, borderRadius: 9 }} /></div>
              <strong style={{ fontSize: 13, color: T.ink }}>{w.n}</strong>
            </div>
          ))}
          <Note>Five jobs wait for parts: a hand-over Supply owes Engineering.</Note>
        </Card>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)", gap: 16 }}>
        <Card title="Haul truck fuel burn: plan, actual and forecast" aside="Litres per engine hour, fleet average">
          <PlanActualChart better="down" bench="fuel_lph" height={220} rows={[
            { x: "Jul", plan: 48, actual: 57 }, { x: "Aug", plan: 48, actual: 49 }, { x: "Sep", plan: 48, actual: 55 }, { x: "Oct", plan: 48, actual: 54 },
            { x: "Nov", plan: 48, actual: 53 }, { x: "Dec", plan: 48, actual: 52 }, { x: "Jan", plan: 48, forecast: 50 }, { x: "Feb", plan: 48, forecast: 49 },
          ]} />
        </Card>
        <Card title="Fuel burn by truck" aside="Last 4 weeks, litres per engine hour">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={fuel} layout="vertical" margin={{ top: 46, left: 0, right: 20 }}>
              <CartesianGrid horizontal={false} stroke={T.line} /><XAxis type="number" domain={[0, 70]} {...axis} /><YAxis type="category" dataKey="m" width={52} {...axis} /><Tooltip {...tip} />
              <Bar dataKey="l" name="Litres per hour" radius={[0, 6, 6, 0]} barSize={16}>{fuel.map((x) => <Cell key={x.m} fill={x.l <= 48 ? T.good : x.l <= 52 ? T.warn : T.bad} />)}</Bar>
              {benchLabels(BENCHMARKS.fuel_lph).map((b, i) => <ReferenceLine key={b.type} x={b.value} stroke={BENCHMARK_TYPES[b.type].color} strokeDasharray={BENCHMARK_TYPES[b.type].dash} strokeWidth={1.5}
                label={{ value: `${b.type === "best" ? `Best ${b.period || "month"}` : BENCHMARK_TYPES[b.type].label}: ${b.value}`, position: "top", dy: -i * 13, fontSize: 11, fontWeight: 600, fill: BENCHMARK_TYPES[b.type].color }} />)}
            </BarChart>
          </ResponsiveContainer>
          <BenchmarkNote items={BENCHMARKS.fuel_lph} unit=" L/h" />
          <Note>HT-07 burns 22% more than the OEM figure for its duty: check idling and the injector service.</Note>
        </Card>
      </div>
      <Card title="Services due next">
        <Table>
          <thead><tr>{["Machine", "Service", "Due in", "Booked in line-up"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{due.map(([m, s, d, urgent]) => (
            <tr key={m}><td style={{ ...td, fontWeight: 700, color: T.ink }}>{m}</td><td style={td}>{s}</td><td style={{ ...td, color: urgent ? T.bad : T.body, fontWeight: urgent ? 700 : 400 }}>{d}</td><td style={td}><Pill color={urgent ? T.bad : T.good} bg={urgent ? T.badSoft : T.goodSoft}>{urgent ? "Not yet" : "Booked"}</Pill></td></tr>
          ))}</tbody>
        </Table>
      </Card>
    </>
  );
}

// ─── Supply ───────────────────────────────────────────────────────────────────
function Supply() {
  const spares = [["Hydraulic pump, Cat 777", 0, 2], ["Tyres 27.00R49", 6, 8], ["Ground engaging tools", 14, 12], ["Filters service kit", 22, 20], ["Drill bits 165 mm", 9, 15]];
  const tanks = [["Diesel, main tank", 62], ["Diesel, ramp 3 bowser", 38], ["Emulsion explosives", 71]];
  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.3fr) minmax(0, 1fr)", gap: 16 }}>
        <Card title="Critical spares" aside="On hand against minimum">
          {spares.map(([name, have, min]) => {
            const ok = have >= min;
            return (
              <div key={name} style={{ padding: "7px 0" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}><span style={{ color: T.ink }}>{name}</span><strong style={{ color: Tone(ok) }}>{have} / min {min}</strong></div>
                <Progress value={Math.min(100, (have / (min * 1.5)) * 100)} color={Tone(ok)} />
              </div>
            );
          })}
        </Card>
        <Card title="Fuel and explosives" aside="Level now">
          <div style={{ display: "flex", gap: 14, justifyContent: "space-around", alignItems: "flex-end" }}>
            {tanks.map(([name, lvl]) => (
              <div key={name} style={{ textAlign: "center", width: 84 }}>
                <div style={{ height: 130, width: 54, margin: "0 auto", border: `2px solid ${T.shale}`, borderRadius: 10, position: "relative", overflow: "hidden", background: "#FCFBF8" }}>
                  <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${lvl}%`, background: lvl < 40 ? T.warn : "#6D4C41" }} />
                </div>
                <div style={{ fontWeight: 700, color: T.ink, marginTop: 6 }}>{lvl}%</div>
                <div style={{ fontSize: 11, color: T.muted }}>{name}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <Card title="Procurement savings" aside="R thousand per month against target">
        <PlanActualChart rows={[
          { x: "Jul", plan: 100, actual: 90 }, { x: "Aug", plan: 100, actual: 120 }, { x: "Sep", plan: 100, actual: 140 }, { x: "Oct", plan: 100, actual: 160 },
          { x: "Nov", plan: 100, actual: 110 }, { x: "Dec", plan: 100, actual: 80 }, { x: "Jan", plan: 100, forecast: 95 }, { x: "Feb", plan: 100, forecast: 105 },
        ]} height={220} bench="savings_month" />
      </Card>
    </>
  );
}

// ─── Safety ───────────────────────────────────────────────────────────────────
function Safety() {
  const pyramid = [["Lost-time injuries", 0, T.bad], ["Medical treatment cases", 2, "#C77A6E"], ["First-aid cases", 6, T.warn], ["Near misses", 6, "#9E9E9E"], ["Observations and hazards reported", 18, T.good]];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 16 }}>
      <Card title="Safety pyramid" aside="This month: report more at the bottom, so less happens at the top">
        <div style={{ display: "grid", gap: 4, justifyItems: "center" }}>
          {pyramid.map(([label, n, c], i) => (
            <div key={label} style={{ width: `${30 + i * 17}%`, background: c, color: "#fff", borderRadius: 6, padding: "8px 10px", textAlign: "center", fontSize: 12 }}>
              <strong style={{ fontSize: 16 }}>{n}</strong> {label}
            </div>
          ))}
        </div>
      </Card>
      <Card title="Leading and lagging" aside="Leading work prevents the lagging results">
        {[["Pre-shift risk assessments", "98%", true, "Leading"], ["Planned task observations", "18 of 20", false, "Leading"], ["Inspections on schedule", "11 of 12", false, "Leading"], ["Incidents closed with evidence", "5 of 7", false, "Lagging"], ["Days since last LTI", "214", true, "Lagging"]].map(([k, v, ok, kind]) => (
          <div key={k} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}>
            <span style={{ color: T.ink }}>{k} <Pill style={{ marginLeft: 6 }}>{kind}</Pill></span><strong style={{ color: Tone(ok) }}>{v}</strong>
          </div>
        ))}
      </Card>
    </div>
  );
}

// ─── People: the HR functions ─────────────────────────────────────────────────
const HR_VIEWS = [
  { id: "admin", label: "Administration" },
  { id: "relations", label: "Labour relations" },
  { id: "development", label: "Training and development" },
  { id: "workforce", label: "Workforce planning" },
];
function People() {
  const [view, setView] = useState("admin");
  const dot = { done: [T.good, "Done"], progress: ["#9E9E9E", "In progress"], none: ["#E0E0E0", "Not started"] };
  return (
    <Card title="People: HR functions">
      <div style={{ marginBottom: 14 }}><ViewSwitch views={HR_VIEWS} active={view} onPick={setView} /></div>
      {view === "admin" && (
        <div style={{ display: "grid", gap: 16 }}>
          <Grid min={170} gap={10}>
            {[["On leave today", "9"], ["Leave requests waiting", "4"], ["Contracts ending in 60 days", "3"], ["Medicals due this month", "7"], ["Starters in onboarding", "5"]].map(([l, v]) => (
              <div key={l} style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 12 }}><div style={{ fontSize: 24, fontWeight: 700, color: T.ink }}>{v}</div><div style={{ fontSize: 12, color: T.muted }}>{l}</div></div>
            ))}
          </Grid>
          <div>
            <div style={{ fontWeight: 700, color: T.ink, marginBottom: 8 }}>Onboarding</div>
            {[["N. Zulu", "Haul truck operator", 4], ["T. Shabalala", "Diesel mechanic", 3], ["P. Maseko", "Tally clerk", 2]].map(([n, r, step]) => (
              <div key={n} style={{ display: "grid", gridTemplateColumns: "160px 1fr", gap: 12, alignItems: "center", padding: "6px 0" }}>
                <div><div style={{ fontWeight: 600, color: T.ink, fontSize: 13 }}>{n}</div><div style={{ fontSize: 12, color: T.muted }}>{r}</div></div>
                <div style={{ display: "flex", gap: 4 }}>
                  {["Contract", "Medical", "Induction", "Licence check", "On the roster"].map((s, i) => (
                    <span key={s} title={s} style={{ flex: 1, textAlign: "center", fontSize: 11, padding: "5px 2px", borderRadius: 6, background: i < step ? T.shale : "#F2F2F2", color: i < step ? "#fff" : T.muted }}>{s}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {view === "relations" && (
        <div style={{ display: "grid", gap: 16 }}>
          <Grid min={170} gap={10}>
            {[["Union membership", "72%"], ["Open grievances", "3"], ["Disciplinary cases", "2"], ["CCMA matters", "1"], ["Wage talks start", "March"]].map(([l, v]) => (
              <div key={l} style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 12 }}><div style={{ fontSize: 24, fontWeight: 700, color: T.ink }}>{v}</div><div style={{ fontSize: 12, color: T.muted }}>{l}</div></div>
            ))}
          </Grid>
          <Table>
            <thead><tr>{["Case", "Type", "Opened", "Stage", "Owner"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{[["LR-14", "Grievance: overtime allocation", "2 Dec", "Hearing set", "HR manager"], ["LR-12", "Disciplinary: absence", "18 Nov", "Outcome due", "Mine overseer"], ["LR-09", "CCMA: dismissal dispute", "3 Oct", "Conciliation", "HR manager"]].map((r) => (
              <tr key={r[0]}>{r.map((c, i) => <td key={i} style={{ ...td, fontWeight: i === 0 ? 700 : 400, color: i === 0 ? T.ink : T.body }}>{c}</td>)}</tr>
            ))}</tbody>
          </Table>
        </div>
      )}
      {view === "development" && (
        <div style={{ display: "grid", gap: 16 }}>
          <div>
            <div style={{ fontWeight: 700, color: T.ink, marginBottom: 8 }}>Skills matrix</div>
            <Table>
              <thead><tr><th style={th}>Person</th>{COURSES.map((c) => <th key={c} style={{ ...th, textAlign: "center", whiteSpace: "normal", minWidth: 90 }}>{c}</th>)}</tr></thead>
              <tbody>{TRAINING.map((p) => (
                <tr key={p.name}>
                  <td style={td}><div style={{ fontWeight: 600, color: T.ink }}>{p.name}</div><div style={{ fontSize: 12, color: T.muted }}>{p.role}</div></td>
                  {p.status.map((s, i) => <td key={i} style={{ ...td, textAlign: "center" }}><span title={dot[s][1]} style={{ display: "inline-block", width: 16, height: 16, borderRadius: "50%", background: dot[s][0] }} /></td>)}
                </tr>
              ))}</tbody>
            </Table>
            <div style={{ display: "flex", gap: 14, fontSize: 12, color: T.muted, marginTop: 8 }}>{Object.values(dot).map(([c, l]) => <span key={l} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: "50%", background: c }} />{l}</span>)}</div>
          </div>
          <div>
            <div style={{ fontWeight: 700, color: T.ink, marginBottom: 8 }}>Individual development plans</div>
            <Grid min={240}>
              {IDPS.map((p) => (
                <div key={p.name} style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 14 }}>
                  <div style={{ fontWeight: 700, color: T.ink }}>{p.name}</div><div style={{ fontSize: 12, color: T.muted }}>{p.role}</div>
                  <div style={{ fontSize: 13, color: T.body, margin: "10px 0 8px" }}>{p.goal}</div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: T.muted, marginBottom: 4 }}><span>Plan progress</span><span>{p.progress}%</span></div>
                  <Progress value={p.progress} color={T.shale} />
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: T.muted, margin: "10px 0 4px" }}><span>RAP performance</span><span>{p.rapScore}</span></div>
                  <Progress value={p.rapScore} color={p.rapScore >= 75 ? T.good : p.rapScore >= 60 ? T.warn : T.bad} />
                </div>
              ))}
            </Grid>
            <Note>RAP performance comes from actions closed on time with evidence, attendance and the KPIs in the person's area. Courses come from the Academy.</Note>
          </div>
        </div>
      )}
      {view === "workforce" && (
        <div style={{ display: "grid", gap: 16 }}>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={[{ q: "Q1 26", plan: 150, actual: 148 }, { q: "Q2 26", plan: 152, actual: 151 }, { q: "Q3 26", plan: 156, actual: 152 }, { q: "Q4 26", plan: 160, actual: 154 }, { q: "Q1 27", plan: 168 }, { q: "Q2 27", plan: 190 }]} margin={{ top: 10, right: 10, left: -20 }}>
              <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="q" {...axis} /><YAxis {...axis} /><Tooltip {...tip} /><Legend wrapperStyle={{ fontSize: 12 }} />
              <Area dataKey="plan" name="Headcount plan" stroke={T.shale} fill="#EEEEEE" strokeDasharray="5 4" />
              <Area dataKey="actual" name="Actual" stroke={T.brand} fill="rgba(93,64,55,0.25)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
          <Table>
            <thead><tr>{["Critical role", "People in role", "Successor ready", "Risk"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{[["Mine overseer", 1, "In 18 months", "Medium"], ["Engineering manager", 1, "None", "High"], ["Shift supervisor", 4, "2 ready", "Low"], ["Blaster", 3, "1 ready", "Medium"]].map((r) => (
              <tr key={r[0]}><td style={{ ...td, fontWeight: 700, color: T.ink }}>{r[0]}</td><td style={td}>{r[1]}</td><td style={td}>{r[2]}</td><td style={td}><Pill color={r[3] === "High" ? T.bad : r[3] === "Medium" ? T.warn : T.good} bg={r[3] === "High" ? T.badSoft : r[3] === "Medium" ? T.warnSoft : T.goodSoft}>{r[3]}</Pill></td></tr>
            ))}</tbody>
          </Table>
          <Note>Q2 2027 jumps to 190 people if the second-client bid is won: the workforce plan follows the growth goal.</Note>
        </div>
      )}
    </Card>
  );
}

// ─── Finance ──────────────────────────────────────────────────────────────────
function Finance() {
  const pl = [["Revenue", 41.2, 43.0], ["Direct costs", 31.8, 31.9], ["Gross margin", 9.4, 11.1], ["Overheads", 3.5, 3.4], ["Operating profit", 5.9, 7.7]];
  const ageing = [{ b: "Current", v: 22.1 }, { b: "30 days", v: 14.8 }, { b: "60 days", v: 4.2 }, { b: "90+ days", v: 1.1 }];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.1fr) minmax(0, 1fr)", gap: 16 }}>
      <Card title="Profit and loss" aside="December, R million">
        <Table>
          <thead><tr>{["", "Actual", "Budget", "Variance"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{pl.map(([k, a, b]) => {
            const cost = k.includes("cost") || k === "Overheads"; const v = +(a - b).toFixed(1); const good = cost ? v <= 0 : v >= 0;
            return <tr key={k}><td style={{ ...td, fontWeight: 700, color: T.ink }}>{k}</td><td style={td}>{a}</td><td style={td}>{b}</td><td style={{ ...td, fontWeight: 700, color: Tone(good) }}>{v > 0 ? "+" : ""}{v}</td></tr>;
          })}</tbody>
        </Table>
      </Card>
      <Card title="Debtors ageing" aside="R million owed">
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={ageing} margin={{ top: 10, right: 10, left: -20 }}>
            <CartesianGrid vertical={false} stroke={T.line} /><XAxis dataKey="b" {...axis} /><YAxis {...axis} /><Tooltip {...tip} />
            <Bar dataKey="v" name="R million" radius={[6, 6, 0, 0]} barSize={36}>{ageing.map((a, i) => <Cell key={a.b} fill={[T.shale, "#6D4C41", T.warn, T.bad][i]} />)}</Bar>
          </BarChart>
        </ResponsiveContainer>
      </Card>
    </div>
  );
}

// ─── BIG Marketplace inside each module ───────────────────────────────────────
// The SME's applications (products and services, funding, advisors, interns, customers)
// raised from the module where the need arises, using the existing application screens.
const MARKET = {
  supply: {
    title: "Get suppliers: quotes and tenders", lead: "Send a request for quotes or a tender to suppliers on BIG Marketplace, straight from a stock-out or a planned purchase.",
    items: [["RFQ-118", "Hydraulic pumps, Cat 777 (2 units)", "5 quotes in", "Compare quotes"], ["TND-022", "Tyre supply and management, 24 months", "Closes 15 Jan", "Open"], ["RFQ-121", "Dust suppression chemicals", "Draft", "Finish and send"]],
    buttons: [["Request quotes or send a tender", "/applications/products-services"], ["See matched suppliers", "/supplier-matches"]],
  },
  finance: {
    title: "Apply for funding and support", lead: "Funding needs come from the plan: fleet replacement, working capital while the client pays late, or growth. Apply here and track it next to the numbers it affects.",
    items: [["FIN-07", "Working capital facility, R15m", "With 2 funders", "Track"], ["FIN-08", "Asset finance: 2 haul trucks", "Matched with 4 funders", "Choose funders"]],
    buttons: [["Apply for funding", "/applications/funding"], ["See matched funders", "/funding-matches"], ["Support programmes", "/support-program-matches"]],
  },
  people: {
    title: "Add capacity: interns and advisors", lead: "Fill short-term gaps or bring in expertise without a permanent hire.",
    items: [["INT-03", "2 engineering interns for the reliability programme", "6 matches", "Review"], ["ADV-02", "Labour relations advisor before wage talks", "Requested", "Track"]],
    buttons: [["Apply for interns", "/applications/interns"], ["Find advisors or board members", "/applications/advisors"]],
  },
  legal: {
    title: "Get legal and compliance help", lead: "Bring in a specialist for a renewal, a dispute or an audit, without a permanent hire.",
    items: [["ADV-04", "Environmental lawyer for the water use licence renewal", "3 matches", "Review"]],
    buttons: [["Find advisors", "/applications/advisors"]],
  },
  it: {
    title: "Get IT products and services", lead: "Ask suppliers on BIG Marketplace for quotes on hardware, connectivity or security services.",
    items: [["RFQ-124", "Wi-Fi coverage for Pit 2 South", "4 quotes in", "Compare quotes"], ["RFQ-125", "Managed backup and security service", "Draft", "Finish and send"]],
    buttons: [["Request quotes", "/applications/products-services"]],
  },
  commercial: {
    title: "Find new customers", lead: "The growth goal needs new work. Customers looking for contract miners are matched to you on BIG Marketplace.",
    items: [["OPP-31", "Overburden removal, Witbank area", "Matched", "Prepare bid"], ["OPP-34", "Bulk earthworks for a solar farm", "New match", "Review"]],
    buttons: [["See matched customers", "/customer-matches"]],
  },
};

function Marketplace({ moduleId, go }) {
  const m = MARKET[moduleId];
  if (!m) return null;
  return (
    <Card title={m.title} aside="BIG Marketplace">
      <div style={{ fontSize: 13, color: T.body, marginBottom: 12 }}>{m.lead}</div>
      <Table>
        <thead><tr>{["Ref", "Request", "Status", ""].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
        <tbody>{m.items.map(([ref, what, status, next]) => (
          <tr key={ref}><td style={{ ...td, fontWeight: 700, color: T.ink }}>{ref}</td><td style={{ ...td, color: T.ink }}>{what}</td><td style={td}><Pill>{status}</Pill></td><td style={{ ...td, color: T.brand, fontWeight: 600, fontSize: 12 }}>{next}</td></tr>
        ))}</tbody>
      </Table>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        {m.buttons.map(([label, route], i) => (
          <button key={label} onClick={() => go(route, null, true)} style={{ border: i ? `1px solid ${T.line}` : "none", background: i ? "#fff" : T.shale, color: i ? T.ink : "#fff", borderRadius: 9, padding: "8px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>{label}</button>
        ))}
      </div>
      <Note>These open your existing My Applications screens, with a bar to come back here. Once everything is reachable from the modules, My Applications can be folded in.</Note>
    </Card>
  );
}

// ─── Efficiency and unit economics per module ─────────────────────────────────
const EFFICIENCY = {
  commercial: [["Revenue per tonne", "R22.60", "R22.60", true], ["Margin per tonne", "R3.21", "R3.62", false], ["Bid win rate", "25%", "33%", false], ["Claims recovered per R1m revenue", "R9 700", "R10 000", false]],
  production: [["Tonnes per machine operating hour", "312", "335", false], ["Tonnes per operator hour", "118", "125", false], ["Loads per hour", "5.4", "6.0", false], ["Payload vs rated", "91%", "95%", false]],
  engineering: [["Maintenance cost per operating hour", "R1 840", "R1 700", false], ["Planned work share", "71%", "80%", false], ["Wrench time", "52%", "60%", false], ["MTTR", "6.1 h", "5 h", false]],
  supply: [["Fuel litres per tonne", "0.52", "0.50", false], ["Stock turns a year", "5.1", "6", false], ["Cost per purchase order", "R410", "R350", false], ["Spend under contract", "78%", "85%", false]],
  safety: [["Observations per 100 workers a month", "12", "13", false], ["Incident closure time", "9 days", "7 days", false], ["Safety cost per tonne", "R0.31", "R0.30", false], ["Inspection hours per week", "22", "20", true]],
  people: [["Tonnes per employee a month", "5 380", "5 600", false], ["Labour cost per tonne", "R10.90", "R10.20", false], ["Overtime share of hours", "11%", "8%", false], ["Training hours per employee", "6", "8", false]],
  esg: [["kg CO2e per tonne", "2.3", "2.1", false], ["Litres of water per tonne", "41", "45", true], ["Local spend share", "72%", "70%", true], ["Rehabilitated hectares vs disturbed", "18%", "20%", false]],
  legal: [["Legal cost per R1m revenue", "R4 100", "R3 500", false], ["Days to review a contract", "6", "5", false], ["Obligations checked on schedule", "92%", "100%", false], ["Claims letters within 7 days", "100%", "100%", true]],
  it: [["IT cost per employee a month", "R1 150", "R1 200", true], ["Tickets fixed within a day", "81%", "90%", false], ["Data captured by 08:00", "91%", "98%", false], ["Manual re-typing hours a week", "14", "5", false]],
  finance: [["Cost per tonne", "R38.90", "R37.50", false], ["Revenue per employee a year", "R2.68m", "R2.80m", false], ["Cash conversion days", "45", "30", false], ["Overhead share of cost", "9.9%", "9.5%", false]],
};

function Efficiency({ moduleId }) {
  const rows = EFFICIENCY[moduleId];
  if (!rows) return null;
  return (
    <Card title="Efficiency and unit economics" aside="Planned efficiency against what we achieve">
      <Grid min={200} gap={10}>
        {rows.map(([k, actual, plan, ok]) => (
          <div key={k} style={{ border: `1px solid ${T.line}`, borderTop: `3px solid ${ok ? T.good : T.warn}`, borderRadius: 12, padding: 12 }}>
            <div style={{ fontSize: 12, color: T.muted }}>{k}</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: T.ink, margin: "4px 0 2px" }}>{actual}</div>
            <div style={{ fontSize: 12, color: T.body }}>Planned {plan}</div>
          </div>
        ))}
      </Grid>
      <Note>Each unit measure is planned with the volumes in Forecast and Plan, then tracked at the RAPs like any other KPI.</Note>
    </Card>
  );
}

// ─── ESG and corporate affairs ────────────────────────────────────────────────
function Esg() {
  const pillars = [
    { p: "Environmental", score: 64, items: [["Diesel emissions per tonne", "2.3 kg", false], ["Dust monitoring exceedances", "1 this month", false], ["Water per tonne", "41 L", true], ["Rehabilitation", "18% of disturbed land", false]] },
    { p: "Social", score: 71, items: [["Local employment", "68% of staff", true], ["SLP projects on schedule", "3 of 4", false], ["Community grievances open", "3", false], ["Spend with local and B-BBEE suppliers", "72%", true]] },
    { p: "Governance", score: 70, items: [["Board meetings held", "4 of 4", true], ["Policies up to date", "11 of 13", false], ["Ethics hotline cases closed", "2 of 2", true], ["B-BBEE level", "Level 3", false]] },
  ];
  const reports = [["Quarterly ESG report to client", "15 Jan", "In progress"], ["Social and Labour Plan annual report", "31 Mar", "Not started"], ["B-BBEE verification", "30 Apr", "Booked"], ["Environmental audit", "Feb", "Booked"], ["Annual integrated report", "30 Jun", "Not started"]];
  return (
    <>
      <Grid min={260}>
        {pillars.map((x) => (
          <Card key={x.p} title={x.p} aside={`Score ${x.score}`}>
            <Progress value={x.score} color={x.score >= 75 ? T.good : T.warn} height={10} />
            <div style={{ marginTop: 10 }}>
              {x.items.map(([k, v, ok]) => (
                <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "7px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}>
                  <span style={{ color: T.ink }}>{k}</span><strong style={{ color: Tone(ok) }}>{v}</strong>
                </div>
              ))}
            </div>
          </Card>
        ))}
      </Grid>
      <Card title="Reporting calendar" aside="What we report, to whom, and when">
        <Table>
          <thead><tr>{["Report", "Due", "Status"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{reports.map(([r, d, st]) => (
            <tr key={r}><td style={{ ...td, fontWeight: 600, color: T.ink }}>{r}</td><td style={td}>{d}</td><td style={td}><Pill color={st === "Not started" ? T.warn : st === "Booked" ? T.ink : T.good} bg={st === "Not started" ? T.warnSoft : st === "Booked" ? "#EEEEEE" : T.goodSoft}>{st}</Pill></td></tr>
          ))}</tbody>
        </Table>
        <Note>Numbers for these reports come from the other modules (fuel from Supply, people from People, spend from Supply), so nobody re-types them.</Note>
      </Card>
    </>
  );
}

// ─── Transformation under Supply ──────────────────────────────────────────────
function Transformation() {
  const spend = [["Black-owned suppliers", 41, 40], ["Black women-owned suppliers", 14, 12], ["Local suppliers (within 50 km)", 33, 30], ["Exempted micro and QSE suppliers", 22, 20]];
  return (
    <Card title="Transformation: preferential procurement and development" aside="Share of measured spend, year to date">
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.3fr) minmax(0, 1fr)", gap: 16 }}>
        <div>
          {spend.map(([k, v, target]) => (
            <div key={k} style={{ padding: "7px 0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}><span style={{ color: T.ink }}>{k}</span><strong style={{ color: Tone(v >= target) }}>{v}% · target {target}%</strong></div>
              <Progress value={v * 2} color={Tone(v >= target)} />
            </div>
          ))}
        </div>
        <div style={{ display: "grid", gap: 10, alignContent: "start" }}>
          {[["Supplier development", "3 local suppliers in the programme", "R420k this year"], ["Enterprise development", "2 community businesses supported", "R180k this year"]].map(([k, a, b]) => (
            <div key={k} style={{ border: `1px solid ${T.line}`, borderRadius: 12, padding: 12 }}><div style={{ fontWeight: 700, color: T.ink }}>{k}</div><div style={{ fontSize: 13, color: T.body }}>{a}</div><div style={{ fontSize: 12, color: T.muted }}>{b}</div></div>
          ))}
        </div>
      </div>
    </Card>
  );
}

// ─── Legal and compliance ─────────────────────────────────────────────────────
function Legal() {
  const obligations = [
    ["Mine Health and Safety Act: appointments and codes of practice", "Current", "ok"],
    ["Water use licence (NWA)", "Renewal due 28 Feb", "due"],
    ["Environmental authorisation conditions (NEMA)", "1 condition open", "due"],
    ["POPIA: information officer and records", "Current", "ok"],
    ["B-BBEE certificate", "Expires 30 Apr", "due"],
    ["Tax clearance and CIDB registration", "Current", "ok"],
    ["Labour Relations Act: recognition agreement", "Current", "ok"],
    ["Explosives licence and magazine permit", "Inspection overdue", "bad"],
  ];
  const contracts = [["Inyanga Coal: mining services", "31 Jan 2030", "Client"], ["Fleet lease: 4 haul trucks", "30 Jun 2027", "Lease"], ["Tyre supply agreement", "28 Feb 2027", "Supplier"], ["Site office lease", "31 Mar 2027", "Lease"]];
  const tone = { ok: [T.good, T.goodSoft], due: [T.warn, T.warnSoft], bad: [T.bad, T.badSoft] };
  return (
    <>
      <Card title="Compliance obligations register" aside="Law, licence or permit, and its status">
        <Table>
          <thead><tr>{["Obligation", "Status"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{obligations.map(([o, st, t]) => (
            <tr key={o}><td style={{ ...td, color: T.ink }}>{o}</td><td style={td}><Pill color={tone[t][0]} bg={tone[t][1]}>{st}</Pill></td></tr>
          ))}</tbody>
        </Table>
      </Card>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)", gap: 16 }}>
        <Card title="Contracts register" aside="Next to expire first">
          <Table>
            <thead><tr>{["Contract", "Type", "Ends"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>{[...contracts].sort((a, b) => new Date(a[1]) - new Date(b[1])).map(([c, e, ty]) => (
              <tr key={c}><td style={{ ...td, color: T.ink, fontWeight: 600 }}>{c}</td><td style={td}>{ty}</td><td style={td}>{e}</td></tr>
            ))}</tbody>
          </Table>
        </Card>
        <Card title="Legal matters" aside="3 open">
          {[["Claim against the client: weighbridge outage", "Letter sent", "R0.4m"], ["CCMA dismissal dispute", "Conciliation", "Risk: R180k"], ["Supplier dispute: late tyre deliveries", "Negotiating", "R95k"]].map(([m, st, v]) => (
            <div key={m} style={{ padding: "8px 0", borderBottom: `1px solid ${T.line}` }}>
              <div style={{ fontSize: 13, color: T.ink, fontWeight: 600 }}>{m}</div>
              <div style={{ fontSize: 12, color: T.muted }}>{st} · {v}</div>
            </div>
          ))}
        </Card>
      </div>
    </>
  );
}

// ─── IT and data ──────────────────────────────────────────────────────────────
function It() {
  const systems = [["Fleet telematics", "99.8%", "2 min ago", true], ["Weighbridge feed", "99.1%", "14 min ago", true], ["MOS (shift capture)", "99.9%", "Live", true], ["Sage accounting", "99.6%", "Synced 06:00", true], ["Site network and Wi-Fi", "96.2%", "Pit 2 South patchy", false], ["Email and Microsoft 365", "99.9%", "Live", true]];
  const cyber = [["Backups tested this month", "Yes", true], ["Multi-factor sign-in on all accounts", "78%", false], ["Laptops with up-to-date security", "88%", false], ["Staff with security training", "64%", false], ["Phishing test click rate", "12%", false]];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)", gap: 16 }}>
      <Card title="Systems and data feeds" aside="Uptime last 30 days and last data received">
        <Grid min={170} gap={10}>
          {systems.map(([n, up, last, ok]) => (
            <div key={n} style={{ border: `1px solid ${T.line}`, borderTop: `4px solid ${ok ? T.good : T.warn}`, borderRadius: 12, padding: 12 }}>
              <div style={{ fontWeight: 700, color: T.ink, fontSize: 13 }}>{n}</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: T.ink, margin: "4px 0" }}>{up}</div>
              <div style={{ fontSize: 11, color: ok ? T.muted : T.warn }}>{last}</div>
            </div>
          ))}
        </Grid>
      </Card>
      <Card title="Cyber security" aside="Basics that stop most attacks">
        {cyber.map(([k, v, ok]) => (
          <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}>
            <span style={{ color: T.ink }}>{k}</span><strong style={{ color: Tone(ok) }}>{v}</strong>
          </div>
        ))}
        <Note>Ransomware is a rising risk (R10): shift capture and invoicing both stop if it hits.</Note>
      </Card>
    </div>
  );
}

const PANELS = { commercial: Commercial, production: Production, engineering: Engineering, supply: Supply, safety: Safety, people: People, esg: Esg, legal: Legal, it: It, finance: Finance };

const MODULE_INSIGHTS = {
  commercial: { headline: "The client is mostly happy, but growth depends on bids we have not started.", observations: ["9 of 10 SLAs met; volume is the one missed.", "Order book covers 38 months of work.", "Two bids are live against a goal of four."], complications: ["Missing volume puts the renewal at risk even though the rest is good."], recommendations: ["Share the recovery plan with the client before they ask.", "Start two more bids this quarter."] },
  production: { headline: "Night shifts and one truck explain most of the tonnes gap.", observations: ["Tonnes 7% behind plan this week.", "Night crews move about 15% less per shift.", "Hot-seat changes take 11 minutes against 8."], complications: ["The forecast stays below plan for two more weeks."], recommendations: ["Fill night operator gaps first.", "Coach hot-seat changes at shift start."] },
  engineering: { headline: "One truck is dragging the fleet down, and parts are the bottleneck.", observations: ["HT-07 availability is 61%, the rest average 89%.", "5 work orders wait for parts.", "DR-02's service is due in 38 hours and not booked."], complications: ["Waiting for parts turns small jobs into long breakdowns."], recommendations: ["Root-cause HT-07's hydraulics this week.", "Book DR-02 into Friday night's line-up.", "Agree critical-spares levels with Supply."] },
  supply: { headline: "Savings are on track, but a stock-out is stopping a truck.", observations: ["R0.7m saved so far against R0.9m.", "No hydraulic pumps in stock; minimum is 2.", "Supplier on-time delivery fell to 87%."], complications: ["The cheapest supplier is the slowest, so savings can cost tonnes."], recommendations: ["Hold two pumps as critical spares.", "Score suppliers on delivery as well as price."] },
  safety: { headline: "Safety is strong: leading work is done and nothing serious has happened.", observations: ["214 days without an LTI.", "18 observations reported this month.", "2 incidents still need evidence to close."], complications: ["Night-shift observations are half of day shift."], recommendations: ["Close the two incidents with evidence this week.", "Set a night-shift observation target."] },
  people: { headline: "Turnover and vacancies are rising just as growth will need more people.", observations: ["Turnover 11% against 8%.", "6 vacancies, 3 of them operators.", "No successor for the engineering manager."], complications: ["Operator gaps hit night shift tonnes directly."], recommendations: ["Fill operator vacancies through a relief pool.", "Name a successor for the engineering manager.", "Prepare for wage talks in March."] },
  esg: { headline: "Social and governance are on track; emissions and rehabilitation need work.", observations: ["Emissions are 2.3 kg CO2e per tonne against 2.1.", "Local and B-BBEE spend is 72%, above target.", "One SLP project is behind and 3 community grievances are open."], complications: ["The client's ESG report is due 15 January and depends on fuel data from Supply."], recommendations: ["Link idling time to emissions at the daily RAP.", "Close the community grievances before the quarterly review.", "Book rehabilitation work into the dry season plan."] },
  legal: { headline: "Most obligations are current, but three renewals land in the next quarter.", observations: ["94% of obligations are current.", "The water use licence and B-BBEE certificate expire by April.", "The explosives magazine inspection is overdue."], complications: ["A lapsed water use licence could stop dust suppression and with it the pit."], recommendations: ["Book the magazine inspection this week.", "Start the water use licence renewal now.", "Put every renewal date into the governance calendar."] },
  it: { headline: "Systems are mostly up, but late shift data and weak security basics are risks.", observations: ["Shift data is in by 08:00 on 91% of days against 98%.", "Wi-Fi at Pit 2 South drops out.", "Only 64% of staff have done security training."], complications: ["Late data means the daily RAP starts without the numbers."], recommendations: ["Add a Wi-Fi repeater at Pit 2 South.", "Switch on multi-factor sign-in for every account this month.", "Run security training at shift start."] },
  finance: { headline: "Profit is R1.8m below budget, and slow payment is squeezing cash.", observations: ["Revenue R1.8m below budget.", "Debtors at 45 days against 30.", "Cash cover is 5.5 weeks."], complications: ["Lower revenue and slower cash arrive together."], recommendations: ["Agree a payment plan with the client.", "Prepare the fuel rate adjustment claim."] },
};

export default function ModuleOverview({ mod, go }) {
  const shared = useActions();
  const kpis = KPIS.filter((k) => k.module === mod.id);
  const alerts = ALERTS.filter((a) => a.modules.includes(mod.id));
  const actions = (shared ? shared.actions : []).filter((a) => a.module === mod.id);
  const meetings = TIERS.filter((t) => t.module === mod.id || t.module === null || (t.alsoFor || []).includes(mod.id));
  const Panel = PANELS[mod.id];
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section style={{ background: `linear-gradient(120deg, ${mod.color}22, #fff 70%)`, border: `1px solid ${T.line}`, borderRadius: 14, padding: 20, display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
        <span style={{ width: 56, height: 56, borderRadius: 14, background: mod.color, display: "grid", placeItems: "center", flexShrink: 0 }}><Icon name={mod.icon} size={28} color="#fff" /></span>
        <div style={{ flex: 1, minWidth: 240 }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: T.ink }}>{mod.label} MOS</div>
          <div style={{ fontSize: 14, color: T.body, marginTop: 2 }}>{mod.focus}</div>
          <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>Led by the {mod.lead.replace(/^([A-Z])(?![A-Z])/, (c) => c.toLowerCase())}</div>
        </div>
        <AddActionButton source={`${mod.label} view`} module={mod.id} />
      </section>
      <InsightPanel insight={MODULE_INSIGHTS[mod.id]} />
      <FunctionStrategyPanel mod={mod} go={go} />
      <Grid min={210}>{kpis.map((k) => <KpiCard key={k.id} k={k} />)}</Grid>
      {Panel && <Panel />}
      {mod.id === "supply" && <Transformation />}
      <Efficiency moduleId={mod.id} />
      <Marketplace moduleId={mod.id} go={go} />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.5fr) minmax(0, 1fr)", gap: 16 }}>
        <Card title={`${mod.label} actions`} aside={<button onClick={() => go("/mos/actions", mod.id)} style={{ border: "none", background: "none", color: T.brand, fontWeight: 700, cursor: "pointer", fontSize: 12 }}>All actions</button>}>
          {actions.length ? actions.slice(0, 6).map((a) => (
            <div key={a.id} style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 10, padding: "9px 0", borderBottom: `1px solid ${T.line}`, fontSize: 13 }}>
              <div><div style={{ color: T.ink }}>{a.text}</div><div style={{ color: T.muted, fontSize: 12 }}>{a.owner} · due {a.due} · {a.source}</div></div>
              <ActionStatus a={a} />
            </div>
          )) : <div style={{ fontSize: 13, color: T.muted }}>No actions yet. Use Add action to raise one.</div>}
        </Card>
        <Card title="Needs attention"><AlertList list={alerts} go={go} /></Card>
      </div>
      <Card title={`What ${mod.label} gives and receives`}><HandoffMap go={go} mod={mod} /></Card>
      <Card title={`${mod.label} meetings`}><TierTable rows={meetings} go={go} /></Card>
    </div>
  );
}


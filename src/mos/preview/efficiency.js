/**
 * Efficiency in the MOS rhythm: the plan cascades from the 5-year volume down to the hour,
 * and every level carries the efficiency it assumes (unit economics, productivity).
 */
import React, { useState } from "react";
import { ChevronRight } from "lucide-react";
import { T, Card, Grid, Pill, th, td, PlanBar, attainment } from "./ui";
import { useSession } from "./setupEdit";

const CASCADE = [
  { level: "5 years", when: "2026 to 2030", value: "53.9 Mt", note: "Strategy volume" },
  { level: "This year", when: "2027", value: "9.8 Mt", note: "Contract and forecast" },
  { level: "This month", when: "January", value: "820 kt", note: "Monthly plan" },
  { level: "This week", when: "Week 2", value: "196 kt", note: "Weekly plan" },
  { level: "Today", when: "Thursday", value: "28 kt", note: "Daily line-up" },
  { level: "This shift", when: "Day shift", value: "14 kt", note: "Shift target" },
  { level: "Each hour", when: "06:00 to 18:00", value: "1 170 t", note: "Hourly pace" },
];

// What the plan assumes about efficiency, and where we are today.
const ASSUMPTIONS = [
  { driver: "Haul trucks available", plan: "12 of 14 (86%)", now: "11 of 14", better: "up", owner: "Engineering", src: "OEM availability, Cat 777G (Setup)" },
  { driver: "Loads per truck per hour", plan: "6.0", now: "5.4", better: "up", owner: "Production", src: "OEM cycle time, 22 min at 3 km (Setup)" },
  { driver: "Payload vs rated", plan: "95%", now: "91%", better: "up", owner: "Production", src: "OEM rated payload, 90 t (Setup)" },
  { driver: "Productive hours per 12-hour shift", plan: "9.5", now: "9.1", better: "up", owner: "Production" },
  { driver: "Operator coverage", plan: "100%", now: "93%", better: "up", owner: "People" },
  { driver: "Fuel per tonne", plan: "0.50 L", now: "0.52 L", better: "down", owner: "Supply" },
  { driver: "Cost per tonne", plan: "R37.50", now: "R38.90", better: "down", owner: "Finance" },
  { driver: "Pre-shift checks done", plan: "100%", now: "98%", better: "up", owner: "Safety" },
].map((a) => ({ ...a, ok: attainment(a.now, a.plan, false, a.better) >= 100 }));

export function PlanCascade() {
  return (
    <Card title="From the 5-year plan to the hour" aside="Tonnes moved; each level breaks into the next">
      <div style={{ display: "flex", alignItems: "stretch", gap: 4, overflowX: "auto", paddingBottom: 4 }}>
        {CASCADE.map((c, i) => (
          <React.Fragment key={c.level}>
            <div style={{ flex: "1 0 128px", background: i === 0 ? T.shale : i === CASCADE.length - 1 ? "#5D4037" : "#FCFBF8", color: i === 0 || i === CASCADE.length - 1 ? "#fff" : T.ink, border: `1px solid ${T.line}`, borderRadius: 12, padding: 12 }}>
              <div style={{ fontSize: 11, opacity: 0.8 }}>{c.level} · {c.when}</div>
              <div style={{ fontSize: 22, fontWeight: 700, margin: "4px 0" }}>{c.value}</div>
              <div style={{ fontSize: 11, opacity: 0.8 }}>{c.note}</div>
            </div>
            {i < CASCADE.length - 1 && <span aria-hidden="true" style={{ display: "grid", placeItems: "center" }}><ChevronRight size={16} color="#BDBDBD" /></span>}
          </React.Fragment>
        ))}
      </div>
    </Card>
  );
}

export function PlannedEfficiency() {
  const [ov, setOv] = useSession("efficiency:overrides", {});
  const [edit, setEdit] = useState(null);
  const rows = ASSUMPTIONS.map((a) => { const o = ov[a.driver]; const plan = o ? o.plan : a.plan; return { ...a, plan, base: a.plan, o, ok: attainment(a.now, plan, false, a.better) >= 100 }; });
  const fld = { border: `1px solid ${T.line}`, borderRadius: 7, padding: "4px 6px", fontSize: 12, fontFamily: "inherit" };
  const btn = { border: `1px solid ${T.line}`, background: "#fff", borderRadius: 7, padding: "3px 8px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", color: T.ink };
  return (
    <Card title="Efficiency the plan depends on" aside="If a driver falls short, the tonnes above it fall short too">
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Driver", "Planned", "Now", "Against plan", "Owner", ""].map((h, i) => <th key={i} style={th}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((a) => (
            <tr key={a.driver}>
              <td style={{ ...td, fontWeight: 600, color: T.ink }}>{a.driver}{a.src && <div style={{ fontSize: 11, color: T.muted, fontWeight: 400 }}>From {a.src}</div>}</td>
              <td style={td}>{edit?.driver === a.driver ? (
                <span style={{ display: "grid", gap: 4 }}>
                  <input aria-label={`Planned value, ${a.driver}`} value={edit.plan} onChange={(e) => setEdit({ ...edit, plan: e.target.value })} style={{ ...fld, width: 110 }} />
                  <input aria-label={`Reason, ${a.driver}`} placeholder="Reason (needed), e.g. long haul at Pit 5" value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} style={{ ...fld, width: 220 }} />
                </span>
              ) : <>{a.plan}{a.o && <div style={{ fontSize: 11, color: T.warn }}>Overridden from {a.base}: {a.o.note}</div>}</>}</td>
              <td style={{ ...td, fontWeight: 700, color: a.ok ? T.good : T.bad }}>{a.now}</td><td style={td}><PlanBar actual={a.now} plan={a.plan} better={a.better} /></td><td style={td}><Pill>{a.owner}</Pill></td>
              <td style={{ ...td, whiteSpace: "nowrap" }}>{edit?.driver === a.driver
                ? <span style={{ display: "flex", gap: 4 }}><button disabled={!edit.note.trim() || !edit.plan.trim()} onClick={() => { setOv({ ...ov, [a.driver]: { plan: edit.plan.trim(), note: edit.note.trim() } }); setEdit(null); }} style={{ ...btn, background: T.shale, color: "#fff", opacity: edit.note.trim() && edit.plan.trim() ? 1 : 0.5 }}>Save</button><button onClick={() => setEdit(null)} style={btn}>Cancel</button></span>
                : <span style={{ display: "flex", gap: 4 }}><button onClick={() => setEdit({ driver: a.driver, plan: a.plan, note: a.o ? a.o.note : "" })} style={btn} aria-label={`Override the plan for ${a.driver}`}>{a.src ? "Override" : "Edit"}</button>{a.o && <button onClick={() => { const n = { ...ov }; delete n[a.driver]; setOv(n); }} style={btn}>Reset</button>}</span>}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 10 }}>Drivers that come from the OEM figures in Setup update when a model changes there. An override needs a reason and applies to this plan only. These become input KPIs for the modules that own them.</div>
    </Card>
  );
}

// Planned unit economics per tonne for the year.
const PER_TONNE = [
  { item: "Revenue (R494m ÷ 9.8 Mt)", value: 50.4, kind: "rev" },
  { item: "Labour", value: -11.2 }, { item: "Fuel (0.52 L at R21.90)", value: -11.4 }, { item: "Maintenance and parts", value: -6.1 },
  { item: "Tyres and explosives", value: -3.6 }, { item: "Overheads", value: -5.2 },
  { item: "Operating cost (the cost-per-tonne plan)", value: -37.5, kind: "sub" },
  { item: "Fleet finance and leases", value: -4.6 },
  { item: "Margin after finance (16.5%)", value: 8.3, kind: "total" },
];

export function UnitEconomics() {
  const max = 50.4;
  return (
    <Card title="Unit economics: one tonne, planned for 2027" aside="Rand per tonne">
      <div style={{ display: "grid", gap: 6 }}>
        {PER_TONNE.map((r) => {
          const w = (Math.abs(r.value) / max) * 100;
          const color = r.kind === "rev" ? T.shale : r.kind === "total" ? T.good : r.kind === "sub" ? "#6D4C41" : "#9E9E9E";
          return (
            <div key={r.item} style={{ display: "grid", gridTemplateColumns: "170px 1fr 70px", gap: 10, alignItems: "center" }}>
              <span style={{ fontSize: 13, color: T.ink, fontWeight: r.kind ? 700 : 400 }}>{r.item}</span>
              <div style={{ height: 14, background: "#F2F2F2", borderRadius: 9 }}><div style={{ width: `${w}%`, height: "100%", background: color, borderRadius: 9 }} /></div>
              <strong style={{ fontSize: 13, color: r.kind === "total" ? T.good : T.ink, textAlign: "right" }}>R{Math.abs(r.value).toFixed(2)}</strong>
            </div>
          );
        })}
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 8 }}>Per tonne of coal delivered under the contract, for the 2027 plan. Operating cost matches the R37.50 cost-per-tonne plan; it runs at R38.90 today. Fleet finance sits below it, which is why the plan margin (16.5%) is lower than the EBITDA margin.</div>
      <Grid min={150} gap={10} style={{ marginTop: 14 }}>
        {[["Tonnes per machine hour", "335"], ["Tonnes per employee a month", "5 600"], ["Break-even", "84% of plan"]].map(([k, v]) => (
          <div key={k} style={{ border: `1px solid ${T.line}`, borderRadius: 10, padding: 10 }}><div style={{ fontSize: 11, color: T.muted }}>{k}</div><div style={{ fontSize: 18, fontWeight: 700, color: T.ink }}>{v}</div></div>
        ))}
      </Grid>
    </Card>
  );
}

const PRODUCTIVITY = [["EX-01", 328, 335], ["EX-02", 296, 335], ["HT-03", 121, 125], ["HT-09", 84, 125], ["DR-02", 41, 45]];
export function ShiftProductivity() {
  return (
    <Card title="Productivity this shift" aside="Each machine against its own plan, in its own unit. Units are never added together.">
      {PRODUCTIVITY.map(([m, now, plan]) => {
        const ok = now >= plan * 0.97;
        const unit = m.startsWith("DR") ? "metres an hour" : "tonnes an hour";
        if (m === "DR-02") return <div key={m} style={{ display: "grid", gridTemplateColumns: "60px 1fr", gap: 10, padding: "6px 0", fontSize: 12 }}><strong style={{ color: T.ink, fontSize: 13 }}>{m}</strong><span style={{ color: T.muted }}>No rate: stopped since 23:30 last night (DT-2040), so there are no operating hours this shift.</span></div>;
        return (
          <div key={m} style={{ display: "grid", gridTemplateColumns: "60px 1fr 110px", gap: 10, alignItems: "center", padding: "6px 0" }}>
            <strong style={{ color: T.ink, fontSize: 13 }}>{m}</strong>
            <div style={{ height: 12, background: "#F2F2F2", borderRadius: 9, position: "relative" }}>
              <div style={{ width: `${Math.min(100, (now / plan) * 100)}%`, height: "100%", background: ok ? T.good : T.warn, borderRadius: 9 }} />
            </div>
            <span style={{ fontSize: 12, color: T.body, textAlign: "right" }}><strong style={{ color: ok ? T.good : T.warn }}>{now}</strong> / plan {plan}<span style={{ display: "block", fontSize: 10, color: T.muted }}>{unit}</span></span>
          </div>
        );
      })}
    </Card>
  );
}

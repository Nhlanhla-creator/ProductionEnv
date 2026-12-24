/** KPIs a function uses that have no figures yet, with a place to record them month by month. */
import React, { useState } from "react";
import { T, Card, th, td } from "./ui";
import { useSetup } from "./setup";
import { MONTHS_FOR_TREND, isAdded, useKpiRegister, waitingKpis } from "./kpiRegister";

/** Sector-pack KPIs apply only when a division has that sector or service. */
export const hasNeed = (divisions, need) => !need || divisions.some((d) => (need.startsWith("svc:") ? (d.sel.services || []).includes(need.slice(4)) : need === "drilling" ? d.sector === "mining" && (d.sel.services || []).some((x) => /core|reverse/i.test(x)) : d.sector === need));

/** `sample` companies keep only the KPIs they added: the suggested ones are read from Ocean Blue's contracts. */
export function useWaiting(id, sample) {
  const { r, addFigure } = useKpiRegister();
  const { divisions } = useSetup();
  return { list: waitingKpis(r, id, (k) => (sample ? isAdded(k) : hasNeed(divisions, k.needs))), addFigure };
}

const fld = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit" };
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const monthName = (p) => new Date(`${p}-01T00:00:00`).toLocaleDateString("en-ZA", { month: "short", year: "numeric" });

export function WaitingKpis({ mod, sample }) {
  const { list, addFigure } = useWaiting(mod.id, sample);
  const [open, setOpen] = useState(null);
  const [f, setF] = useState({ period: thisMonth(), value: "" });
  if (!list.length) return null;
  const ok = /^\d{4}-\d{2}$/.test(f.period) && f.value !== "" && Number.isFinite(Number(f.value));
  return (
    <Card title="Waiting for figures" aside={`${list.length} KPI${list.length === 1 ? "" : "s"} in use. Each joins the charts after ${MONTHS_FOR_TREND} months of figures.`}>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["KPI", "Target", "Latest", "Months in", ""].map((h, i) => <th key={i} style={th}>{h}</th>)}</tr></thead>
          <tbody>{list.map((k) => (
            <React.Fragment key={k.key}>
              <tr>
                <td style={{ ...td, fontWeight: 600, color: T.ink, minWidth: 180 }}>{k.name}</td>
                <td style={td}>{k.target}</td>
                <td style={{ ...td, whiteSpace: "nowrap" }}>{k.latest ? <><strong style={{ color: T.ink }}>{k.latest.value}{k.unit === "%" ? "%" : k.unit ? ` ${k.unit}` : ""}</strong>, {monthName(k.latest.period)}</> : <span style={{ color: T.muted }}>None yet</span>}</td>
                <td style={td}>{Math.min(k.figures.length, MONTHS_FOR_TREND)} of {MONTHS_FOR_TREND}</td>
                <td style={td}><button aria-expanded={open === k.key} aria-label={`Record a figure for ${k.name}`} onClick={() => { setOpen(open === k.key ? null : k.key); setF({ period: thisMonth(), value: "" }); }} style={{ ...fld, background: "#fff", color: T.ink, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}>Record a figure</button></td>
              </tr>
              {open === k.key && <tr><td colSpan={5} style={{ ...td, background: T.cream }}>
                <form onSubmit={(e) => { e.preventDefault(); if (!ok) return; addFigure(k.key, f.period, Number(f.value)); setOpen(null); }} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <input aria-label="Month" type="month" placeholder="YYYY-MM" value={f.period} onChange={(e) => setF({ ...f, period: e.target.value })} style={fld} />
                  <input aria-label="Figure" type="number" step="any" placeholder={k.unit ? `Figure, in ${k.unit}` : "Figure"} value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} style={{ ...fld, width: 140 }} />
                  <button type="submit" disabled={!ok} style={{ ...fld, border: "none", background: ok ? T.shale : "#BDBDBD", color: "#fff", fontWeight: 700, cursor: ok ? "pointer" : "not-allowed" }}>Save</button>
                </form>
              </td></tr>}
            </React.Fragment>
          ))}</tbody>
        </table>
      </div>
    </Card>
  );
}

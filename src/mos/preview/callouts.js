/**
 * Call-outs on trend charts: explain a dip or an extreme point (force majeure, shutdown, strike, weather) so readers
 * and the analytics take it into account. A call-out can mark its period as abnormal, which leaves it out of the
 * trend analysis (target hits, best month, average) while still showing it on the chart.
 * Kept in memory for the preview; wiring will save them with the KPI history.
 */
import React, { useState } from "react";
import { MessageSquarePlus, X, Flag } from "lucide-react";
import { T, Pill, PALETTE as P } from "./ui";

export const CALLOUT_TYPES = [
  ["Force majeure", P.wine], ["Shutdown", P.violet], ["Planned maintenance", P.teal], ["Strike or stoppage", P.copper], ["Weather", P.petrol], ["One-off gain", P.sage], ["Other", P.slate],
];
export const typeColor = (t) => (CALLOUT_TYPES.find((x) => x[0] === t) || CALLOUT_TYPES[6])[1];

// key "module|KPI" -> [{ id, period, type, text, exclude, by }]
const STORE = {
  "production|Production volume, month": [{ id: 1, period: "Oct", type: "Weather", text: "Heavy rain closed the Pit 2 ramp for 3 days (force majeure declared to the customer). No loading on 14 to 16 October.", exclude: true, by: "Pit superintendent" }],
  "production|Tonnes vs plan": [{ id: 2, period: "Oct", type: "Weather", text: "Pit 2 ramp closed for 3 days after heavy rain.", exclude: true, by: "Pit superintendent" }],
  "finance|Revenue": [{ id: 3, period: "Nov", type: "Strike or stoppage", text: "Customer's plant stopped for 2 days; we could not haul to the stockpile, so fewer tonnes were billed.", exclude: false, by: "Finance manager" }],
  "engineering|Breakdown downtime": [{ id: 4, period: "Aug", type: "Planned maintenance", text: "HT-03 and HT-05 engine rebuilds booked as breakdown hours; reclassified from September.", exclude: false, by: "Engineering manager" }],
};
let nextId = 10;

export function useCallouts(key) {
  const [, bump] = useState(0);
  const list = STORE[key] || [];
  const save = (l) => { STORE[key] = l; bump((n) => n + 1); };
  return {
    list,
    add: (c) => save([...list, { ...c, id: nextId++ }]),
    remove: (id) => save(list.filter((c) => c.id !== id)),
    toggle: (id) => save(list.map((c) => (c.id === id ? { ...c, exclude: !c.exclude } : c))),
  };
}

const fld = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "6px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: T.ink };
const btn = { display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${T.line}`, background: "#fff", color: T.ink, borderRadius: 9, padding: "6px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };

/** Numbered markers row under the chart's x axis, aligned to the periods. */
export function CalloutStrip({ periods, list }) {
  if (!list.length) return null;
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${periods.length}, 1fr)`, margin: "2px 10px 0 40px" }} aria-hidden="true">
      {periods.map((p) => {
        const here = list.filter((c) => c.period === p);
        return <div key={p} style={{ display: "flex", justifyContent: "center", gap: 3 }}>{here.map((c) => <span key={c.id} title={`${c.type}: ${c.text}`} style={{ width: 20, height: 20, borderRadius: 10, background: typeColor(c.type), color: "#fff", fontSize: 11, fontWeight: 800, display: "grid", placeItems: "center" }}>{list.indexOf(c) + 1}</span>)}</div>;
      })}
    </div>
  );
}

/** The call-out boxes and the form to add one. */
export function CalloutPanel({ periods, co }) {
  const [open, setOpen] = useState(false);
  const [d, setD] = useState({ period: periods[periods.length - 1], type: "Force majeure", text: "", exclude: true });
  return (
    <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
      {co.list.map((c, i) => (
        <div key={c.id} style={{ display: "grid", gridTemplateColumns: "22px 1fr auto", gap: 10, alignItems: "start", border: `1px solid ${T.line}`, borderLeft: `4px solid ${typeColor(c.type)}`, borderRadius: 10, padding: "8px 10px", background: "#fff" }}>
          <span style={{ width: 20, height: 20, borderRadius: 10, background: typeColor(c.type), color: "#fff", fontSize: 11, fontWeight: 800, display: "grid", placeItems: "center" }}>{i + 1}</span>
          <div style={{ fontSize: 13, color: T.body, lineHeight: 1.45 }}>
            <strong style={{ color: T.ink }}>{c.period}: {c.type}.</strong> {c.text}
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 4, flexWrap: "wrap" }}>
              <label style={{ display: "inline-flex", gap: 5, alignItems: "center", fontSize: 12, color: T.muted, cursor: "pointer" }}><input type="checkbox" checked={c.exclude} onChange={() => co.toggle(c.id)} /> Abnormal: leave out of the analysis</label>
              {c.by && <span style={{ fontSize: 12, color: T.muted }}>Added by {c.by}</span>}
            </div>
          </div>
          <button aria-label="Remove call-out" title="Remove" onClick={() => co.remove(c.id)} style={{ border: "none", background: "none", cursor: "pointer", color: T.muted, padding: 2 }}><X size={14} aria-hidden="true" /></button>
        </div>
      ))}
      {!open ? (
        <button style={{ ...btn, justifySelf: "start" }} onClick={() => setOpen(true)}><MessageSquarePlus size={14} aria-hidden="true" /> Add a call-out</button>
      ) : (
        <div style={{ display: "grid", gap: 6, background: T.cream, borderRadius: 10, padding: 10 }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <select aria-label="Call-out month" value={d.period} onChange={(e) => setD({ ...d, period: e.target.value })} style={fld}>{periods.map((p) => <option key={p}>{p}</option>)}</select>
            <select aria-label="What happened" value={d.type} onChange={(e) => setD({ ...d, type: e.target.value })} style={fld}>{CALLOUT_TYPES.map(([t]) => <option key={t}>{t}</option>)}</select>
          </div>
          <textarea aria-label="Explanation" rows={2} placeholder="What happened, how long, and what it did to the number" value={d.text} onChange={(e) => setD({ ...d, text: e.target.value })} style={{ ...fld, resize: "vertical" }} />
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <label style={{ display: "inline-flex", gap: 5, alignItems: "center", fontSize: 12, color: T.body }}><input type="checkbox" checked={d.exclude} onChange={(e) => setD({ ...d, exclude: e.target.checked })} /> Abnormal: leave out of the analysis</label>
            <span style={{ flex: 1 }} />
            <button style={btn} onClick={() => setOpen(false)}>Cancel</button>
            <button style={{ ...btn, background: T.shale, color: "#fff" }} onClick={() => { if (!d.text.trim()) return; co.add({ ...d, text: d.text.trim(), by: "You" }); setD({ ...d, text: "" }); setOpen(false); }}><Flag size={13} aria-hidden="true" /> Add call-out</button>
          </div>
        </div>
      )}
      {co.list.some((c) => c.exclude) && <Pill style={{ justifySelf: "start" }}>Analysis leaves out: {[...new Set(co.list.filter((c) => c.exclude).map((c) => c.period))].join(", ")}</Pill>}
    </div>
  );
}

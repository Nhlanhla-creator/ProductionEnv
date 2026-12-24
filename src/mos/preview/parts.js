/** Shared pieces used by several MOS pages. */
import React from "react";
import { ArrowRight } from "lucide-react";
import { T, Grid, Pill, ModuleTag, STATUS, th, td } from "./ui";
import { HANDOFFS, moduleById } from "./data";
import { useActions } from "./actions";
import { nextDate } from "./meetingList";

const Table = ({ children }) => <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse" }}>{children}</table></div>;

export function AlertList({ list, go }) {
  if (!list.length) return <div style={{ fontSize: 13, color: T.muted }}>Nothing needs attention.</div>;
  return list.map((a, i) => {
    const s = STATUS[a.level];
    return (
      <button key={i} onClick={() => go(a.go)} style={{ display: "block", width: "100%", textAlign: "left", cursor: "pointer", background: s.bg, border: "none", borderLeft: `4px solid ${s.fg}`, borderRadius: 8, padding: "9px 12px", marginBottom: 8, fontSize: 13, color: T.ink, lineHeight: 1.45 }}>
        {a.text}
      </button>
    );
  });
}

export function HandoffMap({ go, mod }) {
  const rows = mod ? HANDOFFS.filter((h) => h.from === mod.id || h.to === mod.id) : HANDOFFS;
  return (
    <Grid min={300} gap={10}>
      {rows.map((h, i) => {
        const f = moduleById(h.from), t = moduleById(h.to);
        return (
          <div key={i} style={{ border: `1px solid ${h.status === "late" ? "#F3C9C3" : T.line}`, background: h.status === "late" ? T.badSoft : "#fff", borderRadius: 12, padding: "10px 12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <button onClick={() => go("/mos", f.id)} style={{ all: "unset", cursor: "pointer" }}><ModuleTag module={f} /></button>
              <ArrowRight size={14} color={T.muted} aria-hidden="true" />
              <button onClick={() => go("/mos", t.id)} style={{ all: "unset", cursor: "pointer" }}><ModuleTag module={t} /></button>
              {h.status === "late" && <Pill color={T.bad} bg="#fff" style={{ marginLeft: "auto" }}>Late today</Pill>}
            </div>
            <div style={{ fontSize: 13, color: T.body, marginTop: 8 }}>{h.what}</div>
          </div>
        );
      })}
    </Grid>
  );
}

export function TierTable({ rows, go }) {
  // Open actions come from the one action register, so this table and the register always agree.
  const shared = useActions();
  const list = shared ? shared.actions : [];
  const openAt = (t) => list.filter((a) => a.status !== "done" && a.tier === t.tier && (t.module === null || a.module === t.module || (t.alsoFor || []).includes(a.module))).length;
  return (
    <Table>
      <thead><tr>{["Tier", "Meeting", "When", "Chair", "Next", "Open actions"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
      <tbody>
        {rows.map((t, i) => (
          <tr key={t.id || i} onClick={() => go("/mos/review")} style={{ cursor: "pointer" }}>
            <td style={td}><span style={{ display: "inline-grid", placeItems: "center", width: 30, height: 30, borderRadius: 8, background: T.shale, color: "#fff", fontWeight: 700, fontSize: 12 }}>T{t.tier}</span></td>
            <td style={{ ...td, fontWeight: 600, color: T.ink }}>{t.name}</td>
            <td style={td}>{t.cadence}</td><td style={td}>{t.chair}</td><td style={td}>{nextDate(t)}</td>
            <td style={{ ...td, fontWeight: 700, color: T.ink }}>{openAt(t)}</td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

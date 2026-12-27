/**
 * Small parts for pages that show records on file: a heading, number tiles, an empty state and a table that
 * turns into cards on a phone. Real figures only: a tile with nothing to show says why instead of a number.
 */
import React from "react"
import { BRAND, INK, KIT_CSS, STATUS, TYPE, ui } from "../../design/kit"

const CSS = `${KIT_CSS}
.rp{background:${INK.canvas};min-height:calc(100vh - 72px);padding:24px clamp(14px,3vw,32px) 48px;box-sizing:border-box;font-family:Inter,sans-serif;color:${INK.ink};display:grid;gap:20px;align-content:start}
.rp-tiles{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr))}
.rp-two{display:grid;gap:20px;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));align-items:start}
.rp table{width:100%;border-collapse:collapse;font-size:14px}
.rp th{text-align:left;padding:12px 14px;font-size:12px;font-weight:600;color:${INK.muted};border-bottom:1px solid ${INK.line};white-space:nowrap}
.rp td{padding:12px 14px;border-bottom:1px solid ${INK.line};vertical-align:top;overflow-wrap:anywhere}
.rp tr:last-child td{border-bottom:none}
@media(max-width:760px){.rp thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.rp tbody,.rp tr{display:block}.rp tr{padding:12px 14px;border-bottom:1px solid ${INK.line}}.rp tr:last-child{border-bottom:none}.rp td{display:flex;gap:12px;justify-content:space-between;border:none;padding:5px 0;text-align:right}.rp td::before{content:attr(data-label);color:${INK.muted};font-size:13px;text-align:left;flex:none}}`

const card = { ...ui.card, padding: 20, minWidth: 0, boxSizing: "border-box" }

export function RecordPage({ title, text, children }) {
  return (
    <div className="rp big-kit">
      <style>{CSS}</style>
      <header>
        <h1 style={{ ...TYPE.h1, margin: 0 }}>{title}</h1>
        {text && <p style={{ ...TYPE.body, margin: "6px 0 0", color: INK.body }}>{text}</p>}
      </header>
      {children}
    </div>
  )
}

/** `value` null means there is nothing to show; `note` then says why. */
export function Tile({ label, value, note, onClick }) {
  const inner = (
    <>
      <span style={{ display: "block", fontSize: 13, fontWeight: 600, color: INK.muted }}>{label}</span>
      {value === null || value === undefined
        ? <b style={{ display: "block", margin: "8px 0 4px", fontSize: 16, fontWeight: 600, color: INK.muted }}>Not connected yet</b>
        : <b style={{ display: "block", margin: "4px 0", fontSize: 28, fontWeight: 700 }}>{typeof value === "number" ? value.toLocaleString("en-ZA") : value}</b>}
      {note && <span style={{ fontSize: 13, color: INK.body }}>{note}</span>}
    </>
  )
  return onClick
    ? <button type="button" onClick={onClick} style={{ ...card, textAlign: "left", font: "inherit", color: "inherit", cursor: "pointer" }}>{inner}</button>
    : <div style={card}>{inner}</div>
}

export function Panel({ title, children }) {
  return (
    <section style={card}>
      <h2 style={{ ...TYPE.h3, margin: "0 0 14px" }}>{title}</h2>
      {children}
    </section>
  )
}

/** Horizontal bars with the number beside each. `rows`: [{ label, value }] */
export function Bars({ rows }) {
  const top = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 12 }}>
      {rows.map((r) => (
        <li key={r.label}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 14, marginBottom: 4 }}><span>{r.label}</span><b>{r.value.toLocaleString("en-ZA")}</b></div>
          <div aria-hidden="true" style={{ height: 8, borderRadius: 99, background: INK.line }}><div style={{ width: `${(r.value / top) * 100}%`, height: 8, borderRadius: 99, background: BRAND.earth }} /></div>
        </li>
      ))}
    </ul>
  )
}

export function Message({ title, text, children, problem = false }) {
  return (
    <div role={problem ? "alert" : undefined} style={{ ...card, textAlign: "center", padding: "36px 24px", background: problem ? STATUS.badSoft : INK.card }}>
      <h2 style={{ ...TYPE.h3, margin: 0 }}>{title}</h2>
      <p style={{ ...TYPE.body, margin: "8px auto 0", maxWidth: 560, color: INK.body }}>{text}</p>
      {children && <div style={{ marginTop: 16 }}>{children}</div>}
    </div>
  )
}

/** `columns`: [{ key, label, show? }], `rows`: records with an `id`. */
export function RecordTable({ columns, rows, label }) {
  return (
    <div style={{ ...card, padding: 0, overflow: "hidden" }}>
      <table aria-label={label}>
        <thead><tr>{columns.map((c) => <th key={c.key} scope="col">{c.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>{columns.map((c) => <td key={c.key} data-label={c.label}><span>{c.show ? c.show(r) : r[c.key] || "Not recorded"}</span></td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export const loading = (what) => <p role="status" style={{ ...TYPE.body, margin: 0, color: INK.muted }}>Loading {what}…</p>

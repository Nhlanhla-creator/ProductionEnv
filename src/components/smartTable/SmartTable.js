/**
 * BIG Smart Table (Platform QA brief v2, section 5). One table for requests, matches and opportunities.
 *
 * Useful before anyone configures it: each table passes its approved default columns and sort.
 * Each user can then:
 * - show and hide columns, and reorder them (drag a header, or use the arrows in Columns);
 * - resize columns (drag the edge, or use the arrow keys on it);
 * - pin columns to the left;
 * - sort by several columns (click a header; Shift-click adds a second sort);
 * - filter by search and by column values;
 * - save named views and reset to the default view;
 * - page through the rows, select rows for bulk actions, and export the columns they can see.
 *
 * Preferences are per user and per table (useTablePrefs). Export only contains the rows the page passed in,
 * which are the rows this user is allowed to see. Match scores come from the table's own matching engine:
 * this component never calculates one.
 *
 * Column definition:
 *   { key, label, width = 160, minWidth = 90, render(row), sortValue(row), exportValue(row), filter: "options",
 *     options(rows) -> [values], defaultVisible = true, pinned = false, align: "left" | "right", hint }
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { BRAND, INK, STATUS, FONT, RADIUS, ui, KIT_CSS } from "../../design/kit"
import { useTablePrefs } from "./useTablePrefs"

const TABLE_CSS = `
.bst { font-family: ${FONT.body}; color: ${INK.body}; }
.bst-scroll { overflow-x: auto; border: 1px solid ${INK.line}; border-radius: ${RADIUS.card}px; background: ${INK.card}; -webkit-overflow-scrolling: touch; }
.bst table { border-collapse: separate; border-spacing: 0; table-layout: fixed; min-width: 100%; }
.bst th { position: sticky; top: 0; z-index: 2; background: ${INK.canvas}; color: ${INK.muted}; font-size: 12.5px; font-weight: 600; text-align: left; padding: 0; border-bottom: 1px solid ${INK.line}; white-space: nowrap; }
.bst td { padding: 12px 14px; border-bottom: 1px solid ${INK.line}; font-size: 14px; vertical-align: middle; background: ${INK.card}; overflow: hidden; text-overflow: ellipsis; }
.bst tbody tr:last-child td { border-bottom: none; }
.bst tbody tr:hover td { background: #FBFAF7; }
.bst tbody tr.bst-sel td { background: #F7F1EA; }
.bst .bst-pin { position: sticky; z-index: 1; }
.bst th.bst-pin { z-index: 3; }
/* Row actions stay in view at the right edge while the columns scroll. */
.bst .bst-act { position: sticky; right: 0; z-index: 1; box-shadow: -1px 0 0 ${INK.line}, -6px 0 8px -6px rgba(28,28,28,0.18); }
.bst th.bst-act { z-index: 3; }
.bst .bst-pin-edge { box-shadow: 1px 0 0 ${INK.line}, 6px 0 8px -6px rgba(28,28,28,0.18); }
.bst-hbtn { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 6px; width: 100%; padding: 10px 14px; cursor: pointer; }
.bst-hbtn:focus-visible { outline: 2px solid ${INK.ink}; outline-offset: -2px; }
.bst th[draggable="true"] { cursor: grab; }
.bst th.bst-drop { box-shadow: inset 3px 0 0 ${BRAND.oldCopper}; }
.bst-resize { position: absolute; top: 0; right: -4px; width: 9px; height: 100%; cursor: col-resize; z-index: 4; }
.bst-resize::after { content: ""; position: absolute; left: 4px; top: 25%; height: 50%; width: 1px; background: ${INK.line}; }
.bst-resize:hover::after, .bst-resize:focus-visible::after { background: ${BRAND.oldCopper}; width: 2px; }
.bst-resize:focus-visible { outline: none; }
.bst-pop { position: absolute; z-index: 20; background: ${INK.card}; border: 1px solid ${INK.line}; border-radius: ${RADIUS.card}px; box-shadow: 0 12px 32px rgba(28,28,28,0.14); padding: 12px; display: grid; gap: 8px; }
.bst-iconbtn { all: unset; cursor: pointer; display: inline-grid; place-items: center; width: 28px; height: 28px; border-radius: 6px; color: ${INK.muted}; }
.bst-iconbtn:hover { background: ${INK.canvas}; color: ${INK.ink}; }
.bst-iconbtn:focus-visible { outline: 2px solid ${INK.ink}; }
.bst-iconbtn:disabled { opacity: 0.35; cursor: default; }
`

const cardStyle = { border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, padding: 14, display: "grid", gap: 10, background: INK.card }
const ACTIONS = "__actions"
const GROW = 80
const DIR_LABEL = { asc: "ascending", desc: "descending" }
const text = (v) => (v === null || v === undefined ? "" : String(v))
const cmp = (a, b) => {
  if (a === b) return 0
  if (a === null || a === undefined || a === "") return 1 // blanks last whichever way
  if (b === null || b === undefined || b === "") return -1
  if (typeof a === "number" && typeof b === "number") return a - b
  return String(a).localeCompare(String(b), "en-ZA", { numeric: true, sensitivity: "base" })
}

function useOutside(ref, onClose, open) {
  useEffect(() => {
    if (!open) return undefined
    const down = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose() }
    const key = (e) => { if (e.key === "Escape") onClose() }
    document.addEventListener("mousedown", down); document.addEventListener("keydown", key)
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key) }
  }, [ref, onClose, open])
}

function Popover({ label, children, align = "right", width = 300, buttonStyle }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useOutside(ref, () => setOpen(false), open)
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} style={buttonStyle || ui.button}>{label}</button>
      {open && <div className="bst-pop" role="dialog" aria-label={typeof label === "string" ? label : undefined} style={{ [align]: 0, top: "calc(100% + 6px)", width, maxWidth: "calc(100vw - 32px)" }}>{children(() => setOpen(false))}</div>}
    </div>
  )
}

function toCsv(rows, cols) {
  // Cells that start like a formula are prefixed with ' so a spreadsheet shows them as text.
  const esc = (v) => { let c = text(v).replace(/\r?\n/g, " "); if (/^[=+\-@]/.test(c)) c = `'${c}`; return /[",;]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c }
  return [cols.map((c) => esc(c.label)).join(","), ...rows.map((r) => cols.map((c) => esc(c.exportValue ? c.exportValue(r) : c.sortValue ? c.sortValue(r) : r[c.key])).join(","))].join("\r\n")
}

export default function SmartTable({
  id, title, caption, columns, rows, rowKey = "id", defaultSort = [], pageSize = 10,
  search, rowActions, rowActionsLabel = "Actions", rowActionsWidth = 120, bulkActions = [], onRowClick, empty, exportName, toolbarExtra, loading,
}) {
  const prefs = useTablePrefs(id, columns, { defaultSort, pageSize })
  const { layout, setLayout } = prefs
  const byKey = useMemo(() => Object.fromEntries(columns.map((c) => [c.key, c])), [columns])
  const visible = layout.order.filter((k) => !layout.hidden.includes(k)).map((k) => byKey[k])
  // On a phone a pinned column would fill the screen, so pinning only applies from 640px wide.
  const scrollRef = useRef(null)
  const [wide, setWide] = useState(true)
  const [grown, setGrown] = useState({}) // column key -> the width its buttons need
  useEffect(() => {
    const el = scrollRef.current
    if (!el || typeof ResizeObserver === "undefined") return undefined
    const ro = new ResizeObserver(([e]) => setWide(e.contentRect.width >= 640))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const pinnedVisible = wide ? visible.filter((c) => layout.pinned.includes(c.key)) : []
  const ordered = [...pinnedVisible, ...visible.filter((c) => !pinnedVisible.includes(c))]
  const width = (c) => layout.widths[c.key] || Math.max(c.width || 160, grown[c.key] || 0)

  const [query, setQuery] = useState("")
  const [filters, setFilters] = useState({}) // key -> array of allowed values
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState(() => new Set())
  const [dragKey, setDragKey] = useState(null)
  const [dropKey, setDropKey] = useState(null)
  const [announce, setAnnounce] = useState("")

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter((r) => {
      if (q && !(search?.text ? search.text(r) : columns.map((c) => text(c.sortValue ? c.sortValue(r) : r[c.key])).join(" ")).toLowerCase().includes(q)) return false
      return Object.entries(filters).every(([k, vals]) => {
        if (!vals?.length) return true
        const c = byKey[k]; const v = c?.sortValue ? c.sortValue(r) : r[k]
        return vals.includes(text(v))
      })
    })
  }, [rows, query, filters, columns, byKey, search])

  const sorted = useMemo(() => {
    if (!layout.sort.length) return filtered
    return [...filtered].sort((a, b) => {
      for (const s of layout.sort) {
        const c = byKey[s.key]; if (!c) continue
        const get = c.sortValue || ((r) => r[c.key])
        const d = cmp(get(a), get(b))
        if (d) return s.dir === "asc" ? d : -d
      }
      return 0
    })
  }, [filtered, layout.sort, byKey])

  const pages = Math.max(1, Math.ceil(sorted.length / layout.pageSize))
  const current = Math.min(page, pages - 1)
  const shown = sorted.slice(current * layout.pageSize, (current + 1) * layout.pageSize)
  useEffect(() => { setPage(0) }, [query, filters, layout.pageSize])
  const keyOf = (r) => (typeof rowKey === "function" ? rowKey(r) : r[rowKey])
  useEffect(() => { // drop selections for rows that are no longer there
    setSelected((s) => { const keys = new Set(rows.map(keyOf)); const n = new Set([...s].filter((k) => keys.has(k))); return n.size === s.size ? s : n })
  }, [rows]) // eslint-disable-line react-hooks/exhaustive-deps

  const sortBy = (key, add) => setLayout((l) => {
    const at = l.sort.findIndex((s) => s.key === key)
    let sort
    if (add) {
      sort = at < 0 ? [...l.sort, { key, dir: "asc" }] : l.sort[at].dir === "asc" ? l.sort.map((s, i) => (i === at ? { key, dir: "desc" } : s)) : l.sort.filter((_, i) => i !== at)
    } else {
      sort = at === 0 && l.sort.length === 1 ? (l.sort[0].dir === "asc" ? [{ key, dir: "desc" }] : []) : [{ key, dir: "asc" }]
    }
    setAnnounce(sort.length ? `Sorted by ${sort.map((s) => `${byKey[s.key]?.label} ${DIR_LABEL[s.dir]}`).join(", then ")}` : "Sort cleared")
    return { ...l, sort }
  })
  const move = (key, delta) => setLayout((l) => {
    const order = [...l.order]; const i = order.indexOf(key); const j = i + delta
    if (i < 0 || j < 0 || j >= order.length) return l
    ;[order[i], order[j]] = [order[j], order[i]]
    return { ...l, order }
  })
  const moveBefore = (key, target) => setLayout((l) => {
    if (key === target) return l
    const order = l.order.filter((k) => k !== key); order.splice(order.indexOf(target), 0, key)
    return { ...l, order }
  })
  const toggleHidden = (key) => setLayout((l) => {
    const hidden = l.hidden.includes(key) ? l.hidden.filter((k) => k !== key) : [...l.hidden, key]
    if (l.order.filter((k) => !hidden.includes(k)).length === 0) return l // keep at least one column
    return { ...l, hidden }
  })
  const togglePin = (key) => setLayout((l) => ({ ...l, pinned: l.pinned.includes(key) ? l.pinned.filter((k) => k !== key) : [...l.pinned, key] }))
  const setWidth = (key, w) => setLayout((l) => ({ ...l, widths: { ...l.widths, [key]: Math.max(byKey[key]?.minWidth || 90, Math.min(640, Math.round(w))) } }))

  const startResize = (e, c) => {
    e.preventDefault(); e.stopPropagation()
    const startX = e.clientX; const startW = width(c)
    const onMove = (ev) => setWidth(c.key, startW + ev.clientX - startX)
    const onUp = () => { window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp) }
    window.addEventListener("pointermove", onMove); window.addEventListener("pointerup", onUp)
  }

  const exportCsv = () => {
    const blob = new Blob(["﻿" + toCsv(sorted, ordered)], { type: "text/csv;charset=utf-8" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = `${(exportName || title || "BIG table").replace(/[^\w .-]+/g, "").trim()}.csv`
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  const allOnPage = shown.length > 0 && shown.every((r) => selected.has(keyOf(r)))
  const togglePage = () => setSelected((s) => { const n = new Set(s); shown.forEach((r) => (allOnPage ? n.delete(keyOf(r)) : n.add(keyOf(r)))); return n })
  const toggleRow = (k) => setSelected((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n })
  const selRows = rows.filter((r) => selected.has(keyOf(r)))
  const activeFilters = Object.values(filters).filter((v) => v?.length).length + (query.trim() ? 1 : 0)
  const hasBulk = bulkActions.length > 0
  const pinSel = hasBulk && wide

  // Left offsets for pinned columns (the selection column, when present, is pinned first).
  const SEL_W = 44
  let left = pinSel ? SEL_W : 0
  const pinLeft = {}
  pinnedVisible.forEach((c) => { pinLeft[c.key] = left; left += width(c) })
  const lastPinned = pinnedVisible[pinnedVisible.length - 1]?.key
  // An exact width, so columns keep their set widths. With max-content the browser ignored them, and one long
  // description pushed every other column off the screen.
  const actionsWidth = Math.max(rowActionsWidth, grown[ACTIONS] || 0)
  const tableWidth = (hasBulk ? SEL_W : 0) + ordered.reduce((sum, c) => sum + width(c), 0) + (rowActions ? actionsWidth : 0)
  // Buttons are never cut off: a column whose buttons don't fit grows, by up to GROW px so long text can't push the
  // rest away again. A width the member set by hand is kept.
  useLayoutEffect(() => {
    const next = { ...grown }
    ;(scrollRef.current?.querySelectorAll("td[data-col]") || []).forEach((td) => {
      const key = td.dataset.col
      if (td.scrollWidth <= td.clientWidth + 1 || !td.querySelector("button, select")) return
      const set = key === ACTIONS ? rowActionsWidth : byKey[key]?.width || 160
      next[key] = Math.max(next[key] || 0, Math.min(td.scrollWidth + 14, set + GROW))
    })
    if (Object.keys(next).some((k) => next[k] !== grown[k])) setGrown(next)
  })

  const viewName = prefs.activeView ? prefs.views[prefs.activeView]?.name : "Default view"
  const changed = prefs.activeView ? JSON.stringify(prefs.views[prefs.activeView]?.layout) !== JSON.stringify(layout) : !prefs.isDefault

  return (
    <div className="bst big-kit" style={{ display: "grid", gap: 12, minWidth: 0 }}>
      <style>{KIT_CSS}{TABLE_CSS}</style>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        {title && <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: INK.ink, marginRight: "auto" }}>{title}</h2>}
        {search !== false && (
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={search?.placeholder || "Search"} aria-label={search?.placeholder || "Search this table"}
            style={{ ...ui.field, width: 220, flex: title ? "0 1 220px" : "1 1 220px" }} />
        )}
        <Popover label={`${viewName}${changed ? " (changed)" : ""}`} width={290} buttonStyle={{ ...ui.button, fontWeight: 500 }}>
          {(close) => <ViewsPanel prefs={prefs} changed={changed} close={close} />}
        </Popover>
        {!wide && (
          <select aria-label="Sort by" value={layout.sort[0] ? `${layout.sort[0].key}:${layout.sort[0].dir}` : ""} onChange={(e) => { const [key, dir] = e.target.value.split(":"); setLayout((l) => ({ ...l, sort: key ? [{ key, dir }] : [] })) }} style={{ ...ui.field, width: "100%", minWidth: 0, flex: "1 1 100%" }}>
            <option value="">Sort: as listed</option>
            {visible.map((c) => [<option key={`${c.key}a`} value={`${c.key}:asc`}>Sort: {c.label}, low to high</option>, <option key={`${c.key}d`} value={`${c.key}:desc`}>Sort: {c.label}, high to low</option>])}
          </select>
        )}
        <Popover label="Columns" width={320}>
          {() => (
            <ColumnsPanel order={layout.order} byKey={byKey} hidden={layout.hidden} pinned={layout.pinned}
              onToggle={toggleHidden} onMove={move} onPin={togglePin} onReset={prefs.reset} isDefault={prefs.isDefault} />
          )}
        </Popover>
        {exportName !== false && <button type="button" onClick={exportCsv} disabled={!sorted.length} style={ui.button}>Export</button>}
        {toolbarExtra}
      </div>

      {(activeFilters > 0 || layout.sort.length > 1) && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 13 }}>
          {layout.sort.length > 1 && <span style={{ color: INK.muted }}>Sorted by {layout.sort.map((s) => `${byKey[s.key]?.label} (${DIR_LABEL[s.dir]})`).join(", then ")}</span>}
          {activeFilters > 0 && <button type="button" onClick={() => { setQuery(""); setFilters({}) }} style={{ ...ui.quiet, fontSize: 13 }}>Clear {activeFilters} filter{activeFilters > 1 ? "s" : ""}</button>}
        </div>
      )}

      {hasBulk && selected.size > 0 && (
        <div role="region" aria-label="Bulk actions" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", background: INK.warm, borderRadius: RADIUS.card, padding: "8px 12px" }}>
          <strong style={{ color: INK.ink, fontSize: 14 }}>{selected.size} selected</strong>
          {bulkActions.map((a) => (
            <button key={a.id} type="button" onClick={() => a.onRun(selRows, () => setSelected(new Set()))} style={{ ...ui.button, padding: "6px 12px", color: a.danger ? STATUS.bad : INK.ink }}>{a.label}</button>
          ))}
          <button type="button" onClick={() => setSelected(new Set())} style={{ ...ui.quiet, fontSize: 13, color: INK.muted }}>Clear selection</button>
        </div>
      )}

      {/* Phones get one card per row with the same columns and actions; wider screens get the table. */}
      <div ref={scrollRef} style={{ minWidth: 0 }}>
        {wide ? (
        <div className="bst-scroll">
        <table style={{ width: tableWidth }} aria-label={title || caption} aria-rowcount={sorted.length}>
          {caption && <caption style={{ position: "absolute", left: -9999 }}>{caption}</caption>}
          <colgroup>
            {hasBulk && <col style={{ width: SEL_W }} />}
            {ordered.map((c) => <col key={c.key} style={{ width: width(c) }} />)}
            {rowActions && <col style={{ width: actionsWidth }} />}
          </colgroup>
          <thead>
            <tr>
              {hasBulk && (
                <th className={pinSel ? "bst-pin" : undefined} style={{ left: 0, width: SEL_W, textAlign: "center" }}>
                  <input type="checkbox" checked={allOnPage} onChange={togglePage} aria-label="Select all rows on this page" />
                </th>
              )}
              {ordered.map((c) => {
                const si = layout.sort.findIndex((s) => s.key === c.key)
                const s = layout.sort[si]
                const pinned = pinLeft[c.key] !== undefined
                const fvals = filters[c.key] || []
                return (
                  <th key={c.key} scope="col" aria-sort={s && si === 0 ? (s.dir === "asc" ? "ascending" : "descending") : undefined}
                    draggable onDragStart={(e) => { setDragKey(c.key); e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", c.key) } catch { /* old browsers */ } }}
                    onDragOver={(e) => { if (dragKey && dragKey !== c.key) { e.preventDefault(); setDropKey(c.key) } }}
                    onDragLeave={() => setDropKey((k) => (k === c.key ? null : k))}
                    onDrop={(e) => { e.preventDefault(); if (dragKey) moveBefore(dragKey, c.key); setDragKey(null); setDropKey(null) }}
                    onDragEnd={() => { setDragKey(null); setDropKey(null) }}
                    className={[pinned && "bst-pin", c.key === lastPinned && "bst-pin-edge", dropKey === c.key && "bst-drop"].filter(Boolean).join(" ")}
                    style={{ left: pinned ? pinLeft[c.key] : undefined, width: width(c) }}>
                    <div style={{ display: "flex", alignItems: "center", position: "relative" }}>
                      <button type="button" className="bst-hbtn" onClick={(e) => sortBy(c.key, e.shiftKey)} title={c.hint || "Sort. Shift-click to add a second sort."}
                        style={{ justifyContent: c.align === "right" ? "flex-end" : "flex-start", color: s ? INK.ink : INK.muted }}>
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{c.label}</span>
                        {s && <span aria-hidden="true" style={{ fontSize: 11 }}>{s.dir === "asc" ? "▲" : "▼"}{layout.sort.length > 1 ? si + 1 : ""}</span>}
                      </button>
                      {c.filter === "options" && (
                        <ColumnFilter column={c} rows={rows} values={fvals} onChange={(v) => setFilters((f) => ({ ...f, [c.key]: v }))} />
                      )}
                      <span role="separator" aria-orientation="vertical" aria-label={`Resize ${c.label}`} aria-valuenow={width(c)} aria-valuemin={c.minWidth || 90} aria-valuemax={640} tabIndex={0}
                        className="bst-resize" onPointerDown={(e) => startResize(e, c)} onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); setWidth(c.key, width(c) + (e.key === "ArrowRight" ? 16 : -16)) } }} />
                    </div>
                  </th>
                )
              })}
              {rowActions && <th scope="col" className="bst-act" style={{ padding: "10px 14px", textAlign: "right" }}>{rowActionsLabel}</th>}
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={ordered.length + (hasBulk ? 1 : 0) + (rowActions ? 1 : 0)} style={{ padding: 28, color: INK.muted }} role="status">Loading…</td></tr>}
            {!loading && shown.length === 0 && (
              <tr><td colSpan={ordered.length + (hasBulk ? 1 : 0) + (rowActions ? 1 : 0)} style={{ padding: 32, textAlign: "center", whiteSpace: "normal" }}>
                {rows.length && activeFilters
                  ? <span>Nothing matches these filters. <button type="button" onClick={() => { setQuery(""); setFilters({}) }} style={ui.quiet}>Clear filters</button></span>
                  : empty || <span style={{ color: INK.muted }}>Nothing here yet.</span>}
              </td></tr>
            )}
            {!loading && shown.map((r) => {
              const k = keyOf(r)
              const sel = selected.has(k)
              return (
                <tr key={k} className={sel ? "bst-sel" : undefined} onClick={onRowClick ? (e) => { if (!e.target.closest("button, a, input, select, label")) onRowClick(r) } : undefined} style={{ cursor: onRowClick ? "pointer" : undefined }}>
                  {hasBulk && <td className={pinSel ? "bst-pin" : undefined} style={{ left: 0, textAlign: "center", padding: "12px 8px" }}><input type="checkbox" checked={sel} onChange={() => toggleRow(k)} aria-label="Select row" /></td>}
                  {ordered.map((c) => {
                    const pinned = pinLeft[c.key] !== undefined
                    return (
                      <td key={c.key} data-col={c.key} className={[pinned && "bst-pin", c.key === lastPinned && "bst-pin-edge"].filter(Boolean).join(" ")}
                        style={{ left: pinned ? pinLeft[c.key] : undefined, textAlign: c.align === "right" ? "right" : undefined, whiteSpace: c.wrap ? "normal" : "nowrap" }}>
                        {c.render ? c.render(r) : text(r[c.key]) || <span style={{ color: INK.muted }}>Not given</span>}
                      </td>
                    )
                  })}
                  {rowActions && <td data-col={ACTIONS} className="bst-act" style={{ textAlign: "right", whiteSpace: "nowrap" }}>{rowActions(r)}</td>}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
        ) : (
          <ul aria-label={title || caption} style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
            {loading && <li role="status" style={{ color: INK.muted, padding: 12 }}>Loading…</li>}
            {!loading && shown.length === 0 && (
              <li style={{ ...cardStyle, textAlign: "center" }}>
                {rows.length && activeFilters
                  ? <span>Nothing matches these filters. <button type="button" onClick={() => { setQuery(""); setFilters({}) }} style={ui.quiet}>Clear filters</button></span>
                  : empty || <span style={{ color: INK.muted }}>Nothing here yet.</span>}
              </li>
            )}
            {!loading && shown.map((r) => {
              const k = keyOf(r)
              const [head, ...rest] = ordered
              return (
                <li key={k} style={{ ...cardStyle, background: selected.has(k) ? "#F7F1EA" : INK.card }}>
                  <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                    {hasBulk && <input type="checkbox" checked={selected.has(k)} onChange={() => toggleRow(k)} aria-label="Select" style={{ marginTop: 4 }} />}
                    <div style={{ flex: 1, minWidth: 0 }}>{head && (head.render ? head.render(r) : <strong style={{ color: INK.ink }}>{text(r[head.key])}</strong>)}</div>
                  </div>
                  <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "minmax(0, 0.9fr) minmax(0, 1.1fr)", gap: "6px 12px", fontSize: 14 }}>
                    {rest.map((c) => (
                      <React.Fragment key={c.key}>
                        <dt style={{ color: INK.muted, fontSize: 13 }}>{c.label}</dt>
                        <dd style={{ margin: 0, minWidth: 0, overflowWrap: "anywhere" }}>{c.render ? c.render(r) : text(r[c.key]) || <span style={{ color: INK.muted }}>Not given</span>}</dd>
                      </React.Fragment>
                    ))}
                  </dl>
                  {rowActions && <div style={{ display: "flex", justifyContent: "flex-end" }}>{rowActions(r)}</div>}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {sorted.length > 10 && (
        <nav aria-label="Pages" style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "flex-end", flexWrap: "wrap", fontSize: 13, color: INK.muted }}>
          <label style={{ display: "flex", gap: 6, alignItems: "center" }}>Rows per page
            <select value={layout.pageSize} onChange={(e) => setLayout((l) => ({ ...l, pageSize: Number(e.target.value) }))} style={{ ...ui.field, width: "auto", padding: "5px 8px" }}>
              {[10, 25, 50].map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
          <span>{current * layout.pageSize + 1} to {Math.min(sorted.length, (current + 1) * layout.pageSize)} of {sorted.length}</span>
          <button type="button" onClick={() => setPage(current - 1)} disabled={current === 0} style={{ ...ui.button, padding: "6px 12px" }}>Previous</button>
          <button type="button" onClick={() => setPage(current + 1)} disabled={current >= pages - 1} style={{ ...ui.button, padding: "6px 12px" }}>Next</button>
        </nav>
      )}
      <div aria-live="polite" style={{ position: "absolute", left: -9999 }}>{announce}</div>
    </div>
  )
}

function ColumnFilter({ column, rows, values, onChange }) {
  const opts = useMemo(() => {
    const list = column.options ? column.options(rows) : rows.map((r) => text(column.sortValue ? column.sortValue(r) : r[column.key]))
    return [...new Set(list.map(text).filter(Boolean))].sort((a, b) => a.localeCompare(b, "en-ZA", { numeric: true }))
  }, [column, rows])
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useOutside(ref, () => setOpen(false), open)
  return (
    <div ref={ref} style={{ position: "relative", marginRight: 6 }}>
      <button type="button" className="bst-iconbtn" aria-label={`Filter ${column.label}${values.length ? `, ${values.length} chosen` : ""}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}
        style={{ color: values.length ? BRAND.oldCopper : undefined }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4 2v-8z" /></svg>
      </button>
      {open && (
        <div className="bst-pop" role="dialog" aria-label={`Filter ${column.label}`} style={{ right: 0, top: "calc(100% + 4px)", width: 240, maxHeight: 300, overflowY: "auto", whiteSpace: "normal", color: INK.body, fontWeight: 400 }}>
          {opts.length === 0 && <span style={{ fontSize: 13, color: INK.muted }}>No values to filter by.</span>}
          {opts.map((o) => (
            <label key={o} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
              <input type="checkbox" checked={values.includes(o)} onChange={() => onChange(values.includes(o) ? values.filter((v) => v !== o) : [...values, o])} /> {o}
            </label>
          ))}
          {values.length > 0 && <button type="button" onClick={() => onChange([])} style={{ ...ui.quiet, fontSize: 13 }}>Show all</button>}
        </div>
      )}
    </div>
  )
}

function ColumnsPanel({ order, byKey, hidden, pinned, onToggle, onMove, onPin, onReset, isDefault }) {
  return (
    <>
      <div style={{ fontSize: 13, color: INK.muted }}>Show, hide, reorder and pin columns. Hiding a column never deletes its data.</div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 2, maxHeight: 340, overflowY: "auto" }}>
        {order.map((k, i) => {
          const c = byKey[k]
          const isPinned = pinned.includes(k)
          return (
            <li key={k} style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <label style={{ display: "flex", gap: 8, alignItems: "center", flex: 1, minWidth: 0, fontSize: 14, color: INK.ink }}>
                <input type="checkbox" checked={!hidden.includes(k)} onChange={() => onToggle(k)} />
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.label}</span>
              </label>
              <button type="button" className="bst-iconbtn" onClick={() => onPin(k)} aria-pressed={isPinned} aria-label={`${isPinned ? "Unpin" : "Pin"} ${c.label}`} title={isPinned ? "Unpin" : "Pin to the left"} style={{ color: isPinned ? BRAND.oldCopper : undefined }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill={isPinned ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 17v5M9 3h6l-1 6 4 4H6l4-4z" /></svg>
              </button>
              <button type="button" className="bst-iconbtn" onClick={() => onMove(k, -1)} disabled={i === 0} aria-label={`Move ${c.label} left`}>↑</button>
              <button type="button" className="bst-iconbtn" onClick={() => onMove(k, 1)} disabled={i === order.length - 1} aria-label={`Move ${c.label} right`}>↓</button>
            </li>
          )
        })}
      </ul>
      <button type="button" onClick={onReset} disabled={isDefault} style={{ ...ui.button, opacity: isDefault ? 0.5 : 1 }}>Reset to default view</button>
    </>
  )
}

function ViewsPanel({ prefs, changed, close }) {
  const [name, setName] = useState("")
  const ids = Object.keys(prefs.views)
  return (
    <>
      <button type="button" onClick={() => { prefs.openView(null); close() }} style={{ ...ui.quiet, justifyContent: "space-between", color: !prefs.activeView ? INK.ink : BRAND.oldCopper }}>
        Default view {!prefs.activeView && <span aria-hidden="true">✓</span>}
      </button>
      {ids.map((id) => (
        <div key={id} style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button type="button" onClick={() => { prefs.openView(id); close() }} style={{ ...ui.quiet, flex: 1, justifyContent: "space-between", color: prefs.activeView === id ? INK.ink : BRAND.oldCopper }}>
            {prefs.views[id].name} {prefs.activeView === id && <span aria-hidden="true">✓</span>}
          </button>
          <button type="button" className="bst-iconbtn" onClick={() => prefs.deleteView(id)} aria-label={`Delete view ${prefs.views[id].name}`}>✕</button>
        </div>
      ))}
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) { prefs.saveView(name); setName(""); close() } }} style={{ display: "grid", gap: 6, borderTop: `1px solid ${INK.line}`, paddingTop: 10 }}>
        <label style={{ ...ui.label, fontWeight: 500 }}>{changed ? "Save these settings as a view" : "Save a view"}
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Closing soon" maxLength={60} style={ui.field} />
        </label>
        <button type="submit" disabled={!name.trim()} style={{ ...ui.primary, opacity: name.trim() ? 1 : 0.5 }}>Save view</button>
      </form>
    </>
  )
}

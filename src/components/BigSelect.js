"use client"

/* ════════════════════════════════════════════════════════════════════════════
   BigSelect: BIG's standard dropdown (Products and services review, 14 Dec 2026)

   One control for every pick list: search at the top, where each result sits
   shown under its name, tick boxes for multi-select with Select all and Clear
   all (acting on the search results while searching), chips for what is
   chosen, a "Nothing found" state with "Suggest it to BIG", keyboard and
   screen-reader support, and a full-width sheet on phones.

   options: [{ value, label, hint?, terms?: string[] }]
   value:   string (single) or string[] (multiple)
   search:  optional (query) => option[]  (e.g. the master offering search)
   ════════════════════════════════════════════════════════════════════════ */

import { useEffect, useId, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"

const K = {
  ink: "#1C1C1C",
  body: "#372C27",
  muted: "#6B6B6B",
  line: "#E4E4E4",
  paper: "#F6F5F2",
  accent: "#754A2D",
  accentSoft: "#F3ECE6",
  teal: "#2F7A8C",
  amber: "#B86E00",
}

const norm = (t) => String(t || "").toLowerCase().trim()

function defaultFilter(options, q) {
  const n = norm(q)
  if (!n) return options
  const words = n.split(/\s+/)
  return options
    .map((o) => {
      const hay = [o.label, o.hint, ...(o.terms || [])].map(norm).join(" | ")
      const label = norm(o.label)
      let score = 0
      if (label === n) score += 100
      else if (label.startsWith(n)) score += 60
      else if (label.includes(n)) score += 40
      if (words.every((w) => hay.includes(w))) score += 20
      return { o, score }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.o)
}

function useIsPhone() {
  const get = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(max-width: 560px)").matches
  const [phone, setPhone] = useState(get)
  useEffect(() => {
    if (!window.matchMedia) return undefined
    const m = window.matchMedia("(max-width: 560px)")
    const on = () => setPhone(m.matches)
    m.addEventListener?.("change", on)
    return () => m.removeEventListener?.("change", on)
  }, [])
  return phone
}

export default function BigSelect({
  label,
  options = [],
  value,
  onChange,
  multiple = false,
  placeholder = "Choose",
  searchPlaceholder = "Search",
  search,
  onSuggestMissing,
  error,
  helper,
  disabled = false,
  maxChips = 8,
  id: givenId,
}) {
  const autoId = useId()
  const id = givenId || `bs-${autoId}`
  const listId = `${id}-list`
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState("")
  const [active, setActive] = useState(0)
  const [suggested, setSuggested] = useState(false)
  const wrapRef = useRef(null)
  const sheetRef = useRef(null)
  const inputRef = useRef(null)
  const phone = useIsPhone()

  const selected = useMemo(() => (multiple ? (Array.isArray(value) ? value : []) : value ? [value] : []), [value, multiple])
  const known = useRef(new Map())
  options.forEach((o) => known.current.set(o.value, o))

  const results = useMemo(() => {
    const list = search && norm(q).length >= 2 ? search(q) : defaultFilter(options, q)
    list.forEach((o) => known.current.set(o.value, o))
    return list.slice(0, 60)
  }, [q, options, search])

  useEffect(() => setActive(0), [q])
  useEffect(() => {
    if (!open) return undefined
    const onDoc = (e) => {
      if (wrapRef.current?.contains(e.target) || sheetRef.current?.contains(e.target)) return
      setOpen(false)
    }
    document.addEventListener("mousedown", onDoc)
    setTimeout(() => inputRef.current?.focus(), 0)
    return () => document.removeEventListener("mousedown", onDoc)
  }, [open])
  useEffect(() => {
    if (!open || !phone) return undefined
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => { document.body.style.overflow = prev }
  }, [open, phone])

  const labelOf = (v) => known.current.get(v)?.label || v
  const isOn = (v) => selected.includes(v)

  const toggle = (v) => {
    if (multiple) {
      onChange(isOn(v) ? selected.filter((x) => x !== v) : [...selected, v])
    } else {
      onChange(v)
      setOpen(false)
      setQ("")
    }
  }
  const selectAll = () => onChange([...new Set([...selected, ...results.map((o) => o.value)])])
  const clearAll = () => {
    if (!multiple) return onChange("")
    if (norm(q)) {
      const shown = new Set(results.map((o) => o.value))
      return onChange(selected.filter((v) => !shown.has(v)))
    }
    return onChange([])
  }

  const onKey = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(results.length - 1, a + 1)) }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)) }
    else if (e.key === "Enter") { e.preventDefault(); if (results[active]) toggle(results[active].value) }
    else if (e.key === "Escape") { e.preventDefault(); setOpen(false) }
  }

  const summary = multiple
    ? selected.length === 0 ? placeholder : `${selected.length} selected`
    : selected[0] ? labelOf(selected[0]) : placeholder

  const panelStyle = phone
    ? { position: "fixed", left: 0, right: 0, bottom: 0, top: "12vh", zIndex: 1000, borderRadius: "16px 16px 0 0", boxShadow: "0 -12px 40px rgba(0,0,0,.22)" }
    : { position: "absolute", left: 0, right: 0, top: "calc(100% + 6px)", zIndex: 60, borderRadius: 12, boxShadow: "0 14px 36px rgba(28,28,28,.16)", maxHeight: 420 }

  return (
    <div ref={wrapRef} style={{ position: "relative", width: "100%" }}>
      {label && (
        <label htmlFor={id} style={{ display: "block", fontSize: 13, fontWeight: 600, color: K.body, marginBottom: 6 }}>
          {label}
        </label>
      )}
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        style={{
          width: "100%", minHeight: 44, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8,
          padding: "10px 14px", borderRadius: 10, background: "#fff", cursor: disabled ? "not-allowed" : "pointer",
          border: `1.5px solid ${error ? "#B3261E" : open ? K.accent : K.line}`, color: selected.length ? K.ink : K.muted,
          fontSize: 14, textAlign: "left", fontFamily: "inherit",
        }}
      >
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{summary}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0, transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }}>
          <path d="M6 9l6 6 6-6" fill="none" stroke={K.muted} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </button>

      {multiple && selected.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          {selected.slice(0, maxChips).map((v) => (
            <span key={v} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 6px 5px 10px", borderRadius: 999, background: K.accentSoft, color: K.body, fontSize: 12.5, fontWeight: 600 }}>
              {labelOf(v)}
              <button type="button" aria-label={`Remove ${labelOf(v)}`} onClick={() => toggle(v)}
                style={{ width: 22, height: 22, borderRadius: 999, border: "none", background: "#fff", color: K.body, cursor: "pointer", fontSize: 14, lineHeight: 1 }}>
                ×
              </button>
            </span>
          ))}
          {selected.length > maxChips && <span style={{ fontSize: 12.5, color: K.muted, alignSelf: "center" }}>+{selected.length - maxChips} more</span>}
        </div>
      )}
      {error ? (
        <div role="alert" style={{ color: "#B3261E", fontSize: 12.5, marginTop: 6 }}>{error}</div>
      ) : helper ? (
        <div style={{ color: K.muted, fontSize: 12.5, marginTop: 6 }}>{helper}</div>
      ) : null}

      {open && (phone && typeof document !== "undefined" ? (p) => createPortal(p, document.body) : (p) => p)(
        <div ref={phone ? sheetRef : undefined}>
          {phone && <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(28,28,28,.35)", zIndex: 999 }} />}
          <div style={{ ...panelStyle, background: "#fff", border: `1px solid ${K.line}`, display: "flex", flexDirection: "column", overflow: "hidden" }}>
            <div style={{ padding: 10, borderBottom: `1px solid ${K.line}`, display: "flex", gap: 8, alignItems: "center" }}>
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => { setQ(e.target.value); setSuggested(false) }}
                onKeyDown={onKey}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                aria-controls={listId}
                aria-activedescendant={results[active] ? `${id}-o-${active}` : undefined}
                style={{ flex: 1, minHeight: 40, padding: "8px 12px", borderRadius: 8, border: `1px solid ${K.line}`, fontSize: 14, outline: "none", fontFamily: "inherit", background: K.paper }}
              />
              {phone && (
                <button type="button" onClick={() => setOpen(false)} style={{ minHeight: 40, padding: "0 12px", border: "none", borderRadius: 8, background: K.ink, color: "#fff", fontWeight: 600 }}>
                  Done
                </button>
              )}
            </div>
            {multiple && (
              <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "6px 12px", fontSize: 12.5, color: K.muted, borderBottom: `1px solid ${K.line}` }}>
                <span style={{ fontWeight: 600, color: K.body }}>{selected.length} selected</span>
                <span style={{ flex: 1 }} />
                {results.length > 0 && (norm(q) || options.length <= 30) && <button type="button" onClick={selectAll} style={linkBtn}>Select all{norm(q) ? " shown" : ""}</button>}
                <button type="button" onClick={clearAll} style={linkBtn}>Clear all{norm(q) ? " shown" : ""}</button>
              </div>
            )}
            <ul id={listId} role="listbox" aria-multiselectable={multiple || undefined} style={{ listStyle: "none", margin: 0, padding: 6, overflowY: "auto", flex: 1 }}>
              {results.length === 0 ? (
                <li style={{ padding: "18px 12px", textAlign: "center", color: K.muted, fontSize: 13.5 }}>
                  <div style={{ fontWeight: 600, color: K.body, marginBottom: 4 }}>Nothing found for "{q}"</div>
                  Try a shorter word{q.split(/\s+/).length > 1 ? ` such as "${q.split(/\s+/).sort((a, b) => b.length - a.length)[0]}"` : ""}.
                  {onSuggestMissing && (
                    <div style={{ marginTop: 10 }}>
                      {suggested ? (
                        <span style={{ color: K.teal, fontWeight: 600 }}>Thanks. The BIG team will look at adding it.</span>
                      ) : (
                        <button type="button" onClick={() => { onSuggestMissing(q); setSuggested(true) }}
                          style={{ minHeight: 36, padding: "0 14px", borderRadius: 8, border: `1px solid ${K.line}`, background: "#fff", color: K.body, fontWeight: 600, cursor: "pointer" }}>
                          Suggest it to BIG
                        </button>
                      )}
                    </div>
                  )}
                </li>
              ) : (
                results.map((o, i) => {
                  const on = isOn(o.value)
                  return (
                    <li
                      key={o.value}
                      id={`${id}-o-${i}`}
                      role="option"
                      aria-selected={on}
                      onMouseEnter={() => setActive(i)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => toggle(o.value)}
                      style={{
                        display: "flex", alignItems: "center", gap: 10, minHeight: 44, padding: "6px 10px", borderRadius: 8, cursor: "pointer",
                        background: i === active ? K.paper : on && !multiple ? K.accentSoft : "transparent",
                      }}
                    >
                      {multiple && (
                        <span aria-hidden="true" style={{ width: 18, height: 18, borderRadius: 5, flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", border: `1.5px solid ${on ? K.accent : "#BDBDBD"}`, background: on ? K.accent : "#fff" }}>
                          {on && <svg width="11" height="11" viewBox="0 0 24 24"><path d="M5 12l5 5 9-10" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></svg>}
                        </span>
                      )}
                      <span style={{ minWidth: 0 }}>
                        <span style={{ display: "block", fontSize: 14, color: K.ink, fontWeight: on ? 600 : 500 }}>{o.label}</span>
                        {o.hint && <span style={{ display: "block", fontSize: 12, color: K.muted, marginTop: 1 }}>{o.hint}</span>}
                      </span>
                    </li>
                  )
                })
              )}
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}

const linkBtn = { border: "none", background: "none", color: "#754A2D", fontWeight: 600, cursor: "pointer", padding: "6px 2px", fontSize: 12.5, fontFamily: "inherit" }

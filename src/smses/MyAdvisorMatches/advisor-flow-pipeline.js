"use client"

/**
 * The SME/NGO's requests to advisors, in the same five stages the advisor sees (agreed 23 Dec 2026):
 * New, Intro call, Proposal, Engaged, Closed. Replaces the ten-stage "DealFlow Pipeline".
 * Counts come from the table below, so the two always agree. Pressing a stage filters the table.
 * Advisors not asked yet are matches, not requests, so they are counted beside the stages.
 */
import React, { useEffect, useMemo, useState } from "react"
import { ACCENTS, BRAND, INK, KIT_CSS, RADIUS, STATUS, TYPE, ui } from "../../design/kit"
import { NOT_ASKED, SME_STAGES, smeStageOf } from "../../advisors/advisorModel"
import { ADVISOR_ROWS_EVENT, ADVISOR_ROWS_REQUEST_EVENT, ADVISOR_STAGE_FILTER_EVENT } from "./advisor-table"

const BAR = { new: BRAND.birch, intro: ACCENTS.petrol, proposal: ACCENTS.violet, engaged: STATUS.good, closed: INK.muted }

export function AdvisorFlowPipeline() {
  const [rows, setRows] = useState([])
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    const onRows = (e) => { if (Array.isArray(e.detail)) setRows(e.detail) }
    window.addEventListener(ADVISOR_ROWS_EVENT, onRows)
    window.dispatchEvent(new Event(ADVISOR_ROWS_REQUEST_EVENT))
    return () => window.removeEventListener(ADVISOR_ROWS_EVENT, onRows)
  }, [])

  const counts = useMemo(() => rows.reduce((m, r) => { const s = smeStageOf(r.status); return { ...m, [s]: (m[s] || 0) + 1 } }, {}), [rows])
  const max = Math.max(1, ...SME_STAGES.map((s) => counts[s.id] || 0))
  const pick = (id) => {
    const next = selected === id ? null : id
    setSelected(next)
    window.dispatchEvent(new CustomEvent(ADVISOR_STAGE_FILTER_EVENT, { detail: next }))
  }
  const notAsked = counts[NOT_ASKED] || 0

  return (
    <section className="big-kit" aria-labelledby="af-title" style={{ padding: "14px 0", fontFamily: "Inter, sans-serif" }}>
      <style>{KIT_CSS}{`
        .af-stages{display:grid;gap:10px;grid-template-columns:repeat(5,minmax(0,1fr))}
        @media(max-width:900px){.af-stages{grid-template-columns:repeat(3,minmax(0,1fr))}}
        @media(max-width:480px){.af-stages{grid-template-columns:repeat(2,minmax(0,1fr))}}
      `}</style>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 12 }}>
        <h2 id="af-title" style={{ ...TYPE.h3, margin: 0, color: INK.ink, flex: "1 1 200px" }}>Your requests to advisors</h2>
        {notAsked > 0 && (
          <button type="button" aria-pressed={selected === NOT_ASKED} onClick={() => pick(NOT_ASKED)}
            style={{ ...(selected === NOT_ASKED ? ui.primary : ui.button), minHeight: 44 }}>
            {notAsked} {notAsked === 1 ? "match" : "matches"} you haven't asked yet
          </button>
        )}
      </div>
      <div className="af-stages">
        {SME_STAGES.map((s, i) => {
          const on = selected === s.id
          const n = counts[s.id] || 0
          return (
            <button key={s.id} type="button" aria-pressed={on} onClick={() => pick(s.id)}
              style={{ textAlign: "left", cursor: "pointer", fontFamily: "Inter, sans-serif", borderRadius: RADIUS.card, padding: 14, minHeight: 44, border: `1px solid ${on ? BRAND.birch : INK.line}`, background: on ? BRAND.birch : INK.card, color: on ? "#fff" : INK.ink }}>
              <div style={{ fontSize: 12, color: on ? BRAND.heatheredGrey : INK.muted }}>{i + 1} · {s.label}</div>
              <div style={{ fontSize: 28, fontWeight: 700 }}>{n}</div>
              <div aria-hidden="true" style={{ height: 5, borderRadius: 3, background: on ? "rgba(255,255,255,0.2)" : INK.line }}>
                <div style={{ width: `${(n / max) * 100}%`, height: 5, borderRadius: 3, background: on ? "#fff" : BAR[s.id] }} />
              </div>
              <div style={{ fontSize: 12, marginTop: 6, color: on ? BRAND.merino : INK.muted }}>{s.hint}</div>
            </button>
          )
        })}
      </div>
      <p aria-live="polite" style={{ margin: "10px 0 0", fontSize: 13, color: INK.muted }}>{selected ? "Showing one group below. Press it again to see everyone." : "Press a stage to filter the list below."}</p>
    </section>
  )
}

export default AdvisorFlowPipeline

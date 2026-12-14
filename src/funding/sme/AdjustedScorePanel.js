/**
 * "How this score was calculated": the adjusted BIG Score against one funder, next to BIG's own score.
 * Same pillar scores, the funder's weights instead of BIG's, the same gate cap.
 */
import React, { useEffect, useRef } from "react"
import { BRAND, INK, STATUS, TYPE, FONT, RADIUS, ui, KIT_CSS } from "../../design/kit"
import { explainDelta } from "../models/adjustedScore"

const fmt = (n) => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, "")
const signed = (n) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${fmt(Math.abs(n))}`
// Improve Your BIG Score tabs by pillar. Operational strength has no tab; it improves through the Growth Suite.
const IMPROVE_TAB = { compliance: "compliance", legitimacy: "legitimacy", governanceLeadership: "governance", capitalAppeal: "fundability" }

function WeightBar({ big, funder }) {
  return (
    <div aria-hidden="true" style={{ display: "grid", gap: 3 }}>
      <div style={{ height: 6, borderRadius: 3, background: "#EEECE7" }}><div style={{ width: `${big}%`, height: "100%", borderRadius: 3, background: INK.muted }} /></div>
      <div style={{ height: 6, borderRadius: 3, background: "#EEECE7" }}><div style={{ width: `${funder}%`, height: "100%", borderRadius: 3, background: BRAND.oldCopper }} /></div>
    </div>
  )
}

export default function AdjustedScorePanel({ match, result, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    ref.current?.focus()
    const key = (e) => { if (e.key === "Escape") onClose() }
    document.addEventListener("keydown", key)
    return () => document.removeEventListener("keydown", key)
  }, [onClose])
  if (!match || !result) return null
  const custom = !!match.weights
  const up = result.delta > 0.04
  const down = result.delta < -0.04
  const improve = [...result.rows].sort((a, b) => b.funderW * (100 - b.score) - a.funderW * (100 - a.score))[0]

  return (
    <div className="big-kit" style={{ position: "fixed", inset: 0, zIndex: 1200, display: "flex", justifyContent: "flex-end", fontFamily: FONT.body }}>
      <style>{KIT_CSS}</style>
      <div onClick={onClose} style={{ position: "absolute", inset: 0, background: "rgba(28,28,28,0.32)" }} />
      <aside ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="asp-title"
        style={{ position: "relative", width: "min(560px, 100vw)", height: "100%", overflowY: "auto", background: INK.card, boxShadow: "-12px 0 32px rgba(28,28,28,0.16)", padding: 24, boxSizing: "border-box", display: "grid", gap: 18, alignContent: "start", outline: "none", color: INK.body, ...TYPE.body }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
          <div style={{ display: "grid", gap: 2 }}>
            <span style={{ ...TYPE.small, color: INK.muted }}>{match.funder}</span>
            <h2 id="asp-title" style={{ ...TYPE.h2, margin: 0, color: INK.ink }}>Your BIG Score for this funder</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" style={{ ...ui.button, padding: "6px 10px" }}>✕</button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div style={{ border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, padding: 14 }}>
            <div style={{ ...TYPE.small, color: INK.muted }}>Your BIG Score</div>
            <div style={{ fontSize: 34, fontWeight: 600, color: INK.ink, lineHeight: 1.15 }}>{fmt(result.bigScore)}</div>
            <div style={{ ...TYPE.small, color: INK.muted }}>BIG's weights for a {result.stage} business</div>
          </div>
          <div style={{ border: `2px solid ${BRAND.oldCopper}`, borderRadius: RADIUS.card, padding: 14 }}>
            <div style={{ ...TYPE.small, color: INK.muted }}>Adjusted for {match.funder}</div>
            <div style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
              <span style={{ fontSize: 34, fontWeight: 600, color: INK.ink, lineHeight: 1.15 }}>{fmt(result.adjusted)}</span>
              <span style={{ fontWeight: 600, color: up ? STATUS.good : down ? STATUS.bad : INK.muted }}>{up || down ? signed(result.delta) : "same"}</span>
            </div>
            <div style={{ ...TYPE.small, color: INK.muted }}>{custom ? "This funder's own weights" : "This funder uses BIG's weights"}</div>
          </div>
        </div>

        <p style={{ margin: 0 }}>{custom ? explainDelta(result, match.funder) : `${match.funder} hasn't set its own weights, so it sees the same score you do.`}</p>

        <section aria-labelledby="asp-how" style={{ display: "grid", gap: 10 }}>
          <h3 id="asp-how" style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>How it was calculated</h3>
          <div style={{ display: "flex", gap: 16, ...TYPE.small, color: INK.muted }}>
            <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><span style={{ width: 14, height: 6, borderRadius: 3, background: INK.muted }} /> BIG's weight</span>
            <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><span style={{ width: 14, height: 6, borderRadius: 3, background: BRAND.oldCopper }} /> {match.funder}'s weight</span>
          </div>
          <div role="table" aria-label="Score by pillar" style={{ display: "grid", border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, overflow: "hidden" }}>
            <div role="row" style={{ display: "grid", gridTemplateColumns: "minmax(0,1.4fr) 0.7fr minmax(0,1.3fr) 0.9fr", gap: 10, padding: "8px 12px", background: INK.canvas, ...TYPE.small, color: INK.muted, fontWeight: 600 }}>
              <span role="columnheader">Pillar</span><span role="columnheader">Your score</span><span role="columnheader">Weight: BIG, funder</span><span role="columnheader" style={{ textAlign: "right" }}>Points: BIG, funder</span>
            </div>
            {result.rows.map((r) => (
              <div role="row" key={r.key} style={{ display: "grid", gridTemplateColumns: "minmax(0,1.4fr) 0.7fr minmax(0,1.3fr) 0.9fr", gap: 10, padding: "10px 12px", borderTop: `1px solid ${INK.line}`, alignItems: "center" }}>
                <span role="cell" style={{ color: INK.ink, fontWeight: 600 }}>{r.label}</span>
                <span role="cell">{Math.round(r.score)}</span>
                <span role="cell" style={{ display: "grid", gap: 4 }}>
                  <WeightBar big={r.bigW} funder={r.funderW} />
                  <span style={{ ...TYPE.small }}>{r.bigW}% then {r.funderW}%{r.weightChange ? <strong style={{ color: r.weightChange > 0 ? BRAND.oldCopper : INK.muted }}> ({signed(r.weightChange)})</strong> : ""}</span>
                </span>
                <span role="cell" style={{ textAlign: "right", ...TYPE.small }}>{fmt(r.bigPts)} then <strong style={{ color: INK.ink }}>{fmt(r.funderPts)}</strong></span>
              </div>
            ))}
            <div role="row" style={{ display: "grid", gridTemplateColumns: "minmax(0,1.4fr) 0.7fr minmax(0,1.3fr) 0.9fr", gap: 10, padding: "10px 12px", borderTop: `1px solid ${INK.line}`, background: INK.canvas, fontWeight: 600, color: INK.ink }}>
              <span role="cell">Total</span><span role="cell" /><span role="cell">100% and 100%</span>
              <span role="cell" style={{ textAlign: "right" }}>{fmt(result.bigScore)} then {fmt(result.adjusted)}</span>
            </div>
          </div>
          <p style={{ margin: 0, ...TYPE.small, color: INK.muted }}>
            Each pillar's points are your pillar score times its weight. Your pillar scores are the same as on your BIG Score page; only the weights change.
            {result.gateCap < 100 ? ` Both scores are capped at ${result.gateCap} until the compliance gate is cleared.` : ""}
            {" "}Methodology v{result.methodologyVersion}.
          </p>
        </section>

        {custom && match.rationale && (
          <section style={{ background: INK.warm, borderRadius: RADIUS.card, padding: 14, display: "grid", gap: 4 }}>
            <strong style={{ color: INK.ink }}>Why {match.funder} weights it this way</strong>
            <span>{match.rationale}</span>
          </section>
        )}

        {improve && improve.score < 90 && (
          <section style={{ border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, padding: 14, display: "grid", gap: 6 }}>
            <strong style={{ color: INK.ink }}>Where you'd gain most with this funder</strong>
            <span>{improve.label}: you score {Math.round(improve.score)} and {match.funder} gives it {improve.funderW}% of the weight. Every 10 points there adds {fmt(improve.funderW / 10)} to this score.</span>
            {IMPROVE_TAB[improve.key]
              ? <a href={`/growth/improve-big-score?tab=${IMPROVE_TAB[improve.key]}`} style={{ color: BRAND.oldCopper, fontWeight: 600 }}>Improve {improve.label.toLowerCase()}</a>
              : <a href="/dashboard" style={{ color: BRAND.oldCopper, fontWeight: 600 }}>See what moves operational strength on your BIG Score page</a>}
          </section>
        )}

        <p style={{ margin: 0, ...TYPE.small, color: INK.muted }}>The adjusted score shows how this funder is likely to weigh your business. It isn't a funding decision, and a strong score doesn't confirm you're eligible.</p>
      </aside>
    </div>
  )
}

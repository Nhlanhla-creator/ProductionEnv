/**
 * "How this score was calculated": the adjusted BIG Score against one funder, next to BIG's own score.
 * Shown, not written: the two weight mixes as coloured bars, then a bridge from one score to the other.
 * The full numbers stay one click away for anyone who wants them.
 */
import React, { useEffect, useRef } from "react"
import { BRAND, INK, STATUS, TYPE, FONT, RADIUS, KIT_CSS } from "../../design/kit"
import { WeightStack, PillarLegend, ScoreBridge, Monogram, ScoreChange, PILLAR_COLOUR } from "./visuals"

const fmt = (n) => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, "")
// Improve Your BIG Score tabs by pillar. Operational strength has no tab; it improves through the Growth Suite.
const IMPROVE_TAB = { compliance: "compliance", legitimacy: "legitimacy", governanceLeadership: "governance", capitalAppeal: "fundability" }

const Chip = ({ k, label, tone }) => (
  <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 10px", borderRadius: RADIUS.pill, fontSize: 13, fontWeight: 600, background: tone === "up" ? "#F3ECE6" : "#F1F1F1", color: INK.ink }}>
    <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: PILLAR_COLOUR[k] }} />{label}
  </span>
)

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
  const bigW = Object.fromEntries(result.rows.map((r) => [r.key, r.bigW]))
  const funW = Object.fromEntries(result.rows.map((r) => [r.key, r.funderW]))
  const improve = [...result.rows].filter((r) => r.funderW > 0 && r.score < 90).sort((a, b) => b.funderW * (100 - b.score) - a.funderW * (100 - a.score))[0]

  return (
    <div className="big-kit" style={{ position: "fixed", inset: 0, zIndex: 1200, display: "flex", justifyContent: "flex-end", fontFamily: FONT.body }}>
      <style>{KIT_CSS}</style>
      <div onClick={onClose} style={{ position: "absolute", inset: 0, background: "rgba(28,28,28,0.36)" }} />
      <aside ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="asp-title"
        style={{ position: "relative", width: "min(580px, 100vw)", height: "100%", overflowY: "auto", background: INK.card, boxShadow: "-12px 0 32px rgba(28,28,28,0.16)", boxSizing: "border-box", display: "grid", alignContent: "start", outline: "none", color: INK.body, ...TYPE.body }}>

        <div style={{ background: BRAND.birch, color: "#FFFFFF", padding: "20px 24px 22px", display: "grid", gap: 16 }}>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <Monogram name={match.funder} size={40} />
            <div style={{ display: "grid", flex: 1, minWidth: 0 }}>
              <span style={{ fontSize: 13, opacity: 0.75 }}>Your BIG Score for</span>
              <h2 id="asp-title" style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>{match.funder}</h2>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" style={{ all: "unset", cursor: "pointer", width: 32, height: 32, borderRadius: 8, display: "grid", placeItems: "center", background: "rgba(255,255,255,0.14)" }}>✕</button>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            <div style={{ display: "grid" }}><span style={{ fontSize: 12, opacity: 0.75 }}>BIG's weights</span><span style={{ fontSize: 30, fontWeight: 600, lineHeight: 1.1 }}>{fmt(result.bigScore)}</span></div>
            <span aria-hidden="true" style={{ fontSize: 22, opacity: 0.6 }}>→</span>
            <div style={{ display: "grid" }}><span style={{ fontSize: 12, opacity: 0.75 }}>{custom ? "Their weights" : "Same weights"}</span><span style={{ fontSize: 40, fontWeight: 700, lineHeight: 1.05, color: "#F2C9A6" }}>{fmt(result.adjusted)}</span></div>
            <div style={{ marginLeft: "auto" }}><ScoreChange delta={result.delta} /></div>
          </div>
        </div>

        <div style={{ padding: 24, display: "grid", gap: 22 }}>
          {custom ? (
            <>
              <section aria-label="What this funder values" style={{ display: "grid", gap: 10 }}>
                {result.valuesMore.length > 0 && (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: STATUS.good, minWidth: 96 }}>▲ Values more</span>
                    {result.valuesMore.map((r) => <Chip key={r.key} k={r.key} label={r.label} tone="up" />)}
                  </div>
                )}
                {result.valuesLess.length > 0 && (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: INK.muted, minWidth: 96 }}>▼ Values less</span>
                    {result.valuesLess.map((r) => <Chip key={r.key} k={r.key} label={r.label} />)}
                  </div>
                )}
              </section>

              <section aria-labelledby="asp-weights" style={{ display: "grid", gap: 12 }}>
                <h3 id="asp-weights" style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>How each side weighs your organisation</h3>
                <WeightStack label="BIG" sub={`for a ${result.stage} business`} weights={bigW} />
                <WeightStack label={match.funder} weights={funW} />
                <PillarLegend />
              </section>

              <section aria-labelledby="asp-bridge" style={{ display: "grid", gap: 8 }}>
                <h3 id="asp-bridge" style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>What moved your score</h3>
                <div style={{ border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, padding: "10px 8px 4px" }}>
                  <ScoreBridge result={result} funder={match.funder} />
                </div>
              </section>

              {match.rationale && (
                <blockquote style={{ margin: 0, padding: "12px 16px", borderLeft: `4px solid ${BRAND.oldCopper}`, background: INK.warm, borderRadius: `0 ${RADIUS.card}px ${RADIUS.card}px 0`, fontSize: 14.5 }}>
                  “{match.rationale}”
                  <footer style={{ marginTop: 6, fontSize: 12.5, color: INK.muted }}>{match.funder}</footer>
                </blockquote>
              )}
            </>
          ) : (
            <p style={{ margin: 0 }}>{match.funder} uses BIG's weights, so it sees the same score you do.</p>
          )}

          {improve && (
            <a href={IMPROVE_TAB[improve.key] ? `/growth/improve-big-score?tab=${IMPROVE_TAB[improve.key]}` : "/dashboard"}
              style={{ display: "flex", gap: 12, alignItems: "center", padding: 14, borderRadius: RADIUS.card, background: STATUS.goodSoft, textDecoration: "none", color: INK.ink }}>
              <span aria-hidden="true" style={{ width: 36, height: 36, borderRadius: 10, background: STATUS.good, color: "#FFFFFF", display: "grid", placeItems: "center", fontWeight: 700 }}>↑</span>
              <span style={{ flex: 1 }}>
                <strong>Biggest gain: {improve.label}</strong>
                <span style={{ display: "block", fontSize: 13, color: INK.body }}>Every 10 points there adds {fmt(improve.funderW / 10)} with {match.funder}</span>
              </span>
              <span aria-hidden="true" style={{ color: BRAND.oldCopper, fontWeight: 700, fontSize: 20 }}>›</span>
            </a>
          )}

          <details>
            <summary style={{ cursor: "pointer", fontWeight: 600, color: BRAND.oldCopper }}>See the numbers</summary>
            <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 10, fontSize: 13.5 }}>
              <thead><tr style={{ color: INK.muted, textAlign: "left" }}><th style={{ padding: "6px 4px", fontWeight: 600 }}>Pillar</th><th style={{ padding: 6, fontWeight: 600 }}>Score</th><th style={{ padding: 6, fontWeight: 600 }}>Weight</th><th style={{ padding: 6, fontWeight: 600, textAlign: "right" }}>Points</th></tr></thead>
              <tbody>
                {result.rows.map((r) => (
                  <tr key={r.key} style={{ borderTop: `1px solid ${INK.line}` }}>
                    <td style={{ padding: "6px 4px" }}><span aria-hidden="true" style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, background: PILLAR_COLOUR[r.key], marginRight: 6 }} />{r.label}</td>
                    <td style={{ padding: 6 }}>{Math.round(r.score)}</td>
                    <td style={{ padding: 6 }}>{r.bigW}% → {r.funderW}%</td>
                    <td style={{ padding: 6, textAlign: "right" }}>{fmt(r.bigPts)} → <strong>{fmt(r.funderPts)}</strong></td>
                  </tr>
                ))}
                <tr style={{ borderTop: `2px solid ${INK.line}`, fontWeight: 700, color: INK.ink }}><td style={{ padding: "6px 4px" }}>Total</td><td /><td style={{ padding: 6 }}>100% → 100%</td><td style={{ padding: 6, textAlign: "right" }}>{fmt(result.bigScore)} → {fmt(result.adjusted)}</td></tr>
              </tbody>
            </table>
            <p style={{ margin: "8px 0 0", fontSize: 12.5, color: INK.muted }}>Points are your pillar score times its weight. Pillar scores are the ones on your BIG Score page{result.gateCap < 100 ? `; both totals are capped at ${result.gateCap} until the compliance gate is cleared` : ""}. Methodology v{result.methodologyVersion}.</p>
          </details>

          <p style={{ margin: 0, fontSize: 12.5, color: INK.muted }}>A guide to how this funder weighs you, not a funding decision.</p>
        </div>
      </aside>
    </div>
  )
}

/**
 * Visual building blocks for the SME funding screens (product owner, 14 Dec 2026: show it, don't write it).
 * Each pillar keeps one colour everywhere: Compliance teal, Legitimacy violet, Leadership plum,
 * Operational strength petrol, Capital appeal copper.
 */
import React from "react"
import { BRAND, INK, STATUS, ACCENTS, RADIUS } from "../../design/kit"

export const PILLAR_COLOUR = {
  compliance: ACCENTS.teal,
  legitimacy: ACCENTS.violet,
  governanceLeadership: ACCENTS.plum,
  operational: ACCENTS.petrol,
  capitalAppeal: ACCENTS.copper,
}
const SHORT = { compliance: "Compliance", legitimacy: "Legitimacy", governanceLeadership: "Leadership", operational: "Operations", capitalAppeal: "Capital" }
const fmt = (n) => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, "")

/** A coloured tile with the funder's initials. The colour is fixed per name. */
const TILE = [ACCENTS.teal, ACCENTS.violet, ACCENTS.plum, ACCENTS.petrol, ACCENTS.copper, ACCENTS.olive, ACCENTS.wine, ACCENTS.slate]
export function Monogram({ name = "", size = 36 }) {
  const initials = name.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase()
  const hue = TILE[[...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % TILE.length]
  return <span aria-hidden="true" style={{ width: size, height: size, borderRadius: size * 0.28, background: hue, color: "#FFFFFF", display: "inline-grid", placeItems: "center", fontWeight: 600, fontSize: size * 0.38, flexShrink: 0, letterSpacing: "0.02em" }}>{initials}</span>
}

/** Three bars, like phone signal: how well the funder's mandate fits the request (from the matching engine). */
export function FitSignal({ fit }) {
  const n = { high: 3, medium: 2, low: 1 }[fit] || 0
  const colour = n === 3 ? STATUS.good : n === 2 ? ACCENTS.petrol : INK.muted
  const word = { high: "Strong fit", medium: "Good fit", low: "Weak fit" }[fit] || "Not rated"
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "flex-end", gap: 2, height: 16 }}>
        {[1, 2, 3].map((i) => <span key={i} style={{ width: 5, height: 5 + i * 3.5, borderRadius: 2, background: i <= n ? colour : "#E4E1DA" }} />)}
      </span>
      <span style={{ fontSize: 13, fontWeight: 600, color: n ? colour : INK.muted }}>{word}</span>
    </span>
  )
}

/** The change from the BIG Score as a small coloured chip with an arrow. */
export function ScoreChange({ delta }) {
  const up = delta > 0.04, down = delta < -0.04
  const [c, b] = up ? [STATUS.good, STATUS.goodSoft] : down ? [STATUS.bad, STATUS.badSoft] : [INK.muted, "#F1F1F1"]
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 12, fontWeight: 700, color: c, background: b, borderRadius: RADIUS.pill, padding: "2px 8px" }}>{up ? "▲" : down ? "▼" : "="} {up || down ? fmt(Math.abs(delta)) : "same"}</span>
}

/** A 100% bar split by pillar weight, with the percentage inside each segment when it fits. */
export function WeightStack({ label, weights, height = 30, sub }) {
  const keys = Object.keys(PILLAR_COLOUR)
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
        <span style={{ fontWeight: 600, color: INK.ink }}>{label}</span>{sub && <span style={{ color: INK.muted }}>{sub}</span>}
      </div>
      <div role="img" aria-label={`${label}: ${keys.map((k) => `${SHORT[k]} ${weights[k] || 0}%`).join(", ")}`} style={{ display: "flex", height, borderRadius: 8, overflow: "hidden", background: "#EEECE7" }}>
        {keys.filter((k) => weights[k] > 0).map((k) => (
          <div key={k} title={`${SHORT[k]} ${weights[k]}%`} style={{ width: `${weights[k]}%`, background: PILLAR_COLOUR[k], color: "#FFFFFF", fontSize: 12, fontWeight: 700, display: "grid", placeItems: "center", borderRight: "2px solid #FFFFFF", overflow: "hidden", whiteSpace: "nowrap" }}>
            {weights[k] >= 9 ? `${weights[k]}%` : ""}
          </div>
        ))}
      </div>
    </div>
  )
}

export function PillarLegend() {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px", fontSize: 12.5, color: INK.body }}>
      {Object.keys(PILLAR_COLOUR).map((k) => (
        <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 3, background: PILLAR_COLOUR[k] }} />{SHORT[k]}
        </span>
      ))}
    </div>
  )
}

/**
 * Bridge chart from the BIG Score to the adjusted score: one step per pillar, up in green or down in red.
 * The steps add up exactly to the difference (see adjustedScore.js).
 */
export function ScoreBridge({ result, funder }) {
  const steps = result.rows.filter((r) => Math.abs(r.impact) >= 0.05)
  const W = 440, H = 200, pad = { l: 6, r: 6, t: 22, b: 44 }
  const cols = steps.length + 2
  const bw = (W - pad.l - pad.r) / cols
  let run = result.bigScore
  const bars = [{ label: "BIG Score", from: 0, to: result.bigScore, kind: "total" }]
  steps.forEach((r) => { bars.push({ label: SHORT[r.key], from: run, to: run + r.impact, kind: r.impact > 0 ? "up" : "down", key: r.key, v: r.impact }); run += r.impact })
  bars.push({ label: funder.split(" ")[0], from: 0, to: result.adjusted, kind: "total", end: true })
  const vals = bars.flatMap((b) => [b.from, b.to]).filter((v) => v > 0)
  const lo = Math.max(0, Math.floor((Math.min(...vals.filter((v) => v > 0), result.bigScore, result.adjusted) - 6) / 5) * 5)
  const hi = Math.min(100, Math.ceil((Math.max(...vals) + 3) / 5) * 5)
  const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - (Math.max(v, lo) - lo) / (hi - lo || 1))
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`From your BIG Score of ${fmt(result.bigScore)} to ${fmt(result.adjusted)} for ${funder}: ${steps.map((r) => `${SHORT[r.key]} ${r.impact > 0 ? "plus" : "minus"} ${fmt(Math.abs(r.impact))}`).join(", ")}`} style={{ display: "block", fontFamily: "Inter, system-ui, sans-serif" }}>
      <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke={INK.line} />
      {bars.map((b, i) => {
        const x = pad.l + i * bw + bw * 0.18, w = bw * 0.64
        const top = y(Math.max(b.from, b.to)), bottom = b.kind === "total" ? H - pad.b : y(Math.min(b.from, b.to))
        const fill = b.kind === "total" ? (b.end ? BRAND.oldCopper : BRAND.birch) : b.kind === "up" ? STATUS.good : STATUS.bad
        const value = b.kind === "total" ? fmt(b.to) : `${b.v > 0 ? "+" : "−"}${fmt(Math.abs(b.v))}`
        return (
          <g key={i}>
            {i > 0 && <line x1={pad.l + (i - 1) * bw + bw * 0.82} x2={x} y1={y(b.kind === "total" ? b.to : b.from)} y2={y(b.kind === "total" ? b.to : b.from)} stroke={INK.muted} strokeDasharray="3 3" />}
            <rect x={x} y={top} width={w} height={Math.max(2, bottom - top)} rx={4} fill={fill} />
            <text x={x + w / 2} y={top - 6} textAnchor="middle" fontSize="12" fontWeight="700" fill={b.kind === "down" ? STATUS.bad : b.kind === "up" ? STATUS.good : INK.ink}>{value}</text>
            <text x={x + w / 2} y={H - pad.b + 16} textAnchor="middle" fontSize="11" fill={INK.body}>
              {b.key && <tspan fill={PILLAR_COLOUR[b.key]}>■ </tspan>}{b.label}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/** Where the business stands with each funder: a scale with the BIG Score marked and a dot per funder. */
export function FunderScale({ matches, big, onPick }) {
  const scores = matches.map((m) => m.result?.adjusted).filter(Number.isFinite)
  if (!scores.length || !Number.isFinite(big)) return null
  const lo = Math.max(0, Math.floor((Math.min(...scores, big) - 5) / 5) * 5)
  const hi = Math.min(100, Math.ceil((Math.max(...scores, big) + 5) / 5) * 5)
  const pct = (v) => ((v - lo) / (hi - lo)) * 100
  const sorted = [...matches].filter((m) => Number.isFinite(m.result?.adjusted)).sort((a, b) => a.result.adjusted - b.result.adjusted)
  return (
    <div style={{ position: "relative", height: 120, margin: "6px 18px 0" }} role="group" aria-label="Your BIG Score for each funder">
      <div style={{ position: "absolute", left: 0, right: 0, top: 58, height: 8, borderRadius: 4, background: `linear-gradient(90deg, ${STATUS.badSoft}, ${STATUS.warnSoft} 45%, ${STATUS.goodSoft})` }} />
      <div style={{ position: "absolute", left: `${pct(big)}%`, top: 18, bottom: 22, width: 2, background: BRAND.birch, transform: "translateX(-1px)" }} />
      <div style={{ position: "absolute", left: `${pct(big)}%`, top: 0, transform: "translateX(-50%)", fontSize: 12, fontWeight: 700, color: BRAND.birch, whiteSpace: "nowrap" }}>Your BIG Score {fmt(big)}</div>
      {sorted.map((m, i) => (
        <button key={m.opportunityId} type="button" onClick={() => onPick?.(m)} title={`${m.funder}: ${fmt(m.result.adjusted)}`}
          aria-label={`${m.funder}: ${fmt(m.result.adjusted)}. See how it was calculated`}
          style={{ all: "unset", cursor: "pointer", position: "absolute", left: `${pct(m.result.adjusted)}%`, top: i % 2 ? 49 : 34, transform: "translateX(-50%)", display: "grid", justifyItems: "center", gap: 2 }}>
          {i % 2 ? null : <span style={{ fontSize: 11.5, fontWeight: 700, color: INK.ink }}>{fmt(m.result.adjusted)}</span>}
          <Monogram name={m.funder} size={26} />
          {i % 2 ? <span style={{ fontSize: 11.5, fontWeight: 700, color: INK.ink }}>{fmt(m.result.adjusted)}</span> : null}
        </button>
      ))}
      <div style={{ position: "absolute", left: 0, bottom: 0, fontSize: 11, color: INK.muted }}>{lo}</div>
      <div style={{ position: "absolute", right: 0, bottom: 0, fontSize: 11, color: INK.muted }}>{hi}</div>
    </div>
  )
}

/** Phones: the same picture as a ranked bar list, with the BIG Score marked on each bar. */
export function FunderBars({ matches, big, onPick }) {
  const rows = [...matches].filter((m) => Number.isFinite(m.result?.adjusted)).sort((a, b) => b.result.adjusted - a.result.adjusted)
  if (!rows.length) return null
  const lo = Math.max(0, Math.floor((Math.min(...rows.map((m) => m.result.adjusted), big) - 10) / 10) * 10)
  const pct = (v) => ((v - lo) / (100 - lo)) * 100
  return (
    <div style={{ gap: 10 }} role="group" aria-label="Your BIG Score for each funder">
      <span style={{ fontSize: 12.5, color: INK.muted }}>Line on each bar: your BIG Score, {fmt(big)}</span>
      {rows.map((m) => (
        <button key={m.opportunityId} type="button" onClick={() => onPick?.(m)} aria-label={`${m.funder}: ${fmt(m.result.adjusted)}. See how it was calculated`}
          style={{ all: "unset", cursor: "pointer", display: "grid", gridTemplateColumns: "auto 1fr auto", gap: 10, alignItems: "center", width: "100%", boxSizing: "border-box" }}>
          <Monogram name={m.funder} size={26} />
          <span style={{ position: "relative", height: 12, borderRadius: 6, background: "#EEECE7" }}>
            <span style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${pct(m.result.adjusted)}%`, borderRadius: 6, background: m.result.delta > 0.04 ? STATUS.good : m.result.delta < -0.04 ? ACCENTS.copper : INK.muted }} />
            <span style={{ position: "absolute", left: `${pct(big)}%`, top: -3, bottom: -3, width: 2, background: BRAND.birch }} />
          </span>
          <strong style={{ fontSize: 14, color: INK.ink, minWidth: 34, textAlign: "right" }}>{fmt(m.result.adjusted)}</strong>
        </button>
      ))}
    </div>
  )
}

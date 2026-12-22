"use client"

/* ════════════════════════════════════════════════════════════════════════════
   BigScoreView: the BIG Score page (brief of 14 December 2026)

   Answers five questions at a glance: how credible is my business, what is
   driving my score, what is holding it back, what should I do next, and what
   has changed. The score is the hero (16/100, a signature gauge), the five
   pillars are bars that open their full breakdown, and credibility,
   completeness and verification are shown apart.

   Nothing here calculates a pillar. Scores come from the existing pillar cards
   and the methodology (big-score-methodology.js v3.0); this file only presents
   them. Point impacts shown are the compliance rubric's own point values.
   Band names are each pillar's existing names (agreed 14 Dec); only their
   colours are calibrated, so red means a real problem and nothing else.
   ════════════════════════════════════════════════════════════════════════ */

import { useMemo } from "react"
import { COMPONENT_WEIGHTS } from "./big-score-methodology"

/** Below this, the page and a once-per-session prompt point the SME to Improve My BIG Score (agreed 14 Dec 2026). */
export const IMPROVE_PROMPT_BELOW = 75

export const K = {
  ink: "#1C1C1C", body: "#372C27", muted: "#6B6B6B", line: "#E4E4E4", paper: "#F6F5F2", white: "#FFFFFF",
  copper: "#754A2D", earth: "#9E6E3C", soft: "#F3ECE6",
  bad: "#C2352B", badSoft: "#FBE9E7", warn: "#B86E00", warnSoft: "#FFF1DC",
  info: "#2F7A8C", infoSoft: "#E3F1F4", good: "#2E7D5B", goodSoft: "#E6F3EC", best: "#1F5E43",
}

// Shared thresholds across every pillar today: 0–40, 41–60, 61–80, 81–90, 91–100.
const TONES = [
  { min: 91, colour: K.best, soft: K.goodSoft },
  { min: 81, colour: K.good, soft: K.goodSoft },
  { min: 61, colour: K.info, soft: K.infoSoft },
  { min: 41, colour: K.warn, soft: K.warnSoft },
  { min: 0, colour: K.bad, soft: K.badSoft },
]
export const toneFor = (score) => TONES.find((t) => (Number(score) || 0) >= t.min) || TONES[TONES.length - 1]

// The existing band names, per pillar, highest first (91, 81, 61, 41, 0).
const NAMES = {
  big: ["Exceptional", "Strong", "Progressing", "Foundational", "Emerging"],
  compliance: ["Fully compliant", "Highly compliant", "Mostly compliant", "Partially compliant", "Non-compliant"],
  legitimacy: ["Market leader", "Trusted brand", "Emerging force", "Building credibility", "Early stage identity"],
  leadership: ["Scaler", "Builder", "Visionary", "Survivalist", "Passenger"],
  operational: ["Highly reliable execution", "Strong operational base", "Moderate capability", "Basic capability", "Needs development"],
  fundability: ["Highly fundable", "Strong investment case", "Moderate potential", "Basic potential", "Needs development"],
}
export const bandFor = (key, score) => {
  const i = TONES.indexOf(toneFor(score))
  return { label: (NAMES[key] || NAMES.big)[i], ...TONES[i] }
}

const HEADLINES = [
  "A highly credible business, ready for major opportunities.",
  "Well positioned for funding, partnerships and growth.",
  "Solid foundations. Strengthen the gaps to unlock the rest.",
  "The building blocks are there. Close the main gaps next.",
  "Build your credibility foundation: evidence, compliance and operations first.",
]

const Icon = ({ d, size = 18, colour = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={colour} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d.map((p, i) => <path key={i} d={p} />)}
  </svg>
)
const ICONS = {
  compliance: ["M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z", "M9 12l2 2 4-4"],
  legitimacy: ["M12 2l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 15.4 6.8 18.1l1-5.8L3.5 8.2l5.9-.9L12 2z"],
  leadership: ["M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2", "M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M22 20v-2a4 4 0 0 0-3-3.9", "M16 2.1a4 4 0 0 1 0 7.8"],
  operational: ["M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"],
  fundability: ["M12 1v22", "M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"],
  check: ["M20 6L9 17l-5-5"],
  clock: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M12 6v6l4 2"],
  upload: ["M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "M17 8l-5-5-5 5", "M12 3v12"],
  alert: ["M12 9v4", "M12 17h.01", "M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"],
  arrow: ["M5 12h14", "M12 5l7 7-7 7"],
  star: ["M12 2l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 15.4 6.8 18.1l1-5.8L3.5 8.2l5.9-.9L12 2z"],
  shield: ["M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z"],
}

export const PILLARS = [
  { key: "compliance", weightKey: "compliance", name: "Compliance", question: "Is the organisation legally and regulatorily compliant?" },
  { key: "legitimacy", weightKey: "legitimacy", name: "Legitimacy", question: "Is this a credible, established and trustworthy business?" },
  { key: "leadership", weightKey: "governanceLeadership", name: "Leadership", question: "Does the organisation have the leadership to succeed?" },
  { key: "operational", weightKey: "operational", name: "Operational strength", question: "Can the organisation reliably deliver what it promises?" },
  { key: "fundability", weightKey: "capitalAppeal", name: "Capital appeal", question: "Is the organisation positioned to attract capital?" },
]

/* ─── The signature gauge ───────────────────────────────────────────────── */

export function BigGauge({ score, size = 220, muted = false, label }) {
  const v = Math.max(0, Math.min(100, Number(score) || 0))
  const tone = toneFor(v)
  const r = 84, cx = 100, cy = 100
  const start = 150, sweep = 240
  const pt = (deg) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)]
  const arc = (from, to) => {
    const [x1, y1] = pt(from), [x2, y2] = pt(to)
    return `M ${x1} ${y1} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`
  }
  const end = start + (sweep * v) / 100
  const colour = muted ? "#A9A6A0" : tone.colour
  return (
    <svg viewBox="0 0 200 178" width={size} height={size * 0.89} role="img" aria-label={label || `BIG Score ${Math.round(v)} out of 100`}>
      <path d={arc(start, start + sweep)} fill="none" stroke={K.line} strokeWidth="14" strokeLinecap="round" />
      {[40, 60, 80, 90].map((t) => {
        const [x1, y1] = pt(start + (sweep * t) / 100)
        const [x2, y2] = [cx + (r - 13) * Math.cos(((start + (sweep * t) / 100) * Math.PI) / 180), cy + (r - 13) * Math.sin(((start + (sweep * t) / 100) * Math.PI) / 180)]
        return <line key={t} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff" strokeWidth="2" />
      })}
      {v > 0 && <path d={arc(start, Math.max(start + 0.5, end))} fill="none" stroke={colour} strokeWidth="14" strokeLinecap="round" style={{ transition: "all .6s ease" }} />}
      <text x="100" y="104" textAnchor="middle" style={{ font: "700 54px Inter, system-ui, sans-serif", fill: muted ? K.muted : K.ink, letterSpacing: "-2px" }}>{Math.round(v)}</text>
      <text x="100" y="128" textAnchor="middle" style={{ font: "600 14px Inter, system-ui, sans-serif", fill: K.muted }}>/100</text>
      <text x="22" y="172" textAnchor="middle" style={{ font: "500 10px Inter, system-ui, sans-serif", fill: K.muted }}>0</text>
      <text x="178" y="172" textAnchor="middle" style={{ font: "500 10px Inter, system-ui, sans-serif", fill: K.muted }}>100</text>
    </svg>
  )
}

const Bar = ({ value, colour, height = 8 }) => (
  <div style={{ height, borderRadius: 999, background: K.paper, overflow: "hidden" }} aria-hidden="true">
    <div style={{ width: `${Math.max(1.5, Math.min(100, value || 0))}%`, height: "100%", borderRadius: 999, background: colour, transition: "width .6s ease" }} />
  </div>
)

const Card = ({ children, style }) => (
  <section style={{ background: K.white, border: `1px solid ${K.line}`, borderRadius: 16, padding: 22, minWidth: 0, ...style }}>{children}</section>
)
const H2 = ({ children, aside }) => (
  <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginBottom: 14, flexWrap: "wrap" }}>
    <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: K.ink }}>{children}</h2>
    {aside}
  </div>
)

/* ─── Evidence states (brief section 5) ─────────────────────────────────── */

const NOT_COUNTED = new Set(["expired", "rejected", "name_mismatch", "wrong_type", "incomplete"])
export function evidenceStates(assessment) {
  const docs = assessment?.documents || []
  const groups = { verified: [], awaiting: [], notCounted: [], missing: [] }
  docs.forEach((d) => {
    if (d.credit >= 1) groups.verified.push(d)
    else if (!d.present) groups.missing.push(d)
    else if (NOT_COUNTED.has(d.state)) groups.notCounted.push(d)
    else groups.awaiting.push(d)
  })
  return { ...groups, total: docs.length, provided: docs.length - groups.missing.length }
}

const linkFor = (where = "") => (/^My Documents/i.test(where) ? "/my-documents" : "/profile")
const plainLabel = (d) => d.label || d.displayName || d.docLabelResolved || d.key

/* ─── The page ──────────────────────────────────────────────────────────── */

export default function BigScoreView({
  companyName,
  bigScore,
  scores = {},
  method,
  assessment,
  history = [],
  intelligence,
  onOpenPillar,
  onOpenReviews,
  onOpenMethod,
  navigateTo = (to) => { window.location.href = to },
  readOnly = false,
}) {
  const stage = method?.stageInfo?.stage || "startup"
  const weights = COMPONENT_WEIGHTS[stage] || COMPONENT_WEIGHTS.startup
  const loaded = Number.isFinite(bigScore)
  const notAssessed = method?.status === "Not assessed"
  const provisional = method?.status === "Provisional"
  const band = bandFor("big", bigScore)
  const ev = useMemo(() => evidenceStates(assessment), [assessment])

  const points = history.filter((h) => Number.isFinite(Number(h?.score)))
  // Compare with the last recorded score that differs in time from now: if the newest entry is today's
  // score, compare with the one before it.
  const last = points.length ? Number(points[points.length - 1].score) : null
  const prev = last !== null && loaded && Math.round(last) === Math.round(bigScore)
    ? (points.length >= 2 ? Number(points[points.length - 2].score) : null)
    : last
  const change = loaded && prev !== null ? Math.round(bigScore - prev) : null

  // Actions the rubric can price exactly: compliance items, ordered by points they would add.
  const complianceWeight = (weights.compliance || 0) / 100
  const actions = (assessment?.outstanding || []).slice(0, 4).map((d) => ({
    key: d.key,
    label: plainLabel(d),
    fix: d.fix || d.where,
    to: linkFor(d.where),
    pillarPoints: Math.round(d.pointValue * 10) / 10,
    bigPoints: Math.round(d.pointValue * complianceWeight * 10) / 10,
    gate: (assessment?.gates || []).find((g) => g.key === d.key),
    present: d.present,
  }))

  const statusLine = notAssessed
    ? method?.stageInfo?.status !== "assessed"
      ? "Not assessed yet: record your organisation's stage so BIG can apply the right weights."
      : "Not assessed yet: BIG needs your registration, tax and director ID evidence first."
    : provisional
      ? "Provisional: some key documents are still being checked."
      : null

  return (
    <div className="bsv" style={{ fontFamily: "Inter, system-ui, sans-serif", color: K.ink, display: "grid", gap: 18 }}>
      <style>{`
        .bsv button { font-family: inherit; }
        .bsv button:focus-visible, .bsv a:focus-visible { outline: 3px solid ${K.info}; outline-offset: 2px; }
        .bsv-hero { display: grid; grid-template-columns: auto minmax(0,1fr) minmax(260px, 340px); gap: 26px; align-items: center; }
        .bsv-two { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 18px; align-items: start; }
        .bsv-pillar { width: 100%; display: grid; grid-template-columns: 38px minmax(0,1fr) 92px; gap: 12px; align-items: center; padding: 12px 10px; border: none; border-radius: 12px; background: none; cursor: pointer; text-align: left; transition: background .15s; }
        .bsv-pillar:hover { background: ${K.paper}; }
        @media (max-width: 1100px) { .bsv-hero { grid-template-columns: auto minmax(0,1fr); } .bsv-hero-tiles { grid-column: 1 / -1; } }
        @media (max-width: 860px) { .bsv-two { grid-template-columns: 1fr; } }
        @media (max-width: 560px) { .bsv-hero { grid-template-columns: 1fr; justify-items: center; text-align: center; } .bsv-hero-actions { justify-content: center; } .bsv-pillar { grid-template-columns: 32px minmax(0,1fr) 70px; } .bsv-q { display: none; } }
        @media (prefers-reduced-motion: reduce) { .bsv * { transition: none !important; } }
      `}</style>

      {/* Hero: the score, what it means, and the three separate readings */}
      <Card style={{ padding: "26px 28px" }}>
        <div className="bsv-hero">
          <div style={{ display: "grid", justifyItems: "center" }}>
            {loaded ? <BigGauge score={bigScore} muted={notAssessed} /> : <div style={{ width: 220, height: 196, display: "grid", placeItems: "center", color: K.muted }}>Working out your score…</div>}
            {loaded && (
              <span style={{ marginTop: -6, padding: "4px 12px", borderRadius: 999, fontSize: 13, fontWeight: 700, background: notAssessed ? K.paper : band.soft, color: notAssessed ? K.muted : band.colour }}>
                {notAssessed ? "Estimate" : band.label}{provisional ? " · Provisional" : ""}
              </span>
            )}
          </div>
          <div style={{ minWidth: 0, display: "grid", gap: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: K.muted }}>BIG Score{companyName ? ` · ${companyName}` : ""}</div>
            <h1 style={{ margin: 0, fontSize: 26, lineHeight: 1.2, fontWeight: 700, color: K.ink }}>
              {loaded ? HEADLINES[TONES.indexOf(toneFor(bigScore))] : "Your organisation's credibility"}
            </h1>
            {statusLine && (
              <div style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "8px 12px", borderRadius: 10, background: K.warnSoft, color: K.body, fontSize: 13.5 }}>
                <span style={{ color: K.warn, flexShrink: 0, marginTop: 1 }}><Icon d={ICONS.alert} size={16} /></span>
                {statusLine}
              </div>
            )}
            <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap", fontSize: 13.5, color: K.muted }}>
              {change !== null && (
                <span style={{ fontWeight: 600, color: change > 0 ? K.good : change < 0 ? K.bad : K.muted }}>
                  {change > 0 ? `▲ +${change}` : change < 0 ? `▼ ${change}` : "No change"} since last update
                </span>
              )}
              <span>Methodology v{method?.methodologyVersion || "3.0"}{method?.stageInfo?.stage ? ` · ${method.stageInfo.stage} stage weights` : ""}</span>
            </div>
            {!readOnly && loaded && bigScore < IMPROVE_PROMPT_BELOW && (
              <div style={{ fontSize: 14, color: K.body }}>
                <strong>{bigScore < 50 ? "Your score is low." : "Your score has room to grow."}</strong> Improve My BIG Score shows what to fix first, starting with the quickest wins.
              </div>
            )}
            {!readOnly && (
              <div className="bsv-hero-actions" style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
                <button type="button" onClick={() => navigateTo("/growth/improve-big-score")}
                  style={{ minHeight: 44, padding: "0 18px", borderRadius: 10, border: "none", background: K.copper, color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
                  Improve my BIG Score
                </button>
                {onOpenMethod && (
                  <button type="button" onClick={onOpenMethod}
                    style={{ minHeight: 44, padding: "0 16px", borderRadius: 10, border: `1px solid ${K.line}`, background: "#fff", color: K.body, fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
                    How it's worked out
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="bsv-hero-tiles" style={{ display: "grid", gap: 10 }}>
            <Tile title="Credibility" value={loaded ? `${Math.round(bigScore)}/100` : "…"} line="What your evidence shows about the organisation" tone={loaded && !notAssessed ? band.colour : K.muted} />
            <Tile title="Completeness" value={ev.total ? `${ev.provided} of ${ev.total}` : "…"} line="Compliance evidence provided" bar={ev.total ? (ev.provided / ev.total) * 100 : 0} tone={K.info} />
            <Tile title="Verification" value={ev.total ? `${ev.verified.length} checked` : "…"}
              line={`${ev.awaiting.length ? `${ev.awaiting.length} awaiting a check. ` : ""}Independent BIG verification: not yet`} tone={K.good} />
          </div>
        </div>
      </Card>

      {/* Pillars and BIG Intelligence side by side on wide screens */}
      <div className="bsv-two">
        <Card>
          <H2 aside={<span style={{ fontSize: 12.5, color: K.muted }}>Tap a pillar for its breakdown</span>}>Your five credibility pillars</H2>
          <div style={{ display: "grid", gap: 2 }}>
            {PILLARS.map((p) => {
              const v = scores[p.key]
              const has = Number.isFinite(v)
              const b = bandFor(p.key, v)
              return (
                <button key={p.key} type="button" className="bsv-pillar" onClick={() => onOpenPillar && onOpenPillar(p.key)} aria-label={`${p.name}: ${has ? `${Math.round(v)} out of 100, ${b.label}` : "loading"}. Open breakdown`}>
                  <span aria-hidden="true" style={{ width: 38, height: 38, borderRadius: 10, display: "grid", placeItems: "center", background: K.soft, color: K.copper }}><Icon d={ICONS[p.key]} /></span>
                  <span style={{ minWidth: 0, display: "grid", gap: 6 }}>
                    <span style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
                      <span style={{ fontWeight: 700, fontSize: 15, color: K.ink }}>{p.name}</span>
                      <span style={{ fontSize: 12, fontWeight: 600, color: has ? b.colour : K.muted }}>{has ? b.label : "Loading…"}</span>
                    </span>
                    <Bar value={has ? v : 0} colour={b.colour} />
                    <span className="bsv-q" style={{ fontSize: 12, color: K.muted }}>{p.question}{method ? ` · weight ${weights[p.weightKey]}%` : ""}</span>
                  </span>
                  <span style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    <span style={{ fontSize: 22, fontWeight: 700, color: K.ink }}>{has ? Math.round(v) : "–"}</span>
                    <span style={{ fontSize: 12, color: K.muted }}>/100</span>
                    <span style={{ display: "inline-block", marginLeft: 6, color: K.muted, verticalAlign: "middle" }}><Icon d={ICONS.arrow} size={14} /></span>
                  </span>
                </button>
              )
            })}
          </div>
        </Card>
        <div style={{ minWidth: 0 }}>{intelligence}</div>
      </div>

      {/* Evidence and the actions the rubric can price, then history */}
      <div className="bsv-two">
        <Card>
          <H2 aside={!readOnly && <button type="button" onClick={() => navigateTo("/my-documents")} style={linkBtn}>Open My Documents</button>}>What BIG can see</H2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 8, marginBottom: 16 }}>
            <StateTile n={ev.verified.length} label="Checked and counted" colour={K.good} soft={K.goodSoft} />
            <StateTile n={ev.awaiting.length} label="Provided, awaiting a check" colour={K.info} soft={K.infoSoft} />
            <StateTile n={ev.notCounted.length} label="Expired or not accepted" colour={K.bad} soft={K.badSoft} />
            <StateTile n={ev.missing.length} label="Not provided yet" colour={K.muted} soft={K.paper} />
          </div>
          {actions.length > 0 ? (
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: K.body }}>Do these first</div>
              {actions.map((a) => (
                <div key={a.key} style={{ display: "grid", gridTemplateColumns: "28px minmax(0,1fr) auto", gap: 10, alignItems: "center", padding: "10px 12px", borderRadius: 12, border: `1px solid ${K.line}` }}>
                  <span aria-hidden="true" style={{ color: a.present ? K.bad : K.muted }}><Icon d={a.present ? ICONS.alert : ICONS.upload} /></span>
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: "block", fontWeight: 600, fontSize: 14 }}>{a.label}</span>
                    <span style={{ display: "block", fontSize: 12.5, color: K.muted }}>
                      +{a.pillarPoints} Compliance points{a.bigPoints >= 0.1 ? ` (about +${a.bigPoints} BIG Score)` : ""}{a.gate ? `. Also lifts the ${a.gate.cap}-point cap` : ""}
                    </span>
                  </span>
                  {!readOnly && (
                    <button type="button" onClick={() => navigateTo(a.to)} style={{ minHeight: 36, padding: "0 12px", borderRadius: 8, border: `1px solid ${K.copper}`, background: "#fff", color: K.copper, fontWeight: 600, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap" }}>
                      {a.present ? "Fix" : "Add"}
                    </button>
                  )}
                </div>
              ))}
              <div style={{ fontSize: 12, color: K.muted }}>Points come from the Compliance scoring rules, not an estimate.</div>
            </div>
          ) : ev.total ? (
            <div style={{ fontSize: 13.5, color: K.good, fontWeight: 600 }}>All compliance evidence is in and counting.</div>
          ) : (
            <div style={{ fontSize: 13.5, color: K.muted }}>Loading your evidence…</div>
          )}
        </Card>

        <Card>
          <H2>How your score has moved</H2>
          <History points={points} />
        </Card>
      </div>

      {/* Trust and reputation, secondary */}
      <Card style={{ padding: "14px 20px", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
        <span aria-hidden="true" style={{ width: 36, height: 36, borderRadius: 10, display: "grid", placeItems: "center", background: K.soft, color: K.copper }}><Icon d={ICONS.star} /></span>
        <span style={{ flex: 1, minWidth: 200 }}>
          <span style={{ display: "block", fontWeight: 700, fontSize: 15 }}>Customer reputation</span>
          <span style={{ display: "block", fontSize: 13, color: K.muted }}>Reviews from customers who have worked with you build trust with funders and buyers.</span>
        </span>
        {onOpenReviews && <button type="button" onClick={onOpenReviews} style={linkBtn}>See reviews</button>}
      </Card>
    </div>
  )
}

const linkBtn = { border: "none", background: "none", color: K.copper, fontWeight: 700, fontSize: 13.5, cursor: "pointer", padding: "8px 0" }

const Tile = ({ title, value, line, bar, tone }) => (
  <div style={{ padding: "12px 14px", borderRadius: 12, border: `1px solid ${K.line}`, display: "grid", gap: 4 }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
      <span style={{ fontSize: 12.5, fontWeight: 600, color: K.muted }}>{title}</span>
      <span style={{ fontSize: 17, fontWeight: 700, color: tone }}>{value}</span>
    </div>
    {bar !== undefined && <Bar value={bar} colour={tone} height={6} />}
    <span style={{ fontSize: 12, color: K.muted }}>{line}</span>
  </div>
)

const StateTile = ({ n, label, colour, soft }) => (
  <div style={{ padding: "10px 12px", borderRadius: 12, background: soft, display: "grid", gap: 2 }}>
    <span style={{ fontSize: 22, fontWeight: 700, color: colour }}>{n}</span>
    <span style={{ fontSize: 12, color: K.body }}>{label}</span>
  </div>
)

function History({ points }) {
  if (points.length < 2) {
    return (
      <div style={{ display: "grid", gap: 10 }}>
        <svg viewBox="0 0 320 90" width="100%" height="90" aria-hidden="true">
          <path d="M10 70 C 80 66, 120 58, 170 50 S 260 30, 310 22" fill="none" stroke={K.line} strokeWidth="3" strokeDasharray="6 6" />
          {points.length === 1 && <circle cx="10" cy="70" r="6" fill={K.copper} />}
        </svg>
        <div style={{ fontSize: 13.5, color: K.muted }}>
          {points.length === 1 ? "Your history starts here. Each time your score changes, BIG records it, so you can show your progress to funders and buyers." : "Your score history will appear here as your score changes."}
        </div>
      </div>
    )
  }
  const W = 320, H = 120, pad = 14
  const vals = points.map((p) => Number(p.score))
  const max = Math.max(100, ...vals), min = 0
  const x = (i) => pad + (i * (W - pad * 2)) / (points.length - 1)
  const y = (v) => H - pad - ((v - min) * (H - pad * 2)) / (max - min)
  const d = vals.map((v, i) => `${i ? "L" : "M"} ${x(i)} ${y(v)}`).join(" ")
  const fmt = (t) => { try { return new Date(t).toLocaleDateString("en-ZA", { day: "numeric", month: "short" }) } catch { return "" } }
  const methodChanges = points.map((p, i) => (i > 0 && p.methodologyVersion && points[i - 1].methodologyVersion && p.methodologyVersion !== points[i - 1].methodologyVersion ? i : -1)).filter((i) => i >= 0)
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label={`Score history: ${vals.join(", ")}`}>
        {[40, 60, 80].map((g) => <line key={g} x1={pad} x2={W - pad} y1={y(g)} y2={y(g)} stroke={K.paper} strokeWidth="1.5" />)}
        <path d={`${d} L ${x(vals.length - 1)} ${H - pad} L ${x(0)} ${H - pad} Z`} fill={K.soft} opacity="0.7" />
        <path d={d} fill="none" stroke={K.copper} strokeWidth="2.5" strokeLinejoin="round" />
        {vals.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={i === vals.length - 1 ? 5 : 3.5} fill={i === vals.length - 1 ? K.copper : "#fff"} stroke={K.copper} strokeWidth="2" />)}
        {methodChanges.map((i) => <line key={`m${i}`} x1={x(i)} x2={x(i)} y1={pad} y2={H - pad} stroke={K.warn} strokeDasharray="3 3" />)}
      </svg>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, color: K.muted }}>
        <span>{fmt(points[0].timestamp)}</span><span>{fmt(points[points.length - 1].timestamp)}</span>
      </div>
      {methodChanges.length > 0 && <div style={{ marginTop: 6, fontSize: 12, color: K.warn }}>Dashed line: the scoring method changed here, not the organisation.</div>}
    </div>
  )
}

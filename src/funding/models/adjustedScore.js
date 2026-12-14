/**
 * Adjusted BIG Score (agreed with the product owner, 14 Dec 2026).
 *
 * The BIG Score is one set of five checked pillar scores, combined with BIG's published weights for the
 * company's stage (BIG Score Methodology v3.0, COMPONENT_WEIGHTS). A funder can weight the same five pillars
 * the way it judges a business. A purchase-order funder may care most about Compliance and Capital appeal,
 * for example. The adjusted score re-weights the same pillar scores; it never re-scores the business, and the
 * methodology's gate cap still applies.
 *
 * The SME sees BIG's default score on the BIG Score page, and the adjusted score against each funder it matched
 * with, with a breakdown of how it was calculated and how the funder's weights differ from BIG's.
 */
import { COMPONENT_WEIGHTS, METHODOLOGY_VERSION, roundDisplay } from "../../smses/SMSEDashboard/big-score-methodology"

/** The five pillars, in the BIG Score page's order and names. Keys are the methodology's weight keys. */
export const PILLARS = [
  { key: "compliance", label: "Compliance" },
  { key: "legitimacy", label: "Legitimacy" },
  { key: "governanceLeadership", label: "Leadership" },
  { key: "operational", label: "Operational strength" },
  { key: "capitalAppeal", label: "Capital appeal" },
]

/** BIG's published weights for a stage, in percent (they total 100). */
export const bigWeightsFor = (stage) => COMPONENT_WEIGHTS[stage] || COMPONENT_WEIGHTS.growth

/** Funder weights must cover all five pillars, each 0 to 100, totalling 100. Returns the problems, if any. */
export function checkFunderWeights(weights = {}) {
  const problems = []
  const total = PILLARS.reduce((s, p) => s + (Number(weights[p.key]) || 0), 0)
  PILLARS.forEach((p) => {
    const w = Number(weights[p.key])
    if (!Number.isFinite(w) || w < 0 || w > 100) problems.push(`${p.label} needs a weight from 0 to 100.`)
  })
  if (Math.abs(total - 100) > 0.01) problems.push(`The weights add up to ${roundDisplay(total)}%. They must add up to 100%.`)
  return problems
}

/**
 * Funder weights come from one record: the funder's own profile in the funder dashboard
 * (MyuniversalProfiles/{funderId}, formData.investmentRequirements.weights), decided 14 Dec 2026.
 * That record uses the BIG Score's evaluation keys (fundability for Capital appeal). Any pillar may be 0%,
 * and the five must add up to 100%. Returns null when the funder hasn't set valid weights, in which case
 * the funder sees the business with BIG's own weights.
 */
export function funderWeightsFromProfile(investmentRequirements) {
  const w = investmentRequirements?.weights
  if (!w || typeof w !== "object") return null
  const out = {
    compliance: Number(w.compliance), legitimacy: Number(w.legitimacy),
    governanceLeadership: Number(w.governanceLeadership ?? w.leadership),
    operational: Number(w.operational), capitalAppeal: Number(w.capitalAppeal ?? w.fundability),
  }
  return checkFunderWeights(out).length ? null : out
}

/**
 * @param scores        pillar scores 0 to 100 from the BIG Score (methodology keys)
 * @param stage         the company's assessed stage ("startup", "growth", ...)
 * @param funderWeights the funder's weights in percent, same keys, totalling 100
 * @param gateCap       the BIG Score's universal gate cap (100 when no gate failed)
 */
export function adjustedBigScore({ scores, stage, funderWeights, gateCap = 100 }) {
  const big = bigWeightsFor(stage)
  const missing = PILLARS.filter((p) => !Number.isFinite(scores?.[p.key]))
  if (missing.length) return { status: "Not assessed", missing: missing.map((p) => p.label) }
  const problems = checkFunderWeights(funderWeights)
  if (problems.length) return { status: "Invalid weights", problems }

  const rows = PILLARS.map((p) => {
    const score = scores[p.key]
    const bigW = big[p.key]
    const funderW = Number(funderWeights[p.key])
    const bigPts = (score * bigW) / 100
    const funderPts = (score * funderW) / 100
    return { key: p.key, label: p.label, score, bigW, funderW, weightChange: funderW - bigW, bigPts, funderPts, pointsChange: funderPts - bigPts }
  })
  const bigPre = rows.reduce((s, r) => s + r.bigPts, 0)
  const funderPre = rows.reduce((s, r) => s + r.funderPts, 0)
  const bigScore = roundDisplay(Math.min(bigPre, gateCap))
  const adjusted = roundDisplay(Math.min(funderPre, gateCap))
  // What each pillar did to the difference. Both weight sets total 100, so the difference is the sum of
  // (weight change × how far the pillar score sits from the business's average pillar score).
  const avg = rows.reduce((t, r) => t + r.score, 0) / rows.length
  rows.forEach((r) => { r.impact = (r.weightChange * (r.score - avg)) / 100; r.aboveAverage = r.score >= avg })
  const drivers = [...rows].filter((r) => Math.abs(r.impact) >= 0.05).sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact)).slice(0, 2)
  return {
    status: "assessed",
    methodologyVersion: METHODOLOGY_VERSION,
    stage,
    rows,
    bigScore,
    adjusted,
    delta: roundDisplay(adjusted - bigScore),
    capped: funderPre > gateCap || bigPre > gateCap,
    gateCap,
    drivers,
    valuesMore: rows.filter((r) => r.weightChange > 0).sort((a, b) => b.weightChange - a.weightChange),
    valuesLess: rows.filter((r) => r.weightChange < 0).sort((a, b) => a.weightChange - b.weightChange),
  }
}

const list = (rows) => rows.map((r) => r.label).join(" and ")

/** Plain sentences: what the funder values more and less, and which of the business's scores moved the result most. */
export function explainDelta(result, funder = "This funder") {
  if (result?.status !== "assessed") return ""
  const more = result.valuesMore.slice(0, 2)
  const less = result.valuesLess.slice(0, 2)
  if (!more.length && !less.length) return `${funder} weights the pillars the same way BIG does, so your score is the same.`
  const values = `${funder} puts more weight on ${list(more) || "no pillar"}${less.length ? `, and less on ${list(less)}` : ""}.`
  const d = result.drivers[0]
  if (!d) return values
  const strong = d.aboveAverage
  const name = `${d.label} (you score ${Math.round(d.score)})`
  const why = d.weightChange > 0
    ? (strong ? `They weight ${name} more, and it's one of your stronger pillars, so your score goes up.` : `They weight ${name} more, and it's one of your weaker pillars, so your score goes down.`)
    : (strong ? `They weight ${name} less, though it's one of your stronger pillars, so your score goes down.` : `They weight ${name} less, and it's one of your weaker pillars, so your score goes up.`)
  return `${values} ${why}`
}

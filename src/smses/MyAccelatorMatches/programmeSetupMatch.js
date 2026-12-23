/* Matching SMEs/NGOs to the programmes a catalyst defines in its Programme Setup Workspace
   (`formData.programmeSetup.programmes`, product owner, 23 Dec 2026). Each programme is scored on its own
   life stages, area, sector and support offerings. Criteria a programme doesn't define are left out of the
   score rather than counted as misses, so the percentage is the share of the programme's own criteria met. */

import { INDUSTRY_SECTORS_CATALYST, PROGRAMME_TYPES } from "../../catalyst/CatalystUniversalProfile/catalystTaxonomy"

// Catalyst life stages (Idea … Scaling) against the operating stage SMEs/NGOs give (Startup … Mature).
const LIFECYCLE_FIT = {
  idea: ["startup"],
  prototype_pre_launch: ["startup"],
  early_trading: ["startup", "growth"],
  established: ["growth", "mature", "turnaround"],
  scaling: ["scaling", "growth"],
}
const LIFECYCLE_LABEL = {
  idea: "Idea stage", prototype_pre_launch: "Prototype / pre-launch", early_trading: "Early trading",
  established: "Established", scaling: "Scaling",
}

const CLOSED_INTAKES = ["closed", "not_recruiting"]

const low = (v) => String(v || "").toLowerCase().trim()
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []).filter(Boolean)
const words = (v) =>
  list(v).flatMap((x) => String(x).toLowerCase().replace(/\(.*?\)/g, " ").split(/[^a-z]+/)).filter((w) => w.length > 3 && !STOP.has(w))
const STOP = new Set(["and", "services", "service", "support", "sector", "other", "general", "industry", "industries", "development"])

const sectorLabel = (v) => INDUSTRY_SECTORS_CATALYST.find((s) => s.value === v)?.label || v

/** True when a Programme Setup programme should be listed at all (archived ones are not). */
export const isLiveSetupProgramme = (p) => !!p && p.status !== "archived"

/** Hidden like a closed programme: intake closed or not recruiting, or a fixed window that has closed. */
export function setupIntakeClosed(p, today = new Date()) {
  if (CLOSED_INTAKES.includes(p?.intakeStatus)) return true
  const ab = p?.applicationBrief || {}
  if (ab.applicationWindow === "fixed_window" && ab.closingDate) {
    const d = new Date(ab.closingDate)
    if (!Number.isNaN(d.getTime())) { d.setHours(23, 59, 59, 999); return d < today }
  }
  return false
}

export const setupNotOpenYet = (p) => p?.intakeStatus === "upcoming"

export const setupDeadline = (p) => {
  const ab = p?.applicationBrief || {}
  if (setupNotOpenYet(p)) return "Not open yet"
  if (ab.applicationWindow === "fixed_window" && ab.closingDate) return ab.closingDate
  return "Rolling"
}

export const setupTypeLabel = (p) => PROGRAMME_TYPES.find((t) => t.id === p?.programmeType)?.label || p?.programmeType || "-"

/** { score, breakdown } in the same breakdown shape as the older matcher, with only the criteria this programme sets. */
export function scoreSetupProgramme(sme = {}, p = {}) {
  const eo = sme.entityOverview || {}
  const mp = p.matchingPreferences || {}
  const breakdown = {}
  let met = 0, used = 0, hardMiss = false
  const add = (key, ok, smeValue, accelValue, extra = {}) => {
    used += 1; if (ok) met += 1
    breakdown[key] = { score: ok ? 1 : 0, maxScore: 1, matched: !!ok, details: { smeValue: smeValue || "Not given", accelValue }, ...extra }
  }

  // 1. Life stage, unless the catalyst marked it not relevant or something it helps achieve
  const stages = list(mp.acceptedLifecycleStages)
  const rule = mp.lifecycleStageRule || "must_meet"
  if (stages.length && !["not_relevant", "we_help_achieve"].includes(rule)) {
    const mine = low(eo.operationStage)
    const ok = !!mine && stages.some((s) => (LIFECYCLE_FIT[s] || []).includes(mine))
    if (!ok && rule === "must_meet") hardMiss = true
    add("fundingStage", ok, eo.operationStage, stages.map((s) => LIFECYCLE_LABEL[s] || s).join(", ") + (rule === "must_meet" ? " (required)" : ""))
  }

  // 2. Area
  const scope = mp.geographicScope
  if (scope) {
    const prov = low(eo.province).replace(/[^a-z]/g, "")
    const target = list(mp.targetProvince).map((x) => low(x).replace(/[^a-z]/g, ""))
    const inSA = !!prov || /south\s*africa/.test(low(eo.location))
    let ok = true
    if (scope === "national") ok = inSA
    else if (scope === "provincial" || scope === "local") ok = target.length ? target.includes(prov) : inSA
    const where = scope === "pan_african" ? "Across Africa" : scope === "national" ? "South Africa" : (list(mp.targetProvince).join(", ") || scope)
    add("geographicFit", ok, eo.province || eo.location, where)
  }

  // 3. Sector (an empty list means any sector)
  const sectors = list(mp.sectorFocus)
  if (sectors.length) {
    const mineW = new Set(words([eo.economicSectors, eo.industrySector, eo.focusAreas].flat()))
    const theirs = sectors.map(sectorLabel)
    const ok = words([...theirs, ...sectors]).some((w) => mineW.has(w))
    add("sectorMatch", ok, list([eo.economicSectors, eo.focusAreas].flat()).join(", "), theirs.join(", "))
  }

  // 4. Support offered against the support asked for
  const offers = list(mp.supportOfferings)
  if (offers.length) {
    const uf = sme.useOfFunds || {}
    const asked = list([uf.additionalSupportFocus, uf.additionalSupportFocusSubtype].flat())
    const offerText = offers.map((o) => o.subtypeLabel || o.cLabel).filter(Boolean)
    const ok = asked.length > 0 && words(offerText.concat(offers.map((o) => o.cLabel))).some((w) => new Set(words(asked)).has(w))
    add("supportMatch", ok, asked.join(", "), offerText.join(", "))
  }

  let score = used ? Math.round((met / used) * 100) : 0
  if (hardMiss) score = Math.min(score, 40)
  return { score, breakdown }
}

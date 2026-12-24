/* Matching SMEs/NGOs to the programmes a catalyst defines in its Programme Setup Workspace
   (`formData.programmeSetup.programmes`, product owner, 23 Dec 2026). Each programme is scored on its own
   life stages, area, sector and support offerings. Criteria a programme doesn't define are left out of the
   score rather than counted as misses, so the percentage is the share of the programme's own criteria met. */

import { INDUSTRY_SECTORS_CATALYST, PROGRAMME_TYPES } from "../../catalyst/CatalystUniversalProfile/catalystTaxonomy"

// Catalyst life stages (Idea … Scaling) against the operating stage SMEs give (Startup … Mature) and NGOs
// give (Establishing … Dormant). A stage with the same name also counts.
const LIFECYCLE_FIT = {
  idea: ["startup", "establishing", "idea stage", "idea"],
  prototype_pre_launch: ["startup", "establishing", "pilot delivery"],
  early_trading: ["startup", "growth", "pilot delivery", "early trading"],
  established: ["growth", "mature", "turnaround", "established", "restructuring"],
  scaling: ["scaling", "growth", "expanding"],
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

/** True when the programme sets at least one thing to match on. */
export function hasMatchingCriteria(p) {
  const mp = p?.matchingPreferences || {}
  const stagesUsed = list(mp.acceptedLifecycleStages).length > 0 && !["not_relevant", "we_help_achieve"].includes(mp.lifecycleStageRule || "must_meet")
  return stagesUsed || !!mp.geographicScope || list(mp.sectorFocus).length > 0 || list(mp.supportOfferings).length > 0
}

/** Why SMEs/NGOs can't see a programme, or null when they can (23 Dec 2026: only published programmes with criteria). */
export function setupHiddenReason(p) {
  if (!p) return "missing"
  if (p.status === "archived") return "archived"
  if (p.status !== "published") return "draft"
  if (!hasMatchingCriteria(p)) return "no_criteria"
  return null
}

/** True when SMEs/NGOs should see the programme. */
export const isLiveSetupProgramme = (p) => setupHiddenReason(p) === null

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

/** Short type for table cells: "Supplier Development (SD)" becomes "Supplier Development". */
export const setupTypeShort = (p) => setupTypeLabel(p).replace(/\s*\([^)]*\)\s*$/, "") || "-"

/** Tags for the Support Offered column: the 5Cs areas the programme covers (Credibility, Capacity …). */
export const setupSupportAreas = (p) =>
  [...new Set(list(p?.matchingPreferences?.supportOfferings).map((o) => o?.cLabel).filter(Boolean))]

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
    const ok = !!mine && stages.some((s) => (LIFECYCLE_FIT[s] || []).includes(mine) || low(LIFECYCLE_LABEL[s]) === mine)
    if (!ok && rule === "must_meet") hardMiss = true
    add("fundingStage", ok, eo.operationStage, stages.map((s) => LIFECYCLE_LABEL[s] || s).join(", ") + (rule === "must_meet" ? " (required)" : ""))
  }

  // 2. Area
  const scope = mp.geographicScope
  if (scope) {
    const squash = (x) => low(x).replace(/[^a-z]/g, "")
    // The profile stores operatingCountries and operatingProvinces; older profiles a single province or location.
    const provs = list([eo.operatingProvinces, eo.province].flat()).map(squash)
    const countries = list([eo.operatingCountries, eo.location].flat()).map(low)
    const target = list(mp.targetProvince).map(squash)
    const inSA = provs.length > 0 || countries.some((c) => /south\s*africa/.test(c))
    // Members register on BIG as South African organisations, so a national programme accepts anyone
    // who hasn't said they operate only outside South Africa (product owner, 23 Dec 2026).
    const nothingGiven = provs.length === 0 && countries.length === 0
    let ok = true
    if (scope === "national") ok = inSA || nothingGiven
    else if (scope === "provincial" || scope === "local") ok = target.length ? target.some((t) => provs.includes(t)) : inSA
    const where = scope === "pan_african" ? "Across Africa" : scope === "national" ? "South Africa" : (list(mp.targetProvince).join(", ") || scope)
    const given = list([eo.operatingProvinces, eo.province].flat()).join(", ") || list([eo.operatingCountries, eo.location].flat()).join(", ")
    add("geographicFit", ok, given || (scope === "national" ? "South Africa (no provinces given)" : ""), where)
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

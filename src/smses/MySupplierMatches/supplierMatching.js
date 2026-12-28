"use client"

/* ════════════════════════════════════════════════════════════════════════════
   supplierMatching.js

   Everything score-related for supplier matches: the structured (primary)
   score, the preference-only score, the AI (secondary) score runner, and the
   eligibility rules that decide which supplier profiles are worth sending to
   the model.

   This used to live inside supplier-table.jsx, which is why that file was
   ~2,600 lines and nobody wanted to touch it. supplier-table re-exports
   everything here, so existing imports like

     import { calculateEnhancedMatchScore } from "./supplier-table"

   keep working unchanged.
   ════════════════════════════════════════════════════════════════════════ */

import { turnoverForMatching, turnoverText } from "../../utils/turnoverForMatching"
import { doc, setDoc, serverTimestamp } from "firebase/firestore"
import { getFunctions, httpsCallable } from "firebase/functions"
import { db } from "../../firebaseConfig"
import { expandSearchTerms } from "../../utils/synonyms"
import { keepAiResults } from "../hooks/aiMatchSessionCache"
import { getLeafById, canonicalLeafId, legacyOfferings, suggestOfferings } from "../UniversalProfile/taxonomyData"

export const AI_SUPPLIER_ANALYSIS_LIMIT = 100

/* ─── Weights ───────────────────────────────────────────────────────────── */

/* Weights agreed in the Products and services review (14 Dec 2026): what they offer 50%, where and how
   they deliver 15%, the buyer's preferences 15%, budget 10%, trust 10%. */
export const ENHANCED_MATCHING_CRITERIA = {
  CATEGORY_MATCH: { weight: 0.5, description: "Offers what you need" },
  LOCATION: { weight: 0.08, description: "Works where you need it" },
  DELIVERY_MODE: { weight: 0.07, description: "Delivers the way you want" },
  BBBEE_LEVEL: { weight: 0.07, description: "B-BBEE level" },
  OWNERSHIP_PREFS: { weight: 0.05, description: "Ownership" },
  EXPERIENCE: { weight: 0.03, description: "Sector experience" },
  BUDGET_RANGE: { weight: 0.1, description: "Fits your budget" },
  RATING: { weight: 0.05, description: "Trust: reviews, BIG Score and verified documents" },
  URGENCY_LEAD_TIME: { weight: 0.05, description: "Can meet your timing" },
}

/** Matches below this are hidden until the buyer chooses "Show weaker matches". */
export const MATCH_THRESHOLD = 40

/** Requirements a buyer can mark as a must-have. Anything not marked is a preference. */
export const MUST_HAVE_KEYS = {
  location: { label: "Location", criterion: "locationMatch" },
  deliveryModes: { label: "Delivery mode", criterion: "deliveryMatch" },
  bbeeLevel: { label: "B-BBEE level", criterion: "bbbeeMatch" },
  ownershipPrefs: { label: "Ownership", criterion: "ownershipMatch" },
  budget: { label: "Budget", criterion: "budgetMatch" },
}

export const PREFERENCE_WEIGHTS = {
  BBBEE_LEVEL: { weight: 0.15, label: "B-BBEE Level Compliance" },
  LOCATION: { weight: 0.15, label: "Geographic Location Match" },
  DELIVERY_MODE: { weight: 0.15, label: "Delivery Mode Compatibility" },
  BUDGET_RANGE: { weight: 0.2, label: "Budget Fit" },
  OWNERSHIP_PREFS: { weight: 0.1, label: "Ownership Preferences Match" },
  RATING: { weight: 0.1, label: "Supplier Rating" },
  EXPERIENCE: { weight: 0.1, label: "Sector Experience" },
  URGENCY_LEAD_TIME: { weight: 0.05, label: "Urgency & Lead Time" },
}

/* ─── Small helpers ─────────────────────────────────────────────────────── */

const toArr = (v) => (Array.isArray(v) ? v : v ? [v] : [])

const word = (v) => (typeof v === "string" ? v.trim() : "")
/** Some older profiles keep a list of categories inside the group. */
const within = (c) => toArr(c?.categories).map((x) => word(x) || word(x?.name)).filter(Boolean)
/** What a supplier lists, in its own words. A group with no name counts as the products or services inside it (SME-34). */
const offerNames = (ps = {}) =>
  [...toArr(ps?.productCategories), ...toArr(ps?.serviceCategories), ...toArr(ps?.categories)].flatMap((c) => {
    const own = word(c) || word(c?.name) || word(c?.category)
    if (own) return [own]
    const inside = [...toArr(c?.products), ...toArr(c?.services)].map((x) => word(x) || word(x?.name)).filter(Boolean)
    return inside.length ? inside : within(c)
  })
/** The title of one group on a company's details. */
export const groupTitle = (c) => word(c) || word(c?.name) || word(c?.category) || within(c).join(", ")

export const getFirstCategory = (productsServices) => offerNames(productsServices)[0] || "Not specified"

export const countCategories = (productsServices) => offerNames(productsServices).length

export function extractSupplierDescriptiveText(supplier) {
  let text = ""

  toArr(supplier?.productsServices?.productCategories).forEach((category) => {
    if (typeof category === "string") {
      text += ` ${category} `
      return
    }
    text += ` ${category?.name || ""} ${within(category).join(" ")} `
    toArr(category?.products).forEach((product) => {
      text += ` ${product?.name || ""} ${product?.description || ""} `
    })
  })

  toArr(supplier?.productsServices?.serviceCategories).forEach((category) => {
    if (typeof category === "string") {
      text += ` ${category} `
      return
    }
    text += ` ${category?.name || ""} ${within(category).join(" ")} `
    toArr(category?.services).forEach((service) => {
      text += ` ${service?.name || ""} ${service?.description || ""} `
    })
  })

  text += ` ${supplier?.productsServices?.targetMarket || ""} `

  // Profiles built since the master list (Dec 2026) describe themselves as offerings.
  toArr(supplier?.productsServices?.offerings).forEach((o) => {
    const leaf = o?.taxonomyLeafId ? getLeafById(o.taxonomyLeafId) : null
    text += ` ${o?.name || ""} ${o?.description || ""} ${o?.breadcrumb || ""} ${leaf?.category || ""} ${o?.customCategoryRequest || ""} `
  })

  return text.toLowerCase().trim()
}

/** The master-list offerings a supplier has chosen, as today's ids. */
export function supplierOfferingIds(supplier) {
  return [...new Set(toArr(supplier?.productsServices?.offerings).map((o) => canonicalLeafId(o?.taxonomyLeafId)).filter(Boolean))]
}

/** The offerings a request asks for: chosen from the master list, or worked out from an old request's categories. */
export function requestOfferingIds(application) {
  const chosen = toArr(application?.requestOverview?.offerings).map((id) => canonicalLeafId(typeof id === "string" ? id : id?.id)).filter(Boolean)
  if (chosen.length) return [...new Set(chosen)]
  // Older requests: read the description first (it says what they actually need), then the old categories.
  const described = suggestOfferings(`${application?.requestOverview?.purpose || ""} ${application?.requestOverview?.keywords || ""}`, { limit: 2 }).map((l) => l.id)
  if (described.length) return described
  return legacyOfferings(toArr(application?.requestOverview?.categories || application?.productsServices?.categories))
}

/* ─── Ownership ─────────────────────────────────────────────────────────── */

export function calculateOwnershipPercentages(ownershipManagement = {}) {
  // Another company's summary holds the totals only, never the people.
  if (ownershipManagement.totals) return { ...ownershipManagement.totals, totalShares: 100 }
  const result = {
    blackOwnership: 0,
    womenOwnership: 0,
    youthOwnership: 0,
    disabilityOwnership: 0,
    totalShares: 0,
  }

  toArr(ownershipManagement.shareholders).forEach((shareholder) => {
    const shareholding = Number.parseInt(shareholder?.shareholding || "0", 10) || 0
    result.totalShares += shareholding

    if ((shareholder?.race || "").toLowerCase() === "black") result.blackOwnership += shareholding
    if ((shareholder?.gender || "").toLowerCase() === "female") result.womenOwnership += shareholding
    if (shareholder?.isYouth === true) result.youthOwnership += shareholding
    if (shareholder?.isDisabled === true) result.disabilityOwnership += shareholding
  })

  if (result.totalShares > 0) {
    result.blackOwnership = (result.blackOwnership / result.totalShares) * 100
    result.womenOwnership = (result.womenOwnership / result.totalShares) * 100
    result.youthOwnership = (result.youthOwnership / result.totalShares) * 100
    result.disabilityOwnership = (result.disabilityOwnership / result.totalShares) * 100
  }

  return result
}

/* ─── Individual criteria (all return 0–1) ──────────────────────────────── */

function calculateTextCategoryMatch(application, supplier) {
  const appCategories = (
    application?.productsServices?.categories ||
    application?.requestOverview?.categories ||
    application?.productsServices?.productCategories ||
    []
  )
    .map((c) => (typeof c === "string" ? c : c?.name || "").toLowerCase().trim())
    .filter(Boolean)

  const appKeywords = (application?.requestOverview?.keywords || "").toLowerCase()
  const appPurpose = (application?.requestOverview?.purpose || "").toLowerCase()

  const supplierText = extractSupplierDescriptiveText(supplier)

  if (!supplierText) return { score: 0, matches: [], unmatched: appCategories, keywordMatches: [] }
  if (appCategories.length === 0 && !appKeywords && !appPurpose) {
    return { score: 0, matches: [], unmatched: [], keywordMatches: [] }
  }

  const matchedCategories = []
  const unmatchedCategories = []

  appCategories.forEach((appCat) => {
    const expanded = expandSearchTerms([appCat])
    if (expanded.some((term) => supplierText.includes(term))) matchedCategories.push(appCat)
    else unmatchedCategories.push(appCat)
  })

  const categoryScore = appCategories.length > 0 ? matchedCategories.length / appCategories.length : 0

  let keywordScore = 0
  const matchedKeywords = []
  if (appKeywords || appPurpose) {
    const words = `${appKeywords} ${appPurpose}`.split(/\s+/).filter((w) => w.length > 3)
    let hits = 0
    words.forEach((word) => {
      if (expandSearchTerms([word]).some((term) => supplierText.includes(term))) {
        hits += 1
        matchedKeywords.push(word)
      }
    })
    keywordScore = words.length > 0 ? hits / words.length : 0
  }

  const finalScore = appCategories.length > 0 ? categoryScore * 0.7 + keywordScore * 0.3 : keywordScore

  return {
    score: Math.min(finalScore, 1),
    matches: matchedCategories,
    unmatched: unmatchedCategories,
    keywordMatches: matchedKeywords,
  }
}

/* Everyday words that are also search words on one offering ("testing" on Electrical maintenance). They help a buyer find the
   offering, but in a supplier's own text they prove nothing: "Soil testing kits" isn't electrical work (28 Dec 2026). */
const EVERYDAY_WORDS = new Set(`accounts advisory alignment app audits books cat charging civil clinical collection commercial concentration
  controls cover domain events execution eye finance fleet foot functions general get governance grading hand head hearing industrial
  initiation inspection installation lighting loading medical mining operations power print process recovery rehabilitation repair roads
  screening servicing strategy structures testing training wellness`.split(/\s+/))

/* What the supplier offers against what the buyer asked for. A request names offerings from the master list
   (old requests are mapped from their categories). Per offering: the same offering scores 1; the offering's
   name or aliases in the supplier's own words 0.7; the same area 0.3. The best offering counts most, so a
   buyer asking for two things still sees a strong match from a supplier who does one of them well.
   A supplier that chose from the master list has said what it sells, so one loose word in a description ("sensors", "engineering")
   proves nothing: a single word counts only in the names it chose, a phrase ("conveyor maintenance") anywhere (28 Dec 2026). */
function chosenNames(supplier) {
  const offers = toArr(supplier?.productsServices?.offerings)
  if (!supplierOfferingIds(supplier).length) return null
  return ` ${offers.map((o) => getLeafById(canonicalLeafId(o?.taxonomyLeafId))?.category || `${o?.name || ""} ${o?.customCategoryRequest || ""}`).join(" ; ").toLowerCase()} `
}
export function calculateCategoryMatch(application, supplier) {
  const wanted = requestOfferingIds(application).map(getLeafById).filter(Boolean)
  if (!wanted.length) return calculateTextCategoryMatch(application, supplier)

  const theirs = supplierOfferingIds(supplier)
  const theirLeaves = theirs.map(getLeafById).filter(Boolean)
  const text = ` ${extractSupplierDescriptiveText(supplier)} `
  const names = chosenNames(supplier)
  const said = (term) => term.length > 2 && new RegExp(`(^|[^a-z0-9])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(e?s)?([^a-z0-9]|$)`).test(names && !/[^a-z0-9]/.test(term.trim()) ? names : text)

  const matches = []
  const unmatched = []
  const per = wanted.map((leaf) => {
    let fit = 0
    if (theirs.includes(leaf.id)) fit = 1
    else if ((leaf.ownTerms || [leaf.category.toLowerCase()]).some((t) => !EVERYDAY_WORDS.has(t) && said(t))) fit = 0.7
    else if (theirLeaves.some((l) => l.domain === leaf.domain)) fit = 0.3
    if (fit >= 0.7) matches.push(leaf.category)
    else unmatched.push(leaf.category)
    return fit
  })
  const best = Math.max(...per)
  const mean = per.reduce((a, b) => a + b, 0) / per.length
  let score = best * 0.7 + mean * 0.3

  // Description words add a little, never more than the offering itself.
  const words = `${application?.requestOverview?.keywords || ""} ${application?.requestOverview?.purpose || ""}`
    .toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3)
  const keywordMatches = [...new Set(words.filter((w) => text.includes(w)))]
  if (words.length && score > 0) score = Math.min(1, score + 0.1 * (keywordMatches.length / new Set(words).size))

  return { score, matches, unmatched, keywordMatches, offeringFit: per }
}

/**
 * Where a supplier says it works, in plain lower case, from every place the profile asks. `everywhere` when it covers the whole
 * country. A supplier whose only answer is that it is in South Africa hasn't said where it works, so `places` is empty.
 */
export function supplierPlaces(supplier) {
  const e = supplier?.entityOverview || {}
  const ps = supplier?.productsServices || {}
  const plain = (...answers) => answers.flatMap(toArr).filter((x) => typeof x === "string" && x.trim()).map((x) => x.toLowerCase().replace(/[_-]/g, " ").replace(/\s+/g, " ").trim())
  const serves = plain(e.operatingProvinces, e.regionCovered, e.serviceArea, ps.serviceAreas, ps.deliveryAreas)
  const all = [...plain(e.location, e.province, e.country), ...serves]
  return {
    places: [...new Set(all.filter((p) => !/^(republic of )?south africa$/.test(p)))],
    everywhere: serves.includes("south africa") || all.some((p) => /\bnational|countrywide|all provinces|anywhere|africa wide|sadc/.test(p)),
    inSouthAfrica: all.some((p) => SA_PLACES.some((x) => p.includes(x))),
  }
}

export function calculateLocationMatch(application, supplier) {
  const appLocation =
    application?.matchingPreferences?.location || application?.requestOverview?.location || ""
  if (!appLocation) return 1
  const { places, everywhere, inSouthAfrica } = supplierPlaces(supplier)
  const want = appLocation.toLowerCase().replace(/[_-]/g, " ").replace(/\s+/g, " ").trim()
  if (everywhere || places.some((p) => p.includes(want) || want.includes(p))) return 1
  if (want === "south africa" && inSouthAfrica) return 1
  return places.length ? 0 : 0.5
}

const SA_PLACES = ["gauteng", "limpopo", "mpumalanga", "kwazulu", "kzn", "western cape", "eastern cape", "northern cape", "north west", "free state", "johannesburg", "pretoria", "durban", "cape town", "polokwane", "rustenburg", "kimberley", "mbombela", "nelspruit", "bloemfontein", "gqeberha", "sandton", "centurion", "midrand", "witbank", "emalahleni", "middelburg", "secunda", "south africa"]

export function calculateDeliveryMatch(application, supplier) {
  const appModes =
    application?.matchingPreferences?.deliveryModes || application?.requestOverview?.deliveryModes || []
  if (!appModes.length) return 1
  const supplierModes = supplier?.productsServices?.deliveryModes || []
  if (!supplierModes.length) return 0.5
  if (appModes.includes("Hybrid") || supplierModes.includes("Hybrid")) return 1
  return appModes.some((m) => supplierModes.includes(m)) ? 1 : 0
}

/** "R 1,000,000" → 1000000. Handles numbers as well as formatted strings. */
export function parseBudgetValue(formattedValue) {
  if (formattedValue === null || formattedValue === undefined) return 0
  const numeric = String(formattedValue).replace(/[^\d.]/g, "")
  return Number.parseFloat(numeric) || 0
}

export function calculateBudgetMatch(application, supplier) {
  const minRaw = application?.matchingPreferences?.minBudget || application?.requestOverview?.minBudget || ""
  const maxRaw = application?.matchingPreferences?.maxBudget || application?.requestOverview?.maxBudget || ""
  if (!minRaw && !maxRaw) return 1

  const appMin = parseBudgetValue(minRaw)
  const appMax = parseBudgetValue(maxRaw) || Number.POSITIVE_INFINITY
  // Suppliers rarely publish prices, so this asks whether the job suits the supplier's size: a supplier
  // whose yearly turnover is at least the low end of the budget can take it on. Unknown scores half.
  void appMax
  const revenue = turnoverForMatching(supplier)
  if (revenue === 0) return 0.5
  return revenue >= appMin ? 1 : 0.5
}

export function calculateBBBEEEMatch(application, supplier) {
  const pref = application?.matchingPreferences?.bbeeLevel || ""
  if (!pref || pref === "None" || pref === "Any") return 1

  const appLevel = Number.parseInt(pref.replace(/\D/g, "") || "0", 10) || 0
  if (appLevel === 0) return 1

  const supplierLevel =
    Number.parseInt((supplier?.legalCompliance?.bbbeeLevel || "").replace(/\D/g, "") || "0", 10) || 0
  if (supplierLevel === 0) return 0

  // Lower level number is better — Level 1 beats Level 4.
  return supplierLevel <= appLevel ? 1 : 0
}

export function calculateOwnershipMatch(application, supplier) {
  const prefs = toArr(application?.matchingPreferences?.ownershipPrefs).filter((p) => p && p !== "None")
  if (!prefs.length) return 1

  const own = calculateOwnershipPercentages(supplier?.ownershipManagement || {})

  return prefs.some((pref) => {
    const p = pref.toLowerCase().trim()
    if ((p.includes("black-owned") || p.includes("black owned")) && own.blackOwnership >= 51) return true
    if ((p.includes("women-owned") || p.includes("women owned")) && own.womenOwnership >= 30) return true
    if ((p.includes("youth-owned") || p.includes("youth owned")) && own.youthOwnership >= 25) return true
    if ((p.includes("disability") || p.includes("disabled")) && own.disabilityOwnership >= 5) return true
    return false
  })
    ? 1
    : 0
}

export function calculateRatingMatch(supplier, ratingsData) {
  const info = ratingsData?.[supplier?.id] || { average: 0, count: 0 }
  if (info.count > 0) return (info.average || 0) / 5
  // No reviews yet: trust comes from the BIG Score and verified documents.
  const big = Number(supplier?.bigScore ?? supplier?.scores?.bigScore)
  const verified = supplier?.legalCompliance?.verified === true || supplier?.verified === true
  const fromScore = Number.isFinite(big) && big > 0 ? Math.min(1, big / 100) : 0.4
  return Math.min(1, fromScore + (verified ? 0.2 : 0))
}

/* Sector experience and lead time have no structured field on either side yet.
   The old version hard-coded both to 0.5, which handed every supplier a free
   5% regardless of the request — the same free-points bug the advisor table
   had on compensation. They now behave like every other criterion: no stated
   preference scores full, a stated preference we cannot yet evaluate scores
   half, and the reason is shown in the breakdown. */
export function calculateExperienceMatch(application) {
  return application?.matchingPreferences?.sectorExperience ? 0.5 : 1
}

export function calculateUrgencyMatch(application, supplier) {
  const required = application?.applicationOverview?.urgency || application?.requestOverview?.urgency || ""
  if (!required) return 1
  const offered = supplier?.productsServices?.leadTime || supplier?.applicationOverview?.urgency || ""
  return offered ? 0.5 : 0
}

/* ─── Category relevance ────────────────────────────────────────────────── */

/* Category fit is what makes a supplier relevant at all. Every other criterion scores full when the request
   sets no preference, so on its own the category's 40% weight let a supplier in the wrong category reach
   about 55%. The whole score is now scaled by category fit: no category or keyword match keeps 30% of the
   score, and the factor rises to the full score once category fit reaches 50% (for example, one of two
   requested categories plus some keywords). */
export const CATEGORY_FLOOR = 0.3

export function categoryRelevanceFactor(categoryScore) {
  const s = Math.max(0, Math.min(1, Number(categoryScore) || 0))
  return Math.min(1, CATEGORY_FLOOR + 1.4 * s)
}

/* ─── Primary (structured) score ────────────────────────────────────────── */

/* How much each preference counts: "mandatory", "preferred" (the default) or "none". A preference set to
   "none" plays no part, so it is cleared before scoring. Older requests used a mustHave list. */
export const IMPORTANCE_KEYS = ["location", "bbeeLevel", "ownershipPrefs", "sectorExperience"]
export function importanceOf(application, key) {
  const set = application?.matchingPreferences?.importance?.[key]
  if (set) return set
  return toArr(application?.matchingPreferences?.mustHave).includes(key) ? "mandatory" : "preferred"
}
function withImportance(application) {
  const mp = { ...(application?.matchingPreferences || {}) }
  if (importanceOf(application, "location") === "none") mp.location = ""
  if (importanceOf(application, "bbeeLevel") === "none") mp.bbeeLevel = ""
  if (importanceOf(application, "ownershipPrefs") === "none") mp.ownershipPrefs = []
  if (importanceOf(application, "sectorExperience") === "none") mp.sectorExperience = ""
  const mustHave = IMPORTANCE_KEYS.filter((k) => importanceOf(application, k) === "mandatory")
  return { ...application, matchingPreferences: { ...mp, mustHave } }
}

export function calculateEnhancedMatchScore(rawApplication, supplier, ratingsData = null) {
  if (!rawApplication || !supplier) return { totalScore: 0, breakdown: {} }
  const application = withImportance(rawApplication)

  let totalScore = 0
  const breakdown = {}

  const add = (key, criteria, rawScore, extra = {}) => {
    const contribution = rawScore * criteria.weight * 100
    totalScore += contribution
    breakdown[key] = {
      score: Math.round(rawScore * 100),
      weight: criteria.weight * 100,
      contribution: Math.round(contribution),
      description: criteria.description,
      ...extra,
    }
  }

  const category = calculateCategoryMatch(application, supplier)
  add("categoryMatch", ENHANCED_MATCHING_CRITERIA.CATEGORY_MATCH, category.score, {
    matches: category.matches,
    unmatched: category.unmatched,
  })

  add("bbbeeMatch", ENHANCED_MATCHING_CRITERIA.BBBEE_LEVEL, calculateBBBEEEMatch(application, supplier))
  add("locationMatch", ENHANCED_MATCHING_CRITERIA.LOCATION, calculateLocationMatch(application, supplier))
  add("deliveryMatch", ENHANCED_MATCHING_CRITERIA.DELIVERY_MODE, calculateDeliveryMatch(application, supplier))
  add("budgetMatch", ENHANCED_MATCHING_CRITERIA.BUDGET_RANGE, calculateBudgetMatch(application, supplier))
  add("ownershipMatch", ENHANCED_MATCHING_CRITERIA.OWNERSHIP_PREFS, calculateOwnershipMatch(application, supplier))
  add("ratingMatch", ENHANCED_MATCHING_CRITERIA.RATING, calculateRatingMatch(supplier, ratingsData))
  add("experienceMatch", ENHANCED_MATCHING_CRITERIA.EXPERIENCE, calculateExperienceMatch(application))
  add(
    "urgencyLeadTimeMatch",
    ENHANCED_MATCHING_CRITERIA.URGENCY_LEAD_TIME,
    calculateUrgencyMatch(application, supplier),
  )

  const relevance = categoryRelevanceFactor(category.score)
  breakdown.categoryRelevance = {
    score: Math.round(relevance * 100),
    description: "Whole score scaled by how well the supplier's categories fit the request",
  }

  // Must-haves and preferences (preferred is the default). A must-have the supplier clearly misses takes
  // them out of the list; an unknown (half score) keeps them in and shows as unmet.
  const mustHave = toArr(application?.matchingPreferences?.mustHave)
  const asked = {
    location: !!(application?.matchingPreferences?.location || application?.requestOverview?.location),
    deliveryModes: toArr(application?.matchingPreferences?.deliveryModes).length > 0,
    bbeeLevel: !!application?.matchingPreferences?.bbeeLevel && !["Any", "None"].includes(application.matchingPreferences.bbeeLevel),
    ownershipPrefs: toArr(application?.matchingPreferences?.ownershipPrefs).filter((x) => x && x !== "None").length > 0,
    budget: !!(application?.matchingPreferences?.minBudget || application?.matchingPreferences?.maxBudget),
  }
  const unmet = []
  const missedMustHave = []
  Object.entries(MUST_HAVE_KEYS).forEach(([key, { label, criterion }]) => {
    if (!asked[key]) return
    const raw = (breakdown[criterion]?.score ?? 100) / 100
    if (raw >= 1) return
    unmet.push(label)
    if (mustHave.includes(key) && raw === 0) missedMustHave.push(label)
  })
  breakdown.unmet = unmet
  breakdown.missedMustHave = missedMustHave
  breakdown.offerings = { matched: category.matches, unmatched: category.unmatched }

  return { totalScore: Math.round(totalScore * relevance), breakdown, excluded: missedMustHave.length > 0 }
}

/* ─── Preference-only score (secondary, excludes category alignment) ────── */

export function calculatePreferenceScore(application, supplier, ratingsData = null) {
  if (!application || !supplier) return { totalScore: 0, breakdown: {} }

  let totalScore = 0
  const breakdown = {}

  const add = (key, config, rawScore, appValue, supplierValue) => {
    const contribution = rawScore * config.weight * 100
    totalScore += contribution
    breakdown[key] = {
      score: Math.round(rawScore * 100),
      weight: config.weight,
      contribution: Math.round(contribution),
      label: config.label,
      appValue,
      supplierValue,
    }
  }

  const bbbeePref = application.matchingPreferences?.bbeeLevel || ""
  add(
    "bbbee",
    PREFERENCE_WEIGHTS.BBBEE_LEVEL,
    calculateBBBEEEMatch(application, supplier),
    bbbeePref && bbbeePref !== "None" && bbbeePref !== "Any" ? bbbeePref : "No preference",
    supplier.legalCompliance?.bbbeeLevel || "Not specified",
  )

  const locationPref = application.matchingPreferences?.location || application.requestOverview?.location || ""
  add(
    "location",
    PREFERENCE_WEIGHTS.LOCATION,
    calculateLocationMatch(application, supplier),
    locationPref || "No preference",
    supplier.entityOverview?.location || "Not specified",
  )

  const deliveryPref = toArr(
    application.matchingPreferences?.deliveryModes || application.requestOverview?.deliveryModes,
  )
  add(
    "delivery",
    PREFERENCE_WEIGHTS.DELIVERY_MODE,
    calculateDeliveryMatch(application, supplier),
    deliveryPref.length ? deliveryPref.join(", ") : "No preference",
    toArr(supplier.productsServices?.deliveryModes).join(", ") || "Not specified",
  )

  const minB = application.matchingPreferences?.minBudget || application.requestOverview?.minBudget || ""
  const maxB = application.matchingPreferences?.maxBudget || application.requestOverview?.maxBudget || ""
  add(
    "budget",
    PREFERENCE_WEIGHTS.BUDGET_RANGE,
    calculateBudgetMatch(application, supplier),
    minB || maxB ? `${minB || "0"} – ${maxB || "no ceiling"}` : "No preference",
    turnoverText(supplier) || "Not disclosed",
  )

  const ownershipPrefs = toArr(application.matchingPreferences?.ownershipPrefs).filter((p) => p && p !== "None")
  const own = calculateOwnershipPercentages(supplier.ownershipManagement || {})
  add(
    "ownership",
    PREFERENCE_WEIGHTS.OWNERSHIP_PREFS,
    calculateOwnershipMatch(application, supplier),
    ownershipPrefs.length ? ownershipPrefs.join(", ") : "No preference",
    own.totalShares > 0
      ? `${Math.round(own.blackOwnership)}% Black, ${Math.round(own.womenOwnership)}% women`
      : "No shareholder data",
  )

  const ratingInfo = ratingsData?.[supplier.id] || { average: 0, count: 0 }
  add(
    "rating",
    PREFERENCE_WEIGHTS.RATING,
    calculateRatingMatch(supplier, ratingsData),
    "Platform rating",
    ratingInfo.count > 0
      ? `${ratingInfo.average.toFixed(1)}/5 from ${ratingInfo.count} review${ratingInfo.count === 1 ? "" : "s"}`
      : "No reviews yet",
  )

  const sectorExp = application.matchingPreferences?.sectorExperience || ""
  add(
    "experience",
    PREFERENCE_WEIGHTS.EXPERIENCE,
    calculateExperienceMatch(application),
    sectorExp || "No preference",
    sectorExp ? "Cannot be evaluated from the profile yet" : "No requirement set",
  )

  add(
    "urgency",
    PREFERENCE_WEIGHTS.URGENCY_LEAD_TIME,
    calculateUrgencyMatch(application, supplier),
    application.applicationOverview?.urgency || "Any",
    supplier.productsServices?.leadTime || "Not specified",
  )

  return { totalScore: Math.round(totalScore), breakdown }
}

/* ─── Combined score ────────────────────────────────────────────────────── */

/** 60% AI semantic, 40% structured. Returns null when there is no AI score. */
export function calculateCombinedMatchScore(primaryScore, aiScore) {
  if (aiScore === null || aiScore === undefined) return null
  return Math.round(aiScore * 0.6 + (primaryScore || 0) * 0.4)
}

/** The single number the Match % column shows: combined where AI has run,
    structured otherwise. Used for display, filtering and sorting alike. */
export function getEffectiveMatchScore(supplier) {
  const primary = supplier?.primaryMatchPercentage ?? supplier?.matchPercentage ?? 0
  const combined = calculateCombinedMatchScore(primary, supplier?.aiMatchPercentage)
  return combined === null ? primary : combined
}

/* ─── AI eligibility ────────────────────────────────────────────────────── */

export function hasSupplierCategoryData(productsServices = {}) {
  if (toArr(productsServices.offerings).some((o) => o?.taxonomyLeafId || o?.name)) return true
  return [
    productsServices.productCategories,
    productsServices.serviceCategories,
    productsServices.categories,
  ].some((categories) => Array.isArray(categories) && categories.length > 0)
}

export function getSupplierAiEligibility(supplier, currentUserId = null) {
  const completed = supplier?.completedSections || {}
  const hasName = !!(supplier?.entityOverview?.tradingName || supplier?.entityOverview?.registeredName)
  const hasCategories = hasSupplierCategoryData(supplier?.productsServices || {})

  const reasons = []
  if (currentUserId && supplier?.id === currentUserId) reasons.push("This is your own profile")
  if (completed.entityOverview !== true) reasons.push("Entity Overview incomplete")
  if (completed.productsServices !== true) reasons.push("Products & Services incomplete")
  if (!hasName) reasons.push("Supplier name missing")
  if (!hasCategories) reasons.push("No product or service categories")

  return {
    eligible: reasons.length === 0,
    reasons,
    label: reasons.length > 0 ? reasons.join("; ") : "AI eligible",
  }
}

export function withSupplierAiEligibility(supplier, currentUserId = null) {
  return { ...supplier, aiEligibility: getSupplierAiEligibility(supplier, currentUserId) }
}

export function selectSuppliersForAiAnalysis(suppliers, currentUserId = null) {
  return suppliers
    .map((supplier) => withSupplierAiEligibility(supplier, currentUserId))
    .filter((supplier) => supplier.aiEligibility.eligible)
    .sort((a, b) => getEffectiveMatchScore(b) - getEffectiveMatchScore(a))
    .slice(0, AI_SUPPLIER_ANALYSIS_LIMIT)
}

/* ─── Cloud Function call ───────────────────────────────────────────────── */

export async function analyzeSupplierMatchesWithFallback(payload) {
  const functions = getFunctions()
  const analyzeSupplierMatches = httpsCallable(functions, "analyzeSupplierMatches")
  const result = await analyzeSupplierMatches(payload)
  // httpsCallable already unwraps the HTTP envelope into result.data. The old
  // in-component copy then did `const { matches } = result.data` on the
  // already-unwrapped object, so every manual run threw before saving.
  return result.data
}

export async function runAiAnalysisForApplication(application, suppliers, { onProgress, currentUserId } = {}) {
  if (!application?.id) throw new Error("An application with an id is required")
  if (!suppliers?.length) throw new Error("No suppliers to analyse")

  const applicationId = application.id

  const customerPurpose =
    application.requestOverview?.purpose || application.purpose || "General business procurement needs"

  const productCategories =
    application.requestOverview?.productCategories ||
    application.productsServices?.productCategories ||
    application.requestOverview?.categories ||
    application.productsServices?.categories ||
    []

  const serviceCategories =
    application.requestOverview?.serviceCategories || application.productsServices?.serviceCategories || []

  const eligible = selectSuppliersForAiAnalysis(suppliers, currentUserId)
  if (eligible.length === 0) {
    throw new Error(
      "No AI-eligible suppliers. A profile needs a completed Entity Overview and Products & Services section, a name, and at least one category.",
    )
  }

  const payloadSuppliers = eligible.map((s) => ({
    id: s.id,
    entityOverview: s.entityOverview || {},
    productsServices: s.productsServices || {},
  }))

  if (onProgress) onProgress({ current: 0, total: payloadSuppliers.length })

  const { matches = [], missingSupplierIds = [] } = await analyzeSupplierMatchesWithFallback({
    suppliers: payloadSuppliers,
    customerPurpose,
    applicationId,
    productCategories,
    serviceCategories,
    analyzeAll: true,
    maxSuppliers: payloadSuppliers.length,
  })

  const processed = {}
  matches.forEach((match) => {
    processed[match.supplierId] = {
      score: Math.round((match.score / 5) * 100),
      reasoning: match.reasoning || "No reasoning provided.",
      capabilities: match.matchedCapabilities || [],
      breakdown: match.breakdown || null,
      analyzedAt: new Date().toISOString(),
    }
  })

  missingSupplierIds.forEach((id) => {
    if (!processed[id]) {
      processed[id] = {
        score: 0,
        reasoning: "The model did not return a result for this supplier.",
        capabilities: [],
        breakdown: null,
        analyzedAt: new Date().toISOString(),
      }
    }
  })

  if (onProgress) onProgress({ current: Object.keys(processed).length, total: payloadSuppliers.length })

  // Keep the scores for this session first: the save below is refused for SMEs by the current rules.
  keepAiResults("supplier", applicationId, processed)
  let saved = true
  try {
    await setDoc(doc(db, "aiSecondaryMatches", applicationId), {
      suppliers: processed,
      requestPurpose: customerPurpose,
      analyzedAt: serverTimestamp(),
      suppliersAnalyzed: Object.keys(processed).length,
      applicationId,
    })
  } catch (err) {
    saved = false
    console.warn("[supplierMatching] AI results could not be saved; showing them for this session only.", err?.code || err)
  }

  return {
    saved,
    processed,
    eligibleCount: eligible.length,
    ineligibleCount: suppliers.length - eligible.length,
    analyzedCount: Object.keys(processed).length,
  }
}
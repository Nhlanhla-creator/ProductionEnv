/**
 * What is on record for a supplier (product owner, 23 Dec 2026). Every BIG Prism screen reads from here.
 * Rule: show what the supplier gave, or "Not provided". Never fill a gap with a likely answer, and never say
 * "verified": BIG doesn't check these documents yet, so the most we can say is that one was uploaded.
 */
import { canonicalLeafId, getLeafById } from "../../smses/UniversalProfile/taxonomyData"
import { isNgoProfileData } from "../../smses/UniversalProfile/ngoTaxonomy"

export const NOT_PROVIDED = "Not provided"

const blank = (v) => v === null || v === undefined || ["", "-", "not specified", "not provided"].includes(String(v).trim().toLowerCase())
const list = (v) => (Array.isArray(v) ? v : blank(v) ? [] : [v])

/** A saved file: a link, an object holding a link, or a list of either. An empty list is not a file. */
export const hasFile = (v) => {
  if (Array.isArray(v)) return v.some(hasFile)
  if (v && typeof v === "object") return [v.url, v.downloadURL, v.fileUrl, v.path].some(hasFile)
  return typeof v === "string" && !blank(v)
}

// The documents a corporate asks for first. `keys` are the names the profile has used for each over time.
export const CORE_DOCUMENTS = [
  { id: "cipc", label: "Company registration certificate", keys: ["registrationCertificate", "cipcCertificate"], numbers: ["registrationNumber"], number: "Registration number given" },
  { id: "tax", label: "Tax clearance certificate", keys: ["taxClearanceCert", "taxClearance"], numbers: ["taxClearancePin", "taxPin"], number: "Tax PIN given" },
  { id: "bbbee", label: "B-BBEE certificate or affidavit", keys: ["bbbeeCert", "bbbeeCertificate"], numbers: ["bbbeeLevel"], number: "Level stated by the supplier" },
  { id: "coida", label: "COIDA letter of good standing", keys: ["coidaLetter", "coidaCertificate"], numbers: ["coidaNumber", "coidaRegistrationNumber"], number: "COIDA number given" },
  { id: "bank", label: "Bank confirmation letter", keys: ["bankConfirmationLetter", "bankConfirmation"], numbers: ["bankName"], number: "Bank name given" },
]

const SECTIONS = ["documents", "entityOverview", "legalCompliance", "financialOverview", "documentUpload"]

/** Each core document with what is on record for it. */
export const documentsOnRecord = (profile = {}) => {
  const places = SECTIONS.map((s) => profile?.[s] || {})
  return CORE_DOCUMENTS.map(({ id, label, keys, numbers, number }) => {
    const uploaded = places.some((p) => keys.some((k) => hasFile(p[k])))
    const stated = places.some((p) => numbers.some((k) => !blank(p[k])))
    return { id, label, uploaded, status: uploaded ? "Uploaded" : stated ? `${number}, no document` : NOT_PROVIDED }
  })
}

/**
 * The supplier passport. Active: all core documents uploaded and a BIG Score of 50 or more.
 * Gaps identified: three or more documents missing, or a score under 35. Everything else is in review.
 */
export const passportFor = (missing, bigScore) => {
  const score = bigScore ?? null
  if (missing === 0 && score !== null && score >= 50) {
    return { status: "Active", label: "Passport Active", variant: "success", colour: "green", stage: score >= 85 ? "Tender-ready" : "Pre-qualified", route: "Preferred Supplier List" }
  }
  if (missing > 2 || (score !== null && score < 35)) {
    return { status: "Gap Identified", label: "Gaps Identified", variant: "danger", colour: "red", stage: "Registered", route: "Hold / Review" }
  }
  return { status: "In Review", label: "In Review", variant: "warning", colour: "orange", stage: "Registered", route: "Enterprise Development" }
}

/** The match a preferred supplier needs, the same cut-off as Support Programmes (product owner, 23 Dec 2026). */
export const PREFERRED_MATCH = 50

/** Preferred: an active passport and a match of 50% or more. One without the other isn't enough. */
export const isPreferred = (s) => s?.passportStatus === "Active" && Number(s?.requirementFit) >= PREFERRED_MATCH

/** "2" and "Level 2" both read "Level 2". */
export const bbbeeLabel = (value) => {
  if (blank(value)) return NOT_PROVIDED
  const text = String(value).trim()
  return /^[1-8]$/.test(text) ? `Level ${text}` : text.charAt(0).toUpperCase() + text.slice(1)
}

/** 1 to 8, or null when no level is on record. */
export const bbbeeNumber = (value) => {
  const m = String(value ?? "").match(/^(?:level\s*)?([1-8])\b/i)
  return m ? Number(m[1]) : null
}

const nameOf = (c) => (typeof c === "string" ? c : c?.name || c?.category || "")
/** A group's name, or, where it was saved without one, the products or services inside it (as in supplier matches, SME-34). */
const namesIn = (group) => (blank(nameOf(group)) ? [...list(group?.products), ...list(group?.services)].map(nameOf) : [nameOf(group)])
const offerings = (ps = {}) => list(ps.offerings).filter((o) => o && (o.taxonomyLeafId || o.name || o.customCategoryRequest))

/** Everything the supplier says it offers, by category. */
export const categoriesOf = (ps = {}) => [
  ...new Set(
    [
      ...["productCategories", "serviceCategories", "categories"].flatMap((k) => list(ps[k]).flatMap(namesIn)),
      ...offerings(ps).map((o) => getLeafById(canonicalLeafId(o.taxonomyLeafId))?.category || o.customCategoryRequest || o.name),
    ].filter((c) => !blank(c))
  ),
]

export const leadTimeOf = (ps = {}) => {
  if (!blank(ps.leadTime || ps.deliveryLeadTime)) return ps.leadTime || ps.deliveryLeadTime
  const o = offerings(ps).find((x) => x.minLeadTime || x.maxLeadTime)
  if (!o) return NOT_PROVIDED
  const from = o.minLeadTime && `${o.minLeadTime} ${o.minLeadTimeUnit || ""}`.trim()
  const to = o.maxLeadTime && `${o.maxLeadTime} ${o.maxLeadTimeUnit || ""}`.trim()
  return [from, to].filter(Boolean).join(" to ")
}

// Some older answers were saved as codes: "south_africa" reads "South Africa"
const readable = (v) => {
  const text = String(v).trim()
  return /^[a-z]+(_[a-z]+)+$/.test(text) ? text.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ") : text
}

/** The text given, or "Not provided". */
export const given = (...values) => {
  const v = values.find((x) => (Array.isArray(x) ? x.some((y) => !blank(y)) : !blank(x)))
  if (v === undefined) return NOT_PROVIDED
  return Array.isArray(v) ? v.filter((y) => !blank(y)).map(readable).join(", ") : readable(v)
}

/** "72/100", or "No score yet". */
export const scoreText = (score) => (blank(score) || Number.isNaN(Number(score)) ? "No score yet" : `${Math.round(Number(score))}/100`)

export const documentsText = (count) => (count === null || count === undefined ? "Documents not recorded" : `${count} of ${CORE_DOCUMENTS.length} core documents uploaded`)

export const isNgoSupplier = (profile) => isNgoProfileData(profile)

/**
 * Who appears as a supplier (product owner, 23 Dec 2026): every SME; an NGO only if it chose the goal
 * "Earn income" (saved on its profile as earnsIncome); never investors, facilitators, corporates, associations or blank accounts.
 * otherAccounts: ids that hold an investor, facilitator, catalyst or advisor profile. A member with both roles
 * stays in when its profile lists products or services.
 */
export const isSupplier = (profile = {}, otherAccounts = new Set()) => {
  const e = profile.entityOverview || {}
  if (blank(e.tradingName) && blank(e.registeredName)) return false
  if (isNgoProfileData(profile)) return profile.earnsIncome === true
  if (categoriesOf(profile.productsServices).length > 0) return true
  // Associations save here too, marked isAssociation (AssociatorUniversalProfile.js)
  if (profile.isAssociation === true || profile.userType === "association") return false
  return !profile.procurementProfile && !otherAccounts.has(profile.id)
}

/** A programme's average scores and change, from the members that have both a starting and a current score. */
export const programmeScores = (members = []) => {
  const scored = members.filter((m) => Number.isFinite(m.baselineScore) && Number.isFinite(m.currentScore))
  if (!scored.length) return { baseline: null, current: null, change: null }
  const avg = (k) => Math.round(scored.reduce((sum, m) => sum + m[k], 0) / scored.length)
  const baseline = avg("baselineScore")
  const current = avg("currentScore")
  return { baseline, current, change: current - baseline }
}

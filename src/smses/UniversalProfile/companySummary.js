/**
 * What any signed-in member may know about a company (profile privacy plan, step 2, approved 27 Dec 2026).
 * The server saves this to companySummaries/{uid}. The matching screens will read it instead of the full profile.
 *
 * It is an allow-list: a field added to the profile stays private until it is named here. Names and nesting follow the
 * profile, so a screen can read either. Never here: contact details, the turnover figure, tax numbers, people, files.
 * After any change run: node scripts/build-company-summary.cjs
 */
import { annualRevenueRand } from "../../utils/revenueFigures"
import { calculateOwnership } from "./ownershipTotals"
import { isNgoProfileData } from "./ngoTaxonomy"
import { complianceRows } from "./profileViewModel"
import { coreDocumentsHeld, documentsReady } from "./documentFacts"

const M = 1e6
/** Yearly turnover in rand: from `min` up to, but not including, `max`. */
export const TURNOVER_BANDS = [
  { label: "Under R1m", min: 1, max: M }, { label: "R1m to R5m", min: M, max: 5 * M }, { label: "R5m to R10m", min: 5 * M, max: 10 * M },
  { label: "R10m to R50m", min: 10 * M, max: 50 * M }, { label: "R50m to R250m", min: 50 * M, max: 250 * M }, { label: "Over R250m", min: 250 * M, max: null },
]
/** null when the turnover is unknown or in another currency. */
export const turnoverBand = (rand) => TURNOVER_BANDS.find((b) => rand >= b.min && (b.max === null || rand < b.max)) || null

const ENTITY = ["registeredName", "tradingName", "entityType", "legalStructure", "entitySize", "businessSize", "companySize", "operationStage", "yearsInOperation", "yearsOperating", "yearEstablished", "yearFounded", "fullTimeEmployees", "employeeCount",
  "economicSectors", "focusAreas", "businessDescription", "briefDescription", "mission", "targetBeneficiaryGroups", "location", "province", "country",
  "operatingProvinces", "operatingCountries", "regionCovered", "serviceArea", "memberOfAssociation", "industryAssociation", "industryAssociations"]
const PRODUCTS = ["offeringType", "entityType", "categories", "deliveryModes", "leadTime", "deliveryLeadTime", "serviceAreas", "deliveryAreas", "capacity", "productionCapacity",
  "pricingRange", "minimumOrderQuantity", "moq", "targetMarket", "customerTypes", "targetBeneficiaryGroups"]
const OFFERING = ["name", "description", "breadcrumb", "category", "taxonomyLeafId", "customCategoryRequest", "isPrimary", "offeringType", "deliveryRole", "deliveryStandard",
  "minLeadTime", "minLeadTimeUnit", "maxLeadTime", "maxLeadTimeUnit", "dependsOnScope", "geographicCoverage", "industries", "industryApplications",
  "focusArea", "secondaryFocusAreas", "targetBeneficiaryGroups", "programmeStatus", "deliveryMethod"]
const PROGRAMME = ["name", "objective", "focusArea"]
const FINANCE = ["seekingFunding", "supportTypeNeeded"] // what they are looking for, not how they are doing

const empty = (v) => v === undefined || v === null || (typeof v === "string" && !v.trim()) || (typeof v === "number" && !Number.isFinite(v)) || (Array.isArray(v) && !v.length) || (typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length)
/** Text, numbers and yes/no answers, or lists of them. A choice saved as an object keeps only its wording. Anything else is left out. */
function plain(v) {
  if (Array.isArray(v)) return v.map(plain).filter((x) => !empty(x) && !Array.isArray(x))
  if (v && typeof v === "object") return pickFrom(v, ["label", "value", "name", "category", "title"].filter((k) => typeof v[k] !== "object"))
  return ["string", "number", "boolean"].includes(typeof v) ? v : undefined
}
function pickFrom(from, keys) {
  const out = {}
  keys.forEach((k) => { const v = plain(from?.[k]); if (!empty(v)) out[k] = v })
  return out
}
const NAMED = ["name", "category", "title", "label"]
const rows = (list, keys) => (Array.isArray(list) ? list : []).map((x) => (typeof x === "string" ? x : pickFrom(x, keys))).filter((x) => !empty(x))
/** Older profiles: a category, or a list of them (`categories`), with the products or services inside it. */
const categories = (list, inside) => (Array.isArray(list) ? list : []).map((c) => {
  if (typeof c === "string") return c
  const items = rows(c?.[inside], ["name", "description"]), within = rows(c?.categories, NAMED)
  return { ...pickFrom(c, NAMED), ...(within.length ? { categories: within } : {}), ...(items.length ? { [inside]: items } : {}) }
}).filter((x) => !empty(x))
const link = (v) => (typeof v === "string" && /^https:\/\//.test(v) ? v : "")
/** The day only, from a database time or a saved date. "" when there is none. */
const dayOf = (v) => { const d = v?.toDate ? v.toDate() : typeof v === "string" ? new Date(v) : null; return d && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : "" }
const tidy = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => !empty(v)))

const OFFERS = ["offerings", "programmes", "productCategories", "serviceCategories", "categories"]
const listed = (ps) => OFFERS.flatMap((k) => (Array.isArray(ps?.[k]) ? ps[k] : []))
/** Every name in what a company lists: the row's own, and those of the categories, products and services inside it. */
const namesIn = (row) => (typeof row === "string" ? [row] : !row || typeof row !== "object" ? [] : [
  ...NAMED.map((k) => row[k]), ...["categories", "products", "services"].flatMap((k) => (Array.isArray(row[k]) ? row[k].flatMap(namesIn) : [])),
]).filter((n) => typeof n === "string" && n.trim())
/** Did what the company offers reach its summary? "kept", "blank" (it only has empty rows), "none", or "lost" (a name is missing: a fault to fix). */
export function offeringsCarried(profile, summary) {
  const own = listed(profile?.productsServices)
  if (!own.length) return "none"
  const names = own.flatMap(namesIn), carried = new Set(listed(summary?.productsServices).flatMap(namesIn))
  if (!names.length) return "blank"
  return names.every((n) => carried.has(n)) ? "kept" : "lost"
}

/** The summary, or null when other members shouldn't find this company: no name yet, or being deleted. */
export function companySummary(profile, { bigScore, now = Date.now() } = {}) {
  const p = profile || {}, eo = p.entityOverview || {}, ps = p.productsServices || {}, lc = p.legalCompliance || {}
  if (p.deletionPending === true || p.anonymised === true) return null
  if (![eo.registeredName, eo.tradingName].some((n) => typeof n === "string" && n.trim())) return null
  const isNGO = isNgoProfileData(p)
  const band = turnoverBand(annualRevenueRand(p))
  return tidy({
    isNGO,
    entityOverview: pickFrom(eo, ENTITY),
    productsServices: tidy({
      ...pickFrom(ps, PRODUCTS),
      offerings: rows(ps.offerings, OFFERING), programmes: rows(ps.programmes, PROGRAMME),
      productCategories: categories(ps.productCategories, "products"), serviceCategories: categories(ps.serviceCategories, "services"),
      // Only clients the company said BIG members may contact.
      keyClients: rows((Array.isArray(ps.keyClients) ? ps.keyClients : []).filter((c) => c?.referencePermission === "May contact"), ["name"]),
    }),
    legalCompliance: { ...pickFrom(lc, ["bbbeeLevel", "certifications", "accreditations", "industryAccreditations"]), ...(lc.verified === true ? { verified: true } : {}) },
    verified: p.verified === true || eo.verified === true || undefined,
    // Only whether each is on record, never the number.
    onRecord: { tax: !!(lc.taxNumber || lc.taxClearance), registration: !!(lc.registrationNumber || eo.registrationNumber) },
    documentCount: Object.values(p.documents || {}).reduce((n, v) => n + (Array.isArray(v) ? v.length : v ? 1 : 0), 0),
    completedSections: pickFrom(p.completedSections, ["entityOverview", "productsServices"]),
    companyId: typeof p.companyId === "string" ? p.companyId : undefined, // so a buyer isn't matched with its own company
    financialOverview: tidy({ ...pickFrom(p.financialOverview, FINANCE), turnoverBand: band && { ...band } }),
    ownership: calculateOwnership(p.ownershipManagement),
    documentsOnFile: complianceRows(p, isNGO, now).filter((d) => d.state !== "expired").map((d) => d.label),
    // For BIG Prism: the supplier passport, tenders, and who isn't a supplier. A document with a problem is left out, not named.
    coreDocuments: coreDocumentsHeld(p), documentsReady: documentsReady(p),
    isAssociation: p.isAssociation === true || p.userType === "association" || undefined, isCorporate: !!p.procurementProfile || undefined,
    profileUpdatedOn: dayOf(p.updatedAt) || dayOf(p.lastEditedAt) || undefined,
    logo: link(p.brandAssets?.companyLogo) || link(eo.companyLogo),
    earnsIncome: typeof p.earnsIncome === "boolean" ? p.earnsIncome : undefined,
    bigScore: Number.isFinite(bigScore) ? bigScore : undefined,
  })
}

import { TERMS_PUBLISHED } from "./legal"
import { onRecord } from "./privateRegisters"
/* ════════════════════════════════════════════════════════════════════════════
   Profile completion (Universal Profile upgrade, 14 Dec 2026)

   How much of the profile is filled in: the required fields that APPLY to this
   business, never a judgement of the business. Nothing here feeds BIG Score.
   ════════════════════════════════════════════════════════════════════════ */

const filled = (v) => {
  if (v === null || v === undefined) return false
  if (typeof v === "string") return v.trim() !== ""
  if (typeof v === "number") return Number.isFinite(v)
  if (typeof v === "boolean") return true
  if (Array.isArray(v)) return v.some((x) => filled(x))
  if (typeof v === "object") return Object.values(v).some((x) => filled(x))
  return false
}
const named = (list) => (Array.isArray(list) ? list.filter((x) => x && typeof x.name === "string" && x.name.trim()) : [])

// An NGO that recorded 0 paid staff (Entity Overview). Blank means not answered yet, so UIF is still asked.
const noPaidStaff = (all = {}) => {
  const v = all?.entityOverview?.paidStaffCount
  return v !== "" && v !== null && v !== undefined && Number(v) === 0
}

/* Each check: [label shown in the checklist, test(sectionData, allData, isNGO) → true when done]. A check
   returns null when it does not apply, so it is left out of the count. */
const CHECKS = {
  entityOverview: [
    ["Registered name", (d) => filled(d.registeredName)],
    ["Registration number", (d) => filled(d.registrationNumber)],
    ["Legal structure", (d) => filled(d.legalStructure)],
    ["Entity size", (d) => filled(d.entitySize)],
    ["Financial year end", (d, a, ngo) => (ngo ? null : filled(d.financialYearEnd))],
    ["Stage of operation", (d, a, ngo) => (ngo ? null : filled(d.operationStage))],
    ["Economic sectors", (d, a, ngo) => (ngo ? null : filled(d.economicSectors))],
    ["Countries you operate in", (d, a, ngo) => (ngo ? null : filled(d.operatingCountries))],
    ["Business description", (d, a, ngo) => (ngo ? filled(d.mission) : filled(d.businessDescription))],
  ],
  brandAssets: [
    ["Company logo", (d) => filled(d.companyLogo)],
    ["Letterhead", (d) => filled(d.companyLetterhead)],
  ],
  productsServices: [
    ["At least one offering", (d) => filled(d.offerings)],
    ["A primary offering", (d) => (Array.isArray(d.offerings) && d.offerings.length ? d.offerings.some((o) => o?.isPrimary) : null)],
    ["Target market", (d, a, ngo) => (ngo ? null : filled(d.targetMarket))],
    ["Customer references", (d, a, ngo) => (ngo ? null : named(d.keyClients).length > 0)],
  ],
  ownershipManagement: [
    ["Shareholders", (d, a, ngo) => (ngo ? null : named(d.shareholders).length > 0)],
    ["Directors or board members", (d, a, ngo) => (ngo ? null : named(d.directors).length > 0 || named(d.governingBody).length > 0)],
    // NGOs: trustees, a board or a committee; not counted when they have none yet (NGO mode, 22 Dec 2026).
    ["Governing body members (trustees, board or committee)", (d, a, ngo) => (!ngo || d.governingBodyType === "none" ? null : named(d.directors).length > 0 || named(d.governingBody).length > 0)],
    ["Executive team", (d) => named(d.executives).length > 0],
    // NGOs: trustees' IDs never block completion (NGO mode, 22 Dec 2026).
    ["Directors' ID numbers (for the register)", (d, a, ngo) => {
      if (ngo) return null
      const list = named(d.directors)
      return list.length ? list.every((x) => onRecord(x, "idNumber")) : null
    }],
    ["Business leadership questions", (d, a, ngo) => (ngo ? null : filled(d.businessLeadership))],
  ],
  legalCompliance: [
    ["Tax number", (d) => filled(d.taxNumber)],
    ["Tax clearance PIN", (d, a, ngo) => (ngo ? null : filled(d.taxClearancePin))],
    ["VAT number", (d) => (/^(yes|registered|vat registered)/i.test(String(d.vatStatus || "")) ? filled(d.vatNumber) : null)],
    // NGOs with no paid staff have no UIF number (QA NGO-08, 23 Dec 2026). SMEs unchanged.
    ["UIF number", (d, a, ngo) => (ngo && noPaidStaff(a) ? null : /^(yes|registered)/i.test(String(d.uifStatus || "")) ? filled(d.uifNumber) : null)],
    ["B-BBEE level", (d, a, ngo) => (ngo ? null : filled(d.bbbeeLevel))],
    ["Pending legal judgments", (d) => filled(d.pendingLegalJudgments)],
    ["NPO number", (d, a, ngo) => (ngo ? filled(d.npoNumber) : null)],
  ],
  operationsOverview: [
    ["Multiple suppliers", (d) => filled(d.multipleSuppliers)],
    ["Contingency plan", (d) => filled(d.contingencyPlan)],
    ["Performance tracking", (d) => filled(d.trackPerformanceMetrics)],
    ["Track record", (d) => filled(d.threeSuccessfulDeliveries)],
    ["Capacity to grow", (d) => filled(d.hasCapacityToIncrease)],
    ["Formal procedures", (d) => filled(d.hasFormalProcedures)],
    ["Major incidents", (d) => filled(d.hasMajorIncidents)],
    ["Premises", (d) => filled(d.premisesStatus)],
    ["Lease expiry", (d) => (/leas|rent/i.test(String(d.premisesStatus || "")) ? filled(d.leaseExpiryDate) : null)],
  ],
  financialOverview: [
    ["Turnover (this year)", (d) => filled(d.incomeTurnoverCurrent) || filled(d.annualRevenue)],
    ["Financial statements", (d) => filled(d.hasFinancialStatements)],
    ["Management accounts", (d) => filled(d.hasManagementAccounts)],
    ["Accounting software", (d) => filled(d.hasAccountingSoftware)],
  ],
  governance: [
    ["Environmental questions", (d) => filled(d.exposureType) || filled(d.complianceRequired)],
    ["Social questions", (d) => filled(d.employmentPractices) || filled(d.healthSafety)],
    ["Governance checklist", (d) => filled(d.governanceChecklist)],
  ],
  contactDetails: [
    ["Contact person", (d) => filled(d.contactName)],
    ["Position", (d) => filled(d.position)],
    ["Business phone", (d) => filled(d.businessPhone)],
    ["Mobile", (d) => filled(d.mobile)],
    ["Email", (d) => filled(d.email)],
    ["Physical address", (d) => filled(d.physicalAddress)],
    ["Postal address", (d) => (d.sameAsPhysical ? null : filled(d.postalAddress))],
  ],
  declarationConsent: [
    ["Declaration of accuracy", (d) => d.accuracy === true],
    ["Data processing consent", (d) => d.dataProcessing === true],
    ["Terms and conditions", (d) => (TERMS_PUBLISHED ? d.termsConditions === true : null)],
  ],
}

/** Per-section completion: { done, total, pct, missing: [labels] }. */
export function sectionCompletion(sectionId, formData = {}, isNGO = false) {
  const checks = CHECKS[sectionId]
  if (!checks) return null
  const d = formData[sectionId] || {}
  let done = 0
  let total = 0
  const missing = []
  checks.forEach(([label, test]) => {
    let r = null
    try { r = test(d, formData, isNGO) } catch { r = false }
    if (r === null || r === undefined) return
    total += 1
    if (r) done += 1
    else missing.push(label)
  })
  return { done, total, pct: total ? Math.round((done / total) * 100) : 100, missing }
}

/** Whole-profile completion over the given section ids. */
export function profileCompletion(sectionIds, formData = {}, isNGO = false) {
  let done = 0
  let total = 0
  const bySection = {}
  sectionIds.forEach((id) => {
    const c = sectionCompletion(id, formData, isNGO)
    if (!c) return
    bySection[id] = c
    done += c.done
    total += c.total
  })
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0, bySection }
}

/** Section status for the workspace list. */
export function sectionStatus(c, completedFlag) {
  if (!c) return completedFlag ? "Complete" : "Not started"
  if (c.total && c.done === c.total) return "Complete"
  if (completedFlag && c.done < c.total) return "Needs review"
  if (c.done === 0) return "Not started"
  return "In progress"
}

/** Every document saved in My Documents (the profile's documents map), as { key, label, url }. */
export function vaultDocuments(formData = {}, profileData = {}) {
  const src = { ...(profileData?.documents || {}), ...(formData?.documents || {}) }
  const out = []
  const nice = (k) => k.replace(/_multiple$/, "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase()).replace(/\bIds\b/, "IDs").replace(/\bVat\b/, "VAT").replace(/\bBbbee\b/, "B-BBEE")
  Object.entries(src).forEach(([key, v]) => {
    if (/UpdatedAt$|_updated$|_count$/.test(key)) return
    const push = (url, name) => { if (typeof url === "string" && /^https?:/.test(url)) out.push({ key, label: name || nice(key), url }) }
    if (typeof v === "string") push(v)
    else if (Array.isArray(v)) v.forEach((x, i) => (typeof x === "string" ? push(x, v.length > 1 ? `${nice(key)} ${i + 1}` : nice(key)) : push(x?.url, x?.name || nice(key))))
  })
  const seen = new Set()
  return out.filter((d) => (seen.has(d.url) ? false : seen.add(d.url)))
}

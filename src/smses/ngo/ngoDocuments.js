/* ════════════════════════════════════════════════════════════════════════════
   My Documents for NGOs (agreed 22 Dec 2026).
   Tabs: Donor readiness, Funders (a pack per funder type), Earn income (only with the earn-income goal),
   Growth Suite. A document label is one upload, so a file counts in every tab and pack that lists it.
   Every document with a natural life gets an expiry date, so My Documents warns 30 and 7 days before
   and when it has expired. SMEs never pass through here.
   ════════════════════════════════════════════════════════════════════════ */
import { NGO_GOAL_EARN_INCOME } from "./ngoMenu"

// New upload labels and the ids they are stored under (existing NGO labels are in utils/documentMapping.js).
export const NGO_NEW_DOCUMENT_IDS = {
  "Annual NPO Report to DSD": "npoAnnualReportDsd",
  "Trustee / Board Member List": "boardMemberList",
  "Certified IDs of Trustees / Board Members": "trusteeIds",
  "Board Minutes and Resolutions": "boardMinutes",
  "Financial Management Policy": "financial_management_policy",
  "Annual Budget": "annualBudget",
  "M&E Framework / Theory of Change": "meFramework",
  "Grant / Funding Agreements": "grantAgreements",
  "Volunteer Agreement": "volunteerAgreement",
}

// Personal data: required, but kept private to the NGO and BIG (decided 22 Dec 2026).
export const NGO_PRIVATE_DOCUMENTS = ["Certified IDs of Trustees / Board Members"]

const REG = [
  ["NPO Registration Certificate", "Registered with the Department of Social Development"],
  ["SARS PBO Approval Letter", "Public benefit organisation status"],
  ["SARS Section 18A Approval Letter", "Donors can claim tax deductions"],
  ["Constitution / MOI / Trust Deed", "Your founding document"],
  ["Annual NPO Report to DSD", "Due 9 months after your financial year end"],
  ["Tax Clearance Certificate", "Tax compliance status"],
  ["Bank Details Confirmation Letter", "Where funds are paid"],
  ["B-BBEE SED Beneficiary Affidavit", "Lets companies count donations as SED spend"],
]
const GOV = [
  ["Trustee / Board Member List", "Who governs the organisation"],
  ["Certified IDs of Trustees / Board Members", "Know-your-customer checks. Private: only you and BIG see it"],
  ["Board Minutes and Resolutions", "Decisions and signing authority"],
  ["Conflict of Interest Policy", "Governance"],
  ["Financial Management Policy", "Controls over donor funds"],
  ["Beneficiary Safeguarding & Protection Policy", "Protecting the people you serve"],
  ["Employee Code of Conduct", "Conduct and anti-fraud"],
  ["Privacy & Data Protection Policy", "POPIA"],
]
const FIN = [
  ["Financial Statements", "Audited or independently reviewed, latest year"],
  ["Annual Budget", "This year's budget"],
  ["Management Accounts", "Year to date, under three months old"],
]
const IMPACT = [
  ["Annual / Impact Report", "What you achieved last year"],
  ["M&E Framework / Theory of Change", "How you measure results"],
  ["Previous Program Reports", "Reports to past funders"],
]
const LEGIT = [
  ["Organisational Strategy / Funding Presentation", "Who you are and what you do"],
  ["Funder / Partner References", "Track record"],
  ["Support Letters / Endorsements", "Community and partner support"],
  ["Company Logo", "Brand and identity"],
]

const pick = (list, labels, why = {}) => labels.map((l) => [l, why[l] || (list.find(([x]) => x === l) || [l, ""])[1]])
const ALL = [...REG, ...GOV, ...FIN, ...IMPACT, ...LEGIT]

const DONOR_READINESS = [
  ["Registration and tax", REG],
  ["Governance", GOV],
  ["Financial", FIN],
  ["Impact", IMPACT],
  ["Legitimacy", LEGIT],
]
const FUNDERS = [
  ["Foundations and trusts", pick(ALL, ["NPO Registration Certificate", "SARS PBO Approval Letter", "Constitution / MOI / Trust Deed", "Financial Statements", "Annual / Impact Report", "Annual Budget", "Trustee / Board Member List", "Bank Details Confirmation Letter", "Funder / Partner References"])],
  ["Corporate CSI", pick(ALL, ["SARS PBO Approval Letter", "SARS Section 18A Approval Letter", "B-BBEE SED Beneficiary Affidavit", "NPO Registration Certificate", "Financial Statements", "Annual / Impact Report", "Tax Clearance Certificate", "Bank Details Confirmation Letter"])],
  ["Government, SETA and Lottery", [...pick(ALL, ["NPO Registration Certificate", "Annual NPO Report to DSD"]), ["CSD Registration Report", "Central Supplier Database"], ...pick(ALL, ["Tax Clearance Certificate", "Financial Statements", "Constitution / MOI / Trust Deed", "Trustee / Board Member List", "Certified IDs of Trustees / Board Members", "Bank Details Confirmation Letter"], { "Financial Statements": "Usually audited" })]],
  ["International donors", pick(ALL, ["Financial Statements", "Constitution / MOI / Trust Deed", "Trustee / Board Member List", "Beneficiary Safeguarding & Protection Policy", "Conflict of Interest Policy", "Financial Management Policy", "M&E Framework / Theory of Change", "Annual / Impact Report", "Bank Details Confirmation Letter"], { "Financial Statements": "Audited, usually two or three years" })],
]
const GROWTH = (policies) => [
  ["Agreements", [["Grant / Funding Agreements", "Terms, reporting dates and deliverables"], ["Memorandum of Understanding (MOU)", "Agreements with partners"], ["Partnership Agreements", "Consortia and implementing partners"], ["Volunteer Agreement", "Template for volunteers"], ["Employment Contract", "Template for staff"]]],
  ["Policies", policies.map((l) => [l, "From the Governance registers"])],
  ["Accreditations", [["Sector Accreditations / Permits", "Sector registrations, such as ECD or health"]]],
]

/** The My Documents tabs an NGO sees. Ids match the SME tabs so the page's start-tab logic still works. */
export function ngoDocumentTabs({ goals = new Set(), passport = [], policies = [] } = {}) {
  const tabs = [
    { id: "big", title: "Donor readiness", color: "#372C27", intro: "What donors and funders check first: registration, governance, finances and impact.", cats: DONOR_READINESS },
    { id: "fund", title: "Funders", color: "#2A8077", intro: "What each kind of funder asks for.", cats: FUNDERS },
  ]
  if (goals.has(NGO_GOAL_EARN_INCOME)) {
    tabs.push({ id: "passport", title: "Earn income", color: "#B0683A", intro: "What buyers ask for before you can supply them.", cats: passport })
  }
  tabs.push({ id: "growth", title: "Growth Suite", color: "#5E5A8C", intro: "The documents Growth Suite runs on.", cats: GROWTH(policies) })
  return tabs
}

/** Every label in the NGO tabs, for the expiry warnings. */
export const ngoDocumentLabels = (tabs) => [...new Set(tabs.flatMap((t) => t.cats.flatMap(([, docs]) => docs.map(([l]) => l))))]

// How long a document stays current after upload, when the check didn't read an expiry date from it.
// Documents without an entry (certificates, approvals, founding documents, agreements) don't expire.
export const NGO_VALIDITY_MONTHS = {
  "Tax Clearance Certificate": 12,
  "B-BBEE SED Beneficiary Affidavit": 12,
  "Bank Details Confirmation Letter": 3,
  "Certified IDs of Trustees / Board Members": 3,
  "Financial Statements": 12,
  "Management Accounts": 3,
  "Annual Budget": 12,
  "Annual / Impact Report": 12,
  "Trustee / Board Member List": 12,
  "Board Minutes and Resolutions": 12,
  "Funder / Partner References": 12,
  "Support Letters / Endorsements": 12,
  "CSD Registration Report": 12,
  "M&E Framework / Theory of Change": 24,
  "Conflict of Interest Policy": 24,
  "Financial Management Policy": 24,
  "Beneficiary Safeguarding & Protection Policy": 24,
  "Employee Code of Conduct": 24,
  "Privacy & Data Protection Policy": 24,
}

const addMonths = (d, n) => { const x = new Date(d.getTime()); x.setMonth(x.getMonth() + n); return x }
const endOfMonth = (y, m) => new Date(y, m + 1, 0, 23, 59, 59) // m is 0-based

/**
 * When the DSD annual report is next due: 9 months after the financial year end.
 * fyEnd is "YYYY-MM" (or "MM"). If the last report was uploaded after the latest year end, the next one is due a year later.
 */
export function dsdReportDue(fyEnd, uploadedAt, now = new Date()) {
  const m = /^(?:\d{4}-)?(\d{1,2})$/.exec(String(fyEnd || "").trim())
  if (!m) return uploadedAt ? addMonths(uploadedAt, 12) : null
  const month = Number(m[1]) - 1
  if (month < 0 || month > 11) return uploadedAt ? addMonths(uploadedAt, 12) : null
  let lastEnd = endOfMonth(now.getFullYear(), month)
  if (lastEnd > now) lastEnd = endOfMonth(now.getFullYear() - 1, month)
  let due = addMonths(lastEnd, 9)
  if (uploadedAt && uploadedAt > lastEnd) due = addMonths(due, 12)
  return due
}

/** The expiry date the NGO view uses when the document check gave none. Null when the document doesn't expire. */
export function ngoExpiryDate(label, uploadedAt, fyEnd, now = new Date()) {
  if (label === "Annual NPO Report to DSD") return dsdReportDue(fyEnd, uploadedAt, now)
  const months = NGO_VALIDITY_MONTHS[label]
  if (!months || !uploadedAt) return null
  return addMonths(uploadedAt, months)
}

/** Reads the upload time stored with a document (a Firestore timestamp, a date string or a Date). */
export function uploadedAtOf(documents = {}, docId) {
  const v = documents?.[`${docId}UpdatedAt`] ?? documents?.[`${docId}_uploadedAt`]
  if (!v) return null
  if (v instanceof Date) return v
  if (typeof v.toDate === "function") return v.toDate()
  if (typeof v.seconds === "number") return new Date(v.seconds * 1000)
  const t = new Date(v)
  return isNaN(t.getTime()) ? null : t
}

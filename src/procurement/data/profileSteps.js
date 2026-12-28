/**
 * "Our profile" in short steps: the organisation, its goals, then a few questions for each module those goals open
 * (prototype approved by the product owner, 23 Dec 2026). Answers keep the places they were saved in before,
 * so matching, reports and the portal hand-off read them as they always did.
 */
import { BRAND } from "../../design/kit"
import { modulesFor } from "./modules"

export const PROVINCES = ["Eastern Cape", "Free State", "Gauteng", "KwaZulu-Natal", "Limpopo", "Mpumalanga", "North West", "Northern Cape", "Western Cape"]
const SECTORS = ["Agriculture & Agro-processing", "Energy, Oil & Utilities", "FMCG & Retail", "Financial Services & Banking", "Healthcare & Pharmaceuticals", "Manufacturing & Industrial", "Mining & Metals", "Public Sector & Parastatals", "Telecommunications & Technology", "Transport & Logistics"]
export const CATEGORIES = [
  "Catering & Hospitality", "Cleaning & Waste Management", "Construction & Civil Works", "Engineering & Fabrication", "Facilities Management", "Financial Services & Auditing",
  "Human Resources & Training", "Industrial Equipment & Spares", "Information Technology", "Legal & Advisory Services", "Logistics & Freight", "Marketing & Communications",
  "Mining Consumables & Drilling", "PPE & Safety Equipment", "Security & Guarding Services", "Travel & Transport",
]
const ACCREDITATIONS = [
  "ISO 9001 (Quality Management)", "ISO 14001 (Environmental)", "ISO 45001 (Occupational Health & Safety)", "SABS Approved", "CIDB Contractor Grading (Civil/Works)",
  "DMR / MQA Mining Safety Clearance", "SETA / QCTO Accredited Provider", "ICASA Telecommunications License", "PSiRA Registered (Security)",
]

// [saved value, what people read]
const BBBEE = [
  ["Level 1 (Highest Recognition)", "Level 1"],
  ["Level 1 or 2 (Preferred)", "Level 1 or 2"],
  ["Level 1 to 4 (Enterprise Baseline)", "Level 1 to 4"],
  ["Any Compliant Level (1 to 8)", "Any level, 1 to 8"],
  ["No Minimum Restriction", "No minimum"],
]

// type: text (default) | email | url | tel | number | long | select | many | ticks | yesno. `more`: behind "More details".
const ORGANISATION = [
  { path: "organisation.legalName", label: "Registered name", required: true },
  { path: "organisation.tradingName", label: "Trading name" },
  { path: "organisation.registrationNumber", label: "Company registration number" },
  { path: "organisation.industry", label: "Sector", type: "select", options: SECTORS, required: true },
  { path: "organisation.primaryContact.name", label: "Main contact", required: true },
  { path: "organisation.primaryContact.email", label: "Contact email", type: "email", required: true },
  { path: "organisation.primaryContact.phone", label: "Contact phone", type: "tel" },
  // Matching reads the second place, which no question filled in before
  { path: "demandContext.selectedProvinces", also: "organisation.operatingGeographies", label: "Provinces you work in", type: "many", options: PROVINCES },
]

const PROCUREMENT = [
  { path: "demandContext.categories", label: "What do you buy?", type: "many", options: CATEGORIES, own: "Add something else", required: true },
  { path: "requirements.minBBBEELevel", label: "Lowest B-BBEE level you accept", type: "select", options: BBBEE, hint: "Leave this blank and B-BBEE levels play no part in your matches." },
  { path: "requirements.ownershipPrefs", label: "Do you prefer suppliers with certain ownership?", type: "many", options: ["Black-owned", "Women-owned", "Youth-owned", "Disability-owned"], hint: "Your choice. Choose none and ownership plays no part in your matches." },
  { path: "demandContext.typicalOrderRange", label: "Usual order size", placeholder: "R100 000 to R5 million" },
  { path: "demandContext.annualSpendRange", label: "Yearly spend with suppliers", placeholder: "R50 million" },
  {
    label: "Documents you ask suppliers for",
    type: "ticks",
    ticks: [
      ["requirements.mandatoryCIPC", "CIPC registration"],
      ["requirements.mandatoryTax", "SARS tax PIN"],
      ["requirements.mandatoryCOIDA", "COIDA letter of good standing"],
      ["requirements.mandatoryBankLetter", "Bank confirmation letter"],
    ],
  },
  { more: true, path: "requirements.requiredAccreditations", label: "Accreditations you ask for", type: "many", options: ACCREDITATIONS, own: "Add another accreditation" },
  { more: true, path: "requirements.minInsurance", label: "Public liability cover", type: "select", options: ["No Minimum Requirement", "R 1,000,000", "R 5,000,000", "R 10,000,000", "R 20,000,000+"].map((v) => [v, v === "No Minimum Requirement" ? "No minimum" : v.replace(/,/g, " ").replace("R ", "R")]) },
  { more: true, path: "demandContext.paymentTerms", label: "When you pay suppliers", type: "select", options: [["15 Days (SMME Fast-track)", "15 days"], ["30 Days from Invoice", "30 days from invoice"], ["60 Days from Statement", "60 days from statement"]] },
  { more: true, path: "demandContext.localRadius", label: "How near suppliers should be", placeholder: "Within 50 km of our sites" },
  { more: true, path: "demandContext.deliveryModePreference", label: "How work is delivered", type: "select", options: [["On-site", "On site"], ["Hybrid", "On site and remote"], ["Remote", "Remote"]] },
  { more: true, path: "decisionProcess.approverRole", label: "Who approves a supplier", placeholder: "Name and job title" },
  { more: true, path: "decisionProcess.approvalThreshold", label: "They can approve up to", type: "select", options: ["R 500,000", "R 2,000,000", "R 5,000,000", "R 20,000,000"].map((v) => [v, v.replace(/,/g, " ").replace("R ", "R")]).concat([["Unlimited (Executive Delegation)", "Any amount"]]) },
  { more: true, path: "decisionProcess.technicalReviewer", label: "Who checks technical and safety work", placeholder: "Name and job title" },
  { more: true, path: "currentEnvironment.primaryERP", label: "System you keep supplier records in", type: "select", options: [["SAP S/4HANA"], ["SAP ECC 6.0"], ["SAP Ariba"], ["Coupa"], ["Oracle Cloud ERP / Fusion"], ["Microsoft Dynamics 365"], ["Vendor Master Spreadsheets", "Spreadsheets"], ["Custom In-house Sourcing Suite", "Our own system"], ["Other Enterprise Sourcing Suite", "Another system"]] },
  { more: true, path: "currentEnvironment.portalUrl", label: "Your supplier registration page", type: "url", placeholder: "https://" },
  { more: true, path: "currentEnvironment.vendorMasterEmail", label: "Supplier records email", type: "email" },
  { more: true, path: "demandContext.onboardingInstructions", label: "What suppliers should know before they register", type: "long" },
]

const ESD = [
  { path: "supplierDevelopment.help", label: "What help do you give?", type: "many", options: ["Business coaching", "Compliance help", "Funding or grants", "Equipment", "Faster payment", "Skills training", "Access to contracts"], own: "Add another kind of help", required: true },
  { path: "supplierDevelopment.whoFor", label: "Who do you support?", type: "many", options: ["Our own suppliers", "Businesses near our sites", "Black-owned businesses", "Women-owned businesses", "Youth-owned businesses"] },
  { path: "supplierDevelopment.yearlyTarget", label: "Businesses you want to support each year", type: "number" },
  { path: "decisionProcess.esdManager", label: "Who leads this work", placeholder: "Name and job title" },
]

const PRIVACY = [
  { path: "dataConsent.agreedToBenchmark", label: "May BIG include your supplier readiness gaps and delivery times in combined, anonymous comparisons?", type: "yesno", required: true },
  { path: "dataConsent.policySignedBy", label: "Answered by", placeholder: "Name and job title", required: true },
]

const QUESTIONS = { procurement: PROCUREMENT, esd: ESD }

export const get = (from, path) => path.split(".").reduce((o, k) => o?.[k], from)
const filled = (v) => (Array.isArray(v) ? v.length > 0 : typeof v === "boolean" ? true : !!String(v ?? "").trim())

/** What a question shows now: the unsaved edit, else the saved answer. Documents start ticked, as before. */
export function answer(field, profile = {}, draft = {}, path = field.path) {
  if (path in draft) return draft[path]
  const saved = get(profile, path)
  if (field.type === "ticks") return saved !== undefined ? saved !== false : path.endsWith("BankLetter") ? get(profile, "requirements.mandatoryBank") !== false : true
  if (field.also && !filled(saved)) return get(profile, field.also)
  return saved
}

export const missing = (fields = [], profile, draft) => fields.filter((f) => f.required && !filled(answer(f, profile, draft)))

/** The steps this organisation has to do. Modules that aren't open yet are listed, but ask nothing and count for nothing. */
export function profileSteps(goals = [], profile = {}) {
  const step = (id, title, colour, fields) => ({ id, title, colour, fields, done: missing(fields, profile, {}).length === 0 })
  const on = goals.length ? modulesFor(goals) : []
  return [
    step("organisation", "Our organisation", BRAND.birch, ORGANISATION),
    { id: "goals", title: "What we want to do", colour: BRAND.birch, done: goals.length > 0 },
    ...on.filter((m) => QUESTIONS[m.id]).map((m) => step(m.id, m.label, m.colour, QUESTIONS[m.id])),
    step("privacy", "Privacy", BRAND.birch, PRIVACY),
    ...on.filter((m) => m.soon).map((m) => ({ id: m.id, title: m.label, colour: m.colour, soon: true, done: false })),
  ]
}

export function profileProgress(goals, profile) {
  const steps = profileSteps(goals, profile).filter((s) => !s.soon)
  return Math.round((steps.filter((s) => s.done).length / steps.length) * 100)
}

const TENDER_NAMES = {
  "requirements.mandatoryCIPC": "Company Registration Certificate",
  "requirements.mandatoryTax": "Tax Clearance Certificate",
  "requirements.mandatoryCOIDA": "COIDA Letter of Good Standing",
  "requirements.mandatoryBankLetter": "Bank Details Confirmation Letter",
}
/** The documents this corporate has said it asks suppliers for, by their names on a tender. Only saved answers count. */
export const documentsAsked = (profile = {}) => Object.keys(TENDER_NAMES).filter((path) => get(profile, path) === true).map((path) => TENDER_NAMES[path])

/** Contact details given at sign-up, for questions with no saved answer yet: { path: value }. */
export function fromSignUp(profile = {}, account) {
  const known = { "organisation.primaryContact.name": account?.username, "organisation.primaryContact.email": account?.email }
  return Object.fromEntries(Object.entries(known).filter(([path, v]) => filled(v) && !filled(get(profile, path))))
}

/** The answers of one step, in the shape they are saved in: { organisation: {...}, demandContext: {...} } */
export function toSave(step, profile, draft, now = new Date()) {
  const out = {}
  const put = (path, value) => {
    if (value === undefined) return
    const keys = path.split(".")
    const last = keys.pop()
    keys.reduce((o, k) => (o[k] = o[k] || {}), out)[last] = typeof value === "string" ? value.trim() : value
  }
  step.fields.forEach((f) => {
    if (f.type === "ticks") return f.ticks.forEach(([path]) => put(path, answer(f, profile, draft, path)))
    const value = answer(f, profile, draft)
    put(f.path, value)
    if (f.also) put(f.also, value)
  })
  if (step.id === "privacy") put("dataConsent.signedAt", now.toISOString())
  return out
}

/** A problem to fix before saving, by field path. */
export function problems(step, profile, draft) {
  const out = {}
  missing(step.fields, profile, draft).forEach((f) => { out[f.path] = f.type === "many" ? "Choose at least one" : f.type === "select" || f.type === "yesno" ? "Choose an answer" : "Fill this in" })
  step.fields.forEach((f) => {
    const v = String((f.path && answer(f, profile, draft)) ?? "").trim()
    if (!v) return
    if (f.type === "email" && !/^\S+@\S+\.\S+$/.test(v)) out[f.path] = "Check this email address"
    if (f.type === "url" && !/^https?:\/\/\S+\.\S+/i.test(v)) out[f.path] = "Start with https://"
  })
  return out
}

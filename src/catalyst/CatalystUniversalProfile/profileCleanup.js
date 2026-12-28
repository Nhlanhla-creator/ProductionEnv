/**
 * Two clean-ups for saved catalyst profiles (28 Dec 2026).
 *
 * 1. Sample entries. Before #235, a new catalyst profile started with a made-up organisation ("Ubuntu Catalyst
 *    Hub"): four documents marked as uploaded, a contact person and an address. Catalysts that saved their profile
 *    then kept them, so the summary said "Uploaded" for files that never existed. `withoutSamples` removes exactly
 *    those values, and nothing a catalyst typed itself. Saving the profile afterwards removes them for good.
 *
 * 2. Codes as words. The summary showed saved codes ("medium_enterprise", "sd", "early_trading"). `labelFor` gives
 *    the words from the same lists the form uses, and turns an unknown code into plain words.
 */
import {
  COMPANY_SIZES, DELIVERY_MODES, HOW_DID_YOU_HEAR, INDUSTRY_SECTORS_CATALYST, INTAKE_STATUSES, LEGAL_ENTITIES_SA,
  LIFECYCLE_STAGES_CATALYST, ORGANISATION_TYPES, ORGANISATIONAL_ARRANGEMENTS, PARTICIPATION_COST_MODELS,
  PRIMARY_MANDATES_BY_TYPE, PROGRAMME_FORMATS, PROGRAMME_TYPES,
} from "./catalystTaxonomy"

// ---------- 1. Sample entries ----------
export const SAMPLE_FILES = [
  "CIPC_Registration_Ubuntu_Catalyst.pdf",
  "SARS_Tax_Compliance_PIN_2026.pdf",
  "BBBEE_Sworn_Affidavit_EME_2026.pdf",
  "Ubuntu_Catalyst_Hub_Capability_Deck_2026.pdf",
]
const SAMPLE_VALUES = {
  entityOverview: {
    registeredName: "Catalyst Innovation Hub (Pty) Ltd", tradingName: "Ubuntu Catalyst Hub", registrationNumber: "2021/456789/07",
    website: "https://ubuntuhub.example.org",
    briefDescription: "We provide structured acceleration, enterprise and supplier development pipelines for local high-growth SMEs/NGOs.",
  },
  contactDetails: {
    businessEmail: "info@ubuntuhub.example.org", businessTel: "11 555 0199", physicalAddress: "12 Innovation Boulevard, Rosebank",
    primaryName: "Nomsa", primarySurname: "Dlamini", primaryPosition: "Hub Director", primaryMobile: "82 555 0100",
    primaryEmail: "nomsa@ubuntuhub.example.org", linkedInPage: "https://linkedin.com/company/ubuntu-catalyst-hub",
  },
}
const SAMPLE_TAX_PIN = "9876543210"

/** A document entry that is one of the old samples: a sample file name and no file behind it. */
export const isSampleDocument = (entry) =>
  Boolean(entry && typeof entry === "object" && !Array.isArray(entry) && SAMPLE_FILES.includes(entry.fileName) && !entry.url && !entry.path)

export function withoutSamples(formData) {
  if (!formData || typeof formData !== "object") return formData
  const out = { ...formData }
  if (out.documentUpload && typeof out.documentUpload === "object") {
    const docs = { ...out.documentUpload }
    Object.keys(docs).forEach((k) => { if (isSampleDocument(docs[k])) delete docs[k] })
    out.documentUpload = docs
  }
  Object.entries(SAMPLE_VALUES).forEach(([section, samples]) => {
    if (!out[section] || typeof out[section] !== "object") return
    const next = { ...out[section] }
    Object.entries(samples).forEach(([field, sample]) => { if (next[field] === sample) next[field] = "" })
    out[section] = next
  })
  if (out.documentUpload?.tax_clearance?.taxPin === SAMPLE_TAX_PIN && !out.documentUpload.tax_clearance.url) {
    out.documentUpload = { ...out.documentUpload }
    delete out.documentUpload.tax_clearance
  }
  return out
}

// ---------- 2. Codes as words ----------
/** "Fixed Cohort (Structured intake, joint curriculum)" reads as "Fixed Cohort" in the summary. */
const short = (label) => String(label).replace(/\s*\((?!pty\)).*\)\s*$/i, "").trim() || String(label)
const table = (list) => Object.fromEntries((list || []).map((o) => [o.value ?? o.id, short(o.label)]))
const mandates = Object.values(PRIMARY_MANDATES_BY_TYPE || {}).flat()

const LISTS = {
  organisationType: table(ORGANISATION_TYPES),
  organisationalArrangement: table(ORGANISATIONAL_ARRANGEMENTS),
  legalEntityType: { ...table(LEGAL_ENTITIES_SA), pty_ltd: "Private company ((Pty) Ltd)" },
  industrySector: table(INDUSTRY_SECTORS_CATALYST),
  sector: table(INDUSTRY_SECTORS_CATALYST),
  companySize: { ...table(COMPANY_SIZES), micro_enterprise: "Micro enterprise", small_enterprise: "Small enterprise", medium_enterprise: "Medium enterprise", large_enterprise: "Large enterprise" },
  referralSource: table(HOW_DID_YOU_HEAR),
  programmeType: table(PROGRAMME_TYPES),
  programmeFormat: table(PROGRAMME_FORMATS),
  deliveryMode: table(DELIVERY_MODES),
  participationCost: table(PARTICIPATION_COST_MODELS),
  primaryMandate: table(mandates),
  intakeStatus: table(INTAKE_STATUSES),
  lifecycle: table(LIFECYCLE_STAGES_CATALYST),
  geographicScope: { national: "National (all of South Africa)", provincial: "Provincial", local: "Local or community", pan_african: "Pan-African" },
  applicationWindow: { rolling: "Rolling intake (always open)", fixed_window: "Fixed dates", tba: "Dates to be announced" },
}

/** Plain words for a code nobody listed: "medium_enterprise" → "Medium enterprise". */
export const plainWords = (code) => {
  const s = String(code ?? "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim()
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : ""
}

/** The words for a saved value of a field; text a catalyst typed comes back as it was. */
export function labelFor(field, value) {
  if (value === null || value === undefined || value === "") return value
  if (Array.isArray(value)) return value.map((v) => labelFor(field, v)).filter(Boolean)
  const known = LISTS[field]?.[value]
  if (known) return known
  const s = String(value)
  return /^[a-z0-9]+(?:[_-][a-z0-9]+)*$/.test(s) && !/^\d+$/.test(s) && s.length <= 40 && (s.includes("_") || LISTS[field]) ? plainWords(s) : s
}

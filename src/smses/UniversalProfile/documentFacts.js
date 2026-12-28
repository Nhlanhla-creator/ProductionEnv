/**
 * Which documents a company has on record. Reads a full profile, or the summary other members see, which holds only the answers.
 * No Firebase here, so BIG's server uses it to make the summary (companySummary.js).
 */
import { getDocumentUrlFromAnyLocation } from "../../utils/documentLocations"
import { getDocumentId } from "../../utils/documentMapping"

export const NOT_PROVIDED = "Not provided"
export const blank = (v) => v === null || v === undefined || ["", "-", "not specified", "not provided"].includes(String(v).trim().toLowerCase())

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

/** For the summary: "uploaded" or "stated" for each core document there is something for. Never the file or the number. */
export const coreDocumentsHeld = (profile = {}) => {
  const places = SECTIONS.map((s) => profile?.[s] || {})
  return Object.fromEntries(CORE_DOCUMENTS.map(({ id, keys, numbers }) => [
    id, places.some((p) => keys.some((k) => hasFile(p[k]))) ? "uploaded" : places.some((p) => numbers.some((k) => !blank(p[k]))) ? "stated" : null,
  ]).filter(([, v]) => v))
}

/** Each core document with what is on record for it. */
export const documentsOnRecord = (profile = {}) => {
  const held = isSummary(profile) ? profile.coreDocuments || {} : coreDocumentsHeld(profile)
  return CORE_DOCUMENTS.map(({ id, label, number }) => ({
    id, label, uploaded: held[id] === "uploaded", status: held[id] === "uploaded" ? "Uploaded" : held[id] ? `${number}, no document` : NOT_PROVIDED,
  }))
}

/** Every summary says what is on record; no full profile has this field. */
const isSummary = (p) => !!p?.onRecord

export const TENDER_DOCUMENTS = [
  "Company Registration Certificate", "Tax Clearance Certificate", "B-BBEE Certificate", "COIDA Letter of Good Standing", "Bank Details Confirmation Letter",
  "Financial Statements", "Company Profile / Brochure", "Industry Accreditations", "Client references / Support Letters",
];

/**
 * One document's status from My Documents: verified, checking (uploaded, not yet checked), rejected or missing.
 * A summary can't say "rejected": that a document has a problem is between the company and BIG.
 */
export const docStatusFrom = (profile) => (label) => {
  if (isSummary(profile)) return (profile.documentsReady || []).includes(label) ? "checking" : "missing"
  const url = getDocumentUrlFromAnyLocation(label, profile)
  if (!url) return "missing"
  const v = profile.verification?.[getDocumentId(label)]?.status
  return v === "verified" || v === "verified:not_audited" ? "verified" : v && v !== "pending" ? "rejected" : "checking"
}
/** For the summary: the documents a tender can ask for that are ready to send. */
export const documentsReady = (profile) => TENDER_DOCUMENTS.filter((label) => ["verified", "checking"].includes(docStatusFrom(profile)(label)))

/**
 * The CMF's documents: which ones there are, how they are grouped, and how a saved file is read.
 * The names must match the rules in BIG's document check (`validateCMFDocument`, big-functions): a name it
 * doesn't know can't be checked. Until 28 Dec 2026 that stopped 11 of these 13 from being uploaded at all.
 */
const doc = (id, label, need, multiple = false) => ({ id, label, need, multiple })
/** Saved by the profile form; listed here only when there is a file, so nothing on file is hidden. */
const fromProfile = (id, label) => ({ ...doc(id, label, "Added on your profile", true), whenOnFile: true })

export const CMF_GROUPS = [
  { id: "firm", title: "Your firm", color: "#372C27", intro: "Shows that your firm exists, who runs the account, and that they may act for it.", docs: [
    doc("cipcRegistration", "Entity Registration Document", "Needed. Certificate of incorporation, or the same from your country"),
    doc("idVerification", "Identity Verification of Account Holder", "Needed. ID or passport of the person who runs this account"),
    doc("authorityToRepresent", "Authority to Represent the Organisation", "If asked. Letter of authority or a resolution"),
    doc("proofOfAddress", "Proof of Business Address", "If asked. Utility bill or bank statement, under three months old"),
  ] },
  { id: "credentials", title: "Credentials and mandates", color: "#2A8077", intro: "Backs up the services you offer and the partners you act for.", docs: [
    doc("fspLicence", "Licence / Regulatory Authorisation Evidence", "Needed if your services require a licence, such as an FSP licence", true),
    doc("formalMandate", "Formal Funder, Buyer or Programme Mandate", "Needed if you act for a funder, buyer or programme", true),
    doc("industryAccreditations", "Qualification, Accreditation or Membership", "Needed for BIG to mark a credential as checked", true),
    doc("isoCertifications", "ISO Certifications", "Optional", true),
  ] },
  { id: "compliance", title: "Tax, insurance and bank", color: "#B0683A", intro: "Some programmes and corporates ask for these before you start work with them.", docs: [
    doc("taxCompliancePin", "Tax Compliance Evidence", "Optional. SARS tax compliance PIN or certificate"),
    doc("bbbeeCertificate", "B-BBEE Certificate or Affidavit", "Optional. Certificate or sworn affidavit"),
    doc("vatCertificate", "VAT Certificate", "Optional. If you are registered for VAT"),
    doc("professionalIndemnityInsurance", "Professional Indemnity Insurance", "Optional. Schedule or certificate of cover"),
    doc("bankAccountConfirmation", "Bank Account Confirmation", "Needed before BIG pays you, if that applies"),
  ] },
  { id: "services", title: "Services and track record", color: "#5E5A8C", intro: "Helps SMEs/NGOs see what you do and how you work.", docs: [
    doc("companyProfile", "Company Brochure, Case Studies & References", "Optional. Supports your public profile", true),
    doc("serviceAgreementTerms", "Service Agreement / Standard Engagement Terms", "Optional. Your standard terms", true),
    doc("capabilityStatement", "Capability Statement", "Optional"),
    fromProfile("logo", "Company Logo"), fromProfile("brochure", "Brochure"), fromProfile("caseStudies", "Case Studies"),
    fromProfile("clientReferences", "Client References"), fromProfile("serviceCatalogue", "Service Catalogue"),
  ] },
]
export const CMF_DOCUMENTS = CMF_GROUPS.flatMap((g) => g.docs)
export const byLabel = (label) => CMF_DOCUMENTS.find((d) => d.label === label)

const REFUSED = ["wrong_type", "name_mismatch", "incomplete", "rejected", "expired"]
const isLink = (v) => typeof v === "string" && /^https?:\/\//i.test(v)

/** The saved list for one document: My Documents first, then what the profile form saved. */
export function savedList(profile, id) {
  const raw = profile?.documents?.[id] ?? profile?.formData?.documents?.[id]
  return Array.isArray(raw) ? raw : raw ? [raw] : []
}

/** Files that can be opened. `index` is the place in the saved list, so a change reaches the right one. */
export function filesOf(profile, label) {
  const d = byLabel(label)
  if (!d) return []
  const files = savedList(profile, d.id).map((item, index) => {
    const url = typeof item === "string" ? item : item?.url || item?.downloadURL
    const status = typeof item === "string" ? "" : item?.validationStatus || ""
    // Older files were saved as a bare storage address, which must never be shown as the name (CMF-04).
    const name = typeof item === "string" ? "" : item?.customName || item?.name || item?.filename || ""
    return { index, url: isLink(url) ? url : "", name: isLink(name) || /%2F|token=/.test(name) ? "" : name, message: item?.message || "",
      status: /^verified/.test(status) ? "verified" : REFUSED.includes(status) ? "rejected" : "checking" }
  }).filter((f) => f.url)
  return files.map((f, i) => ({ ...f, name: f.name || (files.length > 1 ? `${label} ${i + 1}` : label) }))
}

export function statusOf(profile, label) {
  const files = filesOf(profile, label)
  if (!files.length) return "missing"
  if (files.some((f) => f.status === "rejected")) return "rejected"
  return files.every((f) => f.status === "verified") ? "verified" : "checking"
}

/** The saved list after a new file: one document is replaced, a list is added to or replaced at `index`. */
export function withFile(list, file, { multiple, index = null }) {
  if (!multiple) return [file]
  return index === null ? [...list, file] : list.map((x, i) => (i === index ? file : x))
}

export const nameOf = (profile) => profile?.formData?.business?.registeredName || profile?.registeredName || profile?.companyName || ""

/** The tabs as the shared documents page (UnifiedDocuments) reads them. */
export const tabsFor = (profile) => CMF_GROUPS.map((g) => ({
  id: g.id, title: g.title, color: g.color, intro: g.intro,
  cats: [[g.title, g.docs.filter((d) => !d.whenOnFile || filesOf(profile, d.label).length).map((d) => [d.label, d.need])]],
}))

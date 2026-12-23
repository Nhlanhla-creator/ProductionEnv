/* ════════════════════════════════════════════════════════════════════════════
   BIG Score for NGOs: donor readiness (23 Dec 2026).
   Five lenses, 100 points, worked out only from what the NGO has entered and uploaded:
     Compliance 25 · Governance 20 · Funding readiness 25 · Impact 15 · Legitimacy 15
   No AI and no guesses: every point comes from a document on record or a profile answer.
   A document that has expired or failed its check scores nothing. An uploaded document that BIG
   hasn't checked yet scores, but marks the score "provisional".
   Gate: without an NPO certificate the score is capped at 40, because most funders can't fund
   an unregistered organisation.
   Pure function, kept apart from the SME engine (src/smses/SMSEDashboard/score-engine.js) so the two
   don't clash; it can move to the server with that engine later.
   ════════════════════════════════════════════════════════════════════════ */
import { getDocumentId } from "../../utils/documentMapping"
import { NGO_NEW_DOCUMENT_IDS, NGO_PRIVATE_DOCUMENTS, ngoExpiryDate, uploadedAtOf } from "./ngoDocuments"

export const NGO_GATE_CAP = 40
export const NGO_GATE_DOCUMENT = "NPO Registration Certificate"

// Same thresholds as the BIG Score bands.
export const NGO_BANDS = [
  { min: 91, label: "Excellent" },
  { min: 81, label: "Strong" },
  { min: 61, label: "Donor-ready" },
  { min: 41, label: "Building" },
  { min: 0, label: "Getting started" },
]
export const ngoBand = (score) => NGO_BANDS.find((b) => score >= b.min).label

const REJECTED = ["wrong_type", "name_mismatch", "incomplete", "rejected", "expired"]
const DOCS = "/my-documents"
const section = (id) => `/profile?section=${id}`

export const documentIdOf = (label) => NGO_NEW_DOCUMENT_IDS[label] || getDocumentId(label)

/**
 * A document's state for scoring: "checked", "uploaded" (not checked yet), "expired", "rejected" or "missing".
 * privateFiles: { count, newest } for documents kept in private storage (certified trustee IDs).
 */
export function documentState(profile = {}, label, { privateFiles = null, now = new Date() } = {}) {
  const fyEnd = profile.entityOverview?.financialYearEnd
  if (NGO_PRIVATE_DOCUMENTS.includes(label)) {
    if (!privateFiles || !privateFiles.count) return "missing"
    const due = ngoExpiryDate(label, privateFiles.newest, fyEnd, now)
    return due && due <= now ? "expired" : "uploaded"
  }
  const id = documentIdOf(label)
  const value = profile.documents?.[id]
  const has = Array.isArray(value) ? value.some((v) => (typeof v === "string" ? v : v?.url)) : Boolean(value)
  if (!has) return "missing"
  const check = profile.verification?.[id] || {}
  if (REJECTED.includes(check.status)) return check.status === "expired" ? "expired" : "rejected"
  const explicit = check.expiryDate || check.validUntil || profile.documents?.[`${id}_expiry`]
  const expiry = explicit ? new Date(explicit) : ngoExpiryDate(label, uploadedAtOf(profile.documents, id), fyEnd, now)
  if (expiry && !isNaN(expiry.getTime()) && expiry <= now) return "expired"
  return check.status === "verified" || check.status === "verified:not_audited" ? "checked" : "uploaded"
}

const amount = (v) => parseFloat(String(v ?? "").replace(/[^\d.-]/g, "")) || 0
const named = (list) => (Array.isArray(list) ? list.filter((p) => p && String(p.name || p.fullName || "").trim()) : [])

// The income sources in Financial Overview (current year).
export const INCOME_KEYS = ["philanthropicGrants", "corporateDonations", "governmentSubsidies", "publicDonations", "serviceContractFees", "socialEnterpriseSales", "membershipFees", "investmentIncome", "otherIncome"]

/** Income spread: how many sources bring money in, and the biggest source's share (0 to 1). */
export function incomeSpread(financial = {}) {
  const values = INCOME_KEYS.map((k) => amount(financial[`incomeAmount_${k}`])).filter((v) => v > 0)
  const total = values.reduce((a, b) => a + b, 0)
  return { sources: values.length, topShare: total ? Math.max(...values) / total : 0 }
}

/** Months of unrestricted cash at the current monthly spend, or null when either figure is missing. */
export function runwayMonths(financial = {}) {
  const burn = amount(financial.monthlyOperatingExpenditure)
  if (!(burn > 0) || !String(financial.unrestrictedCash ?? "").trim()) return null
  return amount(financial.unrestrictedCash) / burn
}

// One scored item. state: "met", "part", "missing", or a document state.
const doc = (profile, opts, label, max, fix = DOCS) => {
  const state = documentState(profile, label, opts)
  const points = state === "checked" || state === "uploaded" ? max : 0
  return { label, max, points, state, fix, kind: "document" }
}
const answer = (label, max, points, state, fix, hint = "") => ({ label, max, points, state, fix, hint, kind: "answer" })

/** Works out the NGO's donor-readiness score from its saved profile. */
export function scoreNgoDonorReadiness(profile = {}, opts = {}) {
  const fin = profile.financialOverview || {}
  const gov = profile.ownershipManagement || {}
  const members = Math.max(named(gov.directors).length, named(gov.governingBody).length)
  const spread = incomeSpread(fin)
  const runway = runwayMonths(fin)
  const programmes = (profile.productsServices?.offerings || []).filter((o) => o && /programme/i.test(o.offeringType || "") && String(o.name || "").trim())
  const withBeneficiaries = programmes.filter((o) => (o.targetBeneficiaryGroups || []).length > 0)
  const website = String(profile.contactDetails?.website || "").trim()
  const funders = Array.isArray(fin.keyFunders) ? fin.keyFunders.filter((f) => f && String(f.name || f.funderName || "").trim()) : []

  const lenses = [
    {
      id: "compliance", name: "Compliance", max: 25,
      intro: "Registered, tax-approved and up to date with DSD.",
      items: [
        doc(profile, opts, "NPO Registration Certificate", 6),
        doc(profile, opts, "SARS PBO Approval Letter", 4),
        doc(profile, opts, "SARS Section 18A Approval Letter", 3),
        doc(profile, opts, "Annual NPO Report to DSD", 5),
        doc(profile, opts, "Tax Clearance Certificate", 4),
        doc(profile, opts, "Bank Details Confirmation Letter", 3),
      ],
    },
    {
      id: "governance", name: "Governance", max: 20,
      intro: "A real governing body, a founding document and the core policies.",
      items: [
        members >= 3
          ? answer("Governing body of 3 or more", 5, 5, "met", section("ownershipManagement"))
          : answer("Governing body of 3 or more", 5, members ? 2 : 0, members ? "part" : "missing", section("ownershipManagement"), members ? `${members} named so far` : ""),
        doc(profile, opts, "Constitution / MOI / Trust Deed", 4),
        doc(profile, opts, "Certified IDs of Trustees / Board Members", 2),
        doc(profile, opts, "Board Minutes and Resolutions", 3),
        doc(profile, opts, "Conflict of Interest Policy", 2),
        doc(profile, opts, "Financial Management Policy", 2),
        doc(profile, opts, "Beneficiary Safeguarding & Protection Policy", 2),
      ],
    },
    {
      id: "funding", name: "Funding readiness", max: 25,
      intro: "Sound finances, more than one source of income and money in reserve.",
      items: [
        doc(profile, opts, "Financial Statements", 8),
        doc(profile, opts, "Annual Budget", 5),
        doc(profile, opts, "Management Accounts", 4),
        spread.sources >= 2 && spread.topShare <= 0.7
          ? answer("Income from more than one source", 4, 4, "met", section("financialOverview"))
          : answer("Income from more than one source", 4, spread.sources >= 2 ? 2 : 0, spread.sources >= 2 ? "part" : "missing", section("financialOverview"),
            spread.sources >= 2 ? `Largest source is ${Math.round(spread.topShare * 100)}% of income` : spread.sources === 1 ? "One source so far" : "Add your income by source"),
        runway === null
          ? answer("Three months or more of reserves", 4, 0, "missing", section("financialOverview"), "Add unrestricted cash and monthly spend")
          : answer("Three months or more of reserves", 4, runway >= 6 ? 4 : runway >= 3 ? 3 : runway >= 1 ? 1 : 0, runway >= 3 ? "met" : "part", section("financialOverview"), `${runway.toFixed(1)} months`),
      ],
    },
    {
      id: "impact", name: "Impact", max: 15,
      intro: "What you do, for whom, and how you show results.",
      items: [
        doc(profile, opts, "Annual / Impact Report", 5),
        doc(profile, opts, "M&E Framework / Theory of Change", 5),
        withBeneficiaries.length
          ? answer("Programmes with their beneficiaries", 5, 5, "met", section("productsServices"))
          : answer("Programmes with their beneficiaries", 5, programmes.length ? 2 : 0, programmes.length ? "part" : "missing", section("productsServices"), programmes.length ? "Add who each programme serves" : ""),
      ],
    },
    {
      id: "legitimacy", name: "Legitimacy", max: 15,
      intro: "Easy to find, easy to check, with people who vouch for you.",
      items: [
        website ? answer("Website", 4, 4, "met", section("contactDetails")) : answer("Website", 4, 0, "missing", section("contactDetails")),
        doc(profile, opts, "Organisational Strategy / Funding Presentation", 3),
        doc(profile, opts, "Funder / Partner References", 4),
        doc(profile, opts, "Support Letters / Endorsements", 2),
        funders.length ? answer("Current or past funders listed", 2, 2, "met", section("financialOverview")) : answer("Current or past funders listed", 2, 0, "missing", section("financialOverview")),
      ],
    },
  ].map((lens) => ({ ...lens, score: lens.items.reduce((a, i) => a + i.points, 0) }))

  const raw = lenses.reduce((a, l) => a + l.score, 0)
  const gated = documentState(profile, NGO_GATE_DOCUMENT, opts)
  const capped = !(gated === "checked" || gated === "uploaded") && raw > NGO_GATE_CAP
  const score = capped ? NGO_GATE_CAP : raw
  const provisional = lenses.some((l) => l.items.some((i) => i.state === "uploaded"))
  const nextSteps = lenses
    .flatMap((l) => l.items.filter((i) => i.points < i.max).map((i) => ({ ...i, lens: l.name, gain: i.max - i.points })))
    .sort((a, b) => (b.label === NGO_GATE_DOCUMENT) - (a.label === NGO_GATE_DOCUMENT) || b.gain - a.gain)

  return { score, raw, band: ngoBand(score), capped, provisional, lenses, nextSteps }
}

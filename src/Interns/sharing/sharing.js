/**
 * What companies see about an intern (S3, QA 21 Dec 2026).
 *
 * Intern profiles hold personal details (ID number, phone, email, CV), so companies never read them.
 * - internSummaries/{uid}: a short, readable summary used for matching. No contact details, ID or documents;
 *   the first name and an initial unless the intern chooses to show their full name. The intern can hide it.
 * - When applying, the intern ticks what that one company receives. Only that goes into the application.
 */
const first = (v) => (Array.isArray(v) ? v[0] : v)
const urlOf = (v) => {
  const x = first(v)
  return typeof x === "string" ? x : x?.url || x?.downloadURL || null
}
const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 30) : [])
const text = (v, n = 200) => (typeof v === "string" ? v.trim().slice(0, n) : "")

export const DEFAULT_PREFS = { listed: true, showFullName: false }

export function nameParts(profile) {
  const p = profile?.formData?.personalOverview || {}
  const full = text(p.fullName) || `${text(p.firstName)} ${text(p.lastName)}`.trim()
  const [firstName = "", ...rest] = full.split(/\s+/)
  const lastInitial = rest.length ? `${rest[rest.length - 1][0].toUpperCase()}.` : ""
  return { full, short: `${firstName} ${lastInitial}`.trim() }
}

/** The documents an intern can choose to share, and the profile field each comes from. */
export const SHARE_OPTIONS = [
  { key: "fullName", label: "My full name" },
  { key: "email", label: "My email address" },
  { key: "phone", label: "My phone number" },
  { key: "cv", label: "CV", doc: "cvFile" },
  { key: "transcript", label: "Academic transcript", doc: "transcriptFile" },
  { key: "motivationLetter", label: "Motivation letter", doc: "motivationLetter" },
  { key: "portfolio", label: "Portfolio", doc: "portfolioFile" },
  { key: "references", label: "References", doc: "references" },
  { key: "proofOfStudy", label: "Proof of study", doc: "proofOfStudy" },
]
/** Ticked to start with: what a company needs to consider an application. The intern can change any of them. */
export const DEFAULT_SHARE = ["fullName", "cv", "transcript", "motivationLetter"]

const docsOf = (profile) => profile?.formData?.requiredDocuments || profile?.requiredDocuments || {}
export const hasDoc = (profile, option) => !option.doc || !!urlOf(docsOf(profile)[option.doc])

export function buildSummary(uid, profile, prefs = DEFAULT_PREFS) {
  const fd = profile?.formData || {}
  const p = fd.personalOverview || {}
  const a = fd.academicOverview || {}
  const s = fd.skillsInterests || {}
  const pa = fd.programAffiliation || {}
  const docs = docsOf(profile)
  const names = nameParts(profile)
  return {
    internId: uid,
    listed: prefs.listed !== false,
    showFullName: prefs.showFullName === true,
    displayName: (prefs.showFullName ? names.full : names.short) || "Intern",
    provinces: list(p.provinces),
    cities: list(p.cities),
    institution: text(a.institution),
    degree: text(a.degree || a.qualificationLevel),
    fieldOfStudy: text(a.fieldOfStudy),
    yearOfStudy: text(String(a.yearOfStudy || "")),
    graduationYear: text(String(a.graduationYear || "")),
    locationFlexibility: list(a.locationFlexibility),
    technicalSkills: list(s.technicalSkills),
    industryInterests: list(s.industryInterests),
    languagesSpoken: list(s.languagesSpoken),
    availabilityStart: text(String(s.availabilityStart || "")),
    availableHours: text(String(s.availableHours || "")),
    internTypePreference: text(String(first(s.internTypePreference) || "")),
    sponsorName: text(pa.sponsorName),
    fundingStatus: text(pa.fundingStatus),
    bigInternScore: Number(profile?.bigInternScore) || 0,
    placementTrack: text(fd.placementPreferences?.track || "", 20),
    placementFormats: list(fd.placementPreferences?.formats),
    documents: Object.fromEntries(SHARE_OPTIONS.filter((o) => o.doc).map((o) => [o.key, !!urlOf(docs[o.doc])])),
    updatedAt: new Date().toISOString(),
  }
}

/** Only what the intern ticked, for one application. */
export function buildShared(profile, choices, accountEmail) {
  const p = profile?.formData?.personalOverview || {}
  const docs = docsOf(profile)
  const out = {}
  for (const o of SHARE_OPTIONS) {
    if (!choices.includes(o.key)) continue
    if (o.key === "fullName") out.fullName = nameParts(profile).full
    else if (o.key === "email") out.email = text(p.email) || accountEmail || ""
    else if (o.key === "phone") out.phone = text(p.phoneNumber, 40)
    else if (urlOf(docs[o.doc])) out[`${o.key}Url`] = urlOf(docs[o.doc])
  }
  return out
}

/**
 * Turns an intern's summary (and, for an applicant, what they chose to share) into the profile shape the
 * matching and table code already read. Anything not shared stays empty.
 */
export function summaryAsProfile(sum, shared = {}) {
  if (!sum) return null
  const doc1 = (url) => (url ? [{ url }] : [])
  return {
    userEmail: shared.email || null,
    bigInternScore: sum.bigInternScore || 0,
    formData: {
      personalOverview: { fullName: shared.fullName || sum.displayName, provinces: sum.provinces || [], cities: sum.cities || [], email: shared.email || "", phoneNumber: shared.phone || "" },
      academicOverview: { institution: sum.institution, degree: sum.degree, fieldOfStudy: sum.fieldOfStudy, yearOfStudy: sum.yearOfStudy, graduationYear: sum.graduationYear, locationFlexibility: sum.locationFlexibility || [] },
      skillsInterests: { technicalSkills: sum.technicalSkills || [], industryInterests: sum.industryInterests || [], languagesSpoken: sum.languagesSpoken || [], availabilityStart: sum.availabilityStart, availableHours: sum.availableHours, internTypePreference: sum.internTypePreference },
      programAffiliation: { sponsorName: sum.sponsorName, fundingStatus: sum.fundingStatus },
      requiredDocuments: { cvFile: doc1(shared.cvUrl), transcriptFile: doc1(shared.transcriptUrl), motivationLetter: doc1(shared.motivationLetterUrl), portfolioFile: doc1(shared.portfolioUrl), references: doc1(shared.referencesUrl), proofOfStudy: doc1(shared.proofOfStudyUrl) },
    },
    completedSections: {},
  }
}

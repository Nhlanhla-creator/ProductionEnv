/**
 * What a host sees about an intern who applied or was shortlisted (28 Dec 2026).
 *
 * Studies: the application's own values come first, then the intern's summary card (summaryAsProfile). The table used to look
 * under the old profile's names (educationalBackground, province), which the card doesn't have, so studies and
 * location were blank and the intern could be hidden.
 */
const NOTHING = ["", "n/a", "not specified", "null", "undefined"]
const first = (...values) => {
  for (const v of values) {
    const s = Array.isArray(v) ? v.filter(Boolean).join(", ") : v
    if (s !== undefined && s !== null && !NOTHING.includes(String(s).trim().toLowerCase())) return s
  }
  return "Not specified"
}

export function applicantFacts(application, profile) {
  const fd = profile?.formData || {}
  const p = fd.personalOverview || {}
  const a = fd.academicOverview || {}
  const s = fd.skillsInterests || {}
  return {
    // The card first: on an application the location is the internship's, not the intern's.
    location: first(p.provinces, p.cities, application.location),
    institution: first(application.institution, a.institution),
    degree: first(application.degree, a.degree, a.qualificationLevel),
    field: first(application.field, a.fieldOfStudy, s.industryInterests?.[0]),
    bigScore: Number(application.bigScore || application.bigInternScore || profile?.bigInternScore) || 0,
  }
}

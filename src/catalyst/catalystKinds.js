/**
 * Kinds of catalyst (product owner, 27 Dec 2026; plan: claude/catalyst-round-plan.md).
 * People sign up as "Catalyst", then pick one or more kinds. Goals, and later the profile, menu and Home,
 * follow the kinds picked. This is the one list: sign-up, the one-time question, profile and menu all read it.
 *
 * Saved as `catalystTypes: ["university", ...]` on `users/{uid}` at sign-up, and on `catalystProfiles/{uid}`
 * when an existing catalyst answers the one-time question. `kindsOf` reads either.
 */

export const CATALYST_KINDS = [
  { id: "university", label: "University or college", text: "Places students in internships, runs an entrepreneurship programme or commercialises research." },
  { id: "incubator", label: "Incubator", text: "Helps early-stage SMEs/NGOs start, stabilise and fix compliance gaps." },
  { id: "accelerator", label: "Accelerator", text: "Takes growth-ready SMEs/NGOs through a cohort towards investors and markets." },
  { id: "esd", label: "ESD programme", text: "Develops enterprises and suppliers for a corporate's supply chain." },
  { id: "other", label: "Other support programme", text: "A government or development agency, or an NGO that runs programmes for others." },
]

const KIND_IDS = CATALYST_KINDS.map((k) => k.id)
const PROGRAMMES = ["incubator", "accelerator", "esd", "other"]

/**
 * Catalyst goals. Existing ids are kept, because they are already saved as `roleObjectives`.
 * `kinds` says who is offered each goal; a goal shared by several kinds is shown once.
 */
export const CATALYST_GOALS = [
  { id: "place-students", title: "Place students in internships and work-integrated learning", service: "Internship Marketplace + Placements", kinds: ["university"] },
  { id: "run-entrepreneurship", title: "Run an entrepreneurship programme for students and alumni", service: "Cohort Management + Growth Suite", kinds: ["university"] },
  { id: "commercialise-research", title: "Commercialise research and support spin-outs", service: "Marketplace Matching + Funding Matchmaking", kinds: ["university"] },
  { id: "report-placements", title: "Report placements and learning outcomes", service: "Programme Intelligence", kinds: ["university"] },
  { id: "recruit-cohort", title: "Recruit or onboard a new cohort", service: "Cohort Management", kinds: PROGRAMMES },
  { id: "assess-participants", title: "Assess and select programme participants", service: "BIG Score + Programme Assessment", kinds: PROGRAMMES },
  { id: "help-compliance", title: "Help participants fix compliance and accreditation gaps", service: "Compliance & Accreditation Support + Compliance Vault", kinds: ["incubator", "esd", "other"] },
  { id: "deliver-support", title: "Deliver and track business-development support", service: "Growth Suite + Programme Intelligence", kinds: PROGRAMMES },
  { id: "investor-readiness", title: "Prepare participants for investors and markets", service: "BIG Score + Funding Matchmaking", kinds: ["accelerator"] },
  { id: "demo-day", title: "Run demo days and pitch events", service: "Events + Funding Matchmaking", kinds: ["accelerator"] },
  { id: "develop-suppliers", title: "Develop suppliers for a corporate's supply chain", service: "Supplier Readiness + Procurement Matchmaking", kinds: ["esd"] },
  { id: "track-esd", title: "Track ESD spend and B-BBEE evidence", service: "Programme Intelligence + Compliance Vault", kinds: ["esd"] },
  { id: "match-participants", title: "Match participants to markets, capital, advisors or interns", service: "Marketplace Matching", kinds: PROGRAMMES },
  { id: "manage-providers", title: "Manage service providers and interventions", service: "Cohort Management + Growth Suite", kinds: ["incubator", "esd", "other"] },
  { id: "report-outcomes", title: "Report outcomes to a corporate, funder or public sponsor", service: "Programme Intelligence + Portfolio Intelligence", kinds: PROGRAMMES },
  { id: "sponsor-internships", title: "Sponsor or manage internships and graduate placements", service: "Internship Management + Internship Marketplace", kinds: ["esd", "other"] },
]

/** Only known kinds, once each, in the list's order. */
export const cleanKinds = (kinds) => KIND_IDS.filter((id) => Array.isArray(kinds) && kinds.includes(id))

/** The goals offered for the kinds picked, each once. No kind picked: none. */
export const goalsForKinds = (kinds) => {
  const picked = cleanKinds(kinds)
  return CATALYST_GOALS.filter((g) => g.kinds.some((k) => picked.includes(k)))
}

/** Picks that still fit after the kinds changed: goals no longer offered are dropped, and so is a main goal among them. */
export function keepGoalsFor(kinds, { selected = [], primary = "" } = {}) {
  const offered = new Set(goalsForKinds(kinds).map((g) => g.id))
  const kept = selected.filter((id) => offered.has(id))
  return { selected: kept, primary: kept.includes(primary) ? primary : "" }
}

export const toggleKind = (kinds, id) => cleanKinds(kinds.includes(id) ? kinds.filter((k) => k !== id) : [...kinds, id])

/** The kinds already saved, from the catalyst profile first, then the user record. */
export function kindsOf(userData, profile) {
  const fromProfile = cleanKinds(profile?.catalystTypes)
  return fromProfile.length ? fromProfile : cleanKinds(userData?.catalystTypes)
}

/** A first guess for a catalyst who signed up before kinds existed, from what its profile already says. */
export function guessKinds(profile) {
  const form = profile?.formData || {}
  const activities = [...(form.objectives?.catalystActivities || []), ...(form.entityOverview?.catalystActivities || [])]
  const type = form.entityOverview?.organisationType
  const guess = []
  if (type === "university_higher_ed") guess.push("university")
  if (activities.includes("incubation")) guess.push("incubator")
  if (activities.includes("acceleration")) guess.push("accelerator")
  if (activities.includes("esd")) guess.push("esd")
  if (type === "government_public" || type === "nonprofit") guess.push("other")
  return cleanKinds(guess)
}

export const isCatalystRole = (roleId) => roleId === "Catalyst" || roleId === "Catalysts" || roleId === "Accelerators"

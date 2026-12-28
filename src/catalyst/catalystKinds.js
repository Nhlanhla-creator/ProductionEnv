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

/** True for a university or college: universities use BIG for free (product owner, 28 Dec 2026). */
export const isUniversity = (kinds) => cleanKinds(kinds).includes("university")

/** The old "catalyst activities" ids, still read by the profile summary and score card, kept in step with the kinds. */
export const activitiesForKinds = (kinds) => {
  const k = cleanKinds(kinds)
  return [k.includes("incubator") && "incubation", k.includes("accelerator") && "acceleration", k.includes("esd") && "esd"].filter(Boolean)
}

/**
 * The catalyst menu for the kinds picked. Universities don't see Billing & Payments; an ESD programme
 * (and no incubator or accelerator) calls its cohorts "My Suppliers". No kinds yet: the full menu.
 */
export function catalystMenuFor(kinds, items) {
  const k = cleanKinds(kinds)
  const onlyEsd = k.includes("esd") && !k.includes("incubator") && !k.includes("accelerator")
  return items
    .filter((item) => !(item.id === "billing" && isUniversity(k)))
    .map((item) => (onlyEsd && item.label === "My Cohorts" ? { ...item, label: "My Suppliers" } : item))
}

/**
 * Questions that only some kinds are asked, on the profile's Objectives step (the brief's table, accepted 27 Dec).
 * Saved under `formData.objectives.kindDetails.{kind}.{id}`. None is required.
 */
export const KIND_QUESTIONS = {
  university: {
    title: "About your university or college",
    fields: [
      { id: "faculties", label: "Faculties or schools that place students", type: "text", placeholder: "e.g. Engineering, Commerce" },
      { id: "qualifications", label: "Qualifications with work-integrated learning", type: "text", placeholder: "e.g. Diploma in Civil Engineering" },
      { id: "wilRules", label: "Work-integrated learning rules and calendar", type: "textarea", placeholder: "How long placements run, when they start, what hosts must sign off" },
      { id: "placementContact", label: "Placement office contact (name and email)", type: "text" },
      { id: "entrepreneurshipCentre", label: "Entrepreneurship centre, if you have one", type: "text" },
    ],
  },
  incubator: {
    title: "About your incubator",
    fields: [
      { id: "stages", label: "Stages you support", type: "choices", options: ["Idea", "Prototype", "Start-up", "Early trading"] },
      { id: "facilities", label: "Facilities you offer", type: "choices", options: ["Office space", "Workshop or makerspace", "Laboratory", "Internet and equipment", "None, support only"] },
      { id: "supportLength", label: "How long you support each SME/NGO", type: "select", options: ["Under 6 months", "6 to 12 months", "1 to 2 years", "More than 2 years"] },
    ],
  },
  accelerator: {
    title: "About your accelerator",
    fields: [
      { id: "cohortStart", label: "Next cohort starts", type: "date" },
      { id: "cohortEnd", label: "Next cohort ends", type: "date" },
      { id: "sectors", label: "Sectors you focus on", type: "text", placeholder: "e.g. Agri-processing, Fintech" },
      { id: "terms", label: "What SMEs/NGOs give in return", type: "select", options: ["Nothing, it's free", "A fee", "Equity", "A fee and equity"] },
    ],
  },
  esd: {
    title: "About your ESD programme",
    fields: [
      { id: "sponsors", label: "Corporates that sponsor the programme", type: "text" },
      { id: "development", label: "Kind of development", type: "choices", options: ["Enterprise development", "Supplier development"] },
      { id: "categories", label: "Procurement categories you develop suppliers for", type: "text", placeholder: "e.g. Cleaning services, Mining consumables" },
    ],
  },
  other: {
    title: "About your support programme",
    fields: [
      { id: "funder", label: "Who funds your programmes", type: "text", placeholder: "e.g. Provincial government, a foundation" },
      { id: "mandate", label: "Your mandate in a sentence or two", type: "textarea" },
    ],
  },
}

/** The profile's old "platform objectives", replaced by the sign-up goals (product owner, 28 Dec 2026: one list). */
const OLD_OBJECTIVES = {
  find_businesses: "recruit-cohort", onboard_participants: "recruit-cohort", diagnose_needs: "assess-participants",
  manage_actions: "deliver-support", track_outcomes: "report-outcomes", connect_opportunities: "match-participants",
}

/**
 * The catalyst's goals as the profile shows them: saved on the profile once edited there (`catalystGoals`, `primaryGoal`);
 * before that, the goals picked at sign-up, then the old platform objectives. Only goals offered for the kinds count.
 */
export function goalsOf({ objectives = {}, userData = {}, kinds = [] }) {
  const ids = new Set(CATALYST_GOALS.map((g) => g.id))
  const saved = Array.isArray(objectives.catalystGoals) ? objectives.catalystGoals : null
  const fromSignUp = (Array.isArray(userData?.roleObjectives) ? userData.roleObjectives : []).filter((id) => ids.has(id))
  const fromOld = (Array.isArray(objectives.platformObjectives) ? objectives.platformObjectives : []).map((id) => OLD_OBJECTIVES[id]).filter(Boolean)
  const selected = [...new Set(saved ?? (fromSignUp.length ? fromSignUp : fromOld))]
  const primary = saved ? objectives.primaryGoal || "" : ids.has(userData?.primaryObjective) ? userData.primaryObjective : ""
  return keepGoalsFor(kinds, { selected, primary })
}

export const goalTitle = (id) => CATALYST_GOALS.find((g) => g.id === id)?.title || id

/**
 * Advisor dashboard model (advisor round, 21 Dec 2026). Plain functions the advisor pages share, kept free of
 * Firebase so they can be tested.
 *
 * The five stages an advisor sees, agreed with the product owner on 21 Dec 2026:
 *   New -> Intro call -> Proposal -> Engaged -> Closed
 * Stored statuses (the SME side's vocabulary, src/smses/MyAdvisorMatches/advisor-table.js, plus the old
 * deal-flow names) are mapped onto them here; nothing stored is renamed.
 */

export const ADVISOR_STAGES = [
  { id: "new", label: "New", hint: "Waiting for you" },
  { id: "intro", label: "Intro call", hint: "Getting to know each other" },
  { id: "proposal", label: "Proposal", hint: "Agreeing the work" },
  { id: "engaged", label: "Engaged", hint: "Your clients" },
  { id: "closed", label: "Closed", hint: "Finished or declined" },
]

const STAGE_OF_STATUS = {
  // An SME/NGO's request arrives as "Contacted" (src/smses/MyAdvisorMatches/advisor-table.js), so that is new.
  "new match": "new", new: "new", match: "new", matched: "new", viewed: "new", contacted: "new", pending: "new", shortlisted: "new",
  "under review": "intro", interviewing: "intro", "intro call": "intro",
  evaluation: "proposal", "due diligence": "proposal", decision: "proposal",
  "term issue": "proposal", accepted: "proposal", confirmed: "proposal", proposal: "proposal",
  "engaged/placed": "engaged", engaged: "engaged", "deal successful": "engaged", active: "engaged",
  declined: "closed", "deal declined": "closed", withdrawn: "closed", closed: "closed", completed: "closed",
}

/** Which of the five stages a stored status belongs to. Unknown statuses count as new, so nothing is hidden. */
export function stageOf(status) {
  const key = String(status || "").trim().toLowerCase()
  return STAGE_OF_STATUS[key] || "new"
}

export const stageLabel = (id) => (ADVISOR_STAGES.find((s) => s.id === id) || ADVISOR_STAGES[0]).label

/** Counts per stage, plus the new requests (oldest first, so the one about to expire comes first). */
export function requestSummary(rows = []) {
  const counts = Object.fromEntries(ADVISOR_STAGES.map((s) => [s.id, 0]))
  const waiting = []
  rows.forEach((r) => {
    const stage = stageOf(r.status)
    counts[stage] += 1
    if (stage === "new") waiting.push(r)
  })
  waiting.sort((a, b) => toTime(a.createdAt) - toTime(b.createdAt))
  return {
    counts,
    waiting,
    inProgress: counts.intro + counts.proposal,
    clients: counts.engaged,
    total: rows.length,
  }
}

function toTime(v) {
  if (!v) return 0
  if (typeof v.toDate === "function") return v.toDate().getTime()
  if (typeof v.seconds === "number") return v.seconds * 1000
  const t = new Date(v).getTime()
  return Number.isNaN(t) ? 0 : t
}

export const daysSince = (v, now = Date.now()) => {
  const t = toTime(v)
  return t ? Math.max(0, Math.floor((now - t) / 86400000)) : null
}

/** Profile sections an advisor fills in, in the order of My Profile. */
export const PROFILE_SECTIONS = [
  { id: "personalProfessionalOverview", label: "Personal and professional overview" },
  { id: "contactDetails", label: "Contact details" },
  { id: "selectionCriteria", label: "Who you work with" },
  { id: "professionalCredentials", label: "Professional credentials" },
  { id: "requiredDocuments", label: "Documents" },
  { id: "declarationConsent", label: "Declaration and consent" },
]

const REQUIRED_DOCS = [
  { id: "idPassport", label: "ID or passport" },
  { id: "cvResume", label: "CV" },
]

const hasFile = (v) => (Array.isArray(v) ? v.some(hasFile) : !!(v && (typeof v === "string" ? v.trim() : v.url || v.downloadURL)))

/**
 * How complete the advisor's profile is: the six sections plus the two required documents, each counted once.
 * Only what is actually on file counts. Returns the percent and what is still missing, in order.
 */
export function profileStrength(profile = {}) {
  const done = profile.completedSections || {}
  const docs = (profile.formData && profile.formData.requiredDocuments) || {}
  const items = [
    ...PROFILE_SECTIONS.filter((s) => s.id !== "requiredDocuments").map((s) => ({ ...s, ok: done[s.id] === true })),
    ...REQUIRED_DOCS.map((d) => ({ id: `doc:${d.id}`, label: `Upload your ${d.label}`, ok: hasFile(docs[d.id]) })),
  ]
  const okCount = items.filter((i) => i.ok).length
  return {
    percent: items.length ? Math.round((okCount / items.length) * 100) : 0,
    missing: items.filter((i) => !i.ok),
    submitted: profile.profileSubmitted === true,
  }
}

/** The advisor's own name: profile first, then account settings, never an email address. */
export function advisorName(profile = {}, userDoc = {}, fallback = "there") {
  const c = (profile.formData && profile.formData.contactDetails) || {}
  const fromProfile = [c.name, c.surname].filter((x) => x && String(x).trim()).join(" ").trim()
  if (fromProfile) return fromProfile
  const fromUser = [userDoc.firstName, userDoc.lastName].filter((x) => x && String(x).trim()).join(" ").trim()
  if (fromUser) return fromUser
  const full = userDoc.fullName || userDoc.name
  return full && !String(full).includes("@") ? String(full) : fallback
}

export const firstName = (name) => String(name || "").trim().split(/\s+/)[0] || ""

export function greeting(date = new Date()) {
  const h = date.getHours()
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"
}

/**
 * What the advisor can do at each stage, and the stored status each step writes. The stored names are the
 * shared vocabulary of AdvisorApplications and SmeAdvisorApplications, so the SME/NGO side keeps working.
 */
export const STAGE_STEPS = {
  new: [
    { id: "accept", label: "Accept", to: "Interviewing", primary: true, ask: "Say hello and suggest times for an intro call." },
    { id: "decline", label: "Decline", to: "Declined", ask: "Let them know kindly why this isn't a fit." },
  ],
  intro: [
    { id: "propose", label: "Send proposal", to: "Accepted", primary: true, ask: "Summarise the work, timing and your fees." },
    { id: "decline", label: "Decline", to: "Declined", ask: "Let them know kindly why this isn't a fit." },
  ],
  proposal: [
    { id: "engage", label: "Mark as engaged", to: "Engaged/Placed", primary: true, ask: "Confirm the start date and first session." },
    { id: "close", label: "Close", to: "Closed", ask: "Let them know the proposal is closed." },
  ],
  engaged: [
    { id: "complete", label: "Mark as completed", to: "Closed", primary: true, ask: "Thank them and share any final notes." },
  ],
  closed: [],
}

export const stepsFor = (status) => STAGE_STEPS[stageOf(status)] || []

const words = (v) => (Array.isArray(v) ? v : String(v || "").split(","))
  .map((x) => String(x || "").trim().toLowerCase()).filter(Boolean)
const overlap = (a, b) => {
  const B = new Set(words(b))
  return words(a).filter((x) => B.has(x) || [...B].some((y) => y.includes(x) || x.includes(y)))
}

/**
 * Why a request fits the advisor, worked out from what is on file: the SME/NGO's sector, stage and location
 * against the advisor's own profile. Only reasons that hold are returned, so an empty list means "no evidence",
 * never a guess.
 */
export function matchReasons(row = {}, profile = {}) {
  const f = profile.formData || {}
  const overview = f.personalProfessionalOverview || {}
  const selection = f.selectionCriteria || {}
  const contact = f.contactDetails || {}
  const reasons = []
  const sector = overlap(row.sector, overview.industryExperience)
  if (sector.length) reasons.push(`Matches your ${sector[0]} experience`)
  if (row.stage && overlap(row.stage, selection.smeStageFit).length) reasons.push(`${row.stage} stage, which you work with`)
  if (row.location && contact.country && overlap(row.location, contact.country).length) reasons.push(`In ${row.location}, where you work`)
  return reasons
}

/** Proposed meeting times in the shape smeCalendarEvents uses (see advisor-sme-table.js). */
export function meetingSlots(times = [], timeZone = "Africa/Johannesburg", minutes = 30) {
  const pad = (n) => String(n).padStart(2, "0")
  return times
    .map((t) => new Date(t))
    .filter((d) => !Number.isNaN(d.getTime()))
    .map((d) => {
      const end = new Date(d.getTime() + minutes * 60000)
      return {
        date: d.toISOString(),
        timeSlots: [{ start: `${pad(d.getHours())}:${pad(d.getMinutes())}`, end: `${pad(end.getHours())}:${pad(end.getMinutes())}` }],
        timeZone,
        status: "available",
      }
    })
}

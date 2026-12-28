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

/**
 * The SME/NGO sees its requests in the same five stages (agreed 23 Dec 2026), worded from its side. A match it
 * hasn't asked yet isn't a request, so it sits outside them.
 */
export const NOT_ASKED = "not-asked"
export const SME_STAGES = [
  { id: "new", label: "New", hint: "Waiting for the advisor" },
  { id: "intro", label: "Intro call", hint: "Getting to know each other" },
  { id: "proposal", label: "Proposal", hint: "Agree the work, then confirm" },
  { id: "engaged", label: "Engaged", hint: "Working together" },
  { id: "closed", label: "Closed", hint: "Finished or declined" },
]
const NOT_ASKED_STATUS = ["", "new match", "new", "match", "matched", "viewed", "shortlisted"]
export const smeStageOf = (status) => (NOT_ASKED_STATUS.includes(String(status || "").trim().toLowerCase()) ? NOT_ASKED : stageOf(status))
export const smeStageLabel = (id) => (SME_STAGES.find((s) => s.id === id) || { label: "Not asked yet" }).label

/** The badge an SME/NGO sees: only a BIG person's approval earns it (bigApproval, written by BIG only). */
export const verifiedByBig = (profile = {}) => !!(profile && profile.bigApproval && profile.bigApproval.status === "approved")

// Stored values whose plain wording can't be worked out from the value itself.
const WORDS = {
  kwazulu_natal: "KwaZulu-Natal", western_cape: "Western Cape", eastern_cape: "Eastern Cape", northern_cape: "Northern Cape",
  free_state: "Free State", north_west: "North West", all_south_africa: "All of South Africa", africa_wide: "Across Africa",
  southern_africa: "Southern Africa", east_africa: "East Africa", west_africa: "West Africa", north_africa: "North Africa",
  hr: "HR", esg: "ESG", tech: "Technology", "interim-cfo": "Interim CFO", "esg-strategy": "ESG strategy", smes: "SMEs", ngos: "NGOs",
}

/** The advisor's recorded yes to "BIG may show my profile". */
export const agreedToBeShown = (profile = {}) => ((((profile || {}).formData || {}).declarationConsent || {}).dataSharingConsent === true)

/**
 * Whether SMEs/NGOs may see this advisor: only with their recorded yes (product owner, 24 Dec 2026), and not while
 * their advisor role is being deleted or after it has gone (ADM-11). A request already made carries on.
 */
export const shownToSmes = (profile = {}) => agreedToBeShown(profile) && profile.deletionPending !== true && profile.anonymised !== true

/** Turns stored values ("5_to_10", "governance-advisor", [{label}], ["a","b"]) into plain words. */
export function readable(v) {
  if (v === undefined || v === null || v === "") return ""
  if (Array.isArray(v)) return v.map(readable).filter(Boolean).join(", ")
  if (typeof v === "object") return readable(v.label || v.value || "")
  const s = String(v).trim()
  if (WORDS[s]) return WORDS[s]
  if (/^\d+_to_\d+$/.test(s)) return s.replace("_to_", " to ")
  if (/^less_than_\d+$/.test(s)) return s.replace("less_than_", "under ")
  if (/^\d+_plus$/.test(s)) return s.replace("_plus", "+")
  if (/^[a-z0-9]+([-_][a-z0-9]+)+$/.test(s)) return s.replace(/[-_]/g, " ").replace(/^./, (c) => c.toUpperCase())
  if (/^[a-z][a-z ]*$/.test(s)) return s.replace(/\b[a-z]/g, (c) => c.toUpperCase())
  return s
}

/**
 * What an advisor can say they help with (24 Dec 2026). Each area stores the words an SME/NGO's request uses
 * (`support` for its focus, `expertise` for the skill), because matching compares the two word for word.
 * `old` holds spellings the earlier form saved, which never matched a request.
 */
export const HELP_AREAS = [
  { id: "funding", label: "Funding readiness", expertise: [], support: ["fundraising"] },
  { id: "strategy", label: "Strategy", expertise: ["strategy"], support: ["strategy"] },
  { id: "governance", label: "Governance", expertise: ["governance"], support: ["board-governance"], old: ["governance"] },
  { id: "esg", label: "ESG", expertise: ["esg"], support: ["esg-strategy"] },
  { id: "finance", label: "Finance", expertise: ["finance"], support: ["financial-structuring"] },
  { id: "marketing", label: "Marketing", expertise: ["marketing"], support: [] },
  { id: "hr", label: "HR", expertise: ["hr"], support: [] },
  { id: "legal", label: "Legal", expertise: ["legal"], support: [] },
  { id: "tech", label: "Technology", expertise: ["tech"], support: ["digital-transformation"], old: ["digital_transformation"] },
  { id: "operations", label: "Operations", expertise: [], support: ["operations"] },
]
const listOf = (v) => (Array.isArray(v) ? v : v ? [v] : [])
export function helpIds(formData = {}) {
  const expertise = listOf((formData.personalProfessionalOverview || {}).functionalExpertise)
  const support = listOf((formData.selectionCriteria || {}).advisorySupportType)
  return HELP_AREAS.filter((a) => a.expertise.some((x) => expertise.includes(x)) || [...a.support, ...(a.old || [])].some((x) => support.includes(x))).map((a) => a.id)
}

/** What an SME/NGO sees about an advisor, leaving out anything not given. My Profile's preview uses the same list. */
export function advisorFacts(formData = {}) {
  const p = formData.personalProfessionalOverview || {}
  const s = formData.selectionCriteria || {}
  const c = formData.contactDetails || {}
  const help = helpIds(formData)
  const where = [c.remoteVirtualAvailable ? "Online" : "", readable(p.regionFamiliarity)].filter(Boolean).join(", ")
  return [
    ["Helps with", HELP_AREAS.filter((a) => help.includes(a.id)).map((a) => a.label).join(", ")],
    ["Works as", readable(s.preferredAdvisorRole)],
    ["Works with", readable(s.clientTypes)],
    ["Sectors", readable(p.industryExperience)],
    ["Stage of business", readable(s.smeStageFit)],
    ["Works in", where],
    ["Time available", s.timeCommitment ? `${readable(s.timeCommitment)} hours a month` : ""],
    ["Way of working", readable(s.preferredEngagementStyle)],
    ["How they charge", readable(s.compensationModel)],
    ["Languages", readable(p.languagesSpoken)],
  ].filter(([, v]) => v)
}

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
  { id: "personalProfessionalOverview", label: "Your headline, bio and experience" },
  { id: "contactDetails", label: "Your contact details and country" },
  { id: "selectionCriteria", label: "What you help with, and how" },
  { id: "professionalCredentials", label: "Your qualifications" },
  { id: "requiredDocuments", label: "Documents" },
  { id: "declarationConsent", label: "Your agreement" },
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
    // Both sides confirm (agreed 23 Dec 2026): the request becomes Engaged only once the SME/NGO has confirmed too.
    { id: "confirm", label: "Confirm the work", to: "Engaged/Placed", primary: true, ask: "Confirm the start date and first session." },
    { id: "close", label: "Close", to: "Closed", ask: "Let them know the proposal is closed." },
  ],
  engaged: [
    { id: "complete", label: "Mark as completed", to: "Closed", primary: true, ask: "Thank them and share any final notes." },
  ],
  closed: [],
}

/** The steps open at a status. Pass the request too, so an advisor who has confirmed isn't asked again. */
export const stepsFor = (status, row = {}) => (STAGE_STEPS[stageOf(status)] || []).filter((s) => !(s.id === "confirm" && row.advisorConfirmedAt))

/**
 * Who has confirmed the work. Each side can only write its own confirmation (Firestore rules), and the second
 * one makes the request Engaged. Work marked Engaged before 23 Dec 2026 has neither and stays as it is.
 */
export function confirmState(row = {}) {
  const advisor = !!row.advisorConfirmedAt
  const sme = !!row.smeConfirmedAt
  return { advisor, sme, both: advisor && sme }
}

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
  const regions = listOf(overview.regionFamiliarity)
  const places = [contact.country, ...(regions.includes("all_south_africa") ? ["South Africa"] : []), ...regions.map(readable)].filter(Boolean)
  if (row.location && places.length && overlap(row.location, places).length) reasons.push(`In ${row.location}, where you work`)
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

/* ------------------------------------------------------------------------------------------------
 * Verification score (agreed 21 Dec, updated 22 Dec: AI checks documents, a BIG person approves).
 * 0 to 100: profile 25, documents 30, questionnaire 25, references and track record 20.
 * A document earns its points when the AI check passed on the file now on record, or BIG checked it.
 * The Verified badge needs 80 or more AND a BIG person's approval (`bigApproval`, written by BIG only;
 * later a third-party Home Affairs check writes there too). Worked out on the page, never stored.
 * ---------------------------------------------------------------------------------------------- */
export const VERIFIED_AT = 80

export const QUESTIONNAIRE = [
  {
    id: "practice", label: "Your practice",
    fields: [
      { id: "practiceType", label: "How do you work?", type: "select", required: true, options: ["On my own", "In a firm", "Through a programme or institution"] },
      { id: "firmName", label: "Firm or programme name", type: "text", hint: "Leave blank if you work on your own." },
      { id: "smeYears", label: "Years advising SMEs or NGOs", type: "select", required: true, options: ["Less than 2", "2 to 5", "6 to 10", "More than 10"] },
      { id: "clientsPerYear", label: "SMEs or NGOs you work with in a year", type: "select", required: true, options: ["1 to 3", "4 to 10", "More than 10"] },
    ],
  },
  {
    id: "expertise", label: "Your expertise",
    fields: [
      { id: "bestAt", label: "What are you best at helping with?", type: "textarea", required: true, hint: "One or two sentences, in plain words." },
      { id: "methods", label: "How do you usually work with a client?", type: "textarea", required: true, hint: "For example: monthly sessions, a diagnostic, then a plan." },
      { id: "outOfScope", label: "What do you not take on?", type: "text" },
    ],
  },
  {
    id: "ethics", label: "Ethics and conflicts",
    fields: [
      { id: "conflicts", label: "Do you have any interests that could conflict with advising a client?", type: "select", required: true, options: ["No", "Yes"] },
      { id: "conflictDetail", label: "If yes, tell us briefly", type: "textarea", requiredIf: { conflicts: "Yes" } },
      { id: "professionalBody", label: "Professional bodies you belong to", type: "text", hint: "For example: IoDSA, SAICA. Leave blank if none." },
      { id: "codeOfConduct", label: "I will keep client information confidential and declare any conflict before I start work.", type: "checkbox", required: true },
    ],
  },
  {
    id: "caseStudy", label: "A piece of work you're proud of",
    fields: [
      { id: "clientType", label: "Type of client", type: "text", required: true, hint: "No client names. For example: a 12-person food manufacturer." },
      { id: "problem", label: "What they needed", type: "textarea", required: true },
      { id: "outcome", label: "What changed because of your work", type: "textarea", required: true },
    ],
  },
  {
    id: "fees", label: "Fees",
    fields: [
      { id: "feeModel", label: "How do you usually charge?", type: "select", required: true, options: ["Hourly", "Monthly retainer", "Fixed fee per project", "Equity", "Pro bono", "Paid by a programme"] },
      { id: "feeRange", label: "Typical fee or range", type: "text", hint: "For example: R850 an hour. Leave blank for pro bono." },
      { id: "proBonoOpen", label: "Would you take on some pro bono or sponsored clients?", type: "select", required: true, options: ["Yes", "No", "Sometimes"] },
    ],
  },
]

const filled = (v) => (typeof v === "boolean" ? v : Array.isArray(v) ? v.length > 0 : !!(v && String(v).trim()))

/** Which questionnaire sections are complete, and the points they earn (5 each). */
export function questionnaireStatus(answers = {}) {
  const sections = QUESTIONNAIRE.map((s) => {
    const a = answers[s.id] || {}
    const needed = s.fields.filter((f) => f.required || (f.requiredIf && Object.entries(f.requiredIf).every(([k, v]) => a[k] === v)))
    const done = needed.every((f) => filled(a[f.id]))
    return { id: s.id, label: s.label, done }
  })
  const doneCount = sections.filter((s) => s.done).length
  return { sections, doneCount, points: doneCount * 5 }
}

export const CHECKED_DOCS = [
  { id: "idPassport", label: "ID or passport", points: 15 },
  { id: "cvResume", label: "CV", points: 10 },
  { id: "certifications", label: "Certificate or qualification", points: 5 },
]


/**
 * The verification score with its breakdown. `profile` is the advisorProfiles doc;
 * `requests` the advisor's AdvisorApplications rows (track record counts engagements on BIG).
 */
export function verificationScore(profile = {}, requests = []) {
  const done = profile.completedSections || {}
  const docs = (profile.formData && profile.formData.requiredDocuments) || {}
  const checks = profile.bigChecks || {}
  const ai = profile.aiChecks || {}
  const meta = profile.documentMeta || {}
  const refs = Array.isArray(profile.references) ? profile.references : []

  const profileItems = PROFILE_SECTIONS.filter((s) => s.id !== "requiredDocuments").map((s) => ({ id: s.id, label: s.label, ok: done[s.id] === true, points: 5 }))
  const docItems = CHECKED_DOCS.map((d) => {
    const state = documentState(docs[d.id], ai[d.id], checks[d.id], meta[d.id])
    return { ...d, onFile: state !== "missing", checked: state === "checked" || state === "ai-passed", state, ai: ai[d.id] || null, expiry: state === "missing" ? null : expiryOf(ai[d.id], meta[d.id], Date.now(), WARN_DAYS[d.id] || 30) }
  })
  const q = questionnaireStatus(profile.questionnaire || {})
  const goodRefs = refs.filter((r) => r && filled(r.name) && filled(r.relationship) && (filled(r.email) || filled(r.phone)))
  // A reference earns its points once BIG has contacted the referee and confirmed it (agreed 23 Dec 2026).
  const confirmedRefs = goodRefs.filter((r) => referenceConfirmed(checks, r))
  const engagedCount = requests.filter(everEngaged).length

  const parts = [
    { id: "profile", label: "Profile", max: 25, points: profileItems.filter((i) => i.ok).length * 5, items: profileItems },
    { id: "documents", label: "Documents", max: 30, points: docItems.filter((d) => d.checked).reduce((n, d) => n + d.points, 0), items: docItems },
    { id: "questionnaire", label: "Advisor questionnaire", max: 25, points: q.points, items: q.sections },
    {
      id: "references", label: "References and track record", max: 20,
      points: Math.min(2, confirmedRefs.length) * 5 + Math.min(2, engagedCount) * 5,
      refs: goodRefs.length, refsConfirmed: confirmedRefs.length, engagements: engagedCount,
    },
  ]
  const score = parts.reduce((n, p) => n + Math.min(p.max, p.points), 0)
  const approval = approvalState(score, profile.bigApproval)
  return { score, ready: score >= VERIFIED_AT, verified: approval === "approved", approval, toVerified: Math.max(0, VERIFIED_AT - score), parts }
}


/**
 * A short fingerprint of a reference. BIG's confirmation is kept on the profile (bigChecks, which only BIG can
 * write) under this key, so no referee details sit there, and a reference that is edited needs a new check.
 */
export function referenceKey(r = {}) {
  const text = [r.name, r.relationship, r.email, r.phone].map((x) => String(x || "").trim().toLowerCase()).join("|")
  let h = 5381
  for (let i = 0; i < text.length; i += 1) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0
  return `r${h.toString(36)}`
}
export const referenceConfirmed = (bigChecks = {}, r) => {
  const c = ((bigChecks && bigChecks.references) || {})[referenceKey(r)]
  return !!c && c.status === "checked"
}

const firstUrl = (v) => {
  const list = Array.isArray(v) ? v : v ? [v] : []
  const f = list.find((x) => x && (typeof x === "string" ? x.trim() : x.url || x.downloadURL))
  return f ? (typeof f === "string" ? f : f.url || f.downloadURL) : ""
}

/**
 * One document's state: "checked" (BIG), "ai-passed", "ai-failed", "waiting" (on file, not checked yet)
 * or "missing". An AI result counts only for the file it read; a replaced file needs a new check.
 */
export function documentState(stored, aiCheck, bigCheck, meta, now = Date.now()) {
  const url = firstUrl(stored)
  if (!url) return "missing"
  const exp = expiryOf(aiCheck, meta, now)
  if (exp && exp.daysLeft < 0) return "expired"
  if (bigCheck && bigCheck.status === "checked") return "checked"
  // "error" and "not_checked" mean the check couldn't run, which says nothing about the document.
  if (aiCheck && aiCheck.fileUrl === url && !["error", "not_checked"].includes(aiCheck.status)) return aiCheck.passed === true ? "ai-passed" : "ai-failed"
  return "waiting"
}

/** "approved", "rejected", "pending" (80 or more, waiting for BIG) or "not-ready". */
export function approvalState(score, bigApproval) {
  const st = bigApproval && bigApproval.status
  // Approved, then a document expired and the score fell under 80: the badge waits for renewal.
  if (st === "approved") return score >= VERIFIED_AT ? "approved" : "renewal"
  if (st === "rejected") return "rejected"
  return score >= VERIFIED_AT ? "pending" : "not-ready"
}

/** Reads the AI check's answer into what is stored. Only an explicit pass counts. */
export function aiCheckRecord(result = {}, fileUrl = "") {
  const status = String(result.status || "")
  const passed = result.isValid === true && !/reject|fail|invalid|error|offline|not_audited/i.test(status)
  const expiry = toDay(result.expiryDate || result.validUntil)
  return {
    ...(expiry && { expiryDate: expiry }),
    passed,
    status: status.slice(0, 60),
    message: String(result.message || "").slice(0, 500),
    warnings: (Array.isArray(result.warnings) ? result.warnings : []).slice(0, 5).map((w) => String(w).slice(0, 200)),
    fileUrl,
  }
}

/* ------------------------------------------------------------------------------------------------
 * Document expiry (agreed 22 Dec). The date comes from what the advisor enters ("Valid until") or,
 * failing that, from the AI check. Warned at 30 days (90 for a passport); an expired document stops
 * counting. Reference letters go stale after two years.
 * ---------------------------------------------------------------------------------------------- */
export const WARN_DAYS = { idPassport: 90, certifications: 30 }
export const REFERENCE_STALE_DAYS = 730
const DAY = 24 * 60 * 60 * 1000

/** A date as YYYY-MM-DD, or "" if it can't be read. */
export function toDay(v) {
  if (!v) return ""
  const d = typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00`) : new Date(v && v.toDate ? v.toDate() : v)
  if (isNaN(d.getTime())) return ""
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

/** { date, daysLeft, level: "expired" | "soon" | "ok", source } or null when no expiry is known. */
export function expiryOf(aiCheck, meta, now = Date.now(), warnDays = 30) {
  const fromMeta = toDay(meta && meta.validUntil)
  const fromAi = toDay(aiCheck && aiCheck.expiryDate)
  const date = fromMeta || fromAi
  if (!date) return null
  const end = new Date(`${date}T23:59:59`).getTime()
  const daysLeft = Math.ceil((end - now) / DAY) - 1
  const warn = (meta && meta.warnDays) || warnDays
  return { date, daysLeft, level: daysLeft < 0 ? "expired" : daysLeft <= warn ? "soon" : "ok", source: fromMeta ? "advisor" : "ai" }
}

/** Plain words for an expiry, for labels and reminders. */
export function expiryText(exp) {
  if (!exp) return ""
  if (exp.level === "expired") return `Expired on ${formatDay(exp.date)}`
  if (exp.daysLeft === 0) return "Expires today"
  return `Expires in ${exp.daysLeft} day${exp.daysLeft === 1 ? "" : "s"} (${formatDay(exp.date)})`
}

export function formatDay(day) {
  const d = new Date(`${day}T00:00:00`)
  return isNaN(d.getTime()) ? day : d.toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" })
}

/**
 * Every document that needs the advisor's attention: expired or expiring soon, or a reference letter
 * older than two years. Used by My Profile, Home ("Needs you now") and BIG's verification page.
 */
export function documentAlerts(profile = {}, now = Date.now()) {
  const docs = (profile.formData && profile.formData.requiredDocuments) || {}
  const ai = profile.aiChecks || {}
  const meta = profile.documentMeta || {}
  const labels = { idPassport: "ID or passport", cvResume: "CV", certifications: "Certificate", referenceLetters: "Reference letter" }
  const out = []
  Object.keys(labels).forEach((id) => {
    if (!firstUrl(docs[id])) return
    if (id === "referenceLetters") {
      const dated = toDay(meta[id] && meta[id].dated)
      if (dated && now - new Date(`${dated}T00:00:00`).getTime() > REFERENCE_STALE_DAYS * DAY) {
        out.push({ docId: id, label: labels[id], level: "stale", text: "Over two years old: ask your referee for a fresh letter" })
      }
      return
    }
    const exp = expiryOf(ai[id], meta[id], now, WARN_DAYS[id] || 30)
    if (exp && exp.level !== "ok") out.push({ docId: id, label: labels[id], level: exp.level, date: exp.date, daysLeft: exp.daysLeft, text: expiryText(exp) })
  })
  return out.sort((a, b) => (a.level === "expired" ? -1 : 0) - (b.level === "expired" ? -1 : 0) || (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999))
}

/**
 * Private verification record: questionnaire, references, AI check notes and document dates.
 * Only the advisor and BIG admins can read it (advisorProfiles itself is readable by any signed-in
 * user, so these must not live there). Path: advisorProfiles/{uid}/private/verification.
 */
export const PRIVATE_FIELDS = ["questionnaire", "references", "aiChecks", "documentMeta", "questionnaireUpdatedAt", "referencesUpdatedAt"]
export function mergePrivate(profile = {}, priv = {}, contact = null) {
  const merged = { ...profile }
  PRIVATE_FIELDS.forEach((k) => { if (priv && priv[k] !== undefined) merged[k] = priv[k] })
  const docs = priv && priv.documents
  if (docs || contact) {
    const f = profile.formData || {}
    merged.formData = {
      ...f,
      ...(docs && { requiredDocuments: { ...(f.requiredDocuments || {}), ...docs } }),
      ...(contact && { contactDetails: { ...(f.contactDetails || {}), ...pickContact(contact) } }),
    }
  }
  return merged
}

/**
 * Contact details only the advisor and BIG admins may read (agreed 23 Dec 2026). An SME/NGO sees them once
 * both sides confirm the work. Path: advisorProfiles/{uid}/private/contact. The name, title, position and
 * place stay on the profile, because matching and the SME/NGO preview use them.
 */
export const CONTACT_FIELDS = ["email", "mobile", "phone", "linkedinProfile", "preferredContactMethod"]
export function pickContact(details = {}) {
  return Object.fromEntries(CONTACT_FIELDS.filter((k) => details && details[k] !== undefined).map((k) => [k, details[k]]))
}

/** Splits the profile form into what any member may read and what stays private. */
export function splitPrivate(formData = {}) {
  const { requiredDocuments, ...open } = formData
  if (open.contactDetails) {
    open.contactDetails = Object.fromEntries(Object.entries(open.contactDetails).filter(([k]) => !CONTACT_FIELDS.includes(k)))
  }
  return { open, contact: pickContact(formData.contactDetails), documents: requiredDocuments || {} }
}

/**
 * My Clients (advisor round, 23 Dec 2026; agreed with the product owner the same day).
 * A client is a request at Engaged (active) or one that reached Engaged and was later closed (past).
 * Requests that were declined or closed before engagement are not clients. Archived clients are hidden
 * unless asked for. Meetings are the advisor's smeCalendarEvents; notes come from the advisor's private
 * record (advisorProfiles/{uid}/private/clients), keyed by the SME/NGO's id.
 */
const asDate = (v) => {
  if (!v) return null
  const d = typeof v.toDate === "function" ? v.toDate() : new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}
const CANCELLED = /cancel|declin|reject/i
const HELD = /confirm|accept|complet|schedul|held/i

/** When a meeting is (or was), from its confirmed date or its first proposed date. */
export function meetingDate(m = {}) {
  return asDate(m.scheduledDate) || asDate(((m.availableDates || [])[0] || {}).date)
}

export function everEngaged(row = {}) {
  if (stageOf(row.status) === "engaged") return true
  if (/completed|deal successful/i.test(String(row.status || ""))) return true
  if (confirmState(row).both) return true
  return (Array.isArray(row.statusHistory) ? row.statusHistory : []).some((h) => h && stageOf(h.status) === "engaged")
}

/**
 * The meetings with one SME/NGO, sorted into what an advisor needs to know (24 Dec 2026): `next` is the first one
 * agreed, `waiting` has times they can still pick, `lapsed` had times that all passed without an answer, and `held`
 * have finished: a session under way is still `next`, so its video link stays in reach. Times that are only suggested never count as booked.
 */
export function sessionsWith(row = {}, meetings = [], now = Date.now()) {
  const t = now instanceof Date ? now.getTime() : now
  const who = [row.smeUserId, row.smeId].filter(Boolean)
  const mine = meetings
    .filter((m) => who.includes(m.smeId))
    .map((m) => ({ ...m, when: meetingDate(m), state: String(m.meetingStatus || m.status || "") }))
    .filter((m) => m.when && !CANCELLED.test(m.state))
  const agreed = mine.filter((m) => HELD.test(m.state)).sort((a, b) => a.when - b.when)
  const pending = mine.filter((m) => /pending/i.test(m.state)).map((m) => ({
    ...m, times: (m.availableDates || []).map((d) => asDate(d && d.date)).filter((d) => d && d.getTime() > t).sort((a, b) => a - b),
  }))
  return {
    next: agreed.find((m) => endOf(m) > t) || null,
    upcoming: agreed.filter((m) => endOf(m) > t),
    held: agreed.filter((m) => endOf(m) <= t),
    waiting: pending.filter((m) => m.times.length).sort((a, b) => a.times[0] - b.times[0])[0] || null,
    lapsed: pending.filter((m) => !m.times.length).sort((a, b) => b.when - a.when)[0] || null,
  }
}

/** When a booked meeting ends. An hour when its times aren't on record. */
function endOf(m) {
  const mins = (v) => { const [h, x] = String(v || "").split(":").map(Number); return h * 60 + x }
  const length = (mins(m.scheduledTimeSlot?.end) - mins(m.scheduledTimeSlot?.start) + 1440) % 1440
  return m.when.getTime() + (length || 60) * 60000
}

/** Why suggested times can't be sent, or "". */
export function timesProblem(times = [], now = Date.now()) {
  const set = times.filter(Boolean).map((t) => new Date(t).getTime())
  if (!set.length) return "Add at least one time."
  if (set.some((t) => Number.isNaN(t))) return "One of the times isn't complete."
  if (set.some((t) => t <= now)) return "Choose times that are still to come."
  if (new Set(set).size !== set.length) return "Two of the times are the same."
  return ""
}

/** The time of the last message to or from each person, whichever side sent it: { theirId: Date }. */
export function lastMessages(messages = [], me = "") {
  const out = {}
  messages.forEach((m) => {
    const who = m.from === me ? m.to : m.from
    const at = asDate(m.date) || asDate(m.createdAt)
    if (who && who !== me && at && (!out[who] || at > out[who])) out[who] = at
  })
  return out
}

export function clientList(rows = [], meetings = [], notes = {}, now = Date.now(), { showArchived = false, messaged = {} } = {}) {
  const t = now instanceof Date ? now.getTime() : now
  const out = { active: [], past: [], archived: 0 }
  rows.forEach((row) => {
    if (!everEngaged(row)) return
    if (row.archived) { out.archived += 1; if (!showArchived) return }
    const { next, waiting, lapsed, upcoming, held } = sessionsWith(row, meetings, t)
    const contacts = [asDate(row.lastActivity), asDate(row.updatedAt), messaged[row.smeUserId], messaged[row.smeId], ...held.map((m) => m.when)].filter(Boolean)
    const history = (row.statusHistory || []).filter((h) => h && stageOf(h.status) === "engaged").map((h) => asDate(h.at)).filter(Boolean)
    const note = (notes && notes[row.smeId]) || null
    const client = {
      ...row,
      since: asDate(row.engagedAt) || history.sort((a, b) => a - b)[0] || asDate(row.createdAt),
      sessionsHeld: held.length,
      held,
      upcoming,
      nextSession: next ? { when: next.when, title: next.title || next.purpose || "Session", where: next.location || "" } : null,
      waiting,
      lapsed,
      lastContact: contacts.sort((a, b) => b - a)[0] || null,
      note: note && note.text ? note.text : "",
      noteUpdatedAt: note ? asDate(note.updatedAt) : null,
    }
    if (stageOf(row.status) === "engaged") out.active.push(client)
    else out.past.push(client)
  })
  const byRecent = (a, b) => ((b.lastContact || 0) - (a.lastContact || 0))
  out.active.sort(byRecent)
  out.past.sort(byRecent)
  return out
}

/**
 * My Plan (advisor round, 23 Dec 2026; agreed with the product owner the same day).
 * Advisors join free and pay nothing. The SME/NGO pays a flat match fee per confirmed engagement, charged only
 * once both sides confirm after the intro call; it is included free on Growth Suite, not charged if the advisor
 * cancels before the first session, and the first 30 days after launch are fee-free (launch offer). Payments are
 * off (PAYMENTS_LIVE=false), so nothing is charged yet. Set LAUNCH_DATE when BIG goes live.
 */
export const MATCH_FEE = { amount: 199, vatIncluded: true, payer: "SME/NGO" }
export const LAUNCH_OFFER_DAYS = 30
export const LAUNCH_DATE = null

/** Whether the launch offer applies on a date (always true before a launch date is set). */
export function launchOfferOn(date = new Date(), launch = LAUNCH_DATE) {
  if (!launch) return true
  const start = new Date(launch).getTime()
  const t = new Date(date).getTime()
  return t >= start && t < start + LAUNCH_OFFER_DAYS * 86400000
}

/** Fee status of each engagement, for the advisor's information only (the SME/NGO pays). */
export function engagementFees(clients = [], { paymentsLive = false, launch = LAUNCH_DATE } = {}) {
  return clients.map((c) => {
    const when = c.since || null
    const growthSuite = !!(c.growthSuite || c.smeGrowthSuite)
    let status
    if (growthSuite) status = "Included on Growth Suite"
    else if (!paymentsLive) status = "Not charged: payments not live yet"
    else if (when && launchOfferOn(when, launch)) status = "Launch offer: no fee"
    else status = "Paid by the SME/NGO"
    const free = growthSuite || status.startsWith("Launch")
    return { id: c.id, name: c.name, since: when, status, amount: free ? 0 : MATCH_FEE.amount }
  })
}

/* ------------------------------------------------------------------------------------------------
 * Home, round 2 (prototype approved by the product owner, 23 Dec 2026).
 * ---------------------------------------------------------------------------------------------- */
/** One request as My Requests and Home show it. */
export function requestRow(id, x) {
  return {
    id,
    smeId: x.smeId,
    smeUserId: x.smeUserId || x.smeId,
    name: x.smeName || "An SME/NGO",
    sector: x.smeSector || "",
    location: x.smeLocation || "",
    stage: x.smeStage || "",
    support: x.smeSupport || "",
    revenue: x.revenue || "",
    compensation: x.advisorCompensationModel || "",
    bigScore: typeof x.bigScore === "number" && x.bigScore > 0 ? Math.round(x.bigScore) : null,
    status: x.status || "Contacted",
    createdAt: x.createdAt || null,
    firstRespondedAt: x.firstRespondedAt || null,
    updatedAt: x.updatedAt || null,
    meetingStatus: x.meetingStatus || "",
    startWhen: x.smeStartWhen || "",
    advisorConfirmedAt: x.advisorConfirmedAt || null,
    smeConfirmedAt: x.smeConfirmedAt || null,
  }
}

/** Reply time counts requests made in the last 90 days, so old requests don't hold an advisor back for ever. */
export const REPLY_WINDOW_DAYS = 90
/** The advisor's average time to a first reply, from real requests only. Null until there is one to measure. */
export function replyTime(rows = [], now = Date.now(), windowDays = REPLY_WINDOW_DAYS) {
  const t = now instanceof Date ? now.getTime() : now
  const from = t - windowDays * 86400000
  const days = rows.map((r) => {
    const asked = toTime(r.createdAt)
    const replied = toTime(r.firstRespondedAt)
    return asked && asked >= from && replied && replied >= asked ? (replied - asked) / 86400000 : null
  }).filter((d) => d !== null)
  return days.length ? { days: days.reduce((a, b) => a + b, 0) / days.length, count: days.length } : null
}
export function replyTimeText(days) {
  if (days < 1 / 24) return { value: "Under 1", unit: "hour" }
  if (days < 1) { const h = Math.round(days * 24); return h === 24 ? { value: "1", unit: "day" } : { value: String(h), unit: h === 1 ? "hour" : "hours" } }
  const d = days < 10 ? Math.round(days * 10) / 10 : Math.round(days)
  return { value: String(d), unit: d === 1 ? "day" : "days" }
}

/**
 * Whether the advisor is taking new clients, and how many at once. Set on Home, kept on the profile
 * (advisorProfiles/{uid}.availability) because SMEs/NGOs need to see "Fully booked". On unless switched off.
 */
export function availabilityOf(profile = {}) {
  const a = (profile && profile.availability) || {}
  const places = Number(a.places)
  return { taking: a.taking !== false, places: Number.isInteger(places) && places > 0 ? places : null }
}

/** What would still raise the score, biggest first. `waiting` steps are BIG's to do, not the advisor's. */
export function scoreSteps(v) {
  const part = (id) => v.parts.find((p) => p.id === id)
  const refs = part("references")
  const sections = part("questionnaire").items.filter((s) => !s.done).length
  const unconfirmed = Math.min(2, refs.refs) - Math.min(2, refs.refsConfirmed)
  const work = 2 - Math.min(2, refs.engagements)
  return [
    ...part("profile").items.filter((i) => !i.ok).map((i) => ({ pts: 5, text: `complete ${i.label.toLowerCase()}` })),
    ...part("documents").items.filter((d) => !d.checked).map((d) => ({ pts: d.points, text: d.id === "cvResume" ? "add a checked CV" : d.id === "idPassport" ? "add a checked ID or passport" : "add a checked certificate" })),
    ...(sections ? [{ pts: sections * 5, text: `finish the questionnaire (${sections} ${sections === 1 ? "section" : "sections"} left)` }] : []),
    ...(refs.refs < 2 ? [{ pts: (2 - refs.refs) * 5, text: refs.refs ? "add one more reference" : "add two references" }] : []),
    ...(unconfirmed > 0 ? [{ pts: unconfirmed * 5, waiting: true, text: `BIG confirms your ${unconfirmed === 1 ? "reference" : "references"}` }] : []),
    ...(work > 0 ? [{ pts: work * 5, text: work === 1 ? "take on one more client" : "take on two clients" }] : []),
  ].sort((a, b) => (a.waiting ? 1 : 0) - (b.waiting ? 1 : 0) || b.pts - a.pts)
}

/** Unread messages from people (not BIG's own notices), newest first, one line per sender. */
export function unreadFromPeople(messages = [], { me = "", skip = [] } = {}) {
  const bySender = new Map()
  messages.filter((m) => m && m.from && m.from !== me && !m.deleted && m.read !== true && m.type === "inbox"
    && m.from !== "system" && !/^big ?marketplace\b/i.test(m.from) && !skip.includes(m.from))
    .sort((a, b) => toTime(b.date) - toTime(a.date))
    .forEach((m) => {
      const had = bySender.get(m.from)
      if (had) had.count += 1
      else bySender.set(m.from, { from: m.from, name: m.fromName || m.sender || "Someone", text: m.subject || m.content || "", at: m.date, count: 1 })
    })
  return [...bySender.values()]
}

/** The advisor's agreed meetings from today on, soonest first. Times only proposed don't count yet. */
export function upcomingSessions(meetings = [], now = Date.now()) {
  const start = new Date(now); start.setHours(0, 0, 0, 0)
  return meetings.map((m) => ({ id: m.id, title: m.title || m.purpose || "Session", who: m.smeName || "", when: meetingDate(m), time: (((m.availableDates || [])[0] || {}).timeSlots || [{}])[0].start || "", state: String(m.meetingStatus || m.status || "") }))
    .filter((m) => m.when && m.when >= start && HELD.test(m.state) && !CANCELLED.test(m.state))
    .sort((a, b) => a.when - b.when)
}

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
  const refs = Array.isArray(profile.references) ? profile.references : []

  const profileItems = PROFILE_SECTIONS.filter((s) => s.id !== "requiredDocuments").map((s) => ({ id: s.id, label: s.label, ok: done[s.id] === true, points: 5 }))
  const docItems = CHECKED_DOCS.map((d) => {
    const state = documentState(docs[d.id], ai[d.id], checks[d.id])
    return { ...d, onFile: state !== "missing", checked: state === "checked" || state === "ai-passed", state, ai: ai[d.id] || null }
  })
  const q = questionnaireStatus(profile.questionnaire || {})
  const goodRefs = refs.filter((r) => r && filled(r.name) && filled(r.relationship) && (filled(r.email) || filled(r.phone)))
  const engagedCount = requests.filter((r) => {
    // Work that reached Engaged, now or earlier (statusHistory keeps the steps after a request closes).
    const hist = Array.isArray(r.statusHistory) ? r.statusHistory : []
    return stageOf(r.status) === "engaged" || /completed/i.test(String(r.status || "")) || hist.some((h) => h && stageOf(h.status) === "engaged")
  }).length

  const parts = [
    { id: "profile", label: "Profile", max: 25, points: profileItems.filter((i) => i.ok).length * 5, items: profileItems },
    { id: "documents", label: "Documents checked by BIG", max: 30, points: docItems.filter((d) => d.checked).reduce((n, d) => n + d.points, 0), items: docItems },
    { id: "questionnaire", label: "Advisor questionnaire", max: 25, points: q.points, items: q.sections },
    {
      id: "references", label: "References and track record", max: 20,
      points: Math.min(2, goodRefs.length) * 5 + Math.min(2, engagedCount) * 5,
      refs: goodRefs.length, engagements: engagedCount,
    },
  ]
  const score = parts.reduce((n, p) => n + Math.min(p.max, p.points), 0)
  const approval = approvalState(score, profile.bigApproval)
  return { score, ready: score >= VERIFIED_AT, verified: approval === "approved", approval, toVerified: Math.max(0, VERIFIED_AT - score), parts }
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
export function documentState(stored, aiCheck, bigCheck) {
  const url = firstUrl(stored)
  if (!url) return "missing"
  if (bigCheck && bigCheck.status === "checked") return "checked"
  if (aiCheck && aiCheck.fileUrl === url) return aiCheck.passed === true ? "ai-passed" : "ai-failed"
  return "waiting"
}

/** "approved", "rejected", "pending" (80 or more, waiting for BIG) or "not-ready". */
export function approvalState(score, bigApproval) {
  const st = bigApproval && bigApproval.status
  if (st === "approved") return "approved"
  if (st === "rejected") return "rejected"
  return score >= VERIFIED_AT ? "pending" : "not-ready"
}

/** Reads the AI check's answer into what is stored. Only an explicit pass counts. */
export function aiCheckRecord(result = {}, fileUrl = "") {
  const status = String(result.status || "")
  const passed = result.isValid === true && !/reject|fail|invalid|error|offline|not_audited/i.test(status)
  return {
    passed,
    status: status.slice(0, 60),
    message: String(result.message || "").slice(0, 500),
    warnings: (Array.isArray(result.warnings) ? result.warnings : []).slice(0, 5).map((w) => String(w).slice(0, 200)),
    fileUrl,
  }
}

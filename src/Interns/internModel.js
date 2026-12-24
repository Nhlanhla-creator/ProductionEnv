/**
 * Intern dashboard model (intern round, 21 Dec 2026): what the Home page, the profile and the match table share.
 * Pure functions only, so they are easy to test.
 */
import { INK, ROLE, STATUS } from "../design/kit"

const has = (v) => (Array.isArray(v) ? v.filter(Boolean).length > 0 : typeof v === "number" ? true : !!String(v || "").trim())
const first = (v) => (Array.isArray(v) ? v[0] : v)
export const docUrl = (v) => {
  const x = first(v)
  return typeof x === "string" ? x : x?.url || x?.downloadURL || null
}

/**
 * Application stages as an intern sees them. The stored statuses are shared with the SME side, so they are not
 * renamed; each one is grouped into a stage that means something to a student.
 */
export const STAGES = [
  { id: "matched", label: "Matched", statuses: ["New Match", "Matched"] },
  { id: "applied", label: "Applied", statuses: ["Applied", "Requested", "Application Sent", "Submitted", "Pending", "submitted"] },
  { id: "shortlisted", label: "Shortlisted", statuses: ["Shortlisted"] },
  { id: "interview", label: "Interview", statuses: ["Contacted/Interview", "Contacted", "Interview", "Interviewing"] },
  { id: "offer", label: "Offer", statuses: ["Confirmed", "Confirmed/Term Sheet Sign", "Accepted", "Offer"] },
  { id: "placed", label: "Placed", statuses: ["Contract Signed", "Contract_signed", "Active"] },
  { id: "completed", label: "Completed", statuses: ["Completed", "Successfully Completed"] },
]
export const DECLINED = ["Declined", "Rejected", "Withdrawn", "Closed"]

export function stageOf(status) {
  const s = String(status || "").trim()
  if (!s) return "applied"
  if (DECLINED.some((d) => d.toLowerCase() === s.toLowerCase())) return "declined"
  const hit = STAGES.find((g) => g.statuses.some((x) => x.toLowerCase() === s.toLowerCase()))
  return hit ? hit.id : "applied"
}
export const stageLabel = (id) => (id === "declined" ? "Not this time" : (STAGES.find((s) => s.id === id) || {}).label || "Applied")
export const applicationStatus = (a) => a?.pipelineStage || a?.status || a?.currentStatus || ""

/** Who pays the stipend, in the words an intern needs: the SME, a sponsor, or both (BIG Launch routes A and B). */
export function fundedBy(app) {
  const t = `${app?.fundType || ""} ${app?.funding || ""} ${app?.fundingRoute || ""}`.toLowerCase()
  if (/route\s*b|shared|partial|split|co-?fund/.test(t)) return { id: "shared", label: "Shared: host and sponsor" }
  if (/route\s*a|sponsor|seta|yes\b|bursary|fully funded/.test(t)) return { id: "sponsor", label: "Sponsor" }
  if (/self|unpaid|no stipend|none/.test(t)) return { id: "none", label: "No stipend" }
  if (/sme|host|company|paid/.test(t)) return { id: "host", label: "Host SME/NGO" }
  return { id: "unknown", label: "To be confirmed" }
}

/**
 * Profile strength: the five steps of the profile, each with the items that make a strong card.
 * `step` matches the profile step ids, so a missing item can open the right step.
 */
export function profileChecklist(formData = {}) {
  const p = formData.personalOverview || {}
  const a = formData.academicOverview || {}
  const e = formData.experienceTrackRecord || formData.experienceTrack || {}
  const s = formData.skillsInterests || {}
  // The presentation section saves one level deeper (professionalPresentation.professionalPresentation).
  const pr = { ...(formData.professionalPresentation || {}), ...(formData.professionalPresentation?.professionalPresentation || {}) }
  const d = formData.requiredDocuments || {}
  const pp = formData.placementPreferences || {}
  const skills = [...(s.technicalSkills || []), ...(s.softSkills || [])]
  const experience = has(e.internshipExperience) || has(e.workExperiences?.map?.((w) => w?.description)) || has(e.academicProjects) || has(e.volunteerWork) || has(e.leadershipExperience)
  return [
    { id: "name", step: "about", label: "Your name and phone number", done: has(p.fullName) && has(p.phone || p.phoneNumber) },
    { id: "where", step: "about", label: "Where you can work", done: has(p.provinces) && has(p.cities) },
    { id: "track", step: "studies", label: "Your track and how you can work", done: has(pp.track) && has(pp.formats) },
    { id: "studies", step: "studies", label: "Your studies", done: has(a.institution) && has(a.degree) && has(a.fieldOfStudy) && has(a.yearOfStudy) },
    { id: "experience", step: "experience", label: "Experience, projects or volunteering", done: experience },
    { id: "skills", step: "skills", label: "At least 5 skills", done: skills.length >= 5 },
    { id: "languages", step: "skills", label: "Languages you speak", done: has(s.languagesSpoken) },
    { id: "availability", step: "skills", label: "When you can start", done: has(s.availabilityStart) },
    { id: "photo", step: "show", label: "A profile photo", done: !!docUrl(d.profilePhoto) },
    { id: "cv", step: "show", label: "Your CV", done: !!docUrl(d.cvFile) },
    { id: "transcript", step: "show", label: "Your academic transcript", done: !!docUrl(d.transcriptFile) },
    { id: "cover", step: "show", label: "A short cover letter", done: has(pr.coverLetter) },
  ]
}
export function profileStrength(formData) {
  const list = profileChecklist(formData)
  const done = list.filter((x) => x.done).length
  return { percent: Math.round((done / list.length) * 100), done, total: list.length, missing: list.filter((x) => !x.done) }
}

/** The documents an intern keeps on BIG, in one list (My Documents and the profile use the same one). */
export const DOCUMENTS = [
  { id: "cvFile", label: "CV", type: "Application", need: "required" },
  { id: "transcriptFile", label: "Academic transcript", type: "Studies", need: "recommended" },
  { id: "proofOfStudy", label: "Proof of study", type: "Studies", need: "required" },
  { id: "idDocument", label: "ID document", type: "Identity", need: "at application" },
  { id: "profilePhoto", label: "Profile photo", type: "Application", need: "recommended" },
  { id: "motivationLetter", label: "Motivation letter", type: "Application", need: "optional" },
  { id: "portfolioFile", label: "Portfolio or sample work", type: "Application", need: "optional" },
  { id: "references", label: "Reference letters", type: "Application", need: "optional" },
  { id: "proofOfBankAccount", label: "Proof of bank account", type: "Placement", need: "once placed" },
]

/** Greeting for the time of day, in the person's own time zone. */
export function greeting(now = new Date()) {
  const h = now.getHours()
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"
}

/** One status, the same on every page. */
export function statusOf(d, files) {
  if (files.length) return { id: "onfile", label: "On file", bg: STATUS.goodSoft, fg: STATUS.good }
  if (d.need === "required") return { id: "needed", label: "Needed now", bg: STATUS.warnSoft, fg: STATUS.warn }
  if (d.need === "recommended") return { id: "recommended", label: "Recommended", bg: STATUS.infoSoft, fg: STATUS.info }
  if (d.need === "optional") return { id: "optional", label: "Optional", bg: ROLE.tagBg, fg: INK.muted }
  return { id: "later", label: d.need === "once placed" ? "Once placed" : "When you apply", bg: ROLE.tagBg, fg: INK.muted }
}


/**
 * Can this intern apply? (Product owner, 21 Dec 2026.) Interns see every internship SMEs/NGOs publish, with
 * their match. They can apply when the match and their BIG Intern Score are high enough and the stipend fits
 * their track: an independent placement comes with a stipend; an academic (WIL) placement may be unpaid.
 * Change the thresholds here; the table and its explanations follow.
 */
export const APPLY_RULES = { minMatch: 50, minScore: 50 }
export const offersStipend = (stipend) => !/pro-?bono|^no$|none|unpaid/i.test(String(stipend || "").trim())
const dayOf = (v) => { const d = v?.toDate ? v.toDate() : v ? new Date(v) : null; return d && !Number.isNaN(d.getTime()) ? d : null }
/** An internship closes once its start date has passed. One without a date stays open. */
export function hasStarted(startDate, now = new Date()) {
  const d = dayOf(startDate)
  return !!d && d < new Date(now.getFullYear(), now.getMonth(), now.getDate())
}
export function canApply({ match = 0, score = 0, track = "", stipend = "", startDate = "" }, rules = APPLY_RULES, now = new Date()) {
  if (hasStarted(startDate, now)) return { ok: false, closed: true, reasons: [{ id: "closed", text: `This internship started on ${niceDate(startDate)}, so it no longer takes applications.` }] }
  const reasons = []
  if ((Number(match) || 0) < rules.minMatch)
    reasons.push({ id: "match", text: `Your match is ${Math.round(Number(match) || 0)}%. You can apply from ${rules.minMatch}%.`, fix: { label: "Add skills and update your profile", to: "/intern-profile?step=skills" } })
  if ((Number(score) || 0) < rules.minScore)
    reasons.push({ id: "score", text: `Your BIG Intern Score is ${Math.round(Number(score) || 0)}%. You can apply from ${rules.minScore}%.`, fix: { label: "See how to raise your score", to: "/intern-dashboard" } })
  if (track === "independent" && !offersStipend(stipend))
    reasons.push({ id: "stipend", text: "This internship has no stipend. Independent placements come with one; unpaid placements are for academic (WIL) placements.", fix: { label: "Check your track", to: "/intern-profile?step=studies" } })
  return { ok: reasons.length === 0, reasons }
}

const days = (a, b) => {
  const x = new Date(a), y = new Date(b)
  return Number.isNaN(x.getTime()) || Number.isNaN(y.getTime()) ? null : Math.max(0, Math.round((y - x) / 86400000))
}
const countBy = (items) => {
  const m = new Map()
  items.filter(Boolean).forEach((x) => m.set(x, (m.get(x) || 0) + 1))
  return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value)
}

/** My Insights: a summary of the intern's applications and the open internships (tested). */
export function summariseInsights({ apps = [], listings: all = [], myProvinces = [], now = new Date() }) {
  const listings = all.filter((l) => !hasStarted(l.internshipRequest?.startDate, now))
  const stages = STAGES.map((s) => ({ label: s.label, value: apps.filter((a) => stageOf(applicationStatus(a)) === s.id).length }))
  const decided = apps.filter((a) => ["offer", "placed", "completed", "declined"].includes(stageOf(applicationStatus(a))))
  const offers = decided.filter((a) => stageOf(applicationStatus(a)) !== "declined").length
  const replies = apps.filter((a) => stageOf(applicationStatus(a)) !== "applied" && stageOf(applicationStatus(a)) !== "matched")
    .map((a) => days(a.appliedDate || a.createdAt, a.updatedAt || a.stageUpdatedAt)).filter((d) => d !== null)
  const req = (l) => l.internshipRequest || {}
  const job = (l) => l.jobOverview || {}
  const paid = listings.filter((l) => req(l).stipendOffered === "Yes" || (req(l).stipendAmount && offersStipend(req(l).stipendAmount))).length
  const provinces = countBy(listings.flatMap((l) => job(l).provinces || (job(l).province ? [job(l).province] : [])))
  const roles = countBy(listings.flatMap((l) => (req(l).internRoles?.length ? req(l).internRoles : [job(l).internshipTitle])).map(roleName).filter(Boolean))
  return {
    total: apps.length,
    stages,
    offerRate: decided.length ? Math.round((offers / decided.length) * 100) : null,
    replyDays: replies.length ? Math.round(replies.reduce((s, d) => s + d, 0) / replies.length) : null,
    open: listings.length,
    paidShare: listings.length ? Math.round((paid / listings.length) * 100) : null,
    nearMe: myProvinces.length ? listings.filter((l) => (job(l).provinces || [job(l).province]).some((p) => myProvinces.includes(p))).length : null,
    provinces: provinces.slice(0, 5),
    roles: roles.slice(0, 5),
  }
}


/**
 * How well an intern's studies and skills fit an internship's role, from 0 to 1 (21 Dec 2026).
 * Before this, an Environmental Science graduate scored 61% for Cybersecurity and HR alike, because only work mode,
 * location and availability counted when the skills didn't. Matching now scales the whole score by this fit.
 */
const STOP = new Set(["intern", "interns", "internship", "and", "of", "the", "for", "in", "a", "to", "with", "test", "request", "assistant", "junior", "trainee", "graduate", "programme", "program", "role", "other"])
// Skills almost every job asks for, and words that say nothing about a field. They don't make a role fit on their own.
const EVERYDAY = new Set(["communication", "communicating", "skill", "skills", "microsoft", "ms", "office", "excel", "word", "powerpoint", "outlook", "computer", "literacy", "problem", "solving", "teamwork", "team", "work", "working", "player", "time", "management", "critical", "thinking", "leadership", "organisation", "organisational", "organization", "organizational", "planning", "research", "reporting", "report", "analysis", "analytical", "support", "ability", "attention", "detail", "interpersonal", "presentation", "general", "basic", "advanced", "english", "bachelor", "science", "sciences", "degree", "diploma", "certificate", "honours", "national", "bsc", "studies"])
const words = (v) => String(Array.isArray(v) ? v.join(" ") : v || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w))
// Fields of study and the role words they lead to.
export const FIELD_ROLES = [
  [/computer|information technology|software|it\b/, ["software", "developer", "development", "it", "support", "cybersecurity", "cyber", "data", "web", "network", "systems", "digital"]],
  [/accounting|finance|economics/, ["finance", "financial", "accounting", "accounts", "bookkeeping", "audit", "tax", "payroll", "analyst", "business"]],
  [/marketing|graphic design|fine arts|drama|languages|english/, ["marketing", "social", "media", "content", "communications", "brand", "design", "writing", "digital", "sales"]],
  [/human resources|psychology|social work|sociology/, ["hr", "human", "resources", "people", "recruitment", "talent", "training", "wellness"]],
  [/business|entrepreneur|supply chain/, ["business", "operations", "admin", "administration", "procurement", "supply", "logistics", "sales", "customer", "service", "analyst", "project"]],
  [/environmental|geology|biology|chemistry/, ["environmental", "environment", "sustainability", "sheq", "safety", "water", "conservation", "agri", "agriculture", "laboratory", "lab", "mining", "esg"]],
  [/mining|civil|mechanical|electrical|industrial engineering|physics/, ["engineering", "engineer", "mining", "maintenance", "technical", "production", "plant", "mechanical", "electrical", "civil", "safety", "quality"]],
  [/law|political/, ["legal", "law", "compliance", "contracts", "policy", "governance"]],
  [/education/, ["training", "teaching", "education", "facilitator", "learning"]],
  [/nursing|pharmacy|medicine|physiotherapy|occupational|dentistry/, ["health", "clinic", "medical", "wellness", "care", "pharmacy"]],
]
// Only what the host can see too (the intern's summary), so both sides get the same result: no passionAreas here.
export function roleRelevance(formData = {}, request = {}) {
  const ir = request.internshipRequest || {}
  const job = request.jobOverview || {}
  const roleWords = new Set(words([job.internshipTitle, ir.internRolesText, ...(Array.isArray(ir.internRoles) ? ir.internRoles.map((r) => (typeof r === "string" ? r : r?.role || r?.title || r?.name || "")) : []), job.department, ...(Array.isArray(job.preferredSkills) ? job.preferredSkills : [])]))
  if (!roleWords.size) return 0.5 // the request names no role: neither for nor against
  const s = formData.skillsInterests || {}
  const a = formData.academicOverview || {}
  const shared = (list) => { const mine = new Set(words(list)); return [...roleWords].filter((w) => !EVERYDAY.has(w) && mine.has(w)).length }
  const direct = shared([...(s.technicalSkills || []), a.fieldOfStudy, a.degree])
  const interested = shared(s.industryInterests || []) > 0 // wanting to work in a field helps a little; it isn't knowing it
  const field = `${a.fieldOfStudy || ""} ${a.degree || ""}`.toLowerCase()
  const viaField = FIELD_ROLES.filter(([re]) => re.test(field)).some(([, roles]) => roles.some((r) => roleWords.has(r)))
  return Math.min(1, (direct ? 0.5 + 0.25 * Math.min(direct, 2) : interested ? 0.2 : 0) + (viaField ? 0.6 : 0))
}
/** Whether one of the intern's skills is asked for: whole words, and never an everyday skill alone. */
export function hasAskedSkill(skills = [], asked = []) {
  const role = new Set(words(asked))
  return skills.some((skill) => { const w = words(skill).filter((x) => !EVERYDAY.has(x)); return w.length > 0 && w.every((x) => role.has(x)) })
}
/** The whole match, scaled by role fit: a role that doesn't fit can't score high on location and timing alone. */
export const scaleByRelevance = (score, relevance) => Math.round(score * (0.35 + 0.65 * Math.max(0, Math.min(1, relevance))))

/** Display helpers: no "Not Provided", "N/A" or list prefixes on screen. */
export const shown = (v) => { const t = String(v ?? "").trim(); return !t || /^(n\/?a|not provided|not specified|unnamed.*|-)$/i.test(t) ? "" : t }
export const institutionName = (v) => shown(v).replace(/^(University|TVET|College|Other)\s*-\s*/i, "")
const GENERIC_HOST = /^(our organi[sz]ation|organi[sz]ation|sponsor|unnamed.*|internship program team)$/i
export const hostName = (v) => { const t = shown(v); return !t || GENERIC_HOST.test(t) ? "Host SME/NGO" : t }
/** 15 January 2027, or "" when it isn't a date. */
export const niceDate = (v) => { const d = dayOf(v); return d ? d.toLocaleDateString("en-ZA", { day: "numeric", month: "long", year: "numeric" }) : "" }
export const availableFrom = (v, now = new Date()) => { const d = dayOf(v); return !d ? shown(v) : d <= now ? "now" : `from ${niceDate(d)}` }
/** "English(fluent)" reads as "English (fluent)", "limpopo" as "Limpopo". */
export const tidy = (v) => { const t = shown(v).replace(/\s*\(/g, " (").replace(/\s+/g, " ").replace(/\((it|ict|hr)\)/gi, (x) => x.toUpperCase()); return /^(isi|si|se|xi|tshi)[A-Z]/.test(t) ? t : t.charAt(0).toUpperCase() + t.slice(1) }
/** R8000 and "8000" read as R8 000. Words such as "Pro-Bono" stay as they are. */
export function rand(v) {
  const t = String(v ?? "").trim().replace(/^ZAR\s*/i, "R").replace(/^R\s+/, "R")
    .replace(/\d[\d ,]*\d/g, (x) => { const n = x.replace(/\D/g, ""); return n.length > 3 ? n.replace(/\B(?=(\d{3})+$)/g, " ") : x })
  return /^\d[\d ]*$/.test(t) ? `R${t}` : t
}

/** Rows for applications whose internship is no longer listed, so My Matches shows every application Home counts. */
export function unlistedRows(apps = [], claimed = new Set()) {
  return apps.filter((a) => !claimed.has(a.docId)).map((a) => ({
    id: `application-${a.docId}`, applicationId: a.smeApplicationId || "", applicationDocId: a.docId, originalSponsorId: a.sponsorId, programIndex: 0, unlisted: true,
    smseName: hostName(a.sponsorName), location: a.location || "N/A", sector: a.sector || "", operationStage: "N/A", internshipRole: shown(a.role) || "Internship",
    briefDescription: { title: shown(a.role) || "Internship", company: hostName(a.sponsorName), duration: "", requirements: [], responsibilities: [], benefits: [], applicationProcess: "This internship is no longer listed. Message the host if you need its details." },
    stipend: a.fundType || "not specified", startDate: a.startDate || "", matchPercentage: Number(a.matchAnalysis?.overallScore) || null, matchBreakdown: null,
    status: applicationStatus(a) || "Applied", action: "Application exists", applicationExists: true, applicationData: a, ratingRecommendation: "Not Yet Completed", documents: [], notes: [],
  }))
}
export const roleName = (r) => shown(typeof r === "string" ? r : r?.role || r?.title || r?.name || r?.label || "")

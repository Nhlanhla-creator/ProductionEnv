/**
 * A university's students on BIG (catalyst round step 3, product owner's decisions of 28 Dec 2026;
 * plan: claude/catalyst-round-plan.md).
 * - A student picks their university on their intern profile and ticks "Share my progress with my university".
 * - The server builds each row from the student's profile and applications when the university opens My Students.
 *   The university never reads the student's records itself, so no Firestore rule is needed.
 * - What the university sees: name, email, studies, placement stage, host, dates and learning goals.
 *   Never ID numbers, phone, CV or documents. Host assessments come in a later step.
 * Used by the server (packed by scripts/build-university-students.cjs) and by the page.
 */
import { STAGES, applicationStatus, stageOf, stageLabel } from "../Interns/internModel"

/** Furthest first; a declined application counts least. */
const ORDER = ["completed", "placed", "offer", "interview", "shortlisted", "applied", "matched", "declined"]

const clean = (v) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v))
const notGiven = (v) => !v || /^(n\/a|tbd|not provided|not specified)$/i.test(clean(v))

/** The application that got furthest, or null. */
export function furthestApplication(apps = []) {
  let best = null
  for (const a of apps) {
    const rank = ORDER.indexOf(stageOf(applicationStatus(a)))
    if (best === null || rank < best.rank) best = { app: a, rank }
  }
  return best ? best.app : null
}

/** The tile a student counts under on My Students. */
export function groupOf(stage) {
  if (stage === "completed") return "finished"
  if (stage === "placed") return "placed"
  if (stage === "interview" || stage === "offer") return "interviewing"
  return "looking"
}

export const GROUPS = [
  { id: "looking", label: "Looking" },
  { id: "interviewing", label: "Interviewing or offered" },
  { id: "placed", label: "Placed" },
  { id: "finished", label: "Finished" },
]

/** One student's row, from their intern profile record and their applications. */
export function studentRow(uid, profile = {}, apps = []) {
  const f = profile.formData || profile || {}
  const person = f.personalOverview || {}
  const study = f.academicOverview || {}
  const placement = f.placementPreferences || {}
  const app = furthestApplication(apps)
  const stage = app ? stageOf(applicationStatus(app)) : "none"
  const pick = (a, b) => clean(a === "Other" ? b : a)
  return {
    id: uid,
    name: clean(person.fullName) || "Name not given",
    email: clean(person.email),
    qualification: pick(study.degree, study.degreeOther),
    field: pick(study.fieldOfStudy, study.fieldOther),
    year: pick(study.yearOfStudy, study.yearOther),
    graduationYear: clean(study.graduationYear),
    track: placement.track === "academic" ? "Work-integrated learning" : placement.track ? "Independent placement" : "",
    learningGoals: clean(placement.learningGoals),
    stage,
    stageLabel: stage === "none" ? "Not applied yet" : stageLabel(stage),
    group: groupOf(stage),
    host: app && !notGiven(app.sponsorName) ? clean(app.sponsorName) : "",
    role: app && !notGiven(app.role) ? clean(app.role) : "",
    startDate: app && !notGiven(app.startDate) ? clean(app.startDate) : "",
    endDate: app && !notGiven(app.endDate) ? clean(app.endDate) : "",
    applications: apps.length,
  }
}

/** How many students are in each tile. */
export const countGroups = (rows) => Object.fromEntries(GROUPS.map((g) => [g.id, rows.filter((r) => r.group === g.id).length]))

/** A name a student typed for a university that isn't on BIG yet, as one key per university. */
export const universityKey = (name) => clean(name).toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80)

export const STAGE_IDS = STAGES.map((s) => s.id)

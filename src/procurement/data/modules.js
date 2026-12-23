/**
 * BIG Prism modules. What a corporate says it wants to do decides which modules its menu and Home show
 * (module plan, section 3; prototype approved by the product owner, 23 Dec 2026).
 * Goal ids are the ones saved at sign-up (LoginRegister.js, Corporate).
 */
import { ACCENTS } from "../../design/kit"

export const MODULES = [
  { id: "procurement", label: "Procurement", colour: ACCENTS.sienna, route: "/procurement/requests" },
  { id: "esd", label: "Supplier development", colour: ACCENTS.petrol, route: "/procurement/cohorts" },
  // Built in steps 4 and 5. Until then they can be chosen, but have no page to open.
  { id: "interns", label: "Internships", colour: ACCENTS.violet, soon: true },
  { id: "csi", label: "Corporate affairs", colour: ACCENTS.teal, soon: true },
  { id: "reports", label: "Reports", colour: ACCENTS.wine, route: "/procurement/reports" },
]

export const GOALS = [
  { id: "find-suppliers", title: "Find and verify capable suppliers", module: "procurement" },
  { id: "supplier-pipeline", title: "Build a supplier pipeline", module: "procurement" },
  { id: "find-partners", title: "Find partners", module: "procurement" },
  { id: "help-compliance", title: "Help suppliers close compliance gaps", module: "esd" },
  { id: "run-esd", title: "Run a supplier development programme", module: "esd" },
  { id: "sponsor-support", title: "Sponsor business support", module: "esd" },
  { id: "sponsor-internships", title: "Sponsor or manage internships", module: "interns" },
  { id: "fund-ngos", title: "Fund NGOs and community programmes", module: "csi" },
  { id: "monitor-portfolio", title: "Track supplier and programme results", module: "reports" },
]

// Answers given on the buyer profile before goals existed
const EARLIER = {
  pre_vet: "find-suppliers",
  build_pipeline: "supplier-pipeline",
  improve_onboarding: "find-suppliers",
  localisation: "supplier-pipeline",
  prepare_tenders: "supplier-pipeline",
  fast_track_rfp: "supplier-pipeline",
  manage_esd: "run-esd",
}

const known = (ids) => GOALS.map((g) => g.id).filter((id) => ids.includes(id))
const list = (v) => (Array.isArray(v) ? v : [])

/** Goals saved on the profile, else the ones picked at sign-up, else worked out from earlier profile answers. */
export function goalsOf(profile = {}, account = {}) {
  const objectives = profile?.objectives || {}
  if (Array.isArray(objectives.goals)) return known(objectives.goals)
  const atSignUp = known([...list(account?.roleObjectives), account?.primaryObjective])
  if (atSignUp.length) return atSignUp
  return known(list(objectives.selectedObjectives).map((id) => EARLIER[id]))
}

/** The modules those goals open. No goals yet, or "Show everything": all of them. */
export const modulesFor = (goals = [], showAll = false) =>
  showAll || !goals.length
    ? MODULES
    : MODULES.filter((m) => GOALS.some((g) => g.module === m.id && goals.includes(g.id)))

/** Whole days from today to a yyyy-mm-dd date, or null. */
export function daysTo(date, today = new Date()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date || ""))
  if (!m) return null
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((new Date(+m[1], +m[2] - 1, +m[3]) - from) / 86400000)
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** What needs the corporate now, from its own saved records only. Most urgent first. */
export function needsYou({ tenders = [], requests = [] }, today = new Date()) {
  const closing = tenders
    .map((t) => ({ t, days: daysTo(t.revisedDueDate || t.dueDate, today) }))
    .filter(({ t, days }) => days !== null && days >= 0 && days <= 7 && t.statusOverride !== "Closed")
    .sort((a, b) => a.days - b.days)
    .map(({ t, days }) => ({
      id: `tender-${t.id}`,
      module: "procurement",
      title: t.tenderName || "Tender",
      text: days === 0 ? "Closes today" : `Closes in ${plural(days, "day")}`,
      action: "Open tenders",
      route: "/procurement/requests",
    }))
  const replies = requests
    .filter((r) => r.status === "Submitted")
    .map((r) => ({
      id: `reply-${r.id}`,
      module: "procurement",
      title: r.supplierName || "A supplier",
      text: "Sent the information you asked for",
      action: "Read the reply",
      route: "/procurement/interactions",
    }))
  return [...closing, ...replies]
}

/** How far the profile is: goals first, then the buying questions only when a buying module is on. */
export function profileProgress(goals = [], completedMap = {}) {
  const on = modulesFor(goals).map((m) => m.id)
  const buying = goals.length > 0 && (on.includes("procurement") || on.includes("esd"))
  const steps = [goals.length > 0, !!completedMap.objectives]
  if (buying) steps.push(...["demand", "compliance", "decisions", "environment", "consent"].map((k) => !!completedMap[k]))
  return Math.round((steps.filter(Boolean).length / steps.length) * 100)
}

/**
 * BIG Prism modules. What a corporate says it wants to do decides which modules its menu and Home show
 * (module plan, section 3; prototype approved by the product owner, 23 Dec 2026).
 * Goal ids are the ones saved at sign-up (LoginRegister.js, Corporate).
 */
import { ACCENTS } from "../../design/kit"
import { tenderCloses } from "../../opportunities/corporateTenders"

export const MODULES = [
  { id: "procurement", label: "Procurement", colour: ACCENTS.sienna, route: "/procurement/requests" },
  { id: "esd", label: "Supplier development", colour: ACCENTS.petrol, route: "/procurement/cohorts" },
  // Built in steps 4 and 5. Until then they can be chosen, but have no page to open.
  { id: "interns", label: "Internships", colour: ACCENTS.violet, soon: true },
  { id: "csi", label: "Corporate affairs", colour: ACCENTS.teal, soon: true },
  { id: "reports", label: "Reports", colour: ACCENTS.wine, route: "/procurement/reports" },
]

// One goal per module, with no overlap (product owner, 24 Dec 2026). Reports isn't a goal: everyone gets it.
export const GOALS = [
  { id: "find-suppliers", title: "Buy from verified suppliers and partners", module: "procurement" },
  { id: "run-esd", title: "Develop our suppliers (ESD)", module: "esd" },
  { id: "sponsor-internships", title: "Sponsor internships and graduates", module: "interns" },
  { id: "fund-ngos", title: "Fund NGOs and communities (CSI/CSR)", module: "csi" },
]

// Goals offered before 24 Dec 2026, still saved on some accounts
const REPLACED = {
  "supplier-pipeline": "find-suppliers",
  "find-partners": "find-suppliers",
  "help-compliance": "run-esd",
  "sponsor-support": "run-esd",
}

// Answers given on the buyer profile before goals existed
const EARLIER = {
  pre_vet: "find-suppliers",
  build_pipeline: "find-suppliers",
  improve_onboarding: "find-suppliers",
  localisation: "find-suppliers",
  prepare_tenders: "find-suppliers",
  fast_track_rfp: "find-suppliers",
  manage_esd: "run-esd",
}

const known = (ids) => {
  const now = ids.map((id) => REPLACED[id] || id)
  return GOALS.map((g) => g.id).filter((id) => now.includes(id))
}
const list = (v) => (Array.isArray(v) ? v : [])

/** Goals saved on the profile, else the ones picked at sign-up, else worked out from earlier profile answers. */
export function goalsOf(profile = {}, account = {}) {
  const objectives = profile?.objectives || {}
  if (Array.isArray(objectives.goals)) return known(objectives.goals)
  const atSignUp = known([...list(account?.roleObjectives), account?.primaryObjective])
  if (atSignUp.length) return atSignUp
  return known(list(objectives.selectedObjectives).map((id) => EARLIER[id]))
}

/** The modules those goals open, and always Reports. No goals yet, or "Show everything": all of them. */
export const modulesFor = (goals = [], showAll = false) =>
  showAll || !goals.length
    ? MODULES
    : MODULES.filter((m) => m.id === "reports" || GOALS.some((g) => g.module === m.id && goals.includes(g.id)))

/** Whole days from today to a yyyy-mm-dd date, or null. */
export function daysTo(date, today = new Date()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date || ""))
  if (!m) return null
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((new Date(+m[1], +m[2] - 1, +m[3]) - from) / 86400000)
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** Still open: not closed by the corporate, and its closing day and time haven't passed. */
export const isOpenTender = (t, now = new Date()) =>
  t.statusOverride !== "Closed" && (daysTo(t.revisedDueDate || t.dueDate, now) ?? 0) >= 0 && !(t.dueTime && tenderCloses(t) <= now)

/**
 * What needs the corporate now, from its own saved records only. Most urgent first.
 * published: how the suppliers' copies stand, by tender id: { opened }. A closed tender whose bids are still sealed comes first.
 */
export function needsYou({ tenders = [], requests = [], published = {} }, today = new Date()) {
  const sealed = tenders
    .filter((t) => published[t.id] && published[t.id].status !== "removed" && !published[t.id].opened && !isOpenTender(t, today) && (t.respondBy || "big") === "big")
    .map((t) => ({ id: `sealed-${t.id}`, module: "procurement", title: t.tenderName || "Tender", text: "Closed. The bids are still sealed", action: "Open the bids", route: "/procurement/requests" }))
  const closing = tenders
    .map((t) => ({ t, days: daysTo(t.revisedDueDate || t.dueDate, today) }))
    .filter(({ t, days }) => days !== null && days >= 0 && days <= 7 && isOpenTender(t, today))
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
  return [...sealed, ...closing, ...replies]
}

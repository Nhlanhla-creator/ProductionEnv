/**
 * What the BIG admin pages read from the saved `users` records: who has admin access, and each member's plan.
 * Pure functions, so they can be tested. Nothing here is a sample.
 */
import { subscriptionLapsed } from "../../billing/billingLogic"

const text = (v) => (typeof v === "string" ? v.trim() : "")
const isAdminWord = (v) => v === "Admin" || v === "admin"

/** The same test as `storedAdminRole` in the database rules, so the list shows who the database treats as an admin. */
export function hasAdminAccess(u = {}) {
  const list = (v) => Array.isArray(v) && v.some(isAdminWord)
  return list(u.roleArray) || list(u.roles) || text(u.role).split(",").map((r) => r.trim()).some(isAdminWord)
}

export const asDate = (v) => {
  const d = v?.toDate ? v.toDate() : v ? new Date(v) : null
  return d && !Number.isNaN(d.getTime()) ? d : null
}
export const showDate = (v) => {
  const d = asDate(v)
  return d ? d.toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" }) : "Not recorded"
}

export const personName = (u = {}) =>
  [text(u.firstName), text(u.lastName)].filter(Boolean).join(" ") || text(u.companyName) || text(u.displayName) || text(u.username) || "No name on file"

export const adminRows = (users = []) => users
  .filter(hasAdminAccess)
  .map((u) => ({ id: u.id, name: personName(u), email: text(u.email), lastActive: asDate(u.lastActiveAt) }))
  .sort((a, b) => (b.lastActive?.getTime() || 0) - (a.lastActive?.getTime() || 0))

const TYPES = { smse: "SME/NGO", sme: "SME/NGO", smses: "SME/NGO", investor: "Investor", catalyst: "Catalyst", accelerator: "Catalyst", cmf: "CMF", programsponsor: "Sponsor", program_sponsor: "Sponsor", sponsor: "Sponsor", advisor: "Advisor", associator: "Association", businessassociation: "Association" }
export const typeLabel = (v) => TYPES[text(v).toLowerCase()] || text(v) || "Not recorded"

// Plans are saved under older names; members see these.
const PLAN_NAMES = { Standard: "Matchmaking", Premium: "Growth Suite" }
const FREE = ["", "free", "basic", "start", "discover"]

/** How a saved plan stands today. Free plans give null: there is nothing to list. */
export function planState(s, now = new Date()) {
  if (!s || typeof s !== "object" || FREE.includes(text(s.plan).toLowerCase())) return null
  const status = text(s.status).toLowerCase()
  const voucher = s.source === "voucher"
  const trial = !!s.isTrialPeriod || status === "trial" || status === "trialing"
  if (status === "cancelled" || status === "canceled") return "Cancelled"
  if (subscriptionLapsed(s, now)) return voucher ? "Voucher ended" : "Trial ended"
  if (voucher) return "Voucher"
  if (trial) return "Free trial"
  return "On the plan"
}

export function planRows(users = [], now = new Date()) {
  return users
    .map((u) => ({ u, s: u.currentSubscription, state: planState(u.currentSubscription, now) }))
    .filter((x) => x.state)
    .map(({ u, s, state }) => {
      const type = typeLabel(s.userType || u.currentRole || u.role)
      return {
        id: u.id, name: personName(u), email: text(u.email), type, state,
        plan: type === "SME/NGO" ? PLAN_NAMES[s.plan] || s.plan : s.plan,
        started: asDate(s.trialStartDate || s.startDate || s.lastUpdated),
        ends: asDate(s.source === "voucher" ? s.voucherExpiresAt : s.trialEndDate || s.renewalDate),
      }
    })
    .sort((a, b) => (b.started?.getTime() || 0) - (a.started?.getTime() || 0))
}

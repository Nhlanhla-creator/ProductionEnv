/**
 * An association's own members: SMEs/NGOs that said in their profile that they belong to it.
 * The link is the association's name, saved on both sides, as the Member Ecosystem pages use it.
 *
 * An association sees each member's company summary, never the full profile (product owner, 28 Dec 2026): no email, phone,
 * address, exact turnover or files. It writes to members through BIG Messages. Members being deleted have no summary.
 */
import { doc, getDoc } from "firebase/firestore"
import { db } from "../firebaseConfig"
import { loadCompanySummaries } from "../services/companySummary"
import { turnoverText } from "../utils/turnoverForMatching"

const first = (v) => (Array.isArray(v) ? v[0] : v)
export const label = (v) => {
  const t = String(v || "").replace(/[_-]+/g, " ").trim()
  return t ? t[0].toUpperCase() + t.slice(1) : ""
}

export function toMember(id, d = {}) {
  const e = d.entityOverview || {}
  return {
    id, name: e.tradingName || e.registeredName || "No name on file", sector: label(first(e.economicSectors)), province: label(first(e.operatingProvinces) || e.province),
    size: label(e.entitySize), type: label(e.legalStructure), employees: e.fullTimeEmployees || e.employeeCount || "", turnover: turnoverText(d),
    bbbee: label(d.legalCompliance?.bbbeeLevel), documents: d.documentsOnFile || [], company: d,
  }
}

/** Members counted by one answer, largest first. Blank answers are counted as "Not given". */
export function countBy(members, key) {
  const n = {}
  members.forEach((m) => { const k = m[key] || "Not given"; n[k] = (n[k] || 0) + 1 })
  return Object.entries(n).map(([k, value]) => ({ label: k, value })).sort((a, b) => (a.label === "Not given") - (b.label === "Not given") || b.value - a.value || a.label.localeCompare(b.label))
}

/**
 * The association's own name, as chosen in its profile. `name` is "" while nobody can be matched: nothing chosen yet, or
 * "Other" (`notListed`). "Other" is what everyone picks whose association isn't on BIG's list, so it names no association.
 */
export async function ownName(uid) {
  const own = await getDoc(doc(db, "universalProfiles", uid))
  const e = own.exists() ? own.data().entityOverview || {} : {}
  const name = e.industryAssociation || ""
  return name === "Other" ? { name: "", notListed: true, typedName: (e.industryAssociationOther || "").trim() } : { name }
}

export async function loadMembers(uid) {
  const own = await ownName(uid)
  const { name } = own
  if (!name) return { ...own, members: [] }
  const members = (await loadCompanySummaries())
    .filter((c) => c.id !== uid && c.entityOverview?.memberOfAssociation === "yes" && [].concat(c.entityOverview.industryAssociations || []).includes(name))
    .map((c) => toMember(c.id, c))
    .sort((a, b) => a.name.localeCompare(b.name))
  return { name, members }
}

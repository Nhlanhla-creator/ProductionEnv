/**
 * An association's own members: SMEs/NGOs that said in their profile that they belong to it.
 * The link is the association's name, saved on both sides, as the Member Ecosystem pages use it.
 */
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore"
import { db } from "../firebaseConfig"
import { visibleDocs } from "../utils/listable"

const first = (v) => (Array.isArray(v) ? v[0] : v)
export const label = (v) => {
  const t = String(v || "").replace(/[_-]+/g, " ").trim()
  return t ? t[0].toUpperCase() + t.slice(1) : ""
}

export function toMember(id, d = {}) {
  const e = d.entityOverview || {}
  return { id, name: e.tradingName || e.registeredName || "No name on file", sector: label(first(e.economicSectors)), province: label(first(e.operatingProvinces) || e.province) }
}

/** Members counted by one answer, largest first. Blank answers are counted as "Not given". */
export function countBy(members, key) {
  const n = {}
  members.forEach((m) => { const k = m[key] || "Not given"; n[k] = (n[k] || 0) + 1 })
  return Object.entries(n).map(([k, value]) => ({ label: k, value })).sort((a, b) => (a.label === "Not given") - (b.label === "Not given") || b.value - a.value || a.label.localeCompare(b.label))
}

/** `name` is "" when the association hasn't chosen its own name in its profile yet. */
export async function loadMembers(uid) {
  const own = await getDoc(doc(db, "universalProfiles", uid))
  const name = own.exists() ? own.data().entityOverview?.industryAssociation || "" : ""
  if (!name) return { name: "", members: [] }
  const snap = await getDocs(query(collection(db, "universalProfiles"), where("entityOverview.memberOfAssociation", "==", "yes")))
  const members = visibleDocs(snap.docs)
    .filter((d) => d.id !== uid && [].concat(d.data().entityOverview?.industryAssociations || []).includes(name))
    .map((d) => toMember(d.id, d.data()))
    .sort((a, b) => a.name.localeCompare(b.name))
  return { name, members }
}

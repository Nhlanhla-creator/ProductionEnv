/** One-time move of ID numbers and home addresses out of company profiles (profile privacy plan, stage 1). */
import { collection, doc, getDocs, runTransaction, serverTimestamp } from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"
import { PRIVATE_FIELDS, PEOPLE_LISTS, registersRef, splitOwnership } from "../../smses/UniversalProfile/privateRegisters"

/** Analysis results keep a copy of the whole profile, so they hold the same details. */
export const COPIES = ["aiLegitimacyEvaluation", "aiLeadershipEvaluation", "aiGovernanceEvaluation", "aiOperationalEvaluations", "aiFundabilityEvaluations", "aiProfileEvaluations", "aiFinancialEvaluations", "aiPitchEvaluations", "profileEvaluations", "aiEvaluations", "bigEvaluations", "MyuniversalProfiles"]

const isPlain = (v) => v && typeof v === "object" && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null)
const dirty = (row) => isPlain(row) && PRIVATE_FIELDS.some((f) => f in row)

// Object.is, because NaN !== NaN: an invalid number in a record used to look like a change.
/** The same value with the private fields removed from every copied profile in it, or the very same object if there are none. */
export function scrub(value, key = "") {
  if (Array.isArray(value)) {
    const people = PEOPLE_LISTS.includes(key)
    const next = value.map((v) => (people && dirty(v) ? Object.fromEntries(Object.entries(v).filter(([k]) => !PRIVATE_FIELDS.includes(k))) : scrub(v)))
    return next.some((v, i) => !Object.is(v, value[i])) ? next : value
  }
  if (!isPlain(value)) return value // dates, references and other Firestore values stay as they are
  let changed = false
  const next = {}
  for (const [k, v] of Object.entries(value)) { next[k] = scrub(v, k); if (!Object.is(next[k], v)) changed = true }
  return changed ? next : value
}

const peopleIn = (ownership) => Object.keys(splitOwnership(ownership).people).length
const stillHolds = (ownership) => PEOPLE_LISTS.some((l) => Array.isArray(ownership?.[l]) && ownership[l].some(dirty))

/** Counts only. Nothing is changed, and no name or number leaves this function. */
export async function scan() {
  const profiles = await getDocs(collection(db, "universalProfiles"))
  const todo = profiles.docs.filter((d) => stillHolds(d.data().ownershipManagement)).map((d) => ({ id: d.id, people: peopleIn(d.data().ownershipManagement) }))
  const copies = []
  const unread = []
  for (const name of COPIES) {
    try {
      const snap = await getDocs(collection(db, name))
      snap.docs.forEach((d) => { const data = d.data(); if (scrub(data) !== data) copies.push({ name, id: d.id }) })
    } catch { unread.push(name) }
  }
  return { profiles: profiles.size, todo, copies, unread }
}

/** Both writes happen together or not at all. Anything already in the private record is kept. */
export const moveProfile = (uid) => runTransaction(db, async (t) => {
  const profileRef = doc(db, "universalProfiles", uid)
  const [profileSnap, privateSnap] = [await t.get(profileRef), await t.get(registersRef(uid))]
  const ownership = profileSnap.data()?.ownershipManagement
  if (!stillHolds(ownership)) return 0
  const { profile, people } = splitOwnership(ownership)
  const kept = privateSnap.exists() ? privateSnap.data().people || {} : {}
  if (Object.keys(people).length) t.set(registersRef(uid), { people: { ...people, ...kept }, updatedAt: serverTimestamp(), updatedBy: auth.currentUser.uid })
  t.update(profileRef, { ownershipManagement: profile })
  return Object.keys(people).length
})

export async function cleanCopy({ name, id }) {
  const ref = doc(db, name, id)
  await runTransaction(db, async (t) => {
    const data = (await t.get(ref)).data()
    const next = scrub(data)
    if (next === data) return
    t.update(ref, Object.fromEntries(Object.entries(next).filter(([k, v]) => v !== data[k])))
  })
}

/**
 * ID numbers and home addresses of shareholders and directors (stage 1 of the profile privacy plan, 20 Dec 2026).
 *
 * Company profiles are read by matching, so these two fields don't belong in them. They are kept in
 * universalProfiles/{uid}/private/registers, which only the owner, the team's editors and BIG admins can read:
 *   { people: { [personId]: { idNumber, address } }, updatedAt, updatedBy }
 * The profile keeps a random personId on each person, which says nothing about them.
 *
 * Screens still see one form: the two are joined on load and split again on save.
 */
import { doc, getDoc, serverTimestamp, writeBatch } from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"

export const PRIVATE_FIELDS = ["idNumber", "address"]
/** Every list of people in Ownership and Management. "governingBody" and "founders" are older names. */
export const PEOPLE_LISTS = ["shareholders", "directors", "governingBody", "founders", "executives"]

/** Yes/no marks left in the profile, so "what's missing" stays right for people who can't see the details. */
const MARKS = { idNumber: "hasIdNumber", address: "hasAddress" }
/** Is this detail on record, whether or not this person may see it? */
export const onRecord = (row, field) => filled(row?.[field]) || row?.[MARKS[field]] === true

const filled = (v) => v !== undefined && v !== null && String(v).trim() !== ""
const newId = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`)

/** Splits Ownership and Management into what the profile may hold, and the private part. */
export function splitOwnership(ownership, makeId = newId) {
  const people = {}
  const used = new Set()
  const withIds = { ...(ownership || {}) }
  const profile = { ...(ownership || {}) }
  for (const list of PEOPLE_LISTS) {
    if (!Array.isArray(ownership?.[list])) continue
    withIds[list] = []
    profile[list] = []
    for (const row of ownership[list]) {
      if (!row || typeof row !== "object") { withIds[list].push(row); profile[list].push(row); continue }
      const hasPrivate = PRIVATE_FIELDS.some((f) => filled(row[f]))
      let personId = row.personId
      // Only people with something private need an id. A copied row gets its own.
      if (hasPrivate && (!personId || used.has(personId))) personId = makeId()
      if (personId) used.add(personId)
      const next = personId ? { ...row, personId } : { ...row }
      const open = { ...next }
      PRIVATE_FIELDS.forEach((f) => { if (filled(row[f])) open[MARKS[f]] = true; delete open[f] })
      if (hasPrivate) people[personId] = Object.fromEntries(PRIVATE_FIELDS.filter((f) => filled(row[f])).map((f) => [f, String(row[f]).trim()]))
      withIds[list].push(next)
      profile[list].push(open)
    }
  }
  return { profile, people, withIds }
}

/** Joins the private part back for the form. A value still in an older profile is kept until it has been moved. */
export function joinOwnership(ownership, { people, allowed }) {
  if (!ownership) return ownership
  const out = { ...ownership }
  for (const list of PEOPLE_LISTS) {
    if (!Array.isArray(ownership[list])) continue
    out[list] = ownership[list].map((row) => {
      if (!allowed || !row || typeof row !== "object") return row
      const { hasIdNumber, hasAddress, ...rest } = row // the form holds the details themselves, so the marks go
      return { ...rest, ...(row.personId && people[row.personId]) }
    })
  }
  return out
}

export const holdsPrivate = (ownership) => Object.keys(splitOwnership(ownership).people).length > 0
/** For copies that must never carry them, such as the one kept in this browser. */
export const withoutPrivate = (formData) => (formData?.ownershipManagement ? { ...formData, ownershipManagement: splitOwnership(formData.ownershipManagement).profile } : formData)

export const registersRef = (uid) => doc(db, "universalProfiles", uid, "private", "registers")

/** { people, allowed }. allowed is false for someone who may open the profile but not these details. */
export async function loadRegisters(uid) {
  try {
    const snap = await getDoc(registersRef(uid))
    return { people: snap.exists() ? snap.data().people || {} : {}, allowed: true }
  } catch (error) {
    if (error?.code !== "permission-denied") throw error // offline is not the same as not allowed
    return { people: {}, allowed: false }
  }
}

/**
 * Saves a profile change. When it includes Ownership and Management, the profile and the private record are written
 * together, so a number can't be lost between them or left behind in the profile.
 */
export async function saveProfile(profileRef, uid, data, { allowed }) {
  const batch = writeBatch(db)
  if (!data.ownershipManagement) {
    batch.set(profileRef, data, { merge: true })
    await batch.commit()
    return null
  }
  const { profile, people, withIds } = splitOwnership(data.ownershipManagement)
  if (!allowed && Object.keys(people).length) {
    throw Object.assign(new Error("You can't save ID numbers or addresses for this company. Ask the company owner to add them."), { code: "registers-not-allowed" })
  }
  batch.set(profileRef, { ...data, ownershipManagement: profile }, { merge: true })
  if (allowed) batch.set(registersRef(uid), { people, updatedAt: serverTimestamp(), updatedBy: auth.currentUser.uid })
  await batch.commit()
  return withIds
}

/** After a save, gives the people in the form the ids they were saved under, without touching anything typed meanwhile. */
export function adoptIds(ownership, saved) {
  if (!ownership || !saved) return ownership
  const out = { ...ownership }
  for (const list of PEOPLE_LISTS) {
    if (!Array.isArray(ownership[list])) continue
    const taken = new Set(ownership[list].map((r) => r?.personId).filter(Boolean))
    out[list] = ownership[list].map((row, i) => {
      const id = saved[list]?.[i]?.personId
      return row && !row.personId && id && !taken.has(id) && row.name === saved[list][i].name ? { ...row, personId: id } : row
    })
  }
  return out
}

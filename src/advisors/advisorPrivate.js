/**
 * The advisor's private verification record (advisor round, 22 Dec 2026):
 * advisorProfiles/{uid}/private/verification holds the questionnaire, references, AI check notes and
 * document dates. Only the advisor and BIG admins can read it; the profile itself is readable by any
 * signed-in user, so none of this may live there.
 */
import { deleteField, doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore"
import { db } from "../firebaseConfig"
import { PRIVATE_FIELDS } from "./advisorModel"

export const privateRef = (uid) => doc(db, "advisorProfiles", uid, "private", "verification")

/** Saves into the private record (merged). */
export function savePrivate(uid, data) {
  return setDoc(privateRef(uid), { ...data, updatedAt: serverTimestamp() }, { merge: true })
}

/**
 * Moves anything private that an earlier version saved on the profile into the private record,
 * then removes it from the profile. Safe to run more than once; private values already there win.
 */
export async function movePrivateOff(uid, profile) {
  const found = PRIVATE_FIELDS.filter((k) => profile && profile[k] !== undefined)
  if (!found.length) return false
  const snap = await getDoc(privateRef(uid))
  const existing = snap.exists() ? snap.data() : {}
  const toCopy = {}
  found.forEach((k) => { if (existing[k] === undefined) toCopy[k] = profile[k] })
  if (Object.keys(toCopy).length) await savePrivate(uid, toCopy)
  const clear = {}
  found.forEach((k) => { clear[k] = deleteField() })
  await setDoc(doc(db, "advisorProfiles", uid), clear, { merge: true })
  return true
}

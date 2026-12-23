/**
 * The advisor's private records (advisor round, 22 and 23 Dec 2026). The profile itself is readable by any
 * signed-in user, so none of this may live there. Only the advisor and BIG admins can read:
 *   advisorProfiles/{uid}/private/verification  questionnaire, references, AI check notes, document dates and links
 *   advisorProfiles/{uid}/private/contact       phone, email, LinkedIn
 *   advisorProfiles/{uid}/private/clients       client notes
 * and the files in Storage under privateDocuments/{uid}/advisorDocs/.
 */
import { deleteField, doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore"
import { deleteObject, getDownloadURL, ref, uploadBytes } from "firebase/storage"
import { db, storage } from "../firebaseConfig"
import { CONTACT_FIELDS, PRIVATE_FIELDS, pickContact } from "./advisorModel"

export const privateRef = (uid) => doc(db, "advisorProfiles", uid, "private", "verification")
export const contactRef = (uid) => doc(db, "advisorProfiles", uid, "private", "contact")

/** The advisor's private client notes (23 Dec 2026): advisorProfiles/{uid}/private/clients, { notes: { [smeId]: { text, updatedAt } } }. */
export const clientsRef = (uid) => doc(db, "advisorProfiles", uid, "private", "clients")

export function saveClientNote(uid, smeId, text) {
  const clean = String(text || "").trim().slice(0, 2000)
  return setDoc(clientsRef(uid), { notes: { [smeId]: { text: clean, updatedAt: new Date().toISOString() } }, updatedAt: serverTimestamp() }, { merge: true })
}

/** Saves into the private record (merged). */
export function savePrivate(uid, data) {
  return setDoc(privateRef(uid), { ...data, updatedAt: serverTimestamp() }, { merge: true })
}

/** Saves phone, email and LinkedIn into the private contact record (merged). */
export function saveContact(uid, details) {
  return setDoc(contactRef(uid), { ...pickContact(details), updatedAt: serverTimestamp() }, { merge: true })
}

const TYPES = {
  pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}

/** Uploads one document to the advisor's private folder and returns its link. */
export async function uploadPrivateFile(uid, docId, file) {
  const ext = (String(file.name || "").split(".").pop() || "").toLowerCase()
  const contentType = file.type || TYPES[ext]
  const known = Object.keys(TYPES).find((k) => TYPES[k] === contentType)
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const fileRef = ref(storage, `privateDocuments/${uid}/advisorDocs/${docId}_${stamp}${known ? `.${known}` : ""}`)
  await uploadBytes(fileRef, file, { contentType })
  return getDownloadURL(fileRef)
}

const listOf = (v) => (Array.isArray(v) ? v : v ? [v] : [])
const urlOf = (f) => (typeof f === "string" ? f : (f && (f.url || f.downloadURL)) || "")
const isOldFile = (url) => /\/o\/advisorProfile(%2F|\/)/i.test(url)

/**
 * Moves anything private that an earlier version saved on the profile into the private records, then removes
 * it from the profile. Safe to run more than once; private values already there win.
 */
export async function movePrivateOff(uid, profile) {
  const form = (profile && profile.formData) || {}
  const found = PRIVATE_FIELDS.filter((k) => profile && profile[k] !== undefined)
  const contact = pickContact(form.contactDetails)
  const contactKeys = CONTACT_FIELDS.filter((k) => contact[k] !== undefined)
  const docs = form.requiredDocuments
  if (!found.length && !contactKeys.length && docs === undefined) return false

  const [snap, contactSnap] = await Promise.all([getDoc(privateRef(uid)), getDoc(contactRef(uid))])
  const existing = snap.exists() ? snap.data() : {}
  const existingContact = contactSnap.exists() ? contactSnap.data() : {}

  const toCopy = {}
  found.forEach((k) => { if (existing[k] === undefined) toCopy[k] = profile[k] })
  const newDocs = Object.fromEntries(Object.entries(docs || {}).filter(([k]) => (existing.documents || {})[k] === undefined))
  if (Object.keys(newDocs).length) toCopy.documents = newDocs
  if (Object.keys(toCopy).length) await savePrivate(uid, toCopy)
  const newContact = Object.fromEntries(contactKeys.filter((k) => existingContact[k] === undefined).map((k) => [k, contact[k]]))
  if (Object.keys(newContact).length) await saveContact(uid, newContact)

  // Both copies are saved by now, so the originals can go.
  const clear = {}
  found.forEach((k) => { clear[k] = deleteField() })
  if (contactKeys.length || docs !== undefined) {
    clear.formData = {
      ...(contactKeys.length && { contactDetails: Object.fromEntries(contactKeys.map((k) => [k, deleteField()])) }),
      ...(docs !== undefined && { requiredDocuments: deleteField() }),
    }
  }
  await setDoc(doc(db, "advisorProfiles", uid), clear, { merge: true })
  return true
}

/**
 * Moves files uploaded before 23 Dec 2026 out of the old folder, so a link someone already has stops working.
 * A file that can't be read stays where it is; an old copy that can't be deleted is listed in `oldFiles`.
 * Both are tried again on the next visit.
 */
export async function moveFilesPrivate(uid) {
  const snap = await getDoc(privateRef(uid))
  const data = snap.exists() ? snap.data() : {}
  let moved = 0
  const left = []
  const removeOld = async (url) => {
    try { await deleteObject(ref(storage, url)) } catch (e) { if (e && e.code !== "storage/object-not-found") left.push(url) }
  }
  for (const url of data.oldFiles || []) await removeOld(url)
  for (const [docId, stored] of Object.entries(data.documents || {})) {
    const files = listOf(stored)
    if (!files.some((f) => isOldFile(urlOf(f)))) continue
    const next = []
    const old = []
    for (const f of files) {
      const url = urlOf(f)
      if (!isOldFile(url)) { next.push(f); continue }
      try {
        const res = await fetch(url)
        if (!res.ok) throw new Error(String(res.status))
        next.push(await uploadPrivateFile(uid, docId, await res.blob()))
        old.push(url)
      } catch (e) {
        next.push(f)
      }
    }
    if (!old.length) continue
    // The AI check belongs to the file it read; the same file in a new place keeps its result.
    const check = (data.aiChecks || {})[docId]
    const at = check ? files.findIndex((f) => urlOf(f) === check.fileUrl) : -1
    await savePrivate(uid, { documents: { [docId]: next }, ...(at >= 0 && { aiChecks: { [docId]: { fileUrl: urlOf(next[at]) } } }) })
    for (const url of old) await removeOld(url)
    moved += old.length
  }
  if (left.length || (data.oldFiles || []).length) await savePrivate(uid, { oldFiles: left })
  return moved
}

const running = {}
/** Everything above, once per visit however many pages ask for it. */
export function makePrivate(uid, profile) {
  if (!running[uid]) {
    running[uid] = movePrivateOff(uid, profile).then(() => moveFilesPrivate(uid)).catch((e) => { delete running[uid]; throw e })
  }
  return running[uid]
}

/**
 * Advisor documents on My Profile (advisor round, PR 3, 22 Dec 2026).
 * Upload goes to the same Storage path and profile field as the profile form
 * (`advisorProfile/{uid}/requiredDocuments/{docId}/{n}`, `formData.requiredDocuments.{docId}`).
 * Each ID, CV and certificate is then read by the server AI check (`validateMyDocument`, the same
 * Cloud Function the investor and SME sides use; keys stay on the server). The answer is kept in
 * the private record (`advisorProfiles/{uid}/private/verification`, `aiChecks.{docId}`) against the file it read. A BIG person still approves the Verified badge.
 */
import { httpsCallable } from "firebase/functions"
import { doc, serverTimestamp, setDoc } from "firebase/firestore"
import { getDownloadURL, ref, uploadBytes } from "firebase/storage"
import { db, functions, storage } from "../../firebaseConfig"
import { aiCheckRecord } from "../advisorModel"
import { savePrivate } from "../advisorPrivate"

export const MAX_BYTES = 10 * 1024 * 1024
const AI_LABELS = { idPassport: "ID Document", cvResume: "CV", certifications: "Certification" }
export const aiCheckable = (docId) => Boolean(AI_LABELS[docId])

const toBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onerror = () => reject(reader.error || new Error("Could not read the file."))
  reader.onload = () => resolve(String(reader.result).split(",")[1] || "")
  reader.readAsDataURL(file)
})

/** Runs the server AI check on one file and stores the answer. Never counts a failed call as a pass. */
export async function runAiCheck({ uid, docId, file, fileUrl, advisorName }) {
  let record
  try {
    const call = httpsCallable(functions, "validateMyDocument")
    const res = await call({
      documentLabel: AI_LABELS[docId],
      base64File: await toBase64(file),
      mimeType: file.type || "application/pdf",
      registeredName: advisorName || "",
      documentUrl: fileUrl,
    })
    record = aiCheckRecord((res && res.data && res.data.validationResult) || {}, fileUrl)
  } catch (e) {
    record = aiCheckRecord({ isValid: false, status: "error", message: "The AI check couldn't run just now. Try again in a minute." }, fileUrl)
  }
  // The AI's notes are private to the advisor and BIG (advisorProfiles is readable by any signed-in user).
  await savePrivate(uid, { aiChecks: { [docId]: { ...record, checkedAt: serverTimestamp() } } })
  return record
}

/** Uploads a file for one document (replacing a single document, adding to a list) and checks it. */
export async function uploadDocument({ uid, docDef, file, current, advisorName }) {
  if (file.size > MAX_BYTES) throw new Error("That file is over 10 MB. Please upload a smaller copy.")
  const ext = (file.name.split(".").pop() || "").toLowerCase()
  const allowed = docDef.accept.split(",").map((a) => a.replace(".", "").trim())
  if (!allowed.includes(ext)) throw new Error(`Please upload ${docDef.accept.replace(/\./g, "").replace(/,/g, ", ").toUpperCase()}.`)

  const existing = Array.isArray(current) ? current : current ? [current] : []
  const index = docDef.multiple ? existing.length : 0
  const fileRef = ref(storage, `advisorProfile/${uid}/requiredDocuments/${docDef.id}/${index}`)
  await uploadBytes(fileRef, file, { contentType: file.type || undefined })
  const url = await getDownloadURL(fileRef)
  // The newest file goes first: that's the one the AI check and the score read.
  const next = docDef.multiple ? [url, ...existing] : [url]

  const update = { formData: { requiredDocuments: { [docDef.id]: next } }, updatedAt: serverTimestamp() }
  if (docDef.id === "idPassport") update.completedSections = { requiredDocuments: true }
  await setDoc(doc(db, "advisorProfiles", uid), update, { merge: true })

  return aiCheckable(docDef.id) ? runAiCheck({ uid, docId: docDef.id, file, fileUrl: url, advisorName }) : null
}

/** Checks a file already on record. Needs the file's bytes; if the browser can't fetch them, asks for a re-upload. */
export async function checkExisting({ uid, docId, fileUrl, advisorName }) {
  let blob
  try {
    const r = await fetch(fileUrl)
    if (!r.ok) throw new Error(String(r.status))
    blob = await r.blob()
  } catch (e) {
    throw new Error("This file can't be opened for checking. Upload it again and it will be checked straight away.")
  }
  const file = new File([blob], `${docId}`, { type: blob.type || "application/pdf" })
  return runAiCheck({ uid, docId, file, fileUrl, advisorName })
}

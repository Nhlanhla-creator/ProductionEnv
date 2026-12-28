/**
 * My Documents for a CMF, on the same page parts as the SME/NGO one (28 Dec 2026): tabs, filters, status and
 * uploads in the row, and cards on a phone. A file is checked before it is saved, so a refused file never
 * replaces the one already there.
 */
import React, { useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { doc, onSnapshot, setDoc } from "firebase/firestore"
import { getDownloadURL, ref, uploadBytes } from "firebase/storage"
import { getFunctions, httpsCallable } from "firebase/functions"
import { auth, db, storage } from "../../firebaseConfig"
import { FONT, INK, RADIUS, STATUS, TYPE } from "../../design/kit"
import { PageHero, VisStyle } from "../../opportunities/visuals"
import UnifiedDocuments from "../../smses/MyDocuments/unifiedDocuments"
import { byLabel, filesOf, nameOf, savedList, statusOf, tabsFor, withFile } from "./documentList"

const MAX = 10 * 1024 * 1024
const TYPES = /\.(pdf|jpe?g|png)$/i

const asBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result).split(",")[1])
  reader.onerror = () => reject(reader.error)
  reader.readAsDataURL(file)
})

const problemWith = (error) => {
  if (String(error?.code).includes("resource-exhausted")) return "You've checked a lot of documents in a short time. Wait a few minutes, then try again."
  if (String(error?.code).includes("unauthenticated")) return "Your sign-in has ended. Sign in again, then upload the file."
  return "We couldn't check or save this file just now. Nothing was changed. Please try again."
}

export default function CMFDocuments() {
  const [uid, setUid] = useState(undefined) // undefined while loading, null when signed out
  const [profile, setProfile] = useState(null)
  const [busy, setBusy] = useState("")
  const [notice, setNotice] = useState(null) // { good, text }

  useEffect(() => onAuthStateChanged(auth, (u) => setUid(u ? u.uid : null)), [])
  useEffect(() => {
    if (!uid) return undefined
    return onSnapshot(doc(db, "cmfProfiles", `${uid}_cmf`), (snap) => setProfile(snap.exists() ? snap.data() : {}), () => { setProfile({}); setNotice({ text: "We couldn't load your documents. Refresh the page to try again." }) })
  }, [uid])

  const save = (id, list) => setDoc(doc(db, "cmfProfiles", `${uid}_cmf`), { documents: { [id]: list }, lastEditedAt: new Date().toISOString(), lastEditedBy: uid }, { merge: true })

  const upload = async (label, file, index = null) => {
    const d = byLabel(label)
    const registeredName = nameOf(profile)
    setNotice(null)
    if (!TYPES.test(file.name)) { setNotice({ text: `${file.name} wasn't uploaded. Use a PDF, JPG or PNG file.` }); return }
    if (file.size > MAX) { setNotice({ text: `${file.name} wasn't uploaded. It is larger than 10 MB.` }); return }
    if (!registeredName) { setNotice({ text: "Add your registered name to your profile first. We compare it with the name on the document." }); return }
    setBusy(label)
    try {
      const { data } = await httpsCallable(getFunctions(), "validateCMFDocument")({ documentLabel: label, base64File: await asBase64(file), mimeType: file.type, registeredName })
      const result = data.validationResult
      if (!result.isValid) {
        const kept = !d.multiple && filesOf(profile, label).length > 0
        setNotice({ text: `${label}: ${file.name} was not accepted. ${result.message}.${kept ? " Your earlier file is still in place." : ""}` })
        return
      }
      const at = Date.now()
      const storagePath = `cmfProfiles/${uid}/documents/${d.id}/${at}_${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`
      const fileRef = ref(storage, storagePath)
      await uploadBytes(fileRef, file)
      await save(d.id, withFile(savedList(profile, d.id), {
        id: `${d.id}-${at}`, name: file.name, url: await getDownloadURL(fileRef), storagePath, uploadedAt: new Date(at).toISOString(),
        fileSize: file.size, fileType: file.type, validationStatus: result.status, message: result.message, isValid: true, customName: null,
      }, { multiple: d.multiple, index }))
      setNotice({ good: true, text: `${label}: ${file.name} is saved and checked.` })
    } catch (error) {
      console.error("CMF document upload failed:", error)
      setNotice({ text: `${label}: ${problemWith(error)}` })
    } finally { setBusy("") }
  }

  const change = async (label, next, done) => {
    const d = byLabel(label)
    setNotice(null)
    try { await save(d.id, next(savedList(profile, d.id))); if (done) setNotice({ good: true, text: done }) }
    catch (error) { console.error("CMF document change failed:", error); setNotice({ text: `${label}: that didn't save. Please try again.` }) }
  }

  const handlers = {
    statusOf: (label) => statusOf(profile, label),
    filesOf: (label) => filesOf(profile, label),
    isMulti: (label) => Boolean(byLabel(label)?.multiple),
    expiryOf: () => null,
    messageOf: (label) => filesOf(profile, label).find((f) => f.status === "rejected")?.message || "",
    onUpload: (label, file) => upload(label, file),
    onAddMulti: (label, file) => upload(label, file),
    onReplaceMulti: (label, file, index) => upload(label, file, index),
    onRename: (label, index, name) => name.trim() && change(label, (list) => list.map((x, i) => (i === index ? { ...(typeof x === "string" ? { url: x } : x), customName: name.trim() } : x))),
    onDelete: (label, index) => window.confirm(`Delete this file from ${label}?`) && change(label, (list) => list.filter((_, i) => i !== index), `${label}: the file was deleted.`),
  }

  return (
    <main style={{ background: INK.canvas, minHeight: "100vh", padding: 20, boxSizing: "border-box", fontFamily: FONT.body }}>
      <VisStyle />
      <div style={{ maxWidth: 1400, margin: "0 auto", display: "grid", gap: 16, minWidth: 0 }}>
        <PageHero kind="document" title="Your documents, in one place" line="Upload each document once. BIG checks it before it is saved." />
        <p style={{ ...TYPE.small, color: INK.muted, margin: 0 }}>PDF, JPG or PNG, up to 10 MB a file. No ZIP files or Drive links.</p>
        <div aria-live="polite">
          {busy && <p style={{ ...TYPE.body, margin: 0, padding: "12px 16px", background: INK.card, border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, color: INK.body }}>Checking {busy}. This can take up to a minute.</p>}
          {!busy && notice && <p style={{ ...TYPE.body, margin: 0, padding: "12px 16px", background: INK.card, border: `1px solid ${notice.good ? STATUS.good : STATUS.bad}`, borderRadius: RADIUS.card, color: INK.ink }}>{notice.text}</p>}
        </div>
        {uid === null ? <p style={{ ...TYPE.body, color: INK.body }}>Sign in to see your documents.</p>
          : !profile ? <p role="status" style={{ ...TYPE.body, color: INK.muted }}>Loading your documents…</p>
          : <UnifiedDocuments h={handlers} uploading={Boolean(busy)} tabs={tabsFor(profile)} planNote={false} />}
      </div>
    </main>
  )
}

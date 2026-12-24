/**
 * My Profile: opens on the score, documents and preview once anything is saved, or on the form for a new advisor.
 * Phone, email and LinkedIn go to the private record (advisorPrivate.js); the rest is what SMEs/NGOs can read.
 */
import { useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { doc, getDoc, setDoc } from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"
import { INK, ui } from "../../design/kit"
import { mergePrivate, splitPrivate } from "../advisorModel"
import { contactRef, privateRef, saveContact } from "../advisorPrivate"
import AdvisorMyProfile from "./AdvisorMyProfile"
import EditProfile from "./EditProfile"
import { completeHelp, completedFrom, partFor, startForm } from "./profileForm"

async function readProfile(user) {
  const [snap, priv, contact, account] = await Promise.all([
    getDoc(doc(db, "advisorProfiles", user.uid)), getDoc(privateRef(user.uid)), getDoc(contactRef(user.uid)),
    getDoc(doc(db, "users", user.uid)).catch(() => null),
  ])
  const own = account && account.exists() ? account.data() : {}
  const profile = mergePrivate(snap.exists() ? snap.data() : {}, priv.exists() ? priv.data() : {}, contact.exists() ? contact.data() : null)
  return { profile, form: startForm(profile.formData, { firstName: own.firstName, lastName: own.lastName, email: user.email }) }
}

export default function AdvisorProfile() {
  const [user, setUser] = useState(undefined)
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const [editing, setEditing] = useState(null)
  const [saved, setSaved] = useState(false)
  const [verified, setVerified] = useState(false)

  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u || null)), [])
  const load = () => {
    setFailed(false)
    return readProfile(user).then((d) => { setData(d); return d }).catch(() => { setFailed(true); return null })
  }
  useEffect(() => {
    if (!user) return
    // Earlier versions kept a copy of the whole form, contact details included, in the browser.
    try { ["advisorProfileData", "advisorProfileCompletedSections", "advisorProfileSubmitted"].forEach((k) => localStorage.removeItem(k)) } catch (e) { /* no storage */ }
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const message = { padding: 32, fontFamily: "Inter, sans-serif", color: INK.muted }
  if (failed) {
    return (
      <main className="big-kit" style={message}>
        <p role="alert">Your profile didn't load. Check your connection and try again.</p>
        <button type="button" onClick={load} style={{ ...ui.button, minHeight: 44 }}>Try again</button>
      </main>
    )
  }
  if (!data) return <main className="big-kit" style={message}>Loading your profile…</main>

  const { profile, form } = data
  const started = profile.profileSubmitted === true || Object.values(profile.completedSections || {}).some(Boolean)

  const onSave = async (next) => {
    const full = completeHelp(next)
    const done = completedFrom(full)
    const { open, contact } = splitPrivate(full)
    await saveContact(user.uid, contact)
    await setDoc(doc(db, "advisorProfiles", user.uid), {
      formData: open,
      completedSections: done,
      ...(Object.values(done).every(Boolean) && { profileSubmitted: true }),
    }, { merge: true })
  }
  // My Profile passes on whether they're verified, because only it has loaded the track record that counts towards it.
  // Reads the profile again, so the form never reopens on answers that have since changed.
  const openForm = (section, isVerified) => { setSaved(false); setVerified(isVerified === true); load().then((d) => { if (d) setEditing(partFor(section, d.form)); window.scrollTo(0, 0) }) }
  const onBack = (didSave) => { setSaved(!!didSave); load().then(() => { setEditing(null); window.scrollTo(0, 0) }) }

  if (editing || !started) {
    return <EditProfile start={form} firstTime={!started} startPart={editing || "about"} verified={verified} onSave={onSave} onBack={onBack} />
  }
  return <AdvisorMyProfile onEdit={openForm} saved={saved} />
}

/** On the intern's own profile: whether companies can find them, and what the summary shows. */
import React, { useEffect, useState } from "react"
import { doc, getDoc, setDoc } from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"
import { FONT, INK, TYPE, ui } from "../../design/kit"
import { DEFAULT_PREFS, buildSummary } from "./sharing"

export async function saveSummary(profile, prefs) {
  const uid = auth.currentUser?.uid
  if (!uid) return
  let current = prefs
  if (!current) {
    const s = await getDoc(doc(db, "internSummaries", uid)).catch(() => null)
    current = s?.exists() ? { listed: s.data().listed, showFullName: s.data().showFullName } : DEFAULT_PREFS
  }
  await setDoc(doc(db, "internSummaries", uid), buildSummary(uid, profile, current))
}

export default function VisibilityPanel({ formData }) {
  const [prefs, setPrefs] = useState(null)
  const [note, setNote] = useState("")
  useEffect(() => {
    const uid = auth.currentUser?.uid
    if (!uid) return
    getDoc(doc(db, "internSummaries", uid)).then((s) => setPrefs(s.exists() ? { listed: s.data().listed, showFullName: s.data().showFullName } : DEFAULT_PREFS)).catch(() => setPrefs(DEFAULT_PREFS))
  }, [])
  if (!prefs) return null
  const change = async (next) => {
    setPrefs(next)
    try { await saveSummary({ formData }, next); setNote("Saved") } catch { setNote("Not saved. Please try again.") }
  }
  const row = { display: "flex", alignItems: "center", gap: 12, minHeight: 44, cursor: "pointer", ...TYPE.body, color: INK.ink }
  return (
    <section aria-labelledby="vis-title" style={{ ...ui.card, background: "#fff", padding: 16, margin: "12px 0", fontFamily: FONT.body, display: "grid", gap: 4 }}>
      <h2 id="vis-title" style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>What companies can see</h2>
      <p style={{ ...TYPE.body, margin: "0 0 4px", color: INK.muted }}>A short summary: your studies, skills, languages and where you can work. Never your ID number, phone, email or documents. You choose those each time you apply.</p>
      <label style={row}><input type="checkbox" checked={prefs.listed} onChange={() => change({ ...prefs, listed: !prefs.listed })} style={{ width: 20, height: 20 }} />Let companies find me for internships</label>
      <label style={row}><input type="checkbox" checked={prefs.showFullName} onChange={() => change({ ...prefs, showFullName: !prefs.showFullName })} style={{ width: 20, height: 20 }} />Show my full name (otherwise first name and initial)</label>
      {note && <div role="status" style={{ fontSize: 13, color: INK.muted }}>{note}</div>}
    </section>
  )
}

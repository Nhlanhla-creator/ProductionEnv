/**
 * On the intern's profile, "Consent and share" step: which university they study at on BIG, and whether it may follow
 * their progress (product owner, 28 Dec 2026; catalyst round step 3, agreed with the intern chat on the board).
 * The server keeps the choice (`/api/university/link`). A university that isn't on BIG can be typed in;
 * BIG is told so it can invite it, and nothing is shared until it joins.
 */
import React, { useEffect, useState } from "react"
import { auth } from "../../firebaseConfig"
import { FONT, INK, STATUS, TYPE, ui } from "../../design/kit"

const OTHER = "__other"

async function api(path, options = {}) {
  const token = await auth.currentUser?.getIdToken()
  const r = await fetch(`/api/university${path}`, { ...options, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(options.headers || {}) } })
  const body = await r.json().catch(() => ({}))
  if (!r.ok || body.success === false) throw new Error(body.error || "That didn't work. Please try again.")
  return body
}

export default function UniversityShare() {
  const [list, setList] = useState(null)
  const [choice, setChoice] = useState("")
  const [other, setOther] = useState("")
  const [share, setShare] = useState(false)
  const [note, setNote] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!auth.currentUser) return
    Promise.all([api("/list"), api("/link")])
      .then(([l, mine]) => {
        setList(l.universities || [])
        const link = mine.link
        if (link?.universityId) { setChoice(link.universityId); setShare(link.share === true) }
        else if (link?.otherName) { setChoice(OTHER); setOther(link.otherName) }
      })
      .catch(() => setList([]))
  }, [])

  if (list === null) return null
  const save = async () => {
    setSaving(true)
    setNote("")
    try {
      const body = choice === OTHER ? { otherName: other } : { universityId: choice, share }
      await api("/link", { method: "POST", body: JSON.stringify(body) })
      setNote(choice === OTHER && other.trim() ? "Saved. BIG will ask your university to join." : "Saved")
    } catch (error) {
      setNote(error.message)
    }
    setSaving(false)
  }
  const row = { display: "flex", alignItems: "center", gap: 12, minHeight: 44, cursor: "pointer", ...TYPE.body, color: INK.ink }
  const chosen = list.find((u) => u.id === choice)
  return (
    <section aria-labelledby="uni-title" style={{ ...ui.card, background: "#fff", padding: 16, margin: "12px 0", fontFamily: FONT.body, display: "grid", gap: 10 }}>
      <h2 id="uni-title" style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>Your university</h2>
      <p style={{ ...TYPE.body, margin: 0, color: INK.muted }}>
        If your university is on BIG, you can let its placement office follow your progress: your name and email, what you study, where you are in your applications, your host, your dates and your learning goals. Never your ID number, phone, CV or documents. You can stop sharing at any time.
      </p>
      <label htmlFor="uni-pick" style={ui.label}>
        Your university on BIG
        <select id="uni-pick" value={choice} onChange={(e) => { setChoice(e.target.value); setShare(false); setNote("") }} style={{ ...ui.field, fontWeight: 400, minHeight: 44 }}>
          <option value="">Choose</option>
          {list.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          <option value={OTHER}>My university isn't listed</option>
        </select>
      </label>
      {choice === OTHER && (
        <label htmlFor="uni-other" style={ui.label}>
          Your university's name
          <input id="uni-other" value={other} onChange={(e) => setOther(e.target.value.slice(0, 120))} style={{ ...ui.field, fontWeight: 400, minHeight: 44 }} />
          <span style={{ ...TYPE.small, color: INK.muted, fontWeight: 400 }}>We'll ask it to join BIG. Nothing is shared until it does.</span>
        </label>
      )}
      {chosen && (
        <label style={row}>
          <input type="checkbox" checked={share} onChange={() => setShare(!share)} style={{ width: 20, height: 20 }} />
          Share my progress with {chosen.name}
        </label>
      )}
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <button type="button" onClick={save} disabled={saving || !choice || (choice === OTHER && !other.trim())} style={{ ...ui.primary, minHeight: 44 }}>{saving ? "Saving…" : "Save"}</button>
        {note && <span role="status" style={{ ...TYPE.small, color: note.startsWith("Saved") ? STATUS.good : STATUS.bad }}>{note}</span>}
      </div>
    </section>
  )
}

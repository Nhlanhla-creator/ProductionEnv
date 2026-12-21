/** Asked when an intern applies: what this company may see. Nothing beyond the summary is shared unless ticked. */
import React, { useEffect, useState } from "react"
import { doc, getDoc } from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"
import { FONT, INK, KIT_CSS, TYPE, ui } from "../../design/kit"
import { DEFAULT_SHARE, SHARE_OPTIONS, hasDoc } from "./sharing"

export default function ShareChoices({ company, onCancel, onConfirm }) {
  const [profile, setProfile] = useState(null)
  const [choices, setChoices] = useState(DEFAULT_SHARE)
  useEffect(() => {
    const uid = auth.currentUser?.uid
    if (!uid) return
    getDoc(doc(db, "internProfiles", uid)).then((s) => setProfile(s.exists() ? s.data() : {})).catch(() => setProfile({}))
  }, [])
  const options = SHARE_OPTIONS.filter((o) => !profile || hasDoc(profile, o))
  const toggle = (k) => setChoices((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k]))
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="share-title" className="big-kit" style={{ position: "fixed", inset: 0, background: "rgba(28,20,16,0.45)", display: "grid", placeItems: "center", zIndex: 10000, padding: 16, fontFamily: FONT.body }}>
      <style>{KIT_CSS}</style>
      <div style={{ ...ui.card, background: "#fff", maxWidth: 460, width: "100%", padding: 24, display: "grid", gap: 14, maxHeight: "90vh", overflowY: "auto" }}>
        <h2 id="share-title" style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>What should {company || "this company"} see?</h2>
        <p style={{ ...TYPE.body, margin: 0, color: INK.muted }}>They already see your summary: first name, studies, skills and where you can work. Tick anything else you want to send with this application. You can choose differently for each company.</p>
        <div style={{ display: "grid", gap: 4 }}>
          {!profile && <div role="status">Loading your profile…</div>}
          {profile && options.map((o) => (
            <label key={o.key} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 44, cursor: "pointer", ...TYPE.body, color: INK.ink }}>
              <input type="checkbox" checked={choices.includes(o.key)} onChange={() => toggle(o.key)} style={{ width: 20, height: 20 }} />
              {o.label}
            </label>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button type="button" onClick={onCancel} style={{ ...ui.button, minHeight: 44 }}>Cancel</button>
          <button type="button" disabled={!profile} onClick={() => onConfirm(choices.filter((k) => options.some((o) => o.key === k)))} style={{ ...ui.primary, minHeight: 44 }}>Apply and share</button>
        </div>
      </div>
    </div>
  )
}

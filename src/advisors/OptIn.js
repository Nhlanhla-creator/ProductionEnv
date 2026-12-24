/** "SMEs/NGOs can't see you yet": the advisor's yes to being shown, in one press (24 Dec 2026). Used on Home and My Profile. */
import React, { useState } from "react"
import { EyeOff } from "lucide-react"
import { doc, setDoc } from "firebase/firestore"
import { db } from "../firebaseConfig"
import { INK, STATUS, TYPE, ui } from "../design/kit"

export async function saveOptIn(uid, profile = {}) {
  const before = (profile.formData && profile.formData.declarationConsent) || {}
  const yes = { dataSharingConsent: true, dataSharingAt: new Date().toISOString() }
  await setDoc(doc(db, "advisorProfiles", uid), {
    formData: { declarationConsent: yes },
    // The agreement counts towards the score only with both ticks.
    ...(before.codeOfConduct === true && { completedSections: { declarationConsent: true } }),
  }, { merge: true })
  return { ...before, ...yes }
}

export default function OptIn({ uid, profile, onDone }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const agree = async () => {
    setBusy(true); setError("")
    try {
      const declaration = await saveOptIn(uid, profile)
      if (onDone) onDone(declaration)
    } catch (e) {
      setError("That didn't save. Check your connection and try again.")
      setBusy(false)
    }
  }
  return (
    <section aria-labelledby="opt-in" style={{ ...ui.card, padding: 20, margin: "0 0 20px", background: STATUS.warnSoft, borderColor: STATUS.warnSoft, display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
      <EyeOff size={24} color={STATUS.warn} aria-hidden="true" style={{ flex: "none" }} />
      <div style={{ flex: "1 1 280px", minWidth: 0 }}>
        <h2 id="opt-in" style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>SMEs/NGOs can't see you yet</h2>
        <p style={{ ...TYPE.small, fontSize: 14, color: INK.body, margin: "4px 0 0" }}>Agree to show your profile, and SMEs/NGOs looking for help can find you and send you requests. Your phone and email stay private until you both confirm the work. You can change this in Edit profile.</p>
        {error && <p role="alert" style={{ ...TYPE.small, color: STATUS.bad, margin: "6px 0 0" }}>{error}</p>}
      </div>
      <button type="button" onClick={agree} disabled={busy} style={{ ...ui.primary, minHeight: 44 }}>{busy ? "Saving…" : "I agree, show my profile"}</button>
    </section>
  )
}

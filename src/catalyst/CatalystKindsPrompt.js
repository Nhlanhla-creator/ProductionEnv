/**
 * Asked once of a catalyst that signed up before kinds existed (product owner, 27 Dec 2026).
 * Pre-filled from what its profile already says; saved on its own `catalystProfiles/{uid}` as `catalystTypes`.
 * "Not now" hides it until the next visit. Not shown to someone looking in on another catalyst.
 */
import React, { useEffect, useState } from "react"
import { doc, getDoc, setDoc } from "firebase/firestore"
import { onAuthStateChanged } from "firebase/auth"
import { auth, db } from "../firebaseConfig"
import { INK, ROLE, TYPE, ui, RADIUS, STATUS } from "../design/kit"
import { CATALYST_KINDS, activitiesForKinds, guessKinds, kindsOf, toggleKind } from "./catalystKinds"

const LATER = "big:catalystKindsLater"

export async function loadKindsState(uid, database = db) {
  const [user, profile] = await Promise.all([getDoc(doc(database, "users", uid)), getDoc(doc(database, "catalystProfiles", uid))])
  const p = profile.exists() ? profile.data() : null
  const userData = user.exists() ? user.data() : null
  const saved = kindsOf(userData, p)
  // The sign-up goals come along, so the profile can start from them.
  return { saved, guess: saved.length ? saved : guessKinds(p), userGoals: { roleObjectives: userData?.roleObjectives || [], primaryObjective: userData?.primaryObjective || "" } }
}

export const saveKinds = (uid, kinds, database = db) =>
  setDoc(doc(database, "catalystProfiles", uid), { catalystTypes: kinds, catalystTypesAt: new Date().toISOString(), formData: { objectives: { catalystActivities: activitiesForKinds(kinds) } } }, { merge: true })

export default function CatalystKindsPrompt({ onSaved }) {
  const [state, setState] = useState(null) // null while loading; { uid, kinds } when the question is due
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState("")

  useEffect(() => {
    const lookingIn = sessionStorage.getItem("viewOrigin") === "cmf" && sessionStorage.getItem("viewingSMEId")
    if (lookingIn || sessionStorage.getItem(LATER)) return undefined
    let live = true
    const stop = onAuthStateChanged(auth, async (user) => {
      if (!user || !live) return
      try {
        const { saved, guess } = await loadKindsState(user.uid)
        if (live && !saved.length) setState({ uid: user.uid, kinds: guess })
      } catch (error) {
        console.warn("Couldn't read the kind of catalyst:", error?.message || error)
      }
    })
    return () => { live = false; stop() }
  }, [])

  if (!state) return null
  const later = () => { sessionStorage.setItem(LATER, "1"); setState(null) }
  const save = async () => {
    if (!state.kinds.length) { setProblem("Pick at least one."); return }
    setSaving(true)
    try {
      await saveKinds(state.uid, state.kinds)
      window.dispatchEvent(new CustomEvent("big:catalyst-kinds", { detail: { uid: state.uid, kinds: state.kinds } }))
      onSaved?.(state.kinds)
      setState(null)
    } catch (error) {
      setProblem("That didn't save. Try again.")
      console.warn("Couldn't save the kind of catalyst:", error?.message || error)
    }
    setSaving(false)
  }

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(28,28,28,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 1000 }}>
      <div role="dialog" aria-modal="true" aria-labelledby="ck-title" style={{ ...ui.card, background: INK.card, padding: 24, width: 640, maxWidth: "100%", maxHeight: "90vh", overflowY: "auto", boxSizing: "border-box" }}>
        <h2 id="ck-title" style={{ ...TYPE.h2, color: INK.ink, margin: 0 }}>What kind of catalyst are you?</h2>
        <p style={{ ...TYPE.body, color: INK.body, margin: "6px 0 16px" }}>
          Pick all that apply. Your goals, profile and menu will follow your answer.{state.kinds.length > 0 && " We've ticked what your profile already says."}
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 10 }}>
          {CATALYST_KINDS.map((k) => {
            const on = state.kinds.includes(k.id)
            return (
              <label key={k.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: on ? "11px 13px" : "12px 14px", border: on ? `2px solid ${ROLE.action}` : `1px solid ${INK.line}`, borderRadius: RADIUS.card, background: on ? INK.canvas : INK.card, cursor: "pointer" }}>
                <input type="checkbox" checked={on} onChange={() => { setProblem(""); setState((s) => ({ ...s, kinds: toggleKind(s.kinds, k.id) })) }} style={{ width: 18, height: 18, marginTop: 1, accentColor: ROLE.action, flexShrink: 0 }} />
                <span style={{ ...TYPE.small, color: INK.muted }}><b style={{ display: "block", fontSize: 14, fontWeight: 600, color: INK.ink }}>{k.label}</b>{k.text}</span>
              </label>
            )
          })}
        </div>
        {problem && <p role="alert" style={{ ...TYPE.small, color: STATUS.bad, margin: "12px 0 0" }}>{problem}</p>}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 20, flexWrap: "wrap" }}>
          <button type="button" style={ui.button} onClick={later}>Not now</button>
          <button type="button" style={ui.primary} onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</button>
        </div>
      </div>
    </div>
  )
}

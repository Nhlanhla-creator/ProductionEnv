import { auth } from "../firebaseConfig"

/**
 * Asks the server to work out and save this company's BIG Score. The browser sends no score, only whose it is.
 * Quiet on failure: the page already shows the score, and the next visit asks again.
 */
export async function askServerToSaveScore(profileId) {
  try {
    const token = await auth.currentUser?.getIdToken()
    if (!token || !profileId) return null
    const r = await fetch("/api/score/recalculate", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ profileId }),
    })
    const body = await r.json().catch(() => ({}))
    if (!r.ok) { console.warn("BIG Score not saved:", body.code || r.status); return null }
    return body
  } catch (e) {
    console.warn("BIG Score not saved:", e?.message || e)
    return null
  }
}

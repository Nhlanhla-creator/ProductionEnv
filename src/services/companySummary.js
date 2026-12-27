import { auth } from "../firebaseConfig"

/** After a profile save: asks the server to update what other members see. Quiet on failure, because the daily job catches up. */
export async function askServerToSaveSummary(profileId) {
  try {
    const token = await auth.currentUser?.getIdToken()
    if (!token || !profileId) return
    const r = await fetch("/api/summary/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ profileId }),
    })
    if (!r.ok) console.warn("Company summary not updated:", r.status)
  } catch (e) {
    console.warn("Company summary not updated:", e?.message || e)
  }
}

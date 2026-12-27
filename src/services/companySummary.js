import { collection, getDocs } from "firebase/firestore"
import { auth, db } from "../firebaseConfig"

/**
 * Every company other members may find, in the profile's own shape, for matching screens. Use this instead of reading
 * universalProfiles. Members being deleted have no summary, so they aren't here. Ownership is totals only.
 */
export async function loadCompanySummaries() {
  const snap = await getDocs(collection(db, "companySummaries"))
  return snap.docs.map((d) => { const { ownership, ...s } = d.data(); return { ...s, id: d.id, ownershipManagement: ownership ? { totals: ownership } : {} } })
}

/** After a profile save, or when a deletion starts or is undone: asks the server to update what other members see. Quiet on failure, because the daily job catches up. */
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

/** BIG admins only: creates or updates every company's summary. Resolves to counts, or throws with words to show. */
export async function saveEverySummary() {
  const token = await auth.currentUser?.getIdToken()
  const r = await fetch("/api/summary/all", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: "{}" })
  const body = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(body.error || "The summaries could not be saved. Try again later.")
  return body
}

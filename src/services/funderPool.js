import { auth } from "../firebaseConfig"

/** How many companies fit this funder's criteria, counted on BIG's server so no company's details reach the browser. null when it can't be counted. */
export async function countFunderPool() {
  try {
    const token = await auth.currentUser?.getIdToken()
    if (!token) return null
    const r = await fetch("/api/matching/funder-pool", { headers: { Authorization: `Bearer ${token}` } })
    const body = r.ok ? await r.json() : null
    return Number.isFinite(body?.count) ? body.count : null
  } catch {
    return null
  }
}

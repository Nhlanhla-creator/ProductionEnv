import { ownName } from "./members"

/**
 * The investors, catalysts or advisors who chose this association. BIG's server picks the facts to share, so no
 * profile, phone number or email reaches the browser (backend/association/people.js).
 */
export async function loadPeople(user, kind) {
  const own = await ownName(user.uid)
  if (!own.name) return { ...own, people: [] }
  const r = await fetch(`/api/association/people?kind=${kind}`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } })
  const body = await r.json().catch(() => null)
  if (!r.ok || !body?.success) throw new Error(body?.error || "The list couldn't be loaded.")
  return { ...own, people: body.people || [] }
}

import { doc, getDoc } from "firebase/firestore"
import { getScopedApplicationDocuments, resolveApplicationScope } from "../../utils/application-scope"

const read = async (db, id) => {
  try { const snap = await getDoc(doc(db, "productApplications", id)); return snap.exists() ? snap : null } catch (e) {
    console.warn("Supplier matches: request could not be opened by its ID, looking in the company's list", e?.code || e)
    return null
  }
}

/**
 * The buying request to score suppliers against.
 * - A chosen request is opened by its ID. That read can be refused for a request the company may list, so the
 *   company's list is the second try. It never falls back to a different request.
 * - With none chosen: the old one-per-account request, else the newest.
 */
export async function findRequest(db, { requestId, ownerId, user }) {
  const direct = await read(db, requestId || ownerId)
  if (direct) return direct
  const scope = await resolveApplicationScope(user)
  const list = scope ? await getScopedApplicationDocuments("productApplications", scope) : []
  if (requestId) return list.find((d) => d.id === requestId) || null
  const time = (d) => d.data().lastUpdated?.toMillis?.() || 0
  return [...list].sort((a, b) => time(b) - time(a))[0] || null
}

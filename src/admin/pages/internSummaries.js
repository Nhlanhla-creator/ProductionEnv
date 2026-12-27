/** Admin: creates the matching summary for interns who saved their profile before summaries existed (S3). */
import { collection, doc, getDocs, setDoc } from "firebase/firestore"
import { db } from "../../firebaseConfig"
import { buildSummary } from "../../Interns/sharing/sharing"
import { shownToOthers } from "../../utils/listable"

/** Counts only. Interns being deleted or already removed never get a new card. */
export async function countMissing() {
  const [profiles, summaries] = await Promise.all([getDocs(collection(db, "internProfiles")), getDocs(collection(db, "internSummaries"))])
  const have = new Set(summaries.docs.map((d) => d.id))
  return { interns: profiles.size, missing: profiles.docs.filter((d) => !have.has(d.id) && shownToOthers(d)).map((d) => d.id) }
}

/** Default settings: listed, first name and initial. The intern can change both on their profile. */
export async function createMissing(ids) {
  const profiles = await getDocs(collection(db, "internProfiles"))
  const want = new Set(ids)
  let made = 0; const failed = []
  for (const d of profiles.docs) {
    if (!want.has(d.id)) continue
    try { await setDoc(doc(db, "internSummaries", d.id), buildSummary(d.id, d.data())); made += 1 } catch (e) { failed.push(d.id) }
  }
  return { made, failed }
}

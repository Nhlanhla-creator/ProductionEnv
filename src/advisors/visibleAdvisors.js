/** Advisors an SME/NGO shouldn't count: not opted in, and not already asked by it (24 Dec 2026). */
import { collection, getDocs, query, where } from "firebase/firestore"
import { db } from "../firebaseConfig"
import { NOT_ASKED, shownToSmes, smeStageOf } from "./advisorModel"

export async function hiddenAdvisorIds(smeId) {
  const [profiles, asked] = await Promise.all([
    getDocs(collection(db, "advisorProfiles")),
    getDocs(query(collection(db, "SmeAdvisorApplications"), where("smeId", "==", smeId))),
  ])
  const known = new Set(asked.docs.map((d) => d.data()).filter((r) => smeStageOf(r.status) !== NOT_ASKED).map((r) => r.advisorId))
  return new Set(profiles.docs.filter((d) => !shownToSmes(d.data()) && !known.has(d.id)).map((d) => d.id))
}

/**
 * Both sides confirm the work (agreed with the product owner, 23 Dec 2026).
 * Each side writes only its own confirmation, on both copies of the request. The second confirmation makes the
 * request Engaged: the match fee shows as due (nothing is charged while payments are off), the work counts as
 * track record, and the SME/NGO can read the advisor's phone and email. The Firestore rules enforce all of this;
 * neither side can confirm for the other or set Engaged alone.
 */
import { arrayUnion, doc, getDoc, runTransaction, serverTimestamp } from "firebase/firestore"
import { db } from "../firebaseConfig"
import { confirmState, stageOf } from "./advisorModel"
import { contactRef } from "./advisorPrivate"
import { effectivePlanName } from "../billing/billingLogic"

/** Growth Suite is stored as "Premium" for SMEs and NGOs. */
export const GROWTH_SUITE_PLAN = "Premium"

/** Whether the SME/NGO's own account is on Growth Suite today (a lapsed trial or voucher doesn't count). */
export async function onGrowthSuite(smeId) {
  try {
    const snap = await getDoc(doc(db, "users", smeId))
    return snap.exists() && effectivePlanName(snap.data().currentSubscription || {}) === GROWTH_SUITE_PLAN
  } catch {
    return false
  }
}

const ENGAGED = "Engaged/Placed"

/** Records one side's confirmation. Returns { engaged }: true once both have confirmed. `growthSuite` (SME/NGO side only) records that the SME/NGO was on Growth Suite,
 * so My Plan shows the match fee as included. Display only: charging must check the plan on the server. */
export function confirmWork({ advisorId, smeId, by, message = "", growthSuite = false }) {
  const forAdvisor = doc(db, "AdvisorApplications", `${advisorId}_${smeId}`)
  const forSme = doc(db, "SmeAdvisorApplications", `${smeId}_${advisorId}`)
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(forAdvisor)
    if (!snap.exists()) throw new Error("request-missing")
    const row = snap.data()
    const state = confirmState(row)
    if (state[by]) return { engaged: state.both }
    if (stageOf(row.status) !== "proposal") throw new Error("not-at-proposal")
    const engaged = by === "advisor" ? state.sme : state.advisor
    const at = new Date().toISOString()
    const change = {
      [by === "advisor" ? "advisorConfirmedAt" : "smeConfirmedAt"]: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastActivity: at,
      ...(engaged && { status: ENGAGED, engagedAt: serverTimestamp() }),
      ...(by === "sme" && { smeActedAt: serverTimestamp(), smeGrowthSuite: !!growthSuite }),
      ...(by === "advisor" && {
        ...(message && { lastMessage: String(message).slice(0, 2000) }),
        ...(engaged && { pipelineStage: ENGAGED, statusHistory: arrayUnion({ status: ENGAGED, step: "confirm", by: "advisor", at }) }),
      }),
    }
    tx.update(forAdvisor, change)
    tx.update(forSme, change)
    return { engaged }
  })
}

/** The advisor's phone and email, or null while the work isn't confirmed by both sides (the rules refuse it). */
export async function sharedContact(advisorId) {
  try {
    const snap = await getDoc(contactRef(advisorId))
    return snap.exists() ? snap.data() : null
  } catch {
    return null
  }
}

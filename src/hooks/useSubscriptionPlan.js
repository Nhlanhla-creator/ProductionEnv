import { useState, useEffect } from "react"
import { auth, db } from "../firebaseConfig"
import { onAuthStateChanged } from "firebase/auth"
import { doc, getDoc } from "firebase/firestore"
import { subscriptionLapsed } from "../billing/billingLogic"

export const resolveSubscriptionPlan = (userData = {}, expectedUserType = "investor") => {
  const planData = userData.currentSubscription || userData.currentPlan
  const planObject = planData && typeof planData === "object" ? planData : null
  const subscriptionUserType = typeof planObject?.userType === "string"
    ? planObject.userType.toLowerCase()
    : ""
  const subscriptionStatus = typeof planObject?.status === "string"
    ? planObject.status.toLowerCase()
    : ""

  const normalizedExpectedUserType = expectedUserType === "sme" ? "smse" : expectedUserType
  if (subscriptionUserType && subscriptionUserType !== normalizedExpectedUserType) return "basic"
  if (subscriptionStatus && !["active", "success", "trial", "trialing"].includes(subscriptionStatus)) {
    return "basic"
  }
  // A free trial or voucher that has run out is back on the free plan.
  if (planObject && subscriptionLapsed(planObject)) return "basic"

  const planName = String(
    planObject?.plan ||
    planObject?.name ||
    (typeof planData === "string" ? planData : userData.investorPlan) ||
    "discover"
  ).toLowerCase()

  if (planName.includes("basic") || planName.includes("discover") || planName.includes("free")) {
    return "basic"
  }
  if (planName.includes("standard") || planName.includes("engage")) return "standard"
  if (planName.includes("premium") || planName.includes("partner")) return "premium"
  return "basic"
}

/**
 * Hook to fetch and return the original subscription plan names.
 * Returns: 'basic', 'standard', or 'premium'
 * If no user or error -> 'basic'.
 *
 * @param {string} providedUid optional uid to fetch (defaults to auth.currentUser)
 * @returns {{ currentPlan: string|null, subscriptionLoading: boolean }}
 */
export default function useSubscriptionPlan(providedUid, expectedUserType = "investor") {
  const [currentPlan, setCurrentPlan] = useState(null)
  const [subscriptionLoading, setSubscriptionLoading] = useState(true)
  const [modules, setModules] = useState([])

  useEffect(() => {
    let cancelled = false
    let requestId = 0

    const fetchPlan = async (uid) => {
      const currentRequestId = ++requestId
      try {
        setSubscriptionLoading(true)
        if (!uid) {
          if (!cancelled && currentRequestId === requestId) setCurrentPlan("basic")
          return
        }

        const userDocSnap = await getDoc(doc(db, "users", uid))
        const plan = userDocSnap.exists()
          ? resolveSubscriptionPlan(userDocSnap.data(), expectedUserType)
          : "basic"

        if (!cancelled && currentRequestId === requestId) {
          setCurrentPlan(plan)
          // Modules bought on the SME plans page (BIG BIDS, funding, marketing).
          const mods = userDocSnap.exists() ? userDocSnap.data().currentSubscription?.modules : null
          setModules(Array.isArray(mods) ? mods : [])
        }
      } catch (error) {
        console.error("Error fetching subscription:", error)
        if (!cancelled && currentRequestId === requestId) setCurrentPlan("basic")
      } finally {
        if (!cancelled && currentRequestId === requestId) setSubscriptionLoading(false)
      }
    }

    if (providedUid) {
      fetchPlan(providedUid)
      return () => {
        cancelled = true
        requestId += 1
      }
    }

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      fetchPlan(firebaseUser?.uid)
    })

    return () => {
      cancelled = true
      requestId += 1
      unsubscribe()
    }
  }, [providedUid, expectedUserType])

  return { currentPlan, subscriptionLoading, modules }
}
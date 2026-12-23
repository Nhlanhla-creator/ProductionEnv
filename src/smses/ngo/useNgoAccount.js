import { useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { doc, getDoc, updateDoc } from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"
import { isNgoProfileData } from "../UniversalProfile/ngoTaxonomy"
import { isNgoAccount, ngoGoals, NGO_GOAL_EARN_INCOME } from "./ngoMenu"
import { rememberNgo, readAccount } from "../../billing/billingLogic"

/** Whether the signed-in account is an NGO, and the goals it chose (NGO mode, 22 Dec 2026). */
export function useNgoAccount() {
  const [state, setState] = useState({ loading: true, isNgo: false, goals: new Set() })

  useEffect(() => {
    let alive = true
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) { if (alive) setState({ loading: false, isNgo: false, goals: new Set(), growthSuite: false }); return }
      try {
        const [userSnap, profileSnap] = await Promise.all([
          getDoc(doc(db, "users", user.uid)),
          getDoc(doc(db, "universalProfiles", user.uid)).catch(() => null),
        ])
        const userDoc = userSnap.exists() ? userSnap.data() : {}
        const profile = profileSnap && profileSnap.exists() ? profileSnap.data() : {}
        const profileNgo = isNgoProfileData(profile)
        // Billing reads the same answer, so an NGO that signed up as SME sees NGO prices too.
        if (profileNgo) rememberNgo(user.uid, true)
        // Growth Suite (NGO) is the premium plan; a live trial or sponsor voucher counts (23 Dec 2026).
        const growthSuite = readAccount(userDoc).plan?.key === "premium"
        const isNgo = isNgoAccount(userDoc, profileNgo)
        const goals = ngoGoals(userDoc)
        if (alive) setState({ loading: false, isNgo, goals, growthSuite })
        // Corporates can't read the goals. An NGO that earns income is also a supplier, so its profile says so
        // (product owner, 23 Dec 2026).
        const earnsIncome = goals.has(NGO_GOAL_EARN_INCOME)
        if (isNgo && profileSnap?.exists() && profile.earnsIncome !== earnsIncome) {
          updateDoc(doc(db, "universalProfiles", user.uid), { earnsIncome }).catch((e) => console.warn("NGO goal not saved on the profile:", e))
        }
      } catch (error) {
        console.error("Could not check the organisation type:", error)
        if (alive) setState({ loading: false, isNgo: false, goals: new Set(), growthSuite: false })
      }
    })
    return () => { alive = false; unsub() }
  }, [])

  return state
}

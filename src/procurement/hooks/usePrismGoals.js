"use client"

// The corporate's goals, shared by the menu, Home and profile. Saved on its own profile (procurementProfile.objectives.goals).
import { useCallback, useEffect, useMemo, useState } from "react"
import { doc, serverTimestamp, setDoc } from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"
import { useAuth } from "../../context/useAuth"
import { goalsOf, modulesFor } from "../data/modules"
import { useBuyerProfile } from "./useBuyerProfile"
import { NOT_SAVED, accountKey, notify } from "./prismRecords"

const SHOW_ALL = "prism_show_all"
const SHOW_ALL_EVENT = "prism-show-all"
const readShowAll = () => {
  try {
    return localStorage.getItem(accountKey(SHOW_ALL)) === "1"
  } catch {
    return false
  }
}

export function usePrismGoals() {
  const { userData } = useAuth()
  const { profile, stateInfo, loading, updateSection } = useBuyerProfile()
  const [showAll, setShowAll] = useState(readShowAll)

  const goals = useMemo(() => goalsOf(profile, userData || {}), [profile, userData])
  const modules = useMemo(() => modulesFor(goals, showAll), [goals, showAll])

  // The menu and Home change together
  useEffect(() => {
    const sync = () => setShowAll(readShowAll())
    window.addEventListener(SHOW_ALL_EVENT, sync)
    return () => window.removeEventListener(SHOW_ALL_EVENT, sync)
  }, [])

  const toggleShowAll = useCallback(() => {
    try {
      localStorage.setItem(accountKey(SHOW_ALL), readShowAll() ? "0" : "1")
    } catch {}
    window.dispatchEvent(new Event(SHOW_ALL_EVENT))
  }, [])

  const toggleGoal = useCallback(
    async (id) => {
      const next = goals.includes(id) ? goals.filter((g) => g !== id) : [...goals, id]
      updateSection("objectives", { goals: next })
      try {
        const uid = auth.currentUser?.uid
        if (!uid || navigator.onLine === false) throw new Error("not signed in or offline")
        await setDoc(
          doc(db, "universalProfiles", uid),
          { procurementProfile: { objectives: { goals: next } }, updatedAt: serverTimestamp() },
          { merge: true }
        )
        return true
      } catch (err) {
        console.error("[BIG Prism] goals not saved:", err)
        updateSection("objectives", { goals })
        notify(NOT_SAVED)
        return false
      }
    },
    [goals, updateSection]
  )

  return { goals, modules, showAll, toggleShowAll, toggleGoal, profile, stateInfo, loading }
}

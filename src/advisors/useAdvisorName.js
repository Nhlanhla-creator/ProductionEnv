/**
 * The advisor's own name, live: profile contact details first, then account settings, never an email.
 * Used by the advisor menu and header so both show the same name (bug A1, 22 Dec 2026).
 */
import { useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { doc, onSnapshot } from "firebase/firestore"
import { auth, db } from "../firebaseConfig"
import { advisorName } from "./advisorModel"

export default function useAdvisorName(fallback = "Advisor") {
  const [profile, setProfile] = useState({})
  const [userDoc, setUserDoc] = useState({})
  useEffect(() => {
    let offs = []
    const offAuth = onAuthStateChanged(auth, (user) => {
      offs.forEach((off) => off())
      offs = []
      if (!user) return
      offs.push(onSnapshot(doc(db, "advisorProfiles", user.uid), (s) => setProfile(s.exists() ? s.data() : {}), () => {}))
      offs.push(onSnapshot(doc(db, "users", user.uid), (s) => setUserDoc(s.exists() ? s.data() : {}), () => {}))
    })
    return () => { offAuth(); offs.forEach((off) => off()) }
  }, [])
  return advisorName(profile, userDoc, fallback)
}

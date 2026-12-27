import { useEffect, useState } from "react"
import { doc, getDoc } from "firebase/firestore"
import { db } from "../../firebaseConfig"

/** One company's full profile, only for someone it is dealing with. null while loading, when not dealing, or when refused. */
export function useFullProfile(id, dealing) {
  const [profile, setProfile] = useState(null)
  useEffect(() => {
    let on = true
    setProfile(null)
    if (id && dealing) getDoc(doc(db, "universalProfiles", id)).then((s) => { if (on && s.exists()) setProfile(s.data()) }, () => {})
    return () => { on = false }
  }, [id, dealing])
  return profile
}

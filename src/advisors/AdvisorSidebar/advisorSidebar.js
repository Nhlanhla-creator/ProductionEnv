import { useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { doc, getDoc } from "firebase/firestore"
import Sidebar from "../../components/profile/sidebar/Sidebar"
import { auth, db } from "../../firebaseConfig"
import { advisorMenuItems } from "../../config/menuConfig"
import { advisorName } from "../advisorModel"

const STORAGE_KEY = "advisorSidebarCollapsed"
const PHONE_WIDTH = 768

// On a phone the menu starts closed, whatever was saved on a bigger screen, so it never covers the page.
// Sidebar reads this key in an effect when it mounts, so it is set while AdvisorSidebar first renders.
function startClosedOnPhone() {
  if (typeof window === "undefined" || window.innerWidth > PHONE_WIDTH) return
  try { window.localStorage.setItem(STORAGE_KEY, "true") } catch { /* storage unavailable: the menu still works */ }
}

/** The advisor's own name from their profile or account settings, never the email address. */
function useAdvisorName() {
  const [name, setName] = useState("Advisor")
  useEffect(() => onAuthStateChanged(auth, async (user) => {
    if (!user) return
    try {
      const [p, u] = await Promise.all([getDoc(doc(db, "advisorProfiles", user.uid)), getDoc(doc(db, "users", user.uid))])
      setName(advisorName(p.exists() ? p.data() : {}, u.exists() ? u.data() : {}, "Advisor"))
    } catch {
      setName("Advisor")
    }
  }), [])
  return name
}

function AdvisorSidebar() {
  useState(startClosedOnPhone)
  const userName = useAdvisorName()
  return (
    <Sidebar
      menuItems={advisorMenuItems}
      userName={userName}
      portalTitle="Advisor Portal"
      storageKey={STORAGE_KEY}
    />
  )
}

export default AdvisorSidebar

import { useState } from "react"
import useAdvisorName from "../useAdvisorName"
import Sidebar from "../../components/profile/sidebar/Sidebar"
import { advisorMenuItems } from "../../config/menuConfig"

const STORAGE_KEY = "advisorSidebarCollapsed"
const PHONE_WIDTH = 768

// On a phone the menu starts closed, whatever was saved on a bigger screen, so it never covers the page.
// Sidebar reads this key in an effect when it mounts, so it is set while AdvisorSidebar first renders.
function startClosedOnPhone() {
  if (typeof window === "undefined" || window.innerWidth > PHONE_WIDTH) return
  try { window.localStorage.setItem(STORAGE_KEY, "true") } catch { /* storage unavailable: the menu still works */ }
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

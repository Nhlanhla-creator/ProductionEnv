import Sidebar from "../../components/profile/sidebar/Sidebar"
import { useUserProfile } from "../../hooks/useUserProfile"
import { catalystMenuItems } from "../../config/menuConfig"
import { GraduationCap } from "lucide-react"
import { catalystMenuFor, isUniversity } from "../catalystKinds"
import { useCatalystKinds } from "../useCatalystKinds"

/** Universities get My Students straight after Home (catalyst round step 3). */
const withStudents = (items, kinds) => {
  if (!isUniversity(kinds || [])) return items
  const at = Math.max(0, items.findIndex((i) => i.label === "Home") + 1)
  const students = { id: "students", label: "My Students", icon: <GraduationCap size={18} />, route: "/support-students" }
  return [...items.slice(0, at), students, ...items.slice(at)]
}

function CatalystSidebar() {
  const { userName } = useUserProfile(
    "catalystProfiles",
    "formData.entityOverview.registeredName",
    "Accelerator Program"
  )

  // The menu follows the kinds of catalyst (28 Dec 2026): universities have no Billing & Payments.
  const kinds = useCatalystKinds()

  return (
    <Sidebar
      menuItems={withStudents(catalystMenuFor(kinds || [], catalystMenuItems), kinds)}
      userName={userName}
      portalTitle="Catalyst Dashboard"
      storageKey="catalystSidebarCollapsed"
    />
  )
}

export default CatalystSidebar
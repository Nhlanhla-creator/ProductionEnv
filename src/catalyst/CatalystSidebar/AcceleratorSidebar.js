import Sidebar from "../../components/profile/sidebar/Sidebar"
import { useUserProfile } from "../../hooks/useUserProfile"
import { catalystMenuItems } from "../../config/menuConfig"
import { catalystMenuFor } from "../catalystKinds"
import { useCatalystKinds } from "../useCatalystKinds"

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
      menuItems={catalystMenuFor(kinds || [], catalystMenuItems)}
      userName={userName}
      portalTitle="Catalyst Dashboard"
      storageKey="catalystSidebarCollapsed"
    />
  )
}

export default CatalystSidebar
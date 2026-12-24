import Sidebar from "../../components/profile/sidebar/Sidebar"
import { usePrismGoals } from "../hooks/usePrismGoals"
import { useOurName } from "../hooks/useOurName"
import { prismMenu } from "./prismMenu"

const OPEN = { procurement: true }

function ProcurementSidebar() {
  const { goals, modules, showAll, toggleShowAll, profile } = usePrismGoals()
  const name = useOurName(profile)
  return (
    <Sidebar
      menuItems={prismMenu(modules)}
      userName={name}
      portalTitle="BIG Prism"
      userCollection="universalProfiles"
      userNameField="entityOverview.registeredName"
      storageKey="procurementSidebarCollapsed"
      autoExpandMenus={OPEN}
      objectiveViewControl={goals.length ? { label: showAll ? "Show only our modules" : "Show everything", onClick: toggleShowAll } : null}
    />
  )
}

export default ProcurementSidebar

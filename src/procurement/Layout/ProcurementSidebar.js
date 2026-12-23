import Sidebar from "../../components/profile/sidebar/Sidebar"
import { usePrismGoals } from "../hooks/usePrismGoals"
import { prismMenu } from "./prismMenu"

const OPEN = { procurement: true }

function ProcurementSidebar() {
  const { goals, modules, showAll, toggleShowAll } = usePrismGoals()
  return (
    <Sidebar
      menuItems={prismMenu(modules)}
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

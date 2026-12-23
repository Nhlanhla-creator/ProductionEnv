// File: src/smses/Sidebar/Sidebar.jsx
import { useState, useEffect } from "react"
import { Gauge } from "lucide-react"
import { auth } from "../../firebaseConfig"
import { getMosSwitch } from "../../mos/services/mosStore"
import Sidebar from "../../components/profile/sidebar/Sidebar"
import { useUserProfile } from "../../hooks/useUserProfile"
import { smeMenuItems } from "../../config/menuConfig"
import { filterSmeMenuItems } from "../../utils/sme-access"
import { useSmeAccess } from "../SMEAccess"
import { useSmeObjectiveView } from "../../hooks/useSmeObjectiveView"
import { useNgoAccount } from "../ngo/useNgoAccount"
import { ngoMenu } from "../ngo/ngoMenu"
import {
  filterMenuForObjective,
  getObjectiveViewConfig,
} from "../../utils/smeObjectiveView"

// ─── What an outside viewer can reach ───────────────────────────────────────
const VIEWER_MENU_IDS = ["home", "dashboard", "growth-tools", "profile", "documents"]

const CMF_VIEWER_MENU_IDS = [
  "home",
  "profile",
  "documents",
  "dashboard",
  "applications",
  "matches",
  "growth-tools",
  "insights",
  "messages",
  "calendar",
  "billing",
]

// MOS: shown only to companies an admin has switched on (mos/{companyId}.enabled).
const MOS_MENU_ITEM = {
  id: "mos",
  label: "Growth Suite",
  icon: <Gauge size={18} />,
  route: "/mos",
  hasSubmenu: true,
  subItems: [
    { id: "mos-setup", label: "Setup (start here)", route: "/mos/setup" },
    {
      id: "mos-overview-group", label: "Overview", route: "/mos", hasSubmenu: true,
      subItems: [
        { id: "mos-overview", label: "At a glance", route: "/mos" },
        { id: "mos-diagnostic", label: "Diagnostic", route: "/mos/diagnostic" },
        { id: "mos-fundability", label: "Fundability", route: "/mos/fundability" },
        { id: "mos-passport", label: "Supplier passport", route: "/mos/passport" },
        { id: "mos-risk", label: "Risk", route: "/mos/risk" },
      ],
    },
    {
      id: "mos-strategy", label: "Strategy", route: "/mos/strategy", hasSubmenu: true,
      subItems: [
        { id: "mos-strategy-page", label: "Vision and goals", route: "/mos/strategy" },
        { id: "mos-operating-model", label: "Business model", route: "/mos/operating-model" },
        { id: "mos-strategy-execution", label: "Strategy execution", route: "/mos/strategy-execution" },
      ],
    },
    {
      id: "mos-rhythm", label: "MOS", route: "/mos/forecast", hasSubmenu: true,
      subItems: [
        { id: "mos-kpis", label: "KPIs and targets", route: "/mos/kpis" },
        { id: "mos-forecast", label: "Forecast", route: "/mos/forecast" },
        { id: "mos-plan", label: "Plan", route: "/mos/plan" },
        { id: "mos-execute", label: "Execute", route: "/mos/execute" },
        { id: "mos-report", label: "Report", route: "/mos/report" },
        { id: "mos-review", label: "Review and actions", route: "/mos/review" },
      ],
    },
    { id: "mos-improvement", label: "Continuous improvement", route: "/mos/improvement" },
  ],
}

// Puts the MOS item just above Growth tools (or after Home if Growth tools is not in the menu).
function withMos(items) {
  if (items.some((i) => i.id === "mos")) return items
  const tools = items.findIndex((i) => i.id === "growth-tools")
  const home = items.findIndex((i) => i.id === "home" || i.id === "dashboard")
  const copy = [...items]
  copy.splice(tools >= 0 ? tools : home >= 0 ? home + 1 : 0, 0, MOS_MENU_ITEM)
  return copy
}

function SMESidebar() {
  const [mosOn, setMosOn] = useState(false)
  const [isInvestorView, setIsInvestorView] = useState(false)
  const [viewingSMEName, setViewingSMEName] = useState("")
  const [filteredMenuItems, setFilteredMenuItems] = useState([])
  const [autoExpandMenus, setAutoExpandMenus] = useState({})
  const { loading: accessLoading, error: accessError, isCompanyMember, permissions } = useSmeAccess()
  const {
    primaryObjective,
    showEverything,
    setShowEverything,
    loading: objectiveLoading,
  } = useSmeObjectiveView()
  // NGOs get their own smaller menu (NGO mode, 22 Dec 2026). SMEs are unchanged.
  const ngo = useNgoAccount()
  const ngoView = !ngo.loading && ngo.isNgo
  const objectiveViewActive =
    !objectiveLoading &&
    !accessLoading &&
    !accessError &&
    !isInvestorView &&
    !isCompanyMember &&
    !showEverything &&
    Boolean(getObjectiveViewConfig(primaryObjective))
  const objectiveViewAvailable =
    !objectiveLoading &&
    !accessLoading &&
    !accessError &&
    !isInvestorView &&
    !isCompanyMember &&
    Boolean(getObjectiveViewConfig(primaryObjective))

  useEffect(() => {
    let alive = true
    const unsub = auth.onAuthStateChanged(async (u) => {
      const sw = u ? await getMosSwitch(u.uid) : { enabled: false }
      if (alive) setMosOn(sw.enabled)
    })
    return () => { alive = false; unsub() }
  }, [])

  const { userName } = useUserProfile(
    "universalProfiles",
    "entityOverview.registeredName",
    "Company"
  )

  useEffect(() => {
    const investorViewMode = sessionStorage.getItem("investorViewMode")
    const smeId = sessionStorage.getItem("viewingSMEId")
    const smeName = sessionStorage.getItem("viewingSMEName")
    const viewOrigin = sessionStorage.getItem("viewOrigin")

    if (investorViewMode === "true" && smeId) {
      setIsInvestorView(true)
      setViewingSMEName(smeName || "SME")

      const allowedIds = new Set(
        viewOrigin === "cmf" ? CMF_VIEWER_MENU_IDS : VIEWER_MENU_IDS
      )

      const visible = smeMenuItems.filter((item) => allowedIds.has(item.id))
      setFilteredMenuItems(visible)

      // Expand growth suite + RAPs + Operations so nested items are visible.
      setAutoExpandMenus({
        "growth-tools": true,
        raps: true,
        operations: true,
      })
    } else if (accessError) {
      setIsInvestorView(false)
      setFilteredMenuItems([])
      setAutoExpandMenus({})
    } else if (accessLoading || ngo.loading) {
      setIsInvestorView(false)
      setFilteredMenuItems([])
      setAutoExpandMenus({})
    } else if (isCompanyMember) {
      setIsInvestorView(false)
      setFilteredMenuItems(filterSmeMenuItems(smeMenuItems, permissions?.sidebarSections || []))
      setAutoExpandMenus({})
    } else {
      setIsInvestorView(false)
      const ownItems = ngoView
        ? ngoMenu(smeMenuItems, ngo.goals, { showEverything, growthSuite: ngo.growthSuite })
        : objectiveViewActive
        ? filterMenuForObjective(smeMenuItems, primaryObjective)
        : smeMenuItems
      setFilteredMenuItems(mosOn ? withMos(ownItems) : ownItems)
      setAutoExpandMenus({})
    }
  }, [
    accessError,
    accessLoading,
    isCompanyMember,
    permissions,
    primaryObjective,
    objectiveViewActive,
    mosOn,
    ngoView,
    ngo.loading,
    ngo.goals,
    showEverything,
  ])

  // My Website always opens its page in the same tab (21 Dec 2026). That page checks the site is live and offers to open it.
  const menuItems = filteredMenuItems

  return (
    <Sidebar
      menuItems={menuItems}
      userName={isInvestorView ? viewingSMEName : userName}
      portalTitle="My dashboard"
      storageKey="smeSidebarCollapsed"
      autoExpandMenus={autoExpandMenus}
      enableNested={true}
      objectiveViewControl={
        ngoView && !isInvestorView && !isCompanyMember
          ? {
              label: showEverything ? "Show my menu" : "Show everything",
              onClick: () => setShowEverything(!showEverything),
            }
          : objectiveViewAvailable
          ? {
              label: showEverything
                ? `Focus on ${getObjectiveViewConfig(primaryObjective)?.title}`
                : "Show everything",
              onClick: () => setShowEverything(!showEverything),
            }
          : null
      }
    />
  )
}

export default SMESidebar
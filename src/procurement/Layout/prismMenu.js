import { BarChart, Briefcase, Calendar, CheckSquare, HeartHandshake, Home, MessageSquare, Settings, TrendingUp, User } from "lucide-react"

const item = (id, label, Icon, path) => ({ id, label, icon: <Icon size={18} />, route: `/procurement/${path}` })

const MODULE_ITEMS = {
  procurement: {
    id: "procurement",
    label: "Procurement",
    icon: <Briefcase size={18} />,
    hasSubmenu: true,
    subItems: [
      item("matches", "Preferred suppliers", HeartHandshake, "matches"),
      item("tenders", "Tenders", Briefcase, "requests"),
      item("interactions", "Requests and replies", MessageSquare, "interactions"),
    ],
  },
  esd: item("cohorts", "Supplier development", TrendingUp, "cohorts"),
  reports: item("reports", "Reports", BarChart, "reports"),
}

/** Home and profile first, then the modules in use, then what every module shares. Modules still being built have no entry. */
export const prismMenu = (modules) => [
  item("home", "Home", Home, "home"),
  item("profile", "Our profile", User, "profile"),
  ...modules.map((m) => MODULE_ITEMS[m.id]).filter(Boolean),
  item("messages", "Messages", MessageSquare, "messages"),
  item("calendar", "Calendar", Calendar, "calendar"),
  item("actions", "Actions", CheckSquare, "actions"),
  item("settings", "Settings", Settings, "settings"),
]

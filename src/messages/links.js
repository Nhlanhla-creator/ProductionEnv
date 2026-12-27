/**
 * Links carried by messages (QA, 21 Dec 2026). Only paths inside BIG are kept, so a message can never send
 * someone to another site. Old paths that no longer exist point to the page that replaced them.
 */
const MOVED = {
  "/supplier/applications": "/opportunities/customers",
  "/customer/applications": "/requests/products-services",
  "/sponsor/applications": "/requests/interns",
  "/intern/applications": "/intern-matches",
  "/supplier/interactions": "/opportunities/customers",
}

export function safeLink(link) {
  if (typeof link !== "string") return ""
  let path = link.trim()
  try {
    const u = new URL(path, "https://bigmarketplace.biz")
    if (!/(^|\.)bigmarketplace\.(biz|africa)$/i.test(u.hostname) && u.origin !== globalThis.location?.origin) return ""
    path = u.pathname + u.search + u.hash
  } catch { return "" }
  if (!/^\/(?!\/)[\w\-/?=&#.%]*$/.test(path)) return ""
  const base = path.split(/[?#]/)[0]
  if (base.startsWith("/supplier/quotes/")) return "/opportunities/customers"
  if (base.startsWith("/sme/quotes/")) return "/requests/products-services?tab=suppliers"
  return MOVED[base] || path
}

/**
 * Messages is one page for every dashboard, but most links in messages point at SME pages. A dashboard listed here
 * gets its own pages and its own words instead. To add one, add its address prefix, its paths and its empty state.
 */
const DASHBOARDS = {
  intern: {
    prefix: /^\/intern(-|\/|$)/,
    personal: true, // no team to forward to
    paths: {
      "/my-documents": "/intern-documents",
      "/dashboard": "/intern-dashboard",
      "/calendar": "/intern-calendar",
      "/governance-calendar": "/intern-calendar",
      "/requests/interns": "/intern-matches",
      "/opportunities/customers": "/intern-matches",
      "/billing/subscriptions": "/intern-settings",
      "/messages": "/intern-messages",
      "/settings": "/intern-settings",
    },
    empty: { text: "They start when you apply for an internship or a host invites you.", action: "See my matches", path: "/intern-matches" },
    contacts: "You can message a host once you have applied or been invited.",
  },
}
const SME = {
  paths: {},
  empty: { text: "They start when you match with a customer, funder or advisor.", action: "See who matches you", path: "/opportunities/customers" },
  contacts: "You can message companies and people once you have matched, requested or applied.",
}

/** The dashboard this page was opened from, by its address. SMEs/NGOs unless the address says otherwise. */
export const dashboardOf = (pathname) => Object.values(DASHBOARDS).find((d) => d.prefix.test(pathname || "")) || SME

/** The same page on this dashboard, or the path unchanged when it has no page of its own for it. */
export const pathOn = (dashboard, path) => dashboard?.paths[String(path || "").split(/[?#]/)[0]] || path

/** Where a notification opens: the conversation when a meeting request waits for an answer, otherwise the calendar. */
export const notificationPath = (n, dashboard = SME) =>
  n?.answerTo ? `${pathOn(dashboard, "/messages")}?with=${encodeURIComponent(n.answerTo)}` : pathOn(dashboard, "/calendar")

/** Where a message should take you: its own link, or for BIG's reminders the page they talk about. */
export function linkFor(m, dashboard = SME) {
  return pathOn(dashboard, smeLinkFor(m))
}
function smeLinkFor(m) {
  const own = safeLink(m?.linkTo)
  if (own) return own
  const s = `${m?.subject || ""}`
  if (/document/i.test(s)) return "/my-documents"
  if (/big score/i.test(s)) return "/dashboard"
  if (/meeting/i.test(s)) return "/calendar"
  if (/billing|invoice|payment|subscription/i.test(s)) return "/billing/subscriptions"
  return ""
}

const NAMES = [["/my-documents", "Open My Documents"], ["/dashboard", "Open my BIG Score"], ["/calendar", "Open my calendar"], ["/governance-calendar", "Open the governance calendar"], ["/billing", "Open billing"], ["/requests", "Open my requests"], ["/opportunities", "Open my opportunities"], ["/intern-matches", "Open my matches"],
  ["/intern-documents", "Open My Documents"], ["/intern-dashboard", "Open my BIG Score"], ["/intern-calendar", "Open my calendar"], ["/intern-settings", "Open my settings"]]
export const linkLabel = (path) => (NAMES.find(([p]) => path.startsWith(p)) || [null, "Open"])[1]

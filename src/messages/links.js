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

/** Interns (21 Dec 2026) use the same page; their links go to the intern dashboard's own pages. */
const INTERN_PATHS = {
  "/my-documents": "/intern-documents",
  "/dashboard": "/intern-dashboard",
  "/calendar": "/intern-calendar",
  "/requests/interns": "/intern-matches",
  "/billing/subscriptions": "/intern-settings",
}
export const isInternView = (pathname = globalThis.location?.pathname || "") => pathname.startsWith("/intern")
export function forRole(path, intern = isInternView()) {
  if (!path || !intern) return path
  const base = path.split(/[?#]/)[0]
  const mapped = INTERN_PATHS[base]
  return mapped ? mapped + path.slice(base.length) : path
}

/** Where a message should take you: its own link, or for BIG's reminders the page they talk about. */
export function linkFor(m) {
  const own = safeLink(m?.linkTo)
  if (own) return forRole(own)
  const s = `${m?.subject || ""}`
  if (/document/i.test(s)) return forRole("/my-documents")
  if (/big score/i.test(s)) return forRole("/dashboard")
  if (/meeting|interview|application|stage/i.test(s) && isInternView()) return /meeting|interview/i.test(s) ? "/intern-calendar" : "/intern-matches"
  if (/meeting/i.test(s)) return "/calendar"
  if (/billing|invoice|payment|subscription/i.test(s)) return "/billing/subscriptions"
  return ""
}

const NAMES = [["/my-documents", "Open My Documents"], ["/dashboard", "Open my BIG Score"], ["/calendar", "Open my calendar"], ["/governance-calendar", "Open the governance calendar"], ["/billing", "Open billing"], ["/requests", "Open my requests"], ["/opportunities", "Open my opportunities"], ["/intern-matches", "Open my matches"], ["/intern-documents", "Open My Documents"], ["/intern-dashboard", "Open my BIG Score"], ["/intern-calendar", "Open my calendar"]]
export const linkLabel = (path) => (NAMES.find(([p]) => path.startsWith(p)) || [null, "Open"])[1]

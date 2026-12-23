/** Where an SME link in a message should take an advisor (see Messages.js). Pure, so it can be tested. */
export const ADVISOR_PATHS = {
  "/my-documents": "/advisor-profile",
  "/dashboard": "/advisor-home",
  "/calendar": "/advisor-calendar",
  "/requests/advisors": "/advisor-dashboard",
  "/opportunities/customers": "/advisor-dashboard",
  "/billing/subscriptions": "/advisor-settings",
}
export const BUTTONS = { "See who matches you": "/advisor-dashboard", "Open advisor requests": "/advisor-dashboard" }

export function advisorPath(href) {
  if (!href) return null
  let path
  try { path = new URL(href, "https://bigmarketplace.biz").pathname } catch { return null }
  // Old request emails linked to /advisor/connections/<id>, a page that no longer exists.
  if (path.startsWith("/advisor/connections")) return "/advisor-dashboard"
  return ADVISOR_PATHS[path] || null
}

/** Where an SME link in a message should take an intern (see messages.js). Pure, so it can be tested. */
export const INTERN_PATHS = {
  "/my-documents": "/intern-documents",
  "/dashboard": "/intern-dashboard",
  "/calendar": "/intern-calendar",
  "/requests/interns": "/intern-matches",
  "/opportunities/customers": "/intern-matches",
  "/billing/subscriptions": "/intern-settings",
}
export const BUTTONS = { "Open intern requests": "/intern-matches", "See who matches you": "/intern-matches" }

export function internPath(href) {
  if (!href) return null
  let path
  try { path = new URL(href, window.location.origin).pathname } catch { return null }
  return INTERN_PATHS[path] || null
}


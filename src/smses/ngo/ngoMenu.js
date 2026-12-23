/* ════════════════════════════════════════════════════════════════════════════
   NGO menu (NGO mode, approved 22 Dec 2026; prototype "NGO menu and plans").

   An NGO sees the SME dashboard with fewer items and NGO words. Goals chosen at
   sign-up switch some items on. SMEs never pass through here.
   ════════════════════════════════════════════════════════════════════════ */

// Goal ids saved at sign-up (users/{uid}.roleObjectives). "sell-b2b" is the NGO goal
// "Earn income: sell services, bid for tenders, find partners".
export const NGO_GOAL_EARN_INCOME = "sell-b2b"
// "Tell our story to donors and the public" (agreed 22 Dec 2026; an NGO sign-up objective).
export const NGO_GOAL_TELL_STORY = "tell-story"

// Shown only when the NGO chose the goal.
const BY_GOAL = {
  "products-services": NGO_GOAL_EARN_INCOME,
  "customer-matches": NGO_GOAL_EARN_INCOME,
  "tender-matches": NGO_GOAL_EARN_INCOME,
  "marketing-studio": NGO_GOAL_TELL_STORY,
}

// Never shown to NGOs: not relevant (ventures) or not live yet (academy).
const HIDDEN = new Set(["venture-matches", "big-academy"])

// NGO words for items whose SME label doesn't fit.
// Growth tools that every NGO sees. The rest of Growth tools is the Growth Suite, shown only on the
// NGO premium plan, Growth Suite (NGO), including its trial (decided 23 Dec 2026). "Show everything" doesn't lift it.
const NOT_GROWTH_SUITE = new Set(["improve-big-score", "market-pulse", "marketing-studio", "big-academy"])

// NGO pages that replace the SME page behind the same menu item (23 Dec 2026).
const ROUTES = {
  dashboard: "/donor-readiness", // My BIG Score: donor readiness
}

const LABELS = {
  "funding-requests": "Grants and donors",
  advisors: "Advisors and trustees",
  "funding-programs": "Funding calls",
  // Growth Suite Commercial Performance in NGO words (22 Dec 2026).
  "commercial-performance": "Income and Fundraising",
  "commercial-performance-revenue-concentration": "Income Concentration",
  "commercial-performance-demand-sustainability": "Funding Sustainability",
  "commercial-performance-pipeline-visibility": "Fundraising Pipeline",
}

const NGO_ROLES = ["nonprofit", "npo", "npos", "ngo"]

/** True when the account is an NGO: the NonProfit role, or a saved NGO profile. */
export function isNgoAccount(userDoc = {}, profileIsNgo = false) {
  const roles = [
    ...(Array.isArray(userDoc.roleArray) ? userDoc.roleArray : []),
    userDoc.currentRole,
    ...String(userDoc.role || "").split(","),
  ].map((r) => String(r || "").trim().toLowerCase()).filter(Boolean)
  return profileIsNgo || roles.some((r) => NGO_ROLES.includes(r))
}

/** The goals the NGO chose, as a Set of ids (the primary goal included). */
export function ngoGoals(userDoc = {}) {
  const list = Array.isArray(userDoc.roleObjectives) ? userDoc.roleObjectives : []
  return new Set([...list, userDoc.primaryObjective].filter(Boolean))
}

/**
 * The SME menu as an NGO sees it.
 * - showEverything: the NGO pressed "Show everything", so goal items show too (hidden items stay hidden).
 * Returns new objects; the shared menu is never changed.
 */
export function ngoMenu(items = [], goals = new Set(), { showEverything = false, growthSuite = false } = {}) {
  const keep = (item, parent) => {
    if (HIDDEN.has(item.id)) return false
    if (parent === "growth-tools" && !NOT_GROWTH_SUITE.has(item.id) && !growthSuite) return false
    const goal = BY_GOAL[item.id]
    return !goal || showEverything || goals.has(goal)
  }
  const walk = (list, parent = null) =>
    list.reduce((out, item) => {
      if (!keep(item, parent)) return out
      const next = { ...item }
      if (LABELS[item.id]) next.label = LABELS[item.id]
      if (ROUTES[item.id]) next.route = ROUTES[item.id]
      // Below Growth Suite (NGO), the Growth tools heading opens Improve Your BIG Score, not the suite overview (QA NGO-13).
      if (item.id === "growth-tools" && !growthSuite) next.route = "/growth/improve-big-score"
      if (Array.isArray(item.subItems)) {
        next.subItems = walk(item.subItems, item.id)
        // A group whose items were all taken away goes too, unless it is a page itself.
        if (!next.subItems.length && !item.path) return out
      }
      out.push(next)
      return out
    }, [])
  return walk(items)
}

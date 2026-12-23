import { ngoMenu, isNgoAccount, ngoGoals, NGO_GOAL_EARN_INCOME, NGO_GOAL_TELL_STORY } from "../ngoMenu"

// A cut-down copy of the SME menu's shape (ids as in src/config/menuConfig.js).
const MENU = [
  { id: "home", label: "My Website", path: "/my-website" },
  { id: "profile", label: "My Profile", path: "/profile" },
  { id: "dashboard", label: "My BIG Score", path: "/dashboard" },
  { id: "applications", label: "My Requests", subItems: [
    { id: "funding-requests", label: "Funding", path: "/requests/funding" },
    { id: "products-services", label: "Products & Services", path: "/requests/products" },
    { id: "advisors", label: "Advisors & Board Members", path: "/requests/advisors" },
    { id: "interns", label: "Interns", path: "/requests/interns" },
  ] },
  { id: "matches", label: "My Opportunities", subItems: [
    { id: "customer-matches", label: "BIG Marketplace Requests", path: "/opportunities/requests" },
    { id: "tender-matches", label: "Tenders", path: "/opportunities/tenders" },
    { id: "funding-programs", label: "Funding", path: "/opportunities/funding" },
    { id: "venture-matches", label: "BIG Ventures", path: "/opportunities/ventures" },
  ] },
  { id: "growth-tools", label: "Growth tools", subItems: [
    { id: "big-academy", label: "BIG Academy", path: "/academy" },
    { id: "market-pulse", label: "My Market Pulse", path: "/market-pulse" },
    { id: "marketing-studio", label: "Marketing Studio", path: "/marketing" },
  ] },
]
const ids = (items) => items.flatMap((i) => [i.id, ...(i.subItems ? ids(i.subItems) : [])])

test("a new NGO sees the starting menu with NGO words", () => {
  const menu = ngoMenu(MENU, new Set(["funding"]))
  const all = ids(menu)
  expect(all).toEqual(expect.arrayContaining(["home", "profile", "dashboard", "funding-requests", "advisors", "interns", "funding-programs", "market-pulse"]))
  for (const gone of ["products-services", "customer-matches", "tender-matches", "venture-matches", "big-academy", "marketing-studio"]) expect(all).not.toContain(gone)
  const labels = Object.fromEntries(menu.flatMap((i) => [[i.id, i.label], ...(i.subItems || []).map((s) => [s.id, s.label])]))
  expect(labels["funding-requests"]).toBe("Grants and donors")
  expect(labels.advisors).toBe("Advisors and trustees")
  expect(labels["funding-programs"]).toBe("Funding calls")
})

test("goals switch items on", () => {
  const all = ids(ngoMenu(MENU, new Set([NGO_GOAL_EARN_INCOME, NGO_GOAL_TELL_STORY])))
  expect(all).toEqual(expect.arrayContaining(["products-services", "customer-matches", "tender-matches", "marketing-studio"]))
  expect(all).not.toContain("venture-matches")
})

test("Show everything shows goal items but never hidden ones", () => {
  const all = ids(ngoMenu(MENU, new Set(), { showEverything: true }))
  expect(all).toContain("tender-matches")
  expect(all).not.toContain("venture-matches")
  expect(all).not.toContain("big-academy")
})

test("the shared menu is never changed", () => {
  ngoMenu(MENU, new Set())
  expect(MENU[3].subItems[0].label).toBe("Funding")
  expect(MENU[4].subItems).toHaveLength(4)
})

test("who counts as an NGO, and their goals", () => {
  expect(isNgoAccount({ roleArray: ["NonProfit"] })).toBe(true)
  expect(isNgoAccount({ role: "Business,NonProfit" })).toBe(true)
  expect(isNgoAccount({ roleArray: ["Business"] })).toBe(false)
  expect(isNgoAccount({ roleArray: ["Business"] }, true)).toBe(true)
  expect([...ngoGoals({ roleObjectives: ["funding"], primaryObjective: "readiness" })].sort()).toEqual(["funding", "readiness"])
})

test("Growth Suite items show only on the NGO premium plan, even with Show everything", () => {
  const menu = [{ id: "growth-tools", label: "Growth tools", subItems: [
    { id: "improve-big-score", label: "Improve Your BIG Score", path: "/growth/improve-big-score" },
    { id: "market-pulse", label: "My Market Pulse", path: "/growth/market-pulse" },
    { id: "overall-health", label: "Overall Company Health", path: "/overall-company-health" },
    { id: "commercial-performance", label: "Commercial Performance", subItems: [{ id: "commercial-performance-overview", label: "Overview", path: "/MarketingSales" }] },
  ] }]
  const start = ids(ngoMenu(menu, new Set(), { showEverything: true }))
  expect(start).toEqual(["growth-tools", "improve-big-score", "market-pulse"])
  const premium = ids(ngoMenu(menu, new Set(), { growthSuite: true }))
  expect(premium).toEqual(expect.arrayContaining(["overall-health", "commercial-performance", "commercial-performance-overview"]))
})

test("below Growth Suite (NGO) the Growth tools heading opens Improve Your BIG Score", () => {
  const menu = [{ id: "growth-tools", label: "Growth tools", route: "/growth", subItems: [{ id: "market-pulse", label: "My Market Pulse", route: "/growth/market-pulse" }] }]
  expect(ngoMenu(menu, new Set(), {})[0].route).toBe("/growth/improve-big-score")
  expect(ngoMenu(menu, new Set(), { growthSuite: true })[0].route).toBe("/growth")
})

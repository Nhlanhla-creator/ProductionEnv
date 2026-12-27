import React from "react"
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { hasModule, MODULES, PLANS, setPriceBook } from "../../../billing/billingLogic"
import { buildConversations } from "../../../messages/model"
import { activity, changes, comingUp, DAY, documentIssues, inTouch, nextVisit, planTools, priorities } from "../homeModel"
import SmeHome from "../SmeHome"
import { useHome } from "../useHome"
import { roleRoutes } from "../../../config/headerConfig"
import { DASHBOARD_ROUTES, detectPortalRole } from "../../../utils/roleRoutes"

jest.mock("../useHome", () => ({ useHome: jest.fn() }))
jest.mock("../../../firebaseConfig", () => ({ auth: {}, db: {} }))
jest.mock("firebase/auth", () => ({ getAuth: () => ({}), onAuthStateChanged: () => () => {} }))
jest.mock("firebase/firestore", () => ({}))
jest.mock("react-router-dom", () => ({ __esModule: true, Link: ({ to, children, ...rest }) => { const { className, style, ...a } = rest; return <a href={to} {...a}>{children}</a> }, Navigate: ({ to }) => <p>Go to {to}</p> }), { virtual: true })
afterEach(() => { cleanup(); setPriceBook(false); sessionStorage.clear() })

const NOW = Date.now()
const iso = (days) => new Date(NOW + days * DAY).toISOString()
const plan = (idx, { ngo = false, goals = [], added = [] } = {}) => {
  setPriceBook(ngo)
  const acc = { idx, modules: added }
  return { label: PLANS[idx].label, idx, modules: new Set(MODULES.filter((m) => hasModule(acc, m.id)).map((m) => m.id)), added: [], goals: new Set(goals), ngo, mos: idx === 3, sponsor: "", until: "" }
}
const names = (c, sees) => planTools(c, sees).map((t) => t.label)

test("each plan lists only what it includes", () => {
  expect(names(plan(0))).toEqual(["My BIG Score", "Tenders", "Funding", "Interns"])
  expect(planTools(plan(0)).find((t) => t.id === "tenders").text).toBe("3 picks a month")
  expect(names(plan(1))).toEqual(["My BIG Score", "My Documents", "Tenders", "Funding", "Interns"])
  const matchmaking = plan(2)
  expect(names(matchmaking)).toEqual(expect.arrayContaining(["Customers", "Suppliers", "Advisors", "Support programmes"]))
  expect(names(matchmaking)).not.toContain("Growth Suite")
  expect(names(matchmaking)).not.toContain("Marketing Studio")
  expect(planTools(matchmaking).find((t) => t.id === "tenders").text).toBe("Every tender that fits you")
  expect(names(plan(3))).toEqual(expect.arrayContaining(["Growth Suite", "Marketing Studio"]))
})

test("an added module shows on a lower plan", () => {
  expect(names(plan(1, { added: ["marketing"] }))).toContain("Marketing Studio")
  expect(planTools(plan(1, { added: ["bids"] })).find((t) => t.id === "tenders").text).toBe("Every tender that fits you")
})

test("NGOs see NGO words, and tenders only when they earn income", () => {
  expect(names(plan(0, { ngo: true }))).toEqual(["Donor readiness", "Funding calls", "Support programmes", "Interns"])
  expect(names(plan(2, { ngo: true }))).not.toContain("Tenders")
  expect(names(plan(2, { ngo: true, goals: ["sell-b2b"] }))).toEqual(expect.arrayContaining(["Tenders", "Customers"]))
})

test("a team member sees only the parts they may open", () => {
  expect(names(plan(3), (s) => ["documents", "interns"].includes(s))).toEqual(["My Documents", "Interns"])
})

const invite = { docId: "e", isInvitation: true, to: "me", createdBy: "adv", requesterName: "Lerato Molefe", title: "First session", status: "pending", createdAt: iso(-1), availableDates: [{ date: iso(5), status: "available", timeSlots: [{ start: "10:00", end: "11:00" }] }] }
const msg = (id, from, name, subject, days, over = {}) => ({ id, type: "inbox", from, fromName: name, to: "me", subject, content: subject, date: iso(days), read: true, ...over })
const conversations = () => buildConversations({ me: "me", invites: [invite], messages: [msg("1", "buyer", "Siyakha Builders", "Quote request from Siyakha", -4), msg("2", "old", "Dintle Roads", "Hello", -20), msg("3", "fund", "Khanya Capital", "Meeting declined: Review", -2)] }).people

test("people waiting for an answer come first, each with one action", () => {
  const list = inTouch(conversations())
  expect(list.map((p) => [p.name, p.action])).toEqual([["Lerato Molefe", "Answer"], ["Siyakha Builders", "Send a quote"], ["Khanya Capital", "Open"], ["Dintle Roads", "Open"]])
  expect(list[0].to).toBe("/messages?with=adv")
})

test("activity counts only the chosen period", () => {
  const at = (days) => Object.fromEntries(activity({ conversations: conversations(), from: NOW - days * DAY }).map((t) => [t.id, t.value]))
  expect(at(7)).toEqual({ people: 3, quotes: 1, meetings: 1, week: 0 })
  expect(at(30).people).toBe(4)
})

test("highlights, lowlights and issues come from the records", () => {
  const docs = documentIssues([{ label: "Tax Clearance Certificate", date: iso(9) }, { label: "Permit", date: iso(200) }, { label: "Bank letter", date: "not a date" }])
  expect(docs.map((d) => d.label)).toEqual(["Tax Clearance Certificate"])
  const c = changes({ conversations: conversations(), me: "me", from: NOW - 7 * DAY, docs, profile: { pct: 72, next: "Contact Details" }, scoreMoves: [{ score: 62, at: NOW - 20 * DAY }, { score: 68, at: NOW - DAY }] })
  expect(c.highlights[0].title).toBe("BIG Score up from 62 to 68")
  expect(c.lowlights.map((x) => x.title)).toEqual(expect.arrayContaining(["Khanya Capital declined your meeting", "Siyakha Builders has waited 4 days for you"]))
  expect(c.issues.map((x) => x.title)[1]).toBe("Your profile is 72% complete")
  const down = changes({ conversations: [], from: NOW - 7 * DAY, scoreMoves: [{ score: 68, at: NOW - 20 * DAY }, { score: 62, at: NOW - DAY }] })
  expect(down.lowlights[0].title).toBe("BIG Score down from 68 to 62")
})

test("at most three priorities: people and lapsed documents before the profile", () => {
  const docs = documentIssues([{ label: "Tax", date: iso(-2) }])
  const list = priorities({ people: inTouch(conversations()), docs, profile: { pct: 40, next: "Contact Details" } })
  expect(list.map((p) => p.title)).toEqual(["Renew: Tax", "Answer Lerato Molefe", "Send Siyakha Builders a quote"])
})

test("a reload is not a new visit, and samples never show in Coming up", () => {
  expect(nextVisit(null, 10).previous).toBeNull()
  expect(nextVisit({ current: 1000, previous: 5 }, 2000).previous).toBe(5)
  expect(nextVisit({ current: 1000, previous: 5 }, 1000 + DAY).previous).toBe(1000)
  expect(comingUp([{ id: 1, title: "A", date: iso(2) }, { id: 2, title: "Sample", date: iso(1), sample: true }, { id: 3, title: "Past", date: iso(-3) }]).map((e) => e.title)).toEqual(["A"])
})

const home = (over = {}) => ({ uid: "me", signedOut: false, loading: false, notes: {}, mailFailed: false, conversations: conversations(), coming: [], sees: () => true,
  org: { previous: null, ngo: false, name: "Lindiwe Mokoena", plan: plan(0), trial: null, score: 68, history: [], profile: { pct: 100, next: "" }, docs: [], filed: 0 }, ...over })

test("the page follows the agreed order, and an SME without Growth Suite sees nothing about it", () => {
  useHome.mockReturnValue(home()); render(<SmeHome />)
  expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/, Lindiwe$/)
  expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Your top priorities", "Who's been in touch", "My BIG Score", "Coming up", "What changed", "What you get with Start"])
  expect(document.body.textContent).not.toMatch(/Growth Suite/)
  expect(screen.queryByRole("button", { name: "Last visit" })).toBeNull()
  fireEvent.click(screen.getByRole("button", { name: "30 days" }))
  expect(within(screen.getByRole("region", { name: "Activity" })).getByRole("link", { name: /Contacted you/ }).textContent).toMatch(/4/)
})

test("a team member without Messages or Billing sees neither; a funder looking in is sent to the profile", () => {
  useHome.mockReturnValue(home({ sees: (s) => s === "documents" })); const { unmount } = render(<SmeHome />)
  expect(screen.queryByText("Who's been in touch")).toBeNull(); expect(screen.queryByText("My plan")).toBeNull(); expect(document.body.textContent).not.toMatch(/Lerato/)
  unmount(); sessionStorage.setItem("viewingSMEId", "x"); sessionStorage.setItem("investorViewMode", "true"); render(<SmeHome />)
  expect(screen.getByText("Go to /profile")).toBeTruthy()
})

test("SMEs/NGOs land on Home", () => {
  ["Business", "SMSEs", "NonProfit", "My dashboard"].forEach((r) => expect(roleRoutes[r]).toBe("/my-home"))
  expect(DASHBOARD_ROUTES.sme).toBe("/my-home"); expect(detectPortalRole("/my-home")).toBe("sme")
})

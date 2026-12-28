import React from "react"
import { fireEvent, render, screen } from "@testing-library/react"
jest.mock("react-router-dom", () => ({ Link: ({ to, children }) => <a href={to}>{children}</a> }), { virtual: true })
const mockOwn = jest.fn()
jest.mock("../../firebaseConfig", () => ({ auth: {}, db: {} }))
jest.mock("firebase/auth", () => ({ onAuthStateChanged: (_, fn) => { fn({ uid: "a", getIdToken: async () => "token" }); return () => {} } }))
jest.mock("firebase/firestore", () => ({ collection: jest.fn(), doc: jest.fn(), getDoc: (...a) => mockOwn(...a), getDocs: jest.fn(), query: jest.fn(), where: jest.fn() }))

const Investors = require("../MyMemberEcosystem/InvestorEcosystem").default
const Dashboard = require("../MyDashboard/dashboard").default
const { sheetRows, toRow } = require("../MyMemberEcosystem/PeopleList")
const own = (industryAssociation, industryAssociationOther) => ({ exists: () => true, data: () => ({ entityOverview: { industryAssociation, industryAssociationOther } }) })
const answer = (people, ok = true) => { global.fetch = jest.fn(async () => ({ ok, json: async () => (ok ? { success: true, people } : { success: false }) })) }
afterEach(() => { delete global.fetch })

test("Other shows no members and no investors: BIG is asked to add the association", async () => {
  answer([])
  for (const Page of [Investors, Dashboard]) {
    mockOwn.mockResolvedValueOnce(own("Other", "Example Traders"))
    const { unmount } = render(<Page />)
    expect(await screen.findByText("Your association isn't on BIG's list yet")).toBeTruthy()
    expect(document.body.textContent).toContain("Example Traders")
    expect(document.body.textContent).not.toMatch(/belong to Other|Debug/)
    unmount()
  }
  expect(global.fetch).not.toHaveBeenCalled()
})

test("lists who chose the association, and finds one by name", async () => {
  mockOwn.mockResolvedValueOnce(own("Example Association"))
  answer([{ id: "1", name: "Alpha Fund", type: "Family Office", focus: ["seed"], about: "We fund farms." }, { id: "2", name: "Beta Fund" }])
  render(<Investors />)
  expect(await screen.findByText("Alpha Fund")).toBeTruthy()
  expect(global.fetch.mock.calls[0]).toEqual(["/api/association/people?kind=investor", { headers: { Authorization: "Bearer token" } }])
  fireEvent.change(screen.getByLabelText("Search by name"), { target: { value: "beta" } })
  expect(screen.queryByText("Alpha Fund")).toBeNull()
  expect(document.body.textContent).toContain("Showing 1 of 1. Phone numbers and emails stay private.")
})

test("nobody yet, or a failed load, says so without invented counts", async () => {
  mockOwn.mockResolvedValueOnce(own("Example Association")); answer([])
  const first = render(<Investors />)
  expect(await screen.findByText("No investors yet")).toBeTruthy()
  first.unmount()
  mockOwn.mockResolvedValueOnce(own("Example Association")); answer([], false)
  render(<Investors />)
  expect(await screen.findByText("Your investors couldn't be loaded")).toBeTruthy()
})

test("saved codes become words on the page and in Excel", () => {
  const row = toRow("catalyst", { id: "1", name: "Hub", type: ["esd"], province: "western_cape", about: "" })
  expect(sheetRows("catalyst", [row])).toEqual([{ Catalyst: "Hub", Kind: "ESD programme", Sector: "", Province: "Western Cape", About: "" }])
})

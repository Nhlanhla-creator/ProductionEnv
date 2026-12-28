import React from "react"
import { render, screen } from "@testing-library/react"
// Jest here cannot resolve the router package, so a plain link stands in for it.
jest.mock("react-router-dom", () => ({ Link: ({ to, children }) => <a href={to}>{children}</a> }), { virtual: true })

const mockGetDoc = jest.fn()
const mockGetDocs = jest.fn()
jest.mock("../../firebaseConfig", () => ({ auth: {}, db: {} }))
jest.mock("firebase/auth", () => ({ onAuthStateChanged: (_, fn) => { fn({ uid: "assoc" }); return () => {} } }))
jest.mock("firebase/firestore", () => ({ collection: jest.fn(), doc: jest.fn(), getDoc: (...a) => mockGetDoc(...a), getDocs: (...a) => mockGetDocs(...a), query: jest.fn(), where: jest.fn() }))

const { countBy, loadMembers } = require("../members")
const { companySummary } = require("../../smses/UniversalProfile/companySummary")
const { exportRows } = require("../MyMemberEcosystem/SMSEEcosystem")
const Dashboard = require("../MyDashboard/dashboard").default
const own = (name) => ({ exists: () => true, data: () => ({ entityOverview: { industryAssociation: name } }) })
const member = (id, e, rest = {}) => ({ id, data: () => ({ entityOverview: { memberOfAssociation: "yes", ...e }, ...rest }) })
const open = () => render(<Dashboard />)

describe("an association's own members (QA ASC-01)", () => {
  it("keeps only its own members, without itself or anyone who no longer belongs", async () => {
    mockGetDoc.mockResolvedValueOnce(own("Example Association"))
    mockGetDocs.mockResolvedValueOnce({ docs: [
      member("m1", { tradingName: "Beta", industryAssociations: ["Example Association"], economicSectors: ["mining_quarrying"], operatingProvinces: ["gauteng"] }),
      member("m2", { tradingName: "Alpha", industryAssociations: ["Example Association"] }),
      member("m3", { industryAssociations: ["Another Association"] }),
      member("m4", { industryAssociations: ["Example Association"], memberOfAssociation: "no" }),
      member("assoc", { industryAssociations: ["Example Association"] }),
    ] })
    const { members } = await loadMembers("assoc")
    expect(members.map((m) => m.name)).toEqual(["Alpha", "Beta"])
    expect(members[1]).toMatchObject({ sector: "Mining quarrying", province: "Gauteng" })
    expect(countBy(members, "sector")).toEqual([{ label: "Mining quarrying", value: 1 }, { label: "Not given", value: 1 }])
  })

  it("sees each member's summary: a turnover range, and no contact details in the list or the Excel file", async () => {
    const summary = companySummary({
      entityOverview: { tradingName: "Beta", memberOfAssociation: "yes", industryAssociations: ["Example Association"], entitySize: "small" },
      financialOverview: { annualRevenue: "4000000" }, contactDetails: { email: "beta@member.example", businessPhone: "0820000000", physicalAddress: "1 Test Road" },
    })
    mockGetDoc.mockResolvedValueOnce(own("Example Association"))
    mockGetDocs.mockResolvedValueOnce({ docs: [{ id: "m1", data: () => summary }] })
    const { members } = await loadMembers("assoc")
    expect(exportRows(members)[0]).toMatchObject({ Member: "Beta", Size: "Small", "Yearly turnover": "R1m to R5m" })
    expect(JSON.stringify([members, exportRows(members)])).not.toMatch(/member\.example|0820000000|Test Road|4000000/)
  })

  it("a member being deleted has no summary, so it isn't listed", () => {
    expect(companySummary({ entityOverview: { tradingName: "Beta" }, deletionPending: true })).toBeNull()
  })

  it("asks a new association to complete its profile", async () => {
    mockGetDoc.mockResolvedValueOnce({ exists: () => false })
    open()
    expect(await screen.findByText("Complete your profile first")).toBeTruthy()
  })

  it("shows an empty state, not invented figures", async () => {
    mockGetDoc.mockResolvedValueOnce(own("Example Association"))
    mockGetDocs.mockResolvedValueOnce({ docs: [] })
    const { container } = open()
    expect(await screen.findByText("No members on BIG yet")).toBeTruthy()
    expect(container.textContent).not.toMatch(/1.?430|TechStars|99\.4/)
  })

  it("says so when the members can't be read", async () => {
    mockGetDoc.mockRejectedValueOnce(new Error("denied"))
    open()
    expect(await screen.findByText("Your members couldn't be loaded")).toBeTruthy()
  })
})

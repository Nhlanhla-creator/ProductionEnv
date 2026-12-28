import { companySummary } from "../../smses/UniversalProfile/companySummary"

jest.mock("react-router-dom", () => ({ Link: ({ children }) => children }), { virtual: true })
jest.mock("../../firebaseConfig", () => ({ auth: {}, db: {} }))
jest.mock("firebase/auth", () => ({ onAuthStateChanged: jest.fn() }))
jest.mock("firebase/firestore", () => ({}))

const { toMember } = require("../members")
const { insightsOf } = require("../MyPortfolios/portfolio")

const member = (id, profile) => {
  const { ownership, ...s } = companySummary(profile)
  return toMember(id, { ...s, id, ownershipManagement: ownership ? { totals: ownership } : {} })
}

test("Market Insights counts what members gave, names nobody and estimates nothing", () => {
  const members = [
    member("a", { entityOverview: { tradingName: "Alpha", fullTimeEmployees: "12", entitySize: "small" }, financialOverview: { annualRevenue: "4000000" },
      ownershipManagement: { shareholders: [{ shareholding: "60", race: "Black", gender: "Female" }, { shareholding: "40", race: "White", gender: "Male" }] } }),
    member("b", { entityOverview: { tradingName: "Beta", fullTimeEmployees: "3" }, financialOverview: { annualRevenue: "60000000" } }),
    member("c", { entityOverview: { tradingName: "Gamma" } }),
  ]
  const x = insightsOf(members)
  expect(x.turnover).toEqual([{ label: "R1m to R5m", value: 1 }, { label: "R50m to R250m", value: 1 }, { label: "Not given", value: 1 }])
  expect([x.jobs, x.jobsFrom, x.ownersFrom]).toEqual([15, 2, 1])
  expect(x.ownership.map((o) => o.value)).toEqual([1, 1, 0, 0])
  expect(JSON.stringify(x)).not.toMatch(/Alpha|Beta|Gamma|4000000/)
})

test("with no members there is nothing to count", () => {
  expect(insightsOf([])).toMatchObject({ sector: [], turnover: [], jobs: 0, jobsFrom: 0, ownersFrom: 0 })
})

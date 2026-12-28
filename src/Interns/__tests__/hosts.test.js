import fs from "fs"
import path from "path"
import { loadHosts } from "../hosts"
import { companySummary } from "../../smses/UniversalProfile/companySummary"

const mockLoad = jest.fn()
jest.mock("../../services/companySummary", () => ({ loadCompanySummaries: (...a) => mockLoad(...a) }))

const host = {
  entityOverview: { registeredName: "Ubuntu Mining Services (Pty) Ltd", province: "Gauteng", operationStage: "Growth", economicSectors: ["Mining"], contactEmail: "a@b.example" },
  financialOverview: { annualRevenue: "4000000" },
}

test("a host's summary holds what the intern list shows, and nothing private", async () => {
  mockLoad.mockResolvedValue([{ id: "h", ...companySummary(host) }])
  const { byId } = await loadHosts()
  expect(byId.h.entityOverview).toEqual({ registeredName: "Ubuntu Mining Services (Pty) Ltd", province: "Gauteng", operationStage: "Growth", economicSectors: ["Mining"] })
  expect(JSON.stringify(byId)).not.toMatch(/a@b\.example|4000000/)
})

test("a company being deleted is hidden, except from an intern who already applied", async () => {
  expect(companySummary({ ...host, deletionPending: true })).toBeNull()
  mockLoad.mockResolvedValue([{ id: "h", ...companySummary(host) }])
  const hosts = await loadHosts()
  expect(hosts.hidden("h", false)).toBe(false)
  expect(hosts.hidden("leaving", false)).toBe(true)
  expect(hosts.hidden("leaving", true)).toBe(false)
})

test("a failed load is an error, not an empty list", async () => {
  mockLoad.mockRejectedValue(new Error("offline"))
  await expect(loadHosts()).rejects.toThrow("offline")
})

test("the intern lists never load every full company profile", () => {
  ["intern-table.js", "intern-deal-flow-pipeline.js"].forEach((f) => {
    const code = fs.readFileSync(path.join(__dirname, "../MyMatches", f), "utf8")
    expect(code).not.toMatch(/collection\(db,\s*["']universalProfiles["']\)/)
  })
})

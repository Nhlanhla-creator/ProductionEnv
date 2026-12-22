/** @jest-environment node */
import { scoreCompany } from "../score-engine"

// Runs without a browser on purpose: the server uses this file. Fails if page or Firebase code is pulled in.
jest.mock("react", () => { throw new Error("score engine must not load React") })
jest.mock("firebase/firestore", () => { throw new Error("score engine must not load Firebase") })
jest.mock("firebase/auth", () => { throw new Error("score engine must not load Firebase") })

const profile = (stage) => ({
  entityOverview: { registeredName: "Test Co", operationStage: stage, economicSectors: ["Mining"], yearsInOperation: 9 },
  ownershipManagement: { directors: [{ name: "A B", position: "CEO", execType: "Executive" }], shareholders: [{ name: "A B", shareholding: 100 }], executives: [] },
})

test("scores a company from its records, held at the gate cap", () => {
  const r = scoreCompany({ profile: profile("Mature") })
  expect(r.stage).toBe("mature")
  expect(r.gateCap).toBe(40) // no company registration certificate
  expect(r.bigScore).toBeLessThanOrEqual(40)
  Object.values(r.scores).forEach((v) => { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100) })
})
test("same records, same score", () => {
  expect(scoreCompany({ profile: profile("Growth") })).toEqual(scoreCompany({ profile: profile("Growth") }))
})
test("an empty profile scores without failing and has no stage", () => {
  const r = scoreCompany({ profile: {} })
  expect(r.stage).toBeNull()
  expect(Number.isFinite(r.bigScore)).toBe(true)
})

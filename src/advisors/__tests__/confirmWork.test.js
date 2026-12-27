/** Both sides confirm the work (23 Dec 2026). */
jest.mock("../../firebaseConfig", () => ({ db: {}, storage: {} }))
jest.mock("firebase/storage", () => ({}))
jest.mock("firebase/firestore", () => ({
  doc: (_db, ...path) => path.join("/"),
  getDoc: jest.fn(),
  setDoc: jest.fn(),
  deleteField: () => "deleted",
  serverTimestamp: () => "now",
  arrayUnion: (x) => ({ add: x }),
  runTransaction: jest.fn(),
}))
import { getDoc, runTransaction } from "firebase/firestore"
import { confirmWork, onGrowthSuite, sharedContact } from "../confirmWork"
import { clientList, confirmState, everEngaged } from "../advisorModel"

const run = async (stored, args) => {
  const writes = {}
  runTransaction.mockImplementation((_db, fn) => fn({
    get: async () => ({ exists: () => !!stored, data: () => stored }),
    update: (ref, change) => { writes[ref] = change },
  }))
  const result = await confirmWork({ advisorId: "adv", smeId: "sme", ...args })
  return { result, writes, change: writes["AdvisorApplications/adv_sme"] }
}

test("the first confirmation alone doesn't make the work Engaged", async () => {
  const { result, writes, change } = await run({ status: "Accepted" }, { by: "advisor", message: "Start Monday" })
  expect(result.engaged).toBe(false)
  expect(change.advisorConfirmedAt).toBe("now")
  expect(change.status).toBeUndefined()
  expect(change.smeConfirmedAt).toBeUndefined()
  expect(writes["SmeAdvisorApplications/sme_adv"]).toEqual(change)
})

test("the second confirmation makes it Engaged, whichever side is second", async () => {
  const sme = await run({ status: "Accepted", advisorConfirmedAt: "x" }, { by: "sme" })
  expect(sme.result.engaged).toBe(true)
  expect(sme.change).toMatchObject({ smeConfirmedAt: "now", status: "Engaged/Placed", engagedAt: "now" })
  // The rules let an SME/NGO write only these fields.
  expect(Object.keys(sme.change).sort()).toEqual(["engagedAt", "lastActivity", "smeActedAt", "smeConfirmedAt", "smeGrowthSuite", "status", "updatedAt"])
  expect(sme.change.smeGrowthSuite).toBe(false)
  const adv = await run({ status: "Accepted", smeConfirmedAt: "x" }, { by: "advisor" })
  expect(adv.change).toMatchObject({ advisorConfirmedAt: "now", status: "Engaged/Placed", pipelineStage: "Engaged/Placed" })
})

test("confirming twice changes nothing, and work can't be confirmed before a proposal or after it closes", async () => {
  const again = await run({ status: "Accepted", smeConfirmedAt: "x" }, { by: "sme" })
  expect(again.writes).toEqual({})
  await expect(run({ status: "Contacted" }, { by: "sme" })).rejects.toThrow("not-at-proposal")
  await expect(run({ status: "Declined" }, { by: "advisor" })).rejects.toThrow("not-at-proposal")
  await expect(run(null, { by: "sme" })).rejects.toThrow("request-missing")
})

test("work both sides confirmed stays a client after it closes", () => {
  const row = { smeId: "s", name: "Co", status: "Closed", advisorConfirmedAt: "a", smeConfirmedAt: "b", engagedAt: "2026-12-23T09:00:00Z" }
  expect(confirmState(row).both).toBe(true)
  expect(everEngaged(row)).toBe(true)
  expect(everEngaged({ status: "Closed", advisorConfirmedAt: "a" })).toBe(false)
  expect(clientList([row]).past[0].since.toISOString()).toBe("2026-12-23T09:00:00.000Z")
})

test("contact details come back empty when the rules refuse them", async () => {
  getDoc.mockRejectedValueOnce(new Error("permission-denied"))
  expect(await sharedContact("adv")).toBeNull()
})

test("the SME/NGO records whether it is on Growth Suite; the advisor can't", async () => {
  const sme = await run({ status: "Accepted" }, { by: "sme", growthSuite: true })
  expect(sme.change.smeGrowthSuite).toBe(true)
  const adv = await run({ status: "Accepted" }, { by: "advisor", growthSuite: true })
  expect(adv.change.smeGrowthSuite).toBeUndefined()
})

test("Growth Suite counts only while the plan is current", async () => {
  const user = (currentSubscription) => getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({ currentSubscription }) })
  user({ plan: "Premium" })
  expect(await onGrowthSuite("sme")).toBe(true)
  user({ plan: "Premium", isTrialPeriod: true, trialEndDate: "2026-01-01" })
  expect(await onGrowthSuite("sme")).toBe(false)
  user({ plan: "Standard" })
  expect(await onGrowthSuite("sme")).toBe(false)
  getDoc.mockRejectedValueOnce(new Error("permission-denied"))
  expect(await onGrowthSuite("sme")).toBe(false)
})

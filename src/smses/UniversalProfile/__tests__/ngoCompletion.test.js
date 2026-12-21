import { sectionCompletion } from "../profileCompletion"

jest.mock("../../../firebaseConfig", () => ({ auth: { currentUser: null }, db: {} }))
jest.mock("firebase/firestore", () => ({}))

// NGO mode (22 Dec 2026): NGOs are not asked for a target market or trustees' ID numbers;
// SMEs keep both checks.
const data = {
  productsServices: { offerings: [{ name: "Reading club", isPrimary: true }], targetMarket: "" },
  ownershipManagement: { directors: [{ name: "Test Trustee" }], executives: [{ name: "Test Lead" }] },
}

const labels = (c) => c.missing.map((m) => (typeof m === "string" ? m : m.label))

test("NGO: target market is not on the checklist", () => {
  const c = sectionCompletion("productsServices", data, true)
  expect(labels(c)).not.toContain("Target market")
  expect(c.done).toBe(c.total)
})

test("SME: target market is still required", () => {
  expect(labels(sectionCompletion("productsServices", data, false))).toContain("Target market")
})

test("NGO: trustees' ID numbers never block completion", () => {
  const c = sectionCompletion("ownershipManagement", data, true)
  expect(labels(c).join(" ")).not.toMatch(/ID numbers/)
})

test("SME: directors' ID numbers are still checked", () => {
  expect(labels(sectionCompletion("ownershipManagement", data, false)).join(" ")).toMatch(/ID numbers/)
})

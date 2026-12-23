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

// Governing body (NGO mode, 22 Dec 2026): not every NGO has a board.
import { governingBodyFor } from "../ngoTaxonomy"

test("governing body follows the NGO's choice, then its legal structure", () => {
  expect(governingBodyFor("trustees").member).toBe("Trustee")
  expect(governingBodyFor("committee", "Trust").title).toBe("Management Committee")
  expect(governingBodyFor("", "Trust")).toMatchObject({ value: "trustees", suggested: true })
  expect(governingBodyFor("", "NPC").value).toBe("board")
  expect(governingBodyFor("", "Other")).toMatchObject({ value: "", title: "Governing body" })
})

test("NGO with no governing body yet is not marked down for it", () => {
  const none = { ownershipManagement: { governingBodyType: "none", executives: [{ name: "Lead" }] } }
  expect(labels(sectionCompletion("ownershipManagement", none, true)).join(" ")).not.toMatch(/Governing body/)
  const trust = { ownershipManagement: { governingBodyType: "trustees", executives: [{ name: "Lead" }] } }
  expect(labels(sectionCompletion("ownershipManagement", trust, true))).toContain("Governing body members (trustees, board or committee)")
  expect(labels(sectionCompletion("ownershipManagement", trust, true))).not.toContain("Shareholders")
})

describe("UIF only with paid staff (QA NGO-08)", () => {
  const legal = { taxNumber: "9000000000", uifStatus: "Registered", uifNumber: "" }
  const missing = (all, ngo) => sectionCompletion("legalCompliance", { legalCompliance: legal, ...all }, ngo).missing
  test("an NGO with 0 paid staff isn't asked for a UIF number", () => {
    expect(missing({ entityOverview: { paidStaffCount: "0" } }, true)).not.toContain("UIF number")
  })
  test("an NGO with paid staff, or that hasn't said, still is", () => {
    expect(missing({ entityOverview: { paidStaffCount: "4" } }, true)).toContain("UIF number")
    expect(missing({ entityOverview: { paidStaffCount: "" } }, true)).toContain("UIF number")
  })
  test("SMEs unchanged", () => {
    expect(missing({ entityOverview: { paidStaffCount: "0" } }, false)).toContain("UIF number")
  })
})

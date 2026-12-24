/** SMEs/NGOs only see advisors who agreed to be shown (24 Dec 2026). */
const mockSets = []
const mockData = {}
jest.mock("../../firebaseConfig", () => ({ db: {}, storage: {}, auth: {} }))
jest.mock("firebase/firestore", () => ({
  collection: (_db, name) => name, doc: (_db, ...p) => p.join("/"), query: (c) => c, where: () => null, addDoc: async () => {},
  getDocs: async (c) => ({ docs: mockData[c].map(([id, d]) => ({ id, data: () => d })) }),
  setDoc: async (...a) => { mockSets.push(a) },
}))
import { shownToSmes } from "../advisorModel"
import { hiddenAdvisorIds } from "../visibleAdvisors"
import { saveOptIn } from "../OptIn"
import { optInMessage, whoToAsk } from "../AdvisorVerification/OptInRequests"

const yes = { formData: { declarationConsent: { dataSharingConsent: true } } }
const no = { completedSections: { declarationConsent: true }, formData: { declarationConsent: { dataSharingConsent: false } } }

test("only a recorded yes shows an advisor", () => {
  expect(shownToSmes(yes)).toBe(true)
  ;[no, {}, undefined, null, { completedSections: { declarationConsent: true } }].forEach((p) => expect(shownToSmes(p)).toBe(false))
})

test("an advisor the SME/NGO already asked still counts", async () => {
  mockData.advisorProfiles = [["a", yes], ["b", no], ["c", {}], ["d", {}]]
  mockData.SmeAdvisorApplications = [["1", { advisorId: "b", status: "Engaged/Placed" }], ["2", { advisorId: "d", status: "New Match" }]]
  expect([...(await hiddenAdvisorIds("s"))]).toEqual(["c", "d"])
})

test("agreeing saves the yes, and counts for the score only with the other tick", async () => {
  await saveOptIn("u", {})
  await saveOptIn("u", { formData: { declarationConsent: { codeOfConduct: true } } })
  expect(mockSets[0][1].formData.declarationConsent.dataSharingConsent).toBe(true)
  expect(mockSets[0][1].completedSections).toBeUndefined()
  expect(mockSets[1][1].completedSections).toEqual({ declarationConsent: true })
  expect(mockSets.every((s) => s[2].merge)).toBe(true)
})

test("nobody is asked twice within two weeks, and the message links to Home", () => {
  const now = Date.parse("2026-12-24T00:00:00Z")
  const rows = [{ id: "a", hidden: false }, { id: "b", hidden: true }, { id: "c", hidden: true }, { id: "d", hidden: true }]
  const r = whoToAsk(rows, { b: "2026-12-20T00:00:00Z", c: "2026-12-01T00:00:00Z" }, now)
  expect(r.ask.map((x) => x.id)).toEqual(["c", "d"])
  expect(r.recent.map((x) => x.id)).toEqual(["b"])
  const m = optInMessage({ id: "c", name: "Sample Advisor" })
  expect(m).toMatchObject({ to: "c", read: false, linkTo: "/advisor-home", from: "BIG Marketplace" })
  expect(m.content).toMatch(/^Hi Sample,/)
  expect(optInMessage({ id: "d", name: "Name not given" }).content).toMatch(/^Hello,/)
})

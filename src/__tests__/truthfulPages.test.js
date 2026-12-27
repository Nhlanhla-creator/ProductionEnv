/* Pages say only what is on file: no "Uploaded" without a file, no invented dates, no 0% for a started profile. */
jest.mock("firebase/functions", () => ({ getFunctions: jest.fn(() => ({})), httpsCallable: jest.fn() }))
jest.mock("firebase/auth", () => ({ getAuth: jest.fn(() => ({})), onAuthStateChanged: jest.fn() }))
jest.mock("firebase/firestore", () => ({}))
jest.mock("firebase/storage", () => ({ getStorage: jest.fn() }))
jest.mock("../firebaseConfig", () => ({ db: {}, auth: {}, storage: {} }))
jest.mock("react-router-dom", () => ({ useNavigate: jest.fn(), useLocation: jest.fn(() => ({})) }), { virtual: true })

import { getDocumentURL } from "../Investor/Documents"
import { getUpdatedAt } from "../catalyst/CatalystDocuments/support-documents"
import { CMF_SECTIONS, calculateProfileCompletion, getDefaultCMFFormData } from "../cmf/cmfProfileConfig"
import { associatorMenuItems } from "../config/menuConfig"

const investor = (v) => ({ formData: { documentUpload: { fundMandate: v } } })
const catalyst = (d) => ({ formData: { documentUpload: d } })

test("an investor document counts as uploaded only when it has a file address", () => {
  ;[undefined, "", [], [{}], [{ name: "mandate.pdf" }], "mandate.pdf", {}].forEach((v) => expect(getDocumentURL("Fund Mandate", investor(v))).toBeNull())
  ;["https://x.co/a.pdf", ["https://x.co/a.pdf"], [{ url: "https://x.co/a.pdf" }], { downloadURL: "https://x.co/a.pdf" }].forEach((v) => expect(getDocumentURL("Fund Mandate", investor(v))).toBe("https://x.co/a.pdf"))
})

test("a catalyst document without a saved date has no date, not today's", () => {
  expect(getUpdatedAt("Standard NDA", catalyst({ standardNda: [{ url: "https://x.co/a.pdf" }] }))).toBeNull()
  expect(getUpdatedAt("Standard NDA", catalyst({ standardNda: [{ url: "https://x.co/a.pdf", uploadedAt: "2026-03-04T10:00:00Z" }] })).getFullYear()).toBe(2026)
})

test("a blank CMF profile is 0% and a started one is not", () => {
  const blank = getDefaultCMFFormData()
  expect(calculateProfileCompletion(blank, {})).toBe(0)
  const [first] = CMF_SECTIONS.filter((s) => s.id !== "instructions")
  const started = { ...blank, [first.id]: { ...blank[first.id], legalName: "Example" } }
  expect(calculateProfileCompletion(started, {})).toBeGreaterThan(0)
  expect(calculateProfileCompletion(started, {})).toBeLessThan(20)
})

test("the association menu doesn't list pages that save nothing", () => {
  const ids = associatorMenuItems.flatMap((i) => [i, ...(i.subItems || [])]).map((i) => i.id)
  ;["dashboard-pilot", "dashboard-surveys", "governance-templates"].forEach((id) => expect(ids).not.toContain(id))
  expect(ids).toEqual(expect.arrayContaining(["dashboard-summary", "documents", "ecosystem"]))
})

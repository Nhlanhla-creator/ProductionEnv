/** An intern's summary card while their account is being deleted (27 Dec 2026). */
const mockDocs = new Map()
const mockGone = Symbol("deleteField")
jest.mock("../../firebaseConfig", () => ({ __esModule: true, db: {}, storage: {}, auth: {} }))
jest.mock("firebase/firestore", () => ({
  doc: (d, ...p) => p.join("/"), collection: (d, n) => n, query: (n) => n, where: () => null, getDocs: async () => ({ docs: [] }),
  getDoc: async (p) => ({ exists: () => mockDocs.has(p), data: () => mockDocs.get(p) }),
  updateDoc: async (p, c) => { const d = { ...mockDocs.get(p) }; Object.entries(c).forEach(([k, v]) => { if (v === mockGone) delete d[k]; else d[k] = v }); mockDocs.set(p, d) },
  deleteField: () => mockGone, serverTimestamp: () => "now", setDoc: jest.fn(), deleteDoc: jest.fn(), addDoc: jest.fn(), writeBatch: jest.fn(),
}))
import { restoreRoles, scheduleDeletion } from "../accountDeletion"

const seed = (listed) => {
  mockDocs.clear()
  mockDocs.set("users/i", { roleArray: ["Intern"], roles: { Intern: {} } })
  mockDocs.set("internProfiles/i", { formData: {} })
  mockDocs.set("internSummaries/i", { internId: "i", listed })
}
const card = () => mockDocs.get("internSummaries/i")

test("the card is hidden at once, comes back on restore, and never carries a field the rules refuse", async () => {
  seed(true)
  await scheduleDeletion("i", ["Intern"], {}, {})
  expect(card()).toEqual({ internId: "i", listed: false })
  await scheduleDeletion("i", ["Intern"], {}, {}) // pressed twice: still remembered
  await restoreRoles("i", ["Intern"], {})
  expect(card()).toEqual({ internId: "i", listed: true })
  expect(mockDocs.get("internProfiles/i")).toEqual({ formData: {} })
})

test("an intern who had hidden their own card stays hidden after a restore, and other roles don't touch it", async () => {
  seed(false)
  await scheduleDeletion("i", ["Intern"], {}, {})
  await restoreRoles("i", ["Intern"], {})
  expect(card().listed).toBe(false)
  seed(true)
  mockDocs.set("users/i", { roleArray: ["Intern", "SME"], roles: { Intern: {}, SME: {} } })
  await scheduleDeletion("i", ["SME"], {}, {})
  expect(card().listed).toBe(true)
})

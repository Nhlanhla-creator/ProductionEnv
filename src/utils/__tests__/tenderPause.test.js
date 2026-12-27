// ADM-11 for BIG Prism (27 Dec 2026): a corporate's live tenders pause while it counts down and come back with Keep.
const mockUpdates = []
let mockStored = []
jest.mock("../../firebaseConfig", () => ({ __esModule: true, db: {}, storage: {}, auth: { currentUser: { uid: "corp1" } } }))
jest.mock("firebase/firestore", () => ({
  collection: (...path) => ({ path: path.slice(1).join("/") }),
  where: (field, op, value) => ({ field, value }),
  query: (ref, ...filters) => ({ ...ref, filters }),
  getDocs: async (q) => {
    const docs = mockStored.filter((d) => d.path === q.path && (q.filters || []).every((f) => d.data[f.field] === f.value))
    return { docs: docs.map((d) => ({ id: d.id, ref: d, data: () => d.data })), size: docs.length }
  },
  updateDoc: async (ref, changes) => { mockUpdates.push({ id: ref.id, changes }); Object.assign(ref.data, changes) },
  serverTimestamp: () => "now",
  doc: jest.fn(), getDoc: jest.fn(), setDoc: jest.fn(), deleteDoc: jest.fn(), deleteField: jest.fn(),
}))
const { setTendersPaused } = require("../accountDeletion")

beforeEach(() => {
  mockUpdates.length = 0
  mockStored = [
    { path: "opportunities", id: "corp1_a", data: { issuer_id: "corp1", status: "published" } },
    { path: "opportunities", id: "corp1_b", data: { issuer_id: "corp1", status: "closed" } },
    { path: "opportunities", id: "other_c", data: { issuer_id: "other", status: "published" } },
  ]
})

it("pauses only the corporate's own live tenders", async () => {
  expect(await setTendersPaused("corp1", true)).toBe(1)
  expect(mockUpdates).toEqual([{ id: "corp1_a", changes: { status: "paused", updated_at: "now", saved_by: "corp1" } }])
})

it("brings paused tenders back, and nothing else", async () => {
  await setTendersPaused("corp1", true)
  mockUpdates.length = 0
  expect(await setTendersPaused("corp1", false)).toBe(1)
  expect(mockUpdates[0]).toMatchObject({ id: "corp1_a", changes: { status: "published" } })
  expect(mockStored.find((d) => d.id === "corp1_b").data.status).toBe("closed")
})

// Deleting an Association role reaches its real profile, universalProfiles, which SME/NGO and Corporate share (28 Dec 2026).
let mockDocs = {}
jest.mock("../../firebaseConfig", () => ({ __esModule: true, db: {}, storage: {}, auth: { currentUser: { uid: "a" } } }))
jest.mock("firebase/firestore", () => ({
  doc: (_db, ...path) => path.join("/"),
  getDoc: async (p) => ({ exists: () => !!mockDocs[p], data: () => mockDocs[p] }),
  updateDoc: async (p, changes) => {
    for (const [key, value] of Object.entries(changes)) {
      const [first, second] = key.split(".")
      if (second) mockDocs[p][first] = { ...mockDocs[p][first], [second]: value }
      else if (value === "GONE") delete mockDocs[p][first]
      else mockDocs[p][first] = value
    }
  },
  deleteField: () => "GONE",
  collection: () => ({}), where: () => ({}), query: () => ({}), getDocs: async () => ({ docs: [] }),
  setDoc: async () => {}, deleteDoc: async () => {}, serverTimestamp: () => "now",
}))
const { scheduleDeletion, restoreRoles } = require("../accountDeletion")

const start = (...roles) => {
  mockDocs = { "users/a": { roleArray: roles, roles: Object.fromEntries(roles.map((r) => [r, {}])) }, "universalProfiles/a": { entityOverview: { registeredName: "Example Association" } } }
}
const hidden = () => mockDocs["universalProfiles/a"].deletionPending === true

it("hides an association's profile, and shows it again on restore", async () => {
  start("Associator", "Advisor")
  await scheduleDeletion("a", ["Associator"])
  expect(hidden()).toBe(true)
  await restoreRoles("a", ["Associator"])
  expect(hidden()).toBe(false)
})

it.each(["SME", "Corporate"])("leaves the profile visible when %s stays", async (kept) => {
  start("Associator", kept)
  await scheduleDeletion("a", ["Associator"])
  expect(hidden()).toBe(false)
})

it("still hides an SME/NGO that goes while the association stays", async () => {
  start("Associator", "SME")
  await scheduleDeletion("a", ["SME"])
  expect(hidden()).toBe(true)
})

it("keeps the SME/NGO hidden when only the association is restored", async () => {
  start("Associator", "SME")
  await scheduleDeletion("a", ["Associator", "SME"])
  await restoreRoles("a", ["Associator"])
  expect(hidden()).toBe(true)
  await restoreRoles("a", ["SME"])
  expect(hidden()).toBe(false)
})

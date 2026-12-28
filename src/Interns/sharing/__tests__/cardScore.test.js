import { saveSummary, saveCardScore } from "../VisibilityPanel"

const mockStore = {}
jest.mock("../../../firebaseConfig", () => ({ auth: { currentUser: { uid: "i1" } }, db: {} }))
jest.mock("firebase/firestore", () => ({
  doc: (d, c, id) => `${c}/${id}`,
  getDoc: async (p) => ({ exists: () => p in mockStore, data: () => mockStore[p] }),
  setDoc: async (p, v) => { mockStore[p] = v },
  updateDoc: async (p, v) => { mockStore[p] = { ...mockStore[p], ...v } },
}))
beforeEach(() => Object.keys(mockStore).forEach((k) => delete mockStore[k]))

test("saving the profile keeps the score on the card", async () => {
  mockStore["internEvaluations/i1"] = { scores: { bigInternScore: 64 } }
  await saveSummary({ formData: {} })
  expect(mockStore["internSummaries/i1"].bigInternScore).toBe(64)
})

test("a new score reaches the card, and only the score and date change", async () => {
  mockStore["internSummaries/i1"] = { listed: false, bigInternScore: 0 }
  await saveCardScore("i1", 71.6)
  expect(mockStore["internSummaries/i1"]).toMatchObject({ listed: false, bigInternScore: 72 })
})

test("no card, or no score, writes nothing", async () => {
  await saveCardScore("i1", 60)
  expect(mockStore).toEqual({})
  mockStore["internSummaries/i1"] = { bigInternScore: 50 }
  await saveCardScore("i1", 0)
  expect(mockStore["internSummaries/i1"].bigInternScore).toBe(50)
})

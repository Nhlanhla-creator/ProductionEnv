import { getDoc } from "firebase/firestore"
import { getScopedApplicationDocuments, resolveApplicationScope } from "../../../utils/application-scope"
import { findRequest } from "../findRequest"

jest.mock("firebase/firestore", () => ({ doc: (_db, _c, id) => id, getDoc: jest.fn() }))
jest.mock("../../../utils/application-scope", () => ({ getScopedApplicationDocuments: jest.fn(), resolveApplicationScope: jest.fn() }))

const row = (id, at = 0) => ({ id, exists: () => true, data: () => ({ lastUpdated: { toMillis: () => at } }) })
const refused = () => Promise.reject(Object.assign(new Error("no"), { code: "permission-denied" }))
const args = { ownerId: "u1", user: { uid: "u1" } }

beforeEach(() => {
  jest.spyOn(console, "warn").mockImplementation(() => {})
  resolveApplicationScope.mockResolvedValue({ applicationUserId: "u1" })
  getScopedApplicationDocuments.mockResolvedValue([row("old", 1), row("tyres", 2), row("newest", 3)])
})

test("a request that can't be opened by its ID is found in the company's list (the tyres case)", async () => {
  getDoc.mockImplementation(refused)
  expect((await findRequest({}, { ...args, requestId: "tyres" })).id).toBe("tyres")
})
test("a missing request never becomes a different one", async () => {
  getDoc.mockResolvedValue({ exists: () => false })
  expect(await findRequest({}, { ...args, requestId: "gone" })).toBeNull()
})
test("with none chosen: the newest request", async () => {
  getDoc.mockImplementation(refused)
  expect((await findRequest({}, args)).id).toBe("newest")
})
test("opened by its ID when that works", async () => {
  getDoc.mockResolvedValue(row("tyres"))
  expect((await findRequest({}, { ...args, requestId: "tyres" })).id).toBe("tyres")
})

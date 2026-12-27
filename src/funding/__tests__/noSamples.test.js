jest.mock("../../firebaseConfig", () => ({ auth: { currentUser: null }, db: {} }))
const mockGetDocs = jest.fn()
jest.mock("firebase/firestore", () => ({ collection: jest.fn(), doc: jest.fn(), getDoc: jest.fn(), getDocs: (...a) => mockGetDocs(...a), limit: jest.fn(), orderBy: jest.fn(), query: jest.fn(), where: jest.fn() }))

const load = (url) => {
  jest.resetModules()
  if (url) process.env.REACT_APP_API_URL = url
  else delete process.env.REACT_APP_API_URL
  return require("../services/apiClient")
}
const before = process.env.REACT_APP_API_URL
afterEach(() => { if (before === undefined) delete process.env.REACT_APP_API_URL; else process.env.REACT_APP_API_URL = before; delete global.fetch })

describe("funding never answers with samples (QA INV-01)", () => {
  it("says it isn't connected when no server is set, for lists and for sending", async () => {
    const api = load("")
    await expect(api.listFirmSubmissions("f1")).rejects.toMatchObject({ code: "NOT_CONNECTED" })
    await expect(api.getMatches("r1")).rejects.toMatchObject({ code: "NOT_CONNECTED" })
    await expect(api.freezeSubmission("o1", {})).rejects.toMatchObject({ code: "NOT_CONNECTED" })
    await expect(api.downloadSubmission("s1")).rejects.toMatchObject({ code: "NOT_CONNECTED" })
  })

  it("reports a network error instead of falling back", async () => {
    const api = load("https://api.example")
    jest.spyOn(console, "warn").mockImplementation(() => {})
    global.fetch = jest.fn().mockRejectedValue(new Error("offline"))
    await expect(api.listFirmSubmissions("f1")).rejects.toMatchObject({ code: "UNREACHABLE" })
    await expect(api.freezeSubmission("o1", {})).rejects.toThrow(/can't tell whether this was sent/)
  })

  it("an investor sees the submissions on record, and an empty list when there are none", async () => {
    load("")
    require("../../firebaseConfig").auth.currentUser = { uid: "inv" }
    const { listSubmissionsForFirm } = require("../services/submissionReader")
    mockGetDocs.mockResolvedValueOnce({ docs: [] })
    expect(await listSubmissionsForFirm("f1")).toEqual([])
    mockGetDocs.mockResolvedValueOnce({ docs: [{ id: "s9", data: () => ({ funderId: "inv", submittedAt: "2026-12-01" }) }] })
    expect(await listSubmissionsForFirm("f1")).toEqual([{ submissionId: "s9", funderId: "inv", submittedAt: "2026-12-01" }])
  })
})

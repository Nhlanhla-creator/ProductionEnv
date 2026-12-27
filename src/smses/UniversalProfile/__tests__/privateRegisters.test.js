import { adoptIds, onRecord, joinOwnership, saveProfile, splitOwnership, withoutPrivate } from "../privateRegisters"
import { moveProfile, scrub } from "../../../admin/pages/moveRegisters"

const mockWrites = []
let mockDocs = {}
let mockCommitFails = false
jest.mock("../../../firebaseConfig", () => ({ auth: { currentUser: { uid: "me" } }, db: {} }))
jest.mock("firebase/firestore", () => ({
  doc: (db, ...p) => p.join("/"), collection: (db, n) => n, getDoc: jest.fn(), getDocs: jest.fn(), serverTimestamp: () => "now",
  writeBatch: () => { const w = []; return { set: (ref, data) => w.push({ ref, data }), commit: async () => { if (mockCommitFails) throw new Error("offline"); mockWrites.push(...w) } } },
  runTransaction: async (db, fn) => fn({ get: async (ref) => ({ exists: () => ref in mockDocs, data: () => mockDocs[ref] }), set: (ref, data) => mockWrites.push({ ref, data }), update: (ref, data) => mockWrites.push({ ref, data }) }),
}))
let n = 0
const id = () => `p${++n}`
const ownership = () => ({ totalIssuedShares: "100", shareholders: [{ name: "A", shareholding: "60", idNumber: "TEST-1", address: "1 Test Rd" }, { name: "B", shareholding: "40", idNumber: "", address: "" }], directors: [{ name: "A", idNumber: "TEST-1" }] })
beforeEach(() => { n = 0; mockWrites.length = 0; mockDocs = {}; mockCommitFails = false })
const text = (v) => JSON.stringify(v)

test("the profile never holds an ID number or address, and joining gives back exactly what was typed", () => {
  const { profile, people } = splitOwnership(ownership(), id)
  expect(text(profile)).not.toMatch(/TEST-1|Test Rd|"idNumber"|"address"/)
  expect(profile.shareholders[1].personId).toBeUndefined()
  const back = joinOwnership(profile, { people, allowed: true })
  expect(back.shareholders[0]).toMatchObject({ name: "A", shareholding: "60", idNumber: "TEST-1", address: "1 Test Rd" })
  expect(back.directors[0].idNumber).toBe("TEST-1")
})

test("ids stay the same on the next save, and reordering or removing people can't mix them up", () => {
  const first = splitOwnership(ownership(), id)
  const form = joinOwnership(first.profile, { people: first.people, allowed: true })
  const second = splitOwnership({ ...form, shareholders: [form.shareholders[1], form.shareholders[0]], directors: [] }, id)
  expect(second.profile.shareholders[1].personId).toBe(first.profile.shareholders[0].personId)
  expect(Object.keys(second.people)).toEqual([first.profile.shareholders[0].personId])
  const copied = splitOwnership({ shareholders: [form.shareholders[0], form.shareholders[0]] }, id).profile.shareholders
  expect(copied[0].personId).not.toBe(copied[1].personId)
})

test("profile and private record are written together, or neither is", async () => {
  await saveProfile("universalProfiles/u", "u", { ownershipManagement: ownership(), lastEditedBy: "me" }, { allowed: true })
  expect(mockWrites.map((w) => w.ref)).toEqual(["universalProfiles/u", "universalProfiles/u/private/registers"])
  expect(text(mockWrites[0].data)).not.toContain("TEST-1"); expect(text(mockWrites[1].data)).toContain("TEST-1")
  mockWrites.length = 0; mockCommitFails = true
  await expect(saveProfile("universalProfiles/u", "u", { ownershipManagement: ownership() }, { allowed: true })).rejects.toThrow()
  expect(mockWrites).toHaveLength(0)
})

test("someone who may not see the details can save the rest, but never wipe or add them", async () => {
  const { profile } = splitOwnership(ownership(), id)
  await saveProfile("universalProfiles/u", "u", { ownershipManagement: profile }, { allowed: false })
  expect(mockWrites.map((w) => w.ref)).toEqual(["universalProfiles/u"])
  expect(mockWrites[0].data.ownershipManagement.shareholders[0].personId).toBe("p1")
  await expect(saveProfile("universalProfiles/u", "u", { ownershipManagement: ownership() }, { allowed: false })).rejects.toMatchObject({ code: "registers-not-allowed" })
})

test("other sections save without touching the private record; the browser copy never has the details", async () => {
  await saveProfile("universalProfiles/u", "u", { contactDetails: { physicalAddress: "Office" } }, { allowed: true })
  expect(mockWrites).toHaveLength(1)
  expect(text(withoutPrivate({ ownershipManagement: ownership(), contactDetails: { physicalAddress: "Office" } }))).toMatch(/^(?!.*TEST-1).*Office/)
})

test("ids reach the form after a save without undoing what was typed meanwhile", () => {
  const { withIds } = splitOwnership(ownership(), id)
  const typed = ownership(); typed.shareholders[0].shareholding = "65"; typed.shareholders.push({ name: "C" })
  const r = adoptIds(typed, withIds)
  expect(r.shareholders[0]).toMatchObject({ personId: "p1", shareholding: "65" }); expect(r.shareholders).toHaveLength(3)
})

test("the move keeps newer private details, and running it again does nothing", async () => {
  const own = ownership(); own.shareholders[0].personId = "x"
  mockDocs = { "universalProfiles/u": { ownershipManagement: own }, "universalProfiles/u/private/registers": { people: { x: { idNumber: "NEWER" } } } }
  expect(await moveProfile("u")).toBe(2)
  expect(mockWrites[0].data.people.x.idNumber).toBe("NEWER"); expect(text(mockWrites[1].data)).not.toContain("TEST-1")
  mockDocs["universalProfiles/u"] = mockWrites[1].data; mockWrites.length = 0
  expect(await moveProfile("u")).toBe(0); expect(mockWrites).toHaveLength(0)
})

test("analysis copies are cleaned at any depth; a company address and everything else stays", () => {
  const at = new Date()
  const copy = { result: "ok", at, profileSnapshot: { contactDetails: { address: "Office" }, ownershipManagement: ownership() } }
  const next = scrub(copy)
  expect(text(next)).not.toContain("TEST-1"); expect(next.profileSnapshot.contactDetails.address).toBe("Office"); expect(next.at).toBe(at); expect(next.result).toBe("ok")
  expect(scrub(next)).toBe(next)
  const invalid = { score: NaN, list: [NaN] } // nothing private, so nothing to clean
  expect(scrub(invalid)).toBe(invalid)
})

test("someone who can't see an ID number still sees that it is on record; clearing it takes the mark away", () => {
  const { profile, people } = splitOwnership(ownership(), id)
  const theirs = joinOwnership(profile, { people: {}, allowed: false })
  expect(onRecord(theirs.shareholders[0], "idNumber")).toBe(true); expect(onRecord(theirs.shareholders[1], "idNumber")).toBe(false)
  expect(splitOwnership(theirs).profile.shareholders[0].hasIdNumber).toBe(true)
  const mine = joinOwnership(profile, { people, allowed: true })
  mine.shareholders[0] = { ...mine.shareholders[0], idNumber: "" }
  const again = splitOwnership(mine)
  expect(again.profile.shareholders[0].hasIdNumber).toBeUndefined(); expect(again.profile.shareholders[0].hasAddress).toBe(true)
})

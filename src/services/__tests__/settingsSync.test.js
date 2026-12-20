let mockMe = "u1"
let mockOpened = []
let mockAuthTell = []
jest.mock("firebase/firestore", () => ({ collection: (...a) => a.slice(1).join("/") }))
jest.mock("../../firebaseConfig", () => ({ db: {}, auth: { get currentUser() { return mockMe ? { uid: mockMe } : null }, onAuthStateChanged: (f) => { mockAuthTell.push(f); return () => {} } } }))
jest.mock("../cloudState", () => ({
  guardPage: () => {},
  openCloudState: (o) => {
    const c = { o, saves: [], closed: false }
    c.ready = new Promise((r) => { c.load = async (records, ok = true) => { Object.entries(records || {}).forEach(([k, v]) => o.onRecord(k, v)); r(ok); await Promise.resolve(); await Promise.resolve() } })
    Object.assign(c, { save: (k, v) => c.saves.push([k, v]), flush: () => {}, busy: () => false, close: () => { c.closed = true } })
    mockOpened.push(c)
    return c
  },
}))

let sync
beforeEach(() => { mockMe = "u1"; mockOpened = []; mockAuthTell = []; localStorage.clear(); jest.resetModules(); sync = require("../settingsSync") })
const local = (k) => JSON.parse(localStorage.getItem(k))

test("choices already in this browser move up once, and only if nothing is saved yet", async () => {
  localStorage.setItem("a", "[1]"); localStorage.setItem("b", "[2]")
  const told = jest.fn()
  sync.linkSetting(sync.PERSON, "u1", "ka", "a", told); sync.linkSetting(sync.PERSON, "u1", "kb", "b", told)
  await mockOpened[0].load({ kb: [9] })
  expect(mockOpened).toHaveLength(1)
  expect(mockOpened[0].o.collectionRef).toBe("users/u1/appState")
  expect(mockOpened[0].saves).toEqual([["ka", [1]]])
  expect(local("b")).toEqual([9])
})

test("a choice made while loading wins over the older saved one", async () => {
  sync.linkSetting(sync.PERSON, "u1", "k", "x", () => {})
  sync.saveSetting(sync.PERSON, "u1", "k", "x", "new")
  await mockOpened[0].load({ k: "old" })
  expect(local("x")).toBe("new")
  expect(mockOpened[0].saves).toEqual([["k", "new"]])
})

test("no saved copy available: this browser still remembers, and nothing is sent", async () => {
  sync.linkSetting(sync.PERSON, "u1", "k", "x", () => {})
  await mockOpened[0].load({}, false)
  sync.saveSetting(sync.PERSON, "u1", "k", "x", 1)
  expect(local("x")).toBe(1); expect(mockOpened[0].saves).toEqual([])
})

test("signed out, or someone else's personal settings: nothing opens", () => {
  sync.linkSetting(sync.PERSON, "u2", "k", "x", () => {})
  mockMe = null
  sync.saveSetting(sync.PERSON, null, "k", "x", 1)
  expect(mockOpened).toHaveLength(0); expect(local("x")).toBe(1)
})

test("company settings carry who changed them, and close when another person signs in", async () => {
  sync.linkSetting(sync.COMPANY, "owner", "channels", "c", () => {})
  expect(mockOpened[0].o.collectionRef).toBe("users/owner/companyState")
  expect(mockOpened[0].o.stamp()).toEqual({ updatedBy: "u1" })
  mockMe = "u2"; mockAuthTell.forEach((f) => f({ uid: "u2" }))
  expect(mockOpened[0].closed).toBe(true)
})

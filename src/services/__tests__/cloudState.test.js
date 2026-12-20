import { decode, docIdFor, encode, openCloudState } from "../cloudState"

jest.mock("firebase/firestore", () => ({}))

const flushPromises = async () => { for (let i = 0; i < 10; i++) await Promise.resolve() }

function setup({ loadTimeout = 12000 } = {}) {
  const writes = []
  const statuses = []
  const records = []
  let next, fail
  const gates = []
  const io = {
    doc: (c, id) => id,
    serverTimestamp: () => "now",
    onSnapshot: (c, o, ok, bad) => { next = ok; fail = bad; return () => {} },
    setDoc: (id, data) => { writes.push({ id, data }); return new Promise((resolve, reject) => gates.push({ resolve, reject })) },
  }
  const state = openCloudState({ collectionRef: "c", stamp: () => ({ companyId: "co", updatedBy: "me" }), onRecord: (k, v) => records.push([k, v]), onStatus: (s) => statuses.push(s.state), loadTimeout, io })
  const snap = (docs = [], fromCache = false) => next({ metadata: { fromCache }, docs: docs.map((d) => ({ data: () => d, metadata: {} })) })
  return { state, writes, statuses, records, gates, snap, fail: (e) => fail(e), last: () => statuses[statuses.length - 1] }
}

beforeEach(() => { jest.useFakeTimers(); jest.spyOn(console, "error").mockImplementation(() => {}) })
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks() })

test("lists inside lists and dates come back as they were", () => {
  const value = { rows: [["a", [1, 2]], ["b", null]], at: new Date("2026-12-20T10:00:00Z") }
  expect(decode(encode(value))).toEqual(value)
})

test("record names make safe, separate document ids", () => {
  expect(docIdFor("bid:NDM/2027/04:texts")).not.toContain("/")
  expect(docIdFor("a:b")).not.toBe(docIdFor("a-b"))
})

test("nothing is written before the server's copy has been read", async () => {
  const t = setup()
  expect(t.state.save("k", [1])).toBe(false)
  t.snap([], true) // an empty local cache is not proof that nothing is saved
  expect(t.state.save("k", [1])).toBe(false)
  t.snap([{ key: "k", value: "[9]" }])
  expect(await t.state.ready).toBe(true)
  expect(t.records).toEqual([["k", [9]]])
  expect(t.state.save("k", [1])).toBe(true)
  jest.advanceTimersByTime(800)
  expect(t.writes).toHaveLength(1)
  expect(t.writes[0].data).toMatchObject({ key: "k", value: "[1]", companyId: "co", updatedBy: "me" })
})

test("quick edits become one write, and the newest always lands last", async () => {
  const t = setup(); t.snap()
  t.state.save("k", 1); t.state.save("k", 2); t.state.save("k", 3)
  jest.advanceTimersByTime(800)
  expect(t.writes.map((w) => w.data.value)).toEqual(["3"])
  t.state.save("k", 4)
  jest.advanceTimersByTime(800)
  expect(t.writes).toHaveLength(1) // the first write is still on its way
  t.gates[0].resolve(); await flushPromises()
  expect(t.writes.map((w) => w.data.value)).toEqual(["3", "4"])
  expect(t.last()).toBe("saving")
  t.gates[1].resolve(); await flushPromises()
  expect(t.last()).toBe("saved")
})

test("a failed write is kept and sent again", async () => {
  const t = setup(); t.snap()
  t.state.save("k", 1); jest.advanceTimersByTime(800)
  t.gates[0].reject({ code: "permission-denied" }); await flushPromises()
  expect(t.last()).toBe("error"); expect(t.state.busy()).toBe(true)
  t.state.flush(); t.gates[1].resolve(); await flushPromises()
  expect(t.last()).toBe("saved"); expect(t.state.busy()).toBe(false)
})

test("a change from another device arrives, but never over an edit that is still being saved", () => {
  const t = setup(); t.snap()
  t.snap([{ key: "k", value: "5" }])
  expect(t.records).toEqual([["k", 5]])
  t.state.save("k", 6)
  t.snap([{ key: "k", value: "7" }])
  expect(t.records).toHaveLength(1)
})

test("no access, or no connection: says so and never writes", async () => {
  const denied = setup(); denied.fail({ code: "permission-denied" })
  expect(await denied.state.ready).toBe(false)
  expect(denied.last()).toBe("unavailable"); expect(denied.state.save("k", 1)).toBe(false)
  const offline = setup({ loadTimeout: 1000 }); jest.advanceTimersByTime(1000)
  expect(await offline.state.ready).toBe(false)
  expect(offline.last()).toBe("unavailable")
})

test("closing sends what is waiting", () => {
  const t = setup(); t.snap()
  t.state.save("k", 1); t.state.close()
  expect(t.writes).toHaveLength(1)
})

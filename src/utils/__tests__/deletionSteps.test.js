/** @jest-environment node */
// B33 (27 Dec 2026): the day-30 steps, shared by the admin's button and the server's daily run.
import fs from "fs"
import path from "path"
import { removeRoles, reportOnly, pendingItem, dueRoles, noticesDue, noticeText } from "../deletionSteps"
const packed = require("../../../backend/generated/deletionSteps")
const { sourceHash } = require("../../../scripts/build-deletion-steps.cjs")
const { runDeletions } = require("../../../backend/deletion/runDeletions")

const DAY = 24 * 60 * 60 * 1000
const start = Date.UTC(2026, 10, 1)
const day31 = start + 31 * DAY

/** A small stand-in for the Admin SDK's Firestore, enough for these steps. */
function fakeDb(seed) {
  const docs = new Map(Object.entries(seed))
  let next = 0
  const setPath = (obj, dotted, value) => {
    const keys = dotted.split(".")
    let o = obj
    keys.slice(0, -1).forEach((k) => { o[k] = o[k] && typeof o[k] === "object" ? { ...o[k] } : {}; o = o[k] })
    o[keys[keys.length - 1]] = value
  }
  const ref = (p) => ({
    path: p, id: p.split("/").pop(),
    get: async () => ({ exists: docs.has(p), data: () => docs.get(p), get: (f) => docs.get(p)?.[f] }),
    set: async (data) => { docs.set(p, { ...data }) },
    update: async (changes) => {
      if (!docs.has(p)) throw new Error("NOT_FOUND")
      const d = JSON.parse(JSON.stringify(docs.get(p)))
      Object.entries(changes).forEach(([k, v]) => setPath(d, k, v))
      docs.set(p, d)
    },
    delete: async () => { docs.delete(p) },
  })
  const query = (col, filters = []) => ({
    where: (f, op, v) => query(col, [...filters, [f, op, v]]),
    doc: (id = `auto${++next}`) => ref(`${col}/${id}`),
    get: async () => {
      const match = (d) => filters.every(([f, op, v]) => op === "==" ? d[f] === v : op === "in" ? v.includes(d[f]) : (d[f] || []).some((x) => v.includes(x)))
      const found = [...docs.entries()].filter(([p, d]) => p.startsWith(`${col}/`) && !p.slice(col.length + 1).includes("/") && match(d))
      return { docs: found.map(([p, d]) => ({ id: p.split("/").pop(), ref: ref(p), data: () => d, get: (f) => d[f] })) }
    },
  })
  return {
    docs,
    doc: (p) => ref(p),
    collection: (col) => query(col),
    batch: () => { const ops = []; return { set: (r, d) => ops.push(() => r.set(d)), commit: async () => { for (const o of ops) await o() } } },
  }
}

const store = (db, files = {}) => ({
  get: async (p) => { const s = await db.doc(p.join("/")).get(); return { exists: s.exists, data: s.exists ? s.data() : null } },
  set: (p, d) => db.doc(p.join("/")).set(d),
  update: (p, c) => db.doc(p.join("/")).update(c),
  remove: (p) => db.doc(p.join("/")).delete(),
  find: async (p, filters = []) => {
    let q = db.collection(p.join("/"))
    filters.forEach(([f, v]) => { q = q.where(f, "==", v) })
    return (await q.get()).docs.map((d) => ({ id: d.id, path: d.ref.path.split("/"), data: d.data() }))
  },
  clearFolder: async (prefix) => { const n = files[prefix] || 0; delete files[prefix]; return n },
  countFiles: async (prefix) => files[prefix] || 0,
})

const deleting = { deletedStatus: true, deletedAt: start }
const seed = () => ({
  "users/sme1": { email: "owner@example.test", companyName: "Kopano Test Supplies", roleArray: ["SME"], role: "SME", roles: { SME: deleting }, deletionPending: true, deletionRoles: ["SME"] },
  "universalProfiles/sme1": { entityOverview: { registeredName: "Kopano Test Supplies" }, contactDetails: { email: "owner@example.test" } },
  "messages/m1": { to: "sme1", from: "inv1", type: "inbox", content: "Hello" },
  "messages/m2": { to: "inv1", from: "sme1", type: "inbox", content: "Our numbers", fromName: "Kopano" },
  "users/both": { roleArray: ["SME", "Advisor"], roles: { SME: deleting, Advisor: {} }, deletionPending: true, deletionRoles: ["SME"] },
  "users/boss": { roleArray: ["Admin", "SME"], roles: { SME: deleting }, deletionPending: true, deletionRoles: ["SME"] },
  "users/admin1": { roleArray: ["Admin"] },
  "users/admin2": { role: "Admin" },
})

test("the server's packed copy is up to date", () => {
  const file = fs.readFileSync(path.join(__dirname, "../../../backend/generated/deletionSteps.js"), "utf8")
  expect(file.slice(0, 300)).toContain(`source ${sourceHash()}`) // if not: node scripts/build-deletion-steps.cjs
  expect(typeof packed.removeRoles).toBe("function")
})

test("day 30 removes the whole account's personal data and keeps an anonymous record", async () => {
  const db = fakeDb(seed())
  const r = await removeRoles(store(db, { "universalProfiles/sme1": 2 }), "sme1", ["SME"], { now: day31 })
  expect(r.wholeAccount).toBe(true)
  expect(r.files).toBe(2)
  expect(JSON.stringify(db.docs.get("universalProfiles/sme1"))).not.toContain("owner@example.test")
  expect(db.docs.has("messages/m1")).toBe(false)
  expect(db.docs.get("messages/m2").fromName).toBe("Former member")
  expect(db.docs.get("users/sme1")).toMatchObject({ anonymised: true, signInAccountRemoved: false, deletionPending: false })
})

test("day 30 also removes an intern's summary card, which companies could read", async () => {
  const db = fakeDb({
    "users/i": { roleArray: ["Intern"], roles: { Intern: { deletedStatus: true, deletedAt: start } }, deletionRoles: ["Intern"], deletionPending: true },
    "internProfiles/i": { formData: { personalOverview: { fullName: "Naledi Simelane-Test" } } },
    "internSummaries/i": { internId: "i", listed: false, displayName: "Naledi S." },
    "internSummaries/other": { internId: "other", listed: true },
  })
  const report = await removeRoles(store(db), "i", ["Intern"], { now: day31 })
  expect(report.problems).toEqual([])
  expect([db.docs.has("internSummaries/i"), db.docs.has("internSummaries/other")]).toEqual([false, true])
  expect(JSON.stringify([...db.docs.values()])).not.toMatch("Naledi")
})

test("day 30: an intern stops sharing with their university; only which university it was stays, anonymously", async () => {
  const db = fakeDb({
    "users/i": { roleArray: ["Intern"], roles: { Intern: { deletedStatus: true, deletedAt: start } }, deletionRoles: ["Intern"], deletionPending: true },
    "internProfiles/i": { formData: { personalOverview: { fullName: "Naledi Simelane-Test" } } },
    "universityLinks/i": { universityId: "uni1", universityName: "Sandton University", otherName: null, share: true, updatedAt: start },
    "universityLinks/other": { universityId: "uni1", share: true },
  })
  const report = await removeRoles(store(db), "i", ["Intern"], { now: day31 })
  expect(report.problems).toEqual([])
  expect(db.docs.get("universityLinks/i")).toEqual({ universityId: "uni1", universityName: "Sandton University", otherName: null, share: false, anonymised: true, anonymisedAt: new Date(day31).toISOString() })
  expect(db.docs.get("universityLinks/other").share).toBe(true)
})

describe("an association shares its record with SME/NGO and Corporate", () => {
  const goes = { deletedStatus: true, deletedAt: start }
  const record = () => ({
    entityOverview: { registeredName: "Example Association" }, contactDetails: { email: "assoc@example.test" }, declarationConsent: { consent: true },
    ownershipManagement: { directors: [{ name: "Thabo Example" }] }, financialOverview: { annualRevenue: 3456789 },
    isAssociation: true, userType: "association",
  })
  const account = (roles) => ({
    "users/a": { roleArray: Object.keys(roles), roles, deletionPending: true, deletionRoles: Object.keys(roles).filter((r) => roles[r].deletedStatus) },
    "universalProfiles/a": record(),
  })
  const saved = async (roles, go) => {
    const db = fakeDb(account(roles))
    const report = await removeRoles(store(db), "a", go, { now: day31 })
    expect(report.problems).toEqual([])
    return db.docs.get("universalProfiles/a")
  }

  test("only the association: its profile loses its name and contact", async () => {
    const d = await saved({ Associator: goes, Advisor: {} }, ["Associator"])
    expect(d.anonymised).toBe(true)
    expect(JSON.stringify(d)).not.toMatch(/Example|assoc@/)
  })

  test.each(["SME", "Corporate"])("the association goes and %s stays: the profile is untouched, without the association mark", async (kept) => {
    expect(await saved({ Associator: goes, [kept]: {} }, ["Associator"])).toEqual({ ...record(), isAssociation: false, userType: "" })
  })

  test("SME/NGO goes and the association stays: only the association's own sections stay, still hidden from lists", async () => {
    const d = await saved({ SME: goes, Associator: {} }, ["SME"])
    expect(d).toMatchObject({ anonymised: true, isAssociation: true, entityOverview: { registeredName: "Example Association" }, contactDetails: { email: "assoc@example.test" } })
    expect(JSON.stringify(d)).not.toMatch(/Thabo|3456789/)
  })

  test("SME/NGO goes, association and Corporate stay: nothing is removed from the profile", async () => {
    expect(await saved({ SME: goes, Associator: {}, Corporate: {} }, ["SME"])).toEqual(record())
  })

  test("both go together: nothing personal is left", async () => {
    expect(JSON.stringify(await saved({ SME: goes, Associator: goes }, ["SME", "Associator"]))).not.toMatch(/Example|assoc@|Thabo/)
  })
})

test("it refuses a role that isn't due yet", async () => {
  const db = fakeDb(seed())
  await expect(removeRoles(store(db), "sme1", ["SME"], { now: start + 10 * DAY })).rejects.toThrow("isn't due")
})

test("a member who keeps another role, or a BIG admin, keeps the account", async () => {
  const db = fakeDb(seed())
  expect((await removeRoles(store(db), "both", ["SME"], { now: day31 })).wholeAccount).toBe(false)
  expect(db.docs.get("users/both").roleArray).toEqual(["Advisor"])
  expect((await removeRoles(store(db), "boss", ["SME"], { now: day31 })).wholeAccount).toBe(false)
  expect(db.docs.get("users/boss").roleArray).toEqual(["Admin"])
})

test("report-only mode reads and counts, and changes nothing", async () => {
  const db = fakeDb(seed())
  const before = JSON.stringify([...db.docs])
  const r = await removeRoles(reportOnly(store(db, { "universalProfiles/sme1": 3 })), "sme1", ["SME"], { now: day31 })
  expect(r).toMatchObject({ records: 1, messages: 2, files: 3, wholeAccount: true })
  expect(JSON.stringify([...db.docs])).toBe(before)
})

test("notices: day 7 once, then day 30", () => {
  const item = pendingItem("sme1", seed()["users/sme1"], start + 8 * DAY)
  expect(noticesDue(item).map((n) => n.kind)).toEqual(["day7"])
  const later = pendingItem("sme1", { ...seed()["users/sme1"], deletionNotices: { SME: { day7: 1 } } }, day31)
  expect(noticesDue(later).map((n) => n.kind)).toEqual(["day30"])
  expect(dueRoles(later)).toEqual(["SME"])
  expect(noticeText(later, noticesDue(later)[0], { run: "report", result: { records: 1, wholeAccount: true } }).text).toContain("report-only mode")
})

describe("files and private records on day 30", () => {
  const goes = { deletedStatus: true, deletedAt: start }
  const account = (roles) => ({
    "users/a": { roleArray: Object.keys(roles), roles, deletionPending: true, deletionRoles: Object.keys(roles).filter((r) => roles[r].deletedStatus) },
    "universalProfiles/a": { entityOverview: { registeredName: "Kopano" } }, "advisorProfiles/a": { name: "Kopano" },
    "universalProfiles/a/private/registers": { people: {} }, "userCVData/a/cvs/c1": { name: "x" },
    "advisorProfiles/a/private/contact": { phone: "x" }, "advisorProfiles/a/private/clients": { notes: {} }, "advisorProfiles/a/private/verification": {},
    "users/a/pipelineRecords/p1": { customer: "x" }, "universalProfiles/other/private/registers": { people: {} },
  })
  const files = () => ({
    "universalProfile/a": 1, "universalProfiles/documents/a": 2, "cv_documents/a": 1, "company_logos/a": 1,
    "privateDocuments/a/trusteeIds": 1, "privateDocuments/a/advisorDocs": 1, "universalProfiles/documents/other": 1,
  })
  const run = async (roles, go) => {
    const db = fakeDb(account(roles)); const left = files()
    const report = await removeRoles(store(db, left), "a", go, { now: day31 })
    expect(report.problems).toEqual([])
    return { report, left: Object.keys(left).sort(), nested: [...db.docs.keys()].filter((k) => k.split("/").length === 4).sort() }
  }

  test("the last role: every file and private record of the member goes, and nobody else's", async () => {
    const { left, nested } = await run({ SME: goes, Advisor: goes }, ["SME", "Advisor"])
    expect(left).toEqual(["universalProfiles/documents/other"])
    expect(nested).toEqual(["universalProfiles/other/private/registers"])
  })

  test("SME/NGO goes and Advisor stays: the advisor's ID files and private records stay", async () => {
    const { left, nested } = await run({ SME: goes, Advisor: {} }, ["SME"])
    expect(left).toEqual(["privateDocuments/a/advisorDocs", "universalProfiles/documents/other"])
    expect(nested).toEqual(["advisorProfiles/a/private/clients", "advisorProfiles/a/private/contact", "advisorProfiles/a/private/verification", "universalProfiles/other/private/registers", "users/a/pipelineRecords/p1"])
  })

  test("Advisor goes and SME/NGO stays: only the advisor's go", async () => {
    const { left, nested } = await run({ Advisor: goes, SME: {} }, ["Advisor"])
    expect(left).toEqual(Object.keys(files()).filter((f) => f !== "privateDocuments/a/advisorDocs").sort())
    expect(nested.some((k) => k.startsWith("advisorProfiles"))).toBe(false)
    expect(nested).toContain("universalProfiles/a/private/registers")
  })

  test("Corporate goes and SME/NGO stays: the files and private records they share stay", async () => {
    const { left, nested } = await run({ Corporate: goes, SME: {} }, ["Corporate"])
    expect(left).toEqual(Object.keys(files()).sort())
    expect(nested).toContain("universalProfiles/a/private/registers")
  })

  test("a file that can't be deleted keeps the role due, and the next run finishes", async () => {
    const db = fakeDb(account({ SME: goes })); const left = files(); const s = store(db, left)
    const first = await removeRoles({ ...s, clearFolder: async (p) => { if (p.startsWith("company_logos")) throw new Error("no permission"); return s.clearFolder(p) } }, "a", ["SME"], { now: day31 })
    expect(first).toMatchObject({ finished: false, problems: ["files in company_logos: no permission"] })
    expect(dueRoles(pendingItem("a", db.docs.get("users/a"), day31))).toEqual(["SME"])
    expect((await removeRoles(s, "a", ["SME"], { now: day31 })).finished).toBe(true)
    expect(db.docs.get("users/a").anonymised).toBe(true)
    expect(left).not.toHaveProperty("company_logos/a")
  })
})

describe("the daily run", () => {
  const bucket = { getFiles: async () => [[]] }
  const auth = () => ({ deleted: [], deleteUser: async function (uid) { this.deleted.push(uid) } })

  test("report-only: tells every admin once, removes nothing", async () => {
    const db = fakeDb(seed())
    const a = auth()
    const out = await runDeletions(db, { auth: a, live: false, now: day31 })
    expect(out).toMatchObject({ live: false, pending: 3, due: 3, removed: 0, signInRemoved: 0 })
    expect(a.deleted).toEqual([])
    expect(db.docs.get("universalProfiles/sme1").contactDetails.email).toBe("owner@example.test")
    const sent = [...db.docs.entries()].filter(([p, d]) => p.startsWith("messages/") && d.kind === "account-deletion")
    expect(sent).toHaveLength(9) // 3 accounts, 3 admins (boss is one too)
    expect(sent.every(([, d]) => d.from === "system" && d.type === "inbox")).toBe(true)
    // The next night sends nothing new.
    const again = await runDeletions(db, { auth: a, live: false, now: day31 + DAY })
    expect(again.messages).toBe(0)
  })

  test("live: a failed step doesn't delete the sign-in or count as removed", async () => {
    const db = fakeDb(seed()); const a = auth()
    const out = await runDeletions(db, { auth: a, bucket: { getFiles: async () => { throw new Error("storage is down") } }, live: true, now: day31 })
    expect(out).toMatchObject({ removed: 0, signInRemoved: 0 })
    expect(a.deleted).toEqual([])
    expect(db.docs.get("users/sme1").deletionPending).toBe(true)
  })

  test("live: removes, deletes the sign-in only for a whole account, and reports to admins", async () => {
    const db = fakeDb(seed())
    const a = auth()
    const out = await runDeletions(db, { auth: a, bucket, live: true, now: day31 })
    expect(out).toMatchObject({ live: true, removed: 3, signInRemoved: 1 })
    expect(a.deleted).toEqual(["sme1"])
    expect(db.docs.get("users/sme1").signInAccountRemoved).toBe(true)
    expect(db.docs.get("users/boss").roleArray).toEqual(["Admin"])
    const words = [...db.docs.values()].filter((d) => d.kind === "account-deletion").map((d) => d.subject)
    expect(words.filter((s) => /was removed/.test(s))).toHaveLength(9)
    expect((await runDeletions(db, { auth: a, live: true, now: day31 + DAY })).pending).toBe(0)
  })
})

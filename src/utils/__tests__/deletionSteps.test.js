/** @jest-environment node */
// B33 (27 Dec 2026): the day-30 steps, shared by the admin's button and the server's daily run.
import fs from "fs"
import path from "path"
import { removeRoles, reportOnly, pendingItem, dueRoles, noticesDue, noticeText } from "../deletionSteps"
const packed = require("../../../backend/generated/deletionSteps")
const { sourceHash } = require("../../../scripts/build-deletion-steps.cjs")
const { runDeletions, removeNow } = require("../../../backend/deletion/runDeletions")
const { adminStore } = require("../../../backend/deletion/adminStore")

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
  const below = (p) => [...docs.keys()].filter((k) => k.startsWith(`${p}/`))
  ref.below = below
  const query = (col, filters = [], range = null) => ({
    path: col,
    where: (f, op, v) => query(col, [...filters, [f, op, v]], range),
    orderBy: () => query(col, filters, range),
    listDocuments: async () => [...new Set(below(col).map((k) => k.slice(col.length + 1).split("/")[0]))].map((id) => ({ ...ref(`${col}/${id}`) })),
    startAt: (from) => query(col, filters, [from, "\uffff"]),
    endAt: (to) => query(col, filters, [range[0], to]),
    count: () => ({ get: async () => ({ data: () => ({ count: below(col).length }) }) }),
    doc: (id = `auto${++next}`) => ref(`${col}/${id}`),
    get: async () => {
      const match = (d) => filters.every(([f, op, v]) => op === "==" ? d[f] === v : op === "in" ? v.includes(d[f]) : op === "array-contains" ? (d[f] || []).includes(v) : (d[f] || []).some((x) => v.includes(x)))
      const found = [...docs.entries()].filter(([p, d]) => p.startsWith(`${col}/`) && !p.slice(col.length + 1).includes("/") && match(d))
        .filter(([p]) => !range || (p.slice(col.length + 1) >= range[0] && p.slice(col.length + 1) <= range[1]))
      return { docs: found.map(([p, d]) => ({ id: p.split("/").pop(), ref: ref(p), data: () => d, get: (f) => d[f] })) }
    },
  })
  return {
    docs,
    getAll: async (...refs) => refs.map((x) => ({ exists: docs.has(x.path), ref: x, data: () => docs.get(x.path) })),
    doc: (p) => ({ ...ref(p), listCollections: async () => [...new Set(below(p).map((k) => k.slice(p.length + 1).split("/")[0]))].map((k) => query(`${p}/${k}`)) }),
    collection: (col) => query(col),
    recursiveDelete: async (c) => [c.path, ...below(c.path)].forEach((k) => docs.delete(k)),
    batch: () => { const ops = []; return { set: (r, d) => ops.push(() => r.set(d)), delete: (r) => ops.push(() => r.delete()), commit: async () => { for (const o of ops) await o() } } },
  }
}

/** A stand-in for the files bucket: { "folder/uid": how many files }. */
const fakeBucket = (files) => ({
  getFiles: async ({ prefix }) => {
    const folder = prefix.replace(/\/$/, "")
    return [Array.from({ length: files[folder] || 0 }, () => ({ delete: async () => { files[folder]--; if (!files[folder]) delete files[folder] } }))]
  },
})
const store = (db, files = {}) => adminStore(db, fakeBucket(files))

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
  expect(r).toMatchObject({ records: 1, messages: 2, files: 3, wholeAccount: true, problems: [] })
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
    expect(nested).toEqual(["universalProfiles/other/private/registers", "users/a/pipelineRecords/p1"]) // the sales record stays, without the customer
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

describe("everything that isn't personal stays, without a name (product owner, 28 Dec 2026)", () => {
  const goes = { deletedStatus: true, deletedAt: start }
  const all = (roles = { SME: goes }) => ({
    "users/a": { email: "owner@kopano.test", companyName: "Kopano Test Supplies", companyId: "c1", onboardedBy: "cmf1", roleArray: Object.keys(roles), roles, deletionPending: true, deletionRoles: ["SME"] },
    "universalProfiles/a": { entityOverview: { registeredName: "Kopano Test Supplies (Pty) Ltd", tradingName: "Kopano Test Supplies", province: "Gauteng" }, contactDetails: { primaryContactName: "Naledi Example", email: "owner@kopano.test", phone: "082 555 0101" }, keyClients: [{ companyName: "Example Mining" }] },
    // Read by BIG Insights and My Portfolio
    "bigEvaluations/a": { scores: { bigScore: 71 }, companyName: "Kopano Test Supplies" },
    "cap-table/a": { investors: [{ name: "Thabo Example", amount: 1234567 }, { name: "Example Capital", amount: 50000 }] },
    "loan-repayments/a": { status: "repaid", flags: ["Late payment", "call owner@kopano.test"], lender: "Example Bank" },
    "fundingApplicationsV2/f1": { userId: "a", amountRequested: 1234567, purpose: "Naledi wants a truck", contactName: "Naledi Example", status: "Submitted" },
    "aiSecondaryMatches/f1": { reasons: "Kopano fits" },
    // Not read by them yet
    "financialData/a_pnlManual_2025": { revenue: 1234567 }, "financialData/ab_pnlManual_2025": { revenue: 1 }, "peopleData/a_workforceRegister": { headcount: 14, rows: [{ name: "Staff Example", active: true, hours: 40, manager: "Naledi" }] },
    "financialData/a_dividends/dividendHistory/h1": { amount: 1 }, "milestones/m1": { userId: "a", title: "Ask Naledi Example", status: "in_progress", dueDate: "2026-11-01", taxPin: "ABC123" }, "milestones/m2": { userId: "b", title: "x" },
    "mos/a/actions/x1": { title: "Call Staff Example", priority: "high", cost: 1234 }, "digitalTwinTenants/a": { name: "x" }, "digitalTwinTenants/a/shifts/s1": { people: ["Staff Example"], hours: 8, downtimeReason: "mechanical", reason: "Staff Example was ill" }, "payments/p1": { userId: "a", customerName: "Kopano Test Supplies", amount: 199 }, "digitalTwinTenants/b/shifts/s1": { people: ["y"] },
    // Shared with others
    "investorApplications/d1": { smeId: "a", funderId: "inv1", smeName: "Kopano Test Supplies", funderName: "Example Capital", amount: 900000, notes: "Met Naledi Example of KOPANO TEST SUPPLIES, 082 555 0101", history: [{ text: "Sent to owner@kopano.test" }] },
    "smeCalendarEvents/e1": { smeId: "a", funderId: "inv1", title: "Intro call with Kopano Test Supplies", date: "2026-10-01" }, "smeCalendarEvents/e2": { smeId: "a", createdBy: "a", title: "Board pack" },
    "shared_nda/n1": { smeId: "a", catalystId: "k", smeName: "Kopano Test Supplies" },
    "companies/c1": { name: "Kopano Test Supplies", createdBy: "a", industry: "Mining", members: [{ userId: "a", email: "owner@kopano.test" }, { userId: "b", email: "team@kopano.test" }] },
    "invitations/i1": { companyId: "c1", email: "new@example.test" }, "invitations/i2": { companyId: "c2", email: "other@example.test" },
  })
  const run = async (seedDocs, files = {}) => {
    const db = fakeDb(seedDocs)
    const report = await removeRoles(store(db, files), "a", ["SME"], { now: day31 })
    expect(report.problems).toEqual([])
    return db.docs
  }

  test("what BIG Insights and My Portfolio read stays, without names", async () => {
    const d = await run(all())
    expect(d.get("bigEvaluations/a").scores.bigScore).toBe(71)
    expect(d.get("cap-table/a").investors).toEqual([{ amount: 1000000, name: "Shareholder" }, { amount: 50000, name: "Shareholder" }])
    expect(d.get("loan-repayments/a")).toMatchObject({ status: "repaid", flags: ["Late payment"] })
    expect(d.get("fundingApplicationsV2/f1")).toMatchObject({ userId: "a", amountRequested: 1000000, status: "Submitted", anonymised: true })
    expect(d.get("universalProfiles/a").entityOverview.province).toBe("Gauteng")
  })

  test("what they don't read yet stays too, without anything personal; nobody else's records change", async () => {
    const before = all(); const d = await run(all())
    expect(d.get("financialData/a_pnlManual_2025")).toMatchObject({ revenue: 1000000, anonymised: true })
    expect(d.get("financialData/a_dividends/dividendHistory/h1")).toMatchObject({ amount: 1, anonymised: true })
    expect(d.get("peopleData/a_workforceRegister")).toMatchObject({ headcount: 15, rows: [{ active: true, hours: 40 }] })
    expect(d.get("milestones/m1")).toEqual({ userId: "a", status: "in_progress", dueDate: "2026-11-01", anonymised: true, anonymisedAt: expect.any(String) })
    expect(d.get("mos/a/actions/x1")).toEqual({ priority: "high", cost: 1234, anonymised: true, anonymisedAt: expect.any(String) })
    expect(d.get("digitalTwinTenants/a/shifts/s1")).toEqual({ hours: 8, downtimeReason: "mechanical", anonymised: true, anonymisedAt: expect.any(String) })
    for (const same of ["financialData/ab_pnlManual_2025", "milestones/m2", "digitalTwinTenants/b/shifts/s1", "invitations/i2"]) expect(d.get(same)).toEqual(before[same])
    expect(d.has("invitations/i1")).toBe(false)
  })

  test("payment records stay exactly as they were", async () => {
    expect((await run(all())).get("payments/p1")).toEqual({ userId: "a", customerName: "Kopano Test Supplies", amount: 199 })
  })

  test("other members keep their records, without this member's name, email or phone; their own names stay", async () => {
    const d = await run(all())
    expect(d.get("investorApplications/d1")).toMatchObject({ amount: 900000, funderName: "Example Capital", smeName: "Former member", notes: "Met Former member of Former member, removed", history: [{ text: "Sent to removed" }] })
    expect(d.get("smeCalendarEvents/e1")).toMatchObject({ date: "2026-10-01", title: "Intro call with Former member" })
    expect(d.get("companies/c1")).toMatchObject({ name: "Former member", members: [{ userId: "b", email: "team@kopano.test" }] })
  })

  test("contracts another member holds stay as they are", async () => {
    const files = { "support_termsheets/a": 1, "termsheets/a": 1, "cmfOnboardedFiles/cmf1/cohorts/business/a": 2 }
    const d = await run(all(), files)
    expect(d.get("shared_nda/n1").smeName).toBe("Kopano Test Supplies")
    expect(Object.keys(files).sort()).toEqual(["support_termsheets/a", "termsheets/a"]) // what the CMF uploaded is gone
  })

  test("nothing else names the member", async () => {
    const d = await run(all())
    d.delete("shared_nda/n1"); d.delete("companies/c1"); d.delete("payments/p1")
    expect(JSON.stringify([...d])).not.toMatch(/Kopano|Naledi|Thabo|Staff Example|owner@|082 555/i)
  })

  test("when the funder goes, the SME/NGO's name stays in the deal the funder opened", async () => {
    const db = fakeDb({
      "users/a": { companyName: "Example Capital", roleArray: ["Investor"], roles: { Investor: goes }, deletionRoles: ["Investor"], deletionPending: true },
      "investorApplications/d1": { smeId: "s", funderId: "a", createdBy: "a", smeName: "Kopano Test Supplies", funderName: "Example Capital" },
    })
    await removeRoles(store(db), "a", ["Investor"], { now: day31 })
    expect(db.docs.get("investorApplications/d1")).toMatchObject({ smeName: "Kopano Test Supplies", funderName: "Former member" })
  })

  test("a CMF's profile is saved under its own id, and is cleared too", async () => {
    const db = fakeDb({ "users/a": { roleArray: ["CMF"], roles: { CMF: goes }, deletionRoles: ["CMF"], deletionPending: true }, "cmfProfiles/a_cmf": { entityOverview: { registeredName: "Kopano" } } })
    await removeRoles(store(db), "a", ["CMF"], { now: day31 })
    expect(db.docs.get("cmfProfiles/a_cmf")).toMatchObject({ anonymised: true, entityOverview: { registeredName: "Former member" } })
  })

  test("a failure in other members' records stops before the profile, so the name can still be found next time", async () => {
    const db = fakeDb(all()); const s = store(db)
    const first = await removeRoles({ ...s, update: async () => { throw new Error("offline") } }, "a", ["SME"], { now: day31 })
    expect(first.finished).toBe(false)
    expect(db.docs.get("universalProfiles/a").entityOverview.tradingName).toBe("Kopano Test Supplies")
    expect((await removeRoles(s, "a", ["SME"], { now: day31 })).finished).toBe(true)
    expect(db.docs.get("investorApplications/d1").notes).not.toMatch(/Kopano/i)
  })
})

describe("Remove personal data, pressed by a BIG admin", () => {
  const signIns = () => ({ deleted: [], deleteUser: async function (uid) { this.deleted.push(uid) } })
  test("removes what is due, and the sign-in with the last role", async () => {
    const db = fakeDb(seed()); const auth = signIns()
    const r = await removeNow(db, { auth, bucket: fakeBucket({}), uid: "sme1", now: day31 })
    expect(r).toMatchObject({ finished: true, roles: ["SME"], signInRemoved: true })
    expect(auth.deleted).toEqual(["sme1"])
  })
  test("does nothing before day 30, for an unknown account, or for one that isn't being deleted", async () => {
    const db = fakeDb(seed()); const auth = signIns(); const before = JSON.stringify([...db.docs])
    expect(await removeNow(db, { auth, bucket: fakeBucket({}), uid: "sme1", now: start + 29 * DAY })).toBeNull()
    expect(await removeNow(db, { auth, bucket: fakeBucket({}), uid: "nobody", now: day31 })).toBeNull()
    expect(await removeNow(db, { auth, bucket: fakeBucket({}), uid: "admin1", now: day31 })).toBeNull()
    expect(JSON.stringify([...db.docs])).toBe(before)
    expect(auth.deleted).toEqual([])
  })
})

describe("the trial on a made-up member", () => {
  const trial = require("../../../backend/deletion/trial")
  const parts = () => {
    const files = new Set(); const people = new Set()
    const file = (p) => ({ save: async () => files.add(p), exists: async () => [files.has(p)], delete: async () => { files.delete(p) } })
    return {
      db: fakeDb({ "users/real": { roleArray: ["SME"] }, "universalProfiles/real": { x: 1 } }), files,
      bucket: { file, getFiles: async ({ prefix }) => [[...files].filter((f) => f.startsWith(prefix)).map(file)] },
      auth: {
        createUser: async ({ uid }) => { people.add(uid) }, deleteUser: async (uid) => { people.delete(uid) },
        getUser: async (uid) => { if (!people.has(uid)) throw Object.assign(new Error("no"), { code: "auth/user-not-found" }) },
      },
    }
  }
  test("made, removed, every check passes, then cleared without a trace", async () => {
    const p = parts(); const before = JSON.stringify([...p.db.docs])
    const { uid } = await trial.start(p, "boss")
    expect((await trial.list(p))[0]).toEqual({ uid, removed: false, rows: [] })
    const r = await removeNow(p.db, { auth: p.auth, bucket: p.bucket, uid })
    expect(r).toMatchObject({ finished: true, problems: [], signInRemoved: true })
    const [result] = await trial.list(p)
    expect(result.rows.filter((x) => !x.ok)).toEqual([])
    expect(result.rows.length).toBe(19)
    await trial.clear(p, uid)
    expect(JSON.stringify([...p.db.docs])).toBe(before)
    expect(p.files.size).toBe(0)
  })
  test("the checks do fail when something personal is left", async () => {
    const p = parts(); const { uid } = await trial.start(p, "boss")
    await removeNow(p.db, { auth: p.auth, bucket: p.bucket, uid })
    p.db.docs.set(`mos/${uid}/actions/a1`, { note: "Sipho Trial" })
    expect((await trial.check(p, uid)).rows.filter((x) => !x.ok)).toEqual([{ what: "Growth Suite action", state: "kept", left: ["Sipho Trial"], ok: false }])
  })
  test("it never touches an account that isn't a trial", async () => {
    await expect(trial.clear(parts(), "real")).rejects.toThrow("isn't a trial")
    await expect(trial.check(parts(), "real")).rejects.toThrow("isn't a trial")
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

  test("live: a sign-in that couldn't be deleted is tried again the next night", async () => {
    const db = fakeDb(seed()); const a = auth(); const works = a.deleteUser
    a.deleteUser = async () => { throw new Error("down") }
    expect((await runDeletions(db, { auth: a, bucket, live: true, now: day31 })).signInRemoved).toBe(0)
    a.deleteUser = works
    expect((await runDeletions(db, { auth: a, bucket, live: true, now: day31 + DAY })).signInRemoved).toBe(1)
    expect(a.deleted).toEqual(["sme1"])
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

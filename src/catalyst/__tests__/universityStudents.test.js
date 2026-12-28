/** @jest-environment node */
// Catalyst round step 3 (28 Dec 2026): a university's students, built on the server.
import fs from "fs"
import path from "path"
import { studentRow, furthestApplication, countGroups, universityKey } from "../universityStudents"
const { sourceHash } = require("../../../scripts/build-university-students.cjs")

test("the server's packed copy is up to date", () => {
  const file = fs.readFileSync(path.join(__dirname, "../../../backend/generated/universityStudents.js"), "utf8")
  expect(file.slice(0, 300)).toContain(`source ${sourceHash()}`) // if not: node scripts/build-university-students.cjs
})

const profile = {
  formData: {
    personalOverview: { fullName: "Thabo Test", email: "thabo@example.test", idNumber: "9001015009087", phone: "0820000000" },
    academicOverview: { degree: "Diploma", fieldOfStudy: "Civil Engineering", yearOfStudy: "3rd year" },
    placementPreferences: { track: "academic", learningGoals: "Site supervision" },
  },
}

test("a student's row keeps the agreed fields and nothing private", () => {
  const row = studentRow("s1", profile, [
    { status: "Applied", sponsorName: "Acme", role: "Intern" },
    { status: "Contract Signed", sponsorName: "Kopano Test Supplies", role: "Site intern", startDate: "2027-02-01", endDate: "2027-07-31" },
  ])
  expect(row).toMatchObject({ name: "Thabo Test", email: "thabo@example.test", qualification: "Diploma", field: "Civil Engineering", year: "3rd year", track: "Work-integrated learning", learningGoals: "Site supervision", stage: "placed", group: "placed", host: "Kopano Test Supplies", startDate: "2027-02-01", endDate: "2027-07-31" })
  expect(JSON.stringify(row)).not.toMatch(/9001015009087|0820000000/)
})

test("no applications yet: looking, not applied", () => {
  expect(studentRow("s2", profile, [])).toMatchObject({ stage: "none", stageLabel: "Not applied yet", group: "looking", host: "" })
})

test("the furthest application counts, and a declined one counts least", () => {
  expect(furthestApplication([{ status: "Declined" }, { status: "Shortlisted" }]).status).toBe("Shortlisted")
  expect(furthestApplication([])).toBeNull()
})

test("tiles count every student once", () => {
  expect(countGroups([{ group: "looking" }, { group: "placed" }, { group: "placed" }])).toEqual({ looking: 1, interviewing: 0, placed: 2, finished: 0 })
})

test("one key per university name a student types", () => {
  expect(universityKey(" University of  Mars & Co ")).toBe(universityKey("university of mars and co"))
})

// The routes, with a small stand-in for the Admin SDK.
function fakeDb(seed) {
  const docs = new Map(Object.entries(seed))
  let n = 0
  const ref = (p) => ({ path: p, id: p.split("/").pop(), get: async () => snap(p), set: async (d) => { docs.set(p, { ...d }) }, update: async (c) => { docs.set(p, { ...docs.get(p), ...c }) } })
  const snap = (p) => ({ id: p.split("/").pop(), exists: docs.has(p), data: () => docs.get(p), get: (f) => docs.get(p)?.[f] })
  const query = (col, filters = []) => ({
    where: (f, op, v) => query(col, [...filters, [f, op, v]]),
    doc: (id = `auto${++n}`) => ref(`${col}/${id}`),
    get: async () => ({ docs: [...docs.keys()].filter((p) => p.startsWith(`${col}/`) && !p.slice(col.length + 1).includes("/")).map(snap).filter((s) => filters.every(([f, op, v]) => {
      const x = s.data()[f]
      return op === "==" ? x === v : op === "in" ? v.includes(x) : op === "array-contains" ? (x || []).includes(v) : (x || []).some((y) => v.includes(y))
    })) }),
  })
  return {
    docs, collection: (c) => query(c), doc: (p) => ref(p),
    batch: () => { const ops = []; return { set: (r, d) => ops.push(() => r.set(d)), commit: async () => { for (const o of ops) await o() } } },
    runTransaction: async (fn) => fn({ get: (r) => r.get(), set: (r, d) => r.set(d), update: (r, c) => r.update(c) }),
  }
}

jest.mock("../../../backend/middleware/gates", () => ({ requireUser: (req, res, next) => next() }))
let mockDb
jest.mock("../../../backend/services/firebaseSettings", () => ({ connectFirebase: () => ({ firestore: () => mockDb }), projectName: () => "test" }))
const router = require("../../../backend/routes/university")

/** Runs one request through the router with plain objects, without opening a port. */
function call(method, url, uid, body) {
  return new Promise((resolve, reject) => {
    const req = { method, url, originalUrl: url, path: url, headers: { "content-type": "application/json" }, body, query: {} }
    const res = {
      statusCode: 200,
      status(c) { this.statusCode = c; return this },
      json(b) { resolve({ status: this.statusCode, ...b }) },
      setHeader() {}, getHeader() {},
    }
    req.user = { uid }
    router.handle(req, res, (err) => (err ? reject(err) : reject(new Error(`no route for ${method} ${url}`))))
  })
}

const seed = () => ({
  "users/uni1": { catalystTypes: ["university"], companyName: "Sandton University" },
  "catalystProfiles/uni2": { catalystTypes: ["university", "incubator"], formData: { entityOverview: { tradingName: "Rosebank College" } } },
  "users/acc1": { catalystTypes: ["accelerator"] },
  "users/admin1": { roleArray: ["Admin"] },
  "users/s1": { roleArray: ["Intern"] },
  "internProfiles/s1": profile,
  "internshipApplications/a1": { applicantId: "s1", status: "Contract Signed", sponsorName: "Kopano Test Supplies" },
  "users/s2": { roleArray: ["Intern"] },
  "internProfiles/s2": profile,
})

describe("the university routes", () => {
  beforeEach(() => { mockDb = fakeDb(seed()) })

  test("the list holds only universities, from sign-up or the profile", async () => {
    const r = await call("GET", "/list", "s1")
    expect(r.universities.map((u) => u.name)).toEqual(["Rosebank College", "Sandton University"])
  })

  test("a university sees only students who ticked to share with it", async () => {
    await call("POST", "/link", "s1", { universityId: "uni1", share: true })
    await call("POST", "/link", "s2", { universityId: "uni1", share: false })
    const r = await call("GET", "/students", "uni1")
    expect(r.students.map((s) => s.id)).toEqual(["s1"])
    expect(r.students[0]).toMatchObject({ host: "Kopano Test Supplies", group: "placed" })
    expect((await call("GET", "/students", "uni2")).students).toEqual([])
  })

  test("unticking stops sharing at once", async () => {
    await call("POST", "/link", "s1", { universityId: "uni1", share: true })
    await call("POST", "/link", "s1", { universityId: "uni1", share: false })
    expect((await call("GET", "/students", "uni1")).students).toEqual([])
  })

  test("only a university can see students, and only interns can link", async () => {
    expect((await call("GET", "/students", "acc1")).status).toBe(403)
    expect((await call("POST", "/link", "acc1", { universityId: "uni1", share: true })).status).toBe(403)
    expect((await call("POST", "/link", "s1", { universityId: "acc1", share: true })).status).toBe(400)
  })

  test("a university not on BIG: BIG admins are told once, later students are counted", async () => {
    await call("POST", "/link", "s1", { otherName: "University of Mars" })
    await call("POST", "/link", "s2", { otherName: "university of mars" })
    const told = [...mockDb.docs.values()].filter((d) => d.kind === "university-request")
    expect(told).toHaveLength(1)
    expect(told[0]).toMatchObject({ to: "admin1", from: "system" })
    expect(mockDb.docs.get(`universityRequests/${universityKey("University of Mars")}`).students).toBe(2)
    expect(mockDb.docs.get("universityLinks/s1")).toMatchObject({ otherName: "University of Mars", share: false })
  })
})

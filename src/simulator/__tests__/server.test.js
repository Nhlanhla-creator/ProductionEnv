/** @jest-environment node */
const express = require("express")
const { makeRouter, onTestProject } = require("../../../backend/routes/simulator")

const RUN = "0123456789ab"
function fakeServer(records = {}) {
  const store = new Map(Object.entries(records))
  const made = []
  const ref = (name, id) => ({ path: `${name}/${id}`, id, get: async () => shot(name, id), set: async (d) => { store.set(`${name}/${id}`, d) }, delete: async () => { store.delete(`${name}/${id}`) } })
  const shot = (name, id) => { const d = store.get(`${name}/${id}`); return { id, exists: !!d, data: () => d, get: (k) => d?.[k], ref: ref(name, id) } }
  const list = (name, ok = () => true) => ({ docs: [...store.keys()].filter((p) => p.startsWith(`${name}/`) && ok(store.get(p))).map((p) => shot(name, p.split("/")[1])) })
  const db = {
    collection: (name) => ({ doc: (id) => ref(name, id), get: async () => list(name), where: (f, op, values) => ({ get: async () => list(name, (d) => values.includes(d[f])) }) }),
    batch: () => { const w = []; return { delete: (r) => w.push(r), commit: async () => w.forEach((r) => store.delete(r.path)) } },
  }
  const auth = { createCustomToken: async (uid) => { made.push(uid); return `token-for-${uid}` }, deleteUsers: async () => ({ errors: [] }) }
  return { store, made, connection: () => ({ db, auth }) }
}
async function ask(fake, path, { user = "boss", body, allowed = () => true, settingProblems = () => [] } = {}) {
  const app = express()
  app.use(express.json(), (req, res, next) => { req.user = { uid: user }; next() }, makeRouter({ connection: fake.connection, allowed, settingProblems }))
  const server = await new Promise((r) => { const s = app.listen(0, "127.0.0.1", () => r(s)) })
  try {
    const http = require("http")
    return await new Promise((resolve, reject) => {
      const req = http.request({ host: "127.0.0.1", port: server.address().port, path, method: body ? "POST" : "GET", headers: { "Content-Type": "application/json" } }, (res) => {
        let text = ""; res.on("data", (c) => { text += c }); res.on("end", () => resolve({ status: res.statusCode, body: JSON.parse(text) }))
      })
      req.on("error", reject); if (body) req.write(JSON.stringify(body)); req.end()
    })
  } finally { await new Promise((r) => { server.close(r) }) }
}
const ADMIN = { "users/boss": { roleArray: ["Admin"] } }

test("it runs on the test project only, with the test project's own service account", () => {
  const env = (p, a) => ({ FIREBASE_PROJECT_ID: p, FIREBASE_CLIENT_EMAIL: a })
  expect(onTestProject(env("tuts-7ea8c", "x@tuts-7ea8c.iam.gserviceaccount.com"))).toBe(true)
  expect(onTestProject(env("production-environment-cf7da", "x@production-environment-cf7da.iam.gserviceaccount.com"))).toBe(false)
  expect(onTestProject(env("tuts-7ea8c", "x@production-environment-cf7da.iam.gserviceaccount.com"))).toBe(false)
  expect(onTestProject({})).toBe(false)
})

test("off the test project, and for anyone who isn't an admin, nothing is made", async () => {
  const live = fakeServer(ADMIN)
  expect(await ask(live, "/start", { body: {}, allowed: () => false })).toMatchObject({ status: 403, body: { code: "test_site_only" } })
  const sme = fakeServer({ "users/sme": { role: "SMSE", roleArray: ["SMSE"] } })
  expect(await ask(sme, "/start", { user: "sme", body: {} })).toMatchObject({ status: 403, body: { code: "admins_only" } })
  expect([...live.made, ...sme.made]).toEqual([])
})

test("sign-ins are made only for new made-up members, whatever the caller sends", async () => {
  const fake = fakeServer(ADMIN)
  const { body } = await ask(fake, "/start", { body: { uid: "boss", run: "x", people: { host: "boss" } } })
  expect(Object.keys(body.people)).toEqual(["host", "intern", "stranger"])
  fake.made.forEach((uid) => expect(uid).toMatch(/^sim-[a-f0-9]{12}-(host|intern|stranger)$/))
  expect(JSON.stringify([...fake.store])).not.toMatch(/"role":"Admin".*simulated/)
})

test("cleaning up removes that run's records and leaves everyone else's", async () => {
  const [host, intern] = [`sim-${RUN}-host`, `sim-${RUN}-intern`]
  const fake = fakeServer({ ...ADMIN, [`simulatorRuns/${RUN}`]: { by: "boss", at: new Date().toISOString() },
    [`users/${host}`]: {}, [`internProfiles/${intern}`]: {}, [`internSummaries/${intern}`]: {}, "internApplicationsV2/a": { userId: host },
    "internshipApplications/b": { sponsorId: host, applicantId: intern }, "internCalendarEvents/c": { sponsorId: host, internId: intern }, "messages/d": { to: host, from: intern },
    "users/lerato": {}, "internProfiles/lerato": {}, "messages/real": { to: "lerato", from: "someone" }, "internshipApplications/real": { sponsorId: "someone", applicantId: "lerato" } })
  expect(await ask(fake, "/finish", { body: { run: RUN } })).toMatchObject({ status: 200, body: { removed: 1 } })
  expect([...fake.store.keys()].sort()).toEqual(["internProfiles/lerato", "internshipApplications/real", "messages/real", "users/boss", "users/lerato"])
})

test("another admin's run in progress is left alone, and a run id must look like one", async () => {
  const fake = fakeServer({ ...ADMIN, [`simulatorRuns/${RUN}`]: { by: "other", at: new Date().toISOString() }, "simulatorRuns/aaaaaaaaaaaa": { by: "other", at: "2026-01-01T00:00:00.000Z" } })
  expect((await ask(fake, "/finish", { body: { run: RUN } })).status).toBe(403)
  expect((await ask(fake, "/finish", { body: { run: "../users" } })).status).toBe(400)
  expect((await ask(fake, "/clear", { body: {} })).body.removed).toBe(1)
  expect(fake.store.has(`simulatorRuns/${RUN}`)).toBe(true)
})

test("a wrong setting is named, and nothing is made", async () => {
  const fake = fakeServer(ADMIN)
  const answer = await ask(fake, "/start", { body: {}, settingProblems: () => [{ setting: "FIREBASE_CLIENT_EMAIL", problem: "is missing" }] })
  expect(answer).toMatchObject({ status: 503, body: { code: "simulator_off", problems: ["FIREBASE_CLIENT_EMAIL is missing."] } })
  expect(fake.made).toEqual([])
})

test("when Google refuses the key, the page says so in plain words", async () => {
  const fake = { connection: () => ({ db: { collection: () => ({ doc: () => ({ get: async () => { throw new Error("16 UNAUTHENTICATED: secret-detail") } }) }) } }) }
  const { status, body } = await ask(fake, "/status")
  expect([status, body.code]).toEqual([503, "simulator_off"])
  expect(body.error).toMatch(/didn't accept the key/)
  expect(JSON.stringify(body)).not.toContain("secret-detail")
})

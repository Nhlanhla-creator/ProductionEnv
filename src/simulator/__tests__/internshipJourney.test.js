import { all, loosen, reset, seed } from "../testing/fakeFirestore"
import { INTERNSHIP } from "../journeys/internship"
import { FAIL, firstFrom, PASS, refused, runJourney, SKIPPED } from "../run"

jest.mock("firebase/firestore", () => ({ __esModule: true, ...require("../testing/fakeFirestore") }))
jest.mock("firebase/storage", () => ({ __esModule: true }))
jest.mock("firebase/auth", () => ({ __esModule: true }))
jest.mock("../../firebaseConfig", () => ({ __esModule: true, auth: { currentUser: { uid: "the-admin", email: "admin@example.com" } }, db: { uid: "the-admin" } }))

const members = () => Object.fromEntries(["host", "intern", "stranger"].map((who) => { const uid = `sim-0123456789ab-${who}`; seed(`users/${uid}`, {}); return [who, { uid, db: { uid } }] }))
const states = (results) => Object.fromEntries(results.map((r) => [r.id, r.state]))
beforeEach(() => { reset(); loosen.on = null })

test("every step of the internship journey passes, signed in as the member who does it", async () => {
  const results = await runJourney(INTERNSHIP.steps, members())
  expect(results.filter((r) => r.state !== PASS)).toEqual([])
  expect(results).toHaveLength(INTERNSHIP.steps.length)
})

test("nothing is written that the clean-up doesn't cover, and the admin's own email is never used", async () => {
  await runJourney(INTERNSHIP.steps, members())
  const covered = [...new Set(all().map((p) => p.split("/")[0]))].sort()
  expect(covered).toEqual(["internApplicationsV2", "internCalendarEvents", "internProfiles", "internSummaries", "internshipApplications", "messages", "users"])
  const { getDocs, collection, query, where } = require("../testing/fakeFirestore")
  const host = members().host
  const mail = await getDocs(query(collection(host.db, "messages"), where("to", "==", host.uid)))
  expect(mail.docs.filter((d) => d.data().type === "inbox")).toHaveLength(2)
  expect(JSON.stringify(mail.docs.map((d) => d.data()))).not.toContain("admin@example.com")
})

test("if a stranger could open an interview, that step fails and the rest still runs", async () => {
  loosen.on = "internCalendarEvents:read"
  const s = states(await runJourney(INTERNSHIP.steps, members()))
  expect(s.stranger).toBe(FAIL)
  expect(s.declined).toBe(PASS)
})

test("if an intern could change what the host proposed, that step fails", async () => {
  loosen.on = "internCalendarEvents:write"
  expect(states(await runJourney(INTERNSHIP.steps, members())).tamper).toBe(FAIL)
})

test("a broken step stops the ones that need it and says so", async () => {
  const steps = [{ id: "a", run: async () => { throw Object.assign(new Error("x"), { code: "permission-denied" }) } }, { id: "b", run: async () => {} }]
  const results = await runJourney(steps, {})
  expect(results.map((r) => r.state)).toEqual([FAIL, SKIPPED])
  expect(results[0].detail).toMatch(/should allow it/)
})

test("a refusal counts only when the rules refused, not when something else broke", async () => {
  await expect(refused(async () => { throw new Error("offline") }, "Opening")).rejects.toThrow(/expected a refusal/)
  await expect(refused(async () => {}, "Opening")).rejects.toThrow(/shouldn't be/)
})

test("waiting for something that never comes gives a plain reason", async () => {
  await expect(firstFrom((cb) => { cb([]); return () => {} }, (l) => l.length > 0, "Nothing came.", 20)).rejects.toThrow("Nothing came.")
})

/** @jest-environment node */
import fs from "fs"
import path from "path"
import { scoreCompany } from "../score-engine"
const { mayScore, saveScore } = require("../../../../backend/score/saveScore")
const packed = require("../../../../backend/generated/scoreEngine")
const { sourceHash } = require("../../../../scripts/build-score-engine.cjs")

/** Just enough of Firestore: documents by path, equality queries, transactions. */
const fakeDb = (docs, { failOn } = {}) => {
  const snap = (p) => { if (failOn && p.startsWith(failOn)) throw new Error("read refused"); return { id: p.split("/").pop(), exists: p in docs, data: () => docs[p], get: (k) => docs[p]?.[k] } }
  const ref = (p) => ({ path: p, get: async () => snap(p), collection: (c) => col(`${p}/${c}`) })
  const list = (p, test) => { const found = Object.keys(docs).filter((k) => k.startsWith(`${p}/`) && !k.slice(p.length + 1).includes("/")).filter((k) => test(docs[k])).map(snap); return { empty: !found.length, docs: found } }
  const col = (p) => ({ doc: (id) => ref(`${p}/${id}`), get: async () => list(p, () => true), where: (f, _op, v) => ({ get: async () => list(p, (d) => d[f] === v) }) })
  return {
    docs, collection: col,
    runTransaction: (fn) => fn({ get: (r) => r.get(), set: (r, v) => { docs[r.path] = { ...docs[r.path], ...v } }, update: (r, v) => { docs[r.path] = { ...docs[r.path], ...v } } }),
  }
}
const profile = {
  entityOverview: { registeredName: "Test Co", operationStage: "Mature", economicSectors: ["Mining"], yearsInOperation: 9 },
  ownershipManagement: { directors: [{ name: "A B", position: "CEO", execType: "Executive" }], shareholders: [{ name: "A B", shareholding: 100 }], executives: [] },
}
const rich = () => ({
  "universalProfiles/u1": profile,
  "aiEvaluations/x": { userId: "u1", evaluation: { score: 80, content: "A full plan." } },
  "aiEvaluations/y": { userId: "someone-else", evaluation: { score: 10, content: "Not theirs." } },
  "aiFinancialEvaluations/u1": { evaluation: { overallScore: 70, resilienceScore: 60, breakdown: {} } },
  "users/u1/solvencyScores/2025": { rawMetrics: { nav: 20, equityRatio: 45, debtToEquity: 1.2 } },
  "userCVData/u1/cvs/c1": { name: "A B" },
})
const now = new Date("2026-12-22T10:00:00Z")

test("the packed copy is up to date with the scoring", () => {
  const file = fs.readFileSync(path.join(__dirname, "../../../../backend/generated/scoreEngine.js"), "utf8")
  expect(file.slice(0, 300)).toContain(`source ${sourceHash()}`) // if not: node scripts/build-score-engine.cjs
  expect(packed.scoreCompany({ profile })).toEqual(scoreCompany({ profile }))
})

test("saves the score worked out from the company's own records", async () => {
  const db = fakeDb(rich())
  const r = await saveScore(db, "u1", now)
  const want = scoreCompany({ profile, cvs: [{ id: "c1", name: "A B" }], businessPlan: db.docs["aiEvaluations/x"], financialStatements: db.docs["aiFinancialEvaluations/u1"], solvencyMetrics: { nav: 20, equityRatio: 45, debtToEquity: 1.2 } })
  expect(r).toMatchObject({ saved: true, bigScore: want.bigScore, scores: want.scores })
  const saved = db.docs["bigEvaluations/u1"]
  expect(saved.scores).toMatchObject({ ...want.scores, governanceLeadership: want.scores.leadership, bigScore: want.bigScore })
  expect(saved).toMatchObject({ savedBy: "server", stage: "mature", gateCap: want.gateCap })
  expect(saved.scoreHistory).toHaveLength(1)
  expect(db.docs["universalProfiles/u1"].bigScore).toBe(want.bigScore)
})

test("same records again: nothing is written and no history is added", async () => {
  const db = fakeDb(rich())
  await saveScore(db, "u1", now)
  const before = JSON.stringify(db.docs)
  expect((await saveScore(db, "u1", new Date("2026-12-23"))).saved).toBe(false)
  expect(JSON.stringify(db.docs)).toBe(before)
})

test("a drop is added to the history that was there, which stays at 24", async () => {
  const old = Array.from({ length: 24 }, (_, i) => ({ score: 60 + i, timestamp: "2026-01-01" }))
  const db = fakeDb({ ...rich(), "bigEvaluations/u1": { createdAt: "first", scoreHistory: old, scores: { bigScore: 83 } } })
  const { bigScore } = await saveScore(db, "u1", now)
  const h = db.docs["bigEvaluations/u1"].scoreHistory
  expect(h).toHaveLength(24)
  expect(h[22].score).toBe(83)
  expect(h[23].score).toBe(bigScore)
  expect(db.docs["bigEvaluations/u1"].createdAt).toBe("first")
})

test("a record that can't be read stops the save", async () => {
  const db = fakeDb(rich(), { failOn: "aiFinancialEvaluations" })
  await expect(saveScore(db, "u1", now)).rejects.toThrow("read refused")
  expect(db.docs["bigEvaluations/u1"]).toBeUndefined()
})

test("a score written into the profile by hand is replaced by the real one", async () => {
  const db = fakeDb({ ...rich(), "universalProfiles/u1": { ...profile, bigScore: 99, scores: { bigScore: 99 } } })
  const { bigScore } = await saveScore(db, "u1", now)
  expect(bigScore).toBeLessThan(99)
  expect(db.docs["universalProfiles/u1"].bigScore).toBe(bigScore)
})

test("only your own company", async () => {
  const db = fakeDb({ "users/m1": { companyId: "c1" }, "companies/c1": { createdBy: "u1" }, "users/x": {} })
  expect(await mayScore(db, "u1", "u1")).toBe(true)
  expect(await mayScore(db, "m1", "u1")).toBe(true)
  expect(await mayScore(db, "x", "u1")).toBe(false)
  expect(await mayScore(db, "m1", "u2")).toBe(false)
  expect(await mayScore(db, "stranger", "u1")).toBe(false)
})

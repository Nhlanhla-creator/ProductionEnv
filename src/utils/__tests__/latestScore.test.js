import { newestScores, readLatestScore, rememberLatestScore } from "../latestScore"
import { adjustedBigScore, bigWeightsFor } from "../../funding/models/adjustedScore"

const scores = { compliance: 11, legitimacy: 37, leadership: 22, operational: 1, fundability: 13 }
beforeEach(() => localStorage.clear())

test("the newer of the two is used", () => {
  rememberLatestScore("u1", { scores, stage: "mature", gateCap: 40 })
  const latest = readLatestScore("u1")
  expect(newestScores(latest, { scores: { compliance: 50, lastUpdated: "2026-10-01T00:00:00Z" } }).scores).toEqual(scores)
  expect(newestScores(latest, { scores: { compliance: 50, lastUpdated: "2999-01-01T00:00:00Z" } }).scores.compliance).toBe(50)
  expect(newestScores(null, null).scores).toEqual({})
})
test("kept per person, and broken data is ignored", () => {
  rememberLatestScore("u1", { scores, stage: "mature" })
  expect(readLatestScore("u2")).toBeNull()
  localStorage.setItem("big:latest-score:u3", "{nope")
  expect(readLatestScore("u3")).toBeNull()
})
test("Funding works out the same BIG Score as My BIG Score (15)", () => {
  const s = { compliance: 11, legitimacy: 37, governanceLeadership: 22, operational: 1, capitalAppeal: 13 }
  expect(Math.round(adjustedBigScore({ scores: s, stage: "mature", gateCap: 40, funderWeights: bigWeightsFor("mature") }).bigScore)).toBe(15)
})

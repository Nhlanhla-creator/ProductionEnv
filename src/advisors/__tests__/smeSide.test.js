/** What the SME/NGO sees (23 Dec 2026): five stages, one badge, plain words. */
jest.mock("../../firebaseConfig", () => ({ db: {}, storage: {}, auth: {} }))
import { NOT_ASKED, SME_STAGES, ADVISOR_STAGES, readable, smeStageLabel, smeStageOf, stageOf, verifiedByBig } from "../advisorModel"
import { advisorFacts } from "../../smses/MyAdvisorMatches/AdvisorDetailsModal"

test("both sides use the same five stages, and a match not asked yet is outside them", () => {
  expect(SME_STAGES.map((s) => [s.id, s.label])).toEqual(ADVISOR_STAGES.map((s) => [s.id, s.label]))
  ;["", undefined, "New Match", "Viewed", "Shortlisted"].forEach((s) => expect(smeStageOf(s)).toBe(NOT_ASKED))
  ;["Contacted", "Under Review", "Interviewing", "Accepted", "Engaged/Placed", "Declined", "Closed"].forEach((s) => expect(smeStageOf(s)).toBe(stageOf(s)))
  expect(smeStageLabel(NOT_ASKED)).toBe("Not asked yet")
})

test("only BIG's approval earns the badge", () => {
  expect(verifiedByBig({ bigApproval: { status: "approved" } })).toBe(true)
  expect(verifiedByBig({ bigApproval: { status: "rejected" }, completedSections: { a: true } })).toBe(false)
  expect(verifiedByBig(undefined)).toBe(false)
})

test("stored values read as plain words and empty facts are left out", () => {
  expect(["5_to_10", "less_than_5", "10_plus", "gauteng", "marketing-strategist"].map(readable)).toEqual(["5 to 10", "under 5", "10+", "Gauteng", "Marketing strategist"])
  expect(advisorFacts({ selectionCriteria: { timeCommitment: "less_than_5" } })).toEqual([["Time available", "under 5 hours a month"]])
})

import { act, render } from "@testing-library/react"
import { onSnapshot } from "firebase/firestore"
import { cachedCallable } from "../../../ai/aiCache"
import { buildLegitimacyAssessment } from "../legitimacy-scoring"
import { LegitimacyScoreCard } from "../legitimacy-score-card"

jest.mock("../../../firebaseConfig", () => ({ auth: { currentUser: { uid: "u1" } }, db: {} }))
jest.mock("firebase/firestore", () => ({
  doc: (_db, c, id) => ({ c, id }), onSnapshot: jest.fn(), getDoc: jest.fn(), setDoc: jest.fn(),
  updateDoc: jest.fn(), deleteField: jest.fn(), collection: jest.fn(),
}))
jest.mock("../../../ai/aiCache", () => ({ cachedCallable: jest.fn() }))
jest.mock("../analysis-failure-log", () => ({ logAnalysisFailure: jest.fn() }))
jest.mock("../ScoreExplorer", () => () => null)
jest.mock("../legitimacy-scoring", () => ({
  __esModule: true, ...jest.requireActual("../legitimacy-scoring"), buildLegitimacyAssessment: jest.fn(),
  buildBallotPrompt: () => "p", parseBallot: () => [{ key: "about", verdict: "weak" }],
}))

const item = { key: "about", label: "About", fingerprint: "f1", judge: true, present: true, state: "pending", evidence: "x" }
const assess = (checked) => {
  const real = jest.requireActual("../legitimacy-scoring").buildLegitimacyAssessment({}, {})
  return { ...real, totalScore: checked ? 34 : 42, allItems: [checked ? { ...item, state: "weak" } : item], unverified: checked ? [] : [item] }
}
let listeners
const setUp = () => {
  listeners = {}
  jest.spyOn(console, "error").mockImplementation(() => {})
  const fs = require("firebase/firestore")
  fs.getDoc.mockResolvedValue({ exists: () => false }); fs.setDoc.mockResolvedValue()
  onSnapshot.mockImplementation((ref, cb) => { listeners[ref.c] = cb; return () => {} })
  buildLegitimacyAssessment.mockImplementation((_d, v) => assess(!!v?.f1))
}
const show = (fn) => render(<LegitimacyScoreCard styles={{}} profileData={{ a: 1 }} userId="u1" onScoreUpdate={fn} />)
const verdictsArrive = (verdicts) => act(async () => { listeners.legitimacyVerdicts({ exists: () => true, data: () => ({ verdicts }) }) })

test("the unchecked 42 is not passed on; the checked 34 is", async () => {
  setUp()
  let answer
  cachedCallable.mockReturnValue(new Promise((r) => { answer = r }))
  const told = jest.fn()
  show(told)
  expect(told).not.toHaveBeenCalled()
  await verdictsArrive({})
  expect(told).not.toHaveBeenCalled()
  await act(async () => { answer({ data: { content: "ok" } }) })
  expect(told).toHaveBeenLastCalledWith(34)
})
test("verdicts already saved: passed on at once, with no new check", async () => {
  setUp(); cachedCallable.mockClear()
  const told = jest.fn()
  show(told)
  await verdictsArrive({ f1: { verdict: "weak" } })
  expect(told.mock.calls).toEqual([[34]])
  expect(cachedCallable).not.toHaveBeenCalled()
})
test("a failed check still passes on a score", async () => {
  setUp()
  cachedCallable.mockRejectedValue(new Error("down"))
  const told = jest.fn()
  show(told)
  await verdictsArrive({})
  expect(told).toHaveBeenLastCalledWith(42)
})

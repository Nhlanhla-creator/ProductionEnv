import { hasTooLittleToJudge } from "../missingInfo"

const none = { institution: "Not specified", degree: "Not specified", field: "Not specified", role: "Not specified", status: "Matched" }

test("an intern with studies or skills shows, whatever else is missing", () => {
  expect(hasTooLittleToJudge({ ...none, field: "Environmental Science", sponsorName: "Not specified", bigScore: 0 })).toBe(false)
  expect(hasTooLittleToJudge({ ...none, role: "GIS" })).toBe(false)
})

test("an intern with no studies and no skills is left out", () => {
  expect(hasTooLittleToJudge(none)).toBe(true)
  expect(hasTooLittleToJudge({ status: "Matched" })).toBe(true)
})

test("someone who applied, or was already contacted, always shows", () => {
  expect(hasTooLittleToJudge({ ...none, applicationId: "a1" })).toBe(false)
  expect(hasTooLittleToJudge({ ...none, status: "Contacted/Interview" })).toBe(false)
})

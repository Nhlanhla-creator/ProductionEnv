import { applicantFacts } from "../applicantFacts"
import { summaryAsProfile } from "../../../Interns/sharing/sharing"

const card = summaryAsProfile({ displayName: "Test I.", provinces: ["Gauteng"], cities: ["Pretoria"], institution: "Test University", degree: "BSc", fieldOfStudy: "Environmental Science", bigInternScore: 64 })

test("a shortlisted intern shows the studies, location and score on their card", () => {
  expect(applicantFacts({ status: "Shortlisted" }, card)).toEqual({ location: "Gauteng", institution: "Test University", degree: "BSc", field: "Environmental Science", bigScore: 64 })
})

test("what the application says about studies and score wins; the internship's location doesn't", () => {
  const f = applicantFacts({ degree: "BSc Honours", field: "Not specified", bigInternScore: 70, location: "Cape Town" }, card)
  expect([f.degree, f.field, f.bigScore, f.location]).toEqual(["BSc Honours", "Environmental Science", 70, "Gauteng"])
})

test("nothing known says Not specified", () => {
  expect(applicantFacts({}, { formData: {} })).toEqual({ location: "Not specified", institution: "Not specified", degree: "Not specified", field: "Not specified", bigScore: 0 })
})

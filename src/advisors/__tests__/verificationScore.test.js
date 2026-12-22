import { QUESTIONNAIRE, VERIFIED_AT, questionnaireStatus, verificationScore } from "../advisorModel"

const allSections = { personalProfessionalOverview: true, contactDetails: true, selectionCriteria: true, professionalCredentials: true, declarationConsent: true }
const fullAnswers = Object.fromEntries(QUESTIONNAIRE.map((s) => [s.id, Object.fromEntries(s.fields.map((f) => [f.id, f.type === "checkbox" ? true : f.options ? f.options[0] : "x"]))]))

test("an empty profile scores nothing", () => {
  const v = verificationScore({})
  expect(v.score).toBe(0)
  expect(v.verified).toBe(false)
  expect(v.toVerified).toBe(VERIFIED_AT)
})

test("documents on file wait for BIG and earn nothing until checked", () => {
  const profile = { formData: { requiredDocuments: { idPassport: [{ url: "u" }], cvResume: [{ url: "c" }] } } }
  const docs = verificationScore(profile).parts.find((p) => p.id === "documents")
  expect(docs.points).toBe(0)
  expect(docs.items.map((d) => d.state)).toEqual(["waiting", "waiting", "missing"])
  const checked = verificationScore({ ...profile, bigChecks: { idPassport: { status: "checked" } } }).parts.find((p) => p.id === "documents")
  expect(checked.points).toBe(15)
  // A check with no file behind it does not count.
  expect(verificationScore({ bigChecks: { cvResume: { status: "checked" } } }).score).toBe(0)
})

test("questionnaire sections count only when complete, including a conflict explained", () => {
  expect(questionnaireStatus({}).points).toBe(0)
  expect(questionnaireStatus(fullAnswers).points).toBe(25)
  const withConflict = { ...fullAnswers, ethics: { ...fullAnswers.ethics, conflicts: "Yes", conflictDetail: "" } }
  expect(questionnaireStatus(withConflict).sections.find((s) => s.id === "ethics").done).toBe(false)
  const noCode = { ...fullAnswers, ethics: { ...fullAnswers.ethics, codeOfConduct: false } }
  expect(questionnaireStatus(noCode).points).toBe(20)
})

test("references need a name, relationship and a way to reach them; track record counts engagements", () => {
  const profile = { references: [{ name: "A", relationship: "Former client", email: "a@x.co" }, { name: "B", relationship: "" }] }
  const rows = [{ status: "Engaged/Placed" }, { status: "Closed", statusHistory: [{ status: "Engaged/Placed" }] }, { status: "Declined" }, { status: "Engaged/Placed" }]
  const refs = verificationScore(profile, rows).parts.find((p) => p.id === "references")
  expect(refs.refs).toBe(1)
  expect(refs.engagements).toBe(3)
  expect(refs.points).toBe(5 + 10)
})

test("a full profile without BIG checks stops short of Verified; checks take it over", () => {
  const base = { completedSections: allSections, questionnaire: fullAnswers, references: [{ name: "A", relationship: "r", phone: "1" }, { name: "B", relationship: "r", email: "b" }], formData: { requiredDocuments: { idPassport: ["u"], cvResume: ["u"], certifications: ["u"] } } }
  const rows = [{ status: "Engaged/Placed" }, { status: "Engaged/Placed" }]
  expect(verificationScore(base, rows).score).toBe(70)
  expect(verificationScore(base, rows).verified).toBe(false)
  const checked = { ...base, bigChecks: { idPassport: { status: "checked" }, cvResume: { status: "checked" }, certifications: { status: "checked" } } }
  expect(verificationScore(checked, rows).score).toBe(100)
  expect(verificationScore(checked, rows).verified).toBe(true)
})

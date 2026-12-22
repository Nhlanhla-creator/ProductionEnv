import { QUESTIONNAIRE, VERIFIED_AT, aiCheckRecord, approvalState, documentState, questionnaireStatus, verificationScore } from "../advisorModel"

const allSections = { personalProfessionalOverview: true, contactDetails: true, selectionCriteria: true, professionalCredentials: true, declarationConsent: true }
const fullAnswers = Object.fromEntries(QUESTIONNAIRE.map((s) => [s.id, Object.fromEntries(s.fields.map((f) => [f.id, f.type === "checkbox" ? true : f.options ? f.options[0] : "x"]))]))

test("an empty profile scores nothing", () => {
  const v = verificationScore({})
  expect(v.score).toBe(0)
  expect(v.verified).toBe(false)
  expect(v.toVerified).toBe(VERIFIED_AT)
})

test("a document counts once the AI check passed on that file, or BIG checked it", () => {
  const profile = { formData: { requiredDocuments: { idPassport: ["id-v1"], cvResume: [{ url: "cv" }] } } }
  const docs = (p) => verificationScore(p).parts.find((x) => x.id === "documents")
  expect(docs(profile).points).toBe(0)
  expect(docs(profile).items.map((d) => d.state)).toEqual(["waiting", "waiting", "missing"])
  const ai = { ...profile, aiChecks: { idPassport: { passed: true, fileUrl: "id-v1" }, cvResume: { passed: false, fileUrl: "cv" } } }
  expect(docs(ai).points).toBe(15)
  expect(docs(ai).items.map((d) => d.state)).toEqual(["ai-passed", "ai-failed", "missing"])
  // A replaced file needs a new check.
  expect(documentState(["id-v2"], { passed: true, fileUrl: "id-v1" })).toBe("waiting")
  // BIG's check counts, but never without a file.
  expect(docs({ ...profile, bigChecks: { cvResume: { status: "checked" } } }).points).toBe(10)
  expect(verificationScore({ bigChecks: { cvResume: { status: "checked" } } }).score).toBe(0)
})

test("only an explicit AI pass counts; errors and offline answers do not", () => {
  expect(aiCheckRecord({ isValid: true, status: "verified" }, "u").passed).toBe(true)
  expect(aiCheckRecord({ isValid: true, status: "verified:not_audited" }, "u").passed).toBe(false)
  expect(aiCheckRecord({ isValid: true, status: "accepted (offline mode)" }, "u").passed).toBe(false)
  expect(aiCheckRecord({ isValid: false, status: "rejected" }, "u").passed).toBe(false)
  expect(aiCheckRecord({}, "u").passed).toBe(false)
  expect(aiCheckRecord({ isValid: true, status: "ok", message: "x".repeat(900) }, "u").message.length).toBe(500)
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

test("a full profile can reach 100; the badge needs a BIG person's approval", () => {
  const files = { idPassport: ["i"], cvResume: ["c"], certifications: ["q"] }
  const base = {
    completedSections: allSections, questionnaire: fullAnswers,
    references: [{ name: "A", relationship: "r", phone: "1" }, { name: "B", relationship: "r", email: "b" }],
    formData: { requiredDocuments: files },
    aiChecks: { idPassport: { passed: true, fileUrl: "i" }, cvResume: { passed: true, fileUrl: "c" }, certifications: { passed: true, fileUrl: "q" } },
  }
  const rows = [{ status: "Engaged/Placed" }, { status: "Engaged/Placed" }]
  const v = verificationScore(base, rows)
  expect(v.score).toBe(100)
  expect(v.ready).toBe(true)
  expect(v.verified).toBe(false)
  expect(v.approval).toBe("pending")
  expect(verificationScore({ ...base, bigApproval: { status: "approved" } }, rows).verified).toBe(true)
  expect(verificationScore({ ...base, bigApproval: { status: "rejected" } }, rows).approval).toBe("rejected")
  expect(approvalState(60, null)).toBe("not-ready")
})

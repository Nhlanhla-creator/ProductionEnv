import { QUESTIONNAIRE, VERIFIED_AT, aiCheckRecord, approvalState, documentState, questionnaireStatus, referenceKey, verificationScore } from "../advisorModel"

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
  expect(refs.points).toBe(10)
  // The reference earns its 5 points once BIG confirms it, and loses them if it is edited afterwards.
  const bigChecks = { references: { [referenceKey(profile.references[0])]: { status: "checked" } } }
  const partOf = (p) => verificationScore(p, rows).parts.find((x) => x.id === "references")
  expect(partOf({ ...profile, bigChecks })).toMatchObject({ points: 15, refsConfirmed: 1 })
  expect(partOf({ references: [{ ...profile.references[0], email: "new@x.co" }], bigChecks }).points).toBe(10)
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
  // Before BIG confirms the two references, they're worth nothing yet.
  expect(verificationScore(base, rows).score).toBe(90)
  base.bigChecks = { ...(base.bigChecks || {}), references: Object.fromEntries(base.references.map((r) => [referenceKey(r), { status: "checked" }])) }
  const v = verificationScore(base, rows)
  expect(v.score).toBe(100)
  expect(v.ready).toBe(true)
  expect(v.verified).toBe(false)
  expect(v.approval).toBe("pending")
  expect(verificationScore({ ...base, bigApproval: { status: "approved" } }, rows).verified).toBe(true)
  expect(verificationScore({ ...base, bigApproval: { status: "rejected" } }, rows).approval).toBe("rejected")
  expect(approvalState(60, null)).toBe("not-ready")
})

describe("document expiry (22 Dec)", () => {
  const { documentAlerts, expiryOf, expiryText, mergePrivate, toDay } = require("../advisorModel")
  const now = new Date("2026-12-22T10:00:00").getTime()

  test("dates read from the advisor first, then the AI", () => {
    expect(toDay("2027-01-15")).toBe("2027-01-15")
    expect(toDay("nonsense")).toBe("")
    expect(expiryOf({ expiryDate: "2030-01-01" }, { validUntil: "2027-01-15" }, now).source).toBe("advisor")
    expect(expiryOf({ expiryDate: "2027-01-15" }, null, now).source).toBe("ai")
    expect(expiryOf(null, null, now)).toBe(null)
  })

  test("levels and wording: soon within the warning, expired after the day", () => {
    const soon = expiryOf(null, { validUntil: "2027-01-15" }, now)
    expect(soon.level).toBe("soon")
    expect(soon.daysLeft).toBe(24)
    expect(expiryText(soon)).toMatch(/^Expires in 24 days/)
    expect(expiryOf(null, { validUntil: "2027-06-30" }, now).level).toBe("ok")
    expect(expiryOf(null, { validUntil: "2026-12-22" }, now).daysLeft).toBe(0)
    expect(expiryOf(null, { validUntil: "2026-12-21" }, now).level).toBe("expired")
    expect(expiryOf(null, { validUntil: "2027-03-01" }, now, 90).level).toBe("soon")
  })

  test("an expired document stops counting, and an approved advisor under 80 needs renewal", () => {
    const files = { idPassport: ["i"], cvResume: ["c"], certifications: ["q"] }
    const ai = { idPassport: { passed: true, fileUrl: "i" }, cvResume: { passed: true, fileUrl: "c" }, certifications: { passed: true, fileUrl: "q" } }
    const base = { completedSections: allSections, questionnaire: fullAnswers, references: [{ name: "A", relationship: "r", phone: "1" }], formData: { requiredDocuments: files }, aiChecks: ai, bigApproval: { status: "approved" } }
    expect(verificationScore(base).approval).toBe("approved") // 25 + 30 + 25 + 5 = 85
    const expiredCert = { ...base, documentMeta: { certifications: { validUntil: "2020-01-01" }, idPassport: { validUntil: "2020-01-01" } } }
    const v = verificationScore(expiredCert)
    expect(v.parts.find((p) => p.id === "documents").points).toBe(10)
    expect(v.approval).toBe("renewal")
    expect(v.verified).toBe(false)
  })

  test("alerts list expired first, and reference letters go stale after two years", () => {
    const profile = {
      formData: { requiredDocuments: { idPassport: ["i"], certifications: ["q"], referenceLetters: ["r"] } },
      documentMeta: { idPassport: { validUntil: "2027-02-01" }, certifications: { validUntil: "2026-12-01" }, referenceLetters: { dated: "2023-06-01" } },
    }
    const a = documentAlerts(profile, now)
    expect(a.map((x) => x.docId)).toEqual(["certifications", "idPassport", "referenceLetters"])
    expect(a[0].level).toBe("expired")
    expect(a[2].level).toBe("stale")
    expect(documentAlerts({ formData: { requiredDocuments: {} }, documentMeta: { certifications: { validUntil: "2020-01-01" } } }, now)).toEqual([])
  })

  test("private fields come from the private record", () => {
    const m = mergePrivate({ questionnaire: { old: 1 }, formData: {} }, { questionnaire: { new: 1 } })
    expect(m.questionnaire).toEqual({ new: 1 })
    expect(m.formData).toEqual({})
  })
})

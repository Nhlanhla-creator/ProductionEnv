import { buildShared, buildSummary, summaryAsProfile } from "../sharing"

const profile = {
  bigInternScore: 71,
  formData: {
    personalOverview: { fullName: "Test Intern Person", email: "t@example.test", phoneNumber: "000", nationalIdOrStudentNo: "ID-TEST", provinces: ["Gauteng"] },
    academicOverview: { institution: "Test University", degree: "BCom", fieldOfStudy: "Finance" },
    skillsInterests: { technicalSkills: ["Excel"], languagesSpoken: ["English"] },
    requiredDocuments: { cvFile: [{ url: "https://files.test/cv.pdf" }], idDocument: [{ url: "https://files.test/id.pdf" }] },
  },
}

test("the summary companies see has no contact details, ID or documents, and a short name by default", () => {
  const s = buildSummary("u1", profile)
  expect(JSON.stringify(s)).not.toMatch(/t@example|ID-TEST|"000"|files\.test|Person/)
  expect(s.displayName).toBe("Test P.")
  expect(s.documents.cv).toBe(true)
  expect(s.listed).toBe(true)
  expect(buildSummary("u1", profile, { listed: false, showFullName: true }).displayName).toBe("Test Intern Person")
})

test("an application carries only what the intern ticked, and never the ID document", () => {
  expect(buildShared(profile, [], "acct@test")).toEqual({})
  expect(buildShared(profile, ["fullName", "email", "cv"], "acct@test")).toEqual({ fullName: "Test Intern Person", email: "t@example.test", cvUrl: "https://files.test/cv.pdf" })
  expect(JSON.stringify(buildShared(profile, ["fullName", "email", "phone", "cv", "transcript", "idDocument"], ""))).not.toMatch(/id\.pdf|ID-TEST/)
})

test("the company's table gets the shared items and nothing more", () => {
  const p = summaryAsProfile(buildSummary("u1", profile), { cvUrl: "https://files.test/cv.pdf" })
  expect(p.formData.personalOverview.fullName).toBe("Test P.")
  expect(p.formData.personalOverview.email).toBe("")
  expect(p.formData.requiredDocuments.cvFile[0].url).toBe("https://files.test/cv.pdf")
  expect(p.formData.requiredDocuments.transcriptFile).toEqual([])
})

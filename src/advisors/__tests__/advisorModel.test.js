import { advisorName, daysSince, firstName, profileStrength, requestSummary, stageOf } from "../advisorModel"

test("stored statuses map onto the five advisor stages", () => {
  expect(stageOf("New Match")).toBe("new")
  expect(stageOf("Viewed")).toBe("new")
  expect(stageOf("Contacted")).toBe("intro")
  expect(stageOf("Interviewing")).toBe("intro")
  expect(stageOf("Accepted")).toBe("proposal")
  expect(stageOf("Term Issue")).toBe("proposal")
  expect(stageOf("Engaged/Placed")).toBe("engaged")
  expect(stageOf("Deal Successful")).toBe("engaged")
  expect(stageOf("Deal Declined")).toBe("closed")
  expect(stageOf("Withdrawn")).toBe("closed")
  expect(stageOf("")).toBe("new")
  expect(stageOf("something unexpected")).toBe("new")
})

test("request summary counts stages and lists the oldest new request first", () => {
  const s = requestSummary([
    { id: "a", status: "New Match", createdAt: "2026-12-10" },
    { id: "b", status: "New Match", createdAt: "2026-12-01" },
    { id: "c", status: "Accepted" },
    { id: "d", status: "Interviewing" },
    { id: "e", status: "Engaged/Placed" },
    { id: "f", status: "Declined" },
  ])
  expect(s.counts).toEqual({ new: 2, intro: 1, proposal: 1, engaged: 1, closed: 1 })
  expect(s.waiting.map((r) => r.id)).toEqual(["b", "a"])
  expect(s.inProgress).toBe(2)
  expect(s.clients).toBe(1)
  expect(s.total).toBe(6)
  expect(requestSummary().total).toBe(0)
})

test("profile strength counts only what is on file", () => {
  expect(profileStrength({}).percent).toBe(0)
  const half = profileStrength({
    completedSections: { personalProfessionalOverview: true, contactDetails: true, selectionCriteria: true },
    formData: { requiredDocuments: { cvResume: "https://example.test/cv.pdf", idPassport: "" } },
  })
  expect(half.percent).toBe(57)
  expect(half.missing.map((m) => m.id)).toEqual(["professionalCredentials", "declarationConsent", "doc:idPassport"])
  const full = profileStrength({
    completedSections: { personalProfessionalOverview: true, contactDetails: true, selectionCriteria: true, professionalCredentials: true, declarationConsent: true },
    formData: { requiredDocuments: { cvResume: [{ url: "x" }], idPassport: { url: "y" } } },
    profileSubmitted: true,
  })
  expect(full.percent).toBe(100)
  expect(full.submitted).toBe(true)
})

test("the advisor's name never falls back to an email address", () => {
  expect(advisorName({ formData: { contactDetails: { name: "Melanie", surname: "Khumalo" } } })).toBe("Melanie Khumalo")
  expect(advisorName({}, { firstName: "Thabo", lastName: "" })).toBe("Thabo")
  expect(advisorName({}, { fullName: "someone@example.test" })).toBe("there")
  expect(firstName("Melanie Khumalo")).toBe("Melanie")
})

test("days since handles Firestore timestamps and missing dates", () => {
  const now = new Date("2026-12-21T12:00:00Z").getTime()
  expect(daysSince({ seconds: now / 1000 - 3 * 86400 }, now)).toBe(3)
  expect(daysSince(null, now)).toBe(null)
})

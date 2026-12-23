import { advisorName, daysSince, firstName, profileStrength, requestSummary, stageOf } from "../advisorModel"

test("stored statuses map onto the five advisor stages", () => {
  expect(stageOf("New Match")).toBe("new")
  expect(stageOf("Viewed")).toBe("new")
  expect(stageOf("Contacted")).toBe("new")
  expect(stageOf("Under Review")).toBe("intro")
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
    { id: "g", status: "Contacted", createdAt: "2026-12-20" },
    { id: "e", status: "Engaged/Placed" },
    { id: "f", status: "Declined" },
  ])
  expect(s.counts).toEqual({ new: 3, intro: 1, proposal: 1, engaged: 1, closed: 1 })
  expect(s.waiting.map((r) => r.id)).toEqual(["b", "a", "g"])
  expect(s.inProgress).toBe(2)
  expect(s.clients).toBe(1)
  expect(s.total).toBe(7)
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

test("each stage offers the next step and writes a shared status", () => {
  const { stepsFor } = require("../advisorModel")
  expect(stepsFor("Contacted").map((s) => s.to)).toEqual(["Interviewing", "Declined"])
  expect(stepsFor("Interviewing")[0].to).toBe("Accepted")
  expect(stepsFor("Accepted")[0]).toMatchObject({ id: "confirm", to: "Engaged/Placed" })
  // Once the advisor has confirmed, only the SME/NGO's half is left.
  expect(stepsFor("Accepted", { advisorConfirmedAt: new Date() }).map((s) => s.id)).toEqual(["close"])
  expect(stepsFor("Engaged/Placed")[0].to).toBe("Closed")
  expect(stepsFor("Declined")).toEqual([])
})

test("match reasons come only from what is on file", () => {
  const { matchReasons } = require("../advisorModel")
  const profile = { formData: {
    personalProfessionalOverview: { industryExperience: ["Agriculture", "Healthcare"] },
    selectionCriteria: { smeStageFit: ["Seed", "Growth"] },
    contactDetails: { country: "South Africa" },
  } }
  expect(matchReasons({ sector: "Agriculture, Manufacturing", stage: "Seed", location: "South Africa" }, profile))
    .toEqual(["Matches your agriculture experience", "Seed stage, which you work with", "In South Africa, where you work"])
  expect(matchReasons({ sector: "Mining" }, profile)).toEqual([])
  expect(matchReasons({}, {})).toEqual([])
})

test("proposed times become calendar slots and bad dates are dropped", () => {
  const { meetingSlots } = require("../advisorModel")
  const s = meetingSlots(["2026-12-23T10:00", "not a date"])
  expect(s).toHaveLength(1)
  expect(s[0].timeSlots[0]).toEqual({ start: "10:00", end: "10:30" })
  expect(s[0].status).toBe("available")
})

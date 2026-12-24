import { fundedBy, profileStrength, stageOf, statusOf } from "../internModel"

test("stored statuses group into stages an intern understands", () => {
  expect(stageOf("Confirmed/Term Sheet Sign")).toBe("offer")
  expect(stageOf("Contacted/Interview")).toBe("interview")
  expect(stageOf("Contract_signed")).toBe("placed")
  expect(stageOf("Declined")).toBe("declined")
  expect(stageOf("")).toBe("applied")
  expect(stageOf("something new")).toBe("applied")
})

test("who funds the stipend follows the BIG Launch routes", () => {
  expect(fundedBy({ fundType: "Route A" }).id).toBe("sponsor")
  expect(fundedBy({ funding: "Partial stipend, sponsor covers the rest" }).id).toBe("shared")
  expect(fundedBy({ funding: "Paid by the SME" }).id).toBe("host")
  expect(fundedBy({}).id).toBe("unknown")
})

test("profile strength counts the items a host looks for", () => {
  expect(profileStrength({}).percent).toBe(0)
  const fd = {
    personalOverview: { fullName: "Thandi Test", phone: "0820000000", provinces: ["Gauteng"], cities: ["Johannesburg"] },
    placementPreferences: { track: "independent", formats: ["holiday"] },
    academicOverview: { institution: "University of Johannesburg", degree: "BCom", fieldOfStudy: "Marketing", yearOfStudy: "3rd Year" },
    experienceTrackRecord: { academicProjects: ["Campus campaign"] },
    skillsInterests: { technicalSkills: ["Excel", "Canva", "Copywriting"], softSkills: ["Teamwork", "Planning"], languagesSpoken: ["English"], availabilityStart: "2027-01-15" },
    professionalPresentation: { coverLetter: "Hello" },
    requiredDocuments: { profilePhoto: [{ url: "https://x/p.png" }], cvFile: [{ url: "https://x/cv.pdf" }], transcriptFile: [{ url: "https://x/t.pdf" }] },
  }
  expect(profileStrength(fd).percent).toBe(100)
})

test("a document has one status everywhere", () => {
  expect(statusOf({ need: "required" }, []).id).toBe("needed")
  expect(statusOf({ need: "once placed" }, []).label).toBe("Once placed")
  expect(statusOf({ need: "optional" }, [{ url: "x" }]).id).toBe("onfile")
})

test("an intern can apply when match, score and stipend arrangement all fit", () => {
  const { canApply } = require("../internModel")
  expect(canApply({ match: 72, score: 79, track: "independent", stipend: "R5000" }).ok).toBe(true)
  expect(canApply({ match: 40, score: 79, track: "academic", stipend: "R5000" }).reasons.map((r) => r.id)).toEqual(["match"])
  expect(canApply({ match: 80, score: 30, track: "academic", stipend: "Pro-Bono" }).reasons.map((r) => r.id)).toEqual(["score"])
  expect(canApply({ match: 80, score: 80, track: "independent", stipend: "Pro-Bono" }).reasons.map((r) => r.id)).toEqual(["stipend"])
  expect(canApply({ match: 80, score: 80, track: "academic", stipend: "Pro-Bono" }).ok).toBe(true)
  expect(canApply({ match: 80, score: 80, track: "", stipend: "not specified" }).ok).toBe(true)
})

test("My Insights sums up applications and open internships", () => {
  const { summariseInsights } = require("../internModel")
  const s = summariseInsights({
    apps: [
      { status: "Applied", appliedDate: "2026-12-01" },
      { status: "Contacted/Interview", appliedDate: "2026-12-01", updatedAt: "2026-12-05" },
      { status: "Confirmed", appliedDate: "2026-12-01", updatedAt: "2026-12-11" },
      { status: "Declined", appliedDate: "2026-12-01", updatedAt: "2026-12-03" },
    ],
    listings: [
      { jobOverview: { provinces: ["Gauteng"] }, internshipRequest: { stipendOffered: "Yes", internRoles: ["Marketing"] } },
      { jobOverview: { provinces: ["Western Cape"] }, internshipRequest: { stipendOffered: "No", internRoles: ["Marketing", "Finance"] } },
    ],
    myProvinces: ["Gauteng"],
  })
  expect(s.total).toBe(4)
  expect(s.offerRate).toBe(50)
  expect(s.replyDays).toBe(5)
  expect(s.open).toBe(2)
  expect(s.paidShare).toBe(50)
  expect(s.nearMe).toBe(1)
  expect(s.roles[0]).toEqual({ label: "Marketing", value: 2 })
})

test("matching scales by how well the role fits the intern's studies and skills", () => {
  const { roleRelevance, scaleByRelevance } = require("../internModel")
  const env = { academicOverview: { fieldOfStudy: "Environmental Science", degree: "Bachelor of Science (BSc)" }, skillsInterests: { technicalSkills: ["Environmental Impact Assessment", "Water Quality Testing"] } }
  const cyber = { jobOverview: { internshipTitle: "Cybersecurity Intern" } }
  const sheq = { jobOverview: { internshipTitle: "Environmental and SHEQ Intern" } }
  const mining = { jobOverview: { internshipTitle: "Test request: Mining Engineering Intern" } }
  expect(roleRelevance(env, cyber)).toBe(0)
  expect(roleRelevance(env, sheq)).toBe(1)
  expect(roleRelevance(env, mining)).toBeGreaterThan(0.5)
  expect(scaleByRelevance(61, 0)).toBe(21)
  expect(scaleByRelevance(61, 1)).toBe(61)
  expect(roleRelevance(env, {})).toBe(0.5)
})

test("the cover letter counts where the presentation section saves it", () => {
  const { profileChecklist } = require("../internModel")
  const nested = profileChecklist({ professionalPresentation: { professionalPresentation: { coverLetter: "Dear host" } } })
  expect(nested.find((c) => c.id === "cover").done).toBe(true)
})

test("an internship closes the day after its start date, and says so", () => {
  const { canApply } = require("../internModel")
  const now = new Date(2026, 11, 24, 9)
  const good = { match: 80, score: 80, track: "academic", stipend: "R5000" }
  expect(canApply({ ...good, startDate: "2026-09-01" }, undefined, now)).toMatchObject({ ok: false, closed: true, reasons: [{ id: "closed", text: expect.stringContaining("1 September 2026") }] })
  expect(canApply({ ...good, startDate: "2027-01-10" }, undefined, now).ok).toBe(true)
  expect(canApply({ ...good, startDate: new Date(2026, 11, 24) }, undefined, now).ok).toBe(true)
  expect(canApply({ ...good, startDate: "TBD" }, undefined, now).ok).toBe(true)
})

test("My Insights doesn't count an internship that has started as open", () => {
  const { summariseInsights } = require("../internModel")
  const listings = [{ internshipRequest: { startDate: "2026-09-01" } }, { internshipRequest: { startDate: "2027-02-01" } }, { internshipRequest: {} }]
  expect(summariseInsights({ listings, now: new Date(2026, 11, 24) }).open).toBe(2)
})

test("every application has a row, even when its internship is no longer listed", () => {
  const { stageOf, unlistedRows } = require("../internModel")
  const apps = [{ docId: "a" }, { docId: "b", sponsorId: "h", sponsorName: "Our Organization", role: "Lab Intern", status: "Requested", fundType: "R8000" }, { docId: "c", sponsorName: "Greenfield Co", matchAnalysis: { overallScore: 72 }, pipelineStage: "Shortlisted" }]
  const rows = unlistedRows(apps, new Set(["a"]))
  expect(rows.map((r) => [r.applicationDocId, r.smseName, r.matchPercentage, stageOf(r.status)])).toEqual([["b", "Host SME/NGO", null, "applied"], ["c", "Greenfield Co", 72, "shortlisted"]])
  expect(new Set(rows.map((r) => r.id)).size).toBe(2)
})

test("dates, money and names read the way people write them", () => {
  const { availableFrom, rand, tidy } = require("../internModel")
  const now = new Date(2026, 11, 24)
  expect(availableFrom("2026-07-01", now)).toBe("now")
  expect(availableFrom("2027-01-15", now)).toBe("from 15 January 2027")
  expect(["R8000", "8000", "R12 500", "ZAR 7500 per month", "Pro-Bono", "R5000 - R8000", "R5000 for 3 months"].map(rand)).toEqual(["R8 000", "R8 000", "R12 500", "R7 500 per month", "Pro-Bono", "R5 000 - R8 000", "R5 000 for 3 months"])
  expect(["English(fluent)", "limpopo", "Information Technology (it)", "N/A", "isiZulu(native)"].map(tidy)).toEqual(["English (fluent)", "Limpopo", "Information Technology (IT)", "", "isiZulu (native)"])
})

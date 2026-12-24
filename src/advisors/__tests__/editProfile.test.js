/** Edit profile (24 Dec 2026): four parts, and answers in the words SME/NGO matching compares. */
import { advisorFacts, helpIds, matchReasons, splitPrivate } from "../advisorModel"
import { completeHelp, completedFrom, partFor, partsOf, problems, startForm, toggleHelp } from "../AdvisorProfile/profileForm"

const full = {
  personalProfessionalOverview: { professionalHeadline: "Finance help", briefBio: "I help.", yearsOfExperience: "5_to_10", functionalExpertise: ["finance"] },
  contactDetails: { name: "Sample", surname: "Advisor", mobile: "082 000 0000", email: "sample@example.com", country: "South Africa" },
  selectionCriteria: { clientTypes: ["smes"], smeStageFit: ["startup"], timeCommitment: "5_to_10", compensationModel: "retainer" },
  professionalCredentials: { qualifications: ["mba"] },
  declarationConsent: { codeOfConduct: true, dataSharingConsent: true },
}

test("choosing an area saves the words an SME/NGO's request uses, and unticking removes them all", () => {
  const on = toggleHelp({}, "governance")
  expect(on.selectionCriteria.advisorySupportType).toEqual(["board-governance"])
  expect(on.personalProfessionalOverview.functionalExpertise).toEqual(["governance"])
  const old = { selectionCriteria: { advisorySupportType: ["governance", "digital_transformation", "something-else"] } }
  expect(helpIds(old)).toEqual(["governance", "tech"])
  expect(toggleHelp(old, "governance").selectionCriteria.advisorySupportType).toEqual(["digital_transformation", "something-else"])
  expect(completeHelp(old).selectionCriteria.advisorySupportType.sort()).toEqual(["board-governance", "digital-transformation", "something-else"])
})

test("each score section counts only when its answers are there", () => {
  expect(Object.values(completedFrom({}))).toEqual([false, false, false, false, false])
  expect(Object.values(completedFrom(full))).toEqual([true, true, true, true, true])
  expect(completedFrom({ ...full, declarationConsent: { codeOfConduct: true } }).declarationConsent).toBe(false)
  expect(completedFrom({ ...full, contactDetails: { ...full.contactDetails, mobile: " " } }).contactDetails).toBe(false)
  expect(partsOf(full).every((p) => p.missing.length === 0)).toBe(true)
})

test("My Profile's links open the part that still needs something", () => {
  expect(partFor("selectionCriteria", full)).toBe("help")
  expect(partFor("selectionCriteria", { ...full, selectionCriteria: { ...full.selectionCriteria, timeCommitment: "" } })).toBe("where")
  expect(partFor("declarationConsent", full)).toBe("contact")
  expect(partFor("unknown", full)).toBe("about")
})

test("wrong answers are named, missing ones aren't", () => {
  expect(problems({})).toEqual({})
  expect(problems(full)).toEqual({})
  const bad = { personalProfessionalOverview: { briefBio: "word ".repeat(203) }, contactDetails: { mobile: "123", email: "nope", linkedinProfile: "example.com/me" } }
  expect(Object.keys(problems(bad))).toEqual(["briefBio", "mobile", "email", "linkedinProfile"])
  expect(problems(bad).briefBio).toMatch("Take out 3 words")
  expect(problems({ contactDetails: { linkedinProfile: "https://www.linkedin.com/in/sample" } })).toEqual({})
})

test("a new form starts from the account, keeps older answers, and never holds the documents", () => {
  const f = startForm({ selectionCriteria: { revenueThreshold: "1_to_5m", preferredEngagementStyle: "group_workshops" }, requiredDocuments: { cvResume: ["x"] } }, { firstName: "Sample", lastName: "Advisor", email: "a@example.com" })
  expect(f.contactDetails).toMatchObject({ name: "Sample", surname: "Advisor", email: "a@example.com" })
  expect(f.selectionCriteria).toEqual({ revenueThreshold: "1m_to_5m", preferredEngagementStyle: "group_workshops" })
  expect(f.requiredDocuments).toBeUndefined()
  const { open, contact } = splitPrivate(full)
  expect(contact).toEqual({ mobile: "082 000 0000", email: "sample@example.com" })
  expect(open.contactDetails).toEqual({ name: "Sample", surname: "Advisor", country: "South Africa" })
})

test("SMEs/NGOs read plain words, once each", () => {
  const facts = Object.fromEntries(advisorFacts({ ...full, contactDetails: { remoteVirtualAvailable: true }, personalProfessionalOverview: { functionalExpertise: ["hr", "governance"], regionFamiliarity: ["kwazulu_natal", "all_south_africa"] }, selectionCriteria: { clientTypes: ["smes", "ngos"], advisorySupportType: ["board-governance"] } }))
  expect(facts).toEqual({ "Helps with": "Governance, HR", "Works with": "SMEs, NGOs", "Works in": "Online, KwaZulu-Natal, All of South Africa" })
})

test("where an advisor can work counts as a reason, not only where they live", () => {
  const p = { formData: { contactDetails: { country: "Kenya" }, personalProfessionalOverview: { regionFamiliarity: ["all_south_africa"] } } }
  expect(matchReasons({ location: "South Africa" }, p)).toEqual(["In South Africa, where you work"])
  expect(matchReasons({ location: "Ghana" }, p)).toEqual([])
})

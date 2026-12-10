jest.mock("../../firebaseConfig", () => ({ db: {} }))
jest.mock("firebase/firestore", () => ({
  doc: jest.fn(),
  getDoc: jest.fn(),
  setDoc: jest.fn(),
  serverTimestamp: jest.fn(),
}))

import {
  scoreEnvironmentalStrength,
  scoreSocialStrength,
  capitalAppealShares,
  buildCapitalAppealAssessment,
} from "./fundability-potential"

describe("Environmental and Social Strength scoring", () => {
  test("always gives Environmental and Social 25% of Capital Appeal and missing evidence scores zero", () => {
    expect(capitalAppealShares({
      hasGovernance: false,
      hasEnvironmental: false,
      hasSocial: false,
    })).toEqual({
      financialStrength: 25,
      environmental: 25,
      social: 25,
      governance: 25,
    })

    const assessment = buildCapitalAppealAssessment({
      profileData: {},
      hasAppliedForFunding: false,
      governancePercent: null,
      environmentalPercent: null,
      socialPercent: null,
    })

    expect(assessment.capitalAppeal.environmentalPercent).toBe(0)
    expect(assessment.capitalAppeal.socialPercent).toBe(0)
    expect(assessment.capitalAppeal.governancePercent).toBe(0)
    expect(assessment.capitalAppeal.shares).toEqual({
      financialStrength: 25,
      environmental: 25,
      social: 25,
      governance: 25,
    })
  })
  test("does not award full environmental credit for a single answer", () => {
    const result = scoreEnvironmentalStrength({
      governance: { complianceRequired: "no" },
    })

    expect(result.available).toBe(true)
    expect(result.percent).toBe(30)
    expect(result.breakdown.find((row) => row.key === "environmentalCompliance")).toMatchObject({
      percent: 100,
      evidence: "no; permits Not answered",
    })
    expect(result.breakdown.reduce((total, row) => total + row.weight, 0)).toBeCloseTo(100)
    expect(result.breakdown.every((row) => row.weight <= 100)).toBe(true)
  })

  test("scores missing permits as zero when compliance is required", () => {
    const result = scoreEnvironmentalStrength({
      governance: { complianceRequired: "yes", permitsInPlace: "no" },
    })
    const compliance = result.breakdown.find((row) => row.key === "environmentalCompliance")

    expect(compliance.percent).toBe(0)
    expect(compliance.evidence).toBe("yes; permits no")
    expect(compliance.reason).toMatch(/permits in place score fully/i)
  })

  test("does not award full social credit for a No to a positive-practice question", () => {
    const result = scoreSocialStrength({
      governance: { employmentPractices: "no" },
    })

    expect(result.available).toBe(true)
    expect(result.percent).toBe(0)
    expect(result.breakdown.find((row) => row.key === "employmentPractices")).toMatchObject({
      percent: 0,
      evidence: "no",
    })
  })

  test("treats a No incident report as favourable but still accounts for unanswered questions", () => {
    const result = scoreSocialStrength({
      governance: { socialIncidents: "no" },
    })

    expect(result.percent).toBe(17)
    expect(result.breakdown.find((row) => row.key === "socialIncidents").percent).toBe(100)
    expect(result.breakdown.reduce((total, row) => total + row.weight, 0)).toBeCloseTo(100)
  })

  test("does not count environmental impact text as social impact evidence", () => {
    const result = scoreSocialStrength({
      socialImpact: { environmentalImpact: "We will reduce emissions through energy efficiency." },
    })

    expect(result.available).toBe(false)
    expect(result.percent).toBeNull()
    expect(result.breakdown.some((row) => row.key === "jobs")).toBe(true)
    expect(result.breakdown.every((row) => row.available === false)).toBe(true)
  })

  test("keeps unanswered environmental rows available for the inactive explorer", () => {
    const result = scoreEnvironmentalStrength({})

    expect(result.available).toBe(false)
    expect(result.percent).toBeNull()
    const exposure = result.breakdown.find((row) => row.key === "environmentalExposure")
    const compliance = result.breakdown.find((row) => row.key === "environmentalCompliance")

    expect(exposure).toMatchObject({
      section: "Governance",
      field: "exposureType",
      actionable: false,
    })
    expect(compliance).toMatchObject({
      section: "Governance",
      field: "complianceRequired",
      actionable: true,
    })
    expect(result.breakdown.every((row) => row.percent === 0)).toBe(true)
    expect(result.breakdown.reduce((total, row) => total + row.weight, 0)).toBeCloseTo(100)
  })

  test("normalizes Environmental and Social row weights across active source groups", () => {
    const environmental = scoreEnvironmentalStrength({
      governance: {
        exposureType: "none",
        complianceRequired: "no",
        incidents: "none",
        controls: "formal",
      },
      socialImpact: {
        environmentalImpact: "Solar energy reduces emissions.",
        sdgAlignment: "SDG 7 and SDG 13",
      },
    })
    const social = scoreSocialStrength({
      governance: { employmentPractices: "yes" },
      socialImpact: { jobsToCreate: 10, localEmployeesHired: 5 },
    })

    for (const result of [environmental, social]) {
      expect(result.breakdown.reduce((total, row) => total + row.weight, 0)).toBeCloseTo(100)
      expect(result.breakdown.every((row) => row.weight <= 100)).toBe(true)
    }
  })

  test("routes missing social evidence to the application section or its true profile field", () => {
    const result = scoreSocialStrength({})
    const jobs = result.breakdown.find((row) => row.key === "jobs")
    const employment = result.breakdown.find((row) => row.key === "employmentPractices")

    expect(jobs).toMatchObject({
      section: "Social Impact",
      field: "jobsToCreate",
      actionable: true,
    })
    expect(employment).toMatchObject({
      section: "Governance",
      field: "employmentPractices",
      actionable: true,
    })
  })

  test("includes saved Governance environment and social answers in the detailed breakdown", () => {
    const governance = {
      exposureType: "indirect",
      complianceRequired: "yes",
      permitsInPlace: "partial",
      incidents: "minor",
      controls: "basic",
      employmentPractices: "yes",
      healthSafety: "yes",
      fairTreatment: "no",
      skillsDevelopment: "yes",
      supplyChain: "no",
      socialIncidents: "yes",
      beneficiarySafeguarding: "partial",
      complaintsMechanism: "yes",
      volunteerConduct: "no",
    }
    const environmental = scoreEnvironmentalStrength({ governance })
    const social = scoreSocialStrength({ governance })

    expect(environmental.breakdown.map((row) => row.key)).toEqual(expect.arrayContaining([
      "environmentalExposure",
      "environmentalCompliance",
      "environmentalIncidents",
      "environmentalControls",
    ]))
    expect(environmental.breakdown.find((row) => row.key === "environmentalCompliance")).toMatchObject({
      evidence: "yes; permits partial",
      percent: 50,
    })
    expect(social.breakdown.map((row) => row.key)).toEqual(expect.arrayContaining([
      "employmentPractices",
      "healthSafety",
      "fairTreatment",
      "skillsDevelopment",
      "supplyChain",
      "socialIncidents",
      "beneficiarySafeguarding",
      "complaintsMechanism",
      "volunteerConduct",
    ]))
    expect(social.breakdown.find((row) => row.key === "beneficiarySafeguarding")).toMatchObject({
      evidence: "partial",
      percent: 50,
    })
    expect(social.breakdown.find((row) => row.key === "socialIncidents")).toMatchObject({
      evidence: "yes",
      percent: 0,
    })
  })
})

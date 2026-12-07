import { buildLegitimacyAssessment } from "./legitimacy-scoring"

const itemByKey = (assessment, key) =>
  assessment.allItems.find((item) => item.key === key)

describe("Legitimacy profile field mapping", () => {
  test("reads current brand assets and routes breakdown actions to Brand Assets", () => {
    const assessment = buildLegitimacyAssessment({
      entityOverview: { operationStage: "Growth" },
      brandAssets: {
        companyLogo: "https://storage.example.com/company-logo.png",
        brandsOwned: "North Star",
        brandsRepresented: "Partner Brand",
        holdsFranchises: "yes",
      },
    })

    const logo = itemByKey(assessment, "logo")
    const brandsOwned = itemByKey(assessment, "brandsOwned")
    const externalMandate = itemByKey(assessment, "externalMandate")

    expect(logo.present).toBe(true)
    expect(logo.route).toBe("/profile?section=brandAssets")
    expect(brandsOwned.present).toBe(true)
    expect(brandsOwned.route).toBe("/profile?section=brandAssets")
    expect(externalMandate.present).toBe(true)
    expect(externalMandate.route).toBe("/profile?section=brandAssets")
  })

  test("does not revive a cleared current brand field from stale legacy data", () => {
    const assessment = buildLegitimacyAssessment({
      entityOverview: {
        operationStage: "Growth",
        brandsOwned: "Old brand",
      },
      brandAssets: { brandsOwned: "" },
    })

    expect(itemByKey(assessment, "brandsOwned").present).toBe(false)
  })

  test("keeps reading a legacy brand value when the current section has not stored it yet", () => {
    const assessment = buildLegitimacyAssessment({
      entityOverview: {
        operationStage: "Growth",
        brandsOwned: "Legacy brand",
      },
    })

    expect(itemByKey(assessment, "brandsOwned").present).toBe(true)
  })

  test("uses current economic sectors to select the digital scoring profile", () => {
    const assessment = buildLegitimacyAssessment({
      entityOverview: {
        operationStage: "Growth",
        economicSectors: ["Retail / Wholesale"],
      },
    })

    expect(assessment.industry).toBe("Retail / Wholesale")
    expect(assessment.digitalProfile.key).toBe("consumer")
  })

  test("reports a supplied out-of-rubric channel without penalizing it", () => {
    const profile = {
      entityOverview: {
        operationStage: "Growth",
        economicSectors: ["Retail / Wholesale"],
      },
      contactDetails: { linkedin: "https://www.linkedin.com/company/north-star/" },
    }
    const assessment = buildLegitimacyAssessment(profile)
    const withoutLink = buildLegitimacyAssessment({
      ...profile,
      contactDetails: {},
    })

    expect(assessment.unscoredPresent).toContain("linkedin")
    expect(itemByKey(assessment, "digital_linkedin")).toBeUndefined()
    expect(assessment.totalScore).toBe(withoutLink.totalScore)
  })

  test.each([
    ["https://www.linkedin.com/company/north-star/", "linkedin.com/company/north-star"],
    ["www.linkedin.com/company/north-star/", "linkedin.com/company/north-star"],
    ["linkedin.com/company/north-star/", "linkedin.com/company/north-star"],
    ["@north-star", "linkedin.com/in/north-star"],
  ])("counts a LinkedIn entry in accepted format: %s", (linkedin, expectedPath) => {
    const assessment = buildLegitimacyAssessment({
      entityOverview: { operationStage: "Growth" },
      contactDetails: { linkedin },
    })
    const linkedinItem = itemByKey(assessment, "digital_linkedin")

    expect(linkedinItem.present).toBe(true)
    expect(linkedinItem.state).toBe("valid")
    expect(linkedinItem.credit).toBe(1)
    expect(linkedinItem.evidence).toContain(expectedPath)
  })

  test("does not count a LinkedIn field containing a different platform URL", () => {
    const assessment = buildLegitimacyAssessment({
      entityOverview: { operationStage: "Growth" },
      contactDetails: { linkedin: "https://facebook.com/north-star" },
    })

    expect(itemByKey(assessment, "digital_linkedin").state).toBe("failed")
  })
})

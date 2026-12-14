import {
  getCohortRegisteredName,
  getDocumentValidationFunctionName,
} from "./documentValidation"

describe("getDocumentValidationFunctionName", () => {
  test.each([
    ["Business", "validateMyDocument"],
    ["Funder", "validateMyDocument"],
    ["Catalyst", "validateCatalystDocument"],
    ["CMF", "validateCMFDocument"],
  ])("selects the %s cohort validator", (profileType, functionName) => {
    expect(getDocumentValidationFunctionName(profileType)).toBe(functionName)
  })

  it("does not fall back to another cohort validator", () => {
    expect(() => getDocumentValidationFunctionName("Advisor")).toThrow(
      "Document validation is not configured for the Advisor cohort."
    )
  })

  it("uses the current SME onboarding form name", () => {
    expect(getCohortRegisteredName("Business", {
      entityOverview: {
        registeredName: "Onboarded SME (Pty) Ltd",
      },
    })).toBe("Onboarded SME (Pty) Ltd")
  })
})

export const getDocumentValidationFunctionName = (profileType) => {
  const validationFunctions = {
    Business: "validateMyDocument",
    Funder: "validateMyDocument",
    Catalyst: "validateCatalystDocument",
    CMF: "validateCMFDocument",
  }

  const functionName = validationFunctions[profileType]
  if (!functionName) {
    throw new Error(`Document validation is not configured for the ${profileType} cohort.`)
  }

  return functionName
}

export const getCohortRegisteredName = (profileType, profileData = {}) => {
  if (profileType === "Funder") {
    return profileData.fundManageOverview?.registeredName ||
      profileData.fundManageOverview?.tradingName ||
      profileData.fundManageOverview?.fundName ||
      ""
  }

  const entity = profileData.entityOverview || {}
  return entity.registeredName ||
    entity.organisationName ||
    entity.organizationName ||
    entity.tradingName ||
    entity.businessName ||
    ""
}

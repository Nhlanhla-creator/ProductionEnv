// Sample Universal Profiles (made up) for the BIG Score regression check. Not real companies.
const docs = (o) => o;
export const PROFILES = {
  newSme: {
    entityOverview: { registeredName: "Sample Start (Pty) Ltd", entityType: "SME", legalStructure: "(pty) Ltd", entitySize: "Micro", operationStage: "Startup", economicSectors: ["Construction"], yearsInOperation: "1", financialYearEnd: "2026-02" },
    productsServices: { offerings: [] }, ownershipManagement: { shareholders: [], directors: [] },
    legalCompliance: {}, financialOverview: {}, operationsOverview: {}, governance: {}, contactDetails: {}, declarationConsent: {},
  },
  oceanBlueLike: {
    entityOverview: { registeredName: "Sample Mine (Pty) Ltd", tradingName: "Sample Mine", registrationNumber: "2019/123456/07", entityType: "SME", legalStructure: "(pty) Ltd", entitySize: "Medium", operationStage: "Scaling", economicSectors: ["Mining"], operatingProvinces: ["Mpumalanga"], yearsInOperation: "6", financialYearEnd: "2026-02", businessDescription: "Contract mining and haulage." , memberOfAssociation: "Yes", industryAssociations: ["Minerals Council"] },
    brandAssets: { companyLogo: "logo.png", brandsOwned: "Yes" },
    productsServices: { offerings: [{ taxonomyLeafId: "x__contract-production-operations__load-and-haul", name: "Load and haul", isPrimary: true, offeringType: "Service" }], keyClients: [{ name: "Client A", industries: ["Mining"], growthPotential: "High" }] },
    ownershipManagement: { shareholders: [{ name: "A", shareholding: 51, race: "Black", gender: "Male", isYouth: false, nationality: "South African" }, { name: "B", shareholding: 49, race: "Black", gender: "Female" }], directors: [{ name: "A", roles: ["Chairperson"], execType: "Executive", race: "Black", gender: "Male", nationality: "South African", doa: "2019-03-01" }], executives: [{ name: "A", position: "CEO" }], growthAmbition: "Scale", ownerLed: "Yes", opennessToAdvice: "High" },
    legalCompliance: { taxNumber: "9123456789", vatStatus: "Registered", vatNumber: "4123456789", bbbeeLevel: "Level 2", uifStatus: "Registered", uifNumber: "U123", coidaNumber: "C123", payeNumber: "7123", pendingLegalJudgments: "No", cipcAnnualReturn: "Up to date" },
    operationsOverview: { premisesStatus: "Leased", leaseExpiryDate: "2028-01-01", hasBranches: "No", importExport: "No", operatesOnContract: "Yes", totalContractValue: "12000000", fullTimeStaff: "85", hasFormalProcedures: "Yes", multipleSuppliers: "Yes", threeSuccessfulDeliveries: "Yes", trackPerformanceMetrics: "Yes" },
    financialOverview: { generatesRevenue: "Yes", annualRevenue: "48000000", incomeTurnoverCurrent: "48000000", incomeTurnoverPrevious: "39000000", incomeGrossProfitCurrent: "12000000", incomeNetProfitCurrent: "3100000", balanceTotalAssetsCurrent: "30000000", balanceTotalLiabilitiesCurrent: "14000000", balanceEquityCurrent: "16000000", balanceCurrentAssetsCurrent: "9000000", balanceCurrentLiabilitiesCurrent: "6000000", hasFinancialStatements: "Yes", financialsAudited: "Yes", hasManagementAccounts: "Yes", hasAccountingSoftware: "Yes", booksUpToDate: "Yes", existingDebt: "Yes", hasOverdraft: "No", revenueTrend: "Growing", profitabilityStatus: "Profitable" },
    governance: { corePolicies: "Yes", riskRegister: "Yes", healthSafety: "Formal", employmentPractices: "Formal", strategicDirection: "Documented & shared", kpiMonitoring: "Defined KPIs + tracked regularly", riskIdentification: "Documented risk register" },
    contactDetails: { contactName: "C", businessPhone: "+27 11 000 0000", website: "https://example.com", physicalAddress: "1 Street, Witbank", linkedin: "https://linkedin.com/company/x" },
    declarationConsent: { accuracy: true, dataProcessing: true, termsConditions: true },
  },
  ngo: {
    entityOverview: { registeredName: "Sample Trust NPC", entityType: "NGO", legalStructure: "NPC", entitySize: "Small", operationStage: "Growth", economicSectors: ["Education & Training"], yearsInOperation: "8", focusAreas: ["Education"], financialYearEnd: "2026-03" },
    legalCompliance: { npoStatus: "Registered", npoNumber: "123-456 NPO", pboStatus: "Approved", taxNumber: "9000000000", section18aStatus: "Approved" },
    financialOverview: { philanthropicGrants: "2500000", corporateDonations: "800000", hasFinancialStatements: "Yes", financialsAudited: "Yes" },
    governance: { beneficiarySafeguarding: "Formal", complaintsMechanism: "Yes", restrictedFundsOversight: "Yes" },
    ownershipManagement: { governingBody: [{ name: "Chair", roles: ["Chairperson"] }] },
    operationsOverview: { hasSafeguardingPolicy: "Yes", activeVolunteers: "40" },
    declarationConsent: { accuracy: true, dataProcessing: true },
  },
};
void docs;

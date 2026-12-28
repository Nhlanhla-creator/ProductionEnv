/**
 * What happens on day 30 to every kind of record about a member (product owner's rule, 28 Dec 2026):
 * - market data is never removed, it is made anonymous. Market data is what BIG Insights and My Portfolio read;
 * - all personal data goes, and so does everything those two don't use;
 * - contracts and term sheets that another member holds stay as they are.
 *
 * Adding a new collection? Put its name in one of the lists below. A test (memberRecords.test.js) fails until you do.
 * Then run: node scripts/build-deletion-steps.cjs
 */

/** Each role's own profile records, saved under the member's id. Replaced by an anonymous copy. */
export const ROLE_RECORDS = {
  sme: ["universalProfiles"],
  procurement: ["universalProfiles"],
  investor: ["MyuniversalProfiles"],
  cmf: ["cmfProfiles", "MyuniversalProfiles"],
  catalyst: ["catalystProfiles"],
  programsponsor: ["programSponsorProfiles"],
  advisor: ["advisorProfiles"],
  intern: ["internProfiles"],
  associator: ["universalProfiles"], // the same record as SME/NGO and Corporate
}

/** The ids a profile is saved under: the member's id, and for a CMF also `{uid}_cmf`. */
export const profileIds = (name, uid) => (name === "cmfProfiles" ? [uid, `${uid}_cmf`] : [uid])

/** Market data that goes with a profile: kept, made anonymous. */
export const KEPT_WITH = {
  universalProfiles: ["bigEvaluations", "cap-table", "loan-repayments"],
  internProfiles: ["internEvaluations", "universityLinks"], // which university it was, with sharing off (catalyst round step 3)
}

/**
 * Deleted with a profile: `{name}/{uid}`, `{name}/{uid}_...`, any record whose userId is the member, and everything
 * saved below them (the whole digital twin, the Growth Suite, details read from CVs).
 */
export const DELETED_WITH = {
  universalProfiles: [
    "mos", "digitalTwinTenants", "userCVData", "companySummaries", "investorSmeAccess", "smeAccess",
    "financialData", "peopleData", "marketingData", "operationalKpis", "esgData", "dividend-history", "turnoverData", "employeeComposition",
    "governance", "governanceCalendar", "boardDirectors", "policies", "policyProcedures", "recoveryAreas", "risks", "riskData", "milestones", "smes",
    "visionMission", "businessModelCanvas", "adjustments", "chartPreferences", "campaign-roi", "creditAnalyses", "legitimacyVerdicts",
    "strategicClarityAnalysis", "businessModelCanvasAnalysis", "strategyOperationalisationAnalysis", "strategicRiskControlAnalysis", "changeAdaptabilityAnalysis",
    "Aisummaryreports", "summaryReports", "aiEvaluations", "aiProfileEvaluations", "aiFundabilityEvaluations", "aiFinancialEvaluations",
    "aiGovernanceEvaluation", "aiLeadershipEvaluation", "aiLegitimacyEvaluation", "aiOperationalEvaluations", "aiPitchEvaluations",
    "combinedEvaluations", "capitalNavigationEvaluations", "fundabilityEvaluations", "profileEvaluations", "leadershipEvaluations",
  ],
  internProfiles: [
    "internSummaries", "InternSummaryReports", "aiAcademicEvaluation", "aiPresentationEvaluation",
    "aiProfessionalSkillsEvaluation", "aiWorkExperienceEvaluation",
  ],
}
/** Company working records below users/{uid}, deleted with the company profile. The rest of users/{uid} goes with the last role. */
export const COMPANY_BELOW_USER = [
  "aiAnalyses", "cachedAnalyses", "companyHealth", "companyHealthAnalyses", "companyState", "costAgilityAnalyses", "esgAnalyses", "financialData",
  "liquidityAnalyses", "marketStructureAnalyses", "metricAnalyses", "peopleAnalyses", "performanceAnalyses", "pipelineDeals", "pipelineRecords",
  "riskAnalyses", "savedAnalyses", "savedCompanyHealthAnalyses", "savedESGAnalyses", "savedPeopleAnalyses", "savedRiskAnalyses", "solvencyScores", "summary",
]

/** Deleted with the last role, found the same three ways. */
export const DELETED_WITH_ACCOUNT = [
  "userPreferences", "paymentMethods", "calendarFeeds", "publicProfiles", "userContacts", "growthSuite", "aiCaseStudyPrompts", "smeProfiles",
  "sponsorProfiles", "businessCards", "catalystLeads", "cmfNotes", "notifications", "taxonomySuggestions", "responsivenessMetrics",
]
/** Deleted with the last role: the member's own working lists, by the field that names the owner. */
export const DELETED_BY_FIELD = {
  notifications: ["recipientId"],
  cohortNotes: ["catalystId"], investorNotes: ["investorId"], managedGroups: ["cmfUserId"], managedSMEs: ["cmfUserId"],
  cmfOnboardingDrafts: ["facilitatorId"], vaultDocuments: ["ownerId"], procurementInteractions: ["buyerId"], investorFirms: ["ownerId"],
  smseFundingMatches: ["smeId", "userId"], smseAdvisoryMatches: ["smeId", "userId"], internMatchResults: ["smeId", "userId", "internId", "applicantId"],
}
/** Kept with the last role as an anonymous copy under the member's id. */
export const KEPT_WITH_ACCOUNT = ["billingProfiles", "subscriptions"]

/** The member's own requests: what was asked for, when and for how much stays; the words, names and files go. By userId, or saved under the member's id. */
export const OWN_REQUESTS = ["fundingApplicationsV2", "fundingRequests", "advisoryApplicationsV2", "advisoryApplications", "internApplicationsV2", "productApplications"]
/** AI match lists saved under a request's id: deleted. */
export const BY_REQUEST = ["aiSecondaryMatches", "aiAdvisorMatches", "aiAdvisoryMatches"]

/** Records two members share: the other member keeps theirs, without this member's name, email or phone. */
export const SHARED_RECORDS = [
  "investorApplications", "smeApplications", "catalystApplications", "smeCatalystApplications", "supplierApplications", "SmeSupplierApplications",
  "SmeAdvisorApplications", "AdvisorApplications", "AdvisoryMatches", "SmeFunderMatches", "internshipApplications", "SmeInternApplications",
  "internApplications", "internshipRequest", "internshipRequests", "opportunitySubmissions",
  "cmfApplications", "cmfBusinessMatches", "cmfCatalystMatches", "cmfFunderMatches", "cmfActivities",
  "supplierReviews", "internshipRatings", "internReviews", "InternToSmsesRatings", "ratings",
  "cmfNotes", "cohortNotes", "investorNotes",
]
/** Calendars: a meeting with another member stays in their calendar without the name; an event nobody else is in is deleted. */
export const CALENDARS = ["smeCalendarEvents", "calendarEvents", "internCalendarEvents", "supplierCalendarEvents"]

/** Handled by their own steps in deletionSteps.js. */
export const OWN_STEP = ["users", "messages", "opportunities", "tenderBids", "tenderInvites", "bigPrism", "companies", "invitations", "fundingOpportunityIndex"]

/** Not removed, and why. */
export const LEFT_ALONE = {
  "contracts and term sheets stay (product owner, 28 Dec 2026)": ["ndas", "shared_nda"],
  "payment and consent records: how long to keep them is a question for legal": [
    "growthToolsPurchases", "payments", "orders", "cards", "voucherPurchases", "voucherRedemptions", "disputes", "termsAcceptance",
  ],
  "not about one member": [
    "adminTemplates", "admin_content", "admin_structure", "articles", "betaSignups", "doc_governance_checklist", "esdCohorts",
    "growth_content", "growth_structure", "ops_content", "ops_structure", "partners_content", "partners_data", "partners_structure",
    "pilots_content", "pilots_structure", "product_content", "product_structure", "qa_content", "qa_notifications", "reports_content",
    "reports_structure", "sprints", "sprint_tasks", "tech_content", "test", "universityRequests", "users_content", "users_structure", "vouchers",
  ],
}

/**
 * Not here on purpose: termsheets and support_termsheets are filed under the other side's id, so what is in this member's folder was
 * uploaded by somebody else about them; internship_termsheets holds contracts an intern still has. They stay (product owner, 28 Dec 2026).
 * File folders. "name" means name/{uid}; a folder that several roles share is written out with {uid} in it.
 */
export const ROLE_FOLDERS = {
  sme: ["universalProfile", "universalProfiles", "universalProfiles/documents", "company_logos", "logos", "company_letterhead", "org_structure", "cv_documents", "privateDocuments/{uid}/trusteeIds", "fundingApplications", "productApplications", "specifications"],
  procurement: ["universalProfile", "universalProfiles", "universalProfiles/documents", "specifications"],
  investor: ["MyuniversalProfile", "MyuniversalProfiles/documents"],
  cmf: ["cmfProfiles", "cmfDraftFiles", "MyuniversalProfile", "MyuniversalProfiles/documents"],
  catalyst: ["catalystProfiles", "termSheets"],
  programsponsor: ["programSponsorDocuments"],
  advisor: ["advisorProfile", "advisorProfiles", "advisorDocs", "privateDocuments/{uid}/advisorDocs"],
  intern: ["internProfiles"],
  associator: ["associatorProfiles"],
}
export const ACCOUNT_FOLDERS = ["privateDocuments", "cv_documents", "profile_images", "pictures", "signed_documents", "ndas", "messages", "documents", "users", "templates", "deliverables"]

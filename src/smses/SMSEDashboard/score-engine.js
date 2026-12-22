/**
 * A company's BIG Score from its records alone: no page, no browser, no database calls. The score cards use the same
 * functions, so the server and My BIG Score give the same number.
 *
 * records: {
 *   profile            universalProfiles/{uid}
 *   cvs                userCVData/{uid}/cvs, each with its id
 *   verdicts           legitimacyVerdicts/{uid}.verdicts
 *   applications       fundingApplicationsV2 of this company, each with its id
 *   financialStatements, businessPlan, pitchDeck, creditReport   the stored analyses, or null
 *   solvencyMetrics    users/{uid}/solvencyScores/{year}.rawMetrics, or null
 * }
 */
import { METHODOLOGY_VERSION, calculateOriginalBIG, resolveStage, universalGate, weightedBigScore } from "./big-score-methodology"
import { assessAll, bestOf, businessPlanFrom, creditReportFrom, financialStatementsFrom, isAppComplete, pitchDeckFrom, solvencyFrom, REQUIRED_FUNDING_SECTIONS } from "./capital-appeal-scoring"
import { buildComplianceAssessment } from "./compliance-scoring"
import { computeAll, scopedScore } from "./governance-scoring"
import { buildLegitimacyAssessment } from "./legitimacy-scoring"
import { buildOperationalAssessment } from "./operational-scoring"

export function scoreCompany({ profile, cvs = [], verdicts = {}, applications = [], financialStatements, businessPlan, pitchDeck, creditReport, solvencyMetrics }) {
  const compliance = buildComplianceAssessment(profile)
  const legitimacy = buildLegitimacyAssessment(profile, verdicts)
  const governance = computeAll(profile, cvs)
  const operational = buildOperationalAssessment(profile)

  const applied = applications.some((a) => isAppComplete(a)) || applications.some((a) => a.status === "submitted") || profile.applicationSubmitted === true
    || (!applications.length && REQUIRED_FUNDING_SECTIONS.every((k) => profile.completedSections?.[k] === true))
  const capital = bestOf(assessAll(profile, applications, {
    financialStatementsAnalysis: financialStatements ? financialStatementsFrom(financialStatements) : null,
    businessPlanAnalysis: businessPlan ? businessPlanFrom(businessPlan) : null,
    pitchDeckAnalysis: pitchDeck ? pitchDeckFrom(pitchDeck) : null,
    creditReportAnalysis: creditReport ? creditReportFrom(creditReport) : null,
    solvencyAnalysis: solvencyMetrics ? solvencyFrom(solvencyMetrics) : null,
    profileSecurity: profile.guarantees?.securityInstruments || [],
  }, applied, scopedScore(governance, "governance"))).assessment

  const scores = {
    compliance: compliance.score,
    legitimacy: legitimacy.totalScore,
    leadership: scopedScore(governance, "leadership"),
    operational: operational.totalScore,
    fundability: capital.totalScore,
  }
  const gate = universalGate(compliance.documents || [])
  const { stage, status: stageStatus } = resolveStage(profile)
  const { status } = calculateOriginalBIG({
    profileData: profile, complianceItems: compliance.documents || [],
    scores: { compliance: scores.compliance, legitimacy: scores.legitimacy, governanceLeadership: scores.leadership, operational: scores.operational, capitalAppeal: scores.fundability },
  })
  return {
    scores,
    status, // "assessed", "Provisional" or "Not assessed", as My BIG Score says it
    bigScore: weightedBigScore(scores, stage || "startup", gate.cap),
    stage: stage || null,
    stageStatus,
    gateCap: gate.cap,
    // Typed entries not yet checked count in full, so a score with any of these can still come down.
    unchecked: legitimacy.unverified.length,
    methodologyVersion: METHODOLOGY_VERSION,
  }
}

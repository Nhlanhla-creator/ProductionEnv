// Capital appeal scoring, with no page code, so the browser and the server work out the same number.
// Moved here unchanged from the score card (22 Dec 2026).
import { buildCapitalAppealAssessment, detectInstruments, scoreEnvironmentalStrength, scoreSocialStrength } from "./fundability-potential";
import { normalizeSolvencyScore } from "../MyGrowthTools/financial/data_utils/solvencyScoreUtils";

export const FUNDING_SECTION_LABELS = {
  applicationOverview: "Application Overview",
  useOfFunds: "Use of Funds",
  enterpriseReadiness: "Enterprise Readiness",
  guarantees: "Guarantees",
  growthPotential: "Growth Potential",
  socialImpact: "Social Impact",
  documentUpload: "Document Upload",
  declarationCommitment: "Declaration & Commitment",
};
export const REQUIRED_FUNDING_SECTIONS = Object.keys(FUNDING_SECTION_LABELS);
export const FUNDING_ROUTE = "/applications/funding";

// ─────────────────────────────────────────────────────────────────────────
// Funding applications (fundingApplicationsV2)
// ─────────────────────────────────────────────────────────────────────────

// An application counts once it is submitted or every required section is done.
export const isAppComplete = (a) =>
  a?.status === "submitted" ||
  REQUIRED_FUNDING_SECTIONS.every((k) => a?.completedSections?.[k] === true);

// The application's own answers replace the profile's, so each application is
// scored on what it actually says.
const withApplication = (pd, app) => ({
  ...pd,
  applicationOverview: app.applicationOverview ?? pd?.applicationOverview,
  useOfFunds: app.useOfFunds ?? pd?.useOfFunds,
  growthPotential: app.growthPotential ?? pd?.growthPotential,
  socialImpact: app.socialImpact ?? pd?.socialImpact,
});

// Security instruments: an application that stores its own list is scored on it;
// otherwise the profile's list stands. Relevance and availability are decided in
// the engine (summariseSecurity), per instrument — not here.
const securityFor = (app, profileSecurity = []) =>
  Array.isArray(app?.guarantees?.securityInstruments) ? app.guarantees.securityInstruments : profileSecurity;

const shortId = (id) => (id ? String(id).slice(-8).toUpperCase() : "");

const millis = (v) => (v?.toMillis ? v.toMillis() : v?.toDate ? v.toDate().getTime() : v ? new Date(v).getTime() || 0 : 0);

// Every qualifying application, assessed separately. With none, one profile-only
// assessment is returned so the headline still exists.
export const assessAll = (pd, apps, analyses, fallbackApplied, governancePercent = null) => {
  const { profileSecurity = [], ...engineAnalyses } = analyses;
  const qualifying = (apps || [])
    .filter(isAppComplete)
    .sort((x, y) => millis(y.lastUpdated) - millis(x.lastUpdated));

  return (qualifying.length ? qualifying : [null]).map((app) => {
    const merged = app ? withApplication(pd, app) : pd;
    const detected = detectInstruments(merged);
    const environmental = scoreEnvironmentalStrength(merged);
    const social = scoreSocialStrength(merged);
    const assessment = buildCapitalAppealAssessment({
      profileData: merged,
      hasAppliedForFunding: app ? true : fallbackApplied,
      instrumentGroups: detected.groups,
      unmappedInstruments: detected.unmapped,
      securityInstruments: securityFor(app, profileSecurity),
      governancePercent,
      environmentalPercent: environmental.percent == null ? 0 : environmental.percent,
      socialPercent: social.percent == null ? 0 : social.percent,
      environmentalBreakdown: environmental.breakdown || [],
      socialBreakdown: social.breakdown || [],
      ...engineAnalyses,
    });
    return {
      id: app?.id ?? null,
      app,
      shortId: shortId(app?.id),
      assessment,
      detected,
      instrument: assessment.application.instrument,
    };
  });
};

// The default selection: the strongest application view. Unscored ones rank last;
// ties keep the most recently updated (assessAll sorts newest first).

// The assessment that leads: the best application, or the profile alone.
export const bestOf = (results) =>
  results.reduce((b, c) => ((c.assessment.application.score ?? -1) > (b.assessment.application.score ?? -1) ? c : b));

// The stored analyses, as their own checks saved them, in the shape the scoring reads.
export const financialStatementsFrom = (d) => {
  const ev = d?.evaluation || {};
  return {
    breakdown: ev.breakdown || {}, overallScore: ev.overallScore ?? null, resilienceScore: ev.resilienceScore ?? null,
    summary: ev.summary || "", content: ev.content || "", files: d.files || ev.files || [],
    modelVersion: ev.modelVersion || d.modelVersion || "", evaluatedAt: ev.evaluatedAt || d.createdAt || "",
    operationStage: ev.operationStage || d.operationStage || "",
  };
};
export const businessPlanFrom = (d) => {
  const content = d?.evaluation?.content || "";
  const score = Math.round(d?.evaluation?.score || 0);
  return { score, content, isValid: score > 0 && content.trim().length > 0 };
};
export const pitchDeckFrom = (d) => {
  const content = d?.evaluation?.content || "";
  const score = d?.evaluation?.score || 0;
  return { score, operationalScore: d?.evaluation?.operationalScore || 0, content, isValid: score > 0 && content.trim().length > 0 };
};
export const creditReportFrom = (d) => {
  const ar = d?.evaluation?.analysisResult || {};
  const content = d?.evaluation?.content || "";
  const score = ar.creditScore ?? d?.evaluation?.score ?? 0;
  const label = ar.creditRating ?? d?.evaluation?.label ?? "";
  const isCreditReport = ar.isCreditReport ?? d?.evaluation?.isCreditReport ?? d?.isCreditReport ?? false;
  return {
    score, content, label, isCreditReport,
    negativeItems: ar.negativeItems ?? d?.evaluation?.negativeItems ?? d?.negativeItems ?? [],
    positiveItems: ar.positiveItems ?? d?.evaluation?.positiveItems ?? d?.positiveItems ?? [],
    overallAssessment: ar.overallAssessment ?? d?.evaluation?.overallAssessment ?? d?.overallAssessment ?? "",
    isValid: isCreditReport === true && score > 0 && content.trim().length > 0,
  };
};
export const solvencyFrom = (m) => {
  const nav = parseFloat(m.nav) || 0;
  const equityRatio = parseFloat(m.equityRatio) || 0;
  const debtToEquity = parseFloat(m.debtToEquity) || 0;

  let navScore = nav > 100 ? 100 : nav > 50 ? 90 : nav > 10 ? 80 : nav > 1 ? 60 : nav > 0 ? nav * 50 : 0;
  let equityScore =
    equityRatio >= 70 ? 95 : equityRatio >= 60 ? 85 : equityRatio >= 50 ? 75
    : equityRatio >= 40 ? 55 : equityRatio >= 30 ? 35 : Math.max(0, equityRatio);
  const dev = Math.abs(debtToEquity - 1.0);
  let dteScore = dev <= 0.3 ? 90 : dev <= 0.6 ? 75 : dev <= 1.0 ? 55 : dev <= 1.5 ? 35 : Math.max(0, 100 - dev * 10);

  const score = Math.round(navScore * 0.4 + equityScore * 0.35 + dteScore * 0.25);
  return {
    score,
    normalizedScore: normalizeSolvencyScore(score),
    nav, equityRatio, debtToEquity,
    debtToAssets: parseFloat(m.debtToAssets) || 0,
    interestCoverage: parseFloat(m.interestCoverage) || 0,
    isValid: score > 0,
  };
};

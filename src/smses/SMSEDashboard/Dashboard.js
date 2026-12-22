import { cachedCallable } from "../../ai/aiCache";

import { useState, useEffect, useMemo } from "react"
import { createPortal } from "react-dom"
import { useNavigate } from "react-router-dom"
import { DashboardHeader } from "./dashboard-header"
import { LegitimacyScoreCard } from "./legitimacy-score-card"
import { FundabilityScoreCard } from "./fundability-score-card"
import { ComplianceScoreCard } from "./compliance-score"
import { BigScoreCard } from "./big-score"
import { GovernanceLeadershipScoreCard } from "./governance-leadership-score-card"
import { OperationalStrengthScoreCard } from "./Operationalstrength"
import { CustomerReviewsCard } from "./customer-reviews-card"
import BigScoreView from "./BigScoreView"
import { useSettledScores } from "./useSettledScores"
import { rememberLatestScore } from "../../utils/latestScore"
import { askServerToSaveScore } from "../../services/saveScore"
import { buildComplianceAssessment } from "./compliance-score"
import { calculateOriginalBIG, universalGate } from "./big-score-methodology"
import { doc, getDoc, onSnapshot, setDoc, serverTimestamp } from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"
import { resolveProfileContext } from "../../utils/profile-context";
import { escapeHtml } from "../../utils/escapeHtml";
import { X, ChevronRight, Star, FileText, TrendingUp, Download, Bus, ArrowLeft, LayoutDashboard, ListChecks, Gauge } from 'lucide-react'
import "./Dashboard.css"

import { onAuthStateChanged, getAuth } from "firebase/auth"
import {
  collection,
  query,
  where,
  getDocs
} from "firebase/firestore";

// ─── ADDED FOR OPERATIONS SETUP ─────────────────────────────────────────
import OperationsSetupCard from "../../digitalTwin/components/OperationsSetupCard"
import { shouldShowTwinCard } from "../../digitalTwin/utils/detectTwinRelevance"
// ────────────────────────────────────────────────────────────────────────

const sendMessageToChatGPT = async (message) => {
  try {
    // Same prompt (same scores and evidence) → reuse the earlier summary.
    const resp = await cachedCallable("generateSummaryText", { prompt: message });
    const content = resp?.data?.content;
    if (!content) throw new Error("Empty response from summary function.");
    return content;
  } catch (err) {
    console.error("Callable error:", err);
    throw new Error(err?.message || "Failed to generate summary text.");
  }
};


/* Where a priority gets done (brief section 11): the improvement plan points, the modules do the work. */
const DESTINATIONS = [
  { test: /b-?bbee|cipc|registration|tax|sars|vat|coida|certificate|document|upload|share register|bank (letter|confirmation)|proof of address|\bids?\b/i, to: "/my-documents", label: "My Documents" },
  { test: /website|digital|online|social|marketing|brand/i, to: "/growth/marketing-studio", label: "Marketing Studio" },
  { test: /financial|management accounts|statements|budget|cash ?flow|credit/i, to: "/mos?module=finance", label: "Growth Suite: Finance" },
  { test: /safety|risk|operational|operations|controls|process|delivery|supplier continuity/i, to: "/mos?module=safety", label: "Growth Suite: Operations and safety" },
  { test: /governance|board|polic|compliance framework|oversight/i, to: "/mos?module=legal", label: "Growth Suite: Governance" },
  { test: /leadership|advisor|mentor|director experience|capability/i, to: "/requests/advisors", label: "Advisors and board members" },
  { test: /review|reference|testimonial|reputation/i, to: "/dashboard#reviews", label: "Customer reputation" },
  { test: /profile|section/i, to: "/profile", label: "My Profile" },
]
const destinationFor = (text = "") => DESTINATIONS.find((d) => d.test.test(text)) || { to: "/growth/improve-big-score", label: "Improve My BIG Score" }

export const SummaryReportCard = ({ userId: propUserId, styles = {}, viewOnly = false }) => {
  const [userId, setUserId] = useState(propUserId || null);
  const [reportData, setReportData] = useState(null);
  const [error, setError] = useState(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [topPriorities, setTopPriorities] = useState([]);
  const [prioritiesLoading, setPrioritiesLoading] = useState(false);
  const [improvementSummary, setImprovementSummary] = useState("");
  const [isGeneratingNew, setIsGeneratingNew] = useState(false);

  // ─── Auth ────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (propUserId) {
      setUserId(propUserId);
      return;
    }
    const auth = getAuth();
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUserId(user.uid);
      } else {
        setError("User not logged in");
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, [propUserId]);

  // ─── Main fetch flow ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!userId) return;

    const fetchData = async () => {
      setLoading(true);
      setError(null);

      try {
        const existingSummary = await loadSummaryFromFirebase(userId);
        if (existingSummary?.reportData) {
          setReportData(existingSummary.reportData);
          setTopPriorities(existingSummary.topPriorities || []);
          setImprovementSummary(existingSummary.improvementSummary || "");
        }

        const shouldTriggerNew = await checkAnyEvaluationTrigger(userId);

        if (shouldTriggerNew) {
          console.log("Trigger detected → generating new evaluation");
          setIsGeneratingNew(true);
          await generateNewEvaluation(userId);
          return;
        }

        if (existingSummary && existingSummary.reportData) {
          const summaryIsFallback = isFallbackSummary(existingSummary.improvementSummary);
          const reportHasData = hasValidEvaluationData(existingSummary.reportData);

          if (!summaryIsFallback && reportHasData) {
            console.log("Using cached summary from Firebase");
            setReportData(existingSummary.reportData);
            setTopPriorities(existingSummary.topPriorities || []);
            setImprovementSummary(existingSummary.improvementSummary || "");
            return;
          }

          console.log("Cached summary is a fallback → regenerating");
          await generateNewEvaluation(userId);
          return;
        }

        console.log("No existing summary found (new user) → generating from scratch");
        await generateNewEvaluation(userId);

      } catch (err) {
        console.error("fetchData error:", err);
        setError(err.message);
      } finally {
        setLoading(false);
        setIsGeneratingNew(false);
      }
    };

    fetchData();
  }, [userId]);

  // ─── Firebase helpers ────────────────────────────────────────────────────────

  const loadSummaryFromFirebase = async (userId) => {
    try {
      const summaryRef = doc(db, "Aisummaryreports", userId);
      const summarySnap = await getDoc(summaryRef);

      if (summarySnap.exists()) {
        const data = summarySnap.data();
        return {
          topPriorities: data.topPriorities || [],
          improvementSummary: data.improvementSummary || "",
          reportData: data.reportData || null,
          createdAt: data.createdAt,
          lastUpdated: data.lastUpdated,
        };
      }

      const [altSnap1, altSnap2] = await Promise.all([
        getDoc(doc(db, "users", userId, "summary", "latest")),
        getDoc(doc(db, "summaryReports", userId)),
      ]);

      if (altSnap1.exists()) return processSnapshotData(altSnap1);
      if (altSnap2.exists()) return processSnapshotData(altSnap2);

      return null;
    } catch (error) {
      console.error("loadSummaryFromFirebase error:", error.message);
      return null;
    }
  };

  const processSnapshotData = (snap) => {
    const data = snap.data();
    return {
      topPriorities: data.topPriorities || [],
      improvementSummary: data.improvementSummary || "",
      reportData: data.reportData || null,
      createdAt: data.createdAt,
      lastUpdated: data.lastUpdated,
    };
  };

  const saveSummaryToFirebase = async (userId, summaryData) => {
    try {
      const summaryRef = doc(db, "Aisummaryreports", userId);
      await setDoc(summaryRef, {
        ...summaryData,
        createdAt: serverTimestamp(),
        lastUpdated: serverTimestamp(),
      }, { merge: true });
      console.log("Summary saved to Firebase");
    } catch (error) {
      console.error("saveSummaryToFirebase error:", error);
      throw error;
    }
  };

  const ALL_TRIGGER_FLAGS = [
    "triggerComplianceEvaluation",
    "triggerLegitimacyEvaluation",
    "triggerGovernanceEvaluation",
    "triggerLeadershipEvaluation",
    "triggerOperationalEvaluation",
    "triggerFundabilityEvaluation",
  ];

  const checkAnyEvaluationTrigger = async (userId) => {
    try {
      const profileRef = doc(db, "universalProfiles", userId);
      const profileSnap = await getDoc(profileRef);
      if (!profileSnap.exists()) return false;
      const data = profileSnap.data();
      return ALL_TRIGGER_FLAGS.some((flag) => data[flag] === true);
    } catch (error) {
      console.error("checkAnyEvaluationTrigger error:", error);
      return false;
    }
  };

  // ─── Validation helpers ──────────────────────────────────────────────────────

  const isFallbackSummary = (summary) => {
    if (!summary || summary.trim().length === 0) return true;
    const fallbackPhrases = [
      "unavailable",
      "using fallback",
      "unable to generate",
      "pending",
      "basic evaluation",
      "no data",
      "basic evaluation pending",
    ];
    const lower = summary.toLowerCase();
    return fallbackPhrases.some((phrase) => lower.includes(phrase));
  };

  const hasValidEvaluationData = (reportData) => {
    if (!reportData) return false;
    const hasScores =
      reportData.overallScore > 0 ||
      reportData.leadershipScore > 0 ||
      reportData.operationalScore > 0;
    const hasStructuredContent =
      reportData.structuredContent &&
      Object.keys(reportData.structuredContent).length > 0;
    return hasScores || hasStructuredContent;
  };

  // ─── Score helpers ───────────────────────────────────────────────────────────

  const getScoreLevel = (score) => {
    if (score >= 85) return { level: "Highly Fundable", color: "#4CAF50" };
    if (score >= 70) return { level: "Fundable", color: "#8BC34A" };
    if (score >= 55) return { level: "Moderately Fundable", color: "#FF9800" };
    if (score >= 40) return { level: "Low Fundability", color: "#FF5722" };
    return { level: "Not Ready for Funding", color: "#F44336" };
  };

  // ─── Generation ──────────────────────────────────────────────────────────────

  const generateNewEvaluation = async (userId) => {
    try {
      console.log("generateNewEvaluation → userId:", userId);

      const newReportData = {
        generatedDate: new Date().toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        }),
        overallScore: 0,
        bigScore: 0,
        fundabilityStatus: "Assessment Incomplete",
        leadershipScore: 0,
        operationalScore: 0,
        weightedAverageScore: 0,
        detailedScores: [],
        improvementSuggestions: [],
        structuredContent: {},
        aiEvaluations: {},
        missingSections: [],
      };

      const availableData = {
        combinedEvaluations: false,
        fundability: false,
        legitimacy: false,
        profile: false,
        governance: false,
        leadership: false,
        operational: false,
      };

      const combinedQuery = query(
        collection(db, "combinedEvaluations"),
        where("userId", "==", userId)
      );
      const combinedSnap = await getDocs(combinedQuery);

      if (!combinedSnap.empty) {
        availableData.combinedEvaluations = true;
        const combinedData = combinedSnap.docs[0].data();
        newReportData.structuredContent = combinedData.structuredContent || {};
        newReportData.overallScore = combinedData.combinedScore || 0;
        newReportData.fundabilityStatus =
          combinedData.status || getScoreLevel(newReportData.overallScore).level;
      }

      const [fundSnap, legitSnap, profileSnap, governanceSnap, leadershipSnap, operationalSnap, bigEvalSnap] =
  await Promise.all([
    getDoc(doc(db, "aiFundabilityEvaluations", userId)),
    getDoc(doc(db, "aiLegitimacyEvaluation", userId)),
    getDoc(doc(db, "universalProfiles", userId)),
    getDoc(doc(db, "aiGovernanceEvaluation", userId)),
    getDoc(doc(db, "aiLeadershipEvaluation", userId)),
    getDoc(doc(db, "aiOperationalEvaluations", userId)),
    getDoc(doc(db, "bigEvaluations", userId)),
  ]);
if (bigEvalSnap.exists()) {
  const bigEvalData = bigEvalSnap.data();
  const scores = bigEvalData.scores || {};
  newReportData.bigScore            = scores.bigScore       ?? 0;
  newReportData.overallScore        = scores.bigScore       ?? newReportData.overallScore;
  newReportData.leadershipScore = scores.leadership ?? newReportData.leadershipScore;
  newReportData.operationalScore    = scores.operational    ?? newReportData.operationalScore;
  newReportData.complianceScore     = scores.compliance     ?? 0;
  newReportData.legitimacyScore     = scores.legitimacy     ?? 0;
  newReportData.fundabilityScore    = scores.fundability    ?? 0;
  newReportData.fundabilityStatus   = getScoreLevel(scores.bigScore ?? 0).level;
  newReportData.smeName             = bigEvalData.smeName   || "";
  newReportData.scoresLastUpdated   = scores.lastUpdated    || "";
  availableData.combinedEvaluations = true;
}
      if (fundSnap.exists()) {
        availableData.fundability = true;
        newReportData.aiEvaluations.fundability = fundSnap.data();
      } else {
        newReportData.missingSections.push("Capital Appeal");
      }

      if (legitSnap.exists()) {
        availableData.legitimacy = true;
        newReportData.aiEvaluations.legitimacy = legitSnap.data();
      } else {
        newReportData.missingSections.push("Legitimacy Evaluation");
      }

      if (profileSnap.exists()) {
  const profileData = profileSnap.data();
  availableData.profile = true;
  newReportData.aiEvaluations.profile = profileData;
  if (!bigEvalSnap.exists()) {
    newReportData.overallScore = profileData.bigScore || newReportData.overallScore;
    if (!availableData.combinedEvaluations) {
      newReportData.fundabilityStatus = getScoreLevel(newReportData.overallScore).level;
    }
  }

  const complianceRubric = [
    {
      label: "CIPC business registration",
      compulsory: true,
      verified: profileData.verification?.registrationCertificate?.status === "verified",
      message: profileData.verification?.registrationCertificate?.message || "",
    },
    {
      label: "SARS tax compliance status",
      compulsory: true,
      verified: profileData.verification?.taxClearanceCert?.status === "verified",
      message: profileData.verification?.taxClearanceCert?.message || "",
    },
    {
      label: "B-BBEE certification",
      compulsory: true,
      verified: profileData.verification?.bbbeeCert?.status === "verified",
      message: profileData.verification?.bbbeeCert?.message || "",
    },
    {
      label: "Business Bank Account",
      compulsory: false,
      verified: !!(
        profileData.fundingDocuments?.bankConfirmation ||
        profileData.documents?.bankConfirmation ||
        profileData.financialOverview?.bankAccount
      ),
      message: "",
    },
    {
      label: "Ownership/Shareholding Structure",
      compulsory: true,
      verified: profileData.verification?.shareRegister?.status === "verified",
      message: profileData.verification?.shareRegister?.message || "",
    },
    {
      label: "Verified Address & Director ID",
      compulsory: true,
      verified: profileData.verification?.certifiedIds?.status === "verified",
      message: profileData.verification?.certifiedIds?.message || "",
    },
    {
      label: "Complete business profile",
      compulsory: false,
      verified: (() => {
        const totalSections = [
          "instructions", "entityOverview", "ownershipManagement",
          "contactDetails", "legalCompliance", "productsServices",
          "howDidYouHear", "documents", "declarationConsent",
        ];
        const completed = totalSections.filter(k => profileData.completedSections?.[k]).length;
        return (completed / totalSections.length) >= 0.8;
      })(),
      message: "",
    },
  ];

  const multipleDocFields = [
    { key: "CV_multiple", label: "CV" },
    { key: "cv_multiple", label: "CV" },
    { key: "IDs of Directors & Shareholders_multiple", label: "Director/Shareholder ID" },
    { key: "guaranteeContract_multiple", label: "Guarantee/Contract" },
    { key: "industryAccreditationDocs_multiple", label: "Industry Accreditation" },
    { key: "loanAgreements_multiple", label: "Loan Agreement" },
  ];

  const rejectedDocs = [];
  for (const { key, label } of multipleDocFields) {
    const entries = profileData.documents?.[key] || profileData[key] || [];
    for (const entry of entries) {
      if (["name_mismatch", "wrong_type", "expired", "rejected"].includes(entry.status)) {
        rejectedDocs.push({
          label,
          status: entry.status,
          message: entry.message || "",
          person: entry.directorName || entry.executiveName || entry.personName || "",
          role: entry.roleLabel || entry.role || "",
        });
      }
    }
  }

  newReportData.complianceRubric = complianceRubric;
  newReportData.rejectedDocs = rejectedDocs;
}

      if (governanceSnap.exists()) {
        availableData.governance = true;
        newReportData.aiEvaluations.governance = governanceSnap.data() || {};
      } else {
        newReportData.missingSections.push("Governance Strength Evaluation");
      }

      if (leadershipSnap.exists()) {
        availableData.leadership = true;
        newReportData.aiEvaluations.leadership = leadershipSnap.data() || {};
      } else {
        newReportData.missingSections.push("Leadership Evaluation");
      }

      if (operationalSnap.exists()) {
        availableData.operational = true;
        newReportData.aiEvaluations.operational = operationalSnap.data() || {};
      } else {
        newReportData.missingSections.push("Operational Strength Evaluation");
      }

      const scores = [];
      if (newReportData.leadershipScore) scores.push(newReportData.leadershipScore);
      if (newReportData.operationalScore) scores.push(newReportData.operationalScore);

      if (scores.length > 0 && !availableData.combinedEvaluations) {
        newReportData.weightedAverageScore =
          scores.reduce((a, b) => a + b, 0) / scores.length;
        if (!availableData.combinedEvaluations) {
          newReportData.overallScore = newReportData.weightedAverageScore;
          newReportData.fundabilityStatus = getScoreLevel(
            newReportData.overallScore
          ).level;
        }
      }

      if (newReportData.structuredContent.governance?.rawContent) {
        newReportData.detailedScores = [
          ...newReportData.detailedScores,
          ...extractScoresFromMarkdown(
            newReportData.structuredContent.governance.rawContent
          ),
        ];
      }
      if (newReportData.structuredContent.leadership?.rawContent) {
        newReportData.detailedScores = [
          ...newReportData.detailedScores,
          ...extractScoresFromMarkdown(
            newReportData.structuredContent.leadership.rawContent
          ),
        ];
      }
      if (newReportData.structuredContent.profileEvaluation?.breakdown) {
        newReportData.detailedScores = [
          ...newReportData.detailedScores,
          ...Object.entries(
            newReportData.structuredContent.profileEvaluation.breakdown
          ).map(([category, score]) => ({
            category,
            score,
            maxScore: getMaxScoreForProfileCategory(category),
            rationale: `${category} scored ${score} out of ${getMaxScoreForProfileCategory(category)}`,
          })),
        ];
      }

      newReportData.improvementSuggestions = getImprovementSuggestions(
        newReportData.structuredContent
      );

      if (newReportData.missingSections.length > 0) {
        newReportData.improvementSuggestions.push({
          category: "Complete Missing Evaluations",
          suggestions: [
            `The following evaluations are missing: ${newReportData.missingSections.join(", ")}.`,
            "Complete these evaluations for a more comprehensive analysis.",
          ],
        });
      }

      const hasAnyData = Object.values(availableData).some((v) => v);
      if (hasAnyData) {
        await generateAIInsights(newReportData, userId);
      } else {
        await generateBasicAIInsights(newReportData, userId);
      }
    } catch (error) {
      console.error("generateNewEvaluation error:", error);
      throw error;
    }
  };

  const generateBasicAIInsights = async (reportData, userId) => {
    const fallbackPriorities = [
      {
        title: "Complete Business Profile",
        description:
          "Fill out all sections of your organisation's profile to get comprehensive evaluation insights.",
      },
      {
        title: "Upload Business Documents",
        description:
          "Upload your documents for detailed AI analysis and recommendations.",
      },
      {
        title: "Financial Documentation",
        description:
          "Provide financial statements and projections to improve your fundability assessment.",
      },
    ];

    const basicSummary =
      "### Complete Your Profile\n- Fill out all business profile sections\n- Upload required documents\n- Provide financial information\n\n### Next Steps\n- Complete document upload for compliance\n- Submit leadership structure for review\n- Ensure all compliance requirements are met";

    setReportData((previous) => previous || reportData);
    setTopPriorities((previous) => previous.length ? previous : fallbackPriorities);
    setImprovementSummary((previous) => previous || basicSummary);
  };

  const generateAIInsights = async (reportData, userId) => {
    if (!reportData?.aiEvaluations) return;

   const complianceRubricText = (reportData.complianceRubric || [])
  .map(doc =>
    `- [${doc.verified ? "✓ Verified" : "✗ Missing"}] ${doc.compulsory ? "(Required) " : ""}${doc.label}${doc.message ? ` — ${doc.message}` : ""}`
  )
  .join("\n");

const rejectedDocsText = (reportData.rejectedDocs || []).length
  ? (reportData.rejectedDocs)
      .map(doc =>
        `- [${doc.status.toUpperCase()}] ${doc.label}${doc.person ? ` for ${doc.person}${doc.role ? ` (${doc.role})` : ""}` : ""}: ${doc.message}`
      )
      .join("\n")
  : "No rejected documents.";

  const scoreSummaryText = `
Compliance: ${reportData.complianceScore ?? "N/A"}
Legitimacy: ${reportData.legitimacyScore ?? "N/A"}
Leadership: ${reportData.leadershipScore ?? "N/A"}
Operational Strength: ${reportData.operationalScore ?? "N/A"}
Capital Appeal (Financial, Environmental, Social and Governance Strength): ${reportData.fundabilityScore ?? "N/A"}
`.trim();

const combinedText = `
Score Summary (from bigEvaluations):
${scoreSummaryText}

Capital Appeal Analysis:
${reportData.aiEvaluations.fundability?.result || ""}

Governance Strength Evaluation (part of Capital Appeal):
${reportData.aiEvaluations.governance?.result || ""}

AI Legitimacy Analysis:
${reportData.aiEvaluations.legitimacy?.result || ""}

Leadership Evaluation:
${reportData.aiEvaluations.leadership?.result || ""}

Operational Strength Evaluation:
${reportData.aiEvaluations.operational?.result || ""}

Compliance Score Breakdown:
${complianceRubricText}

Rejected/Flagged Documents:
${rejectedDocsText}
`.trim();

    setPrioritiesLoading(true);

    try {
      const priorityPrompt = `
You are an expert business analyst specializing in fundability assessment. Based on the comprehensive business evaluations provided below, identify the TOP 3 MOST CRITICAL PRIORITIES that this business needs to address immediately to improve their fundability and investment readiness.

EVALUATIONS:
${combinedText}

RESPONSE FORMAT:
{
  "priorities": [
    { "title": "Priority 1", "description": "Short, specific action." },
    { "title": "Priority 2", "description": "Short, specific action." },
    { "title": "Priority 3", "description": "Short, specific action." }
  ]
}

Respond only with valid JSON.
      `.trim();

      const prioritiesResponse = await sendMessageToChatGPT(priorityPrompt);

      let newTopPriorities = [];
      try {
        const jsonMatch =
          prioritiesResponse.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/) || [];
        const cleaned = jsonMatch[1] || prioritiesResponse;
        const parsed = JSON.parse(cleaned);
        if (parsed?.priorities?.length === 3) {
          newTopPriorities = parsed.priorities;
        } else {
          throw new Error("Invalid priorities format");
        }
      } catch (err) {
        console.warn("Priorities parse fallback:", err);
        newTopPriorities = generateIntelligentFallback(reportData);
      }

      const summaryPrompt = `
You are an expert business analyst. Summarize key improvement areas grouped under each heading below.

### AI Capital Appeal Analysis
- [Improvement 1]
- [Improvement 2]

### Governance Strength Evaluation
- [Improvement 1]
- [Improvement 2]

### AI Legitimacy Analysis
- [Improvement 1]
- [Improvement 2]

### Leadership Evaluation
- [Improvement 1]
- [Improvement 2]

### Operational Strength Evaluation
- [Improvement 1]
- [Improvement 2]

if neccessary, list more improvement areas under each section, but keep it concise.

### Compliance Score
- List each missing required document and what the business needs to do to get it verified.
- For each rejected or flagged document, name who it belongs to, the rejection reason, and corrective action needed.
- Note any documents that are verified as positive progress.

Keep it concise, professional, and actionable.
`.trim();

      const summaryResponse = await sendMessageToChatGPT(
        summaryPrompt + "\n\n" + combinedText
      );
      if (!summaryResponse.trim()) {
        throw new Error("The summary service returned an empty summary.");
      }

      await saveSummaryToFirebase(userId, {
        reportData,
        topPriorities: newTopPriorities,
        improvementSummary: summaryResponse,
        userId,
      });
      setReportData(reportData);
      setTopPriorities(newTopPriorities);
      setImprovementSummary(summaryResponse);
    } catch (err) {
      console.error("generateAIInsights error:", err);
      throw err;
    } finally {
      setPrioritiesLoading(false);
    }
  };

  const generateIntelligentFallback = (reportData) => {
    const scores = {
      leadership: reportData.leadershipScore || 0,
      operational: reportData.operationalScore || 0,
      overall: reportData.overallScore || 0,
    };

    const sortedScores = Object.entries(scores).sort(([, a], [, b]) => a - b);

    const priorityMap = {
      leadership: {
        title: "Leadership",
        description:
          "Strengthen leadership credentials, role coverage and the operating team to build investor confidence. Board and governance structure are addressed under Capital Appeal.",
      },
      operational: {
        title: "Operational Strength",
        description:
          "Shore up supplier continuity, premises fit, delivery reliability, and safety/compliance procedures to demonstrate you can execute reliably.",
      },
      overall: {
        title: "Overall Readiness",
        description:
          "Address fundamental business readiness issues across planning, presentation, and operational capabilities to improve fundability.",
      },
    };

    const commonPriorities = [
      {
        title: "Financial Modeling",
        description:
          "Develop comprehensive financial projections with realistic assumptions and a clear path to profitability to meet investor requirements.",
      },
      {
        title: "Market Validation",
        description:
          "Provide concrete evidence of market demand through customer testimonials, pilot programs, or pre-orders to reduce investment risk.",
      },
      {
        title: "Competitive Edge",
        description:
          "Clearly articulate your unique value proposition and sustainable competitive advantages to differentiate from alternatives.",
      },
    ];

    const result = [];
    for (const [scoreType] of sortedScores) {
      if (result.length >= 3) break;
      if (priorityMap[scoreType]) result.push(priorityMap[scoreType]);
    }
    for (const cp of commonPriorities) {
      if (result.length >= 3) break;
      if (!result.some((r) => r.title === cp.title)) result.push(cp);
    }
    return result.slice(0, 3);
  };

  const extractScoresFromMarkdown = (markdown) => {
    const scoreRegex = /\| (.+?) \| (\d) \|/g;
    return [...markdown.matchAll(scoreRegex)].map((match) => ({
      category: match[1],
      score: parseInt(match[2]) * 20,
      maxScore: 100,
      rationale: `${match[1]} scored ${parseInt(match[2])} out of 5`,
    }));
  };

  const getMaxScoreForProfileCategory = (category) => {
    const maxScores = {
      leadership: 15,
      financialReadiness: 5,
      financialStrength: 5,
      operationalStrength: 15,
      guarantees: 10,
      impact: 10,
      governance: 15,
    };
    return maxScores[category] || 5;
  };

  const getImprovementSuggestions = (structuredContent) => {
    const suggestions = [];
    if (structuredContent.governance?.rawContent) {
      const match = structuredContent.governance.rawContent.match(
        /### 3\. Improvement Suggestions.*?### 4/s
      );
      if (match) {
        suggestions.push({
          category: "Governance Improvements",
          suggestions: match[0]
            .split("\n")
            .filter((l) => l.trim().startsWith("-") || l.trim().startsWith("•"))
            .map((l) => l.replace(/^[-•]\s*/, "").trim()),
        });
      }
    }
    if (structuredContent.leadership?.rawContent) {
      const match = structuredContent.leadership.rawContent.match(
        /### 4\. Key Improvement Suggestions.*?### 5/s
      );
      if (match) {
        suggestions.push({
          category: "Leadership Improvements",
          suggestions: match[0]
            .split("\n")
            .filter((l) => l.trim().startsWith("-") || l.trim().startsWith("•"))
            .map((l) => l.replace(/^[-•]\s*/, "").trim()),
        });
      }
    }
    if (structuredContent.profileEvaluation?.summaryRecommendation) {
      suggestions.push({
        category: "Profile Evaluation",
        suggestions: [structuredContent.profileEvaluation.summaryRecommendation],
      });
    }
    return suggestions.length > 0
      ? suggestions
      : [
          {
            category: "General Improvements",
            suggestions: [
              "Refine executive summary",
              "Add detailed projections",
              "Clarify team strengths",
            ],
          },
        ];
  };

  const handleDownloadReport = () => {
    if (!reportData) return;

    const formatImprovementSummary = (summary) =>
      summary
        .replace(
          /### (.*?)$/gm,
          '<h3 style="color: #372C27; font-size: 1.3rem; font-weight: 600; margin: 25px 0 15px 0; padding-bottom: 10px; border-bottom: 2px solid #6B6B6B;">$1</h3>'
        )
        .replace(
          /\*\*(.*?)\*\*/g,
          '<strong style="color: #372C27; font-weight: 600;">$1</strong>'
        )
        .replace(
          /^- (.*?)$/gm,
          '<div style="margin: 10px 0; padding-left: 20px; position: relative; line-height: 1.6;"><span style="position: absolute; left: 0; color: #372C27; font-weight: bold;">•</span>$1</div>'
        )
        .replace(/\n/g, "<br>");

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>BIG Fundability Report</title>
        <style>
          body { font-family: 'Segoe UI', sans-serif; background: #f8f9fa; padding: 20px; color: #333; }
          .container { max-width: 800px; margin: 0 auto; background: white; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.1); overflow: hidden; }
          .header { background: linear-gradient(135deg, #372C27 0%, #1C1C1C 100%); color: white; padding: 40px 30px; text-align: center; }
          .report-title { font-size: 2.2rem; font-weight: 700; margin-bottom: 8px; }
          .report-date { font-size: 1rem; opacity: 0.9; }
          .content { padding: 40px 30px; }
          .scores-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-bottom: 40px; }
          .score-card { text-align: center; padding: 20px; background: #f8f9fa; border-radius: 12px; border: 1px solid #e9ecef; }
          .score-value { font-size: 2rem; font-weight: 700; color: #372C27; margin-bottom: 5px; }
          .score-label { font-size: 0.9rem; color: #6c757d; font-weight: 500; }
          .improvement-content { background: #f8f9fa; border-radius: 12px; padding: 30px; border: 1px solid #e9ecef; line-height: 1.7; }
          .status-badge { display: inline-block; padding: 8px 16px; background: rgba(255,152,0,0.1); color: #ff9800; border-radius: 20px; border: 1px solid rgba(255,152,0,0.3); font-weight: 600; font-size: 0.9rem; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div style="font-size:1.5rem;font-weight:700;margin-bottom:10px;">📊 BIG Analytics</div>
            <h1 class="report-title">Business Evaluation Summary Report</h1>
            <p class="report-date">Generated on ${reportData.generatedDate}</p>
          </div>
          <div class="content">
            <div class="scores-grid">

<div class="score-card"><div class="score-value">${reportData.complianceScore ?? 0}%</div><div class="score-label">Compliance</div></div>
<div class="score-card"><div class="score-value">${reportData.legitimacyScore ?? 0}</div><div class="score-label">Legitimacy</div></div>
<div class="score-card"><div class="score-value">${reportData.leadershipScore ?? 0}</div><div class="score-label">Leadership</div></div>
<div class="score-card"><div class="score-value">${reportData.operationalScore ?? 0}</div><div class="score-label">Operational Strength</div></div>
<div class="score-card"><div class="score-value">${reportData.fundabilityScore ?? 0}</div><div class="score-label">Capital Appeal</div></div>
            </div>
            <div style="text-align:center;margin-bottom:30px;"><span class="status-badge">Status: ${reportData.fundabilityStatus}</span></div>
            <h2 style="font-size:1.8rem;color:#1C1C1C;margin-bottom:20px;font-weight:600;">Key Improvement Areas</h2>
            <div class="improvement-content">
              ${improvementSummary ? formatImprovementSummary(improvementSummary) : "<p>No recommendations available.</p>"}
            </div>
            <div style="text-align:center;padding-top:30px;border-top:1px solid #e9ecef;color:#6c757d;font-size:0.9rem;">
              <p>Generated by BIG Analytics on ${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;

    const blob = new Blob([htmlContent], { type: "text/html" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `BIG-Fundability-Report-${new Date().toISOString().split("T")[0]}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };

  const retrySummaryGeneration = async () => {
    if (!userId || isGeneratingNew) return;
    setError(null);
    setIsGeneratingNew(true);
    try {
      await generateNewEvaluation(userId);
    } catch (err) {
      setError(err.message || "Failed to generate a new summary.");
    } finally {
      setIsGeneratingNew(false);
    }
  };

  /* BIG Intelligence (brief of 14 Dec 2026): a light, readable panel. Priorities are shown in full, each with
     a "Go" link to where the work is done. The AI text itself is unchanged; summaries are written by the
     summary function and saved, so the panel shows the last saved one when a new one can't be made. */
  const panel = { background: "#FFFFFF", border: "1px solid #E4E4E4", borderRadius: 16, padding: 22, color: "#1C1C1C", fontFamily: "Inter, system-ui, sans-serif", minWidth: 0 };
  const header = (
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
      <span aria-hidden="true" style={{ width: 38, height: 38, borderRadius: 10, display: "grid", placeItems: "center", background: "#E3F1F4", color: "#2F7A8C", flexShrink: 0 }}>
        <TrendingUp size={19} />
      </span>
      <div style={{ minWidth: 0 }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#1C1C1C" }}>BIG Intelligence</h2>
        <p style={{ margin: 0, fontSize: 12.5, color: "#6B6B6B" }}>Your personalised credibility analysis{reportData?.generatedDate ? ` · ${reportData.generatedDate}` : ""}</p>
      </div>
    </div>
  );

  if (loading && !reportData) {
    return (
      <section style={panel}>
        {header}
        <div style={{ display: "grid", gap: 10 }}>
          {[0, 1, 2].map((k) => <div key={k} style={{ height: 54, borderRadius: 12, background: "#F6F5F2" }} />)}
          <span style={{ fontSize: 13, color: "#6B6B6B" }}>{isGeneratingNew ? "BIG is reading your latest evidence…" : "Loading your analysis…"}</span>
        </div>
      </section>
    );
  }

  if (!reportData) {
    return (
      <section style={panel}>
        {header}
        <p style={{ margin: "0 0 12px", fontSize: 14, color: "#372C27" }}>
          {error ? "Your analysis couldn't be prepared just now." : "Your analysis appears once your profile and documents are in."}
        </p>
        {error && (
          <button onClick={retrySummaryGeneration} disabled={isGeneratingNew}
            style={{ minHeight: 40, padding: "0 14px", borderRadius: 10, border: "1px solid #E4E4E4", background: "#fff", color: "#372C27", fontWeight: 600, cursor: "pointer" }}>
            {isGeneratingNew ? "Trying again…" : "Try again"}
          </button>
        )}
      </section>
    );
  }

  return (
    <>
      <section className="summary-report-card" style={{ ...panel, ...styles }}>
        {header}

        {error && (
          <div role="status" style={{ margin: "0 0 12px", padding: "8px 12px", borderRadius: 10, background: "#FFF1DC", color: "#372C27", fontSize: 13, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span style={{ flex: 1, minWidth: 180 }}>Showing your last saved analysis. A new one couldn't be made just now.</span>
            <button onClick={retrySummaryGeneration} disabled={isGeneratingNew} style={{ minHeight: 32, padding: "0 10px", borderRadius: 8, border: "1px solid #E4E4E4", background: "#fff", cursor: "pointer", fontWeight: 600 }}>
              {isGeneratingNew ? "Trying…" : "Try again"}
            </button>
          </div>
        )}

        <div style={{ fontSize: 13, fontWeight: 700, color: "#372C27", marginBottom: 8 }}>Your top three priorities</div>
        {prioritiesLoading ? (
          <div style={{ fontSize: 13, color: "#6B6B6B", padding: "12px 0" }}>Working out your priorities…</div>
        ) : (
          <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
            {topPriorities.slice(0, 3).map((priority, index) => {
              const dest = destinationFor(`${priority.title} ${priority.description}`);
              return (
                <li key={index} style={{ display: "grid", gridTemplateColumns: "30px minmax(0,1fr) auto", gap: 10, alignItems: "start", padding: "12px", borderRadius: 12, border: "1px solid #E4E4E4" }}>
                  <span aria-hidden="true" style={{ width: 26, height: 26, borderRadius: 999, display: "grid", placeItems: "center", background: "#1C1C1C", color: "#fff", fontSize: 13, fontWeight: 700 }}>{index + 1}</span>
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: "block", fontWeight: 700, fontSize: 14, color: "#1C1C1C" }}>{priority.title}</span>
                    <span style={{ display: "block", fontSize: 13, color: "#372C27", lineHeight: 1.45, marginTop: 2 }}>{priority.description}</span>
                    {dest && <span style={{ display: "block", fontSize: 12, color: "#6B6B6B", marginTop: 4 }}>Done in {dest.label}</span>}
                  </span>
                  {dest && !viewOnly && (
                    <button onClick={() => { window.location.href = dest.to; }}
                      style={{ minHeight: 34, padding: "0 12px", borderRadius: 8, border: "1px solid #754A2D", background: "#fff", color: "#754A2D", fontWeight: 600, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap" }}>
                      Go
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        )}

        <button onClick={() => setShowReportModal(true)}
          style={{ marginTop: 14, width: "100%", minHeight: 44, borderRadius: 10, border: "1px solid #E4E4E4", background: "#F6F5F2", color: "#1C1C1C", fontWeight: 700, fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
          <FileText size={16} /> Read the full analysis
        </button>
        <p style={{ margin: "10px 0 0", fontSize: 11.5, color: "#6B6B6B" }}>Written by BIG's AI from your saved assessments. Check it against your documents before relying on it.</p>
      </section>

      {showReportModal && reportData && (
        <div
          className="modal-overlay"
          style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.7)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 9999, overflowY: "auto", padding: "20px" }}
          onClick={(e) => { if (e.target === e.currentTarget) setShowReportModal(false); }}
        >
          <div
            className="modal-content"
            style={{ backgroundColor: "#ffffff", borderRadius: "20px", maxWidth: "900px", width: "100%", maxHeight: "90vh", display: "flex", flexDirection: "column", boxShadow: "0 25px 60px rgba(0,0,0,0.4)", position: "relative", overflow: "hidden" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ background: "linear-gradient(135deg, #372C27 0%, #1C1C1C 100%)", color: "white", padding: "32px", position: "relative" }}>
              <button
                onClick={() => setShowReportModal(false)}
                style={{ position: "absolute", top: "20px", right: "20px", background: "rgba(255,255,255,0.2)", border: "none", borderRadius: "50%", width: "40px", height: "40px", display: "flex", alignItems: "center", justifyContent: "center", color: "white", cursor: "pointer", fontSize: "20px" }}
              >×</button>
              <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                <div style={{ padding: "16px", backgroundColor: "rgba(255,255,255,0.2)", borderRadius: "16px" }}>
                  <FileText size={32} color="white" />
                </div>
                <div>
                  <h2 style={{ fontSize: "2rem", fontWeight: "700", margin: "0 0 8px 0" }}>Business Evaluation Summary</h2>
                  <p style={{ fontSize: "1rem", margin: 0, opacity: 0.9 }}>Comprehensive AI-driven analysis and improvement recommendations</p>
                </div>
              </div>
            </div>

            <div style={{ padding: "40px", overflowY: "auto", flex: 1 }}>
              <div style={{ backgroundColor: "white", borderRadius: "16px", padding: "32px", border: "1px solid #dee2e6", boxShadow: "0 4px 16px rgba(0,0,0,0.05)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "24px" }}>
                  <div style={{ padding: "12px", backgroundColor: "#372C27", borderRadius: "12px" }}>
                    <TrendingUp size={24} color="white" />
                  </div>
                  <h3 style={{ fontSize: "1.5rem", color: "#1C1C1C", margin: 0, fontWeight: "600" }}>Key Improvement Areas</h3>
                </div>

                {improvementSummary ? (
                  <div
                    style={{ backgroundColor: "#f8f9fa", borderRadius: "12px", padding: "24px", border: "1px solid #e9ecef", fontSize: "0.95rem", lineHeight: "1.7", color: "#333" }}
                    dangerouslySetInnerHTML={{
                      // AI text is escaped first, so only the formatting below can become HTML (open item from #59).
                      __html: escapeHtml(improvementSummary)
                        .replace(/### (.*?)$/gm, '<h4 style="color:#372C27;font-size:1.1rem;font-weight:600;margin:20px 0 12px 0;padding-bottom:8px;border-bottom:2px solid #6B6B6B;">$1</h4>')
                        .replace(/\*\*(.*?)\*\*/g, '<strong style="color:#372C27;font-weight:600;">$1</strong>')
                        .replace(/^- (.*?)$/gm, '<div style="margin:8px 0;padding-left:16px;position:relative;"><span style="position:absolute;left:0;color:#372C27;font-weight:bold;">•</span>$1</div>')
                        .replace(/\n/g, "<br>"),
                    }}
                  />
                ) : (
                  <div style={{ display: "flex", justifyContent: "center", alignItems: "center", padding: "40px", color: "#6c757d" }}>
                    <div style={{ width: "20px", height: "20px", border: "2px solid #372C27", borderTop: "2px solid transparent", borderRadius: "50%", animation: "spin 1s linear infinite", marginRight: "12px" }} />
                    Generating improvement recommendations...
                  </div>
                )}
              </div>

              <div style={{ textAlign: "center", marginTop: "32px" }}>
                <button
                  onClick={handleDownloadReport}
                  style={{ background: "linear-gradient(135deg, #372C27, #1C1C1C)", color: "white", border: "none", borderRadius: "12px", padding: "16px 32px", fontSize: "1rem", fontWeight: "600", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "12px", boxShadow: "0 4px 16px rgba(55, 44, 39,0.3)", textTransform: "uppercase", letterSpacing: "0.5px" }}
                >
                  <Download size={20} />
                  Download Full Report
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export function Dashboard() {
  const [profileData, setProfileData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [selectedCategory, setSelectedCategory] = useState("Funders")
  const [showDashboardPopup, setShowDashboardPopup] = useState(false)
  const [applicationRefreshKey, setApplicationRefreshKey] = useState(0)
  const [currentDashboardStep, setCurrentDashboardStep] = useState(0)
  const [authChecked, setAuthChecked] = useState(false)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [activeTab, setActiveTab] = useState("bigscore")
  const navigate = useNavigate()

  const [complianceScore, setComplianceScore] = useState(null)
  const [legitimacyScore, setLegitimacyScore] = useState(null)
  const [leadershipScore, setLeadershipScore] = useState(null)
  const [operationalScore, setOperationalScore] = useState(null)
  const [fundabilityScore, setFundabilityScore] = useState(null)
  const [bigScoreValue, setBigScoreValue] = useState(null)
  const [savedBig, setSavedBig] = useState(null)
  const [scoreHistory, setScoreHistory] = useState([])
  const [pillarSignal, setPillarSignal] = useState({ key: null, n: 0 })
  const setOpenPillar = (key) => setPillarSignal((p) => ({ key, n: p.n + 1 }))
  const signalFor = (key) => (pillarSignal.key === key ? pillarSignal.n : 0)
  // "/dashboard#reviews" (a "Go" link from the AI summary priorities) opens that pillar's explorer, on arrival or
  // when the hash changes on this page. Open item from #59.
  useEffect(() => {
    const PILLAR_HASHES = ["reviews", "compliance", "legitimacy", "leadership", "operational", "fundability"]
    const openFromHash = () => {
      const key = (window.location.hash || "").replace(/^#/, "")
      if (PILLAR_HASHES.includes(key)) setPillarSignal((p) => ({ key, n: p.n + 1 }))
    }
    openFromHash()
    window.addEventListener("hashchange", openFromHash)
    return () => window.removeEventListener("hashchange", openFromHash)
  }, [])

const [companyOwnerId, setCompanyOwnerId] = useState(null);
const [isCompanyMember, setIsCompanyMember] = useState(false);
const [effectiveUserId, setEffectiveUserId] = useState(null);
const [userRole, setUserRole] = useState(null);

  const [isBigScoreOnlyView, setIsBigScoreOnlyView] = useState(false)
  const [viewingSMEId, setViewingSMEId] = useState(null)
  const [viewingSMEName, setViewingSMEName] = useState("")

  useEffect(() => {
    const investorViewMode = sessionStorage.getItem("investorViewMode") === "true"
    const smeId = sessionStorage.getItem("viewingSMEId")
    const bigScoreOnly = sessionStorage.getItem("viewOnlyBigScore") === "true"
    if (investorViewMode && smeId && bigScoreOnly) {
      setIsBigScoreOnlyView(true)
      setViewingSMEId(smeId)
      setViewingSMEName(sessionStorage.getItem("viewingSMEName") || "this organisation")
      setActiveTab("bigscore")
    }
  }, [])

  const handleBackFromBigScoreView = () => {
    sessionStorage.removeItem("investorViewMode")
    sessionStorage.removeItem("viewingSMEId")
    sessionStorage.removeItem("viewingSMEName")
    sessionStorage.removeItem("viewOrigin")
    sessionStorage.removeItem("viewOnlyBigScore")
    window.history.back()
  }

  const isInvestorView = sessionStorage.getItem("investorViewMode") === "true";
  const storedSMEId = sessionStorage.getItem("viewingSMEId");
  const storedSMEName = sessionStorage.getItem("viewingSMEName");
  const targetUserId = (isInvestorView && storedSMEId)
    ? storedSMEId
    : isBigScoreOnlyView
    ? viewingSMEId
    : effectiveUserId;


  /* BIG Score page (14 Dec 2026): the compliance rubric and the v3.0 methodology, read here so the page can show
     completeness, verification and the methodology's status apart from the score itself. */
  const assessment = useMemo(() => {
    if (!profileData?.formData) return null
    try { return buildComplianceAssessment(profileData.formData) } catch (e) { console.error("Compliance assessment failed:", e); return null }
  }, [profileData])
  const gate = useMemo(() => (assessment ? universalGate(assessment.documents || []) : null), [assessment])
  // Nothing is added up, shown or saved until every pillar has finished loading (final QA, 22 Dec 2026).
  const rawScores = { compliance: complianceScore, legitimacy: legitimacyScore, leadership: leadershipScore, operational: operationalScore, fundability: fundabilityScore }
  const { scores: settledScores, timedOut: scoresTimedOut } = useSettledScores(rawScores, targetUserId)
  const method = useMemo(() => {
    const s = settledScores || {}
    const scores = { compliance: s.compliance, legitimacy: s.legitimacy, governanceLeadership: s.leadership, operational: s.operational, capitalAppeal: s.fundability }
    if (!profileData?.formData || Object.values(scores).some((v) => !Number.isFinite(v))) return null
    return calculateOriginalBIG({ profileData: profileData.formData, scores, complianceItems: assessment?.documents || [] })
  }, [profileData, assessment, settledScores])
  // The member's other pages (Funding) show the same score as this one.
  const settledStage = method?.stageInfo?.stage
  useEffect(() => {
    if (isInvestorView || isBigScoreOnlyView || !settledScores || !settledStage) return
    rememberLatestScore(targetUserId, { scores: settledScores, stage: settledStage, gateCap: gate?.cap })
  }, [targetUserId, settledScores, settledStage, gate, isInvestorView, isBigScoreOnlyView])
  // Once the score has settled, the server works it out from the same records and saves it, so funders and other
  // partners see it too. The history below updates by itself when it has.
  useEffect(() => {
    if (isInvestorView || isBigScoreOnlyView || !settledScores) return
    askServerToSaveScore(targetUserId)
  }, [targetUserId, settledScores, isInvestorView, isBigScoreOnlyView])

  useEffect(() => {
    if (!targetUserId) return undefined
    return onSnapshot(doc(db, "bigEvaluations", targetUserId), (snap) => {
      const data = snap.exists() ? snap.data() : {}
      setScoreHistory(Array.isArray(data.scoreHistory) ? data.scoreHistory : [])
      if (Number.isFinite(data?.scores?.bigScore)) setSavedBig(data.scores.bigScore)
    }, (err) => console.warn("BIG Score history could not be read:", err?.code || err))
  }, [targetUserId])
  const user = auth.currentUser;
  const userName = user ? user.email : "User"

  // Welcome tour (visual pass 2): an icon tile per step in a kit accent, short lines.
  const dashboardSteps = [
    { title: "Welcome to your dashboard", content: "Your BIG Score, your requests and what to do next, in one place.", icon: LayoutDashboard, colour: "#9E6E3C" },
    { title: "Track your requests", content: "See where each request and application stands, and what comes next.", icon: ListChecks, colour: "#2F7A8C" },
    { title: "Your BIG Score", content: "Five pillars: Compliance, Legitimacy, Leadership, Operational strength and Capital appeal. Open any one to see how to raise it.", icon: Gauge, colour: "#2E7D5B" },
    { title: "Customer reviews", content: "What customers say about you, and how it builds your reputation on BIG Marketplace.", icon: Star, colour: "#5E5A8C" },
  ]

  const styles = {
    primaryBrown: "#372C27",
    lightBrown: "#6B6B6B",
    darkBrown: "#1C1C1C",
    accentBrown: "#9E6E3C",
    paleBrown: "#E4E4E4",
    backgroundBrown: "#F6F5F2",
  }

  useEffect(() => {
    if (showDashboardPopup) {
      document.body.classList.add('modal-open');
      document.body.style.position = 'fixed';
      document.body.style.width = '100%';
    } else {
      document.body.classList.remove('modal-open');
      document.body.style.position = '';
      document.body.style.width = '';
    }

    return () => {
      document.body.classList.remove('modal-open');
      document.body.style.position = '';
      document.body.style.width = '';
    };
  }, [showDashboardPopup]);

  const getUserSpecificKey = (baseKey) => {
    const userId = auth.currentUser?.uid
    return userId ? `${baseKey}_${userId}` : baseKey
  }

useEffect(() => {
  const unsubscribe = onAuthStateChanged(auth, async (user) => {
    if (user) {
      try {
        setIsAuthenticated(true);

        const ctx = await resolveProfileContext({ force: true });
        setUserRole(ctx.role);
        setIsCompanyMember(ctx.isMember);
        setCompanyOwnerId(ctx.isMember ? ctx.profileId : null);
        setEffectiveUserId(ctx.profileId);
      } catch (error) {
        console.error("Error checking company membership:", error);
        setEffectiveUserId(user.uid);
        setUserRole('owner');
      }
    } else {
      setIsAuthenticated(false);
      setEffectiveUserId(null);
      setUserRole(null);
    }
    setAuthChecked(true);
  });

  return () => unsubscribe();
}, []);

 useEffect(() => {
  if (!isAuthenticated || !targetUserId) return;

  setLoading(true);
  const userId = targetUserId;
  const docRef = doc(db, "universalProfiles", userId);
  const unsubscribe = onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists()) {
      setProfileData({ id: userId, formData: docSnap.data() });
    } else {
      setProfileData(null);
      console.error("No profile found");
    }

    if (!isBigScoreOnlyView) {
      const hasSeenDashboardPopup = localStorage.getItem(getUserSpecificKey("hasSeenDashboardPopup")) === "true";
      if (!hasSeenDashboardPopup) {
        setShowDashboardPopup(true);
      }
    }

    setLoading(false);
  }, (err) => {
    console.error("Error fetching profile data:", err);
    setLoading(false);
  });

  return unsubscribe;
}, [isAuthenticated, targetUserId, isBigScoreOnlyView]);


  const handleNextDashboardStep = () => {
    if (currentDashboardStep < dashboardSteps.length - 1) {
      setCurrentDashboardStep(currentDashboardStep + 1)
    } else {
      handleCloseDashboardPopup()
    }
  }

  const handleCloseDashboardPopup = () => {
    setShowDashboardPopup(false)
    localStorage.setItem(getUserSpecificKey("hasSeenDashboardPopup"), "true")
  }

  const handleApplicationSubmitted = () => {
    setApplicationRefreshKey((prev) => prev + 1)
  }

  if (loading) {
    return <div className="flex h-screen items-center justify-center">Loading dashboard...</div>
  }

  return (
    <div className="dashboard-container bg-[#F6F5F2]">
   

      {showDashboardPopup && (() => {
        const step = dashboardSteps[currentDashboardStep]
        const StepIcon = step.icon
        const last = currentDashboardStep === dashboardSteps.length - 1
        return createPortal(
          <div role="dialog" aria-modal="true" aria-labelledby="dash-tour-title"
            tabIndex={-1} ref={(el) => { if (el && !el.contains(document.activeElement)) el.focus() }}
            onKeyDown={(e) => { if (e.key === "Escape") handleCloseDashboardPopup() }}
            style={{ position: "fixed", inset: 0, zIndex: 10000, outline: "none", background: "rgba(28,28,28,0.45)", display: "grid", placeItems: "center", padding: 16, fontFamily: "'Inter', system-ui, sans-serif" }}>
            <div style={{ position: "relative", width: "min(440px, 100%)", background: "#FFFFFF", borderRadius: 16, overflow: "hidden", boxShadow: "0 24px 60px rgba(28,28,28,0.25)" }}>
              <div aria-hidden="true" style={{ height: 132, background: `linear-gradient(135deg, ${step.colour}22, ${step.colour}0A)`, display: "grid", placeItems: "center" }}>
                <span style={{ width: 72, height: 72, borderRadius: 20, background: step.colour, display: "grid", placeItems: "center", boxShadow: `0 10px 24px ${step.colour}55` }}>
                  <StepIcon size={34} color="#FFFFFF" />
                </span>
              </div>
              <button type="button" onClick={handleCloseDashboardPopup} aria-label="Close the tour"
                style={{ position: "absolute", top: 12, right: 12, width: 34, height: 34, borderRadius: 10, border: "1px solid #E4E4E4", background: "#FFFFFF", display: "grid", placeItems: "center", cursor: "pointer", color: "#372C27" }}>
                <X size={16} />
              </button>
              <div style={{ padding: "20px 24px 24px", display: "grid", gap: 10, textAlign: "center" }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#6B6B6B" }}>Step {currentDashboardStep + 1} of {dashboardSteps.length}</span>
                <h2 id="dash-tour-title" style={{ margin: 0, fontSize: 22, fontWeight: 700, color: "#1C1C1C" }}>{step.title}</h2>
                <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: "#3D3D3D" }}>{step.content}</p>
                <div aria-hidden="true" style={{ display: "flex", gap: 6, justifyContent: "center", margin: "6px 0 4px" }}>
                  {dashboardSteps.map((d, i) => <span key={d.title} style={{ width: i === currentDashboardStep ? 22 : 8, height: 8, borderRadius: 4, background: i <= currentDashboardStep ? step.colour : "#E4E4E4", transition: "width .2s" }} />)}
                </div>
                <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
                  <button type="button" onClick={handleCloseDashboardPopup}
                    style={{ padding: "10px 18px", borderRadius: 8, border: "1px solid #E4E4E4", background: "#FFFFFF", color: "#1C1C1C", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
                    {last ? "Close" : "Skip"}
                  </button>
                  <button type="button" onClick={last ? handleCloseDashboardPopup : handleNextDashboardStep}
                    style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "10px 18px", borderRadius: 8, border: "none", background: "#372C27", color: "#FFFFFF", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
                    {last ? "Get started" : <>Next <ChevronRight size={16} /></>}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )
      })()}

      <div className="content">
        <main className="dashboard-main">
          <DashboardHeader
  userName={(isInvestorView && storedSMEName) ? storedSMEName : (isBigScoreOnlyView ? viewingSMEName : userName)}
  showScopeSwitcher={!isBigScoreOnlyView && !isInvestorView}
/>

          {/* ─── ADDED FOR OPERATIONS SETUP ────────────────────────────────
              The Operations Command Centre setup card. Renders only when:
                - not in catalyst/facilitator/investor view
                - user is not a read-only viewer
                - the SME's declared sector/offerings indicate they run
                  physical operations (see detectTwinRelevance.js)
              The card itself then picks one of three states based on the
              tenant's onboarding record: start / resume / live. */}
          {!isBigScoreOnlyView && !isInvestorView && userRole !== "viewer" && shouldShowTwinCard(profileData) && (
            <div style={{ marginTop: "20px" }}>
              <OperationsSetupCard
                onNavigate={(target) => {
                  if (target === "dashboard") {
                    window.location.href = "/digital-twin/dashboard"
                  } else if (target === "setup") {
                    window.location.href = "/digital-twin/setup"
                  }
                }}
              />
            </div>
          )}
          {/* ─────────────────────────────────────────────────────────────── */}

          {/* ─── Catalyst "viewing this SME's BIG Score" banner ──────────── */}
          {isBigScoreOnlyView && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
              backgroundColor: '#1C1C1C',
              color: '#F6F5F2',
              borderRadius: '12px',
              padding: '14px 20px',
              marginTop: '24px',
              marginBottom: '8px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <TrendingUp size={18} color="#E4E4E4" />
                <span style={{ fontSize: '0.95rem' }}>
                  Viewing BIG Score for <strong>{viewingSMEName}</strong>
                </span>
              </div>
              <button
                onClick={handleBackFromBigScoreView}
                style={{
                  display: 'flex', alignItems: 'center', gap: '6px',
                  background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.25)',
                  color: '#F6F5F2', borderRadius: '8px', padding: '8px 14px',
                  fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer',
                }}
              >
                <ArrowLeft size={14} /> Back
              </button>
            </div>
          )}

   {!isBigScoreOnlyView && isCompanyMember && (
  <div style={{
    backgroundColor: userRole === 'viewer' ? '#FFF1DC' : '#e0f2fe',
    border: `2px solid ${userRole === 'viewer' ? '#B86E00' : '#0369a1'}`,
    borderRadius: '12px',
    padding: '16px 24px',
    marginBottom: '24px',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)'
  }}>
    <div style={{ 
      display: 'flex', 
      alignItems: 'center', 
      gap: '12px', 
      marginBottom: '8px' 
    }}>
      <Bus size={24} color={userRole === 'viewer' ? '#B86E00' : '#0369a1'} />
      <h3 style={{ 
        margin: 0, 
        color: userRole === 'viewer' ? '#B86E00' : '#0369a1', 
        fontWeight: '700',
        fontSize: '1.1rem'
      }}>
        Company Member Dashboard - Role: {userRole?.toUpperCase()}
      </h3>
    </div>
    <p style={{ 
      margin: 0, 
      color: '#4a5568', 
      fontSize: '0.95rem',
      lineHeight: '1.5'
    }}>
      {userRole === 'owner' && 'You have full access to all company data and metrics.'}
      {userRole === 'admin' && 'You can view and manage most company metrics and applications.'}
      {userRole === 'manager' && 'You can view company metrics and manage team activities.'}
      {userRole === 'employee' && 'You can view company metrics and track applications.'}
      {userRole === 'viewer' && 'You have read-only access to company metrics and data.'}
    </p>
  </div>
)}
          {!isBigScoreOnlyView && (
          // The "Improve My BIG Score" tab is removed (14 Dec 2026); the page links there from the low-score prompt.
          <h2 style={{ margin: '32px 0 20px', fontSize: 26, fontWeight: 700, color: '#1C1C1C', fontFamily: 'Inter, system-ui, sans-serif' }}>BIG Score</h2>
          )}

          {activeTab === "bigscore" ? (
            <>
              <BigScoreView
                companyName={profileData?.formData?.entityOverview?.tradingName || profileData?.formData?.entityOverview?.registeredName || ""}
                bigScore={settledScores && Number.isFinite(bigScoreValue) ? bigScoreValue : scoresTimedOut ? savedBig : null}
                scores={settledScores || (scoresTimedOut ? rawScores : {})}
                method={method}
                assessment={assessment}
                history={scoreHistory}
                intelligence={<SummaryReportCard userId={targetUserId} viewOnly={isBigScoreOnlyView || isInvestorView} />}
                onOpenPillar={setOpenPillar}
                onOpenReviews={() => setOpenPillar("reviews")}
                onOpenMethod={() => setOpenPillar("big")}
                navigateTo={(to) => navigate(to)}
                readOnly={isBigScoreOnlyView || isInvestorView}
              />

              {/* The pillar cards stay mounted, because they work out the scores. Their own faces are hidden; choosing
                  a pillar opens that card's full breakdown (overview, criteria, evidence and what to do). */}
              <div aria-hidden="true" style={{ height: 0, overflow: "hidden" }}>
                <div data-pillar="big">
                  <BigScoreCard openSignal={signalFor("big")} holdPrompts={showDashboardPopup}
                    styles={styles}
                    profileData={profileData}
                    complianceScore={settledScores?.compliance ?? null}
                    legitimacyScore={settledScores?.legitimacy ?? null}
                    leadershipScore={settledScores?.leadership ?? null}
                    operationalScore={settledScores?.operational ?? null}
                    fundabilityScore={settledScores?.fundability ?? null}
                    onScoreUpdate={setBigScoreValue}
                    setActiveTab={setActiveTab}
                    gateCap={gate?.cap}
                    methodStatus={method?.status}
                  />
                </div>
                <div data-pillar="compliance">
                  <ComplianceScoreCard openSignal={signalFor("compliance")} styles={styles} profileData={profileData?.formData} onScoreUpdate={setComplianceScore} userId={targetUserId} />
                </div>
                <div data-pillar="legitimacy">
                  <LegitimacyScoreCard openSignal={signalFor("legitimacy")} styles={styles} profileData={profileData?.formData} onScoreUpdate={setLegitimacyScore} userId={targetUserId} />
                </div>
                <div data-pillar="leadership">
                  <GovernanceLeadershipScoreCard openSignal={signalFor("leadership")} scope="leadership" styles={styles} profileData={profileData?.formData} onScoreUpdate={setLeadershipScore} userId={targetUserId} />
                </div>
                <div data-pillar="operational">
                  <OperationalStrengthScoreCard openSignal={signalFor("operational")} styles={styles} profileData={profileData?.formData} onScoreUpdate={setOperationalScore} userId={targetUserId} />
                </div>
                <div data-pillar="fundability">
                  <FundabilityScoreCard openSignal={signalFor("fundability")} profileData={profileData?.formData} userId={targetUserId} onScoreUpdate={setFundabilityScore} />
                </div>
                <div data-pillar="reviews">
                  <CustomerReviewsCard openSignal={signalFor("reviews")} styles={styles} />
                </div>
              </div>
            </>
          ) : null}
        </main>
      </div>

      <style>{`
        /* Prevent body scroll when modal is open */
        body.modal-open {
          overflow: hidden;
          position: fixed;
          width: 100%;
        }

        /* Summary Report Card Specific Styles */
        .summary-report-card {
          min-height: 400px;
        }

        /* Enhanced z-index and interaction handling */
        .score-card-wrapper {
          transition: transform 0.2s ease;
          position: relative;
          z-index: 1;
          isolation: isolate;
        }
        .priority-card {
  position: relative;
}

.priority-card:hover .tooltip-content {
  opacity: 1;
  visibility: visible;
  transform: translateY(0px);
  z-index: 99;
}
.tooltip-content {
  position: absolute;
  bottom: 120%;
  left: 50%;
  transform: translateX(-50%);
  background-color: #1C1C1C;
  color: #F6F5F2;
  padding: 10px 14px;
  border-radius: 8px;
  font-size: 0.75rem;
  max-width: 240px;
  width: max-content;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.4);
  white-space: normal;
  line-height: 1.4;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.25s ease, transform 0.25s ease;
  z-index: 1000;
}

.priority-card:hover .tooltip-content {
  opacity: 1;
  visibility: visible;
  transform: translateX(-50%) translateY(-6px);
}


        .score-card-wrapper:hover {
          transform: translateY(-2px);
          z-index: 50;
        }

        /* Ensure buttons are always clickable with higher specificity */
        .score-card-wrapper .fun-button,
        .score-card-wrapper button,
        .score-card-wrapper .text-center {
          position: relative;
          z-index: 999 !important;
          pointer-events: auto !important;
        }

        /* Enhanced tooltip positioning and interaction */
        .score-tooltip {
          animation: fadeInUp 0.3s ease;
          z-index: 100 !important;
          pointer-events: none !important;
          user-select: none;
        }

        /* Prevent tooltip from interfering with buttons */
        .score-card-wrapper .fun-button:hover ~ .score-tooltip,
        .score-card-wrapper button:hover ~ .score-tooltip,
        .score-card-wrapper .text-center:hover ~ .score-tooltip {
          display: none !important;
        }

        .explanation-card {
          transition: all 0.3s ease;
          position: relative;
          z-index: 1;
        }

        .explanation-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 8px 25px rgba(107, 107, 107, 0.3) !important;
          z-index: 2;
        }

        /* Modal improvements */
        .modal-overlay {
          z-index: 9999;
          backdrop-filter: blur(4px);
        }

        .modal-content {
          z-index: 10000;
        }

        /* Spinning animation for loading indicator */
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        @keyframes fadeInUp {
          from { 
            opacity: 0; 
            transform: translateX(-50%) translateY(10px); 
          }
          to { 
            opacity: 1; 
            transform: translateX(-50%) translateY(0); 
          }
        }

        @keyframes modalFadeIn {
          from { opacity: 0; transform: scale(0.95) translateY(20px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }

        .modal-content {
          animation: modalFadeIn 0.4s ease-out;
        }

        @media (max-width: 1400px) {
          .individual-scores-row {
            grid-template-columns: repeat(3, 1fr) !important;
          }
        }

        @media (max-width: 1200px) {
          .big-score-reviews-row {
            grid-template-columns: 1fr 2fr !important;
          }
          
          .individual-scores-row {
            grid-template-columns: repeat(3, 1fr) !important;
          }
        }

        @media (max-width: 1024px) {
          .big-score-reviews-row {
            grid-template-columns: repeat(2, 1fr) !important;
          }
          
          .summary-report-card {
            grid-column: 1 / -1;
          }
          
          .individual-scores-row {
            grid-template-columns: repeat(2, 1fr) !important;
          }

          .explanation-card {
            padding: 20px !important;
          }

          .explanation-title {
            font-size: 1.1rem !important;
          }

          .explanation-text {
            font-size: 0.9rem !important;
          }
        }
        
        @media (max-width: 768px) {
          .big-score-reviews-row,
          .individual-scores-row {
            grid-template-columns: 1fr !important;
          }

          .summary-report-card {
            grid-column: 1;
            min-height: 350px;
          }

          .score-tooltip {
            width: 280px !important;
            font-size: 11px !important;
            padding: 12px 14px !important;
            max-height: 250px !important;
          }

          .explanation-card {
            padding: 18px !important;
          }

          .explanation-title {
            font-size: 1rem !important;
          }

          .explanation-text {
            font-size: 0.85rem !important;
          }

          .view-more-btn {
            padding: 10px 16px !important;
            font-size: 0.8rem !important;
          }

          .modal-content {
            max-width: 95vw !important;
            max-height: 95vh !important;
            padding: 20px !important;
          }
        }

        @media (max-width: 480px) {
          .summary-report-card {
            padding: 18px !important;
            min-height: 320px;
          }

          .summary-report-card h3 {
            font-size: 1.1rem !important;
          }

          .score-tooltip {
            width: 250px !important;
            font-size: 10px !important;
            padding: 10px 12px !important;
            max-height: 200px !important;
          }

          .explanation-card {
            padding: 16px !important;
          }

          .explanation-title {
            font-size: 0.95rem !important;
          }

          .explanation-text {
            font-size: 0.8rem !important;
          }

          .modal-content {
            padding: 16px !important;
          }

          .modal-content h2 {
            font-size: 1.4rem !important;
          }

          .modal-content h3 {
            font-size: 1.1rem !important;
          }
        }
      `}</style>
    </div>
  )
}
"use client"

import { useState, useEffect } from "react";
import { ChevronDown, RefreshCw, AlertCircle, CheckCircle, TrendingUp, Calculator } from 'lucide-react';
import { db, auth } from "../../firebaseConfig";
import { doc, onSnapshot, updateDoc, setDoc, getDoc } from "firebase/firestore";
import { API_KEYS } from '../../API';
import { getFunctions, httpsCallable } from "firebase/functions";
import { buildGovernancePrompt, calculateGovernanceScore } from './governance-improvements'

export function PISScoreCard({ styles, profileData, onScoreUpdate, apiKey }) {
  const [showModal, setShowModal] = useState(false);
  const [pisScore, setPisScore] = useState(0);
  const [governanceScore, setGovernanceScore] = useState(0);
  const [scoreBreakdown, setScoreBreakdown] = useState([]);
  const [aiEvaluationResult, setAiEvaluationResult] = useState('');
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluationError, setEvaluationError] = useState('');
  const [showAboutScore, setShowAboutScore] = useState(false);
  const [showScoreBreakdown, setShowScoreBreakdown] = useState(false);
  const [showDetailedAnalysis, setShowDetailedAnalysis] = useState(false);
  const [governanceStage, setGovernanceStage] = useState("");
  const [governanceRecommendation, setGovernanceRecommendation] = useState("");
  const [triggeredByAuto, setTriggeredByAuto] = useState(true);
const [pisCalculation, setPisCalculation] = useState({
  employees: 0, turnover: 0, liabilities: 0, shareholders: 1,
  turnoverComponent: 0, liabilitiesComponent: 0, totalPIS: 1,
});
// Inside runAiEvaluation, after const pisCalc = calculatePIS():

// 1. PIS calculation - runs whenever profileData fields change
useEffect(() => {
  if (!profileData) return;
  const recalculated = calculatePIS();
  setPisCalculation(recalculated);
}, [
  profileData?.entityOverview?.employeeCount,
  profileData?.financialOverview?.annualRevenue,
  profileData?.financialOverview?.existingDebt,
  profileData?.ownershipManagement?.shareholders?.length,
]);

// Then replace pisCalc in the JSX above with pisCalculation
  const calculatePIS = () => {
    const employees = parseInt(profileData?.entityOverview?.employeeCount) || 0;

    // Clean and parse turnover (remove 'R' and commas)
    const turnoverRaw = profileData?.financialOverview?.annualRevenue || '0';
    const turnover = parseFloat(turnoverRaw.toString().replace(/[R,\s]/g, '')) || 0;

    // Clean and parse liabilities
    const liabilitiesRaw = profileData?.financialOverview?.existingDebt || '0';
    const liabilities = parseFloat(liabilitiesRaw.toString().replace(/[R,\s]/g, '')) || 0;

    const shareholders = profileData?.ownershipManagement?.shareholders?.length || 1;

    const turnoverComponent = turnover / 1000000;
    const liabilitiesComponent = liabilities / 1000000;
    const totalPIS = employees + turnoverComponent + liabilitiesComponent + shareholders;

    return {
      employees,
      turnover,
      liabilities,
      shareholders,
      turnoverComponent: parseFloat(turnoverComponent.toFixed(2)),
      liabilitiesComponent: parseFloat(liabilitiesComponent.toFixed(2)),
      totalPIS: parseFloat(totalPIS.toFixed(2))
    };
  };

  // Calculate policies score from compliance checklist
  const calculatePoliciesScore = () => {
    if (!profileData?.legalCompliance?.complianceChecklist) {
      return 0;
    }

    const checklist = profileData.legalCompliance.complianceChecklist;

    // Define all 17 policy items
  const policyItems = [
  "employmentContract","nda","mou","suppliercontract","codeOfConduct",
  "leavePolicy","disciplinaryPolicy","healthSafetyPolicy","privacyPolicy",
  "remoteWorkPolicy","conflictInterestPolicy","ipProtection","socialMediaPolicy",
  "expensePolicy","overtimePolicy","terminationPolicy","performancePolicy",
  "ethicsPolicy","whistleblowingPolicy"  // ← these exist in Firestore, add them
];

    // Count how many policies are checked (true)
    const completedCount = policyItems.filter(item => checklist[item]).length;

    // Calculate percentage (out of 17 policies)
    const policiesScore = Math.round((completedCount / policyItems.length) * 100);

    return {
      score: policiesScore,
      completed: completedCount,
      total: policyItems.length
    };
  };
useEffect(() => {
  if (!profileData?.entityOverview?.operationStage) return;

  const cleanProfile = {
    ...profileData,
    ownershipManagement: {
      ...profileData?.ownershipManagement,
      directors: (profileData?.ownershipManagement?.directors || [])
        .filter((d) => d?.name && d.name.trim() !== ""),
    },
  };

  const localScores = calculateGovernanceScore(cleanProfile);

  if (localScores.overall >= 0) {
    setGovernanceScore(localScores.overall);
    setScoreBreakdown(localScores.categories);
    setGovernanceStage(localScores.stage);
    if (onScoreUpdate) onScoreUpdate(localScores.overall);
  }
}, [
  // Spread out specific fields so React detects actual changes
  profileData?.entityOverview?.operationStage,
  profileData?.entityOverview?.employeeCount,
  profileData?.governance?.governanceChecklist,
  profileData?.governance?.strategicClarity?.strategicDirection,
  profileData?.governance?.strategicClarity?.planningDepth,
  profileData?.governance?.strategicClarity?.marketStrategy,
  profileData?.governance?.strategicClarity?.executionRoadmap,
  profileData?.governance?.strategicClarity?.decisionMaking,
  profileData?.governance?.strategicClarity?.adaptability,
  profileData?.governance?.riskManagement?.riskIdentification,
  profileData?.governance?.riskManagement?.riskAssessment,
  profileData?.governance?.riskManagement?.riskMitigation,
  profileData?.governance?.riskManagement?.businessContinuity,
  profileData?.governance?.riskManagement?.crisisPreparedness,
  profileData?.governance?.riskManagement?.riskOwnership,
  profileData?.governance?.transparencyReporting?.reportingFrequency,
  profileData?.governance?.transparencyReporting?.kpiMonitoring,
  profileData?.governance?.transparencyReporting?.auditAndAssurance,
  profileData?.governance?.transparencyReporting?.dataGovernance,
  profileData?.ownershipManagement?.directors?.length,
  profileData?.ownershipManagement?.businessLeadership?.decisionGovernance,
  profileData?.ownershipManagement?.businessLeadership?.opennessToAdvice,
  profileData?.enterpriseReadiness?.hasAdvisors,
  profileData?.enterpriseReadiness?.advisorsMeetRegularly,
  profileData?.enterpriseReadiness?.advisorsMeetingFrequency,
  profileData?.financialOverview?.annualRevenue,
  profileData?.financialOverview?.existingDebt,
  profileData?.ownershipManagement?.shareholders?.length,
]);

useEffect(() => {
  if (!aiEvaluationResult) return;
  const parsed = parseAiEvaluation(aiEvaluationResult);
  setPisScore(parsed.pis || 0);
  setGovernanceRecommendation(parsed.recommendation || "");
  // governanceScore, scoreBreakdown, governanceStage
  // are owned exclusively by the deterministic useEffect
}, [aiEvaluationResult]);

  useEffect(() => {
    document.body.style.overflow = showModal ? 'hidden' : '';
    return () => document.body.style.overflow = '';
  }, [showModal]);


  const refreshAiEvaluation = async () => {
    const userId = auth?.currentUser?.uid;
    if (!userId) return;

    try {
      const aiEvalRef = doc(db, "aiGovernanceEvaluation", userId);
      const aiSnap = await getDoc(aiEvalRef);

      if (aiSnap.exists()) {
        const saved = aiSnap.data();
        if (saved.result) {
          console.log("Refreshing AI evaluation result");
          // Force a re-parse by setting the result
          const parsed = parseAiEvaluation(saved.result);
          setPisScore(parsed.pis || 0);
          setGovernanceScore(parsed.govScore || 0);
          setScoreBreakdown(parsed.breakdown || []);
          setGovernanceStage(parsed.stage || "");
          setGovernanceRecommendation(parsed.recommendation || "");
          setAiEvaluationResult(saved.result);
          return;
        }
      }

      // If no saved result, run new evaluation
      console.log("No saved result found, running new evaluation");
      await runAiEvaluation();
    } catch (error) {
      console.error("Error refreshing AI evaluation:", error);
      setEvaluationError(`Failed to refresh evaluation: ${error.message}`);
    }
  };

  const sendMessageToChatGPT = async (message) => {
    try {
      const functions = getFunctions();
      const fn = httpsCallable(functions, "generateGovernanceAnalysis");
      const resp = await fn({ prompt: message });
      const content = resp?.data?.content;
      if (!content) throw new Error("Empty response from analysis function.");
      return content;
    } catch (err) {
      console.error("Callable error:", err);
      throw new Error(
        err?.message || "Failed to generate governance analysis."
      );
    }
  };

 const parseAiEvaluation = (text) => {
  const raw = text || "";
  const cleaned = raw.replace(/\*\*/g, "");

  // ── PIS (use calculated value as the ground truth) ────────────────────────
  const pisCalcLocal = calculatePIS();
  let pis = pisCalcLocal.totalPIS;
  const pisMatch = cleaned.match(/PIS\s*Score\s*[:\-–—]?\s*([\d.]+)/i);
  if (pisMatch) pis = parseFloat(pisMatch[1]);

  // ── Governance Score ──────────────────────────────────────────────────────
  let govScore = 0;
  const govRegexes = [
    /Overall Governance Score\s*=.*?=\s*([\d.]+)\s*%/i,
    /(?:Overall\s*)?Governance\s*Score\s*[:\-–—]?\s*([\d.]+)\s*%/i,
    /Governance\s*:\s*([\d.]+)\s*%/i,
    /Overall Score = .*?([\d.]+)%/i,
  ];
  for (const rx of govRegexes) {
    const m = cleaned.match(rx);
    if (m) { govScore = Math.round(parseFloat(m[1])); break; }
  }

  // ── Stage & Recommendation ────────────────────────────────────────────────
  let stage = "";
  if (/Advisors Stage/i.test(cleaned)) stage = "Advisors Stage";
  else if (/Emerging Board Stage/i.test(cleaned)) stage = "Emerging Board Stage";
  else if (/Full Board Stage/i.test(cleaned)) stage = "Full Board Stage";

  let recommendation = "";
  if (/Advisors sufficient/i.test(cleaned)) recommendation = "Advisors sufficient";
  else if (/Informal board recommended/i.test(cleaned)) recommendation = "Informal board recommended";
  else if (/Formal board strongly recommended/i.test(cleaned)) recommendation = "Formal board strongly recommended";

  // ── Per-category extraction (confidence + evidence) ───────────────────────
  // Used only for the narrative display in formatAiResult badges.
  // Actual scores come from calculateGovernanceScore() (deterministic).
  const expectedCategories = [
    { key: "strategic",     label: "Strategic Planning" },
    { key: "risk",          label: "Risk Management" },
    { key: "transparency",  label: "Transparency and Reporting" },
    { key: "policies",      label: "Policies & Documentation" },
    { key: "board",         label: "Board Structure" },
  ];

  const categoryMeta = {}; // { strategic: { confidence, confidenceRationale, evidence }, ... }

  for (const { key, label } of expectedCategories) {
    // Find the section body for this category
    const sectionRe = new RegExp(
      `###\\s*\\d+\\.\\s*${label}[^\\n]*\\n([\\s\\S]*?)(?=###|$)`,
      "i"
    );
    const sectionMatch = raw.match(sectionRe);
    const body = sectionMatch ? sectionMatch[1] : "";

    // Confidence level
    let confidence = "Medium";
    const confMatch = body.match(/Confidence\s*:\s*(High|Medium|Low)/i);
    if (confMatch) confidence = confMatch[1];

    // Confidence rationale
    let confidenceRationale = "";
    const confRatMatch = body.match(/Confidence Rationale\s*:\s*([^\n]+)/i);
    if (confRatMatch) confidenceRationale = confRatMatch[1].trim();

    // Evidence
    let evidence = "";
    const evidenceMatch = body.match(/Evidence\s*:\s*([^\n]+)/i);
    if (evidenceMatch) evidence = evidenceMatch[1].trim();

    categoryMeta[key] = { confidence, confidenceRationale, evidence };
  }

  // ── Policies breakdown (always deterministic) ─────────────────────────────
  const policiesData = calculatePoliciesScore();

  // ── Return structure ──────────────────────────────────────────────────────
  // breakdown is intentionally empty here — it gets populated by
  // calculateGovernanceScore() in runAiEvaluation() and loadSavedEvaluation().
  return {
    pis,
    govScore: govScore || 0,
    stage: stage || "Advisors Stage",
    recommendation: recommendation || "Advisors sufficient",
    breakdown: [],       // populated by calculateGovernanceScore()
    categoryMeta,        // confidence + evidence per category for badge display
    analysis: raw,
    pisCalculation: pisCalcLocal,
  };
};


  const runAiEvaluation = async () => {
    if (!apiKey?.trim()) {
      setEvaluationError('OpenAI API key not configured.');
      return;
    }

    if (!profileData) {
      setEvaluationError('No profile data available for evaluation.');
      return;
    }

    // Clear previous results before running new evaluation
    setIsEvaluating(true);
    setEvaluationError('');
    setAiEvaluationResult('');
    setPisScore(0);
    setGovernanceScore(0);
    setScoreBreakdown([]);
    setGovernanceStage("");
    setGovernanceRecommendation("");

    try {
      const evaluationData = prepareDataForAiEvaluation(profileData);
      const policiesData = calculatePoliciesScore();
      const pisCalc = calculatePIS();
setPisCalculation(pisCalc);

      // Determine stage based on PIS
      let stage, recommendation, stageContext;
      if (pisCalc.totalPIS < 100) {
        stage = "Advisors Stage";
        recommendation = "Advisors sufficient";
        stageContext = "foundational small business operations";
      } else if (pisCalc.totalPIS < 350) {
        stage = "Emerging Board Stage";
        recommendation = "Informal board recommended";
        stageContext = "growing business with increasing complexity";
      } else {
        stage = "Full Board Stage";
        recommendation = "Formal board strongly recommended";
        stageContext = "complex enterprise-level operations";
      }

      const needsBoardEvaluation = pisCalc.totalPIS >= 350;

     const prompt = buildGovernancePrompt(profileData, pisCalc, stage, recommendation);

      const result = await sendMessageToChatGPT(prompt);
  const parsed = parseAiEvaluation(result);
 
  setPisScore(parsed.pis);
 
  // Filter empty placeholder director (index 0 has no name in Firestore)
  const profileWithCleanDirs = {
    ...profileData,
    ownershipManagement: {
      ...profileData?.ownershipManagement,
      directors: (profileData?.ownershipManagement?.directors || [])
        .filter((d) => d?.name && d.name.trim() !== ""),
    },
  };
 
  const localScores = calculateGovernanceScore(profileWithCleanDirs);
  setGovernanceScore(localScores.overall);
  setScoreBreakdown(localScores.categories);
  setGovernanceStage(localScores.stage);            // use deterministic stage
  setGovernanceRecommendation(parsed.recommendation);
  setAiEvaluationResult(parsed.analysis);
  setShowDetailedAnalysis(true);
 
  // Save to Firestore
  const userId = auth?.currentUser?.uid;
  if (userId) {
    const aiEvalRef = doc(db, "aiGovernanceEvaluation", userId);
   await setDoc(aiEvalRef, {
  result: parsed.analysis,
  pisScore: parsed.pis,
  governanceScore: localScores.overall,   // ← this is what reload falls back to
  governanceStage: localScores.stage,
  timestamp: new Date(),
  profileSnapshot: profileData,
  pisCalculation: parsed.pisCalculation,
}, { merge: true });
  }
 
  if (onScoreUpdate) onScoreUpdate(localScores.overall);


    } catch (error) {
      console.error('AI Evaluation error:', error);
      setEvaluationError(`Failed to get AI evaluation: ${error.message}`);
    } finally {
      setIsEvaluating(false);
    }
  };

 const prepareDataForAiEvaluation = (data) => {
  let out = "=== BUSINESS DATA ===\n";
 
  const pisCalc = calculatePIS();
  out += `Employees: ${pisCalc.employees}\n`;
  out += `Annual Turnover: R ${pisCalc.turnover.toLocaleString()}\n`;
  out += `Liabilities: R ${pisCalc.liabilities.toLocaleString()}\n`;
  out += `Shareholders: ${pisCalc.shareholders}\n\n`;
 
  out += "=== GOVERNANCE FACTORS ===\n";
  const validDirs = (data?.ownershipManagement?.directors || [])
    .filter((d) => d?.name && d.name.trim() !== "");
  out += `Directors (valid): ${validDirs.length}\n`;
  out += `Has Advisors: ${data?.enterpriseReadiness?.hasAdvisors === "yes" ? "Yes" : "No"}\n`;
  // enterpriseReadiness.hasAuditedFinancials IS "yes" ✅
  out += `Audited Financials (Enterprise): ${data?.enterpriseReadiness?.hasAuditedFinancials === "yes" ? "Yes" : "No"}\n`;
  // financialsAudited stores "audited_reviewed" NOT "yes"
  out += `Financials Preparation: ${
    data?.financialOverview?.financialsAudited === "audited_reviewed"
      ? "Audited/reviewed"
      : data?.financialOverview?.financialsAudited === "internally_prepared"
      ? "Internally prepared"
      : "None"
  }\n`;
  out += `BB-BEE Level: ${data?.legalCompliance?.bbbeeLevel || "Not provided"}\n`;
  // advisorsMeetingFrequency stores "Monthly" — lowercase for display
  out += `Advisor Meeting Frequency: ${(data?.enterpriseReadiness?.advisorsMeetingFrequency || "Not specified").toLowerCase()}\n`;
 
  out += "\n=== POLICIES STATUS ===\n";
  // CORRECT PATH: governance.governanceChecklist
  const checklist = data?.governance?.governanceChecklist || {};
  const policyItems = [
    "employmentContract","nda","mou","suppliercontract","customerAgreements",
    "codeOfConduct","ethicsPolicy","whistleblowingPolicy","leavePolicy",
    "disciplinaryPolicy","healthSafetyPolicy","privacyPolicy",
    "remoteWorkPolicy","conflictInterestPolicy","ipProtection","socialMediaPolicy",
    "expensePolicy","overtimePolicy","terminationPolicy","performancePolicy",
  ];
  const completed = policyItems.filter((k) => checklist[k] === true).length;
  out += `Policies Completion: ${Math.round((completed / policyItems.length) * 100)}%\n`;
  out += `Completed Policies: ${completed}/${policyItems.length}\n`;
 
  out += "\n=== STRATEGIC CLARITY ===\n";
  const sc = data?.governance?.strategicClarity || {};
  out += `Strategic Direction: ${sc.strategicDirection || "none"}\n`;
  out += `Planning Depth: ${sc.planningDepth || "none"}\n`;
  out += `Market Strategy: ${sc.marketStrategy || "unclear"}\n`;
  out += `Execution Roadmap: ${sc.executionRoadmap || "no_roadmap"}\n`;
  out += `Decision-Making: ${sc.decisionMaking || "informal_reactive"}\n`;
 
  out += "\n=== RISK MANAGEMENT ===\n";
  const rm = data?.governance?.riskManagement || {};
  out += `Risk Identification: ${rm.riskIdentification || "none"}\n`;
  out += `Risk Assessment: ${rm.riskAssessment || "none"}\n`;
  out += `Business Continuity: ${rm.businessContinuity || "none"}\n`;
  out += `Crisis Preparedness: ${rm.crisisPreparedness || "none"}\n`;
 
  out += "\n=== TRANSPARENCY ===\n";
  const tr = data?.governance?.transparencyReporting || {};
  out += `Reporting Frequency: ${tr.reportingFrequency || "ad_hoc_none"}\n`;
  // STRING field inside transparencyReporting sub-object
  out += `Performance Review: ${tr.performanceReviewCycle || "ad_hoc_none"}\n`;
  out += `KPI Monitoring: ${tr.kpiMonitoring || "no_structured_tracking"}\n`;
  out += `Audit & Assurance: ${tr.auditAndAssurance || "none"}\n`;
  out += `Data Governance: ${tr.dataGovernance || "no_formal_approach"}\n`;
 
  return out;
};

  // Load saved evaluation if exists
// In PISScoreCard.jsx
useEffect(() => {
  const userId = auth?.currentUser?.uid;
  if (!userId) return;

  const loadSavedAiText = async () => {
    const aiEvalRef = doc(db, "aiGovernanceEvaluation", userId);
    const docSnap = await getDoc(aiEvalRef);
    if (!docSnap.exists()) return;

    const data = docSnap.data();

    // Only restore AI narrative text - score comes from effect #2 above
    if (data.result) {
      const parsed = parseAiEvaluation(data.result);
      setPisScore(data.pisScore || 0);
      setAiEvaluationResult(data.result);
      setGovernanceRecommendation(parsed.recommendation);
    }
  };

  loadSavedAiText();
}, [auth?.currentUser?.uid]); // runs once on mount, never touches breakdown

// 4. Firestore trigger listener - unchanged except reset key
useEffect(() => {
  if (!auth?.currentUser?.uid || !apiKey) return;

  const docRef = doc(db, "universalProfiles", auth.currentUser.uid);
  const aiEvalRef = doc(db, "aiGovernanceEvaluation", auth.currentUser.uid);

  const unsubscribe = onSnapshot(docRef, async (docSnap) => {
    if (!docSnap.exists()) return;

    const data = docSnap.data();
    if (data.triggerGovernanceEvaluation === true && !isEvaluating) {
      const result = await runAiEvaluation();
      await updateDoc(docRef, { triggerGovernanceEvaluation: false });

      const aiSnap = await getDoc(aiEvalRef);
      if (aiSnap.exists()) {
        const saved = aiSnap.data();
        if (saved.result) {
          const parsed = parseAiEvaluation(saved.result);
          setPisScore(saved.pisScore || 0);
          setAiEvaluationResult(saved.result);
          setGovernanceRecommendation(parsed.recommendation);
          // scoreBreakdown and governanceScore are handled by effect #2
        }
      }
    }
  });

  return () => unsubscribe();
}, [auth?.currentUser?.uid, apiKey, isEvaluating]);

// REPLACE the entire loadSavedEvaluation useEffect:
useEffect(() => {
  const userId = auth?.currentUser?.uid;
  if (!userId) return;

  const loadSavedEvaluation = async () => {
    const aiEvalRef = doc(db, "aiGovernanceEvaluation", userId);
    const docSnap = await getDoc(aiEvalRef);

    if (!docSnap.exists()) return;

    const data = docSnap.data();

    // Always restore AI text and PIS immediately
    if (data.result) {
      const parsed = parseAiEvaluation(data.result);
      setPisScore(data.pisScore || 0);
      setAiEvaluationResult(data.result);
      setGovernanceRecommendation(parsed.recommendation);
      setGovernanceStage(data.governanceStage || parsed.stage || "");
    }

    // Use saved deterministic score as the display value
    // Only recalculate live if profileData is fully hydrated
    const profileFullyLoaded =
      profileData?.entityOverview?.operationStage &&
      profileData?.ownershipManagement !== undefined &&
      profileData?.financialOverview !== undefined &&
      profileData?.governance !== undefined;

    if (profileFullyLoaded) {
      const cleanProfile = {
        ...profileData,
        ownershipManagement: {
          ...profileData?.ownershipManagement,
          directors: (profileData?.ownershipManagement?.directors || [])
            .filter((d) => d?.name && d.name.trim() !== ""),
        },
      };
      const localScores = calculateGovernanceScore(cleanProfile);
      setGovernanceScore(localScores.overall);
      setScoreBreakdown(localScores.categories);
      setGovernanceStage(localScores.stage);
    } else {
      // Profile not ready — use the score saved during last analysis run
      setGovernanceScore(data.governanceScore || 0);
      setScoreBreakdown([]); // will repopulate when profileData arrives
    }
  };

  loadSavedEvaluation();
}, [auth?.currentUser?.uid, profileData]); // re-run when profileData arrives

  // Trigger evaluation when profile data changes or manual trigger
 useEffect(() => {
  if (!auth?.currentUser?.uid || !apiKey) return;

  const docRef = doc(db, "universalProfiles", auth.currentUser.uid);
  const aiEvalRef = doc(db, "aiGovernanceEvaluation", auth.currentUser.uid);

  const unsubscribe = onSnapshot(docRef, async (docSnap) => {
    if (!docSnap.exists()) return;

    const data = docSnap.data();
    if (data.triggerGovernanceEvaluation === true && !isEvaluating) {
      const result = await runAiEvaluation();
      await updateDoc(docRef, { triggerGovernanceEvaluation: false });

      const aiSnap = await getDoc(aiEvalRef);
      if (aiSnap.exists()) {
        const saved = aiSnap.data();
        if (saved.result) {
          const parsed = parseAiEvaluation(saved.result);
          setPisScore(saved.pisScore || 0);
          setAiEvaluationResult(saved.result);
          setGovernanceRecommendation(parsed.recommendation);
          // scoreBreakdown and governanceScore are handled by effect #2
        }
      }
    }
  });

  return () => unsubscribe();
}, [auth?.currentUser?.uid, apiKey, isEvaluating]);

  const getProgressBarColor = (score) => {
    if (score > 90) return "#1B5E20";
    if (score >= 81) return "#4CAF50";
    if (score >= 61) return "#FF9800";
    if (score >= 41) return "#F44336";
    return "#B71C1C";
  };

  const getScoreLevel = (score) => {
    if (score > 90) return { level: "Strong Governance", color: "#1B5E20", icon: CheckCircle };
    if (score >= 81) return { level: "Strong Governance", color: "#4CAF50", icon: CheckCircle };
    if (score >= 61) return { level: "Adequate", color: "#FF9800", icon: TrendingUp };
    if (score >= 41) return { level: "Weak Governance", color: "#F44336", icon: AlertCircle };
    return { level: "Poor Governance", color: "#B71C1C", icon: AlertCircle };
  };

 /**
 * Drop this formatAiResult into PISScoreCard.jsx.
 * Renders confidence badges and evidence badges per category,
 * matching the LegitimacyScoreCard pattern.
 */

const formatAiResult = (text) => {
  if (!text) return null;

  const cleanedResult = text.replace(/\*\*(.*?)\*\*/g, "$1");
  const sections = cleanedResult.split(/(?=###\s)/g);

  return sections.map((section, index) => {
    const trimmed = section.trim();
    if (!trimmed) return null;

    const isCategorySection = /^###\s+\d+\./.test(trimmed);

    if (isCategorySection) {
      const lines = trimmed.split("\n").filter(line => line.trim());
      const header = lines[0];
      const content = lines.slice(1).join("\n");

      // ── Extract badges ──────────────────────────────────────────────────
      const evidenceMatch      = content.match(/Evidence\s*:\s*([^\n]+)/i);
      const confidenceMatch    = content.match(/Confidence\s*:\s*(High|Medium|Low)/i);
      const confRatMatch       = content.match(/Confidence Rationale\s*:\s*([^\n]+)/i);

      const confidenceLevel    = confidenceMatch?.[1] || null;
      const confidenceColor    = confidenceLevel === "High"   ? { bg: "#e8f5e9", text: "#1B5E20" }
                               : confidenceLevel === "Medium" ? { bg: "#fff3e0", text: "#E65100" }
                               : confidenceLevel === "Low"    ? { bg: "#ffebee", text: "#B71C1C" }
                               : null;

      // ── Split off improvement section ───────────────────────────────────
      const improvementIndex = content.toLowerCase().indexOf("how to improve");
      let mainContent       = content;
      let improvementContent = "";
      if (improvementIndex !== -1) {
        mainContent        = content.substring(0, improvementIndex);
        improvementContent = content.substring(improvementIndex);
      }

      // ── Strip badge lines from mainContent so they don't double-render ──
      const mainCleaned = mainContent
        .replace(/Evidence\s*:\s*[^\n]+\n?/i, "")
        .replace(/Confidence\s*:\s*[^\n]+\n?/i, "")
        .replace(/Confidence Rationale\s*:\s*[^\n]+\n?/i, "")
        .trim();

      return (
        <div key={index} style={{
          marginBottom: "20px",
          border: "1px solid #E4E4E4",
          borderRadius: "8px",
          overflow: "hidden"
        }}>
          {/* Category header */}
          <div style={{
            backgroundColor: "#6B6B6B",
            color: "white",
            padding: "12px 16px",
            fontWeight: "bold"
          }}>
            {header.replace("###", "").trim()}
          </div>

          {/* Evidence + Confidence badges — same pattern as LegitimacyScoreCard */}
          {(evidenceMatch || confidenceLevel) && (
            <div style={{
              display: "flex",
              gap: "10px",
              padding: "10px 16px",
              backgroundColor: "#f9f5f0",
              borderBottom: "1px solid #E4E4E4",
              flexWrap: "wrap",
              alignItems: "flex-start"
            }}>
              {/* Evidence badge */}
              {evidenceMatch && (
                <div style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "6px",
                  backgroundColor: "#f3e8dc",
                  padding: "5px 12px",
                  borderRadius: "16px",
                  fontSize: "12px",
                  color: "#372C27",
                  maxWidth: "100%"
                }}>
                  {/* FileText icon equivalent */}
                  <span style={{ marginTop: "1px", flexShrink: 0 }}>📄</span>
                  <span style={{ lineHeight: "1.4" }}>{evidenceMatch[1].trim()}</span>
                </div>
              )}

              {/* Confidence badge */}
              {confidenceLevel && confidenceColor && (
                <div style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "6px",
                  backgroundColor: confidenceColor.bg,
                  padding: "5px 12px",
                  borderRadius: "16px",
                  fontSize: "12px",
                  color: confidenceColor.text,
                  fontWeight: "600",
                  flexShrink: 0
                }}>
                  <span style={{ marginTop: "1px" }}>🛡</span>
                  <span>Confidence: {confidenceLevel}</span>
                </div>
              )}

              {/* Confidence rationale — shown inline under the badges if present */}
              {confRatMatch && (
                <div style={{
                  width: "100%",
                  fontSize: "12px",
                  color: "#6B6B6B",
                  fontStyle: "italic",
                  paddingLeft: "4px",
                  marginTop: "2px",
                  lineHeight: "1.4"
                }}>
                  {confRatMatch[1].trim()}
                </div>
              )}
            </div>
          )}

          {/* Main body + improvement section */}
          <div style={{ padding: "16px", backgroundColor: "white" }}>
            <div style={{
              whiteSpace: "pre-wrap",
              lineHeight: "1.6",
              color: "#372C27",
              marginBottom: improvementContent ? "15px" : "0"
            }}>
              {mainCleaned}
            </div>

            {improvementContent && (
              <div style={{
                backgroundColor: "#f8f4f0",
                padding: "15px",
                borderRadius: "6px",
                borderLeft: "4px solid #ff9800"
              }}>
                <div style={{
                  fontWeight: "bold",
                  color: "#372C27",
                  marginBottom: "10px",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "14px"
                }}>
                  📈 Improvement Actions
                </div>
                <div style={{
                  whiteSpace: "pre-wrap",
                  lineHeight: "1.6",
                  color: "#4A3B34",
                  fontSize: "14px"
                }}>
                  {improvementContent.replace("How to Improve:", "").trim()}
                </div>
              </div>
            )}
          </div>
        </div>
      );
    }

    // ── Non-category section (Overall Assessment etc.) ──────────────────────
    return (
      <div key={index} style={{ marginBottom: "15px" }}>
        <div style={{
          fontSize: "14px",
          lineHeight: "1.6",
          color: "#4A3B34",
          whiteSpace: "pre-wrap",
          backgroundColor: "white",
          padding: "16px",
          borderRadius: "8px",
          border: "1px solid #E4E4E4"
        }}>
          {trimmed}
        </div>
      </div>
    );
  }).filter(Boolean);
};

  const scoreLevel = getScoreLevel(governanceScore);
  const ScoreIcon = scoreLevel.icon;

  return (
    <>
      {/* Enhanced Outside Card Design */}
      <div style={{
        background: "linear-gradient(135deg, #ffffff 0%, #F6F5F2 100%)",
        borderRadius: "20px",
        boxShadow: "0 8px 32px rgba(107, 107, 107, 0.15)",
        border: "1px solid #E4E4E4",
        overflow: "hidden",
        position: "relative",
        width: "100%",
        minWidth: "210px",
      }}>
        {/* Header with gradient */}
        <div style={{
          background: "linear-gradient(135deg, #6B6B6B 0%, #4A3B34 100%)",
          padding: "24px 30px 20px 30px",
          color: "white",
          position: "relative"
        }}>
          <div style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "8px"
          }}>
            <h2 style={{
              margin: "0",
              fontSize: "16px",
              fontWeight: "700",
              letterSpacing: "0.5px",
              whiteSpace: "nowrap"
            }}>Governance Score</h2>
          </div>
          <p style={{
            margin: "0",
            fontSize: "13px",
            opacity: "0.9",
            fontWeight: "400"
          }}>Assess compliance readiness </p>

          {/* Decorative elements */}
          <div style={{
            position: "absolute",
            top: "-20px",
            right: "-20px",
            width: "80px",
            height: "80px",
            background: "rgba(255, 255, 255, 0.1)",
            borderRadius: "50%",
            opacity: "0.6"
          }}></div>
          <div style={{
            position: "absolute",
            bottom: "-10px",
            left: "-10px",
            width: "60px",
            height: "60px",
            background: "rgba(255, 255, 255, 0.05)",
            borderRadius: "50%"
          }}></div>
        </div>

        {/* Main Content Area */}
        <div style={{
          padding: "24px",
          background: "white",
          textAlign: "center"
        }}>
          {/* Score Circle with Connected Badge */}
          <div style={{
            position: "relative",
            display: "inline-block",
            marginBottom: "24px"
          }}>
            {/* Main Score Circle */}
            <div style={{
              position: "relative",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              width: "110px",
              height: "110px",
              border: `4px solid ${scoreLevel.color}`,
              borderRadius: "50%",
              background: "linear-gradient(135deg, #ffffff 0%, #f8fff8 100%)",
              boxShadow: `0 6px 20px ${scoreLevel.color}30`,
              color: "#2d2d2d",
              fontWeight: "bold"
            }}>
              <span style={{
                fontSize: "26px",
                fontWeight: "800",
                lineHeight: "1",
                marginBottom: "2px"
              }}>{governanceScore}%</span>
              <span style={{
                fontSize: "11px",
                fontWeight: "600",
                color: scoreLevel.color,
                textTransform: "uppercase",
                letterSpacing: "1px"
              }}>{governanceRecommendation.split(' ')[0]}</span>

              {/* Animated ring */}
              <div style={{
                position: "absolute",
                top: "-6px",
                left: "-6px",
                right: "-6px",
                bottom: "-6px",
                border: `2px solid ${scoreLevel.color}20`,
                borderRadius: "50%",
                animation: "pulse 2s infinite"
              }}></div>
            </div>

            {/* Connected Status Badge */}
            <div style={{
              position: "absolute",
              bottom: "-12px",
              left: "50%",
              transform: "translateX(-50%)",
              backgroundColor: scoreLevel.color,
              color: "white",
              padding: "6px 16px",
              borderRadius: "20px",
              fontSize: "10px",
              fontWeight: "600",
              textTransform: "capitalize",
              letterSpacing: "0.5px",
              boxShadow: `0 4px 12px ${scoreLevel.color}40`,
              border: "2px solid white",
              whiteSpace: "nowrap"
            }}>
              {scoreLevel.level}
            </div>
          </div>

          {/* Action Button */}
          <button
            onClick={() => setShowModal(true)}
            style={{
              width: "100%",
              padding: "12px 16px",
              borderRadius: "10px",
              background: "linear-gradient(135deg, #372C27 0%, #4a2c20 100%)",
              color: "white",
              border: "none",
              fontWeight: "600",
              fontSize: "12px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              transition: "all 0.3s ease",
              boxShadow: "0 4px 16px rgba(55, 44, 39, 0.3)",
              whiteSpace: "nowrap",
              marginTop: "18px"
            }}
            onMouseOver={(e) => {
              e.target.style.transform = "translateY(-2px)";
              e.target.style.boxShadow = "0 6px 20px rgba(55, 44, 39, 0.4)";
            }}
            onMouseOut={(e) => {
              e.target.style.transform = "translateY(0px)";
              e.target.style.boxShadow = "0 4px 16px rgba(55, 44, 39, 0.3)";
            }}
          >
            <span>Score breakdown</span>
            <ChevronDown size={16} />
          </button>

        </div>

        {/* CSS Animations */}
        <style>{`
          @keyframes pulse {
            0% {
              transform: scale(1);
              opacity: 1;
            }
            50% {
              transform: scale(1.05);
              opacity: 0.7;
            }
            100% {
              transform: scale(1);
              opacity: 1;
            }
          }
        `}</style>
      </div>

      {/* Enhanced Modal */}
      {showModal && (
        <div
          style={{
            position: "fixed",
            top: "0",
            left: "0",
            right: "0",
            bottom: "0",
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: "999999",
            padding: "20px"
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowModal(false);
            }
          }}
        >
          <div
            style={{
              position: "relative",
              backgroundColor: "#ffffff",
              borderRadius: "12px",
              boxShadow: "0 10px 25px rgba(0, 0, 0, 0.15)",
              zIndex: "999999",
              maxHeight: "90vh",
              overflowY: "auto",
              width: "90%",
              maxWidth: "700px",
              border: "1px solid #ccc"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowModal(false)}
              style={{
                position: "absolute",
                top: "15px",
                right: "15px",
                background: "#fff",
                border: "2px solid #ddd",
                fontSize: "20px",
                cursor: "pointer",
                color: "#666",
                zIndex: "999999",
                width: "35px",
                height: "35px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: "50%",
                fontWeight: "bold"
              }}
            >
              ×
            </button>

            <div style={{ padding: "30px 20px 20px 20px" }}>
              <h3 style={{
                margin: "0 0 20px 0",
                fontSize: "24px",
                fontWeight: "600",
                color: "#372C27",
                textAlign: "center"
              }}>Governance score breakdown</h3>

              {/* Score Display Section */}
              <div style={{
                textAlign: "center",
                marginBottom: "30px",
                padding: "20px",
                background: "linear-gradient(135deg, #fdf8f6 0%, #f3e8dc 100%)",
                borderRadius: "12px",
                border: "1px solid #d6b88a"
              }}>
                <div style={{
                  display: "inline-flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "120px",
                  height: "120px",
                  border: `4px solid ${scoreLevel.color}`,
                  borderRadius: "50%",
                  background: "white",
                  boxShadow: "0 4px 12px rgba(139, 69, 19, 0.2)",
                  marginBottom: "15px"
                }}>
                  <span style={{
                    fontSize: "28px",
                    fontWeight: "700",
                    color: "#372C27",
                    lineHeight: "1"
                  }}>{governanceScore}%</span>
                  <span style={{
                    color: scoreLevel.color,
                    fontSize: "12px",
                    fontWeight: "600",
                    marginTop: "4px",
                    textTransform: "uppercase",
                    letterSpacing: "0.5px"
                  }}>
                    {scoreLevel.level}
                  </span>
                </div>

                <div style={{
                  fontSize: "16px",
                  color: "#4A3B34",
                  marginBottom: "15px"
                }}>
                  <span>Governance status: </span>
                  <span style={{
                    fontWeight: "600",
                    color: "#372C27",
                    textTransform: "capitalize"
                  }}>
                    {governanceStage}
                  </span>
                </div>

                {isEvaluating && (
                  <p style={{ color: "#372C27", fontSize: "14px", textAlign: "center", marginTop: "10px" }}>
                    <RefreshCw size={16} className="spin" style={{ marginRight: "6px" }} />
                    Running automatic AI analysis...
                  </p>
                )}

                {!aiEvaluationResult && (
                  <div style={{ marginTop: "15px" }}>
                    <button
                      onClick={refreshAiEvaluation}
                      disabled={isEvaluating || !apiKey}
                      style={{
                        padding: "10px 20px",
                        backgroundColor: isEvaluating ? "#6B6B6B" : "#372C27",
                        color: "white",
                        border: "none",
                        borderRadius: "6px",
                        fontWeight: "600",
                        cursor: isEvaluating || !apiKey ? "not-allowed" : "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "8px",
                        fontSize: "14px",
                        opacity: isEvaluating || !apiKey ? 0.7 : 1,
                        transition: "all 0.2s ease",
                      }}
                    >
                      {isEvaluating ? (
                        <>
                          <div
                            style={{
                              width: "16px",
                              height: "16px",
                              border: "2px solid #ffffff",
                              borderTop: "2px solid transparent",
                              borderRadius: "50%",
                              animation: "spin 1s linear infinite",
                            }}
                          ></div>
                          Loading analysis...
                        </>
                      ) : (
                        <>
                          <RefreshCw size={16} />
                          Load AI analysis
                        </>
                      )}
                    </button>
                    {!apiKey && (
                      <p
                        style={{
                          fontSize: "12px",
                          color: "#f44336",
                          marginTop: "8px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "4px",
                        }}
                      >
                        <AlertCircle size={14} />
                        AI analysis requires API key configuration
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* About the Governance Score section */}
              <div style={{
                marginTop: "20px",
                border: "1px solid #E4E4E4",
                borderRadius: "8px",
                overflow: "hidden"
              }}>
                <div
                  style={{
                    backgroundColor: "#6B6B6B",
                    color: "white",
                    padding: "12px 16px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    cursor: "pointer",
                    fontWeight: "bold"
                  }}
                  onClick={() => setShowAboutScore(!showAboutScore)}
                >
                  <span>About the Governance Score</span>
                  <ChevronDown
                    size={20}
                    style={{
                      transform: showAboutScore ? "rotate(180deg)" : "rotate(0deg)",
                      transition: "transform 0.2s ease"
                    }}
                  />
                </div>
                {showAboutScore && (
                  <div style={{
                    backgroundColor: "#F6F5F2",
                    padding: "20px",
                    color: "#372C27"
                  }}>
                    {/* Introduction */}
                    <p style={{ marginBottom: "20px", lineHeight: "1.6", fontSize: "15px" }}>
                      The Governance score evaluates whether a business is ready to establish or improve its governance structures.
                      It combines the Public Interest Score (PIS) with an assessment of governance maturity.
                    </p>

                    {/* Evaluation Categories */}
                    <div style={{
                      backgroundColor: "#F6F5F2",
                      padding: "16px",
                      borderRadius: "8px",
                      marginBottom: "16px",
                      borderLeft: "4px solid #6B6B6B"
                    }}>
                      <p style={{ fontWeight: "bold", marginBottom: "12px", color: "#4A3B34", fontSize: "15px" }}>
                        Evaluation Categories:
                      </p>
                      <ul style={{ margin: "0", paddingLeft: "20px", color: "#372C27", lineHeight: "1.8" }}>
                        <li style={{ marginBottom: "12px" }}>
                          <strong>Board Structure and Functionality:</strong> Evaluates the composition, roles, and effectiveness of your board or advisory structure. Assesses whether you have the right governance oversight for your business size and complexity.
                          <ul style={{ marginTop: "8px", paddingLeft: "20px", fontSize: "14px", color: "#4A3B34" }}>
                            <li style={{ marginBottom: "4px" }}>PIS &lt; 100: Advisors Stage - light governance structures suitable for smaller operations</li>
                            <li style={{ marginBottom: "4px" }}>PIS 100-349: Emerging Board Stage - informal board recommended for growing businesses</li>
                            <li>PIS ≥ 350: Full Board Stage - formal board strongly recommended for complex operations</li>
                          </ul>
                          <div style={{ marginTop: "8px", fontSize: "14px", color: "#4A3B34" }}>
                            <strong>PIS Calculation:</strong>
                            <ul style={{ marginTop: "4px", paddingLeft: "20px" }}>
                              <li style={{ marginBottom: "4px" }}>PIS = Employees + (Turnover/R1m) + (Liabilities/R1m) + Shareholders</li>
                              <li>Higher PIS indicates greater public interest and governance requirements</li>
                            </ul>
                          </div>
                        </li>
                        <li style={{ marginBottom: "12px" }}>
                          <strong>Strategic Planning:</strong> Reviews your long-term vision, business plans, and decision-making processes. Examines whether you have clear strategic direction and regularly review performance against goals.
                        </li>
                        <li style={{ marginBottom: "12px" }}>
                          <strong>Risk Management:</strong> Analyzes how you identify, assess, and mitigate business risks. Evaluates your preparedness for crises and ability to protect business continuity.
                        </li>
                        <li style={{ marginBottom: "12px" }}>
                          <strong>Transparency and Reporting:</strong> Evaluates your financial reporting practices, stakeholder communication, and disclosure standards. Assesses the quality and frequency of reporting to boards, shareholders, and relevant authorities.
                        </li>
                        <li style={{ marginBottom: "12px" }}>
                          <strong>Policies & Documentation:</strong> Reviews essential business policies, employment contracts, and compliance documentation. Assesses completeness of your policy framework and legal protection measures.
                        </li>
                      </ul>
                    </div>

                    {/* Score Interpretation */}
                    <div style={{
                      backgroundColor: "#F6F5F2",
                      padding: "16px",
                      borderRadius: "8px",
                      marginBottom: "16px",
                      borderLeft: "4px solid #6B6B6B"
                    }}>
                      <p style={{ fontWeight: "bold", marginBottom: "12px", color: "#4A3B34", fontSize: "15px" }}>
                        Score Interpretation:
                      </p>
                      <ul style={{ margin: "0", paddingLeft: "20px", color: "#372C27", lineHeight: "1.8" }}>
                        <li style={{ marginBottom: "8px" }}>
                          <strong>91-100% (Governance Excellence):</strong> Your business demonstrates exceptional governance maturity with comprehensive structures, robust oversight, and industry-leading practices that inspire stakeholder confidence.
                        </li>
                        <li style={{ marginBottom: "8px" }}>
                          <strong>81-90% (Strong Governance):</strong> Well-established governance framework with effective oversight mechanisms, clear accountability structures, and strong compliance practices that meet investor expectations.
                        </li>
                        <li style={{ marginBottom: "8px" }}>
                          <strong>61-80% (Developing Governance):</strong> Good governance foundations in place with room for refinement. Key structures exist but could be strengthened to enhance oversight and accountability.
                        </li>
                        <li style={{ marginBottom: "8px" }}>
                          <strong>41-60% (Emerging Governance):</strong> Basic governance elements established but significant gaps exist in oversight, reporting, or policy frameworks that need addressing for stakeholder confidence.
                        </li>
                        <li style={{ marginBottom: "0" }}>
                          <strong>0-40% (Foundational Stage):</strong> Governance structures require substantial development. Focus on implementing basic oversight mechanisms, essential policies, and accountability frameworks.
                        </li>
                      </ul>
                    </div>

                    {/* Governance Stages */}

                  </div>
                )}
              </div>

              {/* Score Breakdown Section */}
              <div style={{
                marginTop: "20px",
                border: "1px solid #E4E4E4",
                borderRadius: "8px",
                overflow: "hidden"
              }}>
                <div
                  style={{
                    backgroundColor: "#6B6B6B",
                    color: "white",
                    padding: "12px 16px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    cursor: "pointer",
                    fontWeight: "bold"
                  }}
                  onClick={() => setShowScoreBreakdown(!showScoreBreakdown)}
                >
                  <span>Score breakdown</span>
                  <ChevronDown
                    size={20}
                    style={{
                      transform: showScoreBreakdown ? "rotate(180deg)" : "rotate(0deg)",
                      transition: "transform 0.2s ease"
                    }}
                  />
                </div>

                {showScoreBreakdown && (
                  <div style={{
                    backgroundColor: "#F6F5F2",
                    padding: "20px",
                    color: "#372C27"
                  }}>
                    {scoreBreakdown.length > 0 ? (
                      scoreBreakdown.map((item, index) => (
                        <div key={index} style={{
                          padding: "15px",
                          borderBottom: index < scoreBreakdown.length - 1 ? "1px solid #E4E4E4" : "none",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          background: "white",
                          marginBottom: "5px",
                          borderRadius: "8px"
                        }}>
                          <div style={{
                            display: "flex",
                            alignItems: "center",
                            flex: "1"
                          }}>
                            <div style={{
                              backgroundColor: item.color || "#6B6B6B",
                              width: "12px",
                              height: "12px",
                              borderRadius: "50%",
                              marginRight: "12px",
                              flexShrink: "0"
                            }}></div>
                            <div>
                              <div style={{
                                fontWeight: "600",
                                color: "#372C27",
                                fontSize: "14px",
                                marginBottom: "2px"
                              }}>{item.name}</div>
                              {item.name === "Policies & Documentation" && item.completed !== undefined ? (
                                <div style={{
                                  fontSize: "12px",
                                  color: "#6B6B6B",
                                  fontStyle: "italic"
                                }}>
                                  {item.completed}/{item.total} policies • {item.score}/{item.max} points
                                </div>
                              ) : (
                                <div style={{
                                  fontSize: "12px",
                                  color: "#6B6B6B",
                                  fontStyle: "italic"
                                }}>
                                  {item.score}/{item.max} points
                                </div>
                              )}
                            </div>
                          </div>
                          <div style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "12px"
                          }}>
                            <div style={{
                              width: "80px",
                              height: "8px",
                              background: "#f3e8dc",
                              borderRadius: "4px",
                              overflow: "hidden",
                              border: "1px solid #d6b88a"
                            }}>
                              <div style={{
                                width: `${(item.score / item.max) * 100}%`,
                                backgroundColor: getProgressBarColor((item.score / item.max) * 100),
                                height: "100%",
                                borderRadius: "4px",
                                transition: "width 0.3s ease"
                              }}></div>
                            </div>
                            <span style={{
                              fontWeight: "600",
                              color: "#372C27",
                              fontSize: "14px",
                              minWidth: "35px",
                              textAlign: "right"
                            }}>{Math.round((item.score / item.max) * 100)}%</span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div style={{
                        textAlign: "center",
                        padding: "20px",
                        color: "#6B6B6B",
                        fontStyle: "italic"
                      }}>
                        <RefreshCw size={20} style={{ marginBottom: "10px" }} />
                        <div>Loading score breakdown...</div>
                        <button
                          onClick={refreshAiEvaluation}
                          style={{
                            marginTop: "10px",
                            padding: "8px 16px",
                            backgroundColor: "#6B6B6B",
                            color: "white",
                            border: "none",
                            borderRadius: "4px",
                            cursor: "pointer"
                          }}
                        >
                          Regenerate Analysis
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>


              {/* Detailed Analysis Section */}
              <div style={{
                marginTop: "20px",
                border: "1px solid #E4E4E4",
                borderRadius: "8px",
                overflow: "hidden"
              }}>
                <div
                  style={{
                    backgroundColor: "#6B6B6B",
                    color: "white",
                    padding: "12px 16px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    cursor: "pointer",
                    fontWeight: "bold"
                  }}
                  onClick={() => setShowDetailedAnalysis(!showDetailedAnalysis)}
                >
                  <span>Detailed analysis</span>
                  <ChevronDown
                    size={20}
                    style={{
                      transform: showDetailedAnalysis ? "rotate(180deg)" : "rotate(0deg)",
                      transition: "transform 0.2s ease"
                    }}
                  />
                </div>

                {showDetailedAnalysis && (
                  <div style={{
                    backgroundColor: "#F6F5F2",
                    padding: "20px",
                    color: "#372C27"
                  }}>
                               
                    {aiEvaluationResult ? (
                      <div style={{
                        backgroundColor: "white",
                        padding: "20px",
                        borderRadius: "8px",
                        border: "1px solid #E4E4E4",
                        maxHeight: "400px",
                        overflowY: "auto"
                      }}>
                           {/* Add this block in your modal, above the detailed analysis */}
<div style={{
  backgroundColor: "#F6F5F2",
  padding: "16px",
  borderRadius: "8px",
  marginBottom: "20px",
  borderLeft: "4px solid #6B6B6B"
}}>
  <p style={{ fontWeight: "bold", marginBottom: "10px", color: "#372C27" }}>
    Public Interest Score (PIS)
  </p>
  <div style={{ fontSize: "14px", color: "#4A3B34", lineHeight: "1.8" }}>
    <div>Employees: <strong>{pisCalculation.employees}</strong></div>
    <div>Annual Turnover: <strong>R {pisCalculation.turnover.toLocaleString()}</strong> → {pisCalculation.turnoverComponent}</div>
    <div>Liabilities: <strong>R {pisCalculation.liabilities.toLocaleString()}</strong> → {pisCalculation.liabilitiesComponent}</div>
    <div>Shareholders: <strong>{pisCalculation.shareholders}</strong></div>
    <div style={{ marginTop: "8px", fontWeight: "bold", color: "#372C27" }}>
      PIS = {pisCalculation.employees} + {pisCalculation.turnoverComponent} + {pisCalculation.liabilitiesComponent} + {pisCalculation.shareholders} = <span style={{ fontSize: "16px" }}>{pisCalculation.totalPIS}</span>
    </div>
    <div style={{ marginTop: "6px", color: "#6B6B6B" }}>
      Stage: <strong>{governanceStage}</strong> — {governanceRecommendation}
    </div>
  </div>
</div>
                        {formatAiResult(aiEvaluationResult)}
                      </div>
                    ) : (

                      <div style={{ color: "#372C27", lineHeight: "1.6" }}>
                        {governanceScore > 90 && (
                          <p style={{ margin: "0" }}>
                            <strong>Exceptional governance capability.</strong> Your business demonstrates outstanding governance maturity with comprehensive structures in place. You have all the necessary governance elements for investment readiness and complex operations.
                          </p>
                        )}
                        {governanceScore >= 81 && governanceScore <= 90 && (
                          <p style={{ margin: "0" }}>
                            <strong>Strong governance foundation.</strong> Your business shows excellent governance capabilities with most key elements in place. Your governance profile would inspire confidence from investors and stakeholders.
                          </p>
                        )}
                        {governanceScore >= 61 && governanceScore <= 80 && (
                          <p style={{ margin: "0" }}>
                            <strong>Developing governance with growth potential.</strong> You have established a good governance foundation but need to strengthen certain areas. Continued development in governance structures could significantly enhance your business profile.
                          </p>
                        )}
                        {governanceScore >= 41 && governanceScore <= 60 && (
                          <p style={{ margin: "0" }}>
                            <strong>Emerging governance requiring development.</strong> While you show governance potential, significant work is needed across multiple areas before you'll be viewed as having strong governance by investors and partners.
                          </p>
                        )}
                        {governanceScore <= 40 && (
                          <p style={{ margin: "0" }}>
                            <strong>Governance development essential.</strong> Your governance profile requires substantial strengthening across multiple dimensions. Focus on implementing basic governance structures and gradually building more sophisticated elements.
                          </p>
                        )}
                      </div>
                    )}

                    {evaluationError && (
                      <div style={{
                        marginTop: "15px",
                        padding: "12px",
                        backgroundColor: "#f8d7da",
                        color: "#721c24",
                        border: "1px solid #f5c6cb",
                        borderRadius: "6px",
                        fontSize: "14px",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px"
                      }}>
                        <AlertCircle size={16} />
                        {evaluationError}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      <style>{`
        .spin {
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </>
  );
}

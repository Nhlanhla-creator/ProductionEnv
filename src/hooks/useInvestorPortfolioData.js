import { useState, useEffect, useCallback } from "react";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc,
  setDoc,
} from "firebase/firestore";
import { auth, db } from "../firebaseConfig";
import { readScoreValue } from "../Investor/MyMatches/funderMatching";

// ── Stage & Status Vocabulary (aligned with MyCohorts.js) ─────────────────────
const CLOSED_STAGES = new Set([
  "deal complete",
  "deals closed",
  "deal closed",
  "disbursed",
  "awarded",
  "completed",
]);

const EXITED_LABELS = new Set([
  "exited",
  "exited (successful)",
  "exit",
  "repaid",
  "loan repaid",
]);

const DECLINED_STAGES = new Set([
  "deal declined",
  "declined",
  "decline",
  "rejected",
  "withdrawn",
  "withdrawn/declined",
]);

const APPLICATION_ENTRY_STAGES = new Set([
  "",
  "not specified",
  "submitted",
  "application",
  "application received",
  "applied",
  "matched",
]);

const norm = (val) => (val || "").toString().trim().toLowerCase();

export const isExitedDeal = (app) => {
  if (!app) return false;
  return (
    EXITED_LABELS.has(norm(app.investmentStatus)) ||
    EXITED_LABELS.has(norm(app.status)) ||
    EXITED_LABELS.has(norm(app.pipelineStage)) ||
    EXITED_LABELS.has(norm(app.stage))
  );
};

export const isClosedDeal = (app) => {
  if (!app || app.archived === true) return false;
  if (isDeclinedDeal(app)) return false;
  const primaryStage = norm(app.pipelineStage || app.stage || app.status);
  return CLOSED_STAGES.has(primaryStage) || isExitedDeal(app);
};

export const isDeclinedDeal = (app) => {
  if (!app) return false;
  const s = norm(app.pipelineStage || app.stage || app.status);
  return DECLINED_STAGES.has(s) || s.includes("declin") || s.includes("reject") || s.includes("withdraw");
};

export const classifyApplicationBucket = (app) => {
  if (isClosedDeal(app)) return "dealClosed";
  if (isDeclinedDeal(app)) return "withdrawnDeclined";
  const raw = norm(app.pipelineStage || app.stage || app.status);
  if (APPLICATION_ENTRY_STAGES.has(raw)) return "application";
  return "evaluation";
};

// ── Date & Currency Helpers ───────────────────────────────────────────────────
export const toDateSafe = (value) => {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  if (typeof value?.toDate === "function") {
    const d = value.toDate();
    return isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === "object" && typeof value.seconds === "number") {
    const d = new Date(value.seconds * 1000);
    return isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
};

export const parseAmountToNumber = (val) => {
  if (val === null || val === undefined || val === "") return 0;
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  const str = val.toString().trim();
  const lower = str.toLowerCase();
  const cleaned = lower.replace(/[^0-9.]/g, "");
  const base = parseFloat(cleaned);
  if (!Number.isFinite(base)) return 0;
  if (/\d\s*m(illion)?\b/.test(lower)) return base * 1_000_000;
  if (/\d\s*k\b/.test(lower)) return base * 1_000;
  return base;
};

const MONTH_NAMES_FULL = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];

const MONTH_NAMES_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export const parseFinancialYearStartMonth = (investorFormData = {}) => {
  const raw =
    investorFormData?.fundManageOverview?.financialYearStart ||
    investorFormData?.entityOverview?.financialYearStart ||
    "";
  if (!raw) return 6; // Default July (month index 6) when unset in profile
  const cleaned = raw.toString().trim().toLowerCase();
  const idx = MONTH_NAMES_FULL.findIndex((m) => m === cleaned || m.startsWith(cleaned));
  return idx !== -1 ? idx : 6;
};

export const getFyStartYearForDate = (date = new Date(), fyStartMonth = 6) => {
  const d = date instanceof Date && !isNaN(date.getTime()) ? date : new Date();
  return d.getMonth() >= fyStartMonth ? d.getFullYear() : d.getFullYear() - 1;
};

export const getFinancialYearMonths = (
  fyStartMonth = 6,
  fyStartYear = getFyStartYearForDate(new Date(), fyStartMonth)
) => {
  const labels = [];
  for (let i = 0; i < 12; i++) {
    const monthIdx = (fyStartMonth + i) % 12;
    const yr = fyStartYear + Math.floor((fyStartMonth + i) / 12);
    labels.push(`${MONTH_NAMES_SHORT[monthIdx]} ${yr}`);
  }
  return labels;
};

export const getFinancialQuarterLabels = (
  fyStartMonth = 6,
  fyStartYear = getFyStartYearForDate(new Date(), fyStartMonth)
) => {
  const q = (offset) => {
    const startIdx = (fyStartMonth + offset) % 12;
    const endIdx = (fyStartMonth + offset + 2) % 12;
    const startYr = fyStartYear + Math.floor((fyStartMonth + offset) / 12);
    const endYr = fyStartYear + Math.floor((fyStartMonth + offset + 2) / 12);
    const startName = MONTH_NAMES_SHORT[startIdx];
    const endName = MONTH_NAMES_SHORT[endIdx];
    return startYr === endYr
      ? `${startName}-${endName} ${endYr}`
      : `${startName} ${startYr}-${endName} ${endYr}`;
  };
  return [
    `Q1 (${q(0)})`,
    `Q2 (${q(3)})`,
    `Q3 (${q(6)})`,
    `Q4 (${q(9)})`,
  ];
};

export const getQuarterFromDate = (date, fyStartMonth = 6) => {
  const adjustedMonth = (date.getMonth() - fyStartMonth + 12) % 12;
  return Math.floor(adjustedMonth / 3); // 0..3
};

export const getFyMonthIndex = (date, fyStartMonth = 6) => {
  return (date.getMonth() - fyStartMonth + 12) % 12; // 0..11
};

// ── Entity Size & Score Helpers ───────────────────────────────────────────────
const resolveEntitySize = (profile = {}) => {
  const rawSize = (profile?.entityOverview?.entitySize || "").toString().trim().toLowerCase();
  if (rawSize === "micro") return "Micro";
  if (rawSize === "small") return "Small";
  if (rawSize === "medium") return "Medium";
  if (rawSize === "large") return "Large";

  const empRaw = profile?.entityOverview?.employeeCount;
  const emp = parseInt(empRaw, 10);
  if (Number.isFinite(emp) && emp > 0) {
    if (emp <= 10) return "Micro";
    if (emp <= 50) return "Small";
    if (emp <= 250) return "Medium";
    return "Large";
  }
  return null;
};

const firstFiniteScore = (...candidates) => {
  for (const c of candidates) {
    const v = readScoreValue(c);
    if (Number.isFinite(v)) return Math.round(Math.max(0, Math.min(100, v)));
  }
  return null;
};

export const extractSmeScores = (bigEvalData = {}, profileData = {}, appData = {}) => {
  const nested = bigEvalData?.scores || {};
  const bigScore = firstFiniteScore(
    nested.bigScore,
    bigEvalData?.totalScore,
    bigEvalData?.bigScore,
    profileData?.bigScore,
    appData?.bigScore
  );
  const compliance = firstFiniteScore(
    nested.compliance,
    bigEvalData?.complianceScore,
    profileData?.complianceScore,
    profileData?.compliance
  );
  const legitimacy = firstFiniteScore(
    nested.legitimacy,
    bigEvalData?.legitimacyScore,
    profileData?.legitimacyScore,
    profileData?.legitimacy
  );
  const fundability = firstFiniteScore(
    nested.fundability,
    bigEvalData?.fundabilityScore,
    profileData?.fundabilityScore,
    profileData?.fundability
  );
  const governance = firstFiniteScore(
    nested.governanceLeadership,
    nested.governance,
    nested.pis,
    bigEvalData?.publicInterestScore,
    bigEvalData?.governanceScore,
    profileData?.governanceScore,
    profileData?.pis
  );
  const leadership = firstFiniteScore(
    nested.leadership,
    nested.governanceLeadership,
    bigEvalData?.leadershipScore,
    profileData?.leadershipScore,
    profileData?.leadership
  );
  const operational = firstFiniteScore(
    nested.operational,
    bigEvalData?.operationalScore,
    profileData?.operationalScore
  );

  return {
    bigScore,
    compliance,
    legitimacy,
    fundability,
    governance,
    leadership,
    operational,
  };
};

// ── Portfolio Overview Metrics Computation ────────────────────────────────────
function resolveReferenceFyStartYear(closedDeals, allApps, fyStartMonth) {
  const closedDates = (closedDeals || [])
    .map((d) => d.approvalDate || d.updatedDate || d.createdDate)
    .filter(Boolean)
    .sort((a, b) => b.getTime() - a.getTime());
  if (closedDates.length > 0) {
    return getFyStartYearForDate(closedDates[0], fyStartMonth);
  }
  const appDates = (allApps || [])
    .map((a) => a.approvalDate || a.updatedDate || a.createdDate)
    .filter(Boolean)
    .sort((a, b) => b.getTime() - a.getTime());
  if (appDates.length > 0) {
    return getFyStartYearForDate(appDates[0], fyStartMonth);
  }
  return getFyStartYearForDate(new Date(), fyStartMonth);
}

function computeOverviewMetrics(closedDeals, uniqueClosedSMEs, fyStartMonth, fyStartYear) {
  const monthLabels = getFinancialYearMonths(fyStartMonth, fyStartYear);
  const quarterLabels = getFinancialQuarterLabels(fyStartMonth, fyStartYear);

  // 1. SMEs in Successful Deals (by entity size, deduplicated per SME)
  const activeSMEs = { Micro: 0, Small: 0, Medium: 0, Large: 0, Unspecified: 0 };
  uniqueClosedSMEs.forEach((sme) => {
    if (sme.entitySize && activeSMEs[sme.entitySize] !== undefined) {
      activeSMEs[sme.entitySize] += 1;
    } else {
      activeSMEs.Unspecified += 1;
    }
  });

  // 2. Average BIG Score & Funding Ready % (>= 80) across unique closed-deal SMEs
  const scoredSMEs = uniqueClosedSMEs.filter((sme) => sme.scores.bigScore !== null);
  const avgBigScore =
    scoredSMEs.length > 0
      ? Math.round(
          scoredSMEs.reduce((sum, sme) => sum + sme.scores.bigScore, 0) /
            scoredSMEs.length
        )
      : null;

  const individualScores = scoredSMEs.map((sme) => ({
    smeId: sme.smeId,
    companyName: sme.smeName,
    score: sme.scores.bigScore,
  }));

  const fundingReadySMEs = scoredSMEs
    .filter((sme) => sme.scores.bigScore >= 80)
    .map((sme) => ({
      smeId: sme.smeId,
      companyName: sme.smeName,
      score: sme.scores.bigScore,
    }));

  const fundingReadyPercentage =
    scoredSMEs.length > 0
      ? Math.round((fundingReadySMEs.length / scoredSMEs.length) * 100)
      : null;

  // 3. Portfolio Value & Funding Facilitated (R millions, bucketed by real deal dates)
  const monthlyAmounts = Array(12).fill(0);
  const quarterlyAmounts = Array(4).fill(0);
  const amountsByYear = {};
  let totalInvestment = 0;
  let datedValueDeals = 0;

  // 4. Time to Fund (days from applicationDate/createdAt to approvedAt/updatedAt)
  const monthlyDaysBuckets = Array.from({ length: 12 }, () => []);
  const quarterlyDaysBuckets = Array.from({ length: 4 }, () => []);
  const yearlyDaysBuckets = {};
  const allProcessingTimes = [];

  // 5. Follow-on & Exit tracking by quarter
  const dealCountPerSme = {};
  closedDeals.forEach((deal) => {
    const key = deal.smeId || deal.id;
    dealCountPerSme[key] = (dealCountPerSme[key] || 0) + 1;
  });

  const quarterlyClosedCounts = Array(4).fill(0);
  const quarterlyFollowOnCounts = Array(4).fill(0);
  const quarterlyExitedCounts = Array(4).fill(0);

  closedDeals.forEach((deal) => {
    const amt = deal.approvedAmount;
    totalInvestment += amt;

    const dealDate = deal.approvalDate || deal.updatedDate || deal.createdDate;
    if (dealDate) {
      datedValueDeals += 1;
      const qIdx = getQuarterFromDate(dealDate, fyStartMonth);
      const mIdx = getFyMonthIndex(dealDate, fyStartMonth);
      const yr = dealDate.getFullYear();
      const inActiveFy =
        !Number.isFinite(fyStartYear) ||
        getFyStartYearForDate(dealDate, fyStartMonth) === fyStartYear;

      amountsByYear[yr] = (amountsByYear[yr] || 0) + amt;

      if (inActiveFy) {
        quarterlyAmounts[qIdx] += amt;
        monthlyAmounts[mIdx] += amt;

        quarterlyClosedCounts[qIdx] += 1;
        const smeKey = deal.smeId || deal.id;
        const isFollowOn =
          (dealCountPerSme[smeKey] || 0) > 1 ||
          Boolean(deal.raw?.isFollowOn) ||
          norm(deal.raw?.fundingRound).includes("follow");
        if (isFollowOn) quarterlyFollowOnCounts[qIdx] += 1;
        if (deal.isExited || deal.hasCompletedRepayment) {
          quarterlyExitedCounts[qIdx] += 1;
        }
      }
    }

    if (deal.daysToFund !== null) {
      allProcessingTimes.push(deal.daysToFund);
      const refDate = deal.approvalDate || deal.updatedDate || deal.createdDate;
      if (refDate) {
        const qIdx = getQuarterFromDate(refDate, fyStartMonth);
        const mIdx = getFyMonthIndex(refDate, fyStartMonth);
        const yr = refDate.getFullYear();
        const inActiveFy =
          !Number.isFinite(fyStartYear) ||
          getFyStartYearForDate(refDate, fyStartMonth) === fyStartYear;
        if (inActiveFy) {
          quarterlyDaysBuckets[qIdx].push(deal.daysToFund);
          monthlyDaysBuckets[mIdx].push(deal.daysToFund);
        }
        if (!yearlyDaysBuckets[yr]) yearlyDaysBuckets[yr] = [];
        yearlyDaysBuckets[yr].push(deal.daysToFund);
      }
    }
  });

  const toMillions = (v) => parseFloat((v / 1_000_000).toFixed(2));
  const sortedValueYears = Object.keys(amountsByYear)
    .map(Number)
    .sort((a, b) => a - b);

  const yearlyValueLabels =
    sortedValueYears.length > 0
      ? sortedValueYears.map(String)
      : totalInvestment > 0
      ? [String(new Date().getFullYear())]
      : [];
  const yearlyValueData =
    sortedValueYears.length > 0
      ? sortedValueYears.map((y) => toMillions(amountsByYear[y]))
      : totalInvestment > 0
      ? [toMillions(totalInvestment)]
      : [];

  const avgBucket = (arr) =>
    arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;

  const sortedTimeYears = Object.keys(yearlyDaysBuckets)
    .map(Number)
    .sort((a, b) => a - b);

  const avgDaysToFund =
    allProcessingTimes.length > 0 ? avgBucket(allProcessingTimes) : null;

  // Overall Follow-on Funding Rate (% of unique closed-deal SMEs with >1 closed deal or flagged follow-on)
  const followOnSmeCount = uniqueClosedSMEs.filter(
    (sme) =>
      (dealCountPerSme[sme.smeId] || 0) > 1 ||
      sme.deals.some(
        (d) =>
          Boolean(d.raw?.isFollowOn) ||
          norm(d.raw?.fundingRound).includes("follow")
      )
  ).length;

  const followOnRate =
    uniqueClosedSMEs.length > 0
      ? Math.round((followOnSmeCount / uniqueClosedSMEs.length) * 100)
      : null;

  const followOnQuarterly = quarterlyClosedCounts.map((total, idx) =>
    total > 0 ? Math.round((quarterlyFollowOnCounts[idx] / total) * 100) : 0
  );

  // Overall Exit / Repayment Ratio (% of closed deals that have exited or completed repayment)
  const exitedDealCount = closedDeals.filter(
    (d) => d.isExited || d.hasCompletedRepayment
  ).length;
  const exitRepaymentRate =
    closedDeals.length > 0
      ? Math.round((exitedDealCount / closedDeals.length) * 100)
      : null;

  const exitRepaymentQuarterly = quarterlyClosedCounts.map((total, idx) =>
    total > 0 ? Math.round((quarterlyExitedCounts[idx] / total) * 100) : 0
  );

  return {
    monthLabels,
    quarterLabels,
    totalClosedDeals: closedDeals.length,
    totalUniqueSMEs: uniqueClosedSMEs.length,
    activeSMEs,
    averageBIGScore: {
      averageScore: avgBigScore,
      individualScores,
      totalSMEs: scoredSMEs.length,
    },
    fundingReady: {
      percentage: fundingReadyPercentage,
      readyCount: fundingReadySMEs.length,
      totalScored: scoredSMEs.length,
      fundingReadySMEs,
    },
    portfolioValue: {
      currentValueMillions: toMillions(totalInvestment),
      totalInvestmentZar: totalInvestment,
      totalDeals: closedDeals.length,
      datedValueDeals,
      monthlyData: monthlyAmounts.map(toMillions),
      quarterlyData: quarterlyAmounts.map(toMillions),
      yearlyData: yearlyValueData,
      yearlyLabels: yearlyValueLabels,
    },
    timeToFund: {
      averageDays: avgDaysToFund,
      totalMeasured: allProcessingTimes.length,
      monthlyData: monthlyDaysBuckets.map(avgBucket),
      quarterlyData: quarterlyDaysBuckets.map(avgBucket),
      yearlyData: sortedTimeYears.map((y) => avgBucket(yearlyDaysBuckets[y])),
      yearlyLabels: sortedTimeYears.map(String),
    },
    followOn: {
      currentRate: followOnRate,
      followOnSmeCount,
      totalSMEs: uniqueClosedSMEs.length,
      quarterlyData: followOnQuarterly,
    },
    exitRepayment: {
      currentRate: exitRepaymentRate,
      exitedDealCount,
      totalDeals: closedDeals.length,
      quarterlyData: exitRepaymentQuarterly,
    },
  };
}

// ── Main Hook ─────────────────────────────────────────────────────────────────
const EMPTY_KPI_CONFIG = {
  hiddenIds: [],
  removedIds: [],
  customKpis: [],
};

const sanitizeKpiConfig = (raw) => {
  if (!raw || typeof raw !== "object") return { ...EMPTY_KPI_CONFIG };
  return {
    hiddenIds: Array.isArray(raw.hiddenIds) ? [...new Set(raw.hiddenIds)] : [],
    removedIds: Array.isArray(raw.removedIds) ? [...new Set(raw.removedIds)] : [],
    customKpis: Array.isArray(raw.customKpis) ? raw.customKpis.filter(Boolean) : [],
  };
};

const getLocalKpiConfigKey = (uid) => `investorPortfolioKpiConfig_v1_${uid}`;

export function useInvestorPortfolioData() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [allApps, setAllApps] = useState([]);
  const [closedDeals, setClosedDeals] = useState([]);
  const [uniqueClosedSMEs, setUniqueClosedSMEs] = useState([]);
  const [investorProfile, setInvestorProfile] = useState({});
  const [financialYearStartMonth, setFinancialYearStartMonth] = useState(6);
  const [activeFyStartYear, setActiveFyStartYear] = useState(() =>
    getFyStartYearForDate(new Date(), 6)
  );
  const [overviewMetrics, setOverviewMetrics] = useState(null);

  const [effectiveInvestorUid, setEffectiveInvestorUid] = useState(null);
  const [isViewerImpersonating, setIsViewerImpersonating] = useState(false);
  const [kpiConfig, setKpiConfig] = useState({ ...EMPTY_KPI_CONFIG });
  const [activeSectionId, setActiveSectionId] = useState("overview");

  const persistKpiConfig = useCallback(
    async (updater) => {
      setKpiConfig((prev) => {
        const nextRaw = typeof updater === "function" ? updater(prev) : updater;
        const next = sanitizeKpiConfig(nextRaw);

        if (effectiveInvestorUid && typeof window !== "undefined") {
          try {
            window.localStorage.setItem(
              getLocalKpiConfigKey(effectiveInvestorUid),
              JSON.stringify(next)
            );
          } catch {}
        }

        if (effectiveInvestorUid && !isViewerImpersonating) {
          setDoc(
            doc(db, "MyuniversalProfiles", effectiveInvestorUid),
            {
              portfolioKpiConfig: {
                ...next,
                updatedAt: new Date().toISOString(),
              },
            },
            { merge: true }
          ).catch((err) => {
            console.error("Failed to save portfolioKpiConfig to Firestore:", err);
          });
        }

        return next;
      });
    },
    [effectiveInvestorUid, isViewerImpersonating]
  );

  const hideKpi = useCallback(
    (kpiId) => {
      if (!kpiId) return;
      persistKpiConfig((prev) => ({
        ...prev,
        hiddenIds: prev.hiddenIds.includes(kpiId)
          ? prev.hiddenIds
          : [...prev.hiddenIds, kpiId],
      }));
    },
    [persistKpiConfig]
  );

  const restoreKpi = useCallback(
    (kpiId) => {
      if (!kpiId) return;
      persistKpiConfig((prev) => ({
        ...prev,
        hiddenIds: prev.hiddenIds.filter((id) => id !== kpiId),
      }));
    },
    [persistKpiConfig]
  );

  const removeKpi = useCallback(
    (kpiId) => {
      if (!kpiId) return;
      persistKpiConfig((prev) => {
        const isCustom = prev.customKpis.some((k) => k.id === kpiId);
        if (isCustom) {
          return {
            ...prev,
            hiddenIds: prev.hiddenIds.filter((id) => id !== kpiId),
            customKpis: prev.customKpis.filter((k) => k.id !== kpiId),
          };
        }
        return {
          ...prev,
          hiddenIds: prev.hiddenIds.filter((id) => id !== kpiId),
          removedIds: prev.removedIds.includes(kpiId)
            ? prev.removedIds
            : [...prev.removedIds, kpiId],
        };
      });
    },
    [persistKpiConfig]
  );

  const addCustomKpi = useCallback(
    (kpiPayload) => {
      const id = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const newKpi = {
        id,
        createdAt: new Date().toISOString(),
        ...kpiPayload,
      };
      persistKpiConfig((prev) => ({
        ...prev,
        customKpis: [...prev.customKpis, newKpi],
      }));
      return newKpi;
    },
    [persistKpiConfig]
  );

  const updateCustomKpi = useCallback(
    (kpiId, patch) => {
      if (!kpiId) return;
      persistKpiConfig((prev) => ({
        ...prev,
        customKpis: prev.customKpis.map((k) =>
          k.id === kpiId ? { ...k, ...patch, updatedAt: new Date().toISOString() } : k
        ),
      }));
    },
    [persistKpiConfig]
  );

  const isKpiVisible = useCallback(
    (kpiId) =>
      !kpiConfig.hiddenIds.includes(kpiId) &&
      !kpiConfig.removedIds.includes(kpiId),
    [kpiConfig.hiddenIds, kpiConfig.removedIds]
  );

  const getCustomKpisForSection = useCallback(
    (sectionId) =>
      kpiConfig.customKpis.filter(
        (k) =>
          k.sectionId === sectionId &&
          !kpiConfig.hiddenIds.includes(k.id) &&
          !kpiConfig.removedIds.includes(k.id)
      ),
    [kpiConfig.customKpis, kpiConfig.hiddenIds, kpiConfig.removedIds]
  );

  const fetchPortfolio = useCallback(async (uid) => {
    if (!uid) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Support CMF / Admin viewer impersonation mode if active
      const isViewerMode =
        typeof window !== "undefined" &&
        (sessionStorage.getItem("investorViewMode") === "true" ||
          sessionStorage.getItem("viewOrigin") === "cmf") &&
        Boolean(sessionStorage.getItem("viewingSMEId"));
      const effectiveUid = isViewerMode
        ? sessionStorage.getItem("viewingSMEId")
        : uid;

      setEffectiveInvestorUid(effectiveUid);
      setIsViewerImpersonating(isViewerMode);

      // 1. Fetch investor profile & investor's applications in parallel
      const [myProfSnap, uniProfSnap, appsSnap] = await Promise.all([
        getDoc(doc(db, "MyuniversalProfiles", effectiveUid)).catch(() => null),
        getDoc(doc(db, "universalProfiles", effectiveUid)).catch(() => null),
        getDocs(
          query(
            collection(db, "investorApplications"),
            where("funderId", "==", effectiveUid)
          )
        ),
      ]);

      const rawInvestorDoc =
        (myProfSnap && myProfSnap.exists() && myProfSnap.data()) ||
        (uniProfSnap && uniProfSnap.exists() && uniProfSnap.data()) ||
        {};
      const invFormData = rawInvestorDoc.formData || rawInvestorDoc || {};
      const fyStart = parseFinancialYearStartMonth(invFormData);

      // Load saved KPI layout config from Firestore (falling back to localStorage cache)
      let loadedKpiConfig = rawInvestorDoc.portfolioKpiConfig || null;
      if (!loadedKpiConfig && typeof window !== "undefined") {
        try {
          const cached = window.localStorage.getItem(getLocalKpiConfigKey(effectiveUid));
          if (cached) loadedKpiConfig = JSON.parse(cached);
        } catch {}
      }
      const cleanKpiConfig = sanitizeKpiConfig(loadedKpiConfig);
      setKpiConfig(cleanKpiConfig);
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(
            getLocalKpiConfigKey(effectiveUid),
            JSON.stringify(cleanKpiConfig)
          );
        } catch {}
      }

      setInvestorProfile(invFormData);
      setFinancialYearStartMonth(fyStart);

      const rawApplications = appsSnap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));

      // 2. Collect unique SME IDs across all applications
      const smeIds = [
        ...new Set(
          rawApplications
            .map((a) => a.smeId || a.userId)
            .filter(Boolean)
        ),
      ];

      // 3. Batch-fetch universalProfiles, bigEvaluations, loan-repayments, and cap-table in parallel
      const chunks = [];
      for (let i = 0; i < smeIds.length; i += 10) {
        chunks.push(smeIds.slice(i, i + 10));
      }

      const [profileEntries, bigEvalEntries, repaymentEntries, capTableSnaps] =
        await Promise.all([
          Promise.all(
            smeIds.map(async (id) => {
              try {
                const snap = await getDoc(doc(db, "universalProfiles", id));
                return snap.exists() ? [id, snap.data()] : null;
              } catch {
                return null;
              }
            })
          ),
          Promise.all(
            smeIds.map(async (id) => {
              try {
                const snap = await getDoc(doc(db, "bigEvaluations", id));
                return snap.exists() ? [id, snap.data()] : null;
              } catch {
                return null;
              }
            })
          ),
          Promise.all(
            smeIds.map(async (id) => {
              try {
                const snap = await getDoc(doc(db, "loan-repayments", id));
                return snap.exists() ? [id, snap.data()] : null;
              } catch {
                return null;
              }
            })
          ),
          Promise.all(
            chunks.map((chunk) =>
              getDocs(
                query(collection(db, "cap-table"), where("smeId", "in", chunk))
              ).catch(() => ({ docs: [] }))
            )
          ),
        ]);

      const profilesMap = Object.fromEntries(profileEntries.filter(Boolean));
      const bigEvalsMap = Object.fromEntries(bigEvalEntries.filter(Boolean));
      const repaymentsMap = Object.fromEntries(repaymentEntries.filter(Boolean));

      const capTableBySme = {};
      capTableSnaps.forEach((snap) => {
        snap.docs.forEach((d) => {
          const data = d.data();
          if (data.smeId) {
            if (!capTableBySme[data.smeId]) capTableBySme[data.smeId] = [];
            capTableBySme[data.smeId].push({ id: d.id, ...data });
          }
        });
      });

      // 4. Enrich every application with profile, scores, dates, amounts, flags, and cap-table
      const enrichedApps = rawApplications.map((app) => {
        const smeId = app.smeId || app.userId || null;
        const profile = (smeId && profilesMap[smeId]) || {};
        const bigEval = (smeId && bigEvalsMap[smeId]) || {};
        const repaymentDoc = (smeId && repaymentsMap[smeId]) || null;
        const capTables = (smeId && capTableBySme[smeId]) || [];

        const entity = profile.entityOverview || {};
        const smeName =
          entity.tradingName ||
          entity.registeredName ||
          app.companyName ||
          app.smeName ||
          "Unnamed Business";

        const scores = extractSmeScores(bigEval, profile, app);
        const entitySize = resolveEntitySize(profile);

        const createdDate = toDateSafe(app.applicationDate || app.createdAt);
        const approvalDate = toDateSafe(app.fundingDetails?.approvedAt);
        const updatedDate = toDateSafe(app.updatedAt);

        const endRefDate = approvalDate || updatedDate;
        let daysToFund = null;
        if (createdDate && endRefDate) {
          const diff = Math.ceil(
            (endRefDate.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24)
          );
          if (diff >= 0 && diff <= 3650) {
            daysToFund = diff;
          }
        }

        const approvedAmount = parseAmountToNumber(
          app.fundingDetails?.amountApproved ?? app.fundingRequired ?? 0
        );

        const defaultFlags = Array.isArray(repaymentDoc?.flags)
          ? repaymentDoc.flags
          : [];
        const hasCompletedRepayment =
          norm(repaymentDoc?.status) === "completed" ||
          norm(repaymentDoc?.status) === "repaid" ||
          norm(repaymentDoc?.repaymentStatus) === "completed";

        const coFunderCount = capTables.reduce((sum, ct) => {
          const invArr = Array.isArray(ct.investors) ? ct.investors.length : 0;
          return sum + invArr;
        }, 0);

        return {
          id: app.id,
          smeId,
          smeName,
          raw: app,
          profile,
          bigEval,
          scores,
          entitySize,
          approvedAmount,
          investmentType:
            app.fundingDetails?.investmentType || app.investmentType || null,
          pipelineStage: app.pipelineStage || app.stage || app.status || "Application",
          investmentStatus: app.investmentStatus || app.status || null,
          isClosed: isClosedDeal(app),
          isExited: isExitedDeal(app),
          isDeclined: isDeclinedDeal(app),
          funnelBucket: classifyApplicationBucket(app),
          createdDate,
          approvalDate,
          updatedDate,
          daysToFund,
          defaultFlags,
          hasCompletedRepayment,
          repaymentDoc,
          capTables,
          coFunderCount: coFunderCount > 0 ? coFunderCount : 1,
        };
      });

      const closed = enrichedApps.filter((a) => a.isClosed);

      // Deduplicate closed deals by smeId for SME-level charts (size, BIG Score, demographics, etc.)
      const bySmeMap = new Map();
      closed.forEach((deal) => {
        const key = deal.smeId || deal.id;
        if (!bySmeMap.has(key)) {
          bySmeMap.set(key, {
            smeId: key,
            smeName: deal.smeName,
            profile: deal.profile,
            bigEval: deal.bigEval,
            scores: deal.scores,
            entitySize: deal.entitySize,
            defaultFlags: deal.defaultFlags,
            coFunderCount: deal.coFunderCount,
            deals: [deal],
            totalApprovedAmount: deal.approvedAmount,
          });
        } else {
          const entry = bySmeMap.get(key);
          entry.deals.push(deal);
          entry.totalApprovedAmount += deal.approvedAmount;
        }
      });

      const uniqueSMEs = Array.from(bySmeMap.values());
      const refFyYear = resolveReferenceFyStartYear(closed, enrichedApps, fyStart);
      const computedOverview = computeOverviewMetrics(closed, uniqueSMEs, fyStart, refFyYear);

      setActiveFyStartYear(refFyYear);
      setAllApps(enrichedApps);
      setClosedDeals(closed);
      setUniqueClosedSMEs(uniqueSMEs);
      setOverviewMetrics(computedOverview);
    } catch (err) {
      console.error("Error fetching investor portfolio data:", err);
      setError(err.message || "Failed to load portfolio data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user) {
        fetchPortfolio(user.uid);
      } else {
        setAllApps([]);
        setClosedDeals([]);
        setUniqueClosedSMEs([]);
        setOverviewMetrics(null);
        setLoading(false);
      }
    });
    return () => unsub();
  }, [fetchPortfolio]);

  return {
    loading,
    error,
    allApps,
    closedDeals,
    uniqueClosedSMEs,
    investorProfile,
    financialYearStartMonth,
    activeFyStartYear,
    overviewMetrics,
    kpiConfig,
    activeSectionId,
    setActiveSectionId,
    isKpiVisible,
    hideKpi,
    restoreKpi,
    removeKpi,
    addCustomKpi,
    updateCustomKpi,
    getCustomKpisForSection,
    refetch: () => {
      if (auth.currentUser) fetchPortfolio(auth.currentUser.uid);
    },
  };
}

import { annualRevenueRand } from "../utils/revenueFigures";
import { useState, useEffect, useCallback } from "react";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc,
} from "firebase/firestore";
import { auth, db } from "../firebaseConfig";
import {
  calculateHybridScore,
  normalizeSMEProfile,
  buildScoringFund,
} from "../Investor/MyMatches/funderMatching";
import {
  isClosedDeal,
  toDateSafe,
  parseAmountToNumber,
  extractSmeScores,
} from "./useInvestorPortfolioData";

const avg = (arr) =>
  arr.length
    ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10
    : 0;

const BUCKET_LABELS = ["0–49", "50–60", "60–70", "70–80", "80–100"];

const buildScoreStats = (values = []) => {
  const valid = values.filter(
    (v) => typeof v === "number" && Number.isFinite(v) && v > 0
  );
  const dist = Object.fromEntries(BUCKET_LABELS.map((b) => [b, 0]));
  valid.forEach((s) => {
    if (s < 50) dist["0–49"]++;
    else if (s < 60) dist["50–60"]++;
    else if (s < 70) dist["60–70"]++;
    else if (s < 80) dist["70–80"]++;
    else dist["80–100"]++;
  });
  return {
    avg: avg(valid),
    min: valid.length ? Math.min(...valid) : 0,
    max: valid.length ? Math.max(...valid) : 0,
    dist,
    count: valid.length,
  };
};

const SECTOR_CATEGORY_MAP = {
  "Healthcare / Nursing / Medical": "Health & Social Services",
  "NGO / Non-Profit / Community Services": "Health & Social Services",
  "Security / Emergency Services": "Health & Social Services",
  "Consulting / Business Services": "Business",
  "Human Resources / Recruitment": "Business",
  "Advertising / Marketing / PR": "Business",
  "Hospitality / Hotel / Catering": "Business",
  "Tourism / Travel / Leisure": "Business",
  "Accounting / Finance": "Finance",
  "Banking / Insurance / Investments": "Finance",
  "Legal / Law": "Law",
  "ICT / Information Technology": "Technology & Engineering",
  "Engineering (Civil, Mechanical, Electrical)": "Technology & Engineering",
  "Construction / Building / Civils": "Technology & Engineering",
  "Manufacturing / Production": "Technology & Engineering",
  "Trades / Artisans / Technical": "Technology & Engineering",
  "Telecommunications": "Technology & Engineering",
  "Education / Training / Teaching": "Science, Research & Education",
  "Science / Research / Development": "Science, Research & Education",
  "Agriculture / Forestry / Fishing": "Science, Research & Education",
  "Mining / Energy / Oil & Gas": "Science, Research & Education",
  "Generalist": "Other",
  "Automotive / Motor Industry": "Other",
  "Call Centre / Customer Service": "Other",
  "Retail / Wholesale / Sales": "Other",
  "Real Estate / Property": "Other",
  "Arts / Entertainment": "Other",
  "Media / Journalism / Publishing": "Other",
};

const EMPTY_SECTOR_CATEGORIES = () => ({
  "Health & Social Services": 0,
  "Business": 0,
  "Finance": 0,
  "Law": 0,
  "Technology & Engineering": 0,
  "Science, Research & Education": 0,
  "Other": 0,
});

const categorizeSector = (sec = "") => {
  const s = sec.toString().trim();
  if (!s) return "Other";
  for (const [k, v] of Object.entries(SECTOR_CATEGORY_MAP)) {
    if (s.includes(k) || k.includes(s)) return v;
  }
  const l = s.toLowerCase();
  if (l.match(/health|care|medical|nursing|ngo|non-profit|community|security|emergency/))
    return "Health & Social Services";
  if (l.match(/business|consult|hr|human resource|market|advert|hospitality|hotel|catering|tourism|travel|leisure/))
    return "Business";
  if (l.match(/finance|account|bank|insurance|invest/)) return "Finance";
  if (l.match(/law|legal/)) return "Law";
  if (l.match(/tech|ict|information|engineer|construct|building|manufactur|production|trade|artisan|technical|telecom/))
    return "Technology & Engineering";
  if (l.match(/science|research|develop|education|teach|train|agriculture|forestry|fishing|mining|energy|oil|gas/))
    return "Science, Research & Education";
  return "Other";
};

const formatCleanLabel = (val, fallback = "Unspecified") => {
  if (!val) return fallback;
  const raw = val.toString().trim();
  if (!raw) return fallback;
  if (raw.toLowerCase() === "ict") return "ICT";
  if (raw.toLowerCase() === "southafrica" || raw.toLowerCase() === "south_africa") {
    return "South Africa";
  }
  return raw
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const formatInstrumentLabel = (val) => {
  if (!val) return null;
  const s = val.toString().trim();
  if (!s) return null;
  const low = s.toLowerCase();
  if (low.includes("equity")) return "Equity";
  if (low.includes("debt") || low.includes("loan")) return "Debt";
  if (low.includes("grant")) return "Grant";
  if (low.includes("convertible")) return "Convertible";
  return formatCleanLabel(s);
};

const parseSlaDays = (investorForm = {}) => {
  const firstFund = Array.isArray(investorForm?.fundDetails?.funds)
    ? investorForm.fundDetails.funds[0]
    : null;
  const raw =
    investorForm?.applicationBrief?.estimatedReviewTime ||
    investorForm?.fundManageOverview?.dueDiligenceTimeline ||
    investorForm?.generalInvestmentPreference?.dueDiligenceTimeline ||
    firstFund?.dueDiligenceTimeline ||
    "";
  const str = String(raw).toLowerCase();
  const match = str.match(/\d+/);
  if (!match) return null;
  let n = parseInt(match[0], 10);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (str.includes("week")) n *= 7;
  else if (str.includes("month")) n *= 30;
  return n <= 180 ? n : null;
};

const MONTH_ABBR = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/**
 * Fetches platform-wide BIG Marketplace ecosystem metrics:
 * - All SME profiles (`universalProfiles`) + BIG evaluations (`bigEvaluations`)
 * - All Investor / Funder profiles (`MyuniversalProfiles`)
 * - Signed-in investor's own closed deals ONLY for the optional "My Portfolio" line overlay
 */
export const useInvestorInsightsData = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [insightsData, setInsightsData] = useState(null);

  const loadInsights = useCallback(async (uid) => {
    if (!uid) {
      setInsightsData(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const isViewerMode =
        typeof window !== "undefined" &&
        (sessionStorage.getItem("investorViewMode") === "true" ||
          sessionStorage.getItem("viewOrigin") === "cmf") &&
        Boolean(sessionStorage.getItem("viewingSMEId"));
      const effectiveUid = isViewerMode
        ? sessionStorage.getItem("viewingSMEId")
        : uid;

      // 1. Fetch ALL SME profiles, ALL Investor profiles, ALL BIG evaluations,
      //    plus current investor's closed deals (used strictly for My Portfolio histogram overlay)
      const [smeProfilesSnap, investorProfilesSnap, bigEvalsSnap, myAppsSnap] =
        await Promise.all([
          getDocs(collection(db, "universalProfiles")).catch(() => ({ docs: [] })),
          getDocs(collection(db, "MyuniversalProfiles")).catch(() => ({ docs: [] })),
          getDocs(collection(db, "bigEvaluations")).catch(() => null),
          getDocs(
            query(
              collection(db, "investorApplications"),
              where("funderId", "==", effectiveUid)
            )
          ).catch(() => ({ docs: [] })),
        ]);

      // 2. Build lookup maps
      const smeProfilesMap = {};
      smeProfilesSnap.docs.forEach((d) => {
        smeProfilesMap[d.id] = d.data() || {};
      });

      const investorProfilesMap = {};
      investorProfilesSnap.docs.forEach((d) => {
        investorProfilesMap[d.id] = d.data() || {};
      });

      const bigEvalsMap = {};
      if (bigEvalsSnap && Array.isArray(bigEvalsSnap.docs)) {
        bigEvalsSnap.docs.forEach((d) => {
          bigEvalsMap[d.id] = d.data() || {};
        });
      }

      // Build scoring funds across ALL platform investors for genuine ecosystem match scoring
      const allPlatformScoringFunds = [];
      const funderReviewDaysList = [];

      Object.values(investorProfilesMap).forEach((prof) => {
        const form = prof.formData || prof || {};
        const sla = parseSlaDays(form);
        if (sla !== null) funderReviewDaysList.push(sla);

        const funds =
          Array.isArray(form?.fundDetails?.funds) &&
          form.fundDetails.funds.length > 0
            ? form.fundDetails.funds
            : null;
        if (funds) {
          funds.forEach((f, idx) => {
            allPlatformScoringFunds.push(buildScoringFund(form, f || {}, idx));
          });
        } else if (
          form?.generalInvestmentPreference ||
          form?.fundManageOverview
        ) {
          allPlatformScoringFunds.push(buildScoringFund(form, {}, 0));
        }
      });

      // Fallback individual bigEvaluations reads for investor's closed deals if bulk read was blocked
      const myAppsRaw = myAppsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const missingEvalIds = [
        ...new Set(
          myAppsRaw
            .map((a) => a.smeId || a.userId)
            .filter((sid) => sid && !bigEvalsMap[sid])
        ),
      ];
      if (missingEvalIds.length > 0) {
        const fetchedMissing = await Promise.all(
          missingEvalIds.map(async (sid) => {
            try {
              const snap = await getDoc(doc(db, "bigEvaluations", sid));
              return snap.exists() ? [sid, snap.data()] : null;
            } catch {
              return null;
            }
          })
        );
        fetchedMissing.filter(Boolean).forEach(([sid, data]) => {
          bigEvalsMap[sid] = data;
        });
      }

      const computeEcosystemBestMatchPct = (profile = {}) => {
        if (!profile || Object.keys(profile).length === 0) return 0;
        if (allPlatformScoringFunds.length === 0) return 0;
        const normalizedSme = normalizeSMEProfile(profile);
        let best = 0;
        for (let i = 0; i < allPlatformScoringFunds.length; i++) {
          const res = calculateHybridScore(normalizedSme, allPlatformScoringFunds[i]);
          if (res?.score > best) best = res.score;
          if (best >= 100) break;
        }
        return best;
      };

      // 3. Build ALL platform SMEs dataset (entire ecosystem)
      const ecosystemItems = Object.entries(smeProfilesMap)
        .filter(([id, data]) => {
          const entity = data.entityOverview || {};
          // Skip docs that belong solely to an investor account with no SME profile data
          if (investorProfilesMap[id] && !data.useOfFunds && !entity.registeredName) {
            return false;
          }
          return Boolean(
            entity.registeredName ||
              entity.tradingName ||
              data.useOfFunds ||
              data.financialOverview ||
              (Array.isArray(entity.economicSectors) && entity.economicSectors.length > 0) ||
              data.bigScore
          );
        })
        .map(([id, profile]) => {
          const entity = profile.entityOverview || {};
          const bigEval = bigEvalsMap[id] || {};
          const scores = extractSmeScores(bigEval, profile, {});
          const rawSectors = Array.isArray(entity.economicSectors)
            ? entity.economicSectors
            : entity.economicSectors
            ? [entity.economicSectors]
            : [];
          const instruments = (
            Array.isArray(profile.useOfFunds?.fundingInstruments)
              ? profile.useOfFunds.fundingInstruments
              : profile.useOfFunds?.fundingInstruments
              ? [profile.useOfFunds.fundingInstruments]
              : []
          )
            .map(formatInstrumentLabel)
            .filter(Boolean);

          const fundingReq = parseAmountToNumber(profile.useOfFunds?.amountRequested);
          const annualRev = annualRevenueRand(profile);
          const smeName =
            entity.tradingName ||
            entity.registeredName ||
            profile.companyName ||
            "Unnamed SME";

          const createdDate = toDateSafe(
            profile.createdAt || entity.createdAt || profile.updatedAt
          );

          const province = formatCleanLabel(
            entity.province || entity.location,
            "Unspecified"
          );

          return {
            smeId: id,
            smeName,
            profile,
            scores,
            hasBigScore: scores.bigScore !== null && scores.bigScore !== undefined,
            bigScore: scores.bigScore ?? 0,
            compliance: scores.compliance ?? 0,
            legitimacy: scores.legitimacy ?? 0,
            fundability: scores.fundability ?? 0,
            matchPercentage: computeEcosystemBestMatchPct(profile),
            sectors: rawSectors,
            operationStage: formatCleanLabel(
              entity.operationStage || profile.applicationOverview?.fundingStage,
              "Unspecified"
            ),
            province,
            instruments,
            fundingRequired: fundingReq,
            annualRevenue: annualRev,
            createdDate,
          };
        });

      const ecosystemById = Object.fromEntries(
        ecosystemItems.map((item) => [item.smeId, item])
      );

      // 4. Signed-in Investor's Closed Portfolio (ONLY for "My Portfolio" overlay line on histograms)
      const myClosedApps = myAppsRaw.filter((a) => isClosedDeal(a));
      const myClosedBySme = new Map();
      myClosedApps.forEach((app) => {
        const sid = app.smeId || app.userId || app.id;
        if (myClosedBySme.has(sid)) return;
        const eco = ecosystemById[sid];
        const profile = eco?.profile || smeProfilesMap[sid] || {};
        const bigEval = bigEvalsMap[sid] || {};
        const scores = extractSmeScores(bigEval, profile, app);
        const rawMatch = Number(app.matchPercentage);
        const matchPct =
          Number.isFinite(rawMatch) && rawMatch > 0
            ? Math.round(rawMatch)
            : eco?.matchPercentage ?? computeEcosystemBestMatchPct(profile);

        myClosedBySme.set(sid, {
          smeId: sid,
          hasBigScore: scores.bigScore !== null && scores.bigScore !== undefined,
          bigScore: scores.bigScore ?? 0,
          matchPercentage: matchPct,
        });
      });
      const portfolioSmes = Array.from(myClosedBySme.values());

      // ── 5. Ecosystem Selection Metrics (ALL platform SMEs & Funders) ──
      const ecoScoredBig = ecosystemItems.filter((s) => s.hasBigScore);
      const ecoBigStats = buildScoreStats(ecoScoredBig.map((s) => s.bigScore));
      const ecoMatchStats = buildScoreStats(
        ecosystemItems.map((s) => s.matchPercentage)
      );
      const ecoFundingReadyCount = ecoScoredBig.filter(
        (s) => s.bigScore >= 70
      ).length;
      const ecoFundingReadyRate =
        ecoScoredBig.length > 0
          ? Math.round((ecoFundingReadyCount / ecoScoredBig.length) * 100)
          : 0;

      const avgFunderReviewDays =
        funderReviewDaysList.length > 0
          ? Math.round(avg(funderReviewDaysList))
          : 0;

      const stageDist = {};
      ecosystemItems.forEach((s) => {
        const st = s.operationStage || "Unspecified";
        stageDist[st] = (stageDist[st] || 0) + 1;
      });

      // Portfolio overlay histograms (strictly for "My Portfolio" orange comparison line)
      const portBigStats = buildScoreStats(
        portfolioSmes.filter((s) => s.hasBigScore).map((s) => s.bigScore)
      );
      const portMatchStats = buildScoreStats(
        portfolioSmes.map((s) => s.matchPercentage)
      );

      // ── 6. Headline KPIs (100% Entire Ecosystem) ──
      const ecoFundingValues = ecosystemItems
        .map((s) => s.fundingRequired)
        .filter((v) => v > 0);
      const avgEcoFunding =
        ecoFundingValues.length > 0
          ? Math.round(
              ecoFundingValues.reduce((s, v) => s + v, 0) /
                ecoFundingValues.length
            )
          : 0;

      // ── 7. Funder Types & Reach (Entire Ecosystem) ──
      const funderTypeCounts = {};
      Object.values(investorProfilesMap).forEach((prof) => {
        const form = prof.formData || prof || {};
        const rawType =
          form.fundManageOverview?.firmType ||
          form.fundManageOverview?.investorType ||
          form.entityOverview?.firmType ||
          form.entityOverview?.investorType ||
          "";
        const label = rawType ? rawType.toString().trim() : "Unspecified";
        funderTypeCounts[label] = (funderTypeCounts[label] || 0) + 1;
      });

      const provinceCounts = {};
      ecosystemItems.forEach((s) => {
        const prov = s.province || "Unspecified";
        provinceCounts[prov] = (provinceCounts[prov] || 0) + 1;
      });

      const longestEstablishedSMEs = ecosystemItems
        .filter((s) => s.createdDate)
        .sort((a, b) => a.createdDate.getTime() - b.createdDate.getTime())
        .slice(0, 3)
        .map((s) => ({
          name: s.smeName,
          stage: s.operationStage,
          daysOnPlatform: Math.max(
            0,
            Math.floor((Date.now() - s.createdDate.getTime()) / 86400000)
          ),
        }));

      // ── 8. Sector Focus (Entire Ecosystem) ──
      const instrumentDemandCounts = {};
      ecosystemItems.forEach((s) => {
        s.instruments.forEach((inst) => {
          instrumentDemandCounts[inst] = (instrumentDemandCounts[inst] || 0) + 1;
        });
      });

      const industryReadinessDistribution = Object.fromEntries(
        Object.keys(EMPTY_SECTOR_CATEGORIES()).map((cat) => [
          cat,
          { ready: 0, preReady: 0 },
        ])
      );
      ecosystemItems.forEach((s) => {
        const cats = new Set(
          (s.sectors.length > 0 ? s.sectors : ["Other"]).map(categorizeSector)
        );
        const isReady = s.hasBigScore && s.bigScore >= 70;
        cats.forEach((cat) => {
          if (isReady) industryReadinessDistribution[cat].ready += 1;
          else industryReadinessDistribution[cat].preReady += 1;
        });
      });

      const ecosystemByIndustry = EMPTY_SECTOR_CATEGORIES();
      ecosystemItems.forEach((s) => {
        const cats = new Set(
          (s.sectors.length > 0 ? s.sectors : ["Other"]).map(categorizeSector)
        );
        cats.forEach((cat) => {
          ecosystemByIndustry[cat] = (ecosystemByIndustry[cat] || 0) + 1;
        });
      });

      // ── 9. Outcomes & Effectiveness (Entire Ecosystem) ──
      const bigByStageBuckets = {};
      ecoScoredBig.forEach((s) => {
        const st = s.operationStage || "Unspecified";
        if (!bigByStageBuckets[st]) bigByStageBuckets[st] = [];
        bigByStageBuckets[st].push(s.bigScore);
      });
      const avgBigByOperationStage = Object.fromEntries(
        Object.entries(bigByStageBuckets).map(([st, vals]) => [
          st,
          Math.round(avg(vals)),
        ])
      );

      const fundingByInstrumentAcc = {};
      const readinessByInstrumentAcc = {};
      ecosystemItems.forEach((s) => {
        const instList = s.instruments;
        instList.forEach((inst) => {
          if (s.fundingRequired > 0) {
            if (!fundingByInstrumentAcc[inst]) {
              fundingByInstrumentAcc[inst] = { totalAmt: 0, count: 0 };
            }
            fundingByInstrumentAcc[inst].totalAmt += s.fundingRequired;
            fundingByInstrumentAcc[inst].count += 1;
          }
          if (s.hasBigScore) {
            if (!readinessByInstrumentAcc[inst]) {
              readinessByInstrumentAcc[inst] = { ready: 0, total: 0 };
            }
            readinessByInstrumentAcc[inst].total += 1;
            if (s.bigScore >= 70) readinessByInstrumentAcc[inst].ready += 1;
          }
        });
      });

      const avgFundingByInstrument = Object.fromEntries(
        Object.entries(fundingByInstrumentAcc).map(([inst, v]) => [
          inst,
          Math.round((v.totalAmt / v.count / 1_000_000) * 100) / 100,
        ])
      );

      const readinessRateByInstrument = Object.entries(readinessByInstrumentAcc)
        .filter(([, d]) => d.total > 0)
        .map(([type, d]) => ({
          type,
          rate: Math.round((d.ready / d.total) * 100),
          ready: d.ready,
          total: d.total,
        }));

      // ── 10. Engagement Patterns (Entire Platform Activity) ──
      const needsSupportCount = ecoScoredBig.length - ecoFundingReadyCount;
      const smeRegistrationsByMonth = Object.fromEntries(
        MONTH_ABBR.map((m) => [m, 0])
      );
      const funderRegistrationsByMonth = Object.fromEntries(
        MONTH_ABBR.map((m) => [m, 0])
      );

      ecosystemItems.forEach((s) => {
        if (s.createdDate) {
          smeRegistrationsByMonth[MONTH_ABBR[s.createdDate.getMonth()]] += 1;
        }
      });

      Object.values(investorProfilesMap).forEach((prof) => {
        const form = prof.formData || prof || {};
        const d = toDateSafe(
          prof.createdAt ||
            form.fundManageOverview?.createdAt ||
            prof.updatedAt
        );
        if (d) {
          funderRegistrationsByMonth[MONTH_ABBR[d.getMonth()]] += 1;
        }
      });

      // ── 11. Top & Bottom Rankings (100% ALL Platform SMEs) ──
      const toRankRow = (item) => ({
        name: item.smeName,
        sector: (item.sectors?.[0] || "Other").toString().split(",")[0].trim(),
        stage: item.operationStage || "Unspecified",
        bigScore: item.bigScore || 0,
        matchPct: item.matchPercentage || 0,
        compliance: item.compliance || 0,
        fundability: item.fundability || 0,
        revenue: item.annualRevenue || 0,
      });

      const bigRated = ecoScoredBig
        .map(toRankRow)
        .sort((a, b) => b.bigScore - a.bigScore);
      const matchRated = ecosystemItems
        .filter((i) => i.matchPercentage > 0)
        .map(toRankRow)
        .sort((a, b) => b.matchPct - a.matchPct);
      const fundabilityRated = ecosystemItems
        .filter((i) => i.fundability > 0)
        .map(toRankRow)
        .sort((a, b) => b.fundability - a.fundability);
      const complianceRated = ecosystemItems
        .filter((i) => i.compliance > 0)
        .map(toRankRow)
        .sort((a, b) => b.compliance - a.compliance);
      const revenueRated = ecosystemItems
        .filter((i) => i.annualRevenue > 0)
        .map(toRankRow)
        .sort((a, b) => b.revenue - a.revenue);

      setInsightsData({
        totalEcosystemSMEs: ecosystemItems.length,
        totalFundersCount: Object.keys(investorProfilesMap).length,
        totalUniqueSMEs: ecosystemItems.length,
        headline: {
          matchRate: Math.round(ecoMatchStats.avg || 0),
          avgFundingAmount: avgEcoFunding,
          fundersCount: Object.keys(investorProfilesMap).length,
          ecosystemSmeCount: ecosystemItems.length,
          avgFunderReviewDays,
        },
        ecosystemMetrics: {
          totalSMEs: ecoScoredBig.length,
          totalPlatformSMEs: ecosystemItems.length,
          bigScore: ecoBigStats,
          match: ecoMatchStats,
          fundingReadinessRate: ecoFundingReadyRate,
          fundingReadyCount: ecoFundingReadyCount,
          vetting: { avg: avgFunderReviewDays, target: 10 },
          stageDist,
        },
        portfolioMetrics: {
          totalSMEs: portfolioSmes.length,
          bigScore: portBigStats,
          match: portMatchStats,
        },
        funderTypes: funderTypeCounts,
        provinceDistribution: provinceCounts,
        longestEstablishedSMEs,
        instrumentDemand: instrumentDemandCounts,
        industryReadinessDistribution,
        ecosystemByIndustry,
        avgBigByOperationStage,
        avgFundingByInstrument,
        readinessRateByInstrument,
        readinessMix: {
          "Funding Ready (≥70%)": ecoFundingReadyCount,
          "Needs Support (<70%)": needsSupportCount,
        },
        monthlyRegistrations: {
          months: MONTH_ABBR,
          smes: smeRegistrationsByMonth,
          funders: funderRegistrationsByMonth,
        },
        performers: {
          topBig: bigRated.slice(0, 3),
          bottomBig: [...bigRated].reverse().slice(0, 3),
          topMatch: matchRated.slice(0, 3),
          bottomMatch: [...matchRated].reverse().slice(0, 3),
          topFundability: fundabilityRated.slice(0, 3),
          lowFundability: [...fundabilityRated].reverse().slice(0, 3),
          topCompliance: complianceRated.slice(0, 3),
          lowCompliance: [...complianceRated].reverse().slice(0, 3),
          topRevenue: revenueRated.slice(0, 3),
        },
      });
    } catch (err) {
      console.error("Error loading ecosystem BIG insights:", err);
      setError(err.message || "Failed to load insights data");
      setInsightsData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user) {
        loadInsights(user.uid);
      } else {
        setInsightsData(null);
        setLoading(false);
      }
    });
    return () => unsub();
  }, [loadInsights]);

  return { loading, error, insightsData, refetch: loadInsights };
};

export default useInvestorInsightsData;

"use client"

import { ChevronDown, CheckCircle, TrendingUp, AlertCircle, FileText } from 'lucide-react'
import { doc, updateDoc, setDoc, serverTimestamp, getDoc } from "firebase/firestore"
import { db } from "../../firebaseConfig"
import NeedHelp from "../../NeedHelp"
import { useNavigate } from "react-router-dom"
import { useState, useEffect, useRef, useMemo } from "react"
import ScoreExplorer from "./ScoreExplorer"
import { COMPONENT_WEIGHTS, resolveStage, METHODOLOGY_VERSION } from "./big-score-methodology"


// Same values calculateBigScore always used — hoisted so the About/weighting
// table in the explorer can read them without a second copy to keep in sync.
const STAGE_WEIGHTS = Object.fromEntries(
  Object.entries(COMPONENT_WEIGHTS).map(([stage, weights]) => [
    stage,
    {
      compliance: weights.compliance / 100,
      legitimacy: weights.legitimacy / 100,
      leadership: weights.governanceLeadership / 100,
      operational: weights.operational / 100,
      fundability: weights.capitalAppeal / 100,
    },
  ]),
)

const STAGE_LABELS_DISPLAY = {
  startup: "Startup",
  growth: "Growth",
  scaling: "Scaling",
  turnaround: "Turnaround",
  mature: "Mature",
}

// The tab each pillar's own score card lives under — same mapping
// getRecommendations() already uses, just made reusable here too.
const PILLAR_TABS = {
  "Compliance score": { tab: "compliance", label: "Compliance" },
  "Legitimacy score": { tab: "legitimacy", label: "Legitimacy" },
  "Leadership score": { tab: "governance", label: "Leadership" },
  "Operational Strength score": { tab: "operations", label: "Operational Strength" },
  "Capital appeal score": { tab: "fundability", label: "Capital Appeal" },
}

const fmtPts = (n) => `${n >= 0 ? "+" : ""}${(Math.round(n * 10) / 10).toFixed(1)}%`

const getDetailedAnalysis = (score) => {
  if (score === null) return ""
  if (score >= 91)
    return "Outstanding business readiness. Your organization demonstrates excellence across all critical dimensions - compliance, legitimacy, leadership, operational strength, and capital appeal (financial, environmental, social and governance strength). You're exceptionally well-positioned for major funding opportunities, strategic partnerships, and rapid scaling. This level of business maturity places you in the top tier of investment-ready companies."
  if (score >= 81)
    return "Strong overall business position. Your company shows solid performance across most areas with good compliance, credibility, leadership, operational, and capital appeal foundations. You're well-prepared for growth opportunities and would be attractive to most investors and partners. Minor improvements in weaker areas could elevate you to exceptional status."
  if (score >= 61)
    return "Fair business readiness with improvement opportunities. While you have established foundations in several areas, significant gaps remain that may limit access to premium opportunities. Focus on strengthening your weakest scores - particularly compliance and capital appeal - to improve your overall market position."
  if (score >= 41)
    return "Basic foundation requiring substantial development. Your business shows some positive elements but lacks the comprehensive readiness needed for major opportunities. Systematic improvements across compliance, legitimacy, leadership & governance, and operational strength are essential before pursuing significant funding or partnerships."
  return "Fundamental improvements urgently needed. Your business requires comprehensive strengthening across multiple critical areas. Focus immediately on achieving basic compliance, establishing professional legitimacy, building leadership & governance capabilities, and developing fundamental operational capabilities before pursuing external opportunities."
}

export function BigScoreCard({
  styles,
  profileData,
  complianceScore,
  legitimacyScore,
  fundabilityScore,
  leadershipScore,
  operationalScore,
  onScoreUpdate,
  setActiveTab,
  gateCap = null, // methodology v3.0 universal gate (registration, tax, director IDs): caps the BIG Score
  methodStatus = null,
  openSignal = 0,
}) {
  const [showModal, setShowModal] = useState(false)
  // The BIG Score page opens this card's breakdown directly when its pillar is chosen.
  useEffect(() => { if (openSignal) setShowModal(true) }, [openSignal])
  const [bigScore, setBigScore] = useState(null)
  const [scoreBreakdown, setScoreBreakdown] = useState([])
  const [showAboutScore, setShowAboutScore] = useState(false)
  const [showScoreBreakdown, setShowScoreBreakdown] = useState(false)
  const [showDetailedAnalysis, setShowDetailedAnalysis] = useState(false)
  const [showBoostScoreModal, setShowBoostScoreModal] = useState(false)
  const navigate = useNavigate()
  const [showCatalystPopup, setShowCatalystPopup] = useState(false)

  // FIX 1: Track state more carefully with refs
  const savedBigScoreRef = useRef(null)
  const pendingSaveTimeoutRef = useRef(null)
  const isSavingRef = useRef(false)
  const initialLoadCompleteRef = useRef(false)
  const lastCalculatedScoreRef = useRef(null) // Track the last calculated score

  useEffect(() => {
    if (showModal) {
      document.body.classList.add("modal-open")
      document.body.style.overflow = "hidden"
    } else {
      document.body.classList.remove("modal-open")
      document.body.style.overflow = ""
    }
    return () => {
      document.body.classList.remove("modal-open")
      document.body.style.overflow = ""
    }
  }, [showModal])

  // FIX 2: Load saved BIG Score from database on mount
  useEffect(() => {
    const loadSavedScore = async () => {
      if (!profileData?.id) return

      try {
        const evaluationRef = doc(db, "bigEvaluations", profileData.id)
        const evaluationSnap = await getDoc(evaluationRef)

        if (evaluationSnap.exists()) {
          const savedBigScore = evaluationSnap.data()?.scores?.bigScore
          if (savedBigScore !== undefined && savedBigScore !== null) {
            // console.log("Loaded saved BIG Score from DB:", savedBigScore)
            savedBigScoreRef.current = savedBigScore
          }
        }
      } catch (err) {
        console.error("Error loading saved BIG Score:", err)
      } finally {
        initialLoadCompleteRef.current = true
      }
    }

    loadSavedScore()
  }, [profileData?.id])

  // FIX 3: Separate calculation and save logic
  // Calculate score and update UI immediately
  useEffect(() => {
    // Skip if we don't have all required data or initial load not complete
    if (!profileData?.id || !profileData?.formData || !initialLoadCompleteRef.current) return

    // Check if all scores are valid numbers
    if (typeof complianceScore !== 'number') return
    if (typeof legitimacyScore !== 'number') return
    if (typeof fundabilityScore !== 'number') return
    if (typeof leadershipScore !== 'number') return
    if (typeof operationalScore !== 'number') return

    // Calculate the BIG Score
    const result = calculateBigScore(
      complianceScore,
      legitimacyScore,
      fundabilityScore,
      leadershipScore,
      operationalScore,
      profileData.formData,
    )

    const newBigScore = result.totalScore

    // FIX 4: Only update state if score actually changed
    if (lastCalculatedScoreRef.current !== newBigScore) {
      // console.log(`Score calculated: ${lastCalculatedScoreRef.current} → ${newBigScore}`)
      lastCalculatedScoreRef.current = newBigScore

      // Update UI display immediately
      setBigScore(newBigScore)
      setScoreBreakdown(result.breakdown)

      // Notify parent
      if (onScoreUpdate) {
        onScoreUpdate(newBigScore)
      }

      // Handle saving to database with delay logic
      handleSaveWithDelay(newBigScore)
    }

 }, [complianceScore, legitimacyScore, fundabilityScore, leadershipScore, operationalScore, profileData?.id, profileData?.formData, onScoreUpdate, gateCap])

  // FIX 5: Improved save delay logic
  const handleSaveWithDelay = (newScore) => {
    // Clear any pending save timeout
    if (pendingSaveTimeoutRef.current) {
      clearTimeout(pendingSaveTimeoutRef.current)
      pendingSaveTimeoutRef.current = null
    }

    const savedScore = savedBigScoreRef.current

    // Case 1: First save (no saved score yet)
    if (savedScore === null) {
      // console.log(`[SAVE DECISION] First save detected - saving ${newScore} immediately`)
      executeSave(newScore)
      return
    }

    // Case 2: Score improved
    if (newScore > savedScore) {
      // console.log(`[SAVE DECISION] Score improved: ${savedScore} → ${newScore} - saving immediately`)
      executeSave(newScore)
      return
    }

    // Case 3: Score decreased - delay save
    if (newScore < savedScore) {
      // console.log(`[SAVE DECISION] Score decreased: ${savedScore} → ${newScore} - delaying 5s`)

      // Set timeout to save after 5 seconds
      pendingSaveTimeoutRef.current = setTimeout(() => {
        // Check if user is still on this score after 5 seconds
        if (lastCalculatedScoreRef.current === newScore && newScore < savedBigScoreRef.current) {
          // console.log(`[SAVE EXECUTION] Delayed save executed for score: ${newScore}`)
          executeSave(newScore)
        } else if (lastCalculatedScoreRef.current > newScore) {
          // console.log(`[SAVE EXECUTION] Delayed save cancelled - score improved to ${lastCalculatedScoreRef.current}`)
        }
        pendingSaveTimeoutRef.current = null
      }, 5000)
      return
    }

    // Case 4: Score unchanged
    if (newScore === savedScore) {
      // console.log(`[SAVE DECISION] Score unchanged at ${newScore} - skipping save`)
      return
    }
  }

  const executeSave = async (bigScoreValue) => {
    // Prevent multiple simultaneous saves
    if (isSavingRef.current) {
      // console.log("[SAVE] Save already in progress - skipping")
      return
    }

    // Don't save if we already have this exact score saved
    if (savedBigScoreRef.current === bigScoreValue) {
      // console.log(`[SAVE] Score ${bigScoreValue} already saved - skipping`)
      return
    }

    isSavingRef.current = true

    try {
      const smeName = profileData?.formData?.entityOverview?.registeredName || "Unnamed SME"
      const now = new Date().toISOString()

      // Get existing document to check previous score and history
      const evaluationRef = doc(db, "bigEvaluations", profileData.id)
      const evaluationSnap = await getDoc(evaluationRef)

      let scoreHistory = []

      if (evaluationSnap.exists()) {
        const existingData = evaluationSnap.data()
        scoreHistory = existingData.scoreHistory || []
      }

      // Add new score to history. Since 14 Dec 2026 each entry also keeps the pillar scores, the methodology
      // version and the status, so a change of method can be told apart from a real improvement. The full
      // history moves to the server in the backend round.
      scoreHistory.push({
        score: bigScoreValue,
        timestamp: now,
        pillars: { compliance: complianceScore, legitimacy: legitimacyScore, leadership: leadershipScore, operational: operationalScore, capitalAppeal: fundabilityScore },
        methodologyVersion: METHODOLOGY_VERSION,
        status: methodStatus || "assessed",
      })

      if (scoreHistory.length > 24) {
        scoreHistory = scoreHistory.slice(-24)
      }

      // Save to bigEvaluations collection with score history
      await setDoc(
        evaluationRef,
        {
          smeName: smeName,
          scores: {
            compliance: complianceScore,
            legitimacy: legitimacyScore,
            fundability: fundabilityScore,
            leadership: leadershipScore,
            governanceLeadership: leadershipScore, // legacy alias for readers not yet migrated
            operational: operationalScore,
            bigScore: bigScoreValue,
            lastUpdated: now,
          },
          scoreHistory: scoreHistory,
          updatedAt: now,
          createdAt: serverTimestamp(),
        },
        { merge: true },
      )

      // Update universalProfiles collection
      const profileRef = doc(db, "universalProfiles", profileData.id)
      await updateDoc(profileRef, {
        bigScore: bigScoreValue,
        bigScoreUpdatedAt: now,
      })

      // console.log(`[SAVE SUCCESS] BIG Score ${bigScoreValue} saved to database`)

      // Update saved score ref
      savedBigScoreRef.current = bigScoreValue

    } catch (err) {
      console.error("[SAVE ERROR] Failed to update BIG Score in Firestore:", err)
    } finally {
      isSavingRef.current = false
    }
  }

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (pendingSaveTimeoutRef.current) {
        clearTimeout(pendingSaveTimeoutRef.current)
      }
    }
  }, [])

  // Catalyst popup on low score
  useEffect(() => {
    const hasDismissedCatalystPopup = sessionStorage.getItem('catalystPopupDismissed')

    if (bigScore !== null && bigScore < 50 && !hasDismissedCatalystPopup) {
      const timer = setTimeout(() => {
        setShowCatalystPopup(true)
      }, 1000)
      return () => clearTimeout(timer)
    }
  }, [bigScore])

  // Generate smart recommendations based on scores
  const getRecommendations = () => {
    const recommendations = []

    recommendations.push({
      category: "Legitimacy",
      title: "Legitimacy Tools",
      description:
        "A strong online presence and brand builds trust. If your business looks real, funders and clients will believe it is.",
      action: "Legitimacy Tools",
      tab: "legitimacy",
      priority: "high",
      color: "#4A3B34",
    })

    recommendations.push({
      category: "Leadership",
      title: "Leadership Tools",
      description:
        "Your Leadership score shows whether you're just hustling — or building an enterprise with proper structure and leadership.",
      action: "Leadership Tools",
      tab: "governance",
      priority: "medium",
      color: "#B8860B",
    })

    recommendations.push({
      category: "Compliance",
      title: "Compliance Templates",
      description:
        "Professional legal and regulatory templates to ensure your business meets all compliance requirements and reduces risk.",
      action: "Compliance Templates",
      tab: "compliance",
      priority: "high",
      color: "#6B6B6B",
    })

    recommendations.push({
      category: "Operational Strength",
      title: "Operational Strength Tools",
      description:
        "Strengthen your supplier & continuity risk management, delivery reliability, and safety/compliance procedures so you can reliably execute and scale.",
      action: "Operational Strength Tools",
      tab: "operations",
      priority: "medium",
      color: "#372C27",
    })

    recommendations.push({
      category: "Capital Appeal",
      title: "Capital Appeal Tools",
      description:
        "Investment-ready documents and financial templates to make your business attractive to investors and funders.",
      action: "Capital Appeal Tools",
      tab: "fundability",
      priority: "high",
      color: "#9E6E3C",
    })

    recommendations.push({
      category: "Team Development",
      title: "HR Templates",
      description:
        "Streamline your human resources with professional, ready-to-use templates for policies, contracts, and employee management.",
      action: "HR Templates",
      tab: "governance",
      priority: "medium",
      color: "#A0522D",
    })

    recommendations.push({
      category: "Services",
      title: "Find Service Provider",
      description:
        "Connect with expert service providers to help you with various business needs, from legal and accounting to marketing and HR.",
      action: "Find Service Provider",
      url: "/applications/product/request-overview",
      priority: "low",
      color: "#4CAF50",
    })

    const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 }
    return recommendations.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority])
  }

  const getProgressBarColor = (score) => {
    if (score > 90) return "#1B5E20"
    if (score >= 81) return "#4CAF50"
    if (score >= 61) return "#FF9800"
    if (score >= 41) return "#F44336"
    return "#B71C1C"
  }

  const calculateBigScore = (compliance, legitimacy, fundability, leadership, operational, data) => {
    const stageInfo = resolveStage(data || {})
    const stage = stageInfo.stage || "startup"
    // 5 pillars: Compliance, Legitimacy, Leadership, Operational Strength, Capital Appeal (Fundability)
    const stageWeights = {
      startup: { compliance: 0.25, legitimacy: 0.15, leadership: 0.12, operational: 0.13, fundability: 0.35 },
      growth: { compliance: 0.28, legitimacy: 0.13, leadership: 0.10, operational: 0.14, fundability: 0.35 },
      scaling: { compliance: 0.32, legitimacy: 0.12, leadership: 0.08, operational: 0.13, fundability: 0.35 },
      turnaround: { compliance: 0.30, legitimacy: 0.13, leadership: 0.10, operational: 0.12, fundability: 0.35 },
      mature: { compliance: 0.38, legitimacy: 0.08, leadership: 0.07, operational: 0.12, fundability: 0.35 },
    }

    const weights = STAGE_WEIGHTS[stage] || STAGE_WEIGHTS.startup
    const complianceWeighted = compliance * weights.compliance
    const legitimacyWeighted = legitimacy * weights.legitimacy
    const leadershipWeighted = leadership * weights.leadership
    const operationalWeighted = operational * weights.operational
    const fundabilityWeighted = fundability * weights.fundability



    const preCap = complianceWeighted + legitimacyWeighted + leadershipWeighted + operationalWeighted + fundabilityWeighted
    const totalScore = Math.round(Number.isFinite(gateCap) ? Math.min(preCap, gateCap) : preCap)

    const breakdown = [
      {
        name: "Compliance score",
        score: compliance,
        weight: Math.round(weights.compliance * 100),
        weightedScore: Math.round(complianceWeighted),
        color: "#6B6B6B",
      },
      {
        name: "Legitimacy score",
        score: legitimacy,
        weight: Math.round(weights.legitimacy * 100),
        weightedScore: Math.round(legitimacyWeighted),
        color: "#4A3B34",
      },
      {
        name: "Leadership score",
        score: leadership,
        weight: Math.round(weights.leadership * 100),
        weightedScore: Math.round(leadershipWeighted),
        color: "#B8860B",
      },
      {
        name: "Operational Strength score",
        score: operational,
        weight: Math.round(weights.operational * 100),
        weightedScore: Math.round(operationalWeighted),
        color: "#372C27",
      },
      {
        name: "Capital appeal score",
        score: fundability,
        weight: Math.round(weights.fundability * 100),
        weightedScore: Math.round(fundabilityWeighted),
        color: "#9E6E3C",
      },
    ]

    return { totalScore, breakdown }
  }

  
const operationStage = profileData?.formData?.entityOverview?.operationStage;

  const explorer = useMemo(() => {
  if (bigScore === null || !scoreBreakdown.length) return null;

  const elements = scoreBreakdown.map((item) => {
    const meta = PILLAR_TABS[item.name] || {};
    const gap = 100 - item.score;
    const potentialPointValue = Math.round(((gap * item.weight) / 100) * 10) / 10;
    const row = {
      key: item.name,
      label: item.name.replace(" score", ""),
      points: 100,
      earned: item.score,
      withheld: gap,
      state: item.score >= 81 ? "counted" : item.score >= 41 ? "partial" : "missing",
      evidence: `${item.score}% × ${item.weight}% weight = ${item.weightedScore} points of the BIG score`,
      reason: gap > 0 ? `Contributes ${item.weightedScore} of the ${item.weight} points available here.` : null,
      route: meta.tab ? `tab:${meta.tab}` : null,
      section: meta.label || item.name.replace(" score", ""),
      claimable: true,
      pointValue: potentialPointValue,
    };

    return {
      key: item.name,
      label: item.name.replace(" score", ""),
      percent: item.score,
      weight: item.weight,
      effectiveWeight: item.weightedScore,
      breakdown: [row],
      improvements: gap > 0 ? [row] : [],
      sourceNote: `${item.score}% in this pillar, weighted ${item.weight}% of the BIG score, contributes ${item.weightedScore} points.`,
    };
  });

  const potentialItems = elements
    .filter((el) => el.improvements.length)
    .map((el) => {
      const row = el.improvements[0];
      return {
        ...row,
        container: el.label,
        importance: `Every point recovered in ${el.label} is worth up to ${fmtPts(row.pointValue)} of your overall BIG score.`,
        fix: row.route ? `Open ${el.section} to see exactly what's withheld there and how to recover it.` : null,
      };
    })
    .sort((a, b) => b.pointValue - a.pointValue);

  const availablePoints = Math.round(potentialItems.reduce((s, i) => s + i.pointValue, 0) * 10) / 10;
  const stageKey = profileData?.formData?.entityOverview?.operationStage?.toLowerCase() || "startup";

  return {
    blocks: [
      {
        key: "big",
        label: "BIG Score",
        percent: bigScore,
        blockWeight: 100,
        elements,
      },
    ],
    attention:
      bigScore < 50
        ? [
            {
              key: "lowScore",
              headline: "This score may qualify for incubation or acceleration support",
              detail: "Scores under 50% often benefit from structured support before pursuing funding directly.",
              chips: [],
              cta: "See support options",
              route: "catalyst",
            },
          ]
        : [],
    about: {
      definition:
        "The BIG score combines your compliance, legitimacy, leadership, operational strength, and capital appeal (financial, environmental, social and governance strength) scores into one comprehensive business readiness metric that reflects your overall organizational maturity and market readiness.",
      procurementSupplyChainRead:
        "Procurement and supply-chain teams use the BIG Score as an integrated supplier-readiness view across legal standing, credibility, leadership, delivery capability and financial resilience.",
      funderInvestorRead:
        "Funders and investors use the BIG Score as an overall view of investability and risk, combining the business's legal, market, leadership, operational and capital-readiness evidence.",
      definitionNotes: [
        {
          title: "Five key components",
          body: "Compliance (legal and regulatory standing), Legitimacy (credibility and market presence), Leadership (can we trust the people and decision-making structures?), Operational Strength (can this business reliably execute?), and Capital Appeal (investment readiness and financial health).",
        },
        {
          title: "Weighted assessment",
          body: "Compliance and Capital Appeal receive the highest weights, as they represent the fundamental legal foundation and investment attractiveness that drive business opportunities and partnerships. Weightings shift slightly by business stage.",
        },
      ],
      assessmentAreas: scoreBreakdown.map((item) => ({
        label: item.name.replace(" score", ""),
        weightLabel: `${item.weight}% at this stage`,
        detail: `Currently ${item.score}%, contributing ${item.weightedScore} points of the BIG score.`,
      })),
      interpretation: [
        { range: "91–100%", label: "Exceptional", color: "#1B5E20", meaning: "Highly prepared for major opportunities, partnerships, and growth." },
        { range: "81–90%", label: "Strong", color: "#4CAF50", meaning: "Well-positioned for scaling, funding, and strategic partnerships." },
        { range: "61–80%", label: "Progressing", color: "#FF9800", meaning: "Solid foundations. Strengthen key areas to unlock full potential." },
        { range: "41–60%", label: "Foundational", color: "#F44336", meaning: "Core building blocks are in place, but targeted improvements are needed." },
        { range: "0–40%", label: "Emerging", color: "#B71C1C", meaning: "Early stages of readiness. Focus on key priorities to grow." },
      ],
      weighting: {
        formula: "BIG score = Σ (pillar score × pillar weight)",
        formulaNote: "Weightings shift slightly by business stage — Compliance and Capital Appeal always carry the most weight.",
        tables: [
          {
            title: "Pillar weighting at your stage",
            firstColumn: "Pillar",
            rows: scoreBreakdown.map((item) => ({
              label: item.name.replace(" score", ""),
              weight: `${item.weight}%`,
              now: `${item.score}%`,
            })),
            note: `Business stage: ${profileData?.formData?.entityOverview?.operationStage || "Ideation"}.`,
          },
          {
            title: "How the weighting moves by stage",
            firstColumn: "Stage",
            rows: Object.entries(STAGE_WEIGHTS).map(([key, w]) => ({
              label: STAGE_LABELS_DISPLAY[key] || key,
              weight: `${Math.round(w.compliance * 100)} · ${Math.round(w.legitimacy * 100)} · ${Math.round(w.leadership * 100)} · ${Math.round(w.operational * 100)} · ${Math.round(w.fundability * 100)}`,
              now: stageKey === key ? "you" : "—",
              excluded: stageKey !== key,
            })),
            note: "Weights read in order: Compliance · Legitimacy · Leadership · Operational · Capital Appeal.",
          },
        ],
      },
    },
    potential: {
      available: availablePoints,
      locked: 0,
      current: bigScore,
      projected: Math.min(100, Math.round(bigScore + availablePoints)),
      items: potentialItems,
      lockedItems: [],
    },
    summary: { final: getDetailedAnalysis(bigScore) },
  };
}, [bigScore, scoreBreakdown, operationStage]);

const goTo = (route) => {
  if (!route) return;
  if (route === "catalyst") {
    setShowModal(false);
    setShowBoostScoreModal(true);
    return;
  }
  if (route.startsWith("tab:")) {
    const tab = route.slice(4);
    setShowModal(false);
    navigate(`/growth/improve-big-score${tab ? `?tab=${tab}` : ""}`);
    return;
  }
  navigate(route);
};

  const getScoreLevel = (score) => {
    if (!score && score !== 0) return { level: "Calculating...", color: "#9E9E9E", icon: AlertCircle, description: "" }
    if (score >= 91)
      return {
        level: "Exceptional",
        color: "#1B5E20",
        icon: CheckCircle,
      }
    if (score >= 81)
      return {
        level: "Strong",
        color: "#4CAF50",
        icon: CheckCircle,
      }
    if (score >= 61)
      return {
        level: "Progressing",
        color: "#FF9800",
        icon: TrendingUp,
      }
    if (score >= 41)
      return {
        level: "Foundational",
        color: "#F44336",
        icon: AlertCircle,
      }
    return {
      level: "Emerging",
      color: "#B71C1C",
      icon: AlertCircle,
    }
  }

  const scoreLevel = getScoreLevel(bigScore)
  const recommendations = getRecommendations()

  const handleToolClick = (rec) => {
    setShowBoostScoreModal(false)

    if (rec.url) {
      window.location.href = rec.url
    } else if (rec.tab) {
      navigate(`/growth/improve-big-score?tab=${rec.tab}`)
    }
  }


  return (
    <>
      {/* Enhanced Outside Card Design */}
      <div
        style={{
          background: "linear-gradient(135deg, #ffffff 0%, #F6F5F2 100%)",
          borderRadius: "20px",
          boxShadow: "0 8px 32px rgba(107, 107, 107, 0.15)",
          border: "1px solid #E4E4E4",
          overflow: "hidden",
          position: "relative",
          minWidth: "300px",
          maxWidth: "500px",
        }}
      >
        {/* Header with gradient */}
        <div
          style={{
            background: "linear-gradient(135deg, #6B6B6B 0%, #4A3B34 100%)",
            padding: "24px 30px 20px 30px",
            color: "white",
            position: "relative",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "8px",
              width: "100%",
            }}
          >
            <h2
              style={{
                margin: "0",
                fontSize: "20px",
                fontWeight: "700",
                letterSpacing: "0.5px",
                flex: "1",
              }}
            >
              BIG Score
            </h2>
            <div style={{ marginLeft: "auto" }}>
              <div
                style={{
                  background: "rgba(0, 0, 0, 0.3)",
                  borderRadius: "8px",
                  padding: "2px",
                }}
              >
                <NeedHelp disabled={bigScore === null} />
              </div>
            </div>
          </div>
          <p
            style={{
              margin: "0",
              fontSize: "13px",
              opacity: "0.9",
              fontWeight: "400",
            }}
          >
            Overall business assessment
          </p>
          <div
            style={{
              position: "absolute",
              top: "-20px",
              right: "-20px",
              width: "80px",
              height: "80px",
              background: "rgba(255, 255, 255, 0.1)",
              borderRadius: "50%",
              opacity: "0.6",
            }}
          ></div>
          <div
            style={{
              position: "absolute",
              bottom: "-10px",
              left: "-10px",
              width: "60px",
              height: "60px",
              background: "rgba(255, 255, 255, 0.05)",
              borderRadius: "50%",
            }}
          ></div>
        </div>

        {/* Main Content Area */}
        <div
          style={{
            padding: "24px",
            background: "white",
            textAlign: "center",
          }}
        >
          {/* Score Circle with Connected Badge */}
          <div
            style={{
              position: "relative",
              display: "inline-block",
              marginBottom: "24px",
            }}
          >
            <div
              style={{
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
                fontWeight: "bold",
              }}
            >
              <span
                style={{
                  fontSize: "26px",
                  fontWeight: "800",
                  lineHeight: "1",
                  marginBottom: "2px",
                }}
              >
                {bigScore !== null ? `${bigScore}%` : "..."}
              </span>
              <div
                style={{
                  position: "absolute",
                  top: "-6px",
                  left: "-6px",
                  right: "-6px",
                  bottom: "-6px",
                  border: `2px solid ${scoreLevel.color}20`,
                  borderRadius: "50%",
                  animation: "pulse 2s infinite",
                }}
              ></div>
            </div>
            <div
              style={{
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
                whiteSpace: "nowrap",
              }}
            >
              {scoreLevel.level}
            </div>
          </div>

          {/* Action Buttons */}
          <div
            style={{
              display: "flex",
              gap: "10px",
              marginTop: "16px",
            }}
          >
            <button
              onClick={() => setShowModal(true)}
              disabled={bigScore === null}
              style={{
                flex: "1",
                padding: "13px 6px",
                borderRadius: "8px",
                background:
                  bigScore === null
                    ? "linear-gradient(135deg, #cccccc 0%, #aaaaaa 100%)"
                    : "linear-gradient(135deg, #372C27 0%, #4a2c20 100%)",
                color: "white",
                border: "none",
                fontWeight: "600",
                fontSize: "12px",
                cursor: bigScore === null ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "2px",
                transition: "all 0.3s ease",
                boxShadow: "0 4px 16px rgba(55, 44, 39, 0.3)",
                whiteSpace: "nowrap",
                opacity: bigScore === null ? 0.7 : 1,
              }}
              onMouseOver={(e) => {
                if (bigScore !== null) {
                  e.target.style.transform = "translateY(-2px)"
                  e.target.style.boxShadow = "0 6px 20px rgba(55, 44, 39, 0.4)"
                }
              }}
              onMouseOut={(e) => {
                if (bigScore !== null) {
                  e.target.style.transform = "translateY(0px)"
                  e.target.style.boxShadow = "0 4px 16px rgba(55, 44, 39, 0.3)"
                }
              }}
            >
              <span>Score breakdown</span>
              <ChevronDown size={16} />
            </button>
            <button
              onClick={() => {
                setShowBoostScoreModal(true)
              }}
              disabled={bigScore === null}
              style={{
                flex: "1",
                padding: "12px 14px",
                borderRadius: "8px",
                background:
                  bigScore === null
                    ? "linear-gradient(135deg, #cccccc 0%, #aaaaaa 100%)"
                    : "linear-gradient(135deg, #6B6B6B 0%, #4A3B34 100%)",
                color: "white",
                border: "none",
                fontWeight: "600",
                fontSize: "12px",
                cursor: bigScore === null ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                transition: "all 0.3s ease",
                boxShadow: "0 4px 16px rgba(107, 107, 107, 0.3)",
                whiteSpace: "nowrap",
                opacity: bigScore === null ? 0.7 : 1,
              }}
              onMouseOver={(e) => {
                if (bigScore !== null) {
                  e.target.style.transform = "translateY(-2px)"
                  e.target.style.boxShadow = "0 6px 20px rgba(107, 107, 107, 0.4)"
                }
              }}
              onMouseOut={(e) => {
                if (bigScore !== null) {
                  e.target.style.transform = "translateY(0px)"
                  e.target.style.boxShadow = "0 4px 16px rgba(107, 107, 107, 0.3)"
                }
              }}
            >
              <span>Improve your score</span>
            </button>
          </div>
        </div>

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
{/* Score breakdown modal — same explorer shell as the other four cards */}
{showModal && (
  <div
    style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 999999, padding: "20px" }}
    onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}
  >
    <div
      style={{ position: "relative", backgroundColor: "#fff", borderRadius: "12px", boxShadow: "0 10px 25px rgba(0,0,0,0.15)", width: "100%", maxWidth: "620px", border: "1px solid #E4E4E4", overflow: "hidden" }}
      onClick={(e) => e.stopPropagation()}
    >
      {explorer ? (
        <ScoreExplorer
          title="BIG Score"
          score={bigScore}
          band={scoreLevel}
          contextLine={
            <div style={{ fontSize: "11.5px", color: "#6B6B6B" }}>
              Business stage: {profileData?.formData?.entityOverview?.operationStage || "Ideation"}
            </div>
          }
          about={explorer.about}
          blocks={explorer.blocks}
          potential={explorer.potential}
          attention={explorer.attention}
          summary={explorer.summary}
          onNavigate={goTo}
          onClose={() => setShowModal(false)}
          fmtPts={fmtPts}
        />
      ) : (
        <div style={{ padding: "40px", textAlign: "center", color: "#6B6B6B", fontSize: "13px" }}>
          <div>Working out your score…</div>
        </div>
      )}
    </div>
  </div>
)}

      {/* Boost Score Modal */}
      {showBoostScoreModal && (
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
            padding: "20px",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowBoostScoreModal(false)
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
              width: "100%",
              maxWidth: "800px",
              border: "1px solid #ccc",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowBoostScoreModal(false)}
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
                fontWeight: "bold",
              }}
            >
              {"×"}
            </button>
            <div style={{ padding: "30px 20px 20px 20px" }}>
              <h3
                style={{
                  margin: "0 0 20px 0",
                  fontSize: "24px",
                  fontWeight: "600",
                  color: "#6B6B6B",
                  textAlign: "center",
                }}
              >
                Boost Your BIG Score
              </h3>

              {/* Low Score Catalyst Message */}
              {bigScore !== null && bigScore < 50 && (
                <div
                  style={{
                    marginBottom: "20px",
                    padding: "20px",
                    background: "linear-gradient(135deg, #FFEBEE 0%, #FFCDD2 100%)",
                    borderRadius: "12px",
                    border: "2px solid #D32F2F",
                    textAlign: "center",
                  }}
                >
                  <h4 style={{
                    margin: "0 0 12px 0",
                    fontSize: "16px",
                    fontWeight: "700",
                    color: "#B71C1C"
                  }}>
                    Need Help Getting Started?
                  </h4>
                  <p style={{
                    margin: "0 0 16px 0",
                    fontSize: "14px",
                    color: "#C62828",
                    lineHeight: "1.6"
                  }}>
                    Your score indicates you may benefit from incubation or acceleration support to strengthen your business foundation.
                  </p>
                  <button
                    onClick={() => {
                      setShowBoostScoreModal(false);
                      window.location.href = "/applications/product/request-overview";
                    }}
                    style={{
                      width: "100%",
                      background: "linear-gradient(135deg, #D32F2F, #B71C1C)",
                      color: "white",
                      border: "none",
                      padding: "14px 24px",
                      borderRadius: "8px",
                      fontSize: "14px",
                      fontWeight: "600",
                      cursor: "pointer",
                      transition: "all 0.3s ease",
                      boxShadow: "0 4px 12px rgba(211, 47, 47, 0.3)",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px"
                    }}
                    onMouseOver={(e) => {
                      e.target.style.transform = "translateY(-2px)";
                      e.target.style.boxShadow = "0 6px 16px rgba(211, 47, 47, 0.4)";
                    }}
                    onMouseOut={(e) => {
                      e.target.style.transform = "translateY(0)";
                      e.target.style.boxShadow = "0 4px 12px rgba(211, 47, 47, 0.3)";
                    }}
                  >
                    Apply for Catalyst Program
                  </button>
                </div>
              )}

              {recommendations.length > 0 ? (
                <>
                  <div
                    style={{
                      background: "linear-gradient(135deg, #F6F5F2 0%, #F6F5F2 100%)",
                      padding: "16px",
                      borderRadius: "8px",
                      border: "2px solid #6B6B6B",
                      marginBottom: "20px",
                      textAlign: "center",
                    }}
                  >
                    <p
                      style={{
                        margin: "0 0 8px 0",
                        color: "#4A3B34",
                        fontSize: "16px",
                        fontWeight: "700",
                      }}
                    >
                      Targeted Growth Tools
                    </p>
                    <p
                      style={{
                        margin: "0",
                        color: "#372C27",
                        fontSize: "14px",
                        fontWeight: "500",
                      }}
                    >
                      Purchase these specialized tools to improve your BIG Score and unlock funding opportunities
                    </p>
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
                      gap: "16px",
                    }}
                  >
                    {recommendations.map((rec, index) => (
                      <div
                        key={index}
                        style={{
                          background: `linear-gradient(135deg, #6B6B6B 0%, #4A3B34 100%)`,
                          color: "white",
                          border: "none",
                          padding: "24px 20px",
                          borderRadius: "12px",
                          fontSize: "14px",
                          fontWeight: "600",
                          cursor: "pointer",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "flex-start",
                          justifyContent: "space-between",
                          gap: "16px",
                          transition: "all 0.2s ease",
                          textAlign: "left",
                          lineHeight: "1.4",
                          minHeight: "140px",
                          position: "relative",
                          overflow: "hidden",
                          boxShadow: "0 4px 12px rgba(107, 107, 107, 0.3)",
                        }}
                        onClick={() => handleToolClick(rec)}
                        onMouseOver={(e) => {
                          e.currentTarget.style.transform = "translateY(-3px)"
                          e.currentTarget.style.boxShadow = "0 8px 20px rgba(107, 107, 107, 0.4)"
                        }}
                        onMouseOut={(e) => {
                          e.currentTarget.style.transform = "translateY(0px)"
                          e.currentTarget.style.boxShadow = "0 4px 12px rgba(107, 107, 107, 0.3)"
                        }}
                      >
                        {rec.priority === "critical" && (
                          <div
                            style={{
                              position: "absolute",
                              top: "12px",
                              right: "12px",
                              background: "#D32F2F",
                              color: "white",
                              padding: "4px 8px",
                              borderRadius: "12px",
                              fontSize: "10px",
                              fontWeight: "700",
                              textTransform: "uppercase",
                            }}
                          >
                            URGENT
                          </div>
                        )}
                        <div style={{ flex: "1", width: "100%" }}>
                          <h4 style={{
                            fontSize: "18px",
                            fontWeight: "700",
                            margin: "0 0 12px 0",
                            color: "white"
                          }}>
                            {rec.title}
                          </h4>
                          <p
                            style={{
                              fontSize: "13px",
                              fontWeight: "400",
                              margin: "0",
                              opacity: "0.95",
                              lineHeight: "1.5",
                            }}
                          >
                            {rec.description}
                          </p>
                        </div>
                        <div
                          style={{
                            width: "100%",
                            background: "linear-gradient(135deg, #9E6E3C 0%, #6B6B6B 100%)",
                            padding: "12px 16px",
                            borderRadius: "8px",
                            textAlign: "center",
                            fontSize: "13px",
                            fontWeight: "700",
                            textTransform: "uppercase",
                            letterSpacing: "0.5px",
                            border: "2px solid rgba(255, 255, 255, 0.2)",
                            marginTop: "auto",
                          }}
                        >
                          {rec.action === "Find Service Provider"
                            ? "Find Service Provider"
                            : `Purchase ${rec.action}`}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div
                    style={{
                      marginTop: "24px",
                      padding: "20px",
                      background: "linear-gradient(135deg, #F3E8DC 0%, #E4E4E4 100%)",
                      borderRadius: "12px",
                      border: "2px solid #9E6E3C",
                      textAlign: "center",
                    }}
                  >
                    <p
                      style={{
                        margin: "0 0 10px 0",
                        color: "#372C27",
                        fontSize: "16px",
                        fontWeight: "700",
                      }}
                    >
                      Why Invest in Growth Tools?
                    </p>
                    <p
                      style={{
                        margin: "0",
                        color: "#4A3B34",
                        fontSize: "14px",
                        lineHeight: "1.5",
                      }}
                    >
                      Each tool is strategically designed to boost specific areas of your BIG Score. Higher scores lead
                      to better funding opportunities, stronger corporate partnerships, and accelerated business growth.
                    </p>
                  </div>
                </>
              ) : (
                <div
                  style={{
                    textAlign: "center",
                    padding: "40px 20px",
                    background: "linear-gradient(135deg, #F3E8DC 0%, #E4E4E4 100%)",
                    borderRadius: "12px",
                    border: "2px solid #9E6E3C",
                  }}
                >
                  <p style={{ fontSize: "18px", fontWeight: "700", color: "#372C27", margin: "0 0 12px 0" }}>
                    Outstanding Performance!
                  </p>
                  <p style={{ fontSize: "15px", color: "#4A3B34", margin: "0" }}>
                    Your scores are excellent across all areas. Consider our premium optimization tools for advanced
                    growth strategies.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Low Score Popup for scores < 50% */}
      {showCatalystPopup && (
        <div
          style={{
            position: "fixed",
            inset: "0",
            backgroundColor: "rgba(0, 0, 0, 0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: "999999",
            padding: "20px",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowCatalystPopup(false)
              sessionStorage.setItem('catalystPopupDismissed', 'true')
            }
          }}
        >
          <div
            style={{
              position: "relative",
              backgroundColor: "#ffffff",
              borderRadius: "16px",
              boxShadow: "0 20px 40px rgba(0, 0, 0, 0.2)",
              zIndex: "999999",
              maxWidth: "500px",
              width: "100%",
              height: "90vh",
              border: "2px solid #6B6B6B",
              overflow: "hidden",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              style={{
                background: "linear-gradient(135deg, #6B6B6B 0%, #4A3B34 100%)",
                padding: "24px 30px 20px 30px",
                color: "white",
                textAlign: "center",
                position: "relative",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: "-30px",
                  right: "-30px",
                  width: "100px",
                  height: "100px",
                  background: "rgba(255, 255, 255, 0.1)",
                  borderRadius: "50%",
                }}
              ></div>
              <h3
                style={{
                  margin: "0 0 8px 0",
                  fontSize: "24px",
                  fontWeight: "700",
                  letterSpacing: "0.5px",
                }}
              >
                Need Help Getting Started?
              </h3>
              <p
                style={{
                  margin: "0",
                  fontSize: "14px",
                  opacity: "0.9",
                  fontWeight: "400",
                }}
              >
                We're here to support your business journey
              </p>
            </div>

            {/* Content */}
            <div style={{ padding: "30px", height: "calc(100% - 88px)", overflowY: "auto" }}>
              <div
                style={{
                  textAlign: "center",
                  marginBottom: "24px",
                }}
              >
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "80px",
                    height: "80px",
                    backgroundColor: "#F3E8DC",
                    borderRadius: "50%",
                    marginBottom: "16px",
                    border: "3px solid #6B6B6B",
                  }}
                >
                  <span
                    style={{
                      fontSize: "32px",
                      fontWeight: "800",
                      color: "#6B6B6B",
                    }}
                  >
                    {bigScore}%
                  </span>
                </div>
                <p
                  style={{
                    fontSize: "16px",
                    color: "#372C27",
                    margin: "0 0 16px 0",
                    lineHeight: "1.5",
                  }}
                >
                  Your score indicates you may benefit from incubation or acceleration support to strengthen your business foundation.
                </p>
              </div>

              <div
                style={{
                  backgroundColor: "#F8F5F2",
                  padding: "20px",
                  borderRadius: "12px",
                  border: "2px solid #E4E4E4",
                  marginBottom: "24px",
                }}
              >
                <p
                  style={{
                    fontSize: "14px",
                    color: "#4A3B34",
                    margin: "0 0 12px 0",
                    fontWeight: "600",
                  }}
                >
                  How We Can Help:
                </p>
                <ul
                  style={{
                    margin: "0",
                    paddingLeft: "20px",
                    color: "#372C27",
                    fontSize: "14px",
                    lineHeight: "1.6",
                  }}
                >
                  <li><strong>Find Advisors:</strong> Connect with experienced advisors who can guide your business growth</li>
                  <li><strong>Catalyst Program:</strong> Get incubation or acceleration support to strengthen your foundation</li>
                </ul>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: "12px",
                  flexDirection: "column",
                }}
              >
                <button
                  onClick={() => {
                    navigate("/find-advisors")
                    setShowCatalystPopup(false)
                    sessionStorage.setItem('catalystPopupDismissed', 'true')
                  }}
                  style={{
                    padding: "16px 24px",
                    borderRadius: "10px",
                    background: "linear-gradient(135deg, #6B6B6B 0%, #4A3B34 100%)",
                    color: "white",
                    border: "none",
                    fontWeight: "700",
                    fontSize: "15px",
                    cursor: "pointer",
                    transition: "all 0.3s ease",
                    boxShadow: "0 6px 20px rgba(107, 107, 107, 0.4)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                  }}
                  onMouseOver={(e) => {
                    e.target.style.transform = "translateY(-2px)"
                    e.target.style.boxShadow = "0 8px 25px rgba(107, 107, 107, 0.5)"
                  }}
                  onMouseOut={(e) => {
                    e.target.style.transform = "translateY(0px)"
                    e.target.style.boxShadow = "0 6px 20px rgba(107, 107, 107, 0.4)"
                  }}
                >
                  <span>Find Advisors</span>
                </button>

                <button
                  onClick={() => {
                    navigate("/support-program-matches")
                    setShowCatalystPopup(false)
                    sessionStorage.setItem('catalystPopupDismissed', 'true')
                  }}
                  style={{
                    padding: "16px 24px",
                    borderRadius: "10px",
                    background: "linear-gradient(135deg, #9E6E3C 0%, #6B6B6B 100%)",
                    color: "white",
                    border: "none",
                    fontWeight: "700",
                    fontSize: "15px",
                    cursor: "pointer",
                    transition: "all 0.3s ease",
                    boxShadow: "0 6px 20px rgba(158, 110, 60, 0.4)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                  }}
                  onMouseOver={(e) => {
                    e.target.style.transform = "translateY(-2px)"
                    e.target.style.boxShadow = "0 8px 25px rgba(158, 110, 60, 0.5)"
                  }}
                  onMouseOut={(e) => {
                    e.target.style.transform = "translateY(0px)"
                    e.target.style.boxShadow = "0 6px 20px rgba(158, 110, 60, 0.4)"
                  }}
                >
                  <span>Catalyst Program</span>
                  <TrendingUp size={18} />
                </button>

                <button
                  onClick={() => {
                    setShowCatalystPopup(false)
                    sessionStorage.setItem('catalystPopupDismissed', 'true')
                  }}
                  style={{
                    padding: "12px 24px",
                    borderRadius: "10px",
                    background: "transparent",
                    color: "#6B6B6B",
                    border: "2px solid #6B6B6B",
                    fontWeight: "600",
                    fontSize: "14px",
                    cursor: "pointer",
                    transition: "all 0.3s ease",
                  }}
                  onMouseOver={(e) => {
                    e.target.style.backgroundColor = "#F8F5F2"
                  }}
                  onMouseOut={(e) => {
                    e.target.style.backgroundColor = "transparent"
                  }}
                >
                  Maybe Later
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </>
  )
}
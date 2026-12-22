"use client";


import { useState, useEffect, useMemo } from "react";
import { ChevronDown, FileCheck, AlertCircle, RefreshCw } from "lucide-react";
import ScoreExplorer from "./ScoreExplorer";
import {
  DOCUMENTS_ROUTE, parseWhere, buildDocumentAnalysisFields, COMPLIANCE_GROUPS, buildComplianceAssessment,
} from "./compliance-scoring"
export { buildDocumentAnalysisFields, readDocVerdict, buildComplianceAssessment } from "./compliance-scoring"

// ─────────────────────────────────────────────────────────────────────────
// COMPLIANCE
//
// Same contract as the legitimacy card:
//
//   DOCUMENTS — already decided. validateMyDocument read the file at upload
//   time and stored a verdict. This card reads that verdict and nothing
//   else. Verified → full weight. Expired / rejected / wrong type → no
//   weight, with the same reason the user saw in My Documents.
//
//   ARITHMETIC — always the code. credit → weight earned → point value.
//   pointValue = (weight withheld ÷ total applicable weight) × 100, so the
//   "+5.6%" on an item is exactly what the score moves when it is fixed.
// ─────────────────────────────────────────────────────────────────────────

const fmtPts = (n) =>
  `${n >= 0 ? "+" : ""}${(Math.round(n * 10) / 10).toFixed(1)}%`;

// ═════════════════════════════════════════════════════════════════════════

export function ComplianceScoreCard({
  styles,
  profileData,
  onScoreUpdate,
  onNavigate,
  openSignal = 0,
}) {
  const [showModal, setShowModal] = useState(false);
  // The BIG Score page opens this card's breakdown directly when its pillar is chosen.
  useEffect(() => { if (openSignal) setShowModal(true) }, [openSignal])
  const [assessment, setAssessment] = useState(null);
  const [complianceScore, setComplianceScore] = useState(0);
  const [showAboutScore, setShowAboutScore] = useState(false);
  const [showPotential, setShowPotential] = useState(true);
  const [showScoreBreakdown, setShowScoreBreakdown] = useState(false);
  const [openItem, setOpenItem] = useState(null);


  useEffect(() => {
    if (showModal) {
      document.body.classList.add("modal-open");
      document.body.style.overflow = "hidden";
    } else {
      document.body.classList.remove("modal-open");
      document.body.style.overflow = "";
    }
    return () => {
      document.body.classList.remove("modal-open");
      document.body.style.overflow = "";
    };
  }, [showModal]);

  useEffect(() => {
    if (!profileData) return;
    try {
      const a = buildComplianceAssessment(profileData);
      setAssessment(a);
      setComplianceScore(a.score);
      if (onScoreUpdate) onScoreUpdate(a.score);
    } catch (e) {
      console.error("Compliance scoring error:", e);
    }
  }, [profileData]);

const getScoreLevel = (score) => {
  if (score > 90) return { level: "Fully compliant", color: "#1B5E20" };
  if (score >= 81) return { level: "Highly compliant", color: "#4CAF50" };
  if (score >= 61) return { level: "Mostly compliant", color: "#FF9800" };
  if (score >= 41) return { level: "Partially compliant", color: "#F44336" };
  return { level: "Non-compliant", color: "#B71C1C" };
};

  const scoreLevel = getScoreLevel(complianceScore);
  const barColor = (s) =>
    s > 90 ? "#1B5E20" : s >= 81 ? "#4CAF50" : s >= 61 ? "#FF9800" : s >= 41 ? "#F44336" : "#B71C1C";

  const a = assessment;

const goTo = (route) => {
  if (!route) return;
  if (onNavigate) onNavigate(route);
  else window.location.assign(route);
};

const explorer = useMemo(() => {
  if (!a) return null;

  const withRoute = (item) => {
    const { section, action, route } = parseWhere(item.where, item.documentId, item.docLabelResolved);
    const points = item.weightPct;
    const earned = Math.round(points * item.credit);
    const displayState = ["verified", "captured"].includes(item.state)
      ? "counted"
      : item.state === "partial"
      ? "partial"
      : item.state === "pending"
      ? "pending"
      : item.present
      ? "notCounting"
      : "missing";
    return {
      ...item,
      label: `${item.displayName}${item.compulsory ? " (required)" : ""}`,
      points,
      earned,
      withheld: points - earned,
      state: displayState,
      route,
      section,
      claimable: true,
      fix: item.fix || action,
    };
  };

  const elements = COMPLIANCE_GROUPS.map((g) => {
    const items = a.documents.filter((d) => g.items.includes(d.key)).map(withRoute);
    if (!items.length) return null;
    const possible = items.reduce((s, i) => s + i.points, 0) || 1;
    const earned = items.reduce((s, i) => s + i.earned, 0);
    const percent = Math.round((earned / possible) * 100);
    const weight = Math.round(possible); // this group's share of the 100-point score
    const documentAnalysis = buildDocumentAnalysisFields(items);
    return {
      key: g.key,
      label: g.label,
      percent,
      weight,
      effectiveWeight: weight,
      breakdown: items,
      analysis: documentAnalysis.length ? { fields: documentAnalysis } : null,
      improvements: items.filter((i) => i.pointValue > 0.05),
      sourceNote: `${earned} of ${possible} weighted points → ${percent}% of this group, worth ${weight} points of the final score.`,
    };
  }).filter(Boolean);

  const attention = [];
  if (a.blocked.length) {
    attention.push({
      key: "blockedDocs",
      headline: `${a.blocked.length} uploaded document${a.blocked.length === 1 ? "" : "s"} on file but not counting`,
      detail: `These were already uploaded but did not pass verification — worth ${fmtPts(a.blockedPoints)}. Fixing an existing upload is faster than sourcing a new document.`,
      chips: a.blocked.map((i) => `${i.displayName} — ${i.reason || "not verified"}`),
      cta: "Go to My Documents",
      route: DOCUMENTS_ROUTE,
    });
  }

  return {
    blocks: [
      {
        key: "compliance",
        label: "Compliance",
        percent: a.score,
        blockWeight: 100,
        elements,
      },
    ],
    attention,
    about: {
      definition:
        "The compliance score measures whether your organisation meets the core legal and regulatory requirements needed to operate formally and access funding. Weightings shift with your organisation's stage — a mature business is expected to hold more than an early-stage one.",
      procurementSupplyChainRead:
        "Procurement and supply-chain teams use compliance evidence to verify business registration, tax standing, beneficial ownership and the documents required for supplier onboarding. Strong compliance reduces eligibility delays and contract-award risk.",
      funderInvestorRead:
        "Funders and investors use compliance evidence to confirm the organisation is legally established, able to meet reporting duties and sufficiently controlled to support a responsible investment or lending decision.",
      definitionNotes: [
        {
          title: "Uploaded documents",
          body: "Every document was checked when you uploaded it in My Documents — the file itself was read and its type, company name and expiry date confirmed. A verified document counts in full. A document that was rejected or has expired counts for nothing, and the reason shown here is the same one on the My Documents page. Re-upload a corrected copy there and the points return.",
        },
      ],
      assessmentAreas: a.documents.map((d) => ({
        label: `${d.displayName}${d.compulsory ? " (required)" : ""}`,
        weightLabel: `${d.weightPct}% at ${a.stageLabel.toLowerCase()}`,
        detail: d.description,
      })),
      interpretation: [
        { range: "91–100%", label: "Fully compliant", color: "#1B5E20", meaning: "Ready for all opportunities." },
        { range: "81–90%", label: "Highly compliant", color: "#4CAF50", meaning: "Minor gaps to address." },
        { range: "61–80%", label: "Mostly compliant", color: "#FF9800", meaning: "Some documentation needed." },
        { range: "41–60%", label: "Partially compliant", color: "#F44336", meaning: "Significant gaps present." },
        { range: "0–40%", label: "Non-compliant", color: "#B71C1C", meaning: "Substantial work required." },
      ],
      weighting: {
        formula: "value = (weight withheld ÷ total applicable weight) × 100",
        formulaNote: "Weightings shift by stage — items carrying no weight at this stage are not shown and cost nothing.",
        tables: [
          {
            title: `What is scored for a ${a.stageLabel.toLowerCase()} business`,
            firstColumn: "Requirement",
            rows: a.documents.map((d) => ({
              label: d.displayName,
              weight: `${d.weightPct}%`,
              now: d.credit >= 1 ? "met" : `${Math.round(d.credit * 100)}%`,
            })),
            note: `Business stage: ${a.rawStage} (${a.stageLabel} weighting).`,
          },
        ],
      },
    },
    potential: {
      available: a.availablePoints,
      locked: 0,
      current: a.totalRaw,
      projected: Math.round(a.totalRaw + a.availablePoints),
      items: a.outstanding.map((i) => {
        const w = withRoute(i);
        return {
          ...w,
          container: COMPLIANCE_GROUPS.find((g) => g.items.includes(i.key))?.label || "Compliance",
          state: !i.present
            ? "missing"
            : i.credit >= 1
            ? "counted"
            : i.credit > 0
            ? "partial"
            : "notCounting",
          importance: i.importance,
        };
      }),
      lockedItems: [],
    },
    summary: null,
  };
}, [a]);

  

return (
  <>
    {/* ── Card ── */}
    <div style={{ background: "linear-gradient(135deg, #ffffff 0%, #F6F5F2 100%)", borderRadius: "20px", boxShadow: "0 8px 32px rgba(107, 107, 107,0.15)", border: "1px solid #E4E4E4", overflow: "hidden", position: "relative", width: "100%", minWidth: "210px" }}>
      <div style={{ background: "linear-gradient(135deg, #6B6B6B 0%, #4A3B34 100%)", padding: "24px 30px 20px 30px", color: "white", position: "relative" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
          <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 700, letterSpacing: "0.5px", whiteSpace: "nowrap" }}>Compliance</h2>
          <FileCheck size={24} style={{ opacity: 0.8 }} />
        </div>
        <p style={{ margin: 0, fontSize: "13px", opacity: 0.9 }}>Legal &amp; regulatory verification</p>
        <div style={{ position: "absolute", top: "-20px", right: "-20px", width: "80px", height: "80px", background: "rgba(255,255,255,0.1)", borderRadius: "50%", opacity: 0.6 }} />
        <div style={{ position: "absolute", bottom: "-10px", left: "-10px", width: "60px", height: "60px", background: "rgba(255,255,255,0.05)", borderRadius: "50%" }} />
      </div>

      <div style={{ padding: "24px", background: "white", textAlign: "center" }}>
        <div style={{ position: "relative", display: "inline-block", marginBottom: "24px" }}>
          <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: "110px", height: "110px", border: `4px solid ${scoreLevel.color}`, borderRadius: "50%", background: "linear-gradient(135deg,#fff 0%,#f8fff8 100%)", boxShadow: `0 6px 20px ${scoreLevel.color}30`, fontWeight: "bold" }}>
            <span style={{ fontSize: "26px", fontWeight: 800, lineHeight: 1 }}>{complianceScore}%</span>
            <div style={{ position: "absolute", top: "-6px", left: "-6px", right: "-6px", bottom: "-6px", border: `2px solid ${scoreLevel.color}20`, borderRadius: "50%", animation: "pulse 2s infinite" }} />
          </div>
          <div style={{ position: "absolute", bottom: "-12px", left: "50%", transform: "translateX(-50%)", backgroundColor: scoreLevel.color, color: "white", padding: "6px 16px", borderRadius: "20px", fontSize: "10px", fontWeight: 600, letterSpacing: "0.5px", boxShadow: `0 4px 12px ${scoreLevel.color}40`, border: "2px solid white", whiteSpace: "nowrap" }}>
            {scoreLevel.level}
          </div>
        </div>

        <button
          onClick={() => setShowModal(true)}
          style={{ width: "100%", padding: "12px 16px", borderRadius: "10px", background: "linear-gradient(135deg,#372C27 0%,#4a2c20 100%)", color: "white", marginTop: "12px", border: "none", fontWeight: 600, fontSize: "12px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", boxShadow: "0 4px 16px rgba(55, 44, 39,0.3)" }}
        >
          <span>Explore your score</span><ChevronDown size={16} />
        </button>
      </div>

      <style>{`@keyframes pulse { 0%,100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.05); opacity: 0.7; } }`}</style>
    </div>

    {/* ── Modal — one screen at a time ── */}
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
              title="Compliance"
              score={complianceScore}
              band={scoreLevel}
              contextLine={
                a && (
                  <div style={{ fontSize: "11.5px", color: "#6B6B6B" }}>
                    {a.rawStage} ({a.stageLabel} weighting)
                  </div>
                )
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
              <RefreshCw size={18} className="spin" style={{ marginBottom: "10px" }} />
              <div>Working out your score…</div>
            </div>
          )}
        </div>
      </div>
    )}

    <style>{`.spin { animation: spin 1s linear infinite; } @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
  </>
);
}
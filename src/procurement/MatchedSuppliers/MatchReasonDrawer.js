"use client"

import React, { useEffect } from "react"
import {
  X,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Building,
  Info,
  Layers,
  ArrowRight,
} from "lucide-react"
import { showRand } from "../../opportunities/corporateTenders"
import { NOT_PROVIDED, given, scoreText } from "../data/supplierFacts"

/**
 * Score progress bar card for individual criteria
 */
const CriterionCard = ({ label, weight, score, appValue, supplierValue }) => {
  const known = Number.isFinite(score)
  const numScore = known ? score : 0
  const color = numScore >= 75 ? "#2E7D32" : numScore >= 50 ? "#F57C00" : "#D32F2F"

  return (
    <div
      style={{
        background: "#FFFFFF",
        border: "1px solid var(--wl-border, #E8D5C4)",
        borderLeft: `4px solid ${color}`,
        borderRadius: "8px",
        padding: "12px 14px",
        marginBottom: "10px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
        <span style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--wl-primary, #4A352F)" }}>
          {label} <span style={{ fontSize: "0.75rem", color: "var(--wl-text-muted, #8D6E63)", fontWeight: 400 }}>{weight ? `(${Math.round(weight)}% of the match)` : ""}</span>
        </span>
        <span style={{ fontSize: "0.95rem", fontWeight: 700, color }}>{known ? `${Math.round(numScore)}%` : "Not scored"}</span>
      </div>

      <div
        style={{
          background: "var(--wl-bg, #F5F0E1)",
          borderRadius: "4px",
          height: "6px",
          overflow: "hidden",
          marginBottom: "8px",
        }}
      >
        <div
          style={{
            height: "100%",
            background: color,
            width: `${Math.min(100, Math.max(0, numScore))}%`,
            transition: "width 0.4s ease",
          }}
        />
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--wl-text-muted, #6D4C41)" }}>
        {appValue === null ? <span /> : <span>You asked for: <strong>{appValue || "no preference, so all suppliers count the same"}</strong></span>}
        <span>Supplier: <strong>{supplierValue || NOT_PROVIDED}</strong></span>
      </div>
    </div>
  )
}

export default function MatchReasonDrawer({
  isOpen,
  onClose,
  supplier,
  demandContext,
  onOpenSupplierDetail,
  onOpenRFI,
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) onClose()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || !supplier) return null

  const fitScore = supplier.requirementFit || supplier.matchPercentage || 0
  const aiScore = supplier.aiMatchPercentage
  const primaryScore = supplier.primaryMatchPercentage || 0
  const hasAi = aiScore !== null && aiScore !== undefined

  const fitColor = fitScore >= 75 ? "#2E7D32" : fitScore >= 50 ? "#F57C00" : "#D32F2F"
  const fitLabel = fitScore >= 90 ? "Very strong match" : fitScore >= 75 ? "Strong match" : fitScore >= 50 ? "Fair match" : "Weak match"

  // The scores the match was worked out from. Samples hold plain numbers; real matches hold a score and a weight.
  const breakdown = supplier.matchBreakdown || {}
  const part = (key) => {
    const b = breakdown[key]
    return typeof b === "number" ? { score: b } : { score: b?.score, weight: b?.weight }
  }
  const asked = demandContext?.requestOverview || {}
  const prefs = demandContext?.matchingPreferences || {}
  const either = (...v) => { const t = given(...v); return t === NOT_PROVIDED ? "" : t }

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        backgroundColor: "rgba(30, 20, 15, 0.45)",
        backdropFilter: "blur(2px)",
        zIndex: 1100,
        display: "flex",
        justifyContent: "flex-end",
        animation: "fadeIn 0.2s ease-out",
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "520px",
          height: "100%",
          backgroundColor: "var(--wl-bg, #FAF7F2)",
          boxShadow: "-8px 0 28px rgba(0,0,0,0.18)",
          display: "flex",
          flexDirection: "column",
          overflowY: "auto",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: "20px 24px",
            background: "var(--wl-primary, #4A352F)",
            color: "var(--wl-bg, #FAF7F2)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
              <Sparkles size={18} color="#D4AF37" />
              <span style={{ fontSize: "0.8rem", textTransform: "uppercase", letterSpacing: "1px", color: "#D4AF37", fontWeight: 600 }}>
                Why this match
              </span>
            </div>
            <h2 style={{ margin: 0, fontSize: "1.25rem", color: "var(--wl-bg, #FAF7F2)", fontWeight: 600 }}>
              {supplier.name}
            </h2>
            <div style={{ fontSize: "0.8rem", color: "var(--wl-border, #D7CCC8)", marginTop: "4px" }}>
              {supplier.offeringCategory} · {supplier.location}
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "rgba(255,255,255,0.12)",
              border: "none",
              borderRadius: "50%",
              width: "32px",
              height: "32px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "var(--wl-bg, #FAF7F2)",
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        <div style={{ padding: "20px 24px", flex: 1 }}>
          {/* Composite Score Banner */}
          <div
            style={{
              background: "#FFFFFF",
              border: "1px solid var(--wl-border, #E8D5C4)",
              borderRadius: "10px",
              padding: "16px 20px",
              marginBottom: "20px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div>
              <div style={{ fontSize: "0.8rem", color: "var(--wl-text-muted, #8D6E63)", fontWeight: 500, textTransform: "uppercase" }}>
                Match
              </div>
              <div style={{ fontSize: "1.1rem", fontWeight: 700, color: fitColor, marginTop: "2px" }}>
                {fitLabel}
              </div>
              <div style={{ fontSize: "0.75rem", color: "var(--wl-text-muted, #8D6E63)", marginTop: "4px" }}>
                {hasAi ? "60% from AI reading both profiles, 40% from the points below" : "Worked out from the points below"}
              </div>
            </div>
            <div
              style={{
                width: "68px",
                height: "68px",
                borderRadius: "50%",
                border: `4px solid ${fitColor}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "1.35rem",
                fontWeight: 800,
                color: fitColor,
              }}
            >
              {Math.round(fitScore)}%
            </div>
          </div>

          {/* AI reasoning, only when there is one */}
          {supplier.aiReasoning && <div
            style={{
              background: "var(--wl-bg, #F5F0E1)",
              border: "1px solid var(--wl-border, #E0D0B8)",
              borderRadius: "8px",
              padding: "14px 16px",
              marginBottom: "20px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
              <Sparkles size={16} color="var(--wl-text-muted, #8D6E63)" />
              <span style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--wl-primary, #4A352F)" }}>
                What the AI noticed
              </span>
            </div>
            <p style={{ fontSize: "0.825rem", color: "var(--wl-primary, #5D4037)", lineHeight: "1.45", margin: 0 }}>
              {supplier.aiReasoning}
            </p>

            {supplier.aiCapabilities && supplier.aiCapabilities.length > 0 && (
              <div style={{ marginTop: "10px", display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {supplier.aiCapabilities.map((cap, i) => (
                  <span
                    key={i}
                    style={{
                      background: "#FFFFFF",
                      color: "var(--wl-primary, #4A352F)",
                      fontSize: "0.725rem",
                      fontWeight: 500,
                      padding: "3px 8px",
                      borderRadius: "12px",
                      border: "1px solid var(--wl-border, #D7CCC8)",
                    }}
                  >
                    ✓ {cap}
                  </span>
                ))}
              </div>
            )}
          </div>}

          {/* Readiness & Verification Quick Diagnostic */}
          <div style={{ marginBottom: "20px" }}>
            <h4 style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--wl-primary, #4A352F)", margin: "0 0 10px 0" }}>
              BIG Score and passport
            </h4>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div
                style={{
                  background: "#FFFFFF",
                  border: "1px solid var(--wl-border, #E8D5C4)",
                  borderRadius: "8px",
                  padding: "10px 12px",
                }}
              >
                <div style={{ fontSize: "0.725rem", color: "var(--wl-text-muted, #8D6E63)" }}>BIG Score</div>
                <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                  {scoreText(supplier.bigScore)}
                </div>
              </div>

              <div
                style={{
                  background: "#FFFFFF",
                  border: "1px solid var(--wl-border, #E8D5C4)",
                  borderRadius: "8px",
                  padding: "10px 12px",
                }}
              >
                <div style={{ fontSize: "0.725rem", color: "var(--wl-text-muted, #8D6E63)" }}>Passport</div>
                <div
                  style={{
                    fontSize: "0.9rem",
                    fontWeight: 600,
                    color: supplier.passportVariant === "success" ? "#2E7D32" : supplier.passportVariant === "warning" ? "#F57C00" : "#D32F2F",
                  }}
                >
                  {supplier.passportLabel}
                </div>
              </div>
            </div>
          </div>

          {/* Detailed Criteria Breakdown */}
          <div>
            <h4 style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--wl-primary, #4A352F)", margin: "0 0 10px 0" }}>
              How each point scored
            </h4>

            {[
              ["categoryMatch", "Offers what you need", either(asked.categories), given(supplier.offeringCategory)],
              ["locationMatch", "Works where you need it", demandContext?.provinces?.length > 1 ? `Any of ${demandContext.provinces.join(", ")}` : either(prefs.location, asked.location), given(supplier.location)],
              ["deliveryMatch", "Delivers the way you want", either(prefs.deliveryModes, asked.deliveryModes), given(supplier.deliveryCapability)],
              ["bbbeeMatch", "B-BBEE level", /^Level [2-8]$/.test(prefs.bbeeLevel || "") ? `${prefs.bbeeLevel} or better` : either(prefs.bbeeLevel), given(supplier.bbbeeLevel)],
              ["budgetMatch", "Fits your budget", [asked.minBudget, asked.maxBudget].filter(Boolean).map(showRand).join(" to "), `Turnover: ${given(supplier.turnover)}`],
              ["ownershipMatch", "Ownership", either(prefs.ownershipPrefs), given(supplier.ownershipProfile)],
              ["ratingMatch", "Reviews and BIG Score", null, supplier.ratingCount > 0 ? `${Number(supplier.rating).toFixed(1)}/5 (${supplier.ratingCount} reviews)` : "No reviews yet"],
            ].map(([key, label, appValue, supplierValue]) => (
              <CriterionCard key={key} label={label} {...part(key)} appValue={appValue} supplierValue={supplierValue} />
            ))}
          </div>

          {/* Critical Gaps Warning (if any) */}
          {supplier.criticalGaps && supplier.criticalGaps.length > 0 && (
            <div
              style={{
                marginTop: "16px",
                background: "#FFF3E0",
                border: "1px solid #FFE0B2",
                borderRadius: "8px",
                padding: "12px 14px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#E65100", fontWeight: 600, fontSize: "0.8rem", marginBottom: "4px" }}>
                <AlertTriangle size={15} /> Missing documents:
              </div>
              <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "0.75rem", color: "#BF360C" }}>
                {supplier.criticalGaps.map((gap, i) => (
                  <li key={i}>{gap}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          style={{
            padding: "16px 24px",
            borderTop: "1px solid var(--wl-border, #E8D5C4)",
            background: "#FFFFFF",
            display: "flex",
            gap: "12px",
          }}
        >
          <button
            onClick={() => {
              if (onOpenRFI) onOpenRFI(supplier)
            }}
            style={{
              flex: 1,
              padding: "10px 14px",
              background: "var(--wl-bg, #FAF7F2)",
              border: "1px solid var(--wl-primary, #4A352F)",
              color: "var(--wl-primary, #4A352F)",
              borderRadius: "6px",
              fontSize: "0.85rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Ask for information
          </button>

          <button
            onClick={() => {
              if (onOpenSupplierDetail) onOpenSupplierDetail(supplier)
            }}
            style={{
              flex: 1,
              padding: "10px 14px",
              background: "var(--wl-primary, #4A352F)",
              border: "none",
              color: "var(--wl-bg, #FAF7F2)",
              borderRadius: "6px",
              fontSize: "0.85rem",
              fontWeight: 600,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
            }}
          >
            Full profile <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  )
}

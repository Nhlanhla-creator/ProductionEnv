"use client"

import React, { useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  Building,
  Target,
  Layers,
  ShieldCheck,
  Users,
  Database,
  Lock,
  Edit,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from "lucide-react"

export default function ProcurementProfileSummary({
  profile = {},
  stateInfo = {},
  onEdit,
  onEditSection,
  onSeed,
  onNextStep = null,
}) {
  const navigate = useNavigate()
  const [askExample, setAskExample] = useState(false)

  const org = profile.organisation || {}
  const obj = profile.objectives || {}
  const demand = profile.demandContext || {}
  const req = profile.requirements || {}
  const decisions = profile.decisionProcess || {}
  const env = profile.currentEnvironment || {}
  const consent = profile.dataConsent || {}

  const [expandedSections, setExpandedSections] = useState({
    objectives: true,
    demand: false,
    compliance: false,
    decisions: false,
    environment: false,
    consent: false,
  })

  const toggleSection = (id) => {
    setExpandedSections((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  // Legacy shared styles matching SMSE ProfileSummary
  const sectionCardStyle = {
    background: "linear-gradient(135deg, rgba(250, 247, 242, 0.9), rgba(245, 240, 225, 0.9))",
    borderRadius: "14px",
    overflow: "hidden",
    border: "1px solid rgba(200, 182, 166, 0.3)",
    boxShadow: "0 8px 24px rgba(74, 53, 47, 0.05)",
    marginBottom: "16px",
  }

  const sectionContentStyle = {
    padding: "20px",
    background: "linear-gradient(135deg, rgba(250, 247, 242, 0.8), rgba(240, 230, 217, 0.6))",
    borderTop: "1px solid rgba(200, 182, 166, 0.2)",
  }

  const fieldCardStyle = {
    background: "rgba(250, 247, 242, 0.85)",
    borderRadius: "12px",
    padding: "16px 18px",
    border: "1px solid rgba(200, 182, 166, 0.25)",
    boxShadow: "0 2px 6px rgba(74, 53, 47, 0.02)",
  }

  const fieldLabelStyle = {
    display: "block",
    fontSize: "11px",
    color: "var(--wl-text-muted, #7D5A50)",
    marginBottom: "6px",
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
  }

  const fieldValueStyle = {
    fontSize: "14px",
    color: "var(--wl-primary, #4A352F)",
    fontWeight: "600",
    wordBreak: "break-word",
    lineHeight: "1.4",
  }

  const plainButtonStyle = {
    padding: "10px 16px",
    background: "transparent",
    color: "var(--wl-primary, #4A352F)",
    border: "1px solid var(--wl-border, #E4E4E4)",
    borderRadius: "10px",
    fontSize: "14px",
    fontWeight: 600,
    cursor: "pointer",
  }

  const renderSectionHeader = (sectionKey, icon, title, secId) => {
    const Icon = icon
    const isExpanded = expandedSections[sectionKey]

    return (
      <div
        onClick={() => toggleSection(sectionKey)}
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "16px 20px",
          cursor: "pointer",
          borderRadius: isExpanded ? "14px 14px 0 0" : "14px",
          background: isExpanded
            ? "linear-gradient(135deg, var(--wl-accent, #A67C52), var(--wl-text-muted, #7D5A50))"
            : "linear-gradient(135deg, var(--wl-border, #E6D7C3), var(--wl-border, #C8B6A6))",
          transition: "all 0.2s ease",
          boxShadow: isExpanded ? "0 4px 14px rgba(125, 90, 80, 0.25)" : "none",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <Icon size={20} color={isExpanded ? "var(--wl-bg, #FAF7F2)" : "var(--wl-primary, #4A352F)"} />
          <div>
            <h2
              style={{
                margin: 0,
                fontSize: "clamp(15px, 2.2vw, 18px)",
                fontWeight: 700,
                color: isExpanded ? "var(--wl-bg, #FAF7F2)" : "var(--wl-primary, #4A352F)",
                display: "inline-block",
                borderBottom: isExpanded
                  ? "2px solid rgba(250, 247, 242, 0.45)"
                  : "2px solid rgba(74, 53, 47, 0.25)",
                paddingBottom: "2px",
              }}
            >
              {title}
            </h2>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {/* Edit CTA button on the section header */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onEditSection && onEditSection(secId)
            }}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "6px 12px",
              background: isExpanded ? "rgba(255, 255, 255, 0.18)" : "rgba(74, 53, 47, 0.1)",
              border: isExpanded ? "1px solid rgba(255, 255, 255, 0.35)" : "1px solid rgba(74, 53, 47, 0.2)",
              borderRadius: "8px",
              color: isExpanded ? "var(--wl-bg, #FAF7F2)" : "var(--wl-primary, #4A352F)",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
              transition: "background 0.2s ease",
            }}
          >
            <Edit size={13} /> Edit
          </button>

          {isExpanded ? (
            <ChevronUp size={20} color="var(--wl-bg, #FAF7F2)" />
          ) : (
            <ChevronDown size={20} color="var(--wl-primary, #4A352F)" />
          )}
        </div>
      </div>
    )
  }

  const renderFieldGrid = (fields) => {
    return (
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: "14px",
        }}
      >
        {fields.map((field, i) => (
          <div key={i} style={fieldCardStyle}>
            <span style={fieldLabelStyle}>{field.label}</span>
            <div style={fieldValueStyle}>{field.value || "Not provided"}</div>
          </div>
        ))}
      </div>
    )
  }

  // Unanswered questions show "Not provided", never an assumed answer
  const yesNo = (v, yes, no) => (v === undefined || v === null ? "" : v ? yes : no)

  // 1. Objectives & Corporate Entity
  const objectivesFields = [
    { label: "Registered Entity Name", value: org.legalName || org.companyName },
    { label: "Trading / Brand Name", value: org.tradingName },
    { label: "CIPC Registration Number", value: org.registrationNumber },
    { label: "Entity Type", value: org.entityType },
    { label: "Industry Sector", value: org.industry },
    { label: "Headquarters Province", value: org.headquartersProvince },
    { label: "Primary Contact Person", value: org.primaryContact?.name },
    { label: "Contact Email", value: org.primaryContact?.email },
    { label: "Contact Phone", value: org.primaryContact?.phone },
    { label: "Primary Sourcing Objective", value: obj.primaryGoal ? String(obj.primaryGoal).replace(/_/g, " ").toUpperCase() : "" },
    { label: "Local Spend Target", value: obj.targetSpendLocal ? `${obj.targetSpendLocal}% Local Spend` : "" },
    { label: "Diverse / SME Spend Target", value: obj.targetSpendDiverse ? `${obj.targetSpendDiverse}% Preferential Procurement` : "" },
    { label: "Sourcing Horizon", value: obj.sourcingHorizon ? String(obj.sourcingHorizon).replace(/_/g, " ").toUpperCase() : "" },
    {
      label: "Strategic Priorities",
      value: (obj.selectedObjectives && obj.selectedObjectives.length > 0)
        ? obj.selectedObjectives.map((o) => String(o).replace(/_/g, " ").toUpperCase()).join(" • ")
        : "",
    },
  ]

  // 2. Demand Context & Sourcing Taxonomy
  const categoriesText = (demand.categories && demand.categories.length > 0)
    ? demand.categories.join(" • ")
    : ""

  const provincesText = (demand.selectedProvinces && demand.selectedProvinces.length > 0)
    ? demand.selectedProvinces.join(", ")
    : ""

  const demandFields = [
    { label: "Active Sourcing Categories", value: categoriesText },
    { label: "Geographic Sourcing Scope", value: demand.geographyType },
    { label: "Host Community Sourcing Radius", value: demand.localRadius },
    { label: "Target Operating Provinces", value: provincesText },
    { label: "Annual Sourcing Budget", value: demand.annualSpendRange || demand.annualSourcingBudget },
    { label: "Typical Order / Contract Size", value: demand.typicalOrderRange },
    { label: "Baseline Payment Terms", value: demand.paymentTerms },
    { label: "Preferred Supplier Model", value: demand.preferredSupplierModel ? String(demand.preferredSupplierModel).replace(/_/g, " ").toUpperCase() : "" },
    { label: "Supplier Guidelines / Instructions", value: demand.onboardingInstructions },
  ]

  // 3. Compliance & Accreditation Gates
  const accreditationsText = (req.requiredAccreditations && req.requiredAccreditations.length > 0)
    ? req.requiredAccreditations.join(" • ")
    : ""

  const complianceFields = [
    { label: "Minimum B-BBEE Level", value: req.minBBBEELevel },
    { label: "CIPC Statutory Gate", value: yesNo(req.mandatoryCIPC, "Mandatory & Verified", "Optional") },
    { label: "SARS Tax Clearance PIN", value: yesNo(req.mandatoryTax, "Mandatory & Active", "Optional") },
    { label: "COIDA Good Standing", value: yesNo(req.mandatoryCOIDA, "Mandatory Letter Required", "Optional") },
    { label: "Public Liability Insurance", value: req.minInsurance },
    { label: "Required ISO & Industry Accreditations", value: accreditationsText },
    { label: "Statutory Enforcement Strictness", value: req.strictness },
    { label: "Automatic Disqualification Triggers", value: req.disqualificationRules },
  ]

  // 4. Decision Roles & Approval Hierarchy
  const decisionFields = [
    { label: "Designated Sourcing Approver", value: decisions.approverRole || decisions.procurementOfficerName },
    { label: "Approver Email Address", value: decisions.procurementOfficerEmail },
    { label: "Approval Authority Threshold", value: decisions.approvalThreshold },
    { label: "Technical & SHEQ Reviewer", value: decisions.technicalReviewer },
    { label: "Supplier development lead", value: decisions.esdManager },
    { label: "Sourcing Workflow Model", value: decisions.workflowType },
    { label: "Conflict of Interest Declaration", value: yesNo(decisions.conflictOfInterestMandatory, "Mandatory Prior to Award", "Standard") },
  ]

  // 5. Environment & ERP Coexistence
  const environmentFields = [
    { label: "Primary Corporate ERP", value: env.primaryERP },
    { label: "Vendor Master Team Email", value: env.vendorMasterEmail },
    { label: "External Supplier Portal URL", value: env.portalUrl },
    { label: "Data Hand-off Mechanism", value: env.handoffMechanism },
    { label: "ERP Coexistence Policy", value: yesNo(env.zeroScrapingPolicy, "Zero-Scraping ERP Coexistence (Enforced)", "Standard") },
    { label: "Supplier Export Format", value: env.exportFormat },
  ]

  // 6. Policy & Consent Declaration
  const consentFields = [
    { label: "POPIA Evidence Minimisation", value: yesNo(consent.strictEvidenceMinimisation, "Enforced (POPIA Compliant)", "Standard") },
    { label: "Benchmarking Data Consent", value: yesNo(consent.agreedToBenchmark, "Agreed (Anonymized Data)", "Declined") },
    { label: "Direct RFP Contact Authorization", value: yesNo(consent.rfpDirectContactAuthorized, "Authorized for Preferred Suppliers", "Standard") },
    { label: "Audit Log Retention Period", value: consent.retentionPeriod },
    { label: "Authorized Signatory", value: consent.policySignedBy },
    { label: "Signatory Title", value: consent.signatoryTitle },
    {
      label: "Policy Declaration Date",
      value: consent.signedAt
        ? new Date(consent.signedAt).toLocaleDateString("en-ZA", { year: "numeric", month: "short", day: "numeric" })
        : "",
    },
  ]

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
      {/* Legacy Universal Profile Header Banner (Matching SMSE UI) */}
      <div
        style={{
          background: "linear-gradient(135deg, rgba(250, 247, 242, 0.9), rgba(245, 240, 225, 0.9))",
          borderRadius: "16px",
          padding: "24px 28px",
          marginBottom: "20px",
          boxShadow: "0 16px 32px rgba(74, 53, 47, 0.08)",
          border: "1px solid rgba(200, 182, 166, 0.3)",
          position: "relative",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            position: "relative",
            zIndex: 2,
            gap: "16px",
            flexWrap: "wrap",
          }}
        >
          {/* Left-Aligned Title */}
          <div style={{ flex: 1, minWidth: "250px", textAlign: "left" }}>
            <h1
              style={{
                color: "var(--wl-primary, #4A352F)",
                fontSize: "clamp(24px, 3.5vw, 34px)",
                fontWeight: 800,
                margin: "0 0 6px 0",
                letterSpacing: "-0.5px",
              }}
            >
              Universal Profile
            </h1>
            <div
              style={{
                width: "60px",
                height: "3px",
                background: "var(--wl-text-muted, #8D6E63)",
                margin: "0 0 8px 0",
                borderRadius: "2px",
              }}
            />
            <p
              style={{
                color: "var(--wl-text-muted, #7D5A50)",
                fontSize: "14px",
                margin: 0,
                fontWeight: 500,
              }}
            >
              Complete Business Overview
            </p>
          </div>

          {/* Action CTAs */}
          <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={onEdit}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "10px 20px",
                background: "linear-gradient(135deg, var(--wl-accent, #A67C52), var(--wl-text-muted, #7D5A50))",
                color: "var(--wl-bg, #FAF7F2)",
                border: "none",
                borderRadius: "10px",
                fontSize: "14px",
                fontWeight: 600,
                cursor: "pointer",
                boxShadow: "0 4px 16px rgba(166, 124, 82, 0.25)",
              }}
            >
              <Edit size={16} /> Edit Profile
            </button>

            {/* Test site only: swap every answer for the made-up example company */}
            {onSeed && !askExample && (
              <button type="button" onClick={() => setAskExample(true)} style={plainButtonStyle}>
                Use example company
              </button>
            )}
            {onSeed && askExample && (
              <div role="group" aria-label="Use example company" style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                <span style={{ fontSize: "13px", color: "var(--wl-primary, #4A352F)" }}>
                  This replaces every answer in this profile.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAskExample(false)
                    onSeed()
                  }}
                  style={{ ...plainButtonStyle, background: "var(--wl-primary, #4A352F)", color: "#FFFFFF" }}
                >
                  Replace
                </button>
                <button type="button" onClick={() => setAskExample(false)} style={plainButtonStyle}>
                  Cancel
                </button>
              </div>
            )}

            {stateInfo.isMatchReady && (
              <button
                type="button"
                onClick={() => (onNextStep ? onNextStep() : navigate("/procurement/matches"))}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "10px 20px",
                  background: "var(--wl-primary, #4A352F)",
                  color: "var(--wl-bg, #FAF7F2)",
                  border: "none",
                  borderRadius: "10px",
                  fontSize: "14px",
                  fontWeight: 600,
                  cursor: "pointer",
                  boxShadow: "0 4px 16px rgba(74, 53, 47, 0.25)",
                }}
              >
                {onNextStep ? "Next: Visibility Choice" : "Preferred Suppliers"} <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>


      </div>

      {/* 6 Collapsible Legacy Accordion Sections */}

      {/* 1. Entity Overview & Objectives */}
      <div style={sectionCardStyle}>
        {renderSectionHeader("objectives", Building, "Entity Overview", "objectives")}
        {expandedSections.objectives && (
          <div style={sectionContentStyle}>
            {renderFieldGrid(objectivesFields)}
          </div>
        )}
      </div>

      {/* 2. Demand Context & Sourcing Scope */}
      <div style={sectionCardStyle}>
        {renderSectionHeader("demand", Layers, "Demand Context & Scope", "demand")}
        {expandedSections.demand && (
          <div style={sectionContentStyle}>
            {renderFieldGrid(demandFields)}
          </div>
        )}
      </div>

      {/* 3. Compliance & Accreditation Gates */}
      <div style={sectionCardStyle}>
        {renderSectionHeader("compliance", ShieldCheck, "Compliance & Statutory Gates", "compliance")}
        {expandedSections.compliance && (
          <div style={sectionContentStyle}>
            {renderFieldGrid(complianceFields)}
          </div>
        )}
      </div>

      {/* 4. Decision Roles & Approval Hierarchy */}
      <div style={sectionCardStyle}>
        {renderSectionHeader("decisions", Users, "Decision Roles & Hierarchy", "decisions")}
        {expandedSections.decisions && (
          <div style={sectionContentStyle}>
            {renderFieldGrid(decisionFields)}
          </div>
        )}
      </div>

      {/* 5. Environment & ERP Coexistence */}
      <div style={sectionCardStyle}>
        {renderSectionHeader("environment", Database, "Environment & ERP Coexistence", "environment")}
        {expandedSections.environment && (
          <div style={sectionContentStyle}>
            {renderFieldGrid(environmentFields)}
          </div>
        )}
      </div>

      {/* 6. Policy & Consent Declaration */}
      <div style={sectionCardStyle}>
        {renderSectionHeader("consent", Lock, "Declaration & Consent", "consent")}
        {expandedSections.consent && (
          <div style={sectionContentStyle}>
            {renderFieldGrid(consentFields)}
          </div>
        )}
      </div>
    </div>
  )
}

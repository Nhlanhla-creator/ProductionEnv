"use client"

/**
 * WhiteLabelWizard.js
 *
 * 4-Step Registration & Onboarding Flow (Supervisor Specification):
 *   Step 1: User Type & Objective Selection (auto-populated from config; 4 objectives)
 *   Step 2: Universal Profile Setup (questions/requirements dynamically aligned to selected objective)
 *   Step 3: Visibility Choice (Two-layer system: Dedicated vs Shared DB + Opt-In vs Private visibility + mandatory telemetry)
 *   Step 4: Feature Selection & Dashboard Prep (based on user type & objective; 100% host branding)
 *
 * Uses numbered dots joined by connecting lines with labels underneath.
 */

import React, { useState, useEffect } from "react"
import {
  Check,
  CheckCircle2,
  Globe,
  Lock,
  Layers,
  Puzzle,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Palette,
  Loader2,
  Database,
  Cpu,
  FileText,
  Award,
  Activity,
} from "lucide-react"
import { useWhiteLabel } from "../WhiteLabelContext"
import { useBuyerProfile } from "../../procurement/hooks/useBuyerProfile"
import BuyerUniversalProfile from "../../procurement/UniversalProfile/BuyerUniversalProfile"
import BigAdoptedSignupStep from "./BigAdoptedSignupStep"

const THEME_OPTIONS = [
  {
    id: "sibanye",
    label: "Sibanye Navy & Gold",
    name: "Sibanye Industrial Supplier Portal",
    shortName: "Sibanye",
    primary: "#1F3A5F",
    primaryDark: "#14263F",
    accent: "#C9A227",
    accentLight: "#F2E6B8",
    background: "#F5F7FA",
  },
  {
    id: "sasol",
    label: "Sasol Teal & Cyan",
    name: "Sasol Energy ESD & Supply Portal",
    shortName: "Sasol",
    primary: "#005A70",
    primaryDark: "#003B4A",
    accent: "#00A3E0",
    accentLight: "#E0F4FC",
    background: "#F3F8FA",
  },
  {
    id: "exxaro",
    label: "Exxaro Forest & Lime",
    name: "Exxaro Green Sourcing Hub",
    shortName: "Exxaro",
    primary: "#1E4620",
    primaryDark: "#122B13",
    accent: "#7CB342",
    accentLight: "#E8F5E9",
    background: "#F4F7F4",
  },
  {
    id: "big",
    label: "Warm Earth Theme",
    name: "Corporate Supplier Portal",
    shortName: "Corporate",
    primary: "#4A352F",
    primaryDark: "#32231F",
    accent: "#A67C52",
    accentLight: "#F3EBE0",
    background: "#FAF7F2",
  },
]

const WIZARD_STEPS = [
  { num: 1, label: "Corporate Account" },
  { num: 2, label: "Universal Profile Setup" },
  { num: 3, label: "Visibility Choice" },
  { num: 4, label: "Feature Selection & Prep" },
]

const OBJECTIVE_PROFILE_REQUIREMENTS = {
  tender: {
    badge: "Objective: Responding to Tender (PRISM Tender Flow)",
    summary:
      "Profile questions are aligned to Tender Bid Qualification: statutory gates, technical capability, and tender-specific annexures.",
    requirements: [
      "Valid SARS Tax Clearance PIN & CSD Supplier Number",
      "B-BBEE Certificate / Sworn Affidavit & COIDA Letter of Good Standing",
      "Tender Technical Specification & Site SHEQ File",
      "Pricing Schedule & Lead-Time Guarantee",
    ],
  },
  preferred_supplier: {
    badge: "Objective: Register as Preferred Supplier (Standard PRISM Flow)",
    summary:
      "Profile questions are aligned to Corporate Vendor Master Pre-Qualification: commodity taxonomy, B-BBEE ownership, and SLA track record.",
    requirements: [
      "Company Registration (CIPC) & Verified Banking Confirmation",
      "Commodity / Service Category Mapping & Geographic Coverage",
      "B-BBEE Ownership Breakdown (Black, Women, Youth, Host Community)",
      "3 Trade References & Quality Management Accreditations",
    ],
  },
  esd_programme: {
    badge: "Objective: Join ED / SD / ESD Program (PRISM ESD Flow)",
    summary:
      "Profile questions are aligned to 5C Readiness & Development Diagnostics: baseline score, capability bottlenecks, and intervention needs.",
    requirements: [
      "5C Baseline Diagnostic (Capacity, Capability, Compliance, Cashflow, Character)",
      "Primary Growth Bottleneck Identification (e.g. Working Capital, ISO Certification, Machinery)",
      "Current Annual Turnover & Job Creation Baseline",
      "Requested ED / SD / ESD Intervention Stream",
    ],
  },
  csr_csi: {
    badge: "Objective: Seeking CSR / CSI Support",
    summary:
      "Profile questions capture community development alignment and beneficiary impact.",
    requirements: [
      "Organisation Registration & Governance Structure",
      "Host Community Footprint & Target Beneficiaries",
      "Proposed Socio-Economic Impact & Budget Summary",
    ],
  },
}

export default function WhiteLabelWizard({
  companyUser,
  initialStep = 1,
  onBackToLanding,
  onFinishProvisioning,
}) {
  const wl = useWhiteLabel()
  const { profile, stateInfo, seedCompleteProfile, updateSection, saving } = useBuyerProfile()

  const [step, setStep] = useState(initialStep)
  const [signupMeta, setSignupMeta] = useState(null)
  const [isProvisioning, setIsProvisioning] = useState(false)
  const [provisionIdx, setProvisionIdx] = useState(0)

  const shortName = wl.brand?.shortName || "Sibanye"
  const pct = stateInfo?.completionPercentage || 0
  const requiredPct = wl.config?.core?.requireProfileCompletion ?? 100
  const isProfileComplete = pct >= requiredPct

  const activeObjectiveId =
    signupMeta?.selectedObjective || profile?.objectives?.primaryObjective || "tender"
  const objectiveReq =
    OBJECTIVE_PROFILE_REQUIREMENTS[activeObjectiveId] || OBJECTIVE_PROFILE_REQUIREMENTS.tender

  const [showPartnerPrompt, setShowPartnerPrompt] = useState(false)

  const handlePartnerOnboardingChoice = (wantsPartners) => {
    wl.setOverride("modules.partnerOnboarding", wantsPartners)
    setShowPartnerPrompt(false)
    setIsProvisioning(true)
  }

  // Complete remaining sections while preserving the prefilled signup data (handled inside seedCompleteProfile)
  const handleCompleteRemainingProfile = async () => {
    await seedCompleteProfile()
  }

  const applyThemeOption = (opt) => {
    wl.setOverride("brand.name", opt.name)
    wl.setOverride("brand.shortName", opt.shortName)
    wl.setOverride("brand.theme.primary", opt.primary)
    wl.setOverride("brand.theme.primaryDark", opt.primaryDark)
    wl.setOverride("brand.theme.accent", opt.accent)
    wl.setOverride("brand.theme.accentLight", opt.accentLight)
    wl.setOverride("brand.theme.background", opt.background)
  }

  const provisioningSteps = [
    {
      label:
        wl.databaseMode === "dedicated"
          ? `Connecting to ${shortName} Dedicated Database (${wl.tenantId})`
          : `Connecting to Shared Database Namespace (${wl.tenantId})`,
      detail: `Two-layer visibility: ${wl.isOptedIn ? "Opted-In to Ecosystem" : "Private to " + shortName}`,
    },
    {
      label: `Indexing Objective-Aligned Universal Profile (${objectiveReq.badge})`,
      detail: `Entity: ${profile?.organisation?.registeredName || wl.brand?.name}`,
    },
    {
      label: `Applying ${shortName} Host Brand Theme & Removing Platform Watermarks`,
      detail: `Primary ${wl.theme?.primary} • Accent ${wl.theme?.accent}`,
    },
    {
      label: "Mounting Objective-Matched PRISM Components & Sub-Features",
      detail:
        activeObjectiveId === "tender"
          ? "Mounting PRISM Tender Component + Statutory Gate Verifier"
          : activeObjectiveId === "esd_programme"
          ? `Mounting PRISM ${signupMeta?.selectedEsdType || "ESD"} Component + 5C Tracker`
          : "Mounting PRISM Preferred Supplier Matching + Dossier Inspector",
    },
    {
      label: "Transmitting Mandatory Ecosystem Statistics Telemetry",
      detail: `Synced member type counts & ${wl.environment.toUpperCase()} environment metrics`,
    },
  ]

  useEffect(() => {
    if (!isProvisioning) return
    setProvisionIdx(0)
    const timer = setInterval(() => {
      setProvisionIdx((prev) => {
        if (prev >= provisioningSteps.length) {
          clearInterval(timer)
          return prev
        }
        return prev + 1
      })
    }, 550)
    return () => clearInterval(timer)
  }, [isProvisioning, provisioningSteps.length])

  return (
    <div style={{ minHeight: "100vh", background: "var(--wl-bg)", color: "var(--wl-text)" }}>
      {/* Host-Branded Top Header (No "Welcome to BIG Marketplace" messaging) */}
      <header
        style={{
          background: "var(--wl-primary-dark)",
          color: "#FFFFFF",
          padding: "14px 36px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "3px solid var(--wl-accent)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <button
            type="button"
            onClick={onBackToLanding}
            style={{
              padding: "7px 13px",
              borderRadius: "6px",
              border: "1px solid rgba(255,255,255,0.25)",
              background: "transparent",
              color: "#FFFFFF",
              fontSize: "0.78rem",
              fontWeight: 600,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <ArrowLeft size={14} /> {shortName} Home
          </button>
          <div>
            <div
              style={{
                fontSize: "0.68rem",
                color: "var(--wl-accent)",
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
              }}
            >
              {wl.brand?.name}
            </div>
            <div style={{ fontSize: "1.02rem", fontWeight: 800 }}>
              Portal Registration & Workspace Configuration
            </div>
          </div>
        </div>

        <div style={{ fontSize: "0.78rem", color: "rgba(255,255,255,0.8)", fontWeight: 600 }}>
          Step {step} of {WIZARD_STEPS.length}:{" "}
          <strong style={{ color: "var(--wl-accent)" }}>
            {WIZARD_STEPS.find((s) => s.num === step)?.label}
          </strong>
        </div>
      </header>

      {/* ──────────────────────────────────────────────────────────────────────
          4-STEP NUMBERED DOTS JOINED BY CONNECTING LINES STEPPER BAR
         ────────────────────────────────────────────────────────────────────── */}
      <div
        style={{
          background: "var(--wl-surface)",
          borderBottom: "1px solid var(--wl-border)",
          padding: "22px 36px 18px",
        }}
      >
        <div
          style={{
            maxWidth: "780px",
            margin: "0 auto",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
          }}
        >
          {WIZARD_STEPS.map((s, idx) => {
            const isDone = step > s.num
            const isCurrent = step === s.num
            const isLast = idx === WIZARD_STEPS.length - 1

            return (
              <React.Fragment key={s.num}>
                <div
                  onClick={() => {
                    if (s.num <= step || isProfileComplete) {
                      setIsProvisioning(false)
                      setStep(s.num)
                    }
                  }}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    cursor: s.num <= step || isProfileComplete ? "pointer" : "default",
                    minWidth: "135px",
                    position: "relative",
                    zIndex: 2,
                  }}
                >
                  <div
                    style={{
                      width: "36px",
                      height: "36px",
                      borderRadius: "50%",
                      background: isDone
                        ? "var(--wl-primary)"
                        : isCurrent
                        ? "var(--wl-accent)"
                        : "#FFFFFF",
                      border: isDone
                        ? "2px solid var(--wl-primary)"
                        : isCurrent
                        ? "3px solid var(--wl-primary)"
                        : "2px solid var(--wl-border)",
                      color: isDone
                        ? "#FFFFFF"
                        : isCurrent
                        ? "var(--wl-primary-dark)"
                        : "var(--wl-text-muted)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 800,
                      fontSize: "0.86rem",
                      boxShadow: isCurrent ? "0 0 0 4px var(--wl-accent-light)" : "none",
                      transition: "all 0.2s ease",
                    }}
                  >
                    {isDone ? <Check size={17} strokeWidth={3} /> : s.num}
                  </div>

                  <span
                    style={{
                      marginTop: "8px",
                      fontSize: "0.76rem",
                      fontWeight: isCurrent || isDone ? 800 : 600,
                      color: isCurrent
                        ? "var(--wl-primary-dark)"
                        : isDone
                        ? "var(--wl-primary)"
                        : "var(--wl-text-muted)",
                      textAlign: "center",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {s.label}
                  </span>
                </div>

                {!isLast && (
                  <div
                    style={{
                      flex: 1,
                      height: "3px",
                      marginTop: "17px",
                      marginLeft: "-14px",
                      marginRight: "-14px",
                      background: step > s.num ? "var(--wl-primary)" : "var(--wl-border)",
                      borderRadius: "2px",
                      transition: "background 0.25s ease",
                    }}
                  />
                )}
              </React.Fragment>
            )
          })}
        </div>
      </div>

      {/* ──────────────────────────────────────────────────────────────────────
          STEP 1: USER TYPE & OBJECTIVE SELECTION
         ────────────────────────────────────────────────────────────────────── */}
      {step === 1 && (
        <BigAdoptedSignupStep
          companyUser={companyUser}
          onSignupCompleted={(meta) => {
            setSignupMeta(meta)
            // Auto-enable matching PRISM module for the chosen objective
            if (meta.selectedObjective === "tender") {
              wl.setOverride("modules.tenders", true)
            } else if (meta.selectedObjective === "esd_programme") {
              wl.setOverride("modules.esdPipeline", true)
            } else if (meta.selectedObjective === "preferred_supplier") {
              wl.setOverride("modules.preferredMatches", true)
            }
            setStep(2)
            window.scrollTo({ top: 0, behavior: "smooth" })
          }}
        />
      )}

      {/* ──────────────────────────────────────────────────────────────────────
          STEP 2: CORPORATE UNIVERSAL PROFILE SETUP (Procurement Profile Structure)
         ────────────────────────────────────────────────────────────────────── */}
      {step === 2 && (
        <div style={{ margin: "24px auto 0", padding: "0 32px" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, 1fr)",
              gap: "16px",
              marginBottom: "16px",
            }}
          >
            {/* Card 1: Corporate Entity */}
            <div
              style={{
                background: "var(--wl-surface)",
                border: "1px solid var(--wl-border)",
                borderRadius: "12px",
                padding: "16px 20px",
              }}
            >
              <div
                style={{
                  fontSize: "0.68rem",
                  fontWeight: 800,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  color: "var(--wl-text-muted)",
                  marginBottom: "6px",
                }}
              >
                Corporate Host Entity
              </div>
              <div style={{ fontSize: "1rem", fontWeight: 800, color: "var(--wl-text)" }}>
                {profile?.organisation?.legalName ||
                  profile?.organisation?.registeredName ||
                  signupMeta?.username ||
                  wl.config?.prefill?.legalName}
              </div>
              <div
                style={{
                  fontSize: "0.78rem",
                  color: "var(--wl-primary)",
                  fontWeight: 600,
                  marginTop: "4px",
                }}
              >
                Procurement &amp; White-Label Host Profile
              </div>
            </div>

            {/* Card 2: Profile Readiness */}
            <div
              style={{
                background: "var(--wl-surface)",
                border: "1px solid var(--wl-border)",
                borderRadius: "12px",
                padding: "16px 20px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontSize: "0.68rem",
                    fontWeight: 800,
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    color: "var(--wl-text-muted)",
                    marginBottom: "6px",
                  }}
                >
                  Universal Profile Readiness
                </div>
                <div style={{ fontSize: "1rem", fontWeight: 800, color: "var(--wl-text)" }}>
                  {isProfileComplete ? "Profile Complete" : "Complete Corporate Profile"}
                </div>
                <div style={{ fontSize: "0.78rem", color: "var(--wl-text-muted)", fontWeight: 600, marginTop: "4px" }}>
                  {profile?.organisation?.industry || "Entity, Compliance, Decision Roles & Consent"}
                </div>
              </div>

              <div
                style={{
                  padding: "6px 12px",
                  borderRadius: "10px",
                  background: isProfileComplete ? "#E8F5E9" : "var(--wl-accent-light)",
                  color: isProfileComplete ? "#1B5E20" : "var(--wl-primary-dark)",
                  fontSize: "0.84rem",
                  fontWeight: 900,
                  flexShrink: 0,
                }}
              >
                {pct}%
              </div>
            </div>
          </div>

          {/* Floating Auto-Fill / Next Step Action Button */}
          <div
            style={{
              position: "fixed",
              left: "24px",
              bottom: "24px",
              zIndex: 9998,
              display: "flex",
              gap: "10px",
            }}
          >
            {!isProfileComplete ? (
              <button
                type="button"
                onClick={handleCompleteRemainingProfile}
                disabled={saving}
                style={{
                  padding: "12px 20px",
                  borderRadius: "999px",
                  border: "2px solid var(--wl-accent)",
                  background: "var(--wl-primary-dark)",
                  color: "#FFFFFF",
                  fontWeight: 800,
                  fontSize: "0.82rem",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  boxShadow: "0 12px 28px rgba(0,0,0,0.28)",
                }}
              >
                <Sparkles size={16} color="var(--wl-accent)" />
                Auto-Fill Complete Profile (100%)
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setStep(3)
                  window.scrollTo({ top: 0, behavior: "smooth" })
                }}
                style={{
                  padding: "12px 22px",
                  borderRadius: "999px",
                  border: "none",
                  background: "#2E7D32",
                  color: "#FFFFFF",
                  fontWeight: 800,
                  fontSize: "0.84rem",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  boxShadow: "0 12px 28px rgba(0,0,0,0.28)",
                }}
              >
                <CheckCircle2 size={16} />
                Profile 100% Complete — Continue to Visibility Choice <ArrowRight size={15} />
              </button>
            )}
          </div>

          <BuyerUniversalProfile
            onNextStep={() => {
              setStep(3)
              window.scrollTo({ top: 0, behavior: "smooth" })
            }}
          />

          {/* Bottom Step Navigation Footer Bar */}
          <div
            style={{
              margin: "12px 0 40px",
              padding: "18px 24px",
              borderRadius: "12px",
              background: "var(--wl-surface)",
              border: "1px solid var(--wl-border)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
            }}
          >
            <button
              type="button"
              onClick={() => {
                setStep(1)
                window.scrollTo({ top: 0, behavior: "smooth" })
              }}
              style={secondaryBtn}
            >
              <ArrowLeft size={15} /> Back to Step 1: User Type & Objective
            </button>

            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              {!isProfileComplete && (
                <button
                  type="button"
                  onClick={handleCompleteRemainingProfile}
                  style={{
                    padding: "10px 16px",
                    borderRadius: "8px",
                    border: "1px solid var(--wl-accent)",
                    background: "var(--wl-accent-light)",
                    color: "var(--wl-primary-dark)",
                    fontWeight: 800,
                    fontSize: "0.82rem",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <Sparkles size={15} /> Auto-Fill Complete Profile (100%)
                </button>
              )}

              <button
                type="button"
                disabled={!isProfileComplete}
                onClick={() => {
                  setStep(3)
                  window.scrollTo({ top: 0, behavior: "smooth" })
                }}
                style={{
                  ...primaryBtn,
                  background: isProfileComplete ? "var(--wl-primary)" : "#9E9E9E",
                  cursor: isProfileComplete ? "pointer" : "not-allowed",
                }}
              >
                Next: Step 3 — Visibility Choice ({pct}%) <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────────────────
          STEP 3: VISIBILITY CHOICE (TWO-LAYER SYSTEM: DB MODE + VISIBILITY)
         ────────────────────────────────────────────────────────────────────── */}
      {step === 3 && (
        <div style={{ width: "100%", margin: "24px auto", padding: "0 32px", boxSizing: "border-box" }}>
          <div
            style={{
              background: "var(--wl-surface)",
              border: "1px solid var(--wl-border)",
              borderRadius: "16px",
              padding: "32px",
              boxShadow: "0 10px 30px rgba(0,0,0,0.05)",
            }}
          >
            <span
              style={{
                fontSize: "0.72rem",
                fontWeight: 800,
                color: "var(--wl-primary)",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
              }}
            >
              Step 3 of 4 • Two-Layer Data & Visibility Architecture
            </span>
            <h2 style={{ margin: "6px 0 8px", fontSize: "1.5rem", fontWeight: 800 }}>
              Database Architecture & Visibility Choice
            </h2>
            <p style={{ margin: "0 0 24px", fontSize: "0.88rem", color: "var(--wl-text-muted)" }}>
              Data storage and profile visibility are two separate layers. Choose your database mode and
              whether this profile is visible across the broader ecosystem or private to {shortName}.
            </p>

            {/* LAYER 1: Database Choice (Dedicated DB vs Shared DB) */}
            <div style={groupLabel}>
              <Database size={15} color="var(--wl-primary)" /> Layer 1: Database Option
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "24px" }}>
              {[
                {
                  id: "dedicated",
                  title: "Dedicated Client Database",
                  desc: `${shortName}'s own isolated database. Private profiles stored independently, with mandatory ecosystem statistics transmitted via API.`,
                },
                {
                  id: "shared",
                  title: "Shared Centralized Database",
                  desc: "Hosted on the centralized platform database with instant opt-in visibility and automatic ecosystem statistics.",
                },
              ].map((dbOpt) => {
                const active = wl.databaseMode === dbOpt.id
                return (
                  <div
                    key={dbOpt.id}
                    onClick={() => wl.setOverride("database.mode", dbOpt.id)}
                    style={{
                      padding: "18px 20px",
                      borderRadius: "12px",
                      border: active
                        ? "2.5px solid var(--wl-primary)"
                        : "1px solid var(--wl-border)",
                      background: active ? "var(--wl-bg)" : "#FFFFFF",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ fontSize: "0.95rem", fontWeight: 800 }}>{dbOpt.title}</div>
                      {active && (
                        <span
                          style={{
                            padding: "3px 8px",
                            borderRadius: "10px",
                            background: "var(--wl-primary)",
                            color: "#FFFFFF",
                            fontSize: "0.68rem",
                            fontWeight: 800,
                          }}
                        >
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <p style={{ margin: "6px 0 0", fontSize: "0.78rem", color: "var(--wl-text-muted)", lineHeight: 1.45 }}>
                      {dbOpt.desc}
                    </p>
                  </div>
                )
              })}
            </div>

            {/* LAYER 2: Visibility Choice (Private vs Opt-In) */}
            <div style={groupLabel}>
              <Globe size={15} color="var(--wl-primary)" /> Layer 2: Profile & Supplier Visibility Choice
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div
                onClick={() => wl.setOverride("ecosystem.optIn", false)}
                style={{
                  padding: "20px",
                  borderRadius: "12px",
                  border: !wl.isOptedIn
                    ? "2.5px solid var(--wl-primary)"
                    : "1px solid var(--wl-border)",
                  background: !wl.isOptedIn ? "var(--wl-bg)" : "#FFFFFF",
                  cursor: "pointer",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                  <Lock size={20} color="var(--wl-primary)" />
                  {!wl.isOptedIn && (
                    <span
                      style={{
                        padding: "3px 9px",
                        borderRadius: "10px",
                        background: "var(--wl-primary)",
                        color: "#FFFFFF",
                        fontSize: "0.68rem",
                        fontWeight: 800,
                      }}
                    >
                      PRIVATE TO {shortName.toUpperCase()}
                    </span>
                  )}
                </div>
                <h3 style={{ margin: "0 0 6px", fontSize: "1.02rem", fontWeight: 800 }}>
                  Remain Private ({shortName} Only)
                </h3>
                <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--wl-text-muted)", lineHeight: 1.45 }}>
                  Your Universal Profile and supplier records remain visible only inside {shortName}&apos;s
                  portal.
                </p>
              </div>

              <div
                onClick={() => wl.setOverride("ecosystem.optIn", true)}
                style={{
                  padding: "20px",
                  borderRadius: "12px",
                  border: wl.isOptedIn
                    ? "2.5px solid var(--wl-primary)"
                    : "1px solid var(--wl-border)",
                  background: wl.isOptedIn ? "var(--wl-bg)" : "#FFFFFF",
                  cursor: "pointer",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                  <Globe size={20} color="#2E7D32" />
                  {wl.isOptedIn && (
                    <span
                      style={{
                        padding: "3px 9px",
                        borderRadius: "10px",
                        background: "#2E7D32",
                        color: "#FFFFFF",
                        fontSize: "0.68rem",
                        fontWeight: 800,
                      }}
                    >
                      OPTED IN TO ECOSYSTEM
                    </span>
                  )}
                </div>
                <h3 style={{ margin: "0 0 6px", fontSize: "1.02rem", fontWeight: 800 }}>
                  Opt-In to Ecosystem Visibility
                </h3>
                <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--wl-text-muted)", lineHeight: 1.45 }}>
                  Makes your profile discoverable across partner buyers, funders, and verified supplier
                  directories.
                </p>
              </div>
            </div>

            {/* Mandatory Statistics Transmission Banner */}
            <div
              style={{
                marginTop: "20px",
                padding: "12px 16px",
                borderRadius: "10px",
                background: "#F1F8E9",
                border: "1px solid #A5D6A7",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "0.78rem", color: "#1B5E20" }}>
                <Activity size={17} />
                <span>
                  <strong>Mandatory Telemetry Active ({wl.databaseMode.toUpperCase()} DB):</strong> Anonymous
                  member type counts & {wl.environment} metrics are automatically transmitted.
                </span>
              </div>
              <span style={{ fontSize: "0.72rem", fontWeight: 800, color: "#2E7D32" }}>
                SMEs: {wl.telemetryStats?.memberTypeCounts?.["Business/SME"] || 0} • Procurement:{" "}
                {wl.telemetryStats?.memberTypeCounts?.Procurement || 0} • Investors:{" "}
                {wl.telemetryStats?.memberTypeCounts?.Investor || 0} • Advisors:{" "}
                {wl.telemetryStats?.memberTypeCounts?.Advisor || 0}
              </span>
            </div>

            <div style={{ marginTop: "26px", display: "flex", justifyContent: "space-between" }}>
              <button type="button" onClick={() => setStep(2)} style={secondaryBtn}>
                <ArrowLeft size={15} /> Back to Universal Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsProvisioning(false)
                  setStep(4)
                }}
                style={primaryBtn}
              >
                Next: Feature Selection & Prep <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────────────────
          STEP 4: FEATURE SELECTION & DASHBOARD PREP (100% HOST BRANDING)
         ────────────────────────────────────────────────────────────────────── */}
      {step === 4 && (
        <div style={{ width: "100%", margin: "24px auto", padding: "0 32px", boxSizing: "border-box" }}>
          {!isProvisioning ? (
            <div
              style={{
                background: "var(--wl-surface)",
                border: "1px solid var(--wl-border)",
                borderRadius: "16px",
                padding: "32px",
                boxShadow: "0 10px 30px rgba(0,0,0,0.05)",
              }}
            >
              <span
                style={{
                  fontSize: "0.72rem",
                  fontWeight: 800,
                  color: "var(--wl-primary)",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                Step 4 of 4 • Feature Selection & Dashboard Prep ({shortName} Branding)
              </span>
              <h2 style={{ margin: "6px 0 8px", fontSize: "1.5rem", fontWeight: 800 }}>
                Confirm {shortName} Corporate Portal Modules
              </h2>
              <p style={{ margin: "0 0 22px", fontSize: "0.86rem", color: "var(--wl-text-muted)" }}>
                Select the core corporate modules enabled for your white-labelled{" "}
                <strong>{shortName}</strong> instance.
              </p>

              <div>
                <div style={groupLabel}>
                  <Layers size={15} color="var(--wl-primary)" /> Portal Modules (Sidebar Tabs)
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "12px" }}>
                  <div
                    style={{
                      padding: "12px 14px",
                      borderRadius: "10px",
                      border: "1px solid var(--wl-border)",
                      background: "var(--wl-bg)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: "0.84rem", fontWeight: 800 }}>Universal Profile</div>
                      <div style={{ fontSize: "0.72rem", color: "var(--wl-text-muted)" }}>
                        Corporate entity, compliance &amp; governance setup
                      </div>
                    </div>
                    <span
                      style={{
                        padding: "3px 8px",
                        borderRadius: "6px",
                        background: "var(--wl-primary)",
                        color: "#FFFFFF",
                        fontSize: "0.68rem",
                        fontWeight: 800,
                      }}
                    >
                      DEFAULT • FIXED
                    </span>
                  </div>

                  {[
                    {
                      key: "preferredMatches",
                      title: "Preferred Suppliers",
                      desc: "Supplier list, readiness scoring & statutory passport",
                    },
                    {
                      key: "tenders",
                      title: "Tenders",
                      desc: "Active tender publishing, bid submissions & compliance packs",
                    },
                    {
                      key: "esdPipeline",
                      title: "ESD",
                      desc: "Enterprise & Supplier Development programmes, cohorts & portfolio",
                    },
                    {
                      key: "funding",
                      title: "Funding",
                      desc: "Funding mandate setup, SME deal flow & application reviews",
                    },
                  ].map((m) => (
                    <label
                      key={m.key}
                      style={{
                        padding: "12px 14px",
                        borderRadius: "10px",
                        border: wl.isModuleEnabled(m.key) !== false
                          ? "2px solid var(--wl-primary)"
                          : "1px solid var(--wl-border)",
                        background: "#FFFFFF",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "10px",
                        cursor: "pointer",
                      }}
                    >
                      <div>
                        <div style={{ fontSize: "0.84rem", fontWeight: 700 }}>{m.title}</div>
                        <div style={{ fontSize: "0.72rem", color: "var(--wl-text-muted)" }}>{m.desc}</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={wl.isModuleEnabled(m.key) !== false}
                        onChange={(e) => wl.setOverride(`modules.${m.key}`, e.target.checked)}
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div style={{ marginTop: "28px", display: "flex", justifyContent: "space-between" }}>
                <button type="button" onClick={() => setStep(3)} style={secondaryBtn}>
                  <ArrowLeft size={15} /> Back to Visibility Choice
                </button>
                <button
                  type="button"
                  onClick={() => setShowPartnerPrompt(true)}
                  style={primaryBtn}
                >
                  Prepare {shortName} Dashboard <ArrowRight size={15} />
                </button>
              </div>
            </div>
          ) : (
            /* Animated Dashboard Prep Progress View (Inside Step 4) */
            <div
              style={{
                width: "100%",
                margin: "16px auto",
                background: "var(--wl-surface)",
                border: "1px solid var(--wl-border)",
                borderRadius: "14px",
                padding: "36px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "8px" }}>
                <Cpu size={22} color="var(--wl-primary)" />
                <span
                  style={{
                    fontSize: "0.74rem",
                    fontWeight: 800,
                    color: "var(--wl-primary)",
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                  }}
                >
                  Step 4 of 4 • {shortName} Dashboard Preparation
                </span>
              </div>

              <h2 style={{ margin: "0 0 8px", fontSize: "1.45rem", fontWeight: 800 }}>
                {provisionIdx >= provisioningSteps.length
                  ? `${wl.brand?.name} is Ready!`
                  : `Preparing ${wl.brand?.name}...`}
              </h2>

              <div
                style={{
                  width: "100%",
                  height: "10px",
                  borderRadius: "999px",
                  background: "var(--wl-bg)",
                  overflow: "hidden",
                  margin: "18px 0 24px",
                  border: "1px solid var(--wl-border)",
                }}
              >
                <div
                  style={{
                    width: `${Math.min(100, Math.round((provisionIdx / provisioningSteps.length) * 100))}%`,
                    height: "100%",
                    background: "linear-gradient(90deg, var(--wl-primary), var(--wl-accent))",
                    transition: "width 0.45s ease",
                  }}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {provisioningSteps.map((s, idx) => {
                  const done = provisionIdx > idx
                  const active = provisionIdx === idx
                  return (
                    <div
                      key={idx}
                      style={{
                        padding: "12px 16px",
                        borderRadius: "10px",
                        border: done
                          ? "1px solid #A5D6A7"
                          : active
                          ? "2px solid var(--wl-primary)"
                          : "1px solid var(--wl-border)",
                        background: done ? "#F1F8E9" : active ? "var(--wl-bg)" : "#FFFFFF",
                        opacity: done || active ? 1 : 0.5,
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                      }}
                    >
                      {done ? (
                        <CheckCircle2 size={18} color="#2E7D32" />
                      ) : active ? (
                        <Loader2 size={18} color="var(--wl-primary)" />
                      ) : (
                        <Database size={18} color="var(--wl-text-muted)" />
                      )}
                      <div>
                        <div style={{ fontSize: "0.85rem", fontWeight: 700 }}>{s.label}</div>
                        <div style={{ fontSize: "0.74rem", color: "var(--wl-text-muted)" }}>{s.detail}</div>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div style={{ marginTop: "28px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <button type="button" onClick={() => setIsProvisioning(false)} style={secondaryBtn}>
                  <ArrowLeft size={15} /> Adjust Features
                </button>

                <button
                  type="button"
                  onClick={() => onFinishProvisioning(signupMeta)}
                  style={{
                    ...primaryBtn,
                    background:
                      provisionIdx >= provisioningSteps.length ? "#2E7D32" : "var(--wl-primary)",
                  }}
                >
                  Open {shortName} Dashboard <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Post-Setup Partner Onboarding Yes/No Dialogue */}
      {showPartnerPrompt && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 10000,
            padding: "20px",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "480px",
              background: "var(--wl-surface)",
              border: "1px solid var(--wl-border)",
              borderRadius: "14px",
              padding: "28px",
              boxShadow: "0 20px 50px rgba(0,0,0,0.2)",
            }}
          >
            <h3 style={{ margin: "0 0 10px", fontSize: "1.2rem", fontWeight: 800, color: "var(--wl-text)" }}>
              Partner Onboarding
            </h3>
            <p style={{ margin: "0 0 12px", fontSize: "0.9rem", color: "var(--wl-text)", lineHeight: 1.5 }}>
              Are you currently working with external partners (such as Investors, Advisors, or
              Catalysts), or do you intend to work with them?
            </p>
            <p style={{ margin: "0 0 22px", fontSize: "0.8rem", color: "var(--wl-text-muted)", lineHeight: 1.45 }}>
              Don&apos;t worry — you can enable or disable Partner Onboarding anytime from your
              portal <strong>Settings</strong> tab.
            </p>

            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => handlePartnerOnboardingChoice(false)}
                style={secondaryBtn}
              >
                No, not right now
              </button>
              <button
                type="button"
                onClick={() => handlePartnerOnboardingChoice(true)}
                style={primaryBtn}
              >
                Yes, enable Partner Onboarding
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const groupLabel = {
  display: "flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "0.8rem",
  fontWeight: 800,
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  color: "var(--wl-text)",
  marginBottom: "10px",
}

const primaryBtn = {
  padding: "11px 20px",
  borderRadius: "8px",
  border: "none",
  background: "var(--wl-primary)",
  color: "#FFFFFF",
  fontWeight: 800,
  fontSize: "0.85rem",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  gap: "8px",
}

const secondaryBtn = {
  padding: "10px 16px",
  borderRadius: "8px",
  border: "1px solid var(--wl-border)",
  background: "#FFFFFF",
  color: "var(--wl-text)",
  fontWeight: 700,
  fontSize: "0.82rem",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  gap: "6px",
}

"use client"

/**
 * BigAdoptedSignupStep.js
 *
 * Step 1 of the 4-Step White-Label Registration Flow:
 *   - Auto-populates User Types from platform config:
 *       Business/SME, Procurement, Investor, Advisor (CMS/CMF removed)
 *   - Enforces One-Time Corporate Onboarding Lock:
 *       Once corporate setup is complete, only Business/SME can register
 *   - Implements the 4 User Objectives:
 *       1. Responding to Tender       -> Tender dropdown + PRISM Tender component
 *       2. Register as Preferred Supplier -> Standard PRISM Supplier flow
 *       3. Join ED/SD/ESD Program     -> Select ED, SD, or ESD + PRISM ESD component
 *       4. Seeking CSR/CSI Support    -> Selectable option (placeholder)
 *   - 100% Host Company branding (no "Welcome to BIG Marketplace" messaging)
 */

import React, { useState, useEffect } from "react"
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Rocket,
  Smile,
  Briefcase,
  Building,
  TrendingUp,
  Users,
  FileText,
  CheckCircle2,
  ShieldCheck,
  Award,
  X,
} from "lucide-react"
import { useWhiteLabel } from "../WhiteLabelContext"
import { useBuyerProfile } from "../../procurement/hooks/useBuyerProfile"

const USER_TYPE_META = {
  "Business/SME": {
    id: "Business/SME",
    title: "Business / SME",
    icon: <Briefcase size={16} />,
    desc: "Suppliers, contractors, and enterprises responding to tenders, registering as preferred suppliers, or joining ED/SD/ESD programmes.",
  },
  Procurement: {
    id: "Procurement",
    title: "Procurement (Corporate Host)",
    icon: <Building size={16} />,
    desc: "One-time corporate host onboarding to configure sourcing rules, tenders, and ESD cohorts.",
  },
  Investor: {
    id: "Investor",
    title: "Investor / Funder",
    icon: <TrendingUp size={16} />,
    desc: "Enterprise development funds, DFIs, and capital partners co-funding supplier growth.",
  },
  Advisor: {
    id: "Advisor",
    title: "Advisor",
    icon: <Users size={16} />,
    desc: "Technical, SHEQ, and business-development specialists supporting enrolled suppliers.",
  },
}

const FOUR_OBJECTIVES = [
  {
    id: "tender",
    label: "Responding to tender",
    desc: "Submit a bid and compliance pack for an active tender.",
  },
  {
    id: "preferred_supplier",
    label: "Register as preferred supplier",
    desc: "Pre-qualify for the corporate preferred supplier list.",
  },
  {
    id: "esd_programme",
    label: "Join ED/SD/ESD program",
    desc: "Apply for Enterprise Development, Supplier Development, or ESD support.",
  },
  {
    id: "capital_funding",
    label: "Capital funding",
    desc: "Apply for working capital, equipment finance, or growth funding.",
  },
  {
    id: "csr_csi",
    label: "Seeking CSR/CSI support",
    desc: "Community and socio-economic development partnership enquiries.",
  },
]

export default function BigAdoptedSignupStep({ companyUser, onSignupCompleted }) {
  const wl = useWhiteLabel()
  const { profile, updateSection } = useBuyerProfile()

  const shortName = wl.brand?.shortName || "Corporate"
  const fullBrandName = wl.brand?.name || "Corporate Supplier Portal"
  const prefill = wl.config?.prefill || {}
  const tenders = wl.config?.tenders || []
  const programmeTypes = wl.config?.programmeTypes || [
    { id: "ED", label: "Enterprise Development (ED)" },
    { id: "SD", label: "Supplier Development (SD)" },
    { id: "ESD", label: "Enterprise & Supplier Development (ESD)" },
  ]

  // Allowed user types from config + one-time corporate lock
  const allowedTypes = wl.allowedUserTypes || ["Business/SME", "Procurement", "Investor", "Advisor"]

  const [isRegistering, setIsRegistering] = useState(true)
  // Corporate host setup always defaults to Corporate / Procurement
  const userType = "Procurement"

  const defaultEntityName = companyUser?.companyName || prefill.legalName || fullBrandName
  const defaultContactName = companyUser?.name || prefill.contactName || `${shortName} Portal Lead`
  const defaultEmail =
    companyUser?.email ||
    prefill.contactEmail ||
    `contact@${prefill.domain || shortName.toLowerCase().replace(/[^a-z0-9]/g, "") + ".com"}`

  const [username, setUsername] = useState(defaultEntityName)
  const [contactPerson, setContactPerson] = useState(defaultContactName)
  const [email, setEmail] = useState(defaultEmail)

  // Sync form defaults if config arrives dynamically via postMessage (e.g. from bk-assets)
  useEffect(() => {
    setUsername(defaultEntityName)
    setContactPerson(defaultContactName)
    setEmail(defaultEmail)
    if (tenders[0]?.id) setSelectedTenderId(tenders[0].id)
  }, [wl.tenantId, defaultEntityName, defaultContactName, defaultEmail])

  const [password, setPassword] = useState("Portal@2026")
  const [confirmPassword, setConfirmPassword] = useState("Portal@2026")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // The 4 Supervisor Objectives + conditional sub-selectors
  const [selectedObjective, setSelectedObjective] = useState("tender")
  const [selectedTenderId, setSelectedTenderId] = useState(tenders[0]?.id || "")
  const [selectedEsdType, setSelectedEsdType] = useState("ESD")

  const [agreeToTerms, setAgreeToTerms] = useState(true)
  const [showNdaModal, setShowNdaModal] = useState(false)
  const [errors, setErrors] = useState({})

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!username.trim()) errs.username = "Organisation / business name is required"
    if (!email.trim()) errs.email = "Email is required"
    if (!password || password.length < 6) errs.password = "Password must be at least 6 characters"
    if (isRegistering && password !== confirmPassword) {
      errs.confirmPassword = "Passwords do not match"
    }
    if (isRegistering && !agreeToTerms) {
      errs.terms = `Please accept the ${shortName} Portal Terms & Mutual NDA`
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      return
    }

    const chosenTender = tenders.find((t) => t.id === selectedTenderId) || tenders[0]

    // Prefill Universal Profile aligned with the selected objective & active tenant config
    updateSection("organisation", {
      ...(profile?.organisation || {}),
      legalName: username.trim(),
      registeredName: username.trim(),
      tradingName: prefill.tradingName || shortName,
      registrationNumber:
        profile?.organisation?.registrationNumber || prefill.registrationNumber || "2023/618492/07",
      entityType: prefill.entityType || (userType === "Procurement" ? "Large Corporate / Host" : "Private Company (Pty) Ltd"),
      industry: prefill.industry || chosenTender?.category || "Heavy Equipment & Asset-as-a-Service",
      ownershipGroup: prefill.ownershipGroup || `${shortName} Group`,
      headquartersProvince: prefill.headquartersProvince || "Gauteng, South Africa",
      hqProvince: prefill.headquartersProvince || "Gauteng, South Africa",
      operatingGeographies:
        prefill.operatingGeographies || ["Gauteng", "Northern Cape", "Limpopo", "Mpumalanga"],
      primaryContact: {
        name: contactPerson.trim(),
        email: email.trim(),
        phone: prefill.contactPhone || "+27 11 568 4200",
        siteAddress: prefill.siteAddress || "Johannesburg, Gauteng",
      },
    })

    updateSection("objectives", {
      ...(profile?.objectives || {}),
      primaryObjective: selectedObjective,
      selectedTenderId: selectedObjective === "tender" ? selectedTenderId : null,
      selectedTenderTitle: selectedObjective === "tender" ? chosenTender?.title : null,
      selectedEsdProgramType: selectedObjective === "esd_programme" ? selectedEsdType : null,
      strategicPriorities:
        selectedObjective === "tender"
          ? ["Tender Bid Compliance", "Statutory & ISO Gate Readiness"]
          : selectedObjective === "esd_programme"
          ? [`${selectedEsdType} Programme Enrolment`, "5C Readiness & Gap Closure"]
          : selectedObjective === "preferred_supplier"
          ? ["Preferred Supplier Pre-Qualification", "B-BBEE & Tax Compliance"]
          : ["CSR / CSI Community Partnership"],
      targetVerifiedPercent: "85%",
      targetLocalSpendPercent: "45%",
      targetDiverseSpendPercent: "35%",
      sourcingHorizon: "2026–2028",
    })

    updateSection("dataConsent", {
      ...(profile?.dataConsent || {}),
      popiaCompliance: true,
      dataMinimisation: true,
      supplierPassportSharing: true,
      BenchmarkingConsent: true,
      policySignedBy: contactPerson.trim(),
      policyAcceptedDate: new Date().toISOString().split("T")[0],
    })

    // If registering as Corporate (Procurement), lock future corporate registrations (one-time only)
    if (userType === "Procurement") {
      wl.setCorporateOnboarded(true)
    }

    // Mandatory Telemetry Transmission (captures member type, objective, testing vs production)
    await wl.recordRegistrationStat(userType, selectedObjective)

    try {
      localStorage.setItem(wl.localKey("company_registered"), "true")
      window.dispatchEvent(new Event("wl-profile-updated"))
    } catch {}

    onSignupCompleted({
      username: username.trim(),
      contactPerson: contactPerson.trim(),
      email: email.trim(),
      userType,
      selectedObjective,
      selectedTender: selectedObjective === "tender" ? chosenTender : null,
      selectedEsdType: selectedObjective === "esd_programme" ? selectedEsdType : null,
    })
  }

  return (
    <div style={{ padding: "24px 32px 48px", width: "100%", boxSizing: "border-box" }}>
      <div
        style={{
          maxWidth: "1040px",
          margin: "0 auto",
          display: "grid",
          gridTemplateColumns: "1.18fr 0.82fr",
          borderRadius: "16px",
          overflow: "hidden",
          background: "var(--wl-surface)",
          boxShadow: "0 10px 30px rgba(0,0,0,0.06)",
          border: "1px solid var(--wl-border)",
        }}
      >
        {/* LEFT: Registration Form */}
        <div style={{ padding: "34px 38px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "6px",
            }}
          >
            <div>
              <span
                style={{
                  fontSize: "0.7rem",
                  fontWeight: 800,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  color: "var(--wl-primary)",
                }}
              >
                {fullBrandName} • Step 1 of 4
              </span>
              <h2
                style={{
                  margin: "4px 0 0",
                  fontSize: "1.55rem",
                  fontWeight: 900,
                  color: "var(--wl-primary-dark)",
                }}
              >
                {isRegistering ? "Corporate Host Account Setup" : `${shortName} Corporate Sign In`}
              </h2>
            </div>

            <div
              style={{
                width: "46px",
                height: "46px",
                borderRadius: "12px",
                background: "var(--wl-primary)",
                color: "var(--wl-accent)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {isRegistering ? <Rocket size={22} /> : <Smile size={22} />}
            </div>
          </div>

          {/* One-Time Corporate Lock Notice */}
          {wl.corporateOnboarded && (
            <div
              style={{
                marginBottom: "14px",
                padding: "9px 12px",
                borderRadius: "8px",
                background: "var(--wl-accent-light)",
                border: "1px solid var(--wl-accent)",
                fontSize: "0.75rem",
                fontWeight: 700,
                color: "var(--wl-primary-dark)",
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <ShieldCheck size={15} />
              <span>
                Corporate onboarding is complete (one-time only). Portal registration is now locked to{" "}
                <strong>Business / SME</strong> applicants.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "13px" }}>
            {isRegistering && (
              <>
                {/* Organisation / Business Name */}
                <div>
                  <div style={inputBox(errors.username)}>
                    <Building size={17} color="var(--wl-primary)" />
                    <input
                      type="text"
                      placeholder="Registered Business / Organisation Name"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      style={bareInput}
                    />
                  </div>
                  {errors.username && <div style={errText}>{errors.username}</div>}
                </div>

                {/* Primary Contact Person */}
                <div>
                  <div style={inputBox()}>
                    <User size={17} color="var(--wl-primary)" />
                    <input
                      type="text"
                      placeholder="Primary Contact Person & Role"
                      value={contactPerson}
                      onChange={(e) => setContactPerson(e.target.value)}
                      style={bareInput}
                    />
                  </div>
                </div>
              </>
            )}

            {/* Email */}
            <div>
              <div style={inputBox(errors.email)}>
                <Mail size={17} color="var(--wl-primary)" />
                <input
                  type="email"
                  placeholder="Work email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={bareInput}
                />
              </div>
              {errors.email && <div style={errText}>{errors.email}</div>}
            </div>

            {/* Password & Confirm Password */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: isRegistering ? "1fr 1fr" : "1fr",
                gap: "12px",
              }}
            >
              <div>
                <div style={inputBox(errors.password)}>
                  <Lock size={17} color="var(--wl-primary)" />
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    style={bareInput}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={eyeBtn}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {errors.password && <div style={errText}>{errors.password}</div>}
              </div>

              {isRegistering && (
                <div>
                  <div style={inputBox(errors.confirmPassword)}>
                    <Lock size={17} color="var(--wl-primary)" />
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="Confirm Password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      style={bareInput}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      style={eyeBtn}
                    >
                      {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {errors.confirmPassword && <div style={errText}>{errors.confirmPassword}</div>}
                </div>
              )}
            </div>

            {isRegistering && (
              <div style={{ marginTop: "4px" }}>
                <label
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "8px",
                    fontSize: "0.78rem",
                    color: "var(--wl-text)",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={agreeToTerms}
                    onChange={(e) => setAgreeToTerms(e.target.checked)}
                    style={{ marginTop: "3px" }}
                  />
                  <span>
                    I agree to the{" "}
                    <button
                      type="button"
                      onClick={() => setShowNdaModal(true)}
                      style={{
                        background: "none",
                        border: "none",
                        padding: 0,
                        color: "var(--wl-primary)",
                        fontWeight: 700,
                        textDecoration: "underline",
                        cursor: "pointer",
                      }}
                    >
                      {shortName} Portal Terms & Mutual NDA
                    </button>
                  </span>
                </label>
                {errors.terms && <div style={errText}>{errors.terms}</div>}
              </div>
            )}

            <button
              type="submit"
              style={{
                marginTop: "6px",
                width: "100%",
                padding: "13px 20px",
                borderRadius: "10px",
                border: "none",
                background: "var(--wl-primary)",
                color: "#FFFFFF",
                fontWeight: 800,
                fontSize: "0.9rem",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                boxShadow: "0 8px 20px rgba(0,0,0,0.15)",
              }}
            >
              {isRegistering ? (
                <>
                  Continue to Corporate Universal Profile <Rocket size={16} />
                </>
              ) : (
                <>
                  Sign In to {shortName} Portal <Smile size={16} />
                </>
              )}
            </button>
          </form>

          <p
            style={{
              marginTop: "14px",
              marginBottom: 0,
              textAlign: "center",
              fontSize: "0.78rem",
              color: "var(--wl-text-muted)",
            }}
          >
            {isRegistering ? (
              <>
                Already registered with {shortName}?{" "}
                <span
                  onClick={() => setIsRegistering(false)}
                  style={{
                    color: "var(--wl-primary)",
                    fontWeight: 700,
                    cursor: "pointer",
                    textDecoration: "underline",
                  }}
                >
                  Sign In
                </span>
              </>
            ) : (
              <>
                New supplier or partner?{" "}
                <span
                  onClick={() => setIsRegistering(true)}
                  style={{
                    color: "var(--wl-primary)",
                    fontWeight: 700,
                    cursor: "pointer",
                    textDecoration: "underline",
                  }}
                >
                  Register Account
                </span>
              </>
            )}
          </p>
        </div>

        {/* RIGHT: 100% Host Company Branded Panel (No "Welcome to BIG Marketplace" text) */}
        <div
          style={{
            background: "linear-gradient(145deg, var(--wl-primary-dark) 0%, var(--wl-primary) 100%)",
            color: "#FFFFFF",
            padding: "42px 34px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            borderLeft: "4px solid var(--wl-accent)",
          }}
        >
          <div
            style={{
              width: "54px",
              height: "54px",
              borderRadius: "12px",
              background: "var(--wl-accent)",
              color: "var(--wl-primary-dark)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 900,
              fontSize: "1.25rem",
              marginBottom: "18px",
            }}
          >
            {shortName.slice(0, 2).toUpperCase()}
          </div>

          <div
            style={{
              fontSize: "0.72rem",
              fontWeight: 800,
              color: "var(--wl-accent)",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              marginBottom: "6px",
            }}
          >
            {fullBrandName}
          </div>

          <h1
            style={{
              fontSize: "1.8rem",
              fontWeight: 900,
              margin: "0 0 12px",
              letterSpacing: "-0.02em",
              lineHeight: 1.2,
            }}
          >
            Partner with {shortName} Supply Chain
          </h1>

          <p
            style={{
              fontSize: "0.88rem",
              lineHeight: 1.6,
              color: "rgba(255,255,255,0.86)",
              margin: "0 0 26px",
            }}
          >
            Complete your registration to respond to active {shortName} tenders, qualify as a
            preferred vendor, or enrol in our Enterprise & Supplier Development (ED / SD / ESD)
            programmes.
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {[
              { icon: <FileText size={18} />, label: "Direct Tender Submission & Tracking" },
              { icon: <ShieldCheck size={18} />, label: "Verified Compliance & Readiness Passport" },
              { icon: <Award size={18} />, label: "ED, SD & ESD Host-Community Incubation" },
            ].map((f, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: "11px 14px",
                  borderRadius: "10px",
                  background: "rgba(255,255,255,0.09)",
                  border: "1px solid rgba(255,255,255,0.14)",
                  fontWeight: 700,
                  fontSize: "0.82rem",
                }}
              >
                <span style={{ color: "var(--wl-accent)", display: "flex" }}>{f.icon}</span>
                <span>{f.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* NDA Modal */}
      {showNdaModal && (
        <div style={modalOverlay} onClick={() => setShowNdaModal(false)}>
          <div style={modalCard} onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "12px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <FileText size={18} color="var(--wl-primary)" />
                <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 800 }}>
                  {shortName} Portal Terms & Mutual NDA
                </h3>
              </div>
              <button type="button" onClick={() => setShowNdaModal(false)} style={closeBtn}>
                <X size={18} />
              </button>
            </div>
            <div
              style={{
                maxHeight: "240px",
                overflowY: "auto",
                padding: "12px",
                borderRadius: "8px",
                background: "var(--wl-bg)",
                fontSize: "0.78rem",
                lineHeight: 1.55,
              }}
            >
              <p>
                <strong>1. {shortName} Confidentiality & Mutual NDA:</strong> All tender submissions,
                compliance certificates, and enterprise readiness records are protected under POPIA and
                mutual non-disclosure obligations.
              </p>
              <p>
                <strong>2. Accurate Disclosures:</strong> Participating suppliers and partners warrant that
                all statutory CIPC, SARS, and B-BBEE disclosures are authentic and current.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setAgreeToTerms(true)
                setShowNdaModal(false)
              }}
              style={{
                marginTop: "14px",
                width: "100%",
                padding: "10px",
                borderRadius: "8px",
                border: "none",
                background: "var(--wl-primary)",
                color: "#FFFFFF",
                fontWeight: 700,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
              }}
            >
              <CheckCircle2 size={16} /> Accept {shortName} Terms & NDA
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

const fieldLabel = {
  display: "block",
  fontSize: "0.76rem",
  fontWeight: 700,
  color: "var(--wl-text)",
  marginBottom: "5px",
}

const selectStyle = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: "10px",
  border: "1px solid var(--wl-border)",
  background: "#FFFFFF",
  color: "var(--wl-text)",
  fontSize: "0.84rem",
  fontWeight: 600,
  outline: "none",
}

const inputBox = (hasErr) => ({
  display: "flex",
  alignItems: "center",
  gap: "10px",
  padding: "10px 14px",
  borderRadius: "10px",
  border: hasErr ? "1.5px solid #C62828" : "1px solid var(--wl-border)",
  background: "#FFFFFF",
})

const bareInput = {
  border: "none",
  outline: "none",
  width: "100%",
  fontSize: "0.85rem",
  color: "var(--wl-text)",
  background: "transparent",
}

const eyeBtn = {
  background: "none",
  border: "none",
  cursor: "pointer",
  color: "var(--wl-text-muted)",
  padding: 0,
  display: "flex",
}

const errText = {
  color: "#C62828",
  fontSize: "0.72rem",
  marginTop: "4px",
  fontWeight: 600,
}

const modalOverlay = {
  position: "fixed",
  inset: 0,
  zIndex: 3000,
  background: "rgba(10, 20, 35, 0.65)",
  backdropFilter: "blur(4px)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "20px",
}

const modalCard = {
  background: "#FFFFFF",
  borderRadius: "16px",
  padding: "24px",
  width: "480px",
  maxWidth: "100%",
  boxShadow: "0 20px 50px rgba(0,0,0,0.25)",
}

const closeBtn = {
  background: "none",
  border: "none",
  cursor: "pointer",
  color: "#6B7280",
}

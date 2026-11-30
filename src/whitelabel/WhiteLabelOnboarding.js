"use client"

/**
 * WhiteLabelOnboarding.js
 *
 * Enforces the mandatory Core Onboarding Gate:
 *   Step 1: Company / Tenant Account Registration (replicates BIG Marketplace signup)
 *   Step 2: Universal Profile Construction (must reach 100% before downstream tabs unlock)
 */

import React, { useState } from "react"
import { Building2, ShieldCheck, CheckCircle2, Sparkles, ArrowRight, Lock } from "lucide-react"
import { useWhiteLabel } from "./WhiteLabelContext"
import { useBuyerProfile } from "../procurement/hooks/useBuyerProfile"
import BuyerUniversalProfile from "../procurement/UniversalProfile/BuyerUniversalProfile"

export default function WhiteLabelOnboarding({ onCompleted }) {
  const wl = useWhiteLabel()
  const { profile, stateInfo, seedCompleteProfile, updateSection, saving } = useBuyerProfile()

  const registeredKey = wl.localKey("company_registered")
  const [isRegistered, setIsRegistered] = useState(() => {
    try {
      return (
        localStorage.getItem(registeredKey) === "true" ||
        Boolean(profile?.organisation?.registeredName)
      )
    } catch {
      return false
    }
  })

  const [signupForm, setSignupForm] = useState({
    companyName: wl.brand?.name || "Sibanye-Stillwater Mining (Pty) Ltd",
    tradingName: wl.brand?.shortName || "Sibanye-Stillwater",
    registrationNumber: "2014/243852/07",
    contactName: "Thabo Mokoena (VP: Supply Chain & ESD)",
    contactEmail: "thabo.mokoena@sibanyestillwater.com",
    industry: "Mining & Metals",
    agreedToTerms: true,
  })

  const handleSignupSubmit = (e) => {
    e.preventDefault()
    updateSection("organisation", {
      ...(profile?.organisation || {}),
      registeredName: signupForm.companyName,
      tradingName: signupForm.tradingName,
      registrationNumber: signupForm.registrationNumber,
      industry: signupForm.industry,
      operatingGeographies: ["Gauteng", "North West", "Free State"],
      primaryContact: {
        name: signupForm.contactName,
        email: signupForm.contactEmail,
        phone: "+27 11 278 9600",
      },
    })
    try {
      localStorage.setItem(registeredKey, "true")
      window.dispatchEvent(new Event("wl-profile-updated"))
    } catch {}
    setIsRegistered(true)
  }

  const handleOneClickComplete = async () => {
    try {
      localStorage.setItem(registeredKey, "true")
    } catch {}
    setIsRegistered(true)
    await seedCompleteProfile()
    window.dispatchEvent(new Event("wl-profile-updated"))
    if (onCompleted) onCompleted()
  }

  const pct = stateInfo?.completionPercentage || 0
  const requiredPct = wl.config?.core?.requireProfileCompletion ?? 100

  // Step 1: Mandatory Company Registration (replicates BIG Marketplace onboarding)
  if (!isRegistered) {
    return (
      <div
        style={{
          maxWidth: "680px",
          margin: "32px auto",
          background: "var(--wl-surface)",
          border: "1px solid var(--wl-border)",
          borderRadius: "12px",
          boxShadow: "0 10px 30px rgba(0,0,0,0.06)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: "24px 28px",
            background: "var(--wl-primary)",
            color: "#FFFFFF",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
            <Building2 size={22} color="var(--wl-accent)" />
            <span
              style={{
                fontSize: "0.72rem",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: "var(--wl-accent)",
              }}
            >
              Mandatory Core Onboarding • Step 1 of 2
            </span>
          </div>
          <h2 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 700 }}>
            Initialize Corporate Universal Profile
          </h2>
          <p style={{ margin: "6px 0 0", fontSize: "0.85rem", opacity: 0.88 }}>
            Every white-labelled deployment begins by registering the host organisation to construct a
            standardized Universal Profile.
          </p>
        </div>

        <form onSubmit={handleSignupSubmit} style={{ padding: "24px 28px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
            <div>
              <label style={labelStyle}>Registered Company Name *</label>
              <input
                type="text"
                required
                value={signupForm.companyName}
                onChange={(e) => setSignupForm({ ...signupForm, companyName: e.target.value })}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Trading / Brand Name *</label>
              <input
                type="text"
                required
                value={signupForm.tradingName}
                onChange={(e) => setSignupForm({ ...signupForm, tradingName: e.target.value })}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>CIPC Registration Number *</label>
              <input
                type="text"
                required
                value={signupForm.registrationNumber}
                onChange={(e) => setSignupForm({ ...signupForm, registrationNumber: e.target.value })}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Primary Industry Sector *</label>
              <select
                value={signupForm.industry}
                onChange={(e) => setSignupForm({ ...signupForm, industry: e.target.value })}
                style={inputStyle}
              >
                <option value="Mining & Metals">Mining & Metals</option>
                <option value="Energy, Oil & Utilities">Energy, Oil & Utilities</option>
                <option value="Manufacturing & Industrial">Manufacturing & Industrial</option>
                <option value="Financial Services & Banking">Financial Services & Banking</option>
                <option value="Telecommunications & Technology">Telecommunications & Technology</option>
              </select>
            </div>

            <div>
              <label style={labelStyle}>Designated Procurement Lead *</label>
              <input
                type="text"
                required
                value={signupForm.contactName}
                onChange={(e) => setSignupForm({ ...signupForm, contactName: e.target.value })}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Corporate Email Address *</label>
              <input
                type="email"
                required
                value={signupForm.contactEmail}
                onChange={(e) => setSignupForm({ ...signupForm, contactEmail: e.target.value })}
                style={inputStyle}
              />
            </div>
          </div>

          <div
            style={{
              marginTop: "20px",
              padding: "12px 14px",
              borderRadius: "8px",
              background: "var(--wl-bg)",
              border: "1px solid var(--wl-border)",
              display: "flex",
              alignItems: "center",
              gap: "10px",
              fontSize: "0.8rem",
              color: "var(--wl-text-muted)",
            }}
          >
            <ShieldCheck size={18} color="var(--wl-primary)" />
            <span>
              This constructs a BIG-compatible <strong>Universal Profile</strong> in your isolated tenant
              storage (<code>whitelabel_tenants/{wl.tenantId}</code>), enabling zero-migration opt-in later.
            </span>
          </div>

          <div
            style={{
              marginTop: "22px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              onClick={handleOneClickComplete}
              disabled={saving}
              style={{
                padding: "10px 16px",
                borderRadius: "8px",
                border: "1px solid var(--wl-accent)",
                background: "var(--wl-accent-light)",
                color: "var(--wl-primary-dark)",
                fontWeight: 700,
                fontSize: "0.8rem",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <Sparkles size={15} /> Instant Demo: Auto-Fill 100% Universal Profile
            </button>

            <button
              type="submit"
              style={{
                padding: "10px 22px",
                borderRadius: "8px",
                border: "none",
                background: "var(--wl-primary)",
                color: "#FFFFFF",
                fontWeight: 700,
                fontSize: "0.85rem",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              Continue to Universal Profile <ArrowRight size={15} />
            </button>
          </div>
        </form>
      </div>
    )
  }

  // Step 2: Universal Profile Builder (shows mandatory unlock banner if < requiredPct)
  return (
    <div>
      {pct < requiredPct && (
        <div
          style={{
            margin: "16px 32px 0",
            padding: "14px 20px",
            borderRadius: "10px",
            background: "var(--wl-primary)",
            color: "#FFFFFF",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "16px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <Lock size={18} color="var(--wl-accent)" />
            <div>
              <div style={{ fontSize: "0.88rem", fontWeight: 700 }}>
                Mandatory Onboarding Gate: Complete Universal Profile ({pct}% / {requiredPct}%)
              </div>
              <div style={{ fontSize: "0.76rem", opacity: 0.85 }}>
                Downstream modules (Preferred Suppliers, ESD Pipeline) unlock automatically once your
                Universal Profile reaches {requiredPct}%.
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOneClickComplete}
            disabled={saving}
            style={{
              padding: "8px 14px",
              borderRadius: "6px",
              border: "none",
              background: "var(--wl-accent)",
              color: "var(--wl-primary-dark)",
              fontWeight: 700,
              fontSize: "0.78rem",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <Sparkles size={14} /> Complete Profile Instantly (100%)
          </button>
        </div>
      )}

      {pct >= requiredPct && (
        <div
          style={{
            margin: "16px 32px 0",
            padding: "10px 18px",
            borderRadius: "8px",
            background: "#E8F5E9",
            border: "1px solid #A5D6A7",
            color: "#1B5E20",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: "0.82rem",
            fontWeight: 600,
          }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <CheckCircle2 size={16} /> Universal Profile 100% Complete — All configured white-label modules
            are unlocked.
          </span>
        </div>
      )}

      <BuyerUniversalProfile />
    </div>
  )
}

const labelStyle = {
  display: "block",
  fontSize: "0.75rem",
  fontWeight: 700,
  color: "var(--wl-text)",
  marginBottom: "6px",
}

const inputStyle = {
  width: "100%",
  padding: "9px 12px",
  borderRadius: "6px",
  border: "1px solid var(--wl-border)",
  fontSize: "0.85rem",
  color: "var(--wl-text)",
  background: "#FFFFFF",
  boxSizing: "border-box",
}


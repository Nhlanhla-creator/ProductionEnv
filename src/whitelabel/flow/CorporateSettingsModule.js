"use client"

import React, { useState } from "react"
import {
  Sliders,
  Layers,
  Database,
  Palette,
  RotateCcw,
  CheckCircle2,
  Globe,
  Lock,
} from "lucide-react"
import { useWhiteLabel } from "../WhiteLabelContext"

const MODULE_ITEMS = [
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
  {
    key: "partnerOnboarding",
    title: "Partner Onboarding",
    desc: "Invite and manage external Investors, Advisors, and Catalysts",
  },
]

export default function CorporateSettingsModule() {
  const wl = useWhiteLabel()
  const shortName = wl.brand?.shortName || wl.brand?.name || "Corporate"

  const [brandName, setBrandName] = useState(wl.brand?.name || "")
  const [brandShortName, setBrandShortName] = useState(wl.brand?.shortName || "")
  const [brandTagline, setBrandTagline] = useState(wl.brand?.tagline || "")
  const [primaryColor, setPrimaryColor] = useState(wl.theme?.primary || "#1A2530")
  const [accentColor, setAccentColor] = useState(wl.theme?.accent || "#FFB92D")
  const [savedNotice, setSavedNotice] = useState("")

  const flashSaved = (msg = "Settings saved.") => {
    setSavedNotice(msg)
    setTimeout(() => setSavedNotice(""), 2500)
  }

  const handleSaveBrand = (e) => {
    e.preventDefault()
    wl.setOverride("brand.name", brandName)
    wl.setOverride("brand.shortName", brandShortName)
    wl.setOverride("brand.tagline", brandTagline)
    wl.setOverride("brand.theme.primary", primaryColor)
    wl.setOverride("brand.theme.accent", accentColor)
    flashSaved("Branding updated.")
  }

  const handleResetAll = () => {
    wl.resetOverrides?.()
    flashSaved("Configuration reset to defaults.")
  }

  return (
    <div style={{ padding: "28px 32px", color: "var(--wl-text)", width: "100%", boxSizing: "border-box" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "12px",
          marginBottom: "24px",
        }}
      >
        <div>
          <span
            style={{
              fontSize: "0.72rem",
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              color: "var(--wl-primary)",
            }}
          >
            {shortName} White-Label Configuration
          </span>
          <h2 style={{ margin: "4px 0 6px", fontSize: "1.5rem", fontWeight: 800 }}>
            Portal Settings
          </h2>
          <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--wl-text-muted)" }}>
            Enable or disable portal modules, manage Partner Onboarding, and adjust white-label settings anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={handleResetAll}
          style={{
            padding: "9px 14px",
            borderRadius: "8px",
            border: "1px solid var(--wl-border)",
            background: "var(--wl-surface)",
            color: "var(--wl-text)",
            fontSize: "0.82rem",
            fontWeight: 600,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
          }}
        >
          <RotateCcw size={14} /> Reset Defaults
        </button>
      </div>

      {savedNotice && (
        <div
          style={{
            marginBottom: "18px",
            padding: "11px 16px",
            borderRadius: "10px",
            background: "#ECFDF5",
            border: "1px solid #A7F3D0",
            color: "#065F46",
            fontSize: "0.84rem",
            fontWeight: 600,
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <CheckCircle2 size={15} /> {savedNotice}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1.2fr 0.8fr", gap: "20px", alignItems: "start" }}>
        {/* Left: Active Modules */}
        <div style={cardStyle}>
          <div style={sectionHeaderStyle}>
            <Layers size={16} color="var(--wl-primary)" /> Active Portal Modules
          </div>
          <p style={{ margin: "0 0 16px", fontSize: "0.82rem", color: "var(--wl-text-muted)" }}>
            Toggle which modules appear in your corporate sidebar. Changes apply immediately.
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {MODULE_ITEMS.map((m) => {
              const enabled = wl.isModuleEnabled(m.key) !== false
              return (
                <label
                  key={m.key}
                  style={{
                    padding: "13px 16px",
                    borderRadius: "10px",
                    border: "1px solid var(--wl-border)",
                    background: enabled ? "var(--wl-bg)" : "var(--wl-surface)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                    cursor: "pointer",
                  }}
                >
                  <div>
                    <div style={{ fontSize: "0.88rem", fontWeight: 700, color: "var(--wl-text)" }}>
                      {m.title}
                    </div>
                    <div style={{ fontSize: "0.76rem", color: "var(--wl-text-muted)", marginTop: "2px" }}>
                      {m.desc}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => {
                      wl.setOverride(`modules.${m.key}`, e.target.checked)
                      flashSaved(`${m.title} ${e.target.checked ? "enabled" : "disabled"}.`)
                    }}
                    style={{ width: "17px", height: "17px", accentColor: "var(--wl-primary)", cursor: "pointer" }}
                  />
                </label>
              )
            })}
          </div>
        </div>

        {/* Right: Data/Visibility + Branding */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={cardStyle}>
            <div style={sectionHeaderStyle}>
              <Database size={16} color="var(--wl-primary)" /> Data &amp; Visibility
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div>
                <label style={labelStyle}>Database Isolation Mode</label>
                <select
                  value={wl.databaseMode}
                  onChange={(e) => {
                    wl.setOverride("database.mode", e.target.value)
                    flashSaved("Database mode updated.")
                  }}
                  style={inputStyle}
                >
                  <option value="dedicated">Dedicated Tenant Database (Isolated)</option>
                  <option value="shared">Shared Ecosystem Database</option>
                </select>
              </div>

              <div>
                <label style={labelStyle}>Supplier Visibility</label>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => {
                      wl.setOverride("ecosystem.optIn", false)
                      flashSaved("Visibility set to Private.")
                    }}
                    style={{
                      flex: 1,
                      padding: "9px 12px",
                      borderRadius: "8px",
                      border: "1px solid var(--wl-border)",
                      background: !wl.isOptedIn ? "var(--wl-primary)" : "#FFFFFF",
                      color: !wl.isOptedIn ? "#FFFFFF" : "var(--wl-text)",
                      fontWeight: 700,
                      fontSize: "0.8rem",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "6px",
                    }}
                  >
                    <Lock size={14} /> Private
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      wl.setOverride("ecosystem.optIn", true)
                      flashSaved("Visibility set to Ecosystem Opt-In.")
                    }}
                    style={{
                      flex: 1,
                      padding: "9px 12px",
                      borderRadius: "8px",
                      border: "1px solid var(--wl-border)",
                      background: wl.isOptedIn ? "var(--wl-primary)" : "#FFFFFF",
                      color: wl.isOptedIn ? "#FFFFFF" : "var(--wl-text)",
                      fontWeight: 700,
                      fontSize: "0.8rem",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "6px",
                    }}
                  >
                    <Globe size={14} /> Ecosystem Opt-In
                  </button>
                </div>
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveBrand} style={cardStyle}>
            <div style={sectionHeaderStyle}>
              <Palette size={16} color="var(--wl-primary)" /> Brand &amp; Appearance
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div>
                <label style={labelStyle}>Portal Name</label>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Short Name</label>
                <input
                  type="text"
                  value={brandShortName}
                  onChange={(e) => setBrandShortName(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Tagline</label>
                <input
                  type="text"
                  value={brandTagline}
                  onChange={(e) => setBrandTagline(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={labelStyle}>Primary Color</label>
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    style={{ ...inputStyle, height: "40px", padding: "4px" }}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Accent Color</label>
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    style={{ ...inputStyle, height: "40px", padding: "4px" }}
                  />
                </div>
              </div>

              <button
                type="submit"
                style={{
                  marginTop: "4px",
                  padding: "10px 16px",
                  borderRadius: "8px",
                  border: "none",
                  background: "var(--wl-primary)",
                  color: "#FFFFFF",
                  fontWeight: 700,
                  fontSize: "0.84rem",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                }}
              >
                <Sliders size={14} /> Save Brand Settings
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

const cardStyle = {
  background: "var(--wl-surface)",
  border: "1px solid var(--wl-border)",
  borderRadius: "12px",
  padding: "22px 24px",
}

const sectionHeaderStyle = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "0.96rem",
  fontWeight: 800,
  marginBottom: "14px",
  color: "var(--wl-text)",
}

const labelStyle = {
  display: "block",
  fontSize: "0.76rem",
  fontWeight: 700,
  marginBottom: "5px",
  color: "var(--wl-text)",
}

const inputStyle = {
  width: "100%",
  padding: "9px 12px",
  borderRadius: "8px",
  border: "1px solid var(--wl-border)",
  background: "#FFFFFF",
  color: "var(--wl-text)",
  fontSize: "0.84rem",
  boxSizing: "border-box",
}

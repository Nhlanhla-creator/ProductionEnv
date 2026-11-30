"use client"

/**
 * SupervisorControlBar.js
 *
 * Floating live configurator on localhost:3001 for demonstrating the
 * supervisor's white-labelling requirements in real time:
 *   - Brand/Theme presets (Sibanye Navy, Sasol Teal, Exxaro Forest)
 *   - One-Time Corporate Onboarding Lock (switches registration to Business/SME only)
 *   - Two-Layer System: Database Mode (Dedicated DB vs Shared DB) + Visibility Opt-In
 *   - Mandatory Ecosystem Telemetry readout (Member Type Counts + Testing vs Production metrics)
 *   - Sidebar Module & Inner Widget toggles
 *   - 1-Click Wipe Demo Data
 */

import React, { useState } from "react"
import {
  Sliders,
  ChevronDown,
  ChevronUp,
  Globe,
  Trash2,
  RotateCcw,
  Palette,
  Layers,
  Puzzle,
  Database,
  Activity,
  ShieldCheck,
} from "lucide-react"
import { useWhiteLabel } from "./WhiteLabelContext"

const THEME_PRESETS = [
  {
    id: "sibanye",
    label: "Sibanye (Navy & Gold)",
    name: "Sibanye Industrial Supplier Portal",
    shortName: "Sibanye",
    theme: {
      primary: "#1F3A5F",
      primaryDark: "#14263F",
      accent: "#C9A227",
      accentLight: "#F2E6B8",
      background: "#F5F7FA",
    },
  },
  {
    id: "sasol",
    label: "Sasol (Teal & Slate)",
    name: "Sasol Energy ESD & Supply Portal",
    shortName: "Sasol",
    theme: {
      primary: "#005A70",
      primaryDark: "#003B4A",
      accent: "#00A3E0",
      accentLight: "#E0F4FC",
      background: "#F3F8FA",
    },
  },
  {
    id: "exxaro",
    label: "Exxaro (Forest & Lime)",
    name: "Exxaro Green Sourcing Hub",
    shortName: "Exxaro",
    theme: {
      primary: "#1E4620",
      primaryDark: "#122B13",
      accent: "#7CB342",
      accentLight: "#E8F5E9",
      background: "#F4F7F4",
    },
  },
  {
    id: "big",
    label: "Warm Earth Theme",
    name: "Corporate Supplier Portal",
    shortName: "Corporate",
    theme: {
      primary: "#4A352F",
      primaryDark: "#32231F",
      accent: "#A67C52",
      accentLight: "#F3EBE0",
      background: "#FAF7F2",
    },
  },
]

export default function SupervisorControlBar({ onDataWiped }) {
  const wl = useWhiteLabel()
  const [open, setOpen] = useState(false)
  const [wiping, setWiping] = useState(false)
  const [statusMsg, setStatusMsg] = useState("")

  if (!wl?.isWhiteLabel) return null

  const applyPreset = (preset) => {
    wl.setOverride("brand.name", preset.name)
    wl.setOverride("brand.shortName", preset.shortName)
    Object.entries(preset.theme).forEach(([k, v]) => {
      wl.setOverride(`brand.theme.${k}`, v)
    })
  }

  const handleWipe = async () => {
    if (
      !window.confirm(
        `Wipe all Firebase & local demo data under whitelabel_tenants/${wl.tenantId}? Production collections will not be touched.`
      )
    ) {
      return
    }
    setWiping(true)
    setStatusMsg("")
    try {
      const count = await wl.wipeDemoData()
      window.dispatchEvent(new Event("wl-profile-updated"))
      setStatusMsg(`Wiped ${count} Firestore doc(s) + local draft cache.`)
      if (onDataWiped) onDataWiped()
    } catch (err) {
      setStatusMsg(`Wipe error: ${err?.message || err}`)
    } finally {
      setWiping(false)
    }
  }

  const modulesList = [
    { key: "tenders", label: "PRISM Tenders Tab" },
    { key: "preferredMatches", label: "Preferred Suppliers Tab" },
    { key: "esdPipeline", label: "ED / SD / ESD Programs Tab" },
    { key: "governanceCalendar", label: "Governance Calendar Tab" },
    { key: "integratedActions", label: "Integrated Actions Tab" },
    { key: "messages", label: "Team Messages Tab" },
  ]

  const widgetsList = [
    { key: "rfiButton", label: "RFI Button (in Matching Table)" },
    { key: "inspectButton", label: "Inspect Button (in Matching Table)" },
    { key: "aiDataGenerator", label: "AI Data Generator (Micro-Widget)" },
  ]

  const counts = wl.telemetryStats?.memberTypeCounts || {}
  const envMetrics = wl.telemetryStats?.environmentMetrics?.[wl.environment] || {
    registrations: 0,
    activeProfiles: 0,
    optInCount: 0,
  }

  return (
    <div
      style={{
        position: "fixed",
        right: "20px",
        bottom: "20px",
        zIndex: 9999,
        width: open ? "375px" : "auto",
        background: "#141E2B",
        color: "#FFFFFF",
        borderRadius: "12px",
        boxShadow: "0 16px 40px rgba(0,0,0,0.35)",
        border: "1px solid rgba(255,255,255,0.14)",
        fontFamily: "'Inter', sans-serif",
        overflow: "hidden",
      }}
    >
      <button
        type="button"
        onClick={() => setOpen(!open)}
        style={{
          width: "100%",
          padding: "10px 14px",
          background: "linear-gradient(90deg, #1F3A5F, #2B4C7E)",
          color: "#FFFFFF",
          border: "none",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "10px",
          cursor: "pointer",
          fontSize: "0.78rem",
          fontWeight: 700,
        }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Sliders size={14} color="#C9A227" />
          White-Label Live Config ({wl.tenantId})
        </span>
        {open ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
      </button>

      {open && (
        <div style={{ padding: "14px", maxHeight: "78vh", overflowY: "auto", fontSize: "0.75rem" }}>
          {/* 1. Brand / Theme Preset */}
          <div style={{ marginBottom: "12px" }}>
            <div style={sectionHeader}>
              <Palette size={13} color="#C9A227" /> Host Brand & Theme Preset
            </div>
            <select
              onChange={(e) => {
                const found = THEME_PRESETS.find((p) => p.id === e.target.value)
                if (found) applyPreset(found)
              }}
              defaultValue="sibanye"
              style={darkSelect}
            >
              {THEME_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          {/* 2. One-Time Corporate Onboarding Lock */}
          <div
            style={{
              marginBottom: "12px",
              padding: "9px 11px",
              borderRadius: "8px",
              background: wl.corporateOnboarded
                ? "rgba(201, 162, 39, 0.18)"
                : "rgba(255,255,255,0.06)",
              border: wl.corporateOnboarded
                ? "1px solid rgba(201, 162, 39, 0.5)"
                : "1px solid rgba(255,255,255,0.12)",
            }}
          >
            <label
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                cursor: "pointer",
                fontWeight: 700,
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <ShieldCheck size={14} color="#C9A227" />
                Corporate Onboarded (SME-Only Lock)
              </span>
              <input
                type="checkbox"
                checked={wl.corporateOnboarded}
                onChange={(e) => wl.setCorporateOnboarded(e.target.checked)}
              />
            </label>
            <div style={{ fontSize: "0.68rem", color: "#B0BEC5", marginTop: "3px" }}>
              {wl.corporateOnboarded
                ? "Locked: Corporate setup complete. Only Business/SME can register."
                : "Unlocked: Initial setup — Business/SME, Procurement, Investor, Advisor open."}
            </div>
          </div>

          {/* 3. Two-Layer System: Database Mode + Visibility Opt-In */}
          <div style={{ marginBottom: "12px" }}>
            <div style={sectionHeader}>
              <Database size={13} color="#C9A227" /> Two-Layer DB & Visibility
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px", marginBottom: "8px" }}>
              <select
                value={wl.databaseMode}
                onChange={(e) => wl.setOverride("database.mode", e.target.value)}
                style={darkSelect}
              >
                <option value="dedicated">DB: Dedicated Client DB</option>
                <option value="shared">DB: Shared Platform DB</option>
              </select>

              <select
                value={wl.environment}
                onChange={(e) => wl.setOverride("environment", e.target.value)}
                style={darkSelect}
              >
                <option value="testing">Env: Testing</option>
                <option value="production">Env: Production</option>
              </select>
            </div>

            <div
              style={{
                padding: "9px 11px",
                borderRadius: "8px",
                background: wl.isOptedIn ? "rgba(46, 125, 50, 0.25)" : "rgba(255,255,255,0.06)",
                border: wl.isOptedIn
                  ? "1px solid rgba(129, 199, 132, 0.5)"
                  : "1px solid rgba(255,255,255,0.12)",
              }}
            >
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  cursor: "pointer",
                  fontWeight: 700,
                }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <Globe size={14} color={wl.isOptedIn ? "#81C784" : "#90A4AE"} />
                  Visibility: Opt-In to Ecosystem
                </span>
                <input
                  type="checkbox"
                  checked={wl.isOptedIn}
                  onChange={(e) => wl.setOverride("ecosystem.optIn", e.target.checked)}
                />
              </label>
            </div>
          </div>

          {/* 4. Mandatory Ecosystem Statistics Telemetry */}
          <div
            style={{
              marginBottom: "12px",
              padding: "10px",
              borderRadius: "8px",
              background: "rgba(0,0,0,0.28)",
              border: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            <div style={sectionHeader}>
              <Activity size={13} color="#81C784" /> Mandatory Stats Telemetry ({wl.environment.toUpperCase()})
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px", fontSize: "0.7rem", color: "#ECEFF1" }}>
              <span>Business/SME: <strong>{counts["Business/SME"] ?? 0}</strong></span>
              <span>Procurement: <strong>{counts.Procurement ?? 0}</strong></span>
              <span>Investor: <strong>{counts.Investor ?? 0}</strong></span>
              <span>Advisor: <strong>{counts.Advisor ?? 0}</strong></span>
            </div>
            <div style={{ marginTop: "5px", fontSize: "0.68rem", color: "#90A4AE" }}>
              {wl.environment} regs: <strong>{envMetrics.registrations}</strong> • Active:{" "}
              <strong>{envMetrics.activeProfiles}</strong> • Opt-In:{" "}
              <strong>{envMetrics.optInCount}</strong>
            </div>
          </div>

          {/* 5. Sidebar Modules */}
          <div style={{ marginBottom: "12px" }}>
            <div style={sectionHeader}>
              <Layers size={13} color="#C9A227" /> Sidebar Modules (Tabs)
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
              {modulesList.map((m) => (
                <label
                  key={m.key}
                  style={{ display: "flex", justifyContent: "space-between", cursor: "pointer" }}
                >
                  <span>{m.label}</span>
                  <input
                    type="checkbox"
                    checked={wl.isModuleEnabled(m.key)}
                    onChange={(e) => wl.setOverride(`modules.${m.key}`, e.target.checked)}
                  />
                </label>
              ))}
            </div>
          </div>

          {/* 6. Sub-Feature Widgets */}
          <div style={{ marginBottom: "12px" }}>
            <div style={sectionHeader}>
              <Puzzle size={13} color="#C9A227" /> Inner Widgets (Sub-Features)
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
              {widgetsList.map((w) => (
                <label
                  key={w.key}
                  style={{ display: "flex", justifyContent: "space-between", cursor: "pointer" }}
                >
                  <span>{w.label}</span>
                  <input
                    type="checkbox"
                    checked={wl.isWidgetEnabled(w.key)}
                    onChange={(e) => wl.setOverride(`widgets.${w.key}`, e.target.checked)}
                  />
                </label>
              ))}
            </div>
          </div>

          {/* 7. Reset Config & Wipe Demo Data */}
          <div style={{ display: "flex", gap: "8px", marginTop: "10px" }}>
            <button
              type="button"
              onClick={wl.resetOverrides}
              style={{
                flex: 1,
                padding: "7px 10px",
                borderRadius: "6px",
                border: "1px solid rgba(255,255,255,0.2)",
                background: "transparent",
                color: "#CFD8DC",
                fontSize: "0.72rem",
                fontWeight: 600,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "5px",
              }}
            >
              <RotateCcw size={12} /> Reset Config
            </button>

            <button
              type="button"
              onClick={handleWipe}
              disabled={wiping}
              style={{
                flex: 1.3,
                padding: "7px 10px",
                borderRadius: "6px",
                border: "none",
                background: "#C62828",
                color: "#FFFFFF",
                fontSize: "0.72rem",
                fontWeight: 700,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "5px",
              }}
            >
              <Trash2 size={12} /> {wiping ? "Wiping..." : "Wipe Demo Data"}
            </button>
          </div>

          {statusMsg && (
            <div
              style={{
                marginTop: "8px",
                padding: "6px 8px",
                borderRadius: "6px",
                background: "rgba(255,255,255,0.08)",
                fontSize: "0.68rem",
                color: "#FFE082",
              }}
            >
              {statusMsg}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

const sectionHeader = {
  display: "flex",
  alignItems: "center",
  gap: "6px",
  fontWeight: 700,
  color: "#CFD8DC",
  marginBottom: "6px",
  textTransform: "uppercase",
  fontSize: "0.68rem",
  letterSpacing: "0.04em",
}

const darkSelect = {
  width: "100%",
  padding: "6px 8px",
  borderRadius: "6px",
  border: "1px solid rgba(255,255,255,0.2)",
  background: "#1E2C3D",
  color: "#FFFFFF",
  fontSize: "0.72rem",
}

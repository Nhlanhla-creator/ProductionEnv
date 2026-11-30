"use client"

import React, { useState } from "react"
import {
  Banknote,
  Plus,
  CheckCircle2,
  Clock,
  Building2,
  TrendingUp,
  Filter,
  ArrowUpRight,
  X,
} from "lucide-react"
import { useWhiteLabel } from "../WhiteLabelContext"

const INITIAL_MANDATES = [
  {
    id: "MND-001",
    name: "Asset-Backed Equipment Finance",
    instrument: "Asset Finance / Leasing",
    ticketRange: "R 500k – R 15m",
    poolSize: "R 45,000,000",
    disbursed: "R 18,500,000",
    status: "Active",
    applicants: 14,
  },
  {
    id: "MND-002",
    name: "ESD Working Capital & PO Facility",
    instrument: "Purchase Order / Invoice Finance",
    ticketRange: "R 150k – R 3.5m",
    poolSize: "R 20,000,000",
    disbursed: "R 9,200,000",
    status: "Active",
    applicants: 23,
  },
  {
    id: "MND-003",
    name: "Supplier Growth & Capex Grant",
    instrument: "Blended Grant + Soft Loan",
    ticketRange: "R 250k – R 2m",
    poolSize: "R 10,000,000",
    disbursed: "R 4,100,000",
    status: "Open",
    applicants: 9,
  },
]

const INITIAL_APPLICATIONS = [
  {
    id: "APP-401",
    smeName: "Kgomotso Plant & Civils (Pty) Ltd",
    sector: "Heavy Equipment & Fleet Operations",
    mandate: "Asset-Backed Equipment Finance",
    amount: "R 4,200,000",
    bigScore: 84,
    stage: "Due Diligence",
    submitted: "2026-11-12",
  },
  {
    id: "APP-402",
    smeName: "Thabo Telemetry & IoT Solutions",
    sector: "Industrial IoT & Asset Telemetry",
    mandate: "ESD Working Capital & PO Facility",
    amount: "R 1,450,000",
    bigScore: 79,
    stage: "Committee Review",
    submitted: "2026-11-15",
  },
  {
    id: "APP-403",
    smeName: "Maseko Industrial Maintenance",
    sector: "Engineering & Plant Maintenance",
    mandate: "Supplier Growth & Capex Grant",
    amount: "R 850,000",
    bigScore: 88,
    stage: "Approved",
    submitted: "2026-11-08",
  },
]

export default function CorporateFundingModule() {
  const wl = useWhiteLabel()
  const shortName = wl.brand?.shortName || wl.brand?.name || "Corporate"

  const [activeTab, setActiveTab] = useState("mandate_profile")
  const [mandates, setMandates] = useState(INITIAL_MANDATES)
  const [applications, setApplications] = useState(INITIAL_APPLICATIONS)
  const [stageFilter, setStageFilter] = useState("All")
  const [showNewMandateModal, setShowNewMandateModal] = useState(false)
  const [mandateSaved, setMandateSaved] = useState(false)

  // Investor-Profile-style Funding Mandate configuration
  const mandateStorageKey = wl.localKey("corporate_funding_mandate")
  const [fundingMandate, setFundingMandate] = useState(() => {
    try {
      const saved = localStorage.getItem(mandateStorageKey)
      if (saved) return JSON.parse(saved)
    } catch {}
    return {
      fundName: `${shortName} Enterprise & Asset Capital Fund`,
      fundManager: wl.config?.prefill?.legalName || shortName,
      totalPool: "R 75,000,000",
      fundingInstrument: "Asset Finance & Working Capital",
      minTicket: "R 250,000",
      maxTicket: "R 15,000,000",
      targetStage: "Growth & Scaling SMEs",
      targetSector: wl.config?.prefill?.industry || "Heavy Equipment & Asset-as-a-Service",
      geographicFocus: "South Africa (Gauteng, Northern Cape, Limpopo, Mpumalanga, North West)",
      bbbeeRequirement: "Minimum Level 1 – 4 B-BBEE / 51%+ Black Owned",
      minReadinessScore: "70%",
      complianceRequirements: "Valid Tax Clearance PIN, CIPC Registration, 12-Month Management Accounts",
    }
  })

  const handleSaveMandate = (e) => {
    e.preventDefault()
    try {
      localStorage.setItem(mandateStorageKey, JSON.stringify(fundingMandate))
    } catch {}
    if (wl.storage?.setDocument) {
      wl.storage
        .setDocument("meta", "funding_mandate", {
          ...fundingMandate,
          updatedAt: new Date().toISOString(),
        })
        .catch(() => {})
    }
    setMandateSaved(true)
    setTimeout(() => setMandateSaved(false), 3000)
  }
  const [newMandate, setNewMandate] = useState({
    name: "",
    instrument: "Working Capital Facility",
    ticketRange: "R 250k – R 5m",
    poolSize: "R 15,000,000",
  })

  const filteredApps =
    stageFilter === "All"
      ? applications
      : applications.filter((a) => a.stage === stageFilter)

  const handleAdvanceStage = (id) => {
    const order = ["Submitted", "Due Diligence", "Committee Review", "Approved"]
    setApplications((prev) =>
      prev.map((app) => {
        if (app.id !== id) return app
        const idx = order.indexOf(app.stage)
        const nextStage = idx >= 0 && idx < order.length - 1 ? order[idx + 1] : "Approved"
        return { ...app, stage: nextStage }
      })
    )
  }

  const handleCreateMandate = (e) => {
    e.preventDefault()
    if (!newMandate.name.trim()) return
    setMandates((prev) => [
      {
        id: `MND-00${prev.length + 1}`,
        name: newMandate.name.trim(),
        instrument: newMandate.instrument,
        ticketRange: newMandate.ticketRange,
        poolSize: newMandate.poolSize,
        disbursed: "R 0",
        status: "Active",
        applicants: 0,
      },
      ...prev,
    ])
    setNewMandate({
      name: "",
      instrument: "Working Capital Facility",
      ticketRange: "R 250k – R 5m",
      poolSize: "R 15,000,000",
    })
    setShowNewMandateModal(false)
  }

  return (
    <div style={{ padding: "28px 32px", color: "var(--wl-text)" }}>
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "16px",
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
            {shortName} Corporate Funding Desk
          </span>
          <h2 style={{ margin: "4px 0 6px", fontSize: "1.5rem", fontWeight: 800 }}>
            Funding &amp; Capital Allocation
          </h2>
          <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--wl-text-muted)" }}>
            Manage corporate funding mandates and review capital applications submitted by SMEs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewMandateModal(true)}
          style={{
            padding: "10px 18px",
            borderRadius: "8px",
            border: "none",
            background: "var(--wl-primary)",
            color: "#FFFFFF",
            fontWeight: 700,
            fontSize: "0.84rem",
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <Plus size={16} color="var(--wl-accent)" /> New Funding Mandate
        </button>
      </div>

      {/* KPI Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          gap: "14px",
          marginBottom: "22px",
        }}
      >
        {[
          { label: "Total Capital Pool", value: "R 75.0m", icon: Banknote },
          { label: "Disbursed to SMEs", value: "R 31.8m", icon: TrendingUp },
          { label: "Active Mandates", value: String(mandates.length), icon: Building2 },
          { label: "Open Applications", value: String(applications.length), icon: Clock },
        ].map((kpi) => {
          const Icon = kpi.icon
          return (
            <div
              key={kpi.label}
              style={{
                background: "var(--wl-surface)",
                border: "1px solid var(--wl-border)",
                borderRadius: "12px",
                padding: "16px 18px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div>
                <div style={{ fontSize: "0.74rem", fontWeight: 700, color: "var(--wl-text-muted)" }}>
                  {kpi.label}
                </div>
                <div style={{ fontSize: "1.35rem", fontWeight: 800, marginTop: "4px" }}>
                  {kpi.value}
                </div>
              </div>
              <div
                style={{
                  width: "38px",
                  height: "38px",
                  borderRadius: "10px",
                  background: "var(--wl-bg)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--wl-primary)",
                }}
              >
                <Icon size={18} />
              </div>
            </div>
          )
        })}
      </div>

      {/* Sub-navigation */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          marginBottom: "18px",
        }}
      >
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {[
            { id: "mandate_profile", label: "Funding Mandate" },
            { id: "applications", label: `SME Capital Applications (${applications.length})` },
            { id: "mandates", label: `Active Facilities (${mandates.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: "9px 16px",
                borderRadius: "8px",
                border:
                  activeTab === tab.id
                    ? "1px solid var(--wl-primary)"
                    : "1px solid var(--wl-border)",
                background:
                  activeTab === tab.id ? "var(--wl-primary)" : "var(--wl-surface)",
                color: activeTab === tab.id ? "#FFFFFF" : "var(--wl-text)",
                fontWeight: 700,
                fontSize: "0.82rem",
                cursor: "pointer",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "applications" && (
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Filter size={15} color="var(--wl-text-muted)" />
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              style={{
                padding: "8px 12px",
                borderRadius: "8px",
                border: "1px solid var(--wl-border)",
                background: "var(--wl-surface)",
                color: "var(--wl-text)",
                fontSize: "0.82rem",
                fontWeight: 600,
              }}
            >
              <option value="All">All Stages</option>
              <option value="Due Diligence">Due Diligence</option>
              <option value="Committee Review">Committee Review</option>
              <option value="Approved">Approved</option>
            </select>
          </div>
        )}
      </div>

      {/* Investor-Profile-Style Funding Mandate Section */}
      {activeTab === "mandate_profile" && (
        <form
          onSubmit={handleSaveMandate}
          style={{
            background: "var(--wl-surface)",
            border: "1px solid var(--wl-border)",
            borderRadius: "14px",
            padding: "24px 28px",
            display: "flex",
            flexDirection: "column",
            gap: "20px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
                Corporate Funding Mandate &amp; Investment Criteria
              </h3>
              <p style={{ margin: "4px 0 0", fontSize: "0.82rem", color: "var(--wl-text-muted)" }}>
                Structured using the Investor Profile framework to match qualifying SMEs and NGOs.
              </p>
            </div>
            {mandateSaved && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "6px 12px",
                  borderRadius: "999px",
                  background: "#ECFDF5",
                  color: "#047857",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                }}
              >
                <CheckCircle2 size={14} /> Mandate Saved
              </span>
            )}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "14px" }}>
            <div>
              <label style={labelStyle}>Fund / Facility Name</label>
              <input
                type="text"
                value={fundingMandate.fundName}
                onChange={(e) => setFundingMandate({ ...fundingMandate, fundName: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Managing Entity</label>
              <input
                type="text"
                value={fundingMandate.fundManager}
                onChange={(e) => setFundingMandate({ ...fundingMandate, fundManager: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Total Capital Pool</label>
              <input
                type="text"
                value={fundingMandate.totalPool}
                onChange={(e) => setFundingMandate({ ...fundingMandate, totalPool: e.target.value })}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Primary Funding Instrument</label>
              <select
                value={fundingMandate.fundingInstrument}
                onChange={(e) => setFundingMandate({ ...fundingMandate, fundingInstrument: e.target.value })}
                style={inputStyle}
              >
                <option value="Asset Finance & Working Capital">Asset Finance &amp; Working Capital</option>
                <option value="Purchase Order / Invoice Finance">Purchase Order / Invoice Finance</option>
                <option value="Soft Loan / ESD Debt">Soft Loan / ESD Debt</option>
                <option value="Grant / Blended Finance">Grant / Blended Finance</option>
                <option value="Growth Equity">Growth Equity</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>Minimum Ticket Size</label>
              <input
                type="text"
                value={fundingMandate.minTicket}
                onChange={(e) => setFundingMandate({ ...fundingMandate, minTicket: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Maximum Ticket Size</label>
              <input
                type="text"
                value={fundingMandate.maxTicket}
                onChange={(e) => setFundingMandate({ ...fundingMandate, maxTicket: e.target.value })}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Target Business Stage</label>
              <select
                value={fundingMandate.targetStage}
                onChange={(e) => setFundingMandate({ ...fundingMandate, targetStage: e.target.value })}
                style={inputStyle}
              >
                <option value="Early-Stage / Seed">Early-Stage / Seed</option>
                <option value="Growth & Scaling SMEs">Growth &amp; Scaling SMEs</option>
                <option value="Established Suppliers">Established Suppliers</option>
                <option value="NGOs & Impact Organisations">NGOs &amp; Impact Organisations</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>Priority Sector Focus</label>
              <input
                type="text"
                value={fundingMandate.targetSector}
                onChange={(e) => setFundingMandate({ ...fundingMandate, targetSector: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Minimum Readiness Score</label>
              <input
                type="text"
                value={fundingMandate.minReadinessScore}
                onChange={(e) => setFundingMandate({ ...fundingMandate, minReadinessScore: e.target.value })}
                style={inputStyle}
              />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
            <div>
              <label style={labelStyle}>Geographic Focus</label>
              <input
                type="text"
                value={fundingMandate.geographicFocus}
                onChange={(e) => setFundingMandate({ ...fundingMandate, geographicFocus: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>B-BBEE &amp; Transformation Criteria</label>
              <input
                type="text"
                value={fundingMandate.bbbeeRequirement}
                onChange={(e) => setFundingMandate({ ...fundingMandate, bbbeeRequirement: e.target.value })}
                style={inputStyle}
              />
            </div>
          </div>

          <div>
            <label style={labelStyle}>Statutory &amp; Compliance Requirements</label>
            <input
              type="text"
              value={fundingMandate.complianceRequirements}
              onChange={(e) => setFundingMandate({ ...fundingMandate, complianceRequirements: e.target.value })}
              style={inputStyle}
            />
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
              type="submit"
              style={{
                padding: "10px 20px",
                borderRadius: "8px",
                border: "none",
                background: "var(--wl-primary)",
                color: "#FFFFFF",
                fontWeight: 700,
                fontSize: "0.86rem",
                cursor: "pointer",
              }}
            >
              Save Funding Mandate
            </button>
          </div>
        </form>
      )}

      {/* Applications Table */}
      {activeTab === "applications" && (
        <div
          style={{
            background: "var(--wl-surface)",
            border: "1px solid var(--wl-border)",
            borderRadius: "12px",
            overflow: "hidden",
          }}
        >
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.84rem" }}>
            <thead>
              <tr style={{ background: "var(--wl-bg)", textAlign: "left" }}>
                <th style={thStyle}>SME Applicant</th>
                <th style={thStyle}>Funding Mandate</th>
                <th style={thStyle}>Requested</th>
                <th style={thStyle}>Readiness Score</th>
                <th style={thStyle}>Stage</th>
                <th style={thStyle}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredApps.map((app) => (
                <tr key={app.id} style={{ borderTop: "1px solid var(--wl-border)" }}>
                  <td style={{ padding: "14px 16px" }}>
                    <div style={{ fontWeight: 700 }}>{app.smeName}</div>
                    <div style={{ fontSize: "0.74rem", color: "var(--wl-text-muted)" }}>
                      {app.sector} • {app.submitted}
                    </div>
                  </td>
                  <td style={{ padding: "14px 16px", fontWeight: 600 }}>{app.mandate}</td>
                  <td style={{ padding: "14px 16px", fontWeight: 800, color: "var(--wl-primary)" }}>
                    {app.amount}
                  </td>
                  <td style={{ padding: "14px 16px", fontWeight: 700 }}>{app.bigScore}%</td>
                  <td style={{ padding: "14px 16px" }}>
                    <span
                      style={{
                        padding: "4px 10px",
                        borderRadius: "999px",
                        fontSize: "0.74rem",
                        fontWeight: 700,
                        background:
                          app.stage === "Approved" ? "#ECFDF5" : "var(--wl-bg)",
                        color:
                          app.stage === "Approved" ? "#047857" : "var(--wl-primary)",
                        border: "1px solid var(--wl-border)",
                      }}
                    >
                      {app.stage}
                    </span>
                  </td>
                  <td style={{ padding: "14px 16px" }}>
                    {app.stage === "Approved" ? (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          color: "#047857",
                          fontWeight: 700,
                          fontSize: "0.78rem",
                        }}
                      >
                        <CheckCircle2 size={15} /> Approved
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAdvanceStage(app.id)}
                        style={{
                          padding: "6px 12px",
                          borderRadius: "6px",
                          border: "1px solid var(--wl-primary)",
                          background: "transparent",
                          color: "var(--wl-primary)",
                          fontWeight: 700,
                          fontSize: "0.76rem",
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                        }}
                      >
                        Advance Stage <ArrowUpRight size={13} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Mandates Grid */}
      {activeTab === "mandates" && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
            gap: "16px",
          }}
        >
          {mandates.map((m) => (
            <div
              key={m.id}
              style={{
                background: "var(--wl-surface)",
                border: "1px solid var(--wl-border)",
                borderRadius: "12px",
                padding: "18px 20px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "0.72rem", fontWeight: 800, color: "var(--wl-text-muted)" }}>
                  {m.instrument}
                </span>
                <span
                  style={{
                    padding: "3px 8px",
                    borderRadius: "999px",
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    background: "#ECFDF5",
                    color: "#047857",
                  }}
                >
                  {m.status}
                </span>
              </div>
              <h3 style={{ margin: "8px 0 12px", fontSize: "1.02rem", fontWeight: 800 }}>
                {m.name}
              </h3>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", fontSize: "0.8rem" }}>
                <div>
                  <div style={{ color: "var(--wl-text-muted)", fontSize: "0.72rem" }}>Pool Size</div>
                  <div style={{ fontWeight: 800 }}>{m.poolSize}</div>
                </div>
                <div>
                  <div style={{ color: "var(--wl-text-muted)", fontSize: "0.72rem" }}>Ticket Size</div>
                  <div style={{ fontWeight: 700 }}>{m.ticketRange}</div>
                </div>
                <div>
                  <div style={{ color: "var(--wl-text-muted)", fontSize: "0.72rem" }}>Disbursed</div>
                  <div style={{ fontWeight: 700 }}>{m.disbursed}</div>
                </div>
                <div>
                  <div style={{ color: "var(--wl-text-muted)", fontSize: "0.72rem" }}>Applicants</div>
                  <div style={{ fontWeight: 700 }}>{m.applicants} SMEs</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Mandate Modal */}
      {showNewMandateModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: "16px",
          }}
        >
          <div
            style={{
              background: "var(--wl-surface)",
              borderRadius: "14px",
              padding: "24px",
              width: "100%",
              maxWidth: "460px",
              border: "1px solid var(--wl-border)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
                Create Funding Mandate
              </h3>
              <button
                type="button"
                onClick={() => setShowNewMandateModal(false)}
                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--wl-text-muted)" }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateMandate} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div>
                <label style={labelStyle}>Mandate Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Fleet Expansion Facility"
                  value={newMandate.name}
                  onChange={(e) => setNewMandate({ ...newMandate, name: e.target.value })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Funding Instrument</label>
                <select
                  value={newMandate.instrument}
                  onChange={(e) => setNewMandate({ ...newMandate, instrument: e.target.value })}
                  style={inputStyle}
                >
                  <option value="Working Capital Facility">Working Capital Facility</option>
                  <option value="Asset Finance / Leasing">Asset Finance / Leasing</option>
                  <option value="Purchase Order / Invoice Finance">Purchase Order / Invoice Finance</option>
                  <option value="Blended Grant + Soft Loan">Blended Grant + Soft Loan</option>
                  <option value="Growth Equity">Growth Equity</option>
                </select>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={labelStyle}>Total Pool Size</label>
                  <input
                    type="text"
                    value={newMandate.poolSize}
                    onChange={(e) => setNewMandate({ ...newMandate, poolSize: e.target.value })}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Ticket Range</label>
                  <input
                    type="text"
                    value={newMandate.ticketRange}
                    onChange={(e) => setNewMandate({ ...newMandate, ticketRange: e.target.value })}
                    style={inputStyle}
                  />
                </div>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "8px" }}>
                <button
                  type="button"
                  onClick={() => setShowNewMandateModal(false)}
                  style={{
                    padding: "9px 14px",
                    borderRadius: "8px",
                    border: "1px solid var(--wl-border)",
                    background: "transparent",
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    padding: "9px 16px",
                    borderRadius: "8px",
                    border: "none",
                    background: "var(--wl-primary)",
                    color: "#FFFFFF",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Publish Mandate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

const thStyle = {
  padding: "12px 16px",
  fontSize: "0.74rem",
  fontWeight: 800,
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  color: "var(--wl-text-muted)",
}

const labelStyle = {
  display: "block",
  fontSize: "0.78rem",
  fontWeight: 700,
  marginBottom: "4px",
}

const inputStyle = {
  width: "100%",
  padding: "9px 12px",
  borderRadius: "8px",
  border: "1px solid var(--wl-border)",
  fontSize: "0.84rem",
  boxSizing: "border-box",
}

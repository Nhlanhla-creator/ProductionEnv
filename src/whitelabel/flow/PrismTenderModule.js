"use client"

/**
 * PrismTenderModule.js
 *
 * PRISM Tender Component:
 * Mounted when a user selects the "Responding to Tender" objective (or accessed
 * from the portal sidebar). Includes the Tender Dropdown, statutory document
 * checklist, bid submission tracker, and corporate tender management view.
 */

import React, { useState } from "react"
import {
  FileText,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldCheck,
  Send,
  Building2,
} from "lucide-react"
import { useWhiteLabel } from "../WhiteLabelContext"
import ProcurementRequestsPage from "../../procurement/ProcurementWorkflow/ProcurementRequestsPage"

export default function PrismTenderModule({ profile, registrationMeta }) {
  const wl = useWhiteLabel()
  const shortName = wl.brand?.shortName || "Sibanye"
  const tenders = wl.config?.tenders || []

  const [selectedTenderId, setSelectedTenderId] = useState(
    registrationMeta?.selectedTender?.id ||
      profile?.objectives?.selectedTenderId ||
      tenders[0]?.id ||
      ""
  )
  const [viewMode, setViewMode] = useState("sme_bid") // "sme_bid" | "corporate_rfq"
  const [bidAmount, setBidAmount] = useState("R 38,450,000")
  const [leadTime, setLeadTime] = useState("14 Days from PO")
  const [localContentPct, setLocalContentPct] = useState("65%")
  const [submittedBids, setSubmittedBids] = useState(() => {
    try {
      const saved = localStorage.getItem(wl.localKey("submitted_tender_bids"))
      return saved ? JSON.parse(saved) : {}
    } catch {
      return {}
    }
  })

  const activeTender = tenders.find((t) => t.id === selectedTenderId) || tenders[0]
  const isSubmitted = Boolean(activeTender && submittedBids[activeTender.id])

  const handleSubmitBid = async (e) => {
    e.preventDefault()
    if (!activeTender) return
    const payload = {
      tenderId: activeTender.id,
      tenderTitle: activeTender.title,
      supplierName:
        profile?.organisation?.legalName ||
        profile?.organisation?.registeredName ||
        registrationMeta?.username ||
        wl.config?.prefill?.legalName ||
        `${shortName} Partner Supplier`,
      bidAmount,
      leadTime,
      localContentPct,
      submittedAt: new Date().toISOString(),
      status: "Submitted • Under Technical Evaluation",
    }
    const next = { ...submittedBids, [activeTender.id]: payload }
    setSubmittedBids(next)
    try {
      localStorage.setItem(wl.localKey("submitted_tender_bids"), JSON.stringify(next))
      await wl.storage.setDocument("interactions", `bid_${activeTender.id}`, payload)
    } catch {}
  }

  return (
    <div style={{ padding: "24px 32px" }}>
      {/* Top Bar: Tender Dropdown + View Switcher (SME Priority vs Corporate RFQ View) */}
      <div
        style={{
          background: "var(--wl-surface)",
          border: "1px solid var(--wl-border)",
          borderRadius: "14px",
          padding: "20px 24px",
          marginBottom: "22px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "16px",
        }}
      >
        <div style={{ flex: 1, minWidth: "280px" }}>
          <span
            style={{
              fontSize: "0.7rem",
              fontWeight: 800,
              color: "var(--wl-primary)",
              textTransform: "uppercase",
              letterSpacing: "0.06em",
            }}
          >
            {shortName} PRISM Tender Component
          </span>
          <h2 style={{ margin: "4px 0 8px", fontSize: "1.35rem", fontWeight: 800 }}>
            Active Tender Response & Bid Workspace
          </h2>

          <div style={{ maxWidth: "560px" }}>
            <label
              style={{
                display: "block",
                fontSize: "0.74rem",
                fontWeight: 700,
                color: "var(--wl-text-muted)",
                marginBottom: "4px",
              }}
            >
              Select Active {shortName} Tender:
            </label>
            <select
              value={selectedTenderId}
              onChange={(e) => setSelectedTenderId(e.target.value)}
              style={{
                width: "100%",
                padding: "9px 12px",
                borderRadius: "8px",
                border: "1.5px solid var(--wl-primary)",
                fontSize: "0.84rem",
                fontWeight: 700,
                color: "var(--wl-text)",
                background: "#FFFFFF",
              }}
            >
              {tenders.map((t) => (
                <option key={t.id} value={t.id}>
                  [{t.id}] {t.title} — ({t.value} • Closes {t.closingDate})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* View Mode Switcher (SME Bid Response Priority vs Corporate Tender Pipeline) */}
        <div
          style={{
            display: "flex",
            background: "var(--wl-bg)",
            padding: "4px",
            borderRadius: "10px",
            border: "1px solid var(--wl-border)",
          }}
        >
          {[
            { id: "sme_bid", label: "SME Tender Bid Response (Priority)" },
            { id: "corporate_rfq", label: "Corporate Tender / RFQ Pipeline" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              style={{
                padding: "8px 14px",
                borderRadius: "8px",
                border: "none",
                background: viewMode === tab.id ? "var(--wl-primary)" : "transparent",
                color: viewMode === tab.id ? "#FFFFFF" : "var(--wl-text)",
                fontSize: "0.76rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {viewMode === "corporate_rfq" ? (
        <ProcurementRequestsPage />
      ) : (
        activeTender && (
          <div style={{ display: "grid", gridTemplateColumns: "1.2fr 0.8fr", gap: "22px" }}>
            {/* Left: Tender Details & Bid Submission Form */}
            <div
              style={{
                background: "var(--wl-surface)",
                border: "1px solid var(--wl-border)",
                borderRadius: "14px",
                padding: "24px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
                <div>
                  <span
                    style={{
                      padding: "4px 10px",
                      borderRadius: "6px",
                      background: "var(--wl-accent-light)",
                      color: "var(--wl-primary-dark)",
                      fontSize: "0.72rem",
                      fontWeight: 800,
                    }}
                  >
                    {activeTender.id} • {activeTender.category}
                  </span>
                  <h3 style={{ margin: "10px 0 6px", fontSize: "1.2rem", fontWeight: 800 }}>
                    {activeTender.title}
                  </h3>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: "0.7rem", color: "var(--wl-text-muted)", fontWeight: 700 }}>
                    ESTIMATED VALUE
                  </div>
                  <div style={{ fontSize: "1.15rem", fontWeight: 900, color: "var(--wl-primary)" }}>
                    {activeTender.value}
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: "18px",
                  flexWrap: "wrap",
                  margin: "12px 0 20px",
                  paddingBottom: "16px",
                  borderBottom: "1px solid var(--wl-border)",
                  fontSize: "0.8rem",
                  color: "var(--wl-text-muted)",
                }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <MapPin size={14} color="var(--wl-primary)" /> {activeTender.site}
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <Clock size={14} color="var(--wl-primary)" /> Closing: {activeTender.closingDate}
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <Building2 size={14} color="var(--wl-primary)" /> Issuing Entity: {shortName}
                </span>
              </div>

              {isSubmitted ? (
                <div
                  style={{
                    padding: "20px",
                    borderRadius: "12px",
                    background: "#E8F5E9",
                    border: "1px solid #A5D6A7",
                    color: "#1B5E20",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "0.95rem" }}>
                    <CheckCircle2 size={20} /> Tender Bid Submitted to {shortName}
                  </div>
                  <p style={{ margin: "8px 0 0", fontSize: "0.82rem" }}>
                    Bid Amount: <strong>{submittedBids[activeTender.id].bidAmount}</strong> • Lead Time:{" "}
                    <strong>{submittedBids[activeTender.id].leadTime}</strong> • Local Content:{" "}
                    <strong>{submittedBids[activeTender.id].localContentPct}</strong>
                  </p>
                  <div style={{ marginTop: "6px", fontSize: "0.75rem", opacity: 0.85 }}>
                    Status: {submittedBids[activeTender.id].status}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitBid} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" }}>
                    <div>
                      <label style={labelStyle}>Total Bid Price (Incl. VAT) *</label>
                      <input
                        type="text"
                        required
                        value={bidAmount}
                        onChange={(e) => setBidAmount(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Delivery / Mobilisation Lead Time *</label>
                      <input
                        type="text"
                        required
                        value={leadTime}
                        onChange={(e) => setLeadTime(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Host Community Local Content % *</label>
                      <input
                        type="text"
                        required
                        value={localContentPct}
                        onChange={(e) => setLocalContentPct(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    style={{
                      padding: "12px 20px",
                      borderRadius: "8px",
                      border: "none",
                      background: "var(--wl-primary)",
                      color: "#FFFFFF",
                      fontWeight: 800,
                      fontSize: "0.86rem",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "8px",
                    }}
                  >
                    <Send size={15} /> Submit Official Tender Bid & Universal Profile Pack
                  </button>
                </form>
              )}
            </div>

            {/* Right: Statutory & Tender Returnables Linked from Universal Profile */}
            <div
              style={{
                background: "var(--wl-surface)",
                border: "1px solid var(--wl-border)",
                borderRadius: "14px",
                padding: "24px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
                <ShieldCheck size={18} color="var(--wl-primary)" />
                <h4 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 800 }}>
                  Mandatory Tender Returnables (Auto-Linked from Universal Profile)
                </h4>
              </div>
              <p style={{ margin: "0 0 14px", fontSize: "0.76rem", color: "var(--wl-text-muted)" }}>
                Documents verified in your Universal Profile are automatically attached to this bid.
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {(activeTender.requiredDocs || []).map((docName, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: "10px 12px",
                      borderRadius: "8px",
                      background: "var(--wl-bg)",
                      border: "1px solid var(--wl-border)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      fontSize: "0.8rem",
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 600 }}>
                      <FileText size={14} color="var(--wl-primary)" />
                      {docName}
                    </span>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        fontSize: "0.7rem",
                        fontWeight: 800,
                        color: "#2E7D32",
                      }}
                    >
                      <CheckCircle2 size={13} /> Attached
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      )}
    </div>
  )
}

const labelStyle = {
  display: "block",
  fontSize: "0.74rem",
  fontWeight: 700,
  color: "var(--wl-text)",
  marginBottom: "5px",
}

const inputStyle = {
  width: "100%",
  padding: "9px 12px",
  borderRadius: "8px",
  border: "1px solid var(--wl-border)",
  fontSize: "0.84rem",
  color: "var(--wl-text)",
  background: "#FFFFFF",
  boxSizing: "border-box",
}

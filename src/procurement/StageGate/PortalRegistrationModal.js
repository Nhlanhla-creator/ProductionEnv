"use client"

import React, { useState, useEffect } from "react"
import {
  X,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
  Building,
  FileText,
  CheckCircle2,
  Clock,
  Layers,
  Info,
  Hash,
} from "lucide-react"
import { Link } from "react-router-dom"
import { say } from "../data/words"

const HANDOFF_STATUSES = [
  "Invited to External Portal",
  "Pending Supplier Submission",
  "Submitted to External Portal",
  "Under Buyer Vendor Master Review",
  "Approved - Vendor Code Active",
  "Registration Rejected / On Hold",
]

export default function PortalRegistrationModal({
  isOpen,
  onClose,
  supplier,
  buyerProfile,
  existingHandoff,
  onSaveHandoff,
}) {
  const env = buyerProfile?.currentEnvironment || {}
  const org = buyerProfile?.organisation || {}

  const defaultPortalUrl = env.portalUrl || ""
  const defaultERP = env.primaryERP || ""
  const defaultInstructions =
    buyerProfile?.demandContext?.onboardingInstructions ||
    "Upload your CIPC certificate, SARS tax PIN, COIDA letter of good standing and a bank confirmation letter less than 3 months old."

  // Kept in one place, our profile. An earlier registration keeps the page it was sent to.
  const portalUrl = defaultPortalUrl || existingHandoff?.portalUrl || ""
  const [referenceNumber, setReferenceNumber] = useState("")
  const [status, setStatus] = useState(HANDOFF_STATUSES[0])
  const [instructions, setInstructions] = useState(defaultInstructions)
  const [notes, setNotes] = useState("")

  useEffect(() => {
    if (existingHandoff) {
      setReferenceNumber(existingHandoff.referenceNumber || "")
      setStatus(existingHandoff.status || HANDOFF_STATUSES[0])
      setInstructions(existingHandoff.instructions || defaultInstructions)
      setNotes(existingHandoff.notes || "")
    } else {
      setReferenceNumber("")
      setStatus(HANDOFF_STATUSES[0])
      setInstructions(defaultInstructions)
      setNotes("")
    }
  }, [existingHandoff, defaultInstructions, isOpen])

  if (!isOpen || !supplier) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    const saved = await onSaveHandoff({
      id: existingHandoff?.id || `handoff_${Date.now()}`,
      supplierId: supplier.id,
      supplierName: supplier.name,
      supplierCategory: supplier.offeringCategory || "General",
      portalUrl: portalUrl.trim(),
      erpSystem: defaultERP,
      referenceNumber: referenceNumber.trim(),
      status,
      instructions: instructions.trim(),
      notes: notes.trim(),
      buyerOrg: org.tradingName || org.legalName || "Corporate Buyer",
      updatedAt: new Date().toISOString(),
    })
    if (saved !== false) onClose()
  }

  const inputStyle = {
    width: "100%",
    padding: "9px 12px",
    borderRadius: "6px",
    border: "1px solid var(--wl-border, #C8B6A6)",
    fontSize: "0.85rem",
    color: "var(--wl-primary, #4A352F)",
    background: "#FFFFFF",
    boxSizing: "border-box",
    outline: "none",
  }

  const labelStyle = {
    display: "block",
    fontSize: "0.775rem",
    fontWeight: 600,
    color: "var(--wl-primary, #5D4037)",
    marginBottom: "5px",
  }

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        backgroundColor: "rgba(30, 20, 15, 0.58)",
        backdropFilter: "blur(4px)",
        zIndex: 1300,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "640px",
          maxHeight: "92vh",
          backgroundColor: "var(--wl-bg, #FAF7F2)",
          borderRadius: "12px",
          boxShadow: "0 24px 48px rgba(0,0,0,0.25)",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: "16px 24px",
            background: "var(--wl-primary, #4A352F)",
            color: "var(--wl-bg, #FAF7F2)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <Building size={20} color="#D4AF37" />
            <div>
              <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "var(--wl-bg, #FAF7F2)" }}>
                Register this supplier with us
              </h3>
              <div style={{ fontSize: "0.75rem", color: "var(--wl-border, #D7CCC8)", marginTop: "2px" }}>
                Supplier: <strong>{supplier.name}</strong> ({supplier.offeringCategory || "General"})
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            style={{
              background: "rgba(255,255,255,0.12)",
              border: "none",
              borderRadius: "50%",
              width: "30px",
              height: "30px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "var(--wl-bg, #FAF7F2)",
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} style={{ padding: "20px 24px", overflowY: "auto" }}>
          <p style={{ display: "flex", gap: "8px", margin: "0 0 18px", fontSize: "0.85rem", color: "var(--wl-text, #4A352F)" }}>
            <ShieldCheck size={18} color="#2E7D32" style={{ flexShrink: 0 }} aria-hidden="true" />
            The supplier registers on your own page. BIG never asks for or keeps its passwords.
          </p>

          <div style={{ marginBottom: "14px", fontSize: "0.85rem", color: "var(--wl-text, #4A352F)" }}>
            <div style={labelStyle}>Your supplier registration page</div>
            {portalUrl ? (
              <a href={portalUrl} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", overflowWrap: "anywhere" }}>
                {portalUrl} <ExternalLink size={13} aria-hidden="true" />
              </a>
            ) : (
              <span>Not given yet.</span>
            )}{" "}
            <Link to="/procurement/profile" onClick={onClose} style={{ color: "inherit", fontWeight: 600, whiteSpace: "nowrap" }}>
              {portalUrl ? "Change it in our profile" : "Add it in our profile"}
            </Link>
          </div>

          {/* Reference Number & Status Row */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
            <div>
              <label style={labelStyle}>Supplier number or reference</label>
              <div style={{ position: "relative" }}>
                <Hash size={14} color="var(--wl-text-muted, #8D6E63)" style={{ position: "absolute", left: "10px", top: "11px" }} />
                <input
                  type="text"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder="e.g. SAP-VN-89412"
                  style={{ ...inputStyle, paddingLeft: "30px" }}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Where it is now *</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                style={inputStyle}
              >
                {HANDOFF_STATUSES.map((st) => (
                  <option key={st} value={st}>{say(st)}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Onboarding Instructions */}
          <div style={{ marginBottom: "14px" }}>
            <label style={labelStyle}>What the supplier must send</label>
            <textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              rows={3}
              style={{ ...inputStyle, resize: "vertical" }}
            />
            <div style={{ fontSize: "0.72rem", color: "var(--wl-text-muted, #8D6E63)", marginTop: "3px" }}>
              Kept with this registration.
            </div>
          </div>

          {/* Handoff Audit Notes */}
          <div style={{ marginBottom: "20px" }}>
            <label style={labelStyle}>Our own notes (optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Emailed the supplier. Waiting for its supplier number."
              rows={2}
              style={{ ...inputStyle, resize: "vertical" }}
            />
          </div>

          {/* Form Actions */}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", paddingTop: "8px", borderTop: "1px solid var(--wl-border, #E8D5C4)" }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: "8px 16px",
                background: "#FFFFFF",
                border: "1px solid var(--wl-border, #C8B6A6)",
                borderRadius: "6px",
                color: "var(--wl-primary, #4A352F)",
                fontSize: "0.825rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Cancel
            </button>

            <button
              type="submit"
              style={{
                padding: "8px 20px",
                background: "var(--wl-primary, #4A352F)",
                border: "none",
                borderRadius: "6px",
                color: "var(--wl-bg, #FAF7F2)",
                fontSize: "0.825rem",
                fontWeight: 600,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <CheckCircle2 size={15} /> Save
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

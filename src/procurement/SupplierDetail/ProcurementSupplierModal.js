"use client"

import React, { useState, useEffect } from "react"
import {
  X,
  Building,
  ShieldCheck,
  Award,
  Users,
  FileText,
  Lock,
  Layers,
  CheckCircle2,
  AlertTriangle,
  FileQuestion,
  ExternalLink,
  Bookmark,
  Send,
  Calendar,
  DollarSign,
  TrendingUp,
  MapPin,
  Clock,
  Sparkles,
  FileCheck,
} from "lucide-react"
import { NOT_PROVIDED, bbbeeLabel, documentsText, given } from "../data/supplierFacts"
import PillarScores from "./PillarScores"

export default function ProcurementSupplierModal({
  supplier,
  isOpen,
  onClose,
  initialTab = "score",
  onOpenRFI,
  onOpenPortalHandoff,
  onOpenStageDecision,
  onToggleShortlist,
  isShortlisted = false,
  supplierInteractions = [],
}) {
  const [activeTab, setActiveTab] = useState(initialTab || "score")

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab)
  }, [initialTab, isOpen])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) onClose()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || !supplier) return null

  const raw = supplier.raw || supplier || {}
  const entity = raw.entityOverview || supplier.entityOverview || {}
  const legal = raw.legalCompliance || supplier.legalCompliance || {}

  const supplierName = given(supplier.name, entity.tradingName, entity.registeredName, raw.name)
  const offeringCategory = given(supplier.offeringCategory)
  const location = given(supplier.location, entity.location)
  const bbbeeLevel = bbbeeLabel(supplier.bbbeeLevel || legal.bbbeeLevel)
  const passportLabel = supplier.passportLabel || supplier.passportStatus || "In Review"
  const bigScore = supplier.bigScore ?? null
  const documents = supplier.documents || []
  const allCategories = supplier.allCategories || []

  const tabs = [
    { id: "score", label: "BIG Score", icon: Award },
    { id: "overview", label: "Entity Profile", icon: Building },
    { id: "capabilities", label: "Products & Services", icon: Layers },
    { id: "documents", label: "Documents", icon: FileText },
    { id: "interactions", label: `Interactions (${supplierInteractions.length})`, icon: FileQuestion },
  ]

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        backgroundColor: "rgba(30, 20, 15, 0.55)",
        backdropFilter: "blur(4px)",
        zIndex: 1150,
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
          maxWidth: "960px",
          height: "90vh",
          backgroundColor: "var(--wl-bg, #FAF7F2)",
          borderRadius: "12px",
          boxShadow: "0 20px 48px rgba(0,0,0,0.25)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Banner */}
        <div
          style={{
            padding: "20px 28px",
            background: "var(--wl-primary, #4A352F)",
            color: "var(--wl-bg, #FAF7F2)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
              <h2 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 700, color: "var(--wl-bg, #FAF7F2)" }}>
                {supplierName}
              </h2>
              {supplier.isNgo && (
                <span style={{ background: "rgba(255,255,255,0.14)", color: "#FFFFFF", fontSize: "0.7rem", fontWeight: 600, padding: "2px 8px", borderRadius: "10px" }}>
                  NGO
                </span>
              )}
            </div>

            <div style={{ fontSize: "0.825rem", color: "var(--wl-border, #D7CCC8)", display: "flex", gap: "14px", flexWrap: "wrap" }}>
              <span>Category: <strong>{offeringCategory}</strong></span>
              <span>Location: <strong>{location}</strong></span>
              <span>B-BBEE: <strong>{bbbeeLevel}</strong></span>
              <span>Passport: <strong>{passportLabel}</strong></span>
            </div>
          </div>

          {/* Header Quick Actions */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {onToggleShortlist && (
              <button
                onClick={() => onToggleShortlist(supplier)}
                style={{
                  padding: "7px 14px",
                  background: isShortlisted ? "#D4AF37" : "rgba(255,255,255,0.14)",
                  color: isShortlisted ? "var(--wl-primary, #4A352F)" : "var(--wl-bg, #FAF7F2)",
                  border: "none",
                  borderRadius: "6px",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <Bookmark size={14} fill={isShortlisted ? "var(--wl-primary, #4A352F)" : "none"} />
                {isShortlisted ? "Shortlisted" : "Shortlist"}
              </button>
            )}

            {onOpenRFI && (
              <button
                onClick={() => {
                  onClose()
                  onOpenRFI(supplier)
                }}
                style={{
                  padding: "7px 14px",
                  background: "var(--wl-bg, #FAF7F2)",
                  color: "var(--wl-primary, #4A352F)",
                  border: "none",
                  borderRadius: "6px",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <Send size={14} /> Request Info (RFI)
              </button>
            )}

            {onOpenPortalHandoff && (
              <button
                onClick={() => {
                  onClose()
                  onOpenPortalHandoff(supplier)
                }}
                style={{
                  padding: "7px 14px",
                  background: "var(--wl-bg, #FAF7F2)",
                  color: "var(--wl-primary, #4A352F)",
                  border: "none",
                  borderRadius: "6px",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <Building size={14} /> Portal Handoff
              </button>
            )}

            {onOpenStageDecision && (
              <button
                onClick={() => {
                  onClose()
                  onOpenStageDecision(supplier)
                }}
                style={{
                  padding: "7px 14px",
                  background: "var(--wl-bg, #FAF7F2)",
                  color: "#2E7D32",
                  border: "none",
                  borderRadius: "6px",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <FileCheck size={14} /> Stage Decision
              </button>
            )}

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
        </div>

        {/* Tab Navigation Header */}
        <div
          style={{
            display: "flex",
            borderBottom: "1px solid var(--wl-border, #E8D5C4)",
            background: "var(--wl-bg, #FAF7F2)",
            padding: "0 28px",
            overflowX: "auto",
          }}
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: "12px 18px",
                  background: "transparent",
                  border: "none",
                  borderBottom: isActive ? "3px solid var(--wl-primary, #4A352F)" : "3px solid transparent",
                  color: isActive ? "var(--wl-primary, #4A352F)" : "var(--wl-text-muted, #8D6E63)",
                  fontSize: "0.825rem",
                  fontWeight: isActive ? 700 : 500,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  whiteSpace: "nowrap",
                }}
              >
                <Icon size={15} color={isActive ? "var(--wl-primary, #4A352F)" : "var(--wl-text-muted, #8D6E63)"} />
                {tab.label}
              </button>
            )
          })}
        </div>

        {/* Tab Content Body */}
        <div style={{ padding: "24px 28px", overflowY: "auto", flex: 1 }}>
          {/* TAB 1: BIG SCORE & 5 PILLARS */}
          {activeTab === "score" && (
            <div>
              {/* Score Header Card */}
              <div
                style={{
                  background: "#FFFFFF",
                  border: "1px solid var(--wl-border, #E6D7C3)",
                  borderRadius: "10px",
                  padding: "20px 24px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "24px",
                }}
              >
                <div>
                  <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--wl-text-muted, #8D6E63)", textTransform: "uppercase" }}>
                    Platform Readiness BIG Score
                  </div>
                  <div style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)", marginTop: "2px" }}>
                    {bigScore === null ? "No score yet" : bigScore >= 75 ? "Commercial Ready (Tier 1)" : bigScore >= 50 ? "Emerging Supplier (Tier 2)" : "Development Candidate (ESD)"}
                  </div>
                  <div style={{ fontSize: "0.775rem", color: "var(--wl-text-muted, #6D4C41)", marginTop: "4px" }}>
                    {documentsText(supplier.documentCount)}
                  </div>
                </div>

                <div
                  style={{
                    width: "72px",
                    height: "72px",
                    borderRadius: "50%",
                    background: "var(--wl-primary, #4A352F)",
                    color: "var(--wl-bg, #FAF7F2)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "1.5rem",
                    fontWeight: 800,
                  }}
                >
                  {bigScore === null ? "–" : Math.round(bigScore)}
                </div>
              </div>

              {/* The five parts of the score, as saved with it */}
              <h4 style={{ margin: "0 0 12px 0", fontSize: "0.95rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                What makes up the score
              </h4>
              <PillarScores supplier={supplier} />
            </div>
          )}

          {/* TAB 2: ENTITY PROFILE */}
          {activeTab === "overview" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ background: "#FFFFFF", border: "1px solid var(--wl-border, #E6D7C3)", borderRadius: "8px", padding: "18px" }}>
                <h4 style={{ margin: "0 0 12px 0", fontSize: "0.9rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                  Company Registration & Identifiers
                </h4>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", fontSize: "0.8rem" }}>
                  <div>Trading Name: <strong>{given(entity.tradingName, supplier.name)}</strong></div>
                  <div>Registered Name: <strong>{given(entity.registeredName, supplier.registeredName)}</strong></div>
                  <div>Registration / CIPC No: <strong>{given(entity.registrationNumber, legal.registrationNumber)}</strong></div>
                  <div>Tax number: <strong>{given(legal.taxNumber) === NOT_PROVIDED ? NOT_PROVIDED : "On record"}</strong></div>
                  <div>B-BBEE Level: <strong>{bbbeeLevel}</strong></div>
                  <div>Entity Type: <strong>{given(entity.entityType)}</strong></div>
                </div>
              </div>

              <div style={{ background: "#FFFFFF", border: "1px solid var(--wl-border, #E6D7C3)", borderRadius: "8px", padding: "18px" }}>
                <h4 style={{ margin: "0 0 12px 0", fontSize: "0.9rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                  Operating Footprint & Sites
                </h4>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", fontSize: "0.8rem" }}>
                  <div>Primary Facility Location: <strong>{location}</strong></div>
                  <div>Service Reach: <strong>{given(supplier.serviceAreas)}</strong></div>
                  <div>Years in Operation: <strong>{given(entity.yearsInOperation, entity.yearsOperating)}</strong></div>
                  <div>Physical Address: <strong>{given(entity.physicalAddress)}</strong></div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CAPABILITIES & FLEET */}
          {activeTab === "capabilities" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ background: "#FFFFFF", border: "1px solid var(--wl-border, #E6D7C3)", borderRadius: "8px", padding: "18px" }}>
                <h4 style={{ margin: "0 0 12px 0", fontSize: "0.9rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                  Offering Scope & Categories
                </h4>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "14px" }}>
                  {allCategories && allCategories.length > 0 ? (
                    allCategories.map((c, i) => (
                      <span key={i} style={{ background: "var(--wl-bg, #F5F0E1)", color: "var(--wl-primary, #4A352F)", padding: "4px 10px", borderRadius: "14px", fontSize: "0.75rem", fontWeight: 600 }}>
                        {typeof c === "string" ? c : c.name || "Category"}
                      </span>
                    ))
                  ) : (
                    <span style={{ fontSize: "0.8rem", color: "var(--wl-text-muted, #8D6E63)" }}>{offeringCategory}</span>
                  )}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", fontSize: "0.8rem" }}>
                  <div>Capacity: <strong>{given(supplier.capacity)}</strong></div>
                  <div>Lead time: <strong>{given(supplier.leadTime)}</strong></div>
                  <div>Delivery: <strong>{given(supplier.deliveryCapability)}</strong></div>
                  <div>Turnover: <strong>{given(supplier.turnover)}</strong></div>
                  <div>Ownership: <strong>{given(supplier.ownershipProfile)}</strong></div>
                  <div>Reviews: <strong>{supplier.ratingCount > 0 ? `${Number(supplier.rating).toFixed(1)}/5 from ${supplier.ratingCount}` : "None yet"}</strong></div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: EVIDENCE & DATA MINIMISATION LIMITATIONS */}
          {activeTab === "documents" && (
            <div>
              <div style={{ marginBottom: "16px" }}>
                <h4 style={{ margin: "0 0 4px 0", fontSize: "0.95rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                  Statutory Evidence & Documents
                </h4>
                <p style={{ margin: 0, fontSize: "0.775rem", color: "var(--wl-text-muted, #8D6E63)" }}>
                  What the supplier has uploaded. BIG hasn't checked these documents: ask for a copy before you award work.
                </p>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "20px" }}>
                {documents.length === 0 && <p style={{ margin: 0, fontSize: "0.8rem" }}>No document details for this supplier.</p>}
                {documents.map((d) => (
                  <div key={d.id} style={{ background: "#FFFFFF", border: "1px solid var(--wl-border, #E4E4E4)", borderRadius: "8px", padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "0.825rem", fontWeight: 600, color: "var(--wl-primary, #4A352F)" }}>
                      <FileText size={18} color={d.uploaded ? "#2E7D32" : "#6B6B6B"} />
                      {d.label}
                    </div>
                    <span style={{ color: d.uploaded ? "#2E7D32" : "#6B6B6B", fontSize: "0.75rem", fontWeight: 600, textAlign: "right" }}>{d.status}</span>
                  </div>
                ))}
              </div>

              {/* Explicit Restricted Document Indicator (Brief Page 4) */}
              <div
                style={{
                  background: "#FFF3E0",
                  border: "1px solid #FFE0B2",
                  borderRadius: "8px",
                  padding: "16px 18px",
                  display: "flex",
                  gap: "12px",
                  alignItems: "flex-start",
                }}
              >
                <Lock size={20} color="#E65100" style={{ flexShrink: 0, marginTop: "2px" }} />
                <div>
                  <div style={{ fontSize: "0.85rem", fontWeight: 700, color: "#BF360C" }}>
                    Not shown here
                  </div>
                  <p style={{ margin: "4px 0 0 0", fontSize: "0.775rem", color: "var(--wl-primary, #5D4037)", lineHeight: "1.45" }}>
                    Financial statements and staff medical records are confidential. Ask the supplier for them directly if you need them.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: AUDITABLE INTERACTIONS */}
          {activeTab === "interactions" && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                <div>
                  <h4 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                    Auditable Interaction Threads
                  </h4>
                  <p style={{ margin: "2px 0 0 0", fontSize: "0.775rem", color: "var(--wl-text-muted, #8D6E63)" }}>
                    Recorded RFIs, stage decisions, and supplier responses for this organisation.
                  </p>
                </div>

                {onOpenRFI && (
                  <button
                    onClick={() => {
                      onClose()
                      onOpenRFI(supplier)
                    }}
                    style={{
                      padding: "6px 12px",
                      background: "var(--wl-primary, #4A352F)",
                      border: "none",
                      borderRadius: "6px",
                      color: "var(--wl-bg, #FAF7F2)",
                      fontSize: "0.775rem",
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                  >
                    <Send size={13} /> New RFI
                  </button>
                )}
              </div>

              {supplierInteractions.length === 0 ? (
                <div
                  style={{
                    background: "#FFFFFF",
                    border: "1px solid var(--wl-border, #E8D5C4)",
                    borderRadius: "8px",
                    padding: "36px",
                    textAlign: "center",
                    color: "var(--wl-text-muted, #8D6E63)",
                    fontSize: "0.825rem",
                  }}
                >
                  No prior interactions or RFIs recorded for this supplier. Click "New RFI" to initiate communication.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {supplierInteractions.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        background: "#FFFFFF",
                        border: "1px solid var(--wl-border, #E8D5C4)",
                        borderRadius: "8px",
                        padding: "14px 16px",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                        <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                          {item.subject}
                        </span>
                        <span
                          style={{
                            padding: "2px 8px",
                            borderRadius: "10px",
                            fontSize: "0.7rem",
                            fontWeight: 700,
                            background: item.status === "Resolved" ? "#E8F5E9" : item.status === "Submitted" ? "#E3F2FD" : "#FFF3E0",
                            color: item.status === "Resolved" ? "#2E7D32" : item.status === "Submitted" ? "#1565C0" : "#E65100",
                          }}
                        >
                          {item.status}
                        </span>
                      </div>
                      <div style={{ fontSize: "0.775rem", color: "var(--wl-text-muted, #6D4C41)", marginBottom: "6px" }}>
                        {item.details}
                      </div>
                      <div style={{ fontSize: "0.7rem", color: "var(--wl-text-muted, #A89482)" }}>
                        Issued by <strong>{item.createdBy}</strong> ({new Date(item.createdAt).toLocaleDateString()}) · Due: {item.dueDate}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: "14px 28px",
            borderTop: "1px solid var(--wl-border, #E8D5C4)",
            background: "#FFFFFF",
            display: "flex",
            justifyContent: "flex-end",
          }}
        >
          <button
            onClick={onClose}
            style={{
              padding: "8px 20px",
              background: "var(--wl-primary, #4A352F)",
              border: "none",
              borderRadius: "6px",
              color: "var(--wl-bg, #FAF7F2)",
              fontSize: "0.825rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Close Dossier
          </button>
        </div>
      </div>
    </div>
  )
}

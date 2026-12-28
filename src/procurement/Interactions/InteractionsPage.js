"use client"

import React, { useState } from "react"
import {
  MessageSquare,
  FileQuestion,
  Bookmark,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Search,
  Filter,
  Send,
  Eye,
  Trash2,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  FileCheck,
  Building,
  Plus,
  Hash,
  XCircle,
} from "lucide-react"
import { given, scoreText } from "../data/supplierFacts"

import { useProcurementInteractions } from "../hooks/useProcurementInteractions"
import { useProcurementMatches } from "../hooks/useProcurementMatches"
import { useBuyerProfile } from "../hooks/useBuyerProfile"
import { day, say } from "../data/words"
import { CARD_CSS } from "../data/cardCss"
import RFIDialogModal from "./RFIDialogModal"
import ProcurementSupplierModal from "../SupplierDetail/ProcurementSupplierModal"
import PortalRegistrationModal from "../StageGate/PortalRegistrationModal"
import StageDecisionModal from "../StageGate/StageDecisionModal"

export default function InteractionsPage() {
  const {
    interactions,
    shortlists,
    stageDecisions = [],
    portalHandoffs = [],
    loading,
    createRFI,
    updateRFIStatus,
    removeFromShortlist,
    recordStageDecision,
    recordPortalHandoff,
    updatePortalHandoffStatus,
  } = useProcurementInteractions()

  const { suppliers = [] } = useProcurementMatches()
  const { profile: buyerProfile } = useBuyerProfile()

  const [activeTab, setActiveTab] = useState("rfis") // "rfis" | "shortlists" | "stage_decisions" | "portal_handoffs"
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")

  // Modals state
  const [isRFIModalOpen, setIsRFIModalOpen] = useState(false)
  const [selectedSupplierForRFI, setSelectedSupplierForRFI] = useState(null)
  const [selectedSupplierForModal, setSelectedSupplierForModal] = useState(null)
  const [isDecisionModalOpen, setIsDecisionModalOpen] = useState(false)
  const [selectedSupplierForDecision, setSelectedSupplierForDecision] = useState(null)
  const [isHandoffModalOpen, setIsHandoffModalOpen] = useState(false)
  const [selectedSupplierForHandoff, setSelectedSupplierForHandoff] = useState(null)
  const [existingHandoffToEdit, setExistingHandoffToEdit] = useState(null)
  const [toastMessage, setToastMessage] = useState(null)

  const showToast = (msg) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 3500)
  }

  // Filtered RFIs
  const filteredInteractions = interactions.filter((item) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      const matchSup = (item.supplierName || "").toLowerCase().includes(q)
      const matchSub = (item.subject || "").toLowerCase().includes(q)
      if (!matchSup && !matchSub) return false
    }

    if (statusFilter !== "all" && item.status !== statusFilter) {
      return false
    }

    return true
  })

  // Metrics
  const totalRFIs = interactions.length
  const openRFIs = interactions.filter((i) => i.status === "Open").length
  const submittedRFIs = interactions.filter((i) => i.status === "Submitted").length
  const resolvedRFIs = interactions.filter((i) => i.status === "Resolved").length

  return (
    <div
      className="prism-page"
      style={{
        padding: "24px 32px",
        minHeight: "100vh",
        background: "var(--wl-bg, #FAF7F2)",
        color: "var(--wl-primary, #4A352F)",
      }}
    >
      <style>{CARD_CSS}</style>
      {/* Toast Notification */}
      {toastMessage && (
        <div
          style={{
            position: "fixed",
            bottom: "24px",
            right: "24px",
            zIndex: 1200,
            background: "#2E7D32",
            color: "#FFFFFF",
            padding: "12px 20px",
            borderRadius: "8px",
            boxShadow: "0 6px 20px rgba(0,0,0,0.18)",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            fontSize: "0.875rem",
            fontWeight: 500,
            animation: "fadeIn 0.2s ease-out",
          }}
        >
          <CheckCircle2 size={18} />
          {toastMessage}
        </div>
      )}

      {/* Page Header */}
      <div style={{ marginBottom: "24px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
          <MessageSquare size={26} color="var(--wl-primary, #4A352F)" />
          <h1 style={{ margin: 0, fontSize: "1.75rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
            Requests and replies
          </h1>
        </div>
        <p style={{ margin: 0, fontSize: "0.875rem", color: "var(--wl-text-muted, #8D6E63)", maxWidth: "800px" }}>
          Ask suppliers for information, read their replies, and keep your shortlist and decisions together.
        </p>
      </div>

      {/* Metrics Row */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: "16px",
          marginBottom: "24px",
        }}
      >
        <div style={{ background: "#FFFFFF", border: "1px solid var(--wl-border, #E6D7C3)", borderRadius: "10px", padding: "16px 20px" }}>
          <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--wl-text-muted, #8D6E63)", textTransform: "uppercase" }}>
            Requests sent
          </div>
          <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "var(--wl-primary, #4A352F)", marginTop: "4px" }}>
            {totalRFIs}
          </div>
          <div style={{ fontSize: "0.725rem", color: "var(--wl-text-muted, #A89482)", marginTop: "2px" }}>
            All together
          </div>
        </div>

        <div style={{ background: "#FFFFFF", border: "1px solid var(--wl-border, #E6D7C3)", borderRadius: "10px", padding: "16px 20px" }}>
          <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--wl-text-muted, #8D6E63)", textTransform: "uppercase" }}>
            Waiting for a reply
          </div>
          <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "#E65100", marginTop: "4px" }}>
            {openRFIs}
          </div>
          <div style={{ fontSize: "0.725rem", color: "var(--wl-text-muted, #A89482)", marginTop: "2px" }}>
            The supplier must reply
          </div>
        </div>

        <div style={{ background: "#FFFFFF", border: "1px solid var(--wl-border, #E6D7C3)", borderRadius: "10px", padding: "16px 20px" }}>
          <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--wl-text-muted, #8D6E63)", textTransform: "uppercase" }}>
            Replies to read
          </div>
          <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "#1565C0", marginTop: "4px" }}>
            {submittedRFIs}
          </div>
          <div style={{ fontSize: "0.725rem", color: "var(--wl-text-muted, #A89482)", marginTop: "2px" }}>
            Suppliers have answered
          </div>
        </div>

        <div style={{ background: "#FFFFFF", border: "1px solid var(--wl-border, #E6D7C3)", borderRadius: "10px", padding: "16px 20px" }}>
          <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--wl-text-muted, #8D6E63)", textTransform: "uppercase" }}>
            Shortlist
          </div>
          <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "#D4AF37", marginTop: "4px" }}>
            {shortlists.length}
          </div>
          <div style={{ fontSize: "0.725rem", color: "var(--wl-text-muted, #A89482)", marginTop: "2px" }}>
            Saved for later
          </div>
        </div>
      </div>

      {/* Main Tab Controls */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginBottom: "16px" }}>
        <button
          onClick={() => setActiveTab("rfis")}
          style={{
            padding: "9px 18px",
            borderRadius: "6px",
            border: activeTab === "rfis" ? "none" : "1px solid var(--wl-border, #C8B6A6)",
            background: activeTab === "rfis" ? "var(--wl-primary, #4A352F)" : "#FFFFFF",
            color: activeTab === "rfis" ? "var(--wl-bg, #FAF7F2)" : "var(--wl-text-muted, #6D4C41)",
            fontSize: "0.825rem",
            fontWeight: 600,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "6px",
          }}
        >
          <FileQuestion size={15} /> Requests ({totalRFIs})
        </button>

        <button
          onClick={() => setActiveTab("shortlists")}
          style={{
            padding: "9px 18px",
            borderRadius: "6px",
            border: activeTab === "shortlists" ? "none" : "1px solid var(--wl-border, #C8B6A6)",
            background: activeTab === "shortlists" ? "var(--wl-primary, #4A352F)" : "#FFFFFF",
            color: activeTab === "shortlists" ? "var(--wl-bg, #FAF7F2)" : "var(--wl-text-muted, #6D4C41)",
            fontSize: "0.825rem",
            fontWeight: 600,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "6px",
          }}
        >
          <Bookmark size={15} /> Shortlist ({shortlists.length})
        </button>

        <button
          onClick={() => setActiveTab("stage_decisions")}
          style={{
            padding: "9px 18px",
            borderRadius: "6px",
            border: activeTab === "stage_decisions" ? "none" : "1px solid var(--wl-border, #C8B6A6)",
            background: activeTab === "stage_decisions" ? "var(--wl-primary, #4A352F)" : "#FFFFFF",
            color: activeTab === "stage_decisions" ? "var(--wl-bg, #FAF7F2)" : "var(--wl-text-muted, #6D4C41)",
            fontSize: "0.825rem",
            fontWeight: 600,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "6px",
          }}
        >
          <FileCheck size={15} /> Decisions ({stageDecisions.length})
        </button>

        <button
          onClick={() => setActiveTab("portal_handoffs")}
          style={{
            padding: "9px 18px",
            borderRadius: "6px",
            border: activeTab === "portal_handoffs" ? "none" : "1px solid var(--wl-border, #C8B6A6)",
            background: activeTab === "portal_handoffs" ? "var(--wl-primary, #4A352F)" : "#FFFFFF",
            color: activeTab === "portal_handoffs" ? "var(--wl-bg, #FAF7F2)" : "var(--wl-text-muted, #6D4C41)",
            fontSize: "0.825rem",
            fontWeight: 600,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "6px",
          }}
        >
          <Building size={15} /> Registrations ({portalHandoffs.length})
        </button>
      </div>

      {/* TAB 1: ALL RFIs */}
      {activeTab === "rfis" && (
        <div>
          {/* Toolbar */}
          <div
            style={{
              background: "var(--wl-bg, #FAF7F2)",
              border: "1px solid var(--wl-border, #E6D7C3)",
              borderRadius: "10px",
              padding: "14px 18px",
              marginBottom: "16px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
            }}
          >
            <div style={{ position: "relative", minWidth: "260px", flex: 1, maxWidth: "380px" }}>
              <Search size={16} color="var(--wl-text-muted, #8D6E63)" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }} />
              <input
                type="text"
                placeholder="Search by supplier or subject"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: "100%",
                  padding: "8px 12px 8px 36px",
                  borderRadius: "6px",
                  border: "1px solid var(--wl-border, #C8B6A6)",
                  background: "#FFFFFF",
                  fontSize: "0.825rem",
                  color: "var(--wl-primary, #4A352F)",
                  boxSizing: "border-box",
                  outline: "none",
                }}
              />
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{
                  padding: "7px 12px",
                  borderRadius: "6px",
                  border: "1px solid var(--wl-border, #C8B6A6)",
                  background: "#FFFFFF",
                  fontSize: "0.775rem",
                  color: "var(--wl-primary, #4A352F)",
                }}
              >
                <option value="all">Any status</option>
                <option value="Open">Waiting for a reply</option>
                <option value="Submitted">Reply received</option>
                <option value="Under Review">Being checked</option>
                <option value="Resolved">Done</option>
              </select>
            </div>
          </div>

          {/* RFIs Table */}
          <div
            className="prism-fit"
            style={{
              background: "#FFFFFF",
              border: "1px solid var(--wl-border, #E6D7C3)",
              borderRadius: "10px",
              overflow: "hidden",
            }}
          >
            <table className="prism-cards" style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
              <thead>
                <tr style={{ background: "var(--wl-primary, #4A352F)", color: "var(--wl-bg, #FAF7F2)", fontSize: "0.8rem" }}>
                  <th style={{ padding: "12px 16px" }}>Supplier</th>
                  <th style={{ padding: "12px 16px" }}>About</th>
                  <th style={{ padding: "12px 16px" }}>Request</th>
                  <th style={{ padding: "12px 16px", textAlign: "center" }}>Status</th>
                  <th style={{ padding: "12px 16px" }}>Sent by</th>
                  <th style={{ padding: "12px 16px" }}>Reply by</th>
                  <th style={{ padding: "12px 16px", textAlign: "center" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredInteractions.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ padding: "36px", textAlign: "center", color: "var(--wl-text-muted, #8D6E63)", fontSize: "0.85rem" }}>
                      No requests to show.
                    </td>
                  </tr>
                ) : (
                  filteredInteractions.map((item, idx) => (
                    <tr
                      key={item.id}
                      style={{
                        borderBottom: "1px solid var(--wl-bg, #F0E6D8)",
                        background: idx % 2 === 0 ? "#FFFFFF" : "var(--wl-bg, #FAF7F2)",
                      }}
                    >
                      <td style={{ padding: "12px 16px", fontWeight: 600, color: "var(--wl-primary, #4A352F)", fontSize: "0.85rem" }}>
                        {item.supplierName}
                      </td>

                      <td data-label="About" style={{ padding: "12px 16px" }}>
                        <span
                          style={{
                          display: "inline-block",
                            background: "var(--wl-bg, #F5F0E1)",
                            color: "var(--wl-primary, #5D4037)",
                            padding: "3px 8px",
                            borderRadius: "12px",
                            fontSize: "0.725rem",
                            fontWeight: 500,
                          }}
                        >
                          {say(item.type)}
                        </span>
                      </td>

                      <td data-label="Request" style={{ padding: "12px 16px", maxWidth: "260px" }}>
                        <div style={{ fontSize: "0.825rem", fontWeight: 600, color: "var(--wl-primary, #4A352F)" }}>
                          {item.subject}
                        </div>
                        <div style={{ fontSize: "0.725rem", color: "var(--wl-text-muted, #8D6E63)", marginTop: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {item.details}
                        </div>
                        {item.responses && item.responses.length > 0 && (
                          <div style={{ fontSize: "0.7rem", color: "#2E7D32", marginTop: "4px", fontWeight: 500 }}>
                            ↳ Supplier replied (files: {item.responses[0].attachments?.length || 0})
                          </div>
                        )}
                      </td>

                      <td data-label="Status" style={{ padding: "12px 16px", textAlign: "center" }}>
                        <span
                          style={{
                          display: "inline-block",
                            padding: "3px 10px",
                            borderRadius: "12px",
                            fontSize: "0.725rem",
                            fontWeight: 700,
                            background:
                              item.status === "Resolved"
                                ? "#E8F5E9"
                                : item.status === "Submitted"
                                ? "#E3F2FD"
                                : item.status === "Under Review"
                                ? "#F3E5F5"
                                : "#FFF3E0",
                            color:
                              item.status === "Resolved"
                                ? "#2E7D32"
                                : item.status === "Submitted"
                                ? "#1565C0"
                                : item.status === "Under Review"
                                ? "#6A1B9A"
                                : "#E65100",
                          }}
                        >
                          {say(item.status)}
                        </span>
                      </td>

                      <td data-label="Sent by" style={{ padding: "12px 16px", fontSize: "0.775rem", color: "var(--wl-primary, #5D4037)" }}>
                        {item.createdBy}
                        <div style={{ fontSize: "0.7rem", color: "var(--wl-text-muted, #A89482)" }}>{item.buyerRole}</div>
                      </td>

                      <td data-label="Reply by" style={{ padding: "12px 16px", fontSize: "0.775rem", color: "var(--wl-primary, #5D4037)" }}>
                        {day(item.dueDate)}
                      </td>

                      <td data-label="Actions" style={{ padding: "12px 16px", textAlign: "center" }}>
                        <div style={{ display: "flex", justifyContent: "center", gap: "6px" }}>
                          {item.status === "Submitted" && (
                            <button
                              onClick={() => {
                                updateRFIStatus(item.id, "Resolved")
                                showToast(`"${item.subject}" marked as done.`)
                              }}
                              style={{
                                padding: "4px 8px",
                                background: "#2E7D32",
                                color: "#FFFFFF",
                                border: "none",
                                borderRadius: "4px",
                                fontSize: "0.725rem",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              Mark as done
                            </button>
                          )}

                          {item.status === "Open" && (
                            <button
                              onClick={() => {
                                updateRFIStatus(item.id, "Under Review")
                                showToast(`"${item.subject}" is now being checked.`)
                              }}
                              style={{
                                padding: "4px 8px",
                                background: "var(--wl-primary, #4A352F)",
                                color: "var(--wl-bg, #FAF7F2)",
                                border: "none",
                                borderRadius: "4px",
                                fontSize: "0.725rem",
                                fontWeight: 500,
                                cursor: "pointer",
                              }}
                            >
                              Start checking
                            </button>
                          )}

                          <button
                            onClick={() => {
                              setSelectedSupplierForModal({ id: item.supplierId, name: item.supplierName })
                            }}
                            style={{
                              padding: "4px 8px",
                              background: "transparent",
                              color: "var(--wl-primary, #4A352F)",
                              border: "1px solid var(--wl-border, #C8B6A6)",
                              borderRadius: "4px",
                              fontSize: "0.725rem",
                              cursor: "pointer",
                            }}
                          >
                            Open
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: SHORTLISTS */}
      {activeTab === "shortlists" && (
        <div
          className="prism-fit"
          style={{
            background: "#FFFFFF",
            border: "1px solid var(--wl-border, #E6D7C3)",
            borderRadius: "10px",
            overflow: "hidden",
          }}
        >
          <table className="prism-cards" style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
            <thead>
              <tr style={{ background: "var(--wl-primary, #4A352F)", color: "var(--wl-bg, #FAF7F2)", fontSize: "0.8rem" }}>
                <th style={{ padding: "12px 16px" }}>Supplier</th>
                <th style={{ padding: "12px 16px" }}>Category</th>
                <th style={{ padding: "12px 16px" }}>Location</th>
                <th style={{ padding: "12px 16px", textAlign: "center" }}>BIG Score</th>
                <th style={{ padding: "12px 16px", textAlign: "center" }}>Match</th>
                <th style={{ padding: "12px 16px" }}>Why and by whom</th>
                <th style={{ padding: "12px 16px", textAlign: "center" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {shortlists.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: "36px", textAlign: "center", color: "var(--wl-text-muted, #8D6E63)", fontSize: "0.85rem" }}>
                    No suppliers shortlisted yet. Add one from Preferred suppliers.
                  </td>
                </tr>
              ) : (
                shortlists.map((s, idx) => (
                  <tr
                    key={s.supplierId}
                    style={{
                      borderBottom: "1px solid var(--wl-bg, #F0E6D8)",
                      background: idx % 2 === 0 ? "#FFFFFF" : "var(--wl-bg, #FAF7F2)",
                    }}
                  >
                    <td style={{ padding: "12px 16px", fontWeight: 700, color: "var(--wl-primary, #4A352F)", fontSize: "0.85rem" }}>
                      {s.supplierName}
                    </td>

                    <td data-label="Category" style={{ padding: "12px 16px", fontSize: "0.8rem", color: "var(--wl-primary, #5D4037)" }}>
                      {given(s.offeringCategory)}
                    </td>

                    <td data-label="Location" style={{ padding: "12px 16px", fontSize: "0.8rem", color: "var(--wl-primary, #5D4037)" }}>
                      {given(s.location)}
                    </td>

                    <td data-label="BIG Score" style={{ padding: "12px 16px", textAlign: "center", fontWeight: 700 }}>
                      {scoreText(s.bigScore)}
                    </td>

                    <td data-label="Match" style={{ padding: "12px 16px", textAlign: "center", fontWeight: 700, color: "#2E7D32" }}>
                      {Number.isFinite(s.requirementFit) ? `${s.requirementFit}%` : "Not scored"}
                    </td>

                    <td data-label="Why and by whom" style={{ padding: "12px 16px", fontSize: "0.75rem", color: "var(--wl-text-muted, #6D4C41)" }}>
                      <div>{!s.reason || s.reason === "Qualified in Matched Suppliers" ? "Matches what you need" : s.reason}</div>
                      <div style={{ fontSize: "0.7rem", color: "var(--wl-text-muted, #A89482)" }}>
                        By <strong>{s.shortlistedBy}</strong> ({day(s.timestamp)})
                      </div>
                    </td>

                    <td data-label="Actions" style={{ padding: "12px 16px", textAlign: "center" }}>
                      <div style={{ display: "flex", justifyContent: "center", gap: "6px" }}>
                        <button
                          onClick={() => {
                            setSelectedSupplierForRFI({ id: s.supplierId, name: s.supplierName, offeringCategory: s.offeringCategory })
                            setIsRFIModalOpen(true)
                          }}
                          style={{
                            padding: "4px 8px",
                            background: "var(--wl-primary, #4A352F)",
                            color: "var(--wl-bg, #FAF7F2)",
                            border: "none",
                            borderRadius: "4px",
                            fontSize: "0.725rem",
                            fontWeight: 500,
                            cursor: "pointer",
                          }}
                        >
                          Ask for information
                        </button>

                        <button
                          onClick={() => {
                            removeFromShortlist(s.supplierId)
                            showToast(`${s.supplierName} removed from shortlist.`)
                          }}
                          style={{
                            padding: "4px 8px",
                            background: "transparent",
                            color: "#C62828",
                            border: "1px solid #FFCDD2",
                            borderRadius: "4px",
                            fontSize: "0.725rem",
                            cursor: "pointer",
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: STAGE-GATE AUDIT DECISIONS */}
      {activeTab === "stage_decisions" && (
        <div style={{ display: "grid", gap: "16px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
            }}
          >
            <div>
              <h2 style={{ fontSize: "1.1rem", fontWeight: 700, margin: 0, color: "var(--wl-primary, #4A352F)" }}>
                Your decisions about suppliers
              </h2>
              <div style={{ fontSize: "0.8rem", color: "var(--wl-text-muted, #8D6E63)", marginTop: "2px" }}>
                Who you approved, with what conditions, and why.
              </div>
            </div>

            <button
              onClick={() => {
                setSelectedSupplierForDecision(suppliers[0] || { id: "sup_general", name: "Select Supplier", offeringCategory: "Industrial" })
                setIsDecisionModalOpen(true)
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 16px",
                background: "var(--wl-primary, #4A352F)",
                color: "var(--wl-bg, #FAF7F2)",
                border: "none",
                borderRadius: "6px",
                fontSize: "0.825rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Plus size={15} /> Record a decision
            </button>
          </div>

          {stageDecisions.length === 0 ? (
            <div
              style={{
                background: "#FFFFFF",
                border: "1px solid var(--wl-border, #E6D7C3)",
                borderRadius: "10px",
                padding: "48px 20px",
                textAlign: "center",
              }}
            >
              <FileCheck size={36} color="var(--wl-border, #C8B6A6)" style={{ margin: "0 auto 12px" }} />
              <div style={{ fontSize: "0.95rem", fontWeight: 600, color: "var(--wl-primary, #4A352F)" }}>
                No decisions yet
              </div>
              <div style={{ fontSize: "0.8rem", color: "var(--wl-text-muted, #8D6E63)", marginTop: "4px" }}>
                Record a decision when you approve or turn down a supplier.
              </div>
            </div>
          ) : (
            <div style={{ display: "grid", gap: "12px" }}>
              {stageDecisions.map((dec) => {
                const isApproved = dec.outcome === "Approved"
                const isConditional = dec.outcome === "Conditional"
                const isRejected = dec.outcome === "Rejected"

                const outcomeColor = isApproved ? "#2E7D32" : isConditional ? "#D4AF37" : "#C62828"
                const outcomeBg = isApproved
                  ? "rgba(46, 125, 50, 0.12)"
                  : isConditional
                  ? "rgba(212, 175, 55, 0.18)"
                  : "rgba(198, 40, 40, 0.12)"

                return (
                  <div
                    key={dec.id}
                    style={{
                      background: "#FFFFFF",
                      border: "1px solid var(--wl-border, #E6D7C3)",
                      borderRadius: "10px",
                      padding: "18px 22px",
                      boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "8px", flexWrap: "wrap", gap: "10px" }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <span style={{ fontSize: "1rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                            {dec.supplierName}
                          </span>
                          <span style={{ fontSize: "0.75rem", color: "var(--wl-text-muted, #8D6E63)" }}>
                            · {dec.supplierCategory}
                          </span>
                        </div>
                        <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--wl-text-muted, #6D4C41)", marginTop: "2px" }}>
                          Gate: {dec.gateType}
                        </div>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <span
                          style={{
                            padding: "4px 12px",
                            borderRadius: "12px",
                            background: outcomeBg,
                            color: outcomeColor,
                            fontSize: "0.75rem",
                            fontWeight: 700,
                            display: "flex",
                            alignItems: "center",
                            gap: "5px",
                          }}
                        >
                          {isApproved && <CheckCircle2 size={13} />}
                          {isConditional && <AlertTriangle size={13} />}
                          {isRejected && <XCircle size={13} />}
                          {say(dec.outcome)}
                        </span>

                        <span style={{ fontSize: "0.72rem", color: "var(--wl-text-muted, #A89482)" }}>
                          {day(dec.timestamp)}
                        </span>
                      </div>
                    </div>

                    <div style={{ fontSize: "0.825rem", color: "var(--wl-primary, #4A352F)", lineHeight: "1.45", marginBottom: "10px" }}>
                      <strong>Reason:</strong> {dec.justification}
                    </div>

                    {dec.conditionalRequirements && (
                      <div
                        style={{
                          background: "var(--wl-bg, #FFF8F0)",
                          border: "1px solid var(--wl-border, #E8D5C4)",
                          borderRadius: "6px",
                          padding: "8px 12px",
                          marginBottom: "10px",
                          fontSize: "0.775rem",
                          color: "var(--wl-primary, #5D4037)",
                        }}
                      >
                        <strong>Conditions:</strong> {dec.conditionalRequirements}
                      </div>
                    )}

                    {dec.rejectionCode && (
                      <div
                        style={{
                          background: "#FFEBEE",
                          border: "1px solid #FFCDD2",
                          borderRadius: "6px",
                          padding: "8px 12px",
                          marginBottom: "10px",
                          fontSize: "0.775rem",
                          color: "#C62828",
                        }}
                      >
                        <strong>Why not:</strong> {say(dec.rejectionCode)}
                      </div>
                    )}

                    <div style={{ display: "flex", flexWrap: "wrap", gap: "18px", fontSize: "0.725rem", color: "var(--wl-text-muted, #8D6E63)", paddingTop: "8px", borderTop: "1px dashed var(--wl-border, #E8D5C4)" }}>
                      <div>
                        <strong>Decided by:</strong> {dec.approver}
                      </div>
                      {dec.reviewer && (
                        <div>
                          <strong>Checked by:</strong> {dec.reviewer}
                        </div>
                      )}
                      <div>
                        <strong>Reference:</strong> #{dec.id}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: EXTERNAL PORTAL HANDOFFS */}
      {activeTab === "portal_handoffs" && (
        <div style={{ display: "grid", gap: "16px" }}>
          {/* Zero Scraping Security Notice */}
          <div
            style={{
              background: "var(--wl-bg, #FFF8F0)",
              border: "1px solid var(--wl-border, #E8D5C4)",
              borderRadius: "8px",
              padding: "12px 16px",
              display: "flex",
              alignItems: "flex-start",
              gap: "12px",
            }}
          >
            <ShieldCheck size={20} color="#2E7D32" style={{ flexShrink: 0, marginTop: "2px" }} />
            <div>
              <div style={{ fontSize: "0.825rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                Suppliers register on your own page
              </div>
              <div style={{ fontSize: "0.75rem", color: "var(--wl-text-muted, #6D4C41)", marginTop: "2px", lineHeight: "1.4" }}>
                BIG helps you find and check suppliers. 
                They register on your supplier page, not here. 
                BIG never asks for or keeps those passwords.
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
            }}
          >
            <div>
              <h2 style={{ fontSize: "1.1rem", fontWeight: 700, margin: 0, color: "var(--wl-primary, #4A352F)" }}>
                Registrations with you
              </h2>
              <div style={{ fontSize: "0.8rem", color: "var(--wl-text-muted, #8D6E63)", marginTop: "2px" }}>
                Which suppliers are registering, and how far they are.
              </div>
            </div>

            <button
              onClick={() => {
                setSelectedSupplierForHandoff(suppliers[0] || { id: "sup_general", name: "Select Supplier", offeringCategory: "General" })
                setExistingHandoffToEdit(null)
                setIsHandoffModalOpen(true)
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 16px",
                background: "var(--wl-primary, #4A352F)",
                color: "var(--wl-bg, #FAF7F2)",
                border: "none",
                borderRadius: "6px",
                fontSize: "0.825rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Plus size={15} /> Start a registration
            </button>
          </div>

          {portalHandoffs.length === 0 ? (
            <div
              style={{
                background: "#FFFFFF",
                border: "1px solid var(--wl-border, #E6D7C3)",
                borderRadius: "10px",
                padding: "48px 20px",
                textAlign: "center",
              }}
            >
              <Building size={36} color="var(--wl-border, #C8B6A6)" style={{ margin: "0 auto 12px" }} />
              <div style={{ fontSize: "0.95rem", fontWeight: 600, color: "var(--wl-primary, #4A352F)" }}>
                No registrations yet
              </div>
              <div style={{ fontSize: "0.8rem", color: "var(--wl-text-muted, #8D6E63)", marginTop: "4px" }}>
                Start one when a supplier is ready to register with you.
              </div>
            </div>
          ) : (
            <div style={{ display: "grid", gap: "12px" }}>
              {portalHandoffs.map((handoff) => (
                <div
                  key={handoff.id}
                  style={{
                    background: "#FFFFFF",
                    border: "1px solid var(--wl-border, #E6D7C3)",
                    borderRadius: "10px",
                    padding: "18px 22px",
                    boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "10px", flexWrap: "wrap", gap: "10px" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontSize: "1rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                          {handoff.supplierName}
                        </span>
                        <span style={{ fontSize: "0.75rem", color: "var(--wl-text-muted, #8D6E63)" }}>
                          · {handoff.supplierCategory}
                        </span>
                      </div>
                      <div style={{ fontSize: "0.8rem", color: "var(--wl-primary, #5D4037)", marginTop: "2px" }}>
                        Reference: <strong>{handoff.referenceNumber || "Not given yet"}</strong>
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <select
                        value={handoff.status}
                        onChange={(e) => updatePortalHandoffStatus(handoff.id, e.target.value)}
                        style={{
                          padding: "5px 10px",
                          borderRadius: "6px",
                          border: "1px solid var(--wl-border, #C8B6A6)",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          color: "var(--wl-primary, #4A352F)",
                          background: "var(--wl-bg, #FAF7F2)",
                        }}
                      >
                        <option value="Invited to External Portal">{say("Invited to External Portal")}</option>
                        <option value="Pending Supplier Submission">{say("Pending Supplier Submission")}</option>
                        <option value="Submitted to External Portal">{say("Submitted to External Portal")}</option>
                        <option value="Under Buyer Vendor Master Review">{say("Under Buyer Vendor Master Review")}</option>
                        <option value="Approved - Vendor Code Active">{say("Approved - Vendor Code Active")}</option>
                        <option value="Registration Rejected / On Hold">{say("Registration Rejected / On Hold")}</option>
                      </select>

                      <a
                        href={handoff.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "4px",
                          padding: "5px 10px",
                          background: "var(--wl-bg, #FAF7F2)",
                          border: "1px solid var(--wl-border, #C8B6A6)",
                          borderRadius: "6px",
                          color: "var(--wl-primary, #4A352F)",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          textDecoration: "none",
                        }}
                      >
                        Registration page <ExternalLink size={12} />
                      </a>

                      <button
                        onClick={() => {
                          setSelectedSupplierForHandoff({
                            id: handoff.supplierId,
                            name: handoff.supplierName,
                            offeringCategory: handoff.supplierCategory,
                          })
                          setExistingHandoffToEdit(handoff)
                          setIsHandoffModalOpen(true)
                        }}
                        style={{
                          padding: "5px 10px",
                          background: "var(--wl-primary, #4A352F)",
                          border: "none",
                          borderRadius: "6px",
                          color: "var(--wl-bg, #FAF7F2)",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Change
                      </button>
                    </div>
                  </div>

                  {handoff.notes && (
                    <div style={{ fontSize: "0.8rem", color: "var(--wl-primary, #4A352F)", marginBottom: "8px" }}>
                      <strong>Notes:</strong> {handoff.notes}
                    </div>
                  )}

                  <div style={{ fontSize: "0.72rem", color: "var(--wl-text-muted, #8D6E63)" }}>
                    Last changed {day(handoff.updatedAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* RFI Modal */}
      {isRFIModalOpen && (
        <RFIDialogModal
          isOpen={isRFIModalOpen}
          onClose={() => {
            setIsRFIModalOpen(false)
            setSelectedSupplierForRFI(null)
          }}
          supplier={selectedSupplierForRFI}
          onSubmitRFI={async (payload) => {
            const saved = await createRFI(payload)
            if (saved) showToast(`Request sent to ${payload.supplierName}.`)
            return !!saved
          }}
        />
      )}

      {/* Procurement Supplier Dossier Modal */}
      {selectedSupplierForModal && (
        <ProcurementSupplierModal
          supplier={selectedSupplierForModal}
          isOpen={!!selectedSupplierForModal}
          onClose={() => setSelectedSupplierForModal(null)}
          onOpenRFI={(s) => {
            setSelectedSupplierForRFI(s)
            setIsRFIModalOpen(true)
          }}
          supplierInteractions={interactions.filter((i) => i.supplierId === selectedSupplierForModal.id)}
        />
      )}

      {/* Stage-Gate Governance Decision Modal */}
      {isDecisionModalOpen && selectedSupplierForDecision && (
        <StageDecisionModal
          isOpen={isDecisionModalOpen}
          onClose={() => {
            setIsDecisionModalOpen(false)
            setSelectedSupplierForDecision(null)
          }}
          supplier={selectedSupplierForDecision}
          buyerProfile={buyerProfile}
          onSaveDecision={async (dec) => {
            const saved = await recordStageDecision(dec)
            if (saved) showToast(`Decision for ${dec.supplierName} saved.`)
            return !!saved
          }}
        />
      )}

      {/* External Portal Handoff Modal */}
      {isHandoffModalOpen && selectedSupplierForHandoff && (
        <PortalRegistrationModal
          isOpen={isHandoffModalOpen}
          onClose={() => {
            setIsHandoffModalOpen(false)
            setSelectedSupplierForHandoff(null)
            setExistingHandoffToEdit(null)
          }}
          supplier={selectedSupplierForHandoff}
          buyerProfile={buyerProfile}
          existingHandoff={existingHandoffToEdit}
          onSaveHandoff={async (handoff) => {
            const saved = await recordPortalHandoff(handoff)
            if (saved) showToast(`Registration for ${handoff.supplierName} saved.`)
            return !!saved
          }}
        />
      )}
    </div>
  )
}

"use client"

import React, { useState, useMemo } from "react"
import {
  FileText,
  Plus,
  Search,
  X,
  Pencil,
  Users,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Lock,
  Unlock,
} from "lucide-react"

import { bidMatch, useProcurementTenders, getTodayDateString } from "../hooks/useProcurementTenders"
import BigScoreBreakdownModal from "../MatchedSuppliers/BigScoreBreakdownModal"
import PassportBreakdownModal from "../MatchedSuppliers/PassportBreakdownModal"
import MatchReasonDrawer from "../MatchedSuppliers/MatchReasonDrawer"
import ProcurementSupplierModal from "../SupplierDetail/ProcurementSupplierModal"
import { day, dayAndTime } from "../data/words"
import { RESPONSE_CHOICES, showRand, tenderCloses } from "../../opportunities/corporateTenders"
import TenderForm, { mainButton, plainButton } from "./TenderForm"
import BidDetail from "./BidDetail"
import { CARD_CSS } from "../data/cardCss"
import { STATUS } from "../../design/kit"

const sealedText = { margin: 0, padding: "18px 0", fontSize: "0.95rem", lineHeight: 1.55, color: "var(--wl-text, #4A352F)" }

const bidsLabel = (t) => (t.outside ? "Outside BIG" : t.sealed ? "Sealed" : t.bidsWait === "failed" ? "Bids not loaded" : t.bidsWait ? "Loading bids" : `${t.bidsCount} ${t.bidsCount === 1 ? "bid" : "bids"}`)

function ScorePill({ value, highlight = false, onClick, title }) {
  const known = value !== null && value !== undefined && Number.isFinite(Number(value))
  const num = known ? Number(value) : 0
  const color = num >= 80 ? "#166534" : num >= 60 ? "#B45309" : "#B91C1C"
  const bg = num >= 80 ? "#ECFDF5" : num >= 60 ? "#FFFBEB" : "#FEF2F2"
  const border = num >= 80 ? "#A7F3D0" : num >= 60 ? "#FDE68A" : "#FECACA"

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      style={{
        padding: highlight ? "5px 12px" : "4px 10px",
        borderRadius: "999px",
        border: `1px solid ${border}`,
        background: bg,
        color,
        fontWeight: highlight ? 800 : 700,
        fontSize: highlight ? "0.82rem" : "0.78rem",
        cursor: onClick ? "pointer" : "default",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        minWidth: "54px",
      }}
    >
      {known ? `${num}%` : "Not scored"}
    </button>
  )
}

function PassportBadge({ supplier, onClick }) {
  const status = supplier?.passportStatus || "In Review"
  const isGreen = status === "Active"
  const isRed = status === "Gap Identified"
  const bg = isGreen ? "#ECFDF5" : isRed ? "#FEF2F2" : "#FFFBEB"
  const color = isGreen ? "#166534" : isRed ? "#B91C1C" : "#B45309"
  const border = isGreen ? "#A7F3D0" : isRed ? "#FECACA" : "#FDE68A"

  return (
    <button
      type="button"
      onClick={onClick}
      title="See which documents are missing"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "5px",
        padding: "4px 10px",
        borderRadius: "999px",
        border: `1px solid ${border}`,
        background: bg,
        color,
        fontSize: "0.75rem",
        fontWeight: 700,
        cursor: "pointer",
        whiteSpace: "nowrap",
      }}
    >
      {isGreen ? <ShieldCheck size={13} /> : isRed ? <AlertTriangle size={13} /> : <Clock size={13} />}
      {supplier?.passportLabel || status}
    </button>
  )
}

export default function ProcurementRequestsPage() {
  const { tenders, addTender, updateTender, openTenderBids, shared, hasName, preferredCount, askedDocuments } = useProcurementTenders()

  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all") // "all" | "Open" | "Closed"
  const [departmentFilter, setDepartmentFilter] = useState("all")

  // Tender Overview / Edit / Add Modal state
  const [selectedTenderId, setSelectedTenderId] = useState(null)
  const [modalMode, setModalMode] = useState(null) // null | "overview" | "edit" | "create"
  const [openBid, setOpenBid] = useState(null)
  const [opening, setOpening] = useState(null) // null | "ask" | "busy"

  const [said, setSaid] = useState("") // what just happened, until it is closed or another tender is opened

  // Bids / Respondents Modal state
  const [bidsTenderId, setBidsTenderId] = useState(null)

  // Existing BIG Marketplace Supplier Breakdown Modals
  const [selectedSupplierForDetail, setSelectedSupplierForDetail] = useState(null)
  const [selectedSupplierForBigScore, setSelectedSupplierForBigScore] = useState(null)
  const [selectedSupplierForMatch, setSelectedSupplierForMatch] = useState(null)
  const [selectedSupplierForPassport, setSelectedSupplierForPassport] = useState(null)

  const activeTender = useMemo(
    () => tenders.find((t) => t.id === selectedTenderId) || null,
    [tenders, selectedTenderId]
  )

  const activeBidsTender = useMemo(
    () => tenders.find((t) => t.id === bidsTenderId) || null,
    [tenders, bidsTenderId]
  )

  const departments = useMemo(() => {
    const set = new Set()
    tenders.forEach((t) => {
      if (t.department) set.add(t.department)
    })
    return Array.from(set).sort()
  }, [tenders])

  const filteredTenders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return tenders.filter((t) => {
      if (q) {
        const hay = `${t.tenderName || ""} ${t.tenderNumber || ""} ${t.department || ""}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      if (statusFilter !== "all" && t.computedStatus !== statusFilter) return false
      if (departmentFilter !== "all" && t.department !== departmentFilter) return false
      return true
    })
  }, [tenders, searchQuery, statusFilter, departmentFilter])

  const openCreateModal = () => {
    setSaid("")
    setSelectedTenderId(null)
    setModalMode("create")
  }

  const openOverviewModal = (tender) => {
    setSelectedTenderId(tender.id)
    setModalMode("overview")
  }

  const switchToEditMode = (tender) => {
    setSaid("")
    setSelectedTenderId(tender.id)
    setModalMode("edit")
  }

  const closeBids = () => {
    setBidsTenderId(null)
    setOpening(null)
  }

  const closeTenderModal = () => {
    setModalMode(null)
    setSelectedTenderId(null)
  }

  const handleSaveForm = (publish) => async (form) => {
    const saved = modalMode === "create" ? await addTender(form, { publish }) : await updateTender(selectedTenderId, form, { publish })
    if (saved) {
      modalMode === "create" ? closeTenderModal() : setModalMode("overview")
      if (shared) {
        setSaid(publish
          ? form.audience === "preferred_suppliers" ? `Published. ${preferredCount} preferred ${preferredCount === 1 ? "supplier" : "suppliers"} can see it now.` : "Published. Suppliers can see it now."
          : activeTender?.publishedAt ? "Saved. Suppliers see the change now." : "Saved as a draft. Only you can see it.")
      }
    }
    return saved
  }

  const handleToggleManualClose = (tender) => {
    if (tender.statusOverride === "Closed") {
      updateTender(tender.id, { statusOverride: null })
    } else {
      updateTender(tender.id, { statusOverride: "Closed" })
    }
  }

  const todayStr = getTodayDateString()

  return (
    <div
      className="prism-page"
      style={{
        padding: "24px 32px",
        minHeight: "100vh",
        background: "var(--wl-bg, #FAF7F2)",
        color: "var(--wl-text, #4A352F)",
      }}
    >
      <style>{CARD_CSS}</style>
      <div role="status" style={{ position: "fixed", top: 16, left: 16, right: 16, margin: "0 auto", maxWidth: 560, zIndex: 2000, pointerEvents: "none" }}>
        {said && (
          <div style={{ pointerEvents: "auto", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, padding: "10px 16px", borderRadius: 8, background: "var(--wl-surface, #FFFFFF)", color: "var(--wl-text, #4A352F)", border: "1px solid var(--wl-border, #E4E4E4)", borderLeft: `4px solid ${STATUS.good}`, boxShadow: "0 6px 20px rgba(28, 28, 28, 0.16)", fontSize: 14 }}>
            <span>{said}</span>
            <button type="button" onClick={() => setSaid("")} style={plainButton}>Close</button>
          </div>
        )}
      </div>
      {/* Page Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "12px",
          marginBottom: "20px",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
            <FileText size={24} color="var(--wl-primary, #4A352F)" />
            <h1 style={{ margin: 0, fontSize: "1.65rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
              Tenders
            </h1>
          </div>
          <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--wl-text-muted, #8D6E63)" }}>
            Your tenders, their closing dates and the bids you receive.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          style={{
            padding: "10px 18px",
            background: "var(--wl-primary, #4A352F)",
            color: "#FFFFFF",
            border: "none",
            borderRadius: "8px",
            fontSize: "0.85rem",
            fontWeight: 700,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
          }}
        >
          <Plus size={16} /> Add a tender
        </button>
      </div>

      {/* Main Tenders Table Card */}
      <div
        style={{
          background: "var(--wl-surface, #FFFFFF)",
          border: "1px solid var(--wl-border, #E6D7C3)",
          borderRadius: "10px",
          overflow: "hidden",
        }}
      >
        {/* Filter Bar */}
        <div
          style={{
            padding: "16px 20px",
            borderBottom: "1px solid var(--wl-border, #E6D7C3)",
            display: "flex",
            gap: "12px",
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <div style={{ position: "relative", flex: "1 1 280px" }}>
            <Search
              size={15}
              color="var(--wl-text-muted, #8D6E63)"
              style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)" }}
            />
            <input
              type="text"
              placeholder="Search by name, number or department"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: "100%",
                padding: "9px 12px 9px 34px",
                borderRadius: "7px",
                border: "1px solid var(--wl-border, #D7CCC8)",
                fontSize: "0.85rem",
                color: "var(--wl-text, #4A352F)",
                background: "#FFFFFF",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </div>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            style={filterSelectStyle}
          >
            <option value="all">All departments</option>
            {departments.map((dep) => (
              <option key={dep} value={dep}>
                {dep}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={filterSelectStyle}
          >
            <option value="all">Any status</option>
            <option value="Open">Open</option>
            <option value="Closed">Closed</option>
            {shared && <option value="Draft">Draft</option>}
          </select>
        </div>

        {/* Tenders Table */}
        <div className="prism-fit" style={{ overflowX: "auto" }}>
          <table className="prism-cards" style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "0.85rem" }}>
            <thead>
              <tr
                style={{
                  background: "var(--wl-primary, #4A352F)",
                  color: "#FFFFFF",
                }}
              >
                <th style={thStyle}>Tender</th>
                <th style={thStyle}>Number</th>
                <th style={thStyle}>Department</th>
                <th style={thStyle}>Briefing</th>
                <th style={thStyle}>Closes</th>
                <th style={thStyle}>New closing date</th>
                <th style={thStyle}>Status</th>
                <th style={{ ...thStyle, textAlign: "center" }}>Bids</th>
              </tr>
            </thead>
            <tbody>
              {filteredTenders.map((tender) => {
                const isOpen = tender.computedStatus === "Open"
                return (
                  <tr
                    key={tender.id}
                    style={{
                      borderBottom: "1px solid var(--wl-border, #EFE7DC)",
                      transition: "background 0.12s ease",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "var(--wl-bg, #FAF7F2)")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    {/* 1. Tender Name (Clickable -> Overview & Edit) */}
                    <td style={{ padding: "14px 16px" }}>
                      <button
                        type="button"
                        onClick={() => openOverviewModal(tender)}
                        style={{
                          background: "none",
                          border: "none",
                          padding: 0,
                          textAlign: "left",
                          fontWeight: 700,
                          fontSize: "0.88rem",
                          color: "var(--wl-primary, #4A352F)",
                          cursor: "pointer",
                          textDecoration: "underline",
                          textUnderlineOffset: "3px",
                        }}
                      >
                        {tender.tenderName}
                      </button>
                    </td>

                    {/* 2. Tender number */}
                    <td data-label="Number" style={{ padding: "14px 16px", fontWeight: 600, whiteSpace: "nowrap" }}>
                      {tender.tenderNumber || "—"}
                    </td>

                    {/* 3. Department */}
                    <td data-label="Department" style={{ padding: "14px 16px", color: "var(--wl-text-muted, #6D4C41)" }}>
                      {tender.department || "—"}
                    </td>

                    {/* 4. Briefing Date */}
                    <td data-label="Briefing" style={{ padding: "14px 16px", whiteSpace: "nowrap" }}>
                      {day(tender.briefingDate, "—")}
                    </td>

                    {/* 5. Due Date */}
                    <td data-label="Closes" style={{ padding: "14px 16px", whiteSpace: "nowrap" }}>
                      {tender.revisedDueDate ? <s>{day(tender.dueDate, "—")}</s> : day(tender.dueDate, "—")}
                    </td>

                    {/* 6. Revised Due Date */}
                    <td data-label="New closing date" style={{ padding: "14px 16px", whiteSpace: "nowrap", fontWeight: tender.revisedDueDate ? 700 : 400 }}>
                      {day(tender.revisedDueDate, "—")}
                    </td>

                    {/* 7. Status */}
                    <td data-label="Status" style={{ padding: "14px 16px", whiteSpace: "nowrap" }}>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "4px 10px",
                          borderRadius: "999px",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          background: isOpen ? "#ECFDF5" : "#F3F4F6",
                          color: isOpen ? "#166534" : "#4B5563",
                          border: `1px solid ${isOpen ? "#A7F3D0" : "#D1D5DB"}`,
                        }}
                      >
                        <span
                          style={{
                            width: "6px",
                            height: "6px",
                            borderRadius: "50%",
                            background: isOpen ? "#16A34A" : "#6B7280",
                          }}
                        />
                        {tender.computedStatus}
                      </span>
                    </td>

                    {/* 8. Bids (Clickable Respondents Count) */}
                    <td data-label="Bids" style={{ padding: "14px 16px", textAlign: "center", whiteSpace: "nowrap" }}>
                      <button
                        type="button"
                        onClick={() => setBidsTenderId(tender.id)}
                        style={{
                          padding: "5px 12px",
                          borderRadius: "999px",
                          border: "1px solid var(--wl-border, #D7CCC8)",
                          background: "var(--wl-bg, #FAF7F2)",
                          color: "var(--wl-primary, #4A352F)",
                          fontWeight: 700,
                          fontSize: "0.78rem",
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        <Users size={13} />
                        {bidsLabel(tender)}
                      </button>
                    </td>
                  </tr>
                )
              })}

              {filteredTenders.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    style={{
                      padding: "36px 20px",
                      textAlign: "center",
                      color: "var(--wl-text-muted, #8D6E63)",
                      fontSize: "0.88rem",
                    }}
                  >
                    {tenders.length ? "No tenders match the current filter." : "No tenders yet. Press Add a tender to publish your first one."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ──────────────────────────────────────────────────────────────────────
          MODAL 1: TENDER OVERVIEW / EDIT / ADD MODAL
         ────────────────────────────────────────────────────────────────────── */}
      {modalMode && (
        <div style={backdropStyle} onClick={closeTenderModal}>
          <div
            style={{
              ...modalCardStyle,
              maxWidth: "640px",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: "18px 24px",
                borderBottom: "1px solid var(--wl-border, #E6D7C3)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    color: "var(--wl-text-muted, #8D6E63)",
                  }}
                >
                  {modalMode === "create"
                    ? "New tender"
                    : modalMode === "edit"
                    ? "Change tender"
                    : activeTender?.tenderNumber || "Tender"}
                </div>
                <h2 style={{ margin: "2px 0 0", fontSize: "1.2rem", fontWeight: 800, color: "var(--wl-primary, #4A352F)" }}>
                  {modalMode === "create"
                    ? "Add a tender"
                    : activeTender?.tenderName || "Tender"}
                </h2>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {modalMode === "overview" && activeTender && !activeTender.takenDown && !activeTender.paused && !activeTender.opened && (
                  <button
                    type="button"
                    onClick={() => switchToEditMode(activeTender)}
                    style={{
                      padding: "7px 14px",
                      borderRadius: "7px",
                      border: "1px solid var(--wl-border, #D7CCC8)",
                      background: "#FFFFFF",
                      color: "var(--wl-primary, #4A352F)",
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <Pencil size={13} /> Edit
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeTenderModal}
                  style={iconCloseBtn}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* OVERVIEW BODY */}
            {modalMode === "overview" && activeTender && (
              <div style={{ padding: "22px 24px", display: "flex", flexDirection: "column", gap: "18px" }}>
                <div
                  className="prism-form-row"
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                    gap: "12px",
                  }}
                >
                  <InfoCell label="Number" value={activeTender.tenderNumber} />
                  <InfoCell label="Department" value={activeTender.department || "—"} />
                  <InfoCell
                    label="Status"
                    value={
                      activeTender.isManuallyClosed
                        ? "Closed by you"
                        : activeTender.computedStatus
                    }
                  />
                  <InfoCell label="Briefing" value={day(activeTender.briefingDate, "—")} />
                  <InfoCell label="Closes" value={day(activeTender.dueDate, "—")} />
                  <InfoCell label="New closing date" value={day(activeTender.revisedDueDate, "—")} />
                  {activeTender.publishedAt && (
                    <>
                      <InfoCell label="Closing time" value={dayAndTime(tenderCloses(activeTender), "—").split(", ")[1] || "—"} />
                      <InfoCell label="Buying" value={activeTender.category} />
                      <InfoCell label="Where" value={activeTender.province === "National" ? "Anywhere in South Africa" : activeTender.province} />
                      <InfoCell label="Highest value" value={activeTender.value ? showRand(activeTender.value) : "Not given"} />
                      <InfoCell label="Who can see it" value={activeTender.audience === "preferred_suppliers" ? "Preferred suppliers only" : "All matching SMEs/NGOs"} />
                      <InfoCell label="How they respond" value={(RESPONSE_CHOICES.find(([v]) => v === activeTender.respondBy) || RESPONSE_CHOICES[0])[1]} />
                    </>
                  )}
                </div>

                {activeTender.overview && (
                  <div
                    style={{
                      padding: "14px 16px",
                      borderRadius: "8px",
                      background: "var(--wl-bg, #FAF7F2)",
                      border: "1px solid var(--wl-border, #E6D7C3)",
                    }}
                  >
                    <div style={{ fontSize: "0.74rem", fontWeight: 700, color: "var(--wl-text-muted, #8D6E63)", marginBottom: "6px", textTransform: "uppercase" }}>
                      Overview
                    </div>
                    <div style={{ fontSize: "0.86rem", lineHeight: 1.5, color: "var(--wl-text, #4A352F)" }}>
                      {activeTender.overview}
                    </div>
                  </div>
                )}

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "10px",
                    paddingTop: "8px",
                    borderTop: "1px solid var(--wl-border, #E6D7C3)",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      const id = activeTender.id
                      closeTenderModal()
                      setBidsTenderId(id)
                    }}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "7px",
                      border: "1px solid var(--wl-border, #D7CCC8)",
                      background: "var(--wl-bg, #FAF7F2)",
                      color: "var(--wl-primary, #4A352F)",
                      fontWeight: 700,
                      fontSize: "0.82rem",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <Users size={14} /> {activeTender.sealed || activeTender.outside || activeTender.bidsWait ? "About the bids" : `View ${bidsLabel(activeTender)}`}
                  </button>

                  {/* Manual Status Override Action */}
                  {activeTender.takenDown ? (
                    <span role="status" style={{ fontSize: "0.85rem", color: "#B3261E" }}>BIG has taken this tender down, so suppliers can't see it. Contact BIG to find out why.</span>
                  ) : activeTender.paused ? (
                    <span role="status" style={{ fontSize: "0.85rem", color: "var(--wl-text-muted, #6D4C41)" }}>Paused while your account is being deleted, so suppliers can't see it. Bids already sent are kept. Choose Keep my account to show it again.</span>
                  ) : activeTender.computedStatus === "Draft" ? (
                    <span style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center", fontSize: "0.85rem", color: "var(--wl-text-muted, #6D4C41)" }}>
                      Suppliers can't see it yet.
                      <button type="button" onClick={() => switchToEditMode(activeTender)} style={mainButton}>Finish and publish</button>
                    </span>
                  ) : activeTender.opened ? (
                    <span style={{ fontSize: "0.85rem", color: "var(--wl-text-muted, #6D4C41)" }}>You've opened the bids, so this tender can't be changed or opened again.</span>
                  ) : activeTender.computedStatus === "Open" ? (
                    <button
                      type="button"
                      onClick={() => handleToggleManualClose(activeTender)}
                      style={{
                        padding: "8px 14px",
                        borderRadius: "7px",
                        border: "1px solid #FECACA",
                        background: "#FEF2F2",
                        color: "#B91C1C",
                        fontWeight: 700,
                        fontSize: "0.82rem",
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <Lock size={14} /> Close this tender
                    </button>
                  ) : activeTender.statusOverride === "Closed" &&
                    (((activeTender.revisedDueDate || "").trim() || (activeTender.dueDate || "").trim()) >= todayStr) ? (
                    <button
                      type="button"
                      onClick={() => handleToggleManualClose(activeTender)}
                      style={{
                        padding: "8px 14px",
                        borderRadius: "7px",
                        border: "1px solid #A7F3D0",
                        background: "#ECFDF5",
                        color: "#166534",
                        fontWeight: 700,
                        fontSize: "0.82rem",
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <Unlock size={14} /> Open again
                    </button>
                  ) : (
                    <span style={{ fontSize: "0.78rem", color: "var(--wl-text-muted, #8D6E63)" }}>
                      The closing date has passed. To open it again, press Edit and give a new closing date.
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* CREATE / EDIT FORM BODY */}
            {(modalMode === "create" || modalMode === "edit") && (
              <TenderForm
                key={selectedTenderId || "new"}
                tender={modalMode === "edit" ? activeTender : null}
                shared={shared}
                hasName={hasName}
                askedDocuments={askedDocuments}
                preferredCount={preferredCount}
                onSave={handleSaveForm(false)}
                onPublish={handleSaveForm(true)}
                onCancel={() => (modalMode === "edit" && activeTender ? setModalMode("overview") : closeTenderModal())}
              />
            )}
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────────────────
          MODAL 2: BIDS / RESPONDENTS TABLE MODAL (Includes Bid Score)
         ────────────────────────────────────────────────────────────────────── */}
      {activeBidsTender && (
        <div style={backdropStyle} onClick={closeBids}>
          <div
            style={{
              ...modalCardStyle,
              maxWidth: "1040px",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                padding: "18px 24px",
                borderBottom: "1px solid var(--wl-border, #E6D7C3)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    color: "var(--wl-text-muted, #8D6E63)",
                  }}
                >
                  {[activeBidsTender.tenderNumber, activeBidsTender.department].filter(Boolean).join(" • ")}
                </div>
                <h2 style={{ margin: "2px 0 0", fontSize: "1.18rem", fontWeight: 800, color: "var(--wl-primary, #4A352F)" }}>
                  {activeBidsTender.sealed || activeBidsTender.outside || activeBidsTender.bidsWait ? "Bids" : bidsLabel(activeBidsTender)} for {activeBidsTender.tenderName}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeBids}
                style={iconCloseBtn}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="prism-fit" style={{ padding: "18px 24px", overflowX: "auto" }}>
              {activeBidsTender.outside ? (
                <p style={sealedText}>Suppliers respond outside BIG for this tender, so their bids aren't listed here.</p>
              ) : activeBidsTender.sealed ? (
                <div style={{ ...sealedText, display: "grid", gap: "14px", justifyItems: "start" }}>
                  {activeBidsTender.takenDown ? (
                    <span>BIG has taken this tender down, so its bids can't be opened.</span>
                  ) : activeBidsTender.paused ? (
                    <span>This tender is paused while your account is being deleted, so its bids can't be opened.</span>
                  ) : activeBidsTender.computedStatus === "Draft" || activeBidsTender.computedStatus === "Open" ? (
                    <span><strong style={{ fontWeight: 600 }}>Bids are sealed until the tender closes</strong> on {dayAndTime(tenderCloses(activeBidsTender), "its closing date")}. Nobody can see how many there are or what they say before then.</span>
                  ) : opening ? (
                    <>
                      <span><strong style={{ fontWeight: 600 }}>Open the bids now?</strong> After this, the tender can't be changed or opened to new bids, and suppliers can't change theirs.</span>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                        <button type="button" disabled={opening === "busy"} onClick={async () => { setOpening("busy"); if (!(await openTenderBids(activeBidsTender.id))) setOpening(null) }} style={mainButton}>{opening === "busy" ? "Opening…" : "Yes, open the bids"}</button>
                        <button type="button" onClick={() => setOpening(null)} style={plainButton}>Not yet</button>
                      </div>
                    </>
                  ) : (
                    <>
                      <span>The tender has closed. Open the bids when you're ready to compare them. To give suppliers more time instead, change the closing date first.</span>
                      <button type="button" onClick={() => setOpening("ask")} style={mainButton}>Open the bids</button>
                    </>
                  )}
                </div>
              ) : activeBidsTender.bidsWait ? (
                <p role={activeBidsTender.bidsWait === "failed" ? "alert" : "status"} style={sealedText}>{activeBidsTender.bidsWait === "failed" ? "We couldn't load the bids. Refresh the page to try again." : "Loading the bids…"}</p>
              ) : activeBidsTender.respondents.length === 0 ? (
                <div
                  style={{
                    padding: "36px 20px",
                    textAlign: "center",
                    color: "var(--wl-text-muted, #8D6E63)",
                    fontSize: "0.9rem",
                  }}
                >
                  {activeBidsTender.opened ? "No bids were sent." : "No bids yet."}
                </div>
              ) : (
                <table className="prism-cards" style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "0.84rem" }}>
                  <thead>
                    <tr
                      style={{
                        background: "var(--wl-primary, #4A352F)",
                        color: "#FFFFFF",
                      }}
                    >
                      <th style={thStyle}>Business</th>
                      {shared && <th style={thStyle}>Price</th>}
                      <th style={thStyle}>Category</th>
                      <th style={thStyle}>B-BBEE</th>
                      {!shared && <th style={{ ...thStyle, textAlign: "center" }}>Bid score</th>}
                      <th style={{ ...thStyle, textAlign: "center" }}>BIG Score</th>
                      <th style={{ ...thStyle, textAlign: "center" }}>{shared ? "Match to this tender" : "Match"}</th>
                      <th style={{ ...thStyle, textAlign: "center" }}>Passport</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeBidsTender.respondents.map((sup) => (
                      <tr
                        key={sup.id}
                        style={{
                          borderBottom: "1px solid var(--wl-border, #EFE7DC)",
                        }}
                      >
                        <td style={{ padding: "13px 16px" }}>
                          <button
                            type="button"
                            onClick={() => (sup.notInDirectory ? setOpenBid(sup) : setSelectedSupplierForDetail(sup))}
                            style={{
                              background: "none",
                              border: "none",
                              padding: 0,
                              textAlign: "left",
                              fontWeight: 700,
                              color: "var(--wl-primary, #4A352F)",
                              fontSize: "0.86rem",
                              cursor: "pointer",
                              textDecoration: "underline",
                              textUnderlineOffset: "2px",
                            }}
                          >
                            {sup.name}
                          </button>
                          {sup.location && (
                            <div style={{ fontSize: "0.74rem", color: "var(--wl-text-muted, #8D6E63)", marginTop: "2px" }}>
                              {sup.location}
                            </div>
                          )}
                        </td>

                        {shared && (
                          <td data-label="Price" style={{ padding: "13px 16px", whiteSpace: "nowrap" }}>
                            {sup.bid ? <button type="button" onClick={() => setOpenBid(sup)} aria-label={`Open the bid from ${sup.name}`} style={{ ...plainButton, minHeight: "36px", padding: "6px 12px" }}>{showRand(sup.bid.price)}</button> : "—"}
                          </td>
                        )}

                        <td data-label="Category" style={{ padding: "13px 16px", color: "var(--wl-text-muted, #6D4C41)" }}>
                          {sup.offeringCategory || "—"}
                        </td>

                        <td data-label="B-BBEE" style={{ padding: "13px 16px", fontWeight: 600 }}>
                          {sup.bbbeeLevel || "—"}
                        </td>

                        {/* BID SCORE (Tender-Specific Match) */}
                        {!shared && <td data-label="Bid score" style={{ padding: "13px 16px", textAlign: "center" }}>
                          <ScorePill
                            value={sup.bidScore}
                            highlight
                            title="How well this business matches this tender"
                          />
                        </td>}

                        {/* BIG SCORE */}
                        <td data-label="BIG Score" style={{ padding: "13px 16px", textAlign: "center" }}>
                          <ScorePill
                            value={sup.bigScore}
                            onClick={() => setSelectedSupplierForBigScore(sup)}
                            title="See what makes up the BIG Score"
                          />
                        </td>

                        {/* MATCH % */}
                        <td data-label="Match" style={{ padding: "13px 16px", textAlign: "center" }}>
                          <ScorePill
                            value={shared ? bidMatch(sup) : sup.requirementFit ?? sup.matchPercentage}
                            onClick={sup.bid ? () => setOpenBid(sup) : shared ? undefined : () => setSelectedSupplierForMatch(sup)}
                            title={shared && !sup.bid ? "Sample" : "See why it matches"}
                          />
                        </td>

                        {/* PASSPORT */}
                        <td data-label="Passport" style={{ padding: "13px 16px", textAlign: "center" }}>
                          <PassportBadge
                            supplier={sup}
                            onClick={() => setSelectedSupplierForPassport(sup)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      <BidDetail
        supplier={openBid}
        needed={activeBidsTender?.documents}
        onClose={() => setOpenBid(null)}
        onOpenSupplier={openBid && !openBid.notInDirectory ? () => { setSelectedSupplierForDetail(openBid); setOpenBid(null) } : undefined}
      />

      {/* Reused BIG Marketplace Supplier Breakdown Modals */}
      {selectedSupplierForDetail && (
        <ProcurementSupplierModal
          supplier={selectedSupplierForDetail}
          isOpen={!!selectedSupplierForDetail}
          initialTab="score"
          onClose={() => setSelectedSupplierForDetail(null)}
        />
      )}

      <BigScoreBreakdownModal
        isOpen={!!selectedSupplierForBigScore}
        onClose={() => setSelectedSupplierForBigScore(null)}
        supplier={selectedSupplierForBigScore}
      />

      <PassportBreakdownModal
        isOpen={!!selectedSupplierForPassport}
        onClose={() => setSelectedSupplierForPassport(null)}
        supplier={selectedSupplierForPassport}
      />

      <MatchReasonDrawer
        supplier={selectedSupplierForMatch}
        isOpen={!!selectedSupplierForMatch}
        onClose={() => setSelectedSupplierForMatch(null)}
        onOpenSupplierDetail={(sup) => {
          setSelectedSupplierForMatch(null)
          setSelectedSupplierForDetail(sup)
        }}
      />
    </div>
  )
}

function InfoCell({ label, value }) {
  return (
    <div
      style={{
        padding: "11px 14px",
        borderRadius: "8px",
        background: "var(--wl-bg, #FAF7F2)",
        border: "1px solid var(--wl-border, #E6D7C3)",
      }}
    >
      <div
        style={{
          fontSize: "0.7rem",
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: "0.04em",
          color: "var(--wl-text-muted, #8D6E63)",
          marginBottom: "4px",
        }}
      >
        {label}
      </div>
      <div style={{ fontSize: "0.88rem", fontWeight: 700, color: "var(--wl-text, #4A352F)" }}>
        {value}
      </div>
    </div>
  )
}

const thStyle = {
  padding: "12px 16px",
  fontSize: "0.76rem",
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  color: "#FFFFFF",
  whiteSpace: "nowrap",
}

const filterSelectStyle = {
  padding: "9px 12px",
  borderRadius: "7px",
  border: "1px solid var(--wl-border, #D7CCC8)",
  fontSize: "0.85rem",
  color: "var(--wl-text, #4A352F)",
  background: "#FFFFFF",
  fontWeight: 600,
}

const backdropStyle = {
  position: "fixed",
  inset: 0,
  background: "rgba(0, 0, 0, 0.48)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 9999,
  padding: "20px",
}

const modalCardStyle = {
  width: "100%",
  maxHeight: "88vh",
  overflowY: "auto",
  background: "var(--wl-surface, #FFFFFF)",
  border: "1px solid var(--wl-border, #E6D7C3)",
  borderRadius: "12px",
  boxShadow: "0 20px 50px rgba(0, 0, 0, 0.2)",
}

const iconCloseBtn = {
  background: "none",
  border: "none",
  color: "var(--wl-text-muted, #8D6E63)",
  cursor: "pointer",
  padding: "4px",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
}

"use client"

import React, { useState, useMemo } from "react"
import {
  FileText,
  ShieldCheck,
  Download,
  Filter,
  Search,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Building,
  FileQuestion,
  Users,
  Clock,
  Layers,
  Calendar,
  Lock,
  ExternalLink,
  ChevronRight,
  FileSpreadsheet,
  FileJson,
} from "lucide-react"

import { useProcurementInteractions } from "../hooks/useProcurementInteractions"
import { useESDCohorts } from "../hooks/useESDCohorts"
import { useBuyerProfile } from "../hooks/useBuyerProfile"
import { dayAndTime, say } from "../data/words"

export default function AuditReportsPage() {
  const {
    interactions = [],
    stageDecisions = [],
    portalHandoffs = [],
    shortlists = [],
  } = useProcurementInteractions()

  const { cohorts = [] } = useESDCohorts()
  const { profile: buyerProfile } = useBuyerProfile()

  const [filterCategory, setFilterCategory] = useState("all")
  const [filterOutcome, setFilterOutcome] = useState("all")
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedAuditLog, setSelectedAuditLog] = useState(null)

  // Compile unified audit log events
  const unifiedAuditLogs = useMemo(() => {
    const logs = []

    // 1. Stage Decisions
    stageDecisions.forEach((dec) => {
      logs.push({
        id: dec.id || `dec_${Math.random()}`,
        timestamp: dec.timestamp || new Date().toISOString(),
        category: "Stage Gate Decision",
        supplierName: dec.supplierName,
        supplierCategory: dec.supplierCategory || "General",
        action: `Decision: ${say(dec.gateType)}`,
        actor: dec.approver || "Not given",
        reviewer: dec.reviewer,
        outcome: dec.outcome,
        details: dec.justification,
        conditions: dec.conditionalRequirements,
        rejectionReason: dec.rejectionCode,
        refCode: `#${dec.id}`,
      })
    })

    // 2. RFIs
    interactions.forEach((rfi) => {
      logs.push({
        id: rfi.id || `rfi_${Math.random()}`,
        timestamp: rfi.createdAt || new Date().toISOString(),
        category: "RFI Clarification",
        supplierName: rfi.supplierName,
        supplierCategory: say(rfi.type) || "Request",
        action: `Asked for information: ${rfi.subject}`,
        actor: rfi.createdBy || "Not given",
        outcome: rfi.status,
        details: rfi.details,
        refCode: `#${rfi.id}`,
      })
    })

    // 3. Portal Handoffs
    portalHandoffs.forEach((handoff) => {
      logs.push({
        id: handoff.id || `hnd_${Math.random()}`,
        timestamp: handoff.updatedAt || new Date().toISOString(),
        category: "ERP Portal Handoff",
        supplierName: handoff.supplierName,
        supplierCategory: handoff.supplierCategory || "General",
        action: "Registering on your supplier page",
        actor: handoff.buyerOrg || "Not given",
        outcome: handoff.status,
        details: `Reference: ${handoff.referenceNumber || "not given yet"}. ${handoff.notes || ""}`,
        refCode: handoff.referenceNumber || `#${handoff.id}`,
      })
    })

    // 4. Cohort Interventions & Milestones
    cohorts.forEach((cohort) => {
      ;(cohort.members || []).forEach((member) => {
        ;(member.interventions || []).forEach((it) => {
          logs.push({
            id: it.id || `int_${Math.random()}`,
            timestamp: member.entryDate ? `${member.entryDate}T10:00:00Z` : new Date().toISOString(),
            category: "ESD Development",
            supplierName: member.supplierName,
            supplierCategory: member.category,
            action: `Support: ${say(it.intervention)}`,
            actor: it.owner || cohort.owner || "Not given",
            outcome: it.status,
            details: `For: ${say(it.gap)}. Given by: ${it.provider || "not given"}. Proof needed: ${it.evidenceRequired || "not given"}`,
            refCode: `#${it.id}`,
          })
        })
      })
    })

    // Sort descending by timestamp
    return logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
  }, [stageDecisions, interactions, portalHandoffs, cohorts])

  // Filter logs
  const filteredLogs = useMemo(() => {
    return unifiedAuditLogs.filter((log) => {
      if (filterCategory !== "all" && log.category !== filterCategory) return false
      if (filterOutcome !== "all" && log.outcome !== filterOutcome) return false
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase()
        const matchesSupplier = log.supplierName.toLowerCase().includes(q)
        const matchesAction = log.action.toLowerCase().includes(q)
        const matchesActor = log.actor.toLowerCase().includes(q)
        const matchesRef = log.refCode.toLowerCase().includes(q)
        if (!matchesSupplier && !matchesAction && !matchesActor && !matchesRef) return false
      }
      return true
    })
  }, [unifiedAuditLogs, filterCategory, filterOutcome, searchTerm])

  // Export CSV
  const handleExportCSV = () => {
    const headers = [
      "Date",
      "Reference",
      "Category",
      "Supplier",
      "Supplies",
      "What happened",
      "Who",
      "Result",
      "Details",
    ]

    const rows = filteredLogs.map((log) => [
      `"${dayAndTime(log.timestamp)}"`,
      `"${log.refCode}"`,
      `"${say(log.category)}"`,
      `"${log.supplierName}"`,
      `"${log.supplierCategory}"`,
      `"${log.action.replace(/"/g, '""')}"`,
      `"${log.actor}"`,
      `"${say(log.outcome)}"`,
      `"${(log.details || "").replace(/"/g, '""')}"`,
    ])

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `big_prism_report_${new Date().toISOString().split("T")[0]}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Export JSON
  const handleExportJSON = () => {
    const payload = {
      exportMetadata: {
        exportedAt: new Date().toISOString(),
        organization: buyerProfile?.organisation?.legalName || "Not provided",
        erpSystem: buyerProfile?.currentEnvironment?.primaryERP || "Not provided",
        totalRecords: filteredLogs.length,
      },
      auditLogs: filteredLogs,
    }

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(payload, null, 2))
    const link = document.createElement("a")
    link.setAttribute("href", dataStr)
    link.setAttribute("download", `big_prism_records_${new Date().toISOString().split("T")[0]}.json`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div
      style={{
        padding: "24px 32px",
        minHeight: "100vh",
        background: "var(--wl-bg, #FAF7F2)",
        color: "var(--wl-primary, #4A352F)",
        boxSizing: "border-box",
      }}
    >
      {/* Top Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: "24px",
          flexWrap: "wrap",
          gap: "16px",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
            <span
              style={{
                background: "rgba(46, 125, 50, 0.12)",
                color: "#2E7D32",
                fontSize: "0.75rem",
                fontWeight: 700,
                padding: "2px 8px",
                borderRadius: "4px",
                textTransform: "uppercase",
              }}
            >
              Reports
            </span>
            <span style={{ fontSize: "0.8rem", color: "var(--wl-text-muted, #8D6E63)" }}>
              From your saved records
            </span>
          </div>

          <h1 style={{ fontSize: "1.6rem", fontWeight: 800, color: "var(--wl-primary, #4A352F)", margin: 0 }}>
            Everything you've recorded
          </h1>
          <p style={{ fontSize: "0.875rem", color: "var(--wl-primary, #5D4037)", margin: "6px 0 0 0" }}>
            Decisions, requests, registrations and supplier development, newest first.
          </p>
        </div>

        {/* Action Buttons */}
        <div style={{ display: "flex", gap: "10px" }}>
          <button
            onClick={handleExportCSV}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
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
            <FileSpreadsheet size={15} color="#2E7D32" /> Download for Excel (CSV)
          </button>

          <button
            onClick={handleExportJSON}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 16px",
              background: "var(--wl-primary, #4A352F)",
              border: "none",
              borderRadius: "6px",
              color: "var(--wl-bg, #FAF7F2)",
              fontSize: "0.825rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <FileJson size={15} /> Download all details (JSON)
          </button>
        </div>
      </div>

      {/* Aggregate KPI Banner */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "16px",
          marginBottom: "24px",
        }}
      >
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid var(--wl-border, #E6D7C3)",
            borderRadius: "10px",
            padding: "16px 20px",
            boxShadow: "0 2px 6px rgba(0,0,0,0.02)",
          }}
        >
          <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--wl-text-muted, #8D6E63)", textTransform: "uppercase" }}>
            All records
          </div>
          <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "var(--wl-primary, #4A352F)", marginTop: "4px" }}>
            {unifiedAuditLogs.length}
          </div>
          <div style={{ fontSize: "0.725rem", color: "var(--wl-text-muted, #6D4C41)", marginTop: "2px" }}>
            Everything below
          </div>
        </div>

        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid var(--wl-border, #E6D7C3)",
            borderRadius: "10px",
            padding: "16px 20px",
            boxShadow: "0 2px 6px rgba(0,0,0,0.02)",
          }}
        >
          <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--wl-text-muted, #8D6E63)", textTransform: "uppercase" }}>
            Decisions
          </div>
          <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "#2E7D32", marginTop: "4px" }}>
            {stageDecisions.length}
          </div>
          <div style={{ fontSize: "0.725rem", color: "#2E7D32", marginTop: "2px" }}>
            {stageDecisions.filter((d) => d.outcome === "Approved").length} Approved · {stageDecisions.filter((d) => d.outcome === "Conditional").length} with conditions
          </div>
        </div>

        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid var(--wl-border, #E6D7C3)",
            borderRadius: "10px",
            padding: "16px 20px",
            boxShadow: "0 2px 6px rgba(0,0,0,0.02)",
          }}
        >
          <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--wl-text-muted, #8D6E63)", textTransform: "uppercase" }}>
            Registrations
          </div>
          <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "#1565C0", marginTop: "4px" }}>
            {portalHandoffs.length}
          </div>
          <div style={{ fontSize: "0.725rem", color: "#1565C0", marginTop: "2px" }}>
            Suppliers registering with you
          </div>
        </div>

      </div>

      {/* Statutory Governance Card */}
      <div
        style={{
          background: "#FFFFFF",
          border: "1px solid var(--wl-border, #E6D7C3)",
          borderRadius: "12px",
          padding: "18px 24px",
          marginBottom: "24px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.03)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
              Your organisation
            </div>
            <div style={{ fontSize: "0.775rem", color: "var(--wl-text-muted, #6D4C41)", marginTop: "2px" }}>
              Name: <strong>{buyerProfile?.organisation?.legalName || "Not provided"}</strong> · Supplier records kept in: <strong>{buyerProfile?.currentEnvironment?.primaryERP || "Not provided"}</strong>
            </div>
          </div>

          <div style={{ display: "flex", gap: "16px", fontSize: "0.75rem", color: "var(--wl-primary, #5D4037)" }}>
            <div>
              <strong>Approves suppliers:</strong> {buyerProfile?.decisionProcess?.approverRole || "Not provided"}
            </div>
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "16px",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: "1 1 400px" }}>
          <div style={{ position: "relative", width: "100%", maxWidth: "340px" }}>
            <Search size={15} color="var(--wl-text-muted, #8D6E63)" style={{ position: "absolute", left: "10px", top: "10px" }} />
            <input
              type="text"
              placeholder="Search by supplier, what happened or reference"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: "100%",
                padding: "8px 12px 8px 32px",
                borderRadius: "6px",
                border: "1px solid var(--wl-border, #C8B6A6)",
                fontSize: "0.825rem",
                color: "var(--wl-primary, #4A352F)",
                background: "#FFFFFF",
                boxSizing: "border-box",
              }}
            />
          </div>

          {/* Category Filter */}
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            style={{
              padding: "7px 12px",
              borderRadius: "6px",
              border: "1px solid var(--wl-border, #C8B6A6)",
              fontSize: "0.8rem",
              color: "var(--wl-primary, #4A352F)",
              background: "#FFFFFF",
            }}
          >
            <option value="all">All types ({unifiedAuditLogs.length})</option>
            <option value="Stage Gate Decision">Decisions ({stageDecisions.length})</option>
            <option value="RFI Clarification">Requests ({interactions.length})</option>
            <option value="ERP Portal Handoff">Registrations ({portalHandoffs.length})</option>
            <option value="ESD Development">Supplier development</option>
          </select>
        </div>

        <div style={{ fontSize: "0.775rem", color: "var(--wl-text-muted, #8D6E63)" }}>
          Showing {filteredLogs.length} of {unifiedAuditLogs.length} records
        </div>
      </div>

      {/* Main Audit Trail Table */}
      <div
        style={{
          background: "#FFFFFF",
          border: "1px solid var(--wl-border, #E6D7C3)",
          borderRadius: "12px",
          overflow: "hidden",
          boxShadow: "0 2px 8px rgba(0,0,0,0.03)",
        }}
      >
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
            <thead>
              <tr style={{ background: "var(--wl-bg, #F5EFEB)", borderBottom: "1px solid var(--wl-border, #E6D7C3)" }}>
                <th style={{ padding: "12px 16px", fontSize: "0.75rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                  Date
                </th>
                <th style={{ padding: "12px 16px", fontSize: "0.75rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                  Type
                </th>
                <th style={{ padding: "12px 16px", fontSize: "0.75rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                  Supplier
                </th>
                <th style={{ padding: "12px 16px", fontSize: "0.75rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                  What happened
                </th>
                <th style={{ padding: "12px 16px", fontSize: "0.75rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                  Who
                </th>
                <th style={{ padding: "12px 16px", fontSize: "0.75rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                  Result
                </th>
                <th style={{ padding: "12px 16px", fontSize: "0.75rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)", textAlign: "right" }}>
                  Reference
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: "40px 16px", textAlign: "center", color: "var(--wl-text-muted, #8D6E63)" }}>
                    No records to show.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const isApproved = log.outcome === "Approved" || log.outcome === "Resolved" || log.outcome?.includes("Active")
                  const isConditional = log.outcome === "Conditional" || log.outcome === "Submitted"
                  const isRejected = log.outcome === "Rejected" || log.outcome?.includes("Rejected")

                  const statusColor = isApproved ? "#2E7D32" : isConditional ? "#D4AF37" : isRejected ? "#C62828" : "var(--wl-primary, #4A352F)"
                  const statusBg = isApproved
                    ? "rgba(46, 125, 50, 0.12)"
                    : isConditional
                    ? "rgba(212, 175, 55, 0.18)"
                    : isRejected
                    ? "rgba(198, 40, 40, 0.12)"
                    : "rgba(74, 53, 47, 0.08)"

                  return (
                    <tr
                      key={log.id}
                      style={{ borderBottom: "1px solid var(--wl-bg, #F0E6DD)", transition: "background 0.15s" }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--wl-bg, #FAF7F2)")}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                    >
                      <td style={{ padding: "12px 16px", fontSize: "0.75rem", color: "var(--wl-text-muted, #8D6E63)", whiteSpace: "nowrap" }}>
                        {dayAndTime(log.timestamp)}
                      </td>

                      <td style={{ padding: "12px 16px", whiteSpace: "nowrap" }}>
                        <span
                          style={{
                            display: "inline-block",
                            padding: "2px 8px",
                            borderRadius: "4px",
                            fontSize: "0.7rem",
                            fontWeight: 700,
                            background: "rgba(74, 53, 47, 0.08)",
                            color: "var(--wl-primary, #4A352F)",
                          }}
                        >
                          {say(log.category)}
                        </span>
                      </td>

                      <td style={{ padding: "12px 16px" }}>
                        <div style={{ fontSize: "0.85rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                          {log.supplierName}
                        </div>
                        <div style={{ fontSize: "0.72rem", color: "var(--wl-text-muted, #8D6E63)" }}>
                          {log.supplierCategory}
                        </div>
                      </td>

                      <td style={{ padding: "12px 16px", maxWidth: "340px" }}>
                        <div style={{ fontSize: "0.8rem", color: "var(--wl-primary, #4A352F)", fontWeight: 500 }}>
                          {log.action}
                        </div>
                        {log.details && (
                          <div style={{ fontSize: "0.72rem", color: "var(--wl-text-muted, #8D6E63)", marginTop: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {log.details}
                          </div>
                        )}
                      </td>

                      <td style={{ padding: "12px 16px", fontSize: "0.8rem", color: "var(--wl-primary, #5D4037)", whiteSpace: "nowrap" }}>
                        {log.actor}
                      </td>

                      <td style={{ padding: "12px 16px", whiteSpace: "nowrap" }}>
                        <span
                          style={{
                            padding: "3px 10px",
                            borderRadius: "12px",
                            background: statusBg,
                            color: statusColor,
                            fontSize: "0.72rem",
                            fontWeight: 700,
                          }}
                        >
                          {say(log.outcome)}
                        </span>
                      </td>

                      <td style={{ padding: "12px 16px", textAlign: "right" }}>
                        <button
                          onClick={() => setSelectedAuditLog(log)}
                          style={{
                            background: "none",
                            border: "none",
                            color: "var(--wl-text-muted, #6D4C41)",
                            fontSize: "0.75rem",
                            fontWeight: 600,
                            cursor: "pointer",
                            textDecoration: "underline",
                          }}
                        >
                          {log.refCode}
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Detail Modal */}
      {selectedAuditLog && (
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
          onClick={() => setSelectedAuditLog(null)}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "540px",
              backgroundColor: "var(--wl-bg, #FAF7F2)",
              borderRadius: "12px",
              boxShadow: "0 24px 48px rgba(0,0,0,0.25)",
              padding: "24px",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <ShieldCheck size={20} color="#2E7D32" />
                <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
                  Record details
                </h3>
              </div>
              <button
                onClick={() => setSelectedAuditLog(null)}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  fontSize: "1.1rem",
                  color: "var(--wl-text-muted, #8D6E63)",
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ background: "#FFFFFF", border: "1px solid var(--wl-border, #E6D7C3)", borderRadius: "8px", padding: "14px", marginBottom: "16px" }}>
              <div style={{ fontSize: "0.75rem", color: "var(--wl-text-muted, #8D6E63)" }}>Type</div>
              <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)", marginTop: "2px" }}>
                {say(selectedAuditLog.category)}
              </div>

              <div style={{ fontSize: "0.75rem", color: "var(--wl-text-muted, #8D6E63)", marginTop: "10px" }}>Supplier</div>
              <div style={{ fontSize: "0.9rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)", marginTop: "2px" }}>
                {selectedAuditLog.supplierName} ({selectedAuditLog.supplierCategory})
              </div>

              <div style={{ fontSize: "0.75rem", color: "var(--wl-text-muted, #8D6E63)", marginTop: "10px" }}>What happened</div>
              <div style={{ fontSize: "0.85rem", color: "var(--wl-primary, #4A352F)", marginTop: "2px" }}>
                {selectedAuditLog.action}
              </div>

              <div style={{ fontSize: "0.75rem", color: "var(--wl-text-muted, #8D6E63)", marginTop: "10px" }}>Details</div>
              <div style={{ fontSize: "0.825rem", color: "var(--wl-primary, #5D4037)", marginTop: "2px", lineHeight: "1.4" }}>
                {selectedAuditLog.details || "None given."}
              </div>

              {selectedAuditLog.conditions && (
                <div style={{ marginTop: "10px", padding: "8px", background: "var(--wl-bg, #FFF8F0)", border: "1px solid var(--wl-border, #E8D5C4)", borderRadius: "6px" }}>
                  <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "#D4AF37" }}>Conditions</div>
                  <div style={{ fontSize: "0.775rem", color: "var(--wl-primary, #5D4037)", marginTop: "2px" }}>
                    {selectedAuditLog.conditions}
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.75rem", color: "var(--wl-text-muted, #8D6E63)" }}>
              <div>By: <strong>{selectedAuditLog.actor}</strong></div>
              <div>{dayAndTime(selectedAuditLog.timestamp)}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

"use client"

import React, { useEffect } from "react"
import {
  X,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Award,
} from "lucide-react"
import { documentsText } from "../data/supplierFacts"

export default function PassportBreakdownModal({ isOpen, onClose, supplier }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) onClose()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || !supplier) return null

  const passportStatus = supplier.passportStatus || "In Review"
  const passportVariant = supplier.passportVariant || "warning"
  const passportLabel = supplier.passportLabel || passportStatus
  const documents = supplier.documents || []
  const criticalGaps = supplier.criticalGaps || []

  const legal = supplier.raw?.legalCompliance || {}
  const accreditations = [legal.isoCertifications, legal.accreditations].find(Array.isArray) || []

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1100,
        backgroundColor: "rgba(30, 20, 16, 0.65)",
        backdropFilter: "blur(2px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        style={{
          background: "#FFFFFF",
          borderRadius: "14px",
          width: "100%",
          maxWidth: "620px",
          maxHeight: "90vh",
          overflowY: "auto",
          boxShadow: "0 20px 45px rgba(0,0,0,0.22)",
          border: "1px solid var(--wl-border, #E6D7C3)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Header */}
        <div
          style={{
            background: "linear-gradient(135deg, var(--wl-primary, #4A352F) 0%, var(--wl-text-muted, #6D4C41) 100%)",
            color: "var(--wl-bg, #FAF7F2)",
            padding: "20px 24px",
            borderTopLeftRadius: "13px",
            borderTopRightRadius: "13px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "42px",
                height: "42px",
                borderRadius: "10px",
                background: "rgba(250, 247, 242, 0.12)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ShieldCheck size={24} color="#D4AF37" />
            </div>
            <div>
              <div style={{ fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.5px", color: "var(--wl-border, #D7CCC8)" }}>
                Supplier passport
              </div>
              <h3 style={{ margin: "2px 0 0 0", fontSize: "1.15rem", fontWeight: 700, color: "#FFFFFF" }}>
                {supplier.name}
              </h3>
              {supplier.registeredName && supplier.registeredName !== supplier.name && (
                <div style={{ fontSize: "0.75rem", color: "var(--wl-border, #D7CCC8)" }}>{supplier.registeredName}</div>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            style={{
              background: "rgba(255, 255, 255, 0.12)",
              border: "none",
              borderRadius: "6px",
              color: "var(--wl-bg, #FAF7F2)",
              cursor: "pointer",
              padding: "6px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Status Banner */}
        <div
          style={{
            padding: "16px 24px",
            background:
              passportVariant === "success"
                ? "#E8F5E9"
                : passportVariant === "warning"
                ? "#FFF3E0"
                : "#FFEBEE",
            borderBottom: "1px solid var(--wl-border, #E6D7C3)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {passportVariant === "success" ? (
              <CheckCircle2 size={22} color="#2E7D32" />
            ) : passportVariant === "warning" ? (
              <AlertTriangle size={22} color="#E65100" />
            ) : (
              <XCircle size={22} color="#C62828" />
            )}
            <div>
              <div
                style={{
                  fontSize: "0.95rem",
                  fontWeight: 700,
                  color:
                    passportVariant === "success"
                      ? "#2E7D32"
                      : passportVariant === "warning"
                      ? "#E65100"
                      : "#C62828",
                }}
              >
                {passportLabel}
              </div>
              <div style={{ fontSize: "0.75rem", color: "var(--wl-primary, #5D4037)" }}>
                {passportVariant === "success"
                  ? "All core documents are uploaded and the BIG Score is 50 or more. BIG hasn't checked the documents."
                  : passportVariant === "warning"
                  ? "Some core documents are missing, or the BIG Score isn't high enough yet."
                  : "Several core documents are missing, or the BIG Score is low."}
              </div>
            </div>
          </div>

          <div
            style={{
              background: "#FFFFFF",
              padding: "6px 14px",
              borderRadius: "20px",
              border: "1px solid var(--wl-border, #D7CCC8)",
              textAlign: "right",
            }}
          >
            <div style={{ fontSize: "0.7rem", color: "var(--wl-text-muted, #8D6E63)", textTransform: "uppercase", fontWeight: 600 }}>
              Documents
            </div>
            <div style={{ fontSize: "0.9rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>
              {documentsText(supplier.documentCount)}
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: "18px" }}>
          {/* Statutory Gates Checklist */}
          <div>
            <div style={{ fontSize: "0.825rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)", marginBottom: "10px", textTransform: "uppercase" }}>
              Core documents
            </div>
            <div
              style={{
                border: "1px solid var(--wl-border, #E6D7C3)",
                borderRadius: "8px",
                overflow: "hidden",
                background: "var(--wl-bg, #FAF7F2)",
              }}
            >
              {documents.map((gate, i) => (
                <div
                  key={gate.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "10px 14px",
                    borderBottom: i < documents.length - 1 ? "1px solid var(--wl-bg, #EFE5D9)" : "none",
                    background: i % 2 === 0 ? "#FFFFFF" : "var(--wl-bg, #FAF7F2)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    {gate.uploaded ? (
                      <CheckCircle2 size={16} color="#2E7D32" />
                    ) : (
                      <XCircle size={16} color="#C62828" />
                    )}
                    <div>
                      <div style={{ fontSize: "0.825rem", fontWeight: 600, color: "var(--wl-primary, #4A352F)" }}>
                        {gate.label}
                      </div>
                      <div style={{ fontSize: "0.725rem", color: "var(--wl-text-muted, #8D6E63)" }}>{gate.status}</div>
                    </div>
                  </div>

                  <span
                    style={{
                      fontSize: "0.725rem",
                      fontWeight: 600,
                      padding: "2px 8px",
                      borderRadius: "12px",
                      background: gate.uploaded ? "#E8F5E9" : "#FFEBEE",
                      color: gate.uploaded ? "#2E7D32" : "#C62828",
                    }}
                  >
                    {gate.uploaded ? "Uploaded" : "Missing"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Critical Gaps Section */}
          <div>
            <div style={{ fontSize: "0.825rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)", marginBottom: "8px", textTransform: "uppercase" }}>
              What is missing
            </div>
            {criticalGaps.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {criticalGaps.map((gap, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      background: "#FFEBEE",
                      border: "1px solid #FFCDD2",
                      borderRadius: "6px",
                      padding: "8px 12px",
                      color: "#C62828",
                      fontSize: "0.8rem",
                      fontWeight: 500,
                    }}
                  >
                    <AlertTriangle size={15} color="#C62828" />
                    <span>{gap}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  background: "#E8F5E9",
                  border: "1px solid #C8E6C9",
                  borderRadius: "6px",
                  padding: "10px 14px",
                  color: "#2E7D32",
                  fontSize: "0.825rem",
                  fontWeight: 600,
                }}
              >
                <CheckCircle2 size={16} color="#2E7D32" />
                <span>No core documents are missing.</span>
              </div>
            )}
          </div>

          {/* Accreditations & Licenses */}
          {accreditations && accreditations.length > 0 && (
            <div>
              <div style={{ fontSize: "0.825rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)", marginBottom: "8px", textTransform: "uppercase" }}>
                Accreditations the supplier lists
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {accreditations.map((acc, idx) => (
                  <span
                    key={idx}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "4px 10px",
                      borderRadius: "6px",
                      background: "var(--wl-bg, #FAF7F2)",
                      border: "1px solid var(--wl-border, #D7CCC8)",
                      color: "var(--wl-primary, #4A352F)",
                      fontSize: "0.775rem",
                      fontWeight: 500,
                    }}
                  >
                    <Award size={13} color="#D4AF37" />
                    {acc}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: "14px 24px",
            borderTop: "1px solid var(--wl-border, #E6D7C3)",
            background: "var(--wl-bg, #FAF7F2)",
            borderBottomLeftRadius: "13px",
            borderBottomRightRadius: "13px",
            display: "flex",
            justifyContent: "flex-end",
          }}
        >
          <button
            onClick={onClose}
            style={{
              padding: "8px 18px",
              background: "var(--wl-primary, #4A352F)",
              color: "var(--wl-bg, #FAF7F2)",
              border: "none",
              borderRadius: "6px",
              fontSize: "0.825rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Close Breakdown
          </button>
        </div>
      </div>
    </div>
  )
}


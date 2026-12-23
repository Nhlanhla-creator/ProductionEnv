"use client"

import React, { useEffect } from "react"
import {
  X,
  Award,
  TrendingUp,
  Shield,
  Building,
  Users,
  Coins,
  CheckCircle,
  AlertCircle,
} from "lucide-react"
import { scoreText } from "../data/supplierFacts"
import PillarScores from "../SupplierDetail/PillarScores"

export default function BigScoreBreakdownModal({ isOpen, onClose, supplier }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) onClose()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || !supplier) return null

  const numericScore = supplier.bigScore ?? null

  const rating =
    numericScore === null
      ? { label: "No score yet", color: "#6B6B6B", bg: "#F4F4F4", text: "This supplier doesn't have a saved BIG Score." }
      : numericScore < 50
      ? { label: "Weak", color: "#E53935", bg: "#FFEBEE", text: "Under 50: likely to need support before a corporate can take them on." }
      : numericScore < 75
      ? { label: "Moderate", color: "#E67E22", bg: "#FFF3E0", text: "50 to 74: some gaps to close." }
      : { label: "Strong", color: "#27AE60", bg: "#E8F5E9", text: "75 or more: a strong profile." }
  const { label: ratingLabel, color: ratingColor, bg: ratingBg, text: summaryText } = rating

  const radius = 24
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (circumference * (numericScore || 0)) / 100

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
          maxWidth: "600px",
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
              <TrendingUp size={24} color="#D4AF37" />
            </div>
            <div>
              <div style={{ fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.5px", color: "var(--wl-border, #D7CCC8)" }}>
                Platform Readiness Engine
              </div>
              <h3 style={{ margin: "2px 0 0 0", fontSize: "1.15rem", fontWeight: 700, color: "#FFFFFF" }}>
                BIG Score Breakdown
              </h3>
              <div style={{ fontSize: "0.775rem", color: "var(--wl-border, #D7CCC8)" }}>{supplier.name}</div>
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

        {/* Hero Score Gauge Section */}
        <div
          style={{
            padding: "20px 24px",
            background: "var(--wl-bg, #FAF7F2)",
            borderBottom: "1px solid var(--wl-border, #E6D7C3)",
            display: "flex",
            alignItems: "center",
            gap: "24px",
          }}
        >
          {/* Circular SVG Gauge */}
          <div style={{ position: "relative", width: 64, height: 64, flexShrink: 0 }}>
            <svg width="64" height="64" viewBox="0 0 64 64">
              <circle cx="32" cy="32" r={radius} fill="none" stroke="var(--wl-border, #E8DFD8)" strokeWidth="5" />
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke={ratingColor}
                strokeWidth="5"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                transform="rotate(-90 32 32)"
              />
            </svg>
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "1.1rem",
                fontWeight: 800,
                color: ratingColor,
              }}
            >
              {numericScore === null ? "–" : Math.round(numericScore)}
            </div>
          </div>

          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
              <span style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--wl-primary, #4A352F)" }}>
                {scoreText(numericScore)}
              </span>
              <span
                style={{
                  padding: "2px 10px",
                  borderRadius: "12px",
                  fontSize: "0.725rem",
                  fontWeight: 700,
                  background: ratingBg,
                  color: ratingColor,
                  textTransform: "uppercase",
                }}
              >
                {ratingLabel}
              </span>
            </div>
            <p style={{ margin: 0, fontSize: "0.775rem", color: "var(--wl-text-muted, #6D4C41)", lineHeight: 1.4 }}>
              {summaryText}
            </p>
          </div>
        </div>

        {/* 5-Pillar Score List */}
        <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)", textTransform: "uppercase" }}>
            What makes up the score
          </div>

          <PillarScores supplier={supplier} />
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


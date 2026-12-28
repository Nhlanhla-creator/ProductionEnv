"use client"

import React, { useState } from "react"
import { X, Users, Layers, Calendar, DollarSign, UserCheck, Plus } from "lucide-react"

export default function CreateCohortModal({ isOpen, onClose, onCreateCohort }) {
  const [name, setName] = useState("")
  const [programType, setProgramType] = useState("ESD") // ED | SD | ESD
  const [sponsor, setSponsor] = useState("Corporate Enterprise Development Fund")
  const [objective, setObjective] = useState("")
  const [category, setCategory] = useState("Mining & Industrial Equipment")
  const [sites, setSites] = useState("Gauteng, Mpumalanga")
  const [budgetEnvelope, setBudgetEnvelope] = useState("R 3,500,000")
  const [owner, setOwner] = useState("")
  const [startDate, setStartDate] = useState(new Date().toISOString().split("T")[0])
  const [endDate, setEndDate] = useState(
    new Date(Date.now() + 180 * 86400000).toISOString().split("T")[0]
  )

  if (!isOpen) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!name.trim()) return

    const saved = await onCreateCohort({
      name: name.trim(),
      programType,
      sponsor: sponsor.trim(),
      objective: objective.trim() || "Help local SMEs/NGOs get ready to win our tenders.",
      category: category.trim(),
      sites: sites.split(",").map((s) => s.trim()).filter(Boolean),
      budgetEnvelope: budgetEnvelope.trim(),
      owner: owner.trim(),
      startDate,
      endDate,
      status: "Active",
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
          maxWidth: "600px",
          maxHeight: "90vh",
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
            <Layers size={20} color="#D4AF37" />
            <div>
              <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "var(--wl-bg, #FAF7F2)" }}>
                Add a programme
              </h3>
              <div style={{ fontSize: "0.75rem", color: "var(--wl-border, #D7CCC8)", marginTop: "2px" }}>
                A group of businesses you support together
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} style={{ padding: "20px 24px", overflowY: "auto" }}>
          {/* Program Type Selection */}
          <div style={{ marginBottom: "16px" }}>
            <label style={labelStyle}>Type of programme *</label>
            <div className="prism-form-row" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "10px" }}>
              {[
                { id: "ED", label: "Enterprise development", desc: "Small businesses new to you" },
                { id: "SD", label: "Supplier development", desc: "Your current suppliers" },
                { id: "ESD", label: "Both together", desc: "New businesses and suppliers" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setProgramType(t.id)}
                  style={{
                    padding: "10px",
                    borderRadius: "8px",
                    border: programType === t.id ? "2px solid var(--wl-primary, #4A352F)" : "1px solid var(--wl-border, #C8B6A6)",
                    background: programType === t.id ? "var(--wl-bg, #FAF7F2)" : "#FFFFFF",
                    textAlign: "left",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  <div style={{ fontSize: "0.85rem", fontWeight: 700, color: "var(--wl-primary, #4A352F)" }}>{t.id}</div>
                  <div style={{ fontSize: "0.725rem", fontWeight: 600, color: "var(--wl-text-muted, #6D4C41)", marginTop: "2px" }}>{t.label}</div>
                  <div style={{ fontSize: "0.68rem", color: "var(--wl-text-muted, #8D6E63)", marginTop: "4px", lineHeight: "1.2" }}>{t.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Cohort Name */}
          <div style={{ marginBottom: "14px" }}>
            <label style={labelStyle}>Programme name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. 2027 local supplier programme"
              style={inputStyle}
              required
            />
          </div>

          {/* Sponsor & Category */}
          <div className="prism-form-row" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
            <div>
              <label style={labelStyle}>Who pays for it *</label>
              <input
                type="text"
                value={sponsor}
                onChange={(e) => setSponsor(e.target.value)}
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label style={labelStyle}>Type of business *</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Industrial Equipment & PPE"
                style={inputStyle}
                required
              />
            </div>
          </div>

          {/* Objective */}
          <div style={{ marginBottom: "14px" }}>
            <label style={labelStyle}>What it should achieve *</label>
            <textarea
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="e.g. Help 10 local manufacturers win their first contract with us."
              rows={2}
              style={{ ...inputStyle, resize: "vertical" }}
              required
            />
          </div>

          {/* Budget & Lead Owner */}
          <div className="prism-form-row" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
            <div>
              <label style={labelStyle}>Budget</label>
              <input
                type="text"
                value={budgetEnvelope}
                onChange={(e) => setBudgetEnvelope(e.target.value)}
                placeholder="e.g. R 4,500,000"
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Who runs it *</label>
              <input
                type="text"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                style={inputStyle}
                required
              />
            </div>
          </div>

          {/* Sites & Dates */}
          <div style={{ marginBottom: "14px" }}>
            <label style={labelStyle}>Sites (put a comma between them)</label>
            <input
              type="text"
              value={sites}
              onChange={(e) => setSites(e.target.value)}
              placeholder="e.g. Gauteng, Mpumalanga (Witbank Site)"
              style={inputStyle}
            />
          </div>

          <div className="prism-form-row" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "20px" }}>
            <div>
              <label style={labelStyle}>Start date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                style={inputStyle}
                required
              />
            </div>
            <div>
              <label style={labelStyle}>End date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                style={inputStyle}
                required
              />
            </div>
          </div>

          {/* Actions */}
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
              <Plus size={15} /> Add programme
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

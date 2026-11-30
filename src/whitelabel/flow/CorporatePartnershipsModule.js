"use client"

import React, { useState, useEffect } from "react"
import {
  UserPlus,
  Mail,
  Send,
  Copy,
  CheckCircle2,
  Clock,
  RefreshCw,
  Trash2,
  Users,
  TrendingUp,
  Rocket,
  ShieldCheck,
} from "lucide-react"
import { useWhiteLabel } from "../WhiteLabelContext"

const PARTNER_ROLES = [
  { id: "Investor", label: "Investor / Funder" },
  { id: "Advisors", label: "Advisor" },
  { id: "Catalyst", label: "Catalyst" },
]

const DEFAULT_INVITES = [
  {
    id: "INV-101",
    organisation: "Ubuntu Industrial Capital",
    contactName: "Nomsa Dlamini",
    email: "nomsa@ubuntucapital.co.za",
    role: "Investor",
    roleLabel: "Investor / Funder",
    status: "Active",
    invitedAt: "2026-11-10",
  },
  {
    id: "INV-102",
    organisation: "Apex Technical Advisory",
    contactName: "David Mokoena",
    email: "david@apexadvisory.co.za",
    role: "Advisors",
    roleLabel: "Advisor",
    status: "Invited",
    invitedAt: "2026-11-18",
  },
]

export default function CorporatePartnershipsModule() {
  const wl = useWhiteLabel()
  const shortName = wl.brand?.shortName || wl.brand?.name || "Corporate"
  const storageKey = wl.localKey("partner_invites")

  const [invites, setInvites] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      return saved ? JSON.parse(saved) : DEFAULT_INVITES
    } catch {
      return DEFAULT_INVITES
    }
  })

  const [form, setForm] = useState({
    organisation: "",
    contactName: "",
    email: "",
    role: "Investor",
    note: "",
  })
  const [roleFilter, setRoleFilter] = useState("All")
  const [copiedId, setCopiedId] = useState(null)
  const [statusBanner, setStatusBanner] = useState("")

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(invites))
    } catch {}
  }, [invites, storageKey])

  const buildInviteUrl = (inv) => {
    const origin = wl.brand?.hostOrigin || window.location.origin
    return `${origin}/portal?mode=signup&pathway=sme&partnerInvite=${encodeURIComponent(
      inv.id
    )}&role=${encodeURIComponent(inv.role)}`
  }

  const handleSendInvite = (e) => {
    e.preventDefault()
    if (!form.email.trim() || !form.organisation.trim()) return

    const roleObj = PARTNER_ROLES.find((r) => r.id === form.role) || PARTNER_ROLES[0]
    const newInvite = {
      id: `INV-${Date.now().toString().slice(-4)}`,
      organisation: form.organisation.trim(),
      contactName: form.contactName.trim() || form.organisation.trim(),
      email: form.email.trim(),
      role: roleObj.id,
      roleLabel: roleObj.label,
      note: form.note.trim(),
      status: "Invited",
      invitedAt: new Date().toISOString().slice(0, 10),
    }

    setInvites((prev) => [newInvite, ...prev])

    if (wl.storage?.setDocument) {
      wl.storage
        .setDocument("partner_invites", newInvite.id, {
          ...newInvite,
          tenantId: wl.tenantId,
          createdAt: new Date().toISOString(),
        })
        .catch(() => {})
    }

    if (wl.recordTelemetry) {
      wl.recordTelemetry({
        event: "partner_invited",
        role: newInvite.role,
        tenantId: wl.tenantId,
      })
    }

    setStatusBanner(
      `Invitation queued for ${newInvite.contactName} (${newInvite.email}) as ${newInvite.roleLabel}.`
    )
    setForm({ organisation: "", contactName: "", email: "", role: "Investor", note: "" })
  }

  const handleCopyLink = (inv) => {
    const url = buildInviteUrl(inv)
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).catch(() => {})
    }
    setCopiedId(inv.id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const handleResend = (inv) => {
    setStatusBanner(`Reminder invite resent to ${inv.email}.`)
  }

  const handleRemove = (id) => {
    setInvites((prev) => prev.filter((i) => i.id !== id))
  }

  const filtered =
    roleFilter === "All" ? invites : invites.filter((i) => i.role === roleFilter)

  return (
    <div style={{ padding: "28px 32px", color: "var(--wl-text)" }}>
      <div style={{ marginBottom: "22px" }}>
        <span
          style={{
            fontSize: "0.72rem",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            color: "var(--wl-primary)",
          }}
        >
          {shortName} Ecosystem Partner Management
        </span>
        <h2 style={{ margin: "4px 0 6px", fontSize: "1.5rem", fontWeight: 800 }}>
          Partnerships &amp; Partner Onboarding
        </h2>
        <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--wl-text-muted)" }}>
          Invite verified Investors, Advisors, and Catalysts to register on your white-labelled{" "}
          {shortName} portal. Public registration is restricted to SMEs and NGOs.
        </p>
      </div>

      {statusBanner && (
        <div
          style={{
            marginBottom: "18px",
            padding: "12px 16px",
            borderRadius: "10px",
            background: "#ECFDF5",
            border: "1px solid #A7F3D0",
            color: "#065F46",
            fontSize: "0.84rem",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            <CheckCircle2 size={16} /> {statusBanner}
          </span>
          <button
            type="button"
            onClick={() => setStatusBanner("")}
            style={{
              background: "none",
              border: "none",
              color: "#065F46",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Invite Form Card */}
      <div
        style={{
          background: "var(--wl-surface)",
          border: "1px solid var(--wl-border)",
          borderRadius: "14px",
          padding: "22px 24px",
          marginBottom: "24px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            fontSize: "0.96rem",
            fontWeight: 800,
            marginBottom: "14px",
            color: "var(--wl-primary)",
          }}
        >
          <UserPlus size={18} /> Invite New Partner
        </div>

        <form onSubmit={handleSendInvite}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
              gap: "12px",
              marginBottom: "12px",
            }}
          >
            <div>
              <label style={labelStyle}>Partner Role *</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                style={inputStyle}
              >
                {PARTNER_ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Organisation Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Horizon Impact Fund"
                value={form.organisation}
                onChange={(e) => setForm({ ...form, organisation: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Contact Person</label>
              <input
                type="text"
                placeholder="e.g. Thandiwe Moyo"
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Partner Email *</label>
              <input
                type="email"
                required
                placeholder="partner@company.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                style={inputStyle}
              />
            </div>
          </div>

          <div
            style={{
              display: "flex",
              gap: "12px",
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <input
              type="text"
              placeholder="Optional personal note or programme assignment..."
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              style={{ ...inputStyle, flex: 1, minWidth: "240px" }}
            />
            <button
              type="submit"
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
              <Send size={15} color="var(--wl-accent)" /> Send Email Invite
            </button>
          </div>
        </form>
      </div>

      {/* Partner Directory & Invites Table */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "12px",
          flexWrap: "wrap",
          gap: "10px",
        }}
      >
        <div style={{ fontWeight: 800, fontSize: "0.96rem" }}>
          Invited &amp; Active Partners ({filtered.length})
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          style={{ ...inputStyle, width: "auto", minWidth: "170px" }}
        >
          <option value="All">All Partner Roles</option>
          {PARTNER_ROLES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
      </div>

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
            <tr style={{ background: "var(--wl-primary)", color: "#FFFFFF", textAlign: "left" }}>
              <th style={thStyle}>Partner Organisation</th>
              <th style={thStyle}>Role</th>
              <th style={thStyle}>Email</th>
              <th style={thStyle}>Status</th>
              <th style={thStyle}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((inv) => (
              <tr key={inv.id} style={{ borderTop: "1px solid var(--wl-border)" }}>
                <td style={{ padding: "13px 16px" }}>
                  <div style={{ fontWeight: 700 }}>{inv.organisation}</div>
                  <div style={{ fontSize: "0.74rem", color: "var(--wl-text-muted)" }}>
                    {inv.contactName} • Invited {inv.invitedAt}
                  </div>
                </td>
                <td style={{ padding: "13px 16px" }}>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "4px 10px",
                      borderRadius: "999px",
                      background: "var(--wl-bg)",
                      border: "1px solid var(--wl-border)",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      color: "var(--wl-primary)",
                    }}
                  >
                    {inv.role === "Investor" && <TrendingUp size={13} />}
                    {inv.role === "Catalyst" && <Rocket size={13} />}
                    {inv.role === "Advisors" && <Users size={13} />}
                    {inv.roleLabel}
                  </span>
                </td>
                <td style={{ padding: "13px 16px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <Mail size={13} color="var(--wl-text-muted)" /> {inv.email}
                  </span>
                </td>
                <td style={{ padding: "13px 16px" }}>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "4px 10px",
                      borderRadius: "999px",
                      fontSize: "0.74rem",
                      fontWeight: 700,
                      background: inv.status === "Active" ? "#ECFDF5" : "#FFFBEB",
                      color: inv.status === "Active" ? "#047857" : "#B45309",
                    }}
                  >
                    {inv.status === "Active" ? <ShieldCheck size={13} /> : <Clock size={13} />}
                    {inv.status}
                  </span>
                </td>
                <td style={{ padding: "13px 16px" }}>
                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <button
                      type="button"
                      onClick={() => handleCopyLink(inv)}
                      style={actionBtn}
                    >
                      <Copy size={13} /> {copiedId === inv.id ? "Copied" : "Copy Link"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResend(inv)}
                      style={actionBtn}
                    >
                      <RefreshCw size={13} /> Resend
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemove(inv.id)}
                      style={{ ...actionBtn, color: "#B91C1C", borderColor: "#FECACA" }}
                      aria-label="Remove invite"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const thStyle = {
  padding: "12px 16px",
  fontSize: "0.74rem",
  fontWeight: 800,
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  color: "#FFFFFF",
}

const labelStyle = {
  display: "block",
  fontSize: "0.76rem",
  fontWeight: 700,
  marginBottom: "5px",
  color: "var(--wl-text)",
}

const inputStyle = {
  width: "100%",
  padding: "9px 12px",
  borderRadius: "8px",
  border: "1px solid var(--wl-border)",
  background: "#FFFFFF",
  color: "var(--wl-text)",
  fontSize: "0.84rem",
  boxSizing: "border-box",
}

const actionBtn = {
  padding: "5px 10px",
  borderRadius: "6px",
  border: "1px solid var(--wl-border)",
  background: "#FFFFFF",
  color: "var(--wl-text)",
  fontSize: "0.74rem",
  fontWeight: 600,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  gap: "4px",
}

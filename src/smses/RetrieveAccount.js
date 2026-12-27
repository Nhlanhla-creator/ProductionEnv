/**
 * The deletion notice (ADM-11). A member lands here when a role they open, or every role on their
 * account, has been deleted for more than 7 days. In the first 7 days they can still keep it here.
 * Replaces the old "Retrieve Account" form, which asked for the password again.
 */
import React, { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Loader2 } from "lucide-react"
import { auth } from "../firebaseConfig"
import { useAuth } from "../context/useAuth"
import { BRAND, INK, STATUS } from "../design/kit"
import { accountDeletionState, restoreRoles, roleLabel, formatDay } from "../utils/accountDeletion"
import { DASHBOARD_ROUTES, normaliseRoles } from "../utils/roleRoutes"
import { askServerToSaveSummary } from "../services/companySummary"

const homeFor = (roles) => DASHBOARD_ROUTES[normaliseRoles(roles)[0]] || "/"

const SUPPORT = "support@bigmarketplace.africa"

export default function RetrieveAccount() {
  const { user, userData, loading } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const page = (body) => (
    <div style={{ minHeight: "100vh", background: INK.canvas, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, fontFamily: "Inter, system-ui, sans-serif", color: INK.body }}>
      <div style={{ background: INK.card, borderRadius: 16, maxWidth: 520, width: "100%", padding: "28px 24px", boxShadow: "0 10px 30px rgba(0,0,0,.08)" }}>{body}</div>
    </div>
  )
  const button = (label, onClick, primary = true) => (
    <button type="button" onClick={onClick} disabled={busy}
      style={{ padding: "10px 18px", borderRadius: 8, border: primary ? "none" : `1px solid ${INK.line}`, background: primary ? BRAND.oldCopper : INK.card, color: primary ? "#FFFFFF" : INK.ink, fontWeight: 600, cursor: busy ? "wait" : "pointer" }}>
      {label}
    </button>
  )
  const signOut = async () => { await auth.signOut(); navigate("/auth") }

  if (loading) return page(<p style={{ display: "flex", gap: 8, alignItems: "center", margin: 0 }}><Loader2 className="animate-spin" size={18} /> Loading…</p>)
  if (!user) {
    return page(
      <>
        <h1 style={{ fontSize: 22, color: INK.ink, margin: "0 0 10px" }}>Sign in to see your account</h1>
        <p>If you deleted your account in the last 7 days, sign in and you can keep it.</p>
        {button("Sign in", () => navigate("/auth"))}
      </>
    )
  }

  const state = accountDeletionState(userData || {})
  const all = [...state.countingDown, ...state.closed].sort((a, b) => a.removeOn - b.removeOn)

  if (state.anonymised) {
    return page(
      <>
        <h1 style={{ fontSize: 22, color: INK.ink, margin: "0 0 10px" }}>This account was deleted</h1>
        <p>Its details have been removed from BIG Marketplace. To join again, sign up with a new account.</p>
        {button("Sign out", signOut)}
      </>
    )
  }

  const keep = async (roles) => {
    setBusy(true); setError("")
    try {
      await restoreRoles(user.uid, roles)
      await askServerToSaveSummary(user.uid)
      window.location.href = homeFor(roles)
    } catch (e) {
      setError(`We couldn't keep it. Try again, or contact ${SUPPORT}. ${e?.message || ""}`)
      setBusy(false)
    }
  }

  return page(
    <>
      <h1 style={{ fontSize: 22, color: INK.ink, margin: "0 0 6px" }}>{state.open.length ? "This role is being deleted" : "Your account is being deleted"}</h1>
      <p style={{ margin: "0 0 16px", color: INK.muted }}>Other members can't see it.</p>
      {all.map((r) => (
        <div key={r.role} style={{ borderTop: `1px solid ${INK.line}`, padding: "12px 0" }}>
          <div style={{ fontWeight: 600, color: INK.ink }}>{roleLabel(r.role)}</div>
          <div style={{ color: r.stage === "due" ? STATUS.bad : INK.body }}>
            {r.stage === "due" ? "Due for removal now." : `Removed on ${formatDay(r.removeOn)} (${r.daysToRemoval} ${r.daysToRemoval === 1 ? "day" : "days"}).`}
          </div>
          {r.stage === "signIn" && <div style={{ marginTop: 8 }}>{button("Keep it", () => keep([r.role]))}</div>}
        </div>
      ))}
      {state.closed.length > 0 && (
        <p style={{ background: STATUS.warnSoft, borderRadius: 10, padding: "10px 14px", margin: "8px 0 16px" }}>
          It's been more than 7 days, so only BIG can restore it now. Email <a href={`mailto:${SUPPORT}`} style={{ color: BRAND.oldCopper, fontWeight: 600 }}>{SUPPORT}</a> before {formatDay(state.closed[0].removeOn)}.
        </p>
      )}
      {error && <p role="alert" style={{ color: STATUS.bad }}>{error}</p>}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {state.open.length > 0 && button("Go to my other roles", () => navigate(homeFor(state.open)))}
        {button("Sign out", signOut, state.open.length > 0 ? false : true)}
      </div>
    </>
  )
}

"use client"

import React, { useEffect } from "react"
import { Link } from "react-router-dom"
import { waitForMatch } from "../../opportunities/tenderNotices"
import { useTenantScope } from "../../context/TenantScopeContext"

const button = { display: "inline-flex", alignItems: "center", minHeight: "44px", boxSizing: "border-box", padding: "10px 18px", borderRadius: "8px", border: "1px solid var(--wl-primary, #4A352F)", font: "inherit", fontWeight: 600, textDecoration: "none", cursor: "pointer" }

/** In place of the table when no supplier is preferred yet, so it reads on any screen. */
export default function NoMatchesYet({ onSeeAll }) {
  const wl = useTenantScope()
  const own = !wl?.isWhiteLabel
  useEffect(() => { if (own) waitForMatch() }, [own])
  return (
    <section role="status" style={{ background: "#FFFFFF", border: "1px solid var(--wl-border, #E4E4E4)", borderRadius: "10px", padding: "40px 20px", display: "grid", justifyItems: "center", gap: "10px", textAlign: "center", color: "var(--wl-text, #4A352F)" }}>
      <h2 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 600 }}>No matches yet</h2>
      <p style={{ margin: 0, maxWidth: "460px", lineHeight: 1.5 }}>No supplier both matches what you buy and has an active passport.{own ? " We'll tell you in the bell when one does." : ""} You can look through all suppliers now, or publish a tender so they come to you.</p>
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", justifyContent: "center", marginTop: "6px" }}>
        <button type="button" onClick={onSeeAll} style={{ ...button, background: "var(--wl-primary, #4A352F)", color: "#FFFFFF" }}>See all suppliers</button>
        {own && <Link to="/procurement/requests" style={{ ...button, background: "#FFFFFF", color: "var(--wl-primary, #4A352F)" }}>Go to Tenders</Link>}
      </div>
    </section>
  )
}

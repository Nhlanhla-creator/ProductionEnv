import React, { useState, useEffect } from "react"
import ProcurementSidebar from "./ProcurementSidebar"
import ProcurementHeader from "./ProcurementHeader"
import ProtectedRoute from "../../context/ProtectedRoute"
import PrismAccess from "./PrismAccess"
import { NOTICE_EVENT } from "../hooks/prismRecords"
import { INK, STATUS, ui } from "../../design/kit"
import styles from "../../AdminLayout.module.css"

// Every BIG Prism page needs a signed-in member with a corporate role, the /preview addresses included.
export default function ProcurementLayout({ children }) {
  return (
    <ProtectedRoute>
      <PrismAccess>
        <ProcurementShell>{children}</ProcurementShell>
      </PrismAccess>
    </ProtectedRoute>
  )
}

function ProcurementShell({ children }) {
  const [collapsed, setCollapsed] = useState(false)
  const [notice, setNotice] = useState("")

  // Any page that couldn't save or load says so here
  useEffect(() => {
    const show = (e) => setNotice(e.detail)
    window.addEventListener(NOTICE_EVENT, show)
    return () => window.removeEventListener(NOTICE_EVENT, show)
  }, [])

  useEffect(() => {
    const check = () => setCollapsed(document.body.classList.contains("sidebar-collapsed"))
    check()
    const obs = new MutationObserver(check)
    obs.observe(document.body, { attributes: true, attributeFilter: ["class"] })
    return () => obs.disconnect()
  }, [])

  return (
    <div className="app-layout" style={{ minHeight: "100vh", display: "flex", backgroundColor: "var(--wl-bg, #FAF7F2)" }}>
      {notice && (
        <div
          role="alert"
          className="big-kit"
          style={{ position: "fixed", top: 16, left: 16, right: 16, margin: "0 auto", maxWidth: 560, zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, padding: "12px 16px", borderRadius: 8, background: INK.card, color: INK.ink, border: `1px solid ${INK.line}`, borderLeft: `4px solid ${STATUS.bad}`, boxShadow: "0 6px 20px rgba(28, 28, 28, 0.16)", fontSize: 14 }}
        >
          <span>{notice}</span>
          <button type="button" style={ui.quiet} onClick={() => setNotice("")}>Close</button>
        </div>
      )}
      <ProcurementSidebar />
      <div
        className={`${styles.mainContent || ""} ${collapsed ? styles.sidebarCollapsed || "" : styles.sidebarExpanded || ""}`}
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          minWidth: 0,
          transition: "margin-left 0.25s ease",
        }}
      >
        <ProcurementHeader />

        <div style={{ flex: 1, overflowY: "auto" }}>
          {children}
        </div>
      </div>
    </div>
  )
}

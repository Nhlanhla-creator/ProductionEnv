"use client"

/* My activity (BIG Score brief, section 10). The old Application Tracker on the BIG Score page showed
   "Not Applied" in red, as if not asking for an intern were a credibility problem. It now lives with the
   requests as a neutral summary, with statuses that fit each kind of request. */

import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { doc, getDoc } from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"
import { getScopedApplicationDocuments, resolveApplicationScope } from "../../utils/application-scope"

const K = { ink: "#1C1C1C", body: "#372C27", muted: "#6B6B6B", line: "#E4E4E4", paper: "#F6F5F2", copper: "#754A2D", good: "#2E7D5B", info: "#2F7A8C" }

const statusOf = (data, sections) => {
  if (!data) return { word: "Not started", tone: K.muted }
  if (data.status === "submitted" || data.submittedAt || data.applicationSubmitted === true) return { word: "Matching", tone: K.info }
  const done = sections.filter((s) => data.completedSections?.[s] === true).length
  return done ? { word: "Draft", tone: K.copper } : { word: "Not started", tone: K.muted }
}

export default function MyActivity({ current }) {
  const navigate = useNavigate()
  const [rows, setRows] = useState(null)

  useEffect(() => {
    let live = true
    const unsub = auth.onAuthStateChanged(async (user) => {
      if (!user) return
      const read = async (col) => {
        try { const s = await getDoc(doc(db, col, user.uid)); return s.exists() ? s.data() : null } catch { return null }
      }
      let products = { word: "Not started", tone: K.muted }
      try {
        const scope = await resolveApplicationScope(user)
        const docs = scope ? await getScopedApplicationDocuments("productApplications", scope) : []
        const list = docs.map((d) => d.data())
        const matching = list.filter((d) => d.status === "submitted").length
        const drafts = list.length - matching
        if (list.length) products = { word: [matching && `${matching} matching`, drafts && `${drafts} draft${drafts > 1 ? "s" : ""}`].filter(Boolean).join(", "), tone: matching ? K.info : K.copper }
      } catch { /* keep the default */ }
      const [funding, advisors, interns] = await Promise.all([read("universalProfiles"), read("advisoryApplications"), read("internApplications")])
      if (!live) return
      setRows([
        { id: "funding", label: "Funding and support", to: "/opportunities/funding", ...statusOf(funding?.applicationSubmitted || funding?.completedSections?.declarationCommitment ? funding : null, ["declarationCommitment"]) },
        { id: "products", label: "Products and services", to: "/requests/products-services", ...products },
        { id: "advisors", label: "Advisors and board members", to: "/requests/advisors", ...statusOf(advisors, ["advisoryNeedsAssessment", "documentUploads"]) },
        { id: "interns", label: "Interns", to: "/requests/interns", ...statusOf(interns, ["jobOverview", "internshipRequest", "matchingAgreement"]) },
      ])
    })
    return () => { live = false; unsub() }
  }, [])

  if (!rows) return null
  return (
    <nav aria-label="My activity" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8, margin: "0 0 16px", fontFamily: "Inter, system-ui, sans-serif" }}>
      {rows.map((r) => (
        <button key={r.id} type="button" onClick={() => navigate(r.to)} aria-current={r.id === current ? "page" : undefined}
          style={{ textAlign: "left", padding: "10px 12px", borderRadius: 12, cursor: "pointer", fontFamily: "inherit", background: r.id === current ? K.paper : "#fff", border: `1px solid ${r.id === current ? K.copper : K.line}` }}>
          <span style={{ display: "block", fontSize: 12.5, color: K.muted }}>{r.label}</span>
          <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, fontWeight: 600, color: K.ink }}>
            <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 999, background: r.tone }} />{r.word}
          </span>
        </button>
      ))}
    </nav>
  )
}

"use client"

/* My activity (BIG Score brief, section 10). The old Application Tracker on the BIG Score page showed
   "Not Applied" in red, as if not asking for an intern were a credibility problem. It now lives with the
   requests as a neutral summary, with statuses that fit each kind of request.
   Funding is not in this strip: it lives under My Opportunities (Platform QA brief v2, 3.4, 14 Dec 2026). */

import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useNgoAccount } from "../ngo/useNgoAccount"
import { NGO_GOAL_EARN_INCOME } from "../ngo/ngoMenu"
import { auth } from "../../firebaseConfig"
import { getScopedApplicationDocuments, resolveApplicationScope } from "../../utils/application-scope"
import { requestState } from "./requestState"

const K = { ink: "#1C1C1C", body: "#372C27", muted: "#6B6B6B", line: "#E4E4E4", paper: "#F6F5F2", copper: "#754A2D", info: "#2F7A8C" }

const TONES = { matching: K.info, draft: K.copper, closed: K.muted, none: K.muted }

export default function MyActivity({ current }) {
  const navigate = useNavigate()
  const [rows, setRows] = useState(null)
  // NGOs: NGO words, and no Products and services tile unless the earn-income goal is chosen (QA NGO-12).
  const ngo = useNgoAccount()

  useEffect(() => {
    let live = true
    const unsub = auth.onAuthStateChanged(async (user) => {
      if (!user) return
      // Each list reads the same collection as its own page. Advisor and intern requests moved to the V2
      // collections, so the strip said "Not started" for requests already sent (final QA, 22 Dec 2026).
      let scope = null
      try { scope = await resolveApplicationScope(user) } catch (e) { console.warn("My activity: requests could not be read", e?.code || e) }
      const read = async (...collections) => {
        const found = await Promise.all(collections.map(async (name) => {
          try { return (await getScopedApplicationDocuments(name, scope)).map((d) => d.data()) } catch (e) { console.warn(`My activity: ${name}`, e?.code || e); return null }
        }))
        return found.every((f) => f === null) ? null : requestState(found.flatMap((f) => f || []))
      }
      const [products, advisors, interns] = scope
        ? await Promise.all([read("productApplications"), read("advisoryApplicationsV2"), read("internApplicationsV2")])
        : [null, null, null]
      if (!live) return
      // A list that could not be read is left out, never shown as "Not started".
      setRows([
        { id: "products", label: "Products and services", to: "/requests/products-services", state: products },
        { id: "advisors", label: "Advisors and board members", to: "/requests/advisors", state: advisors },
        { id: "interns", label: "Interns", to: "/requests/interns", state: interns },
      ].filter((r) => r.state).map(({ state, ...r }) => ({ ...r, word: state.word, tone: TONES[state.kind] })))
    })
    return () => { live = false; unsub() }
  }, [])

  const shown = (rows || [])
    .filter((r) => !ngo.isNgo || r.id !== "products" || ngo.goals.has(NGO_GOAL_EARN_INCOME))
    .map((r) => (ngo.isNgo && r.id === "advisors" ? { ...r, label: "Advisors and trustees" } : r))
  if (!shown.length) return null
  return (
    <nav aria-label="My activity" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8, margin: "0 0 16px", fontFamily: "Inter, system-ui, sans-serif" }}>
      {shown.map((r) => (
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

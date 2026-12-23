import React, { useEffect, useState } from "react"
import { doc, getDoc } from "firebase/firestore"
import { db } from "../../firebaseConfig"

// The five parts of the BIG Score, as saved with it
const PILLARS = [
  ["compliance", "Compliance"],
  ["legitimacy", "Legitimacy"],
  ["leadership", "Leadership and governance"],
  ["operational", "Operational strength"],
  ["fundability", "Capital appeal"],
]

/** The supplier's saved pillar scores. Shows nothing worked out or assumed: no saved score, no figures. */
export default function PillarScores({ supplier }) {
  const id = supplier?.isSample ? null : supplier?.id
  const [state, setState] = useState({ loading: !!id, scores: null })

  useEffect(() => {
    if (!id) {
      setState({ loading: false, scores: null })
      return undefined
    }
    let alive = true
    setState({ loading: true, scores: null })
    getDoc(doc(db, "bigEvaluations", id))
      .then((snap) => alive && setState({ loading: false, scores: snap.exists() ? snap.data().scores || null : null }))
      .catch(() => alive && setState({ loading: false, scores: null }))
    return () => {
      alive = false
    }
  }, [id])

  const rows = PILLARS.map(([key, label]) => ({ key, label, value: state.scores?.[key] })).filter((r) => Number.isFinite(r.value))
  const note = { margin: 0, fontSize: "0.8rem", lineHeight: 1.5, color: "var(--wl-text-muted, #6B6B6B)" }

  if (state.loading) return <p style={note}>Loading the scores…</p>
  if (!rows.length) {
    return <p style={note}>{supplier?.isSample ? "Sample supplier: there are no pillar scores." : "No pillar scores are saved for this supplier yet."}</p>
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      {rows.map(({ key, label, value }) => {
        const colour = value >= 75 ? "#2E7D32" : value >= 50 ? "#E67E22" : "#C62828"
        return (
          <div key={key}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.825rem", fontWeight: 600, color: "var(--wl-primary, #4A352F)" }}>
              <span>{label}</span>
              <span style={{ color: colour }}>{Math.round(value)}</span>
            </div>
            <div style={{ height: "6px", marginTop: "4px", borderRadius: "3px", background: "#E4E4E4", overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${Math.min(100, Math.max(0, value))}%`, background: colour }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

/**
 * Where an intern's applications stand (intern round, 21 Dec 2026), in seven stages a student understands,
 * replacing the 13-stage funder pipeline. Click a stage to filter the table; click it again to clear.
 */
import React, { useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { collection, getDocs, query, where } from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"
import { ACCENTS, INK, RADIUS, STATUS, TYPE } from "../../design/kit"
import { applicationStatus, STAGES, stageOf } from "../internModel"

const COLOURS = [ACCENTS.slate, ACCENTS.petrol, ACCENTS.violet, ACCENTS.copper, ACCENTS.teal, STATUS.good, ACCENTS.olive]

export default function InternStageStrip({ value, onChange }) {
  const [apps, setApps] = useState([])
  useEffect(() => onAuthStateChanged(auth, (u) => {
    if (!u) return setApps([])
    getDocs(query(collection(db, "internshipApplications"), where("applicantId", "==", u.uid)))
      .then((q) => setApps(q.docs.map((d) => d.data())), () => setApps([]))
  }), [])
  const counts = STAGES.map((s, i) => ({ ...s, colour: COLOURS[i], n: apps.filter((a) => stageOf(applicationStatus(a)) === s.id).length }))
  const total = apps.length
  return (
    <section aria-labelledby="stage-strip">
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
        <h2 id="stage-strip" style={{ ...TYPE.h3, margin: 0, color: INK.ink, flex: 1 }}>My applications</h2>
        <span style={{ fontSize: 13, color: INK.muted }}>{total ? `${total} in total. Click a stage to filter the table.` : "Apply below. Each application shows here by stage."}</span>
      </div>
      <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 8 }}>
        {counts.map((s) => {
          const on = value === s.id
          return (
            <li key={s.id}>
              <button type="button" aria-pressed={on} onClick={() => onChange(on ? "" : s.id)}
                style={{ width: "100%", textAlign: "left", cursor: "pointer", fontFamily: "inherit", borderRadius: RADIUS.control, padding: "12px 12px 10px", minHeight: 64,
                  border: `2px solid ${on ? s.colour : "transparent"}`, borderTop: `4px solid ${s.n || on ? s.colour : INK.line}`, background: s.n ? `${s.colour}14` : INK.canvas }}>
                <span style={{ display: "block", fontSize: 26, fontWeight: 700, color: s.n ? INK.ink : INK.muted }}>{s.n}</span>
                <span style={{ display: "block", fontSize: 13, color: INK.body }}>{s.label}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

"use client"
import React, { useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { Link } from "react-router-dom"
import { auth } from "../../firebaseConfig"
import { TYPE, ui } from "../../design/kit"
import { Panel, RecordPage } from "../../components/records/RecordParts"
import { loadMembers } from "../members"

const AREAS = [
  ["Your members", "/associator-ecosystem/smse", "SMEs/NGOs that say they belong to your association."],
  ["Investors", "/associator-ecosystem/investor", "Funders that say they belong to your association."],
  ["Catalysts", "/associator-ecosystem/catalyst", "Support programmes that say they belong to your association."],
  ["Advisors", "/associator-ecosystem/advisor", "Advisors that say they belong to your association."],
]

/** The way into the four lists. The only number is the association's own member count, from the records. */
export default function AssociatorEcosystem() {
  const [count, setCount] = useState(null)

  useEffect(() => {
    let on = true
    const stop = onAuthStateChanged(auth, (user) => {
      if (user) loadMembers(user.uid).then((d) => on && d.name && setCount(d.members.length)).catch(() => {})
    })
    return () => { on = false; stop() }
  }, [])

  return (
    <RecordPage title="Member ecosystem" text="Everyone on BIG who says they belong to your association.">
      <div className="rp-two">
        {AREAS.map(([title, to, text], i) => (
          <Panel key={to} title={i === 0 && count !== null ? `${title} (${count.toLocaleString("en-ZA")})` : title}>
            <p style={{ ...TYPE.body, margin: "0 0 16px" }}>{text}</p>
            <Link to={to} aria-label={`Open ${title.toLowerCase()}`} style={{ ...ui.button, minHeight: 44, boxSizing: "border-box", textDecoration: "none", display: "inline-flex", alignItems: "center" }}>Open list</Link>
          </Panel>
        ))}
      </div>
    </RecordPage>
  )
}

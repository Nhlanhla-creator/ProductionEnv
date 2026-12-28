"use client"
import React, { useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { auth } from "../../firebaseConfig"
import { BRAND, INK, TYPE, ui } from "../../design/kit"
import { Panel, RecordPage } from "../../components/records/RecordParts"
import { PAYMENTS_LIVE, PaymentsOffNote, mailtoFor } from "../../billing/payments"
import { loadMembers } from "../members"
import { ASSOCIATION_PLANS, ASSOCIATION_TRIAL_DAYS, planFor, yearly } from "../plans"

const rand = (n) => `R${n.toLocaleString("en-US").replace(/,/g, " ")}`
const number = (n) => n.toLocaleString("en-US").replace(/,/g, " ")
const TOOLS = ["Your members by sector and province", "Investors, catalysts and advisors who belong to your association", "Market insights about your members", "Messages and calendar"]

/** Prices only: nothing can be bought yet, and no plan is switched on or off here. */
export default function Plans() {
  const [members, setMembers] = useState(null)

  useEffect(() => {
    let on = true
    const stop = onAuthStateChanged(auth, (user) => {
      if (user) loadMembers(user.uid).then((d) => on && d.name && setMembers(d.members.length)).catch(() => {})
    })
    return () => { on = false; stop() }
  }, [])

  const fits = members === null ? null : planFor(members)

  return (
    <RecordPage title="Plans for associations" text="The price follows the number of your members on BIG. VAT is included, and a year costs the same as 10 months.">
      {members !== null && (
        <p role="status" style={{ ...TYPE.body, margin: 0 }}>
          You have <b>{number(members)}</b> {members === 1 ? "member" : "members"} on BIG. {fits ? <>That fits <b>{fits.label}</b>.</> : "Ask us for a quote."}
        </p>
      )}
      <div className="rp-tiles">
        {ASSOCIATION_PLANS.map((p) => (
          <section key={p.key} aria-label={p.label} style={{ ...ui.card, padding: 20, border: fits?.key === p.key ? `2px solid ${BRAND.oldCopper}` : ui.card.border }}>
            <h2 style={{ ...TYPE.h3, margin: 0 }}>{p.label}</h2>
            <p style={{ margin: "10px 0 0", fontSize: 28, fontWeight: 700 }}>{p.monthly ? rand(p.monthly) : "Free"}</p>
            <p style={{ ...TYPE.small, margin: "2px 0 0", color: INK.muted }}>{p.monthly ? `a month, or ${rand(yearly(p))} a year` : "No card needed"}</p>
            <p style={{ ...TYPE.body, margin: "12px 0 0" }}>Up to {number(p.upTo)} members</p>
          </section>
        ))}
        <section aria-label="Larger associations" style={{ ...ui.card, padding: 20 }}>
          <h2 style={{ ...TYPE.h3, margin: 0 }}>Larger</h2>
          <p style={{ margin: "10px 0 0", fontSize: 28, fontWeight: 700 }}>By quote</p>
          <p style={{ ...TYPE.body, margin: "12px 0 0" }}>More than {number(2000)} members</p>
          <a href={mailtoFor("a quote for our association")} style={{ ...ui.button, minHeight: 44, boxSizing: "border-box", textDecoration: "none", display: "inline-flex", alignItems: "center", marginTop: 12 }}>Ask for a quote</a>
        </section>
      </div>
      <div className="rp-two">
        <Panel title="In every plan">
          <ul style={{ ...TYPE.body, margin: 0, paddingLeft: 18, display: "grid", gap: 6 }}>{TOOLS.map((t) => <li key={t}>{t}</li>)}</ul>
        </Panel>
        <Panel title="Good to know">
          <ul style={{ ...TYPE.body, margin: 0, paddingLeft: 18, display: "grid", gap: 6 }}>
            <li>Paid plans start with {ASSOCIATION_TRIAL_DAYS} days free, once for each association. No card needed.</li>
            <li>Your members keep their own BIG plans. This plan doesn't pay for theirs.</li>
          </ul>
        </Panel>
      </div>
      {!PAYMENTS_LIVE && <PaymentsOffNote what="a plan for our association" />}
    </RecordPage>
  )
}

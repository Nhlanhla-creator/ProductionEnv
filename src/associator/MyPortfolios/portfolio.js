"use client"
import React, { useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { Link } from "react-router-dom"
import { auth } from "../../firebaseConfig"
import { TYPE, ui } from "../../design/kit"
import { Bars, Message, Panel, RecordPage, Tile, loading } from "../../components/records/RecordParts"
import { TURNOVER_BANDS } from "../../smses/UniversalProfile/companySummary"
import { countBy, loadMembers } from "../members"

// The same lines supplier matching uses for its ownership labels
const OWNED = [["blackOwnership", 51, "Black-owned"], ["womenOwnership", 30, "Women-owned"], ["youthOwnership", 25, "Youth-owned"], ["disabilityOwnership", 5, "Owned by people with disabilities"]]

/** Totals only, counted from the members' summaries. A blank answer is counted as "Not given", never guessed. */
export function insightsOf(members) {
  const bands = countBy(members, "turnover")
  const order = [...TURNOVER_BANDS.map((b) => b.label), "Not given"]
  const withStaff = members.map((m) => Number.parseInt(m.employees, 10)).filter((n) => Number.isFinite(n) && n >= 0)
  const owners = members.map((m) => m.company?.ownershipManagement?.totals).filter(Boolean)
  return {
    sector: countBy(members, "sector"), province: countBy(members, "province"), size: countBy(members, "size"),
    turnover: order.map((label) => bands.find((b) => b.label === label)).filter(Boolean),
    jobs: withStaff.reduce((a, b) => a + b, 0), jobsFrom: withStaff.length,
    ownership: OWNED.map(([key, least, name]) => ({ label: `${name} (${least}% or more)`, value: owners.filter((o) => o[key] >= least).length })), ownersFrom: owners.length,
  }
}

const note = { ...TYPE.small, margin: "14px 0 0" }
const primary = { ...ui.primary, minHeight: 44, boxSizing: "border-box", textDecoration: "none" }

/** Market Insights for an association: its own members as a group. No member is named and nothing is estimated. */
export default function AssociatorPortfolio() {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let on = true
    const stop = onAuthStateChanged(auth, (user) => {
      if (user) loadMembers(user.uid).then((d) => on && setData(d)).catch(() => on && setFailed(true))
    })
    return () => { on = false; stop() }
  }, [])

  const members = data?.members || []
  const x = insightsOf(members)
  const of = (n) => `${n} of ${members.length} ${members.length === 1 ? "member" : "members"}`

  return (
    <RecordPage title="Market Insights" text="Your members as a group, counted from the profiles they keep on BIG.">
      {failed ? <Message problem title="Your insights couldn't be loaded" text="Reload the page to try again. Nothing was changed." />
        : !data ? loading("your insights")
          : !data.name ? (
            <Message title="Complete your profile first" text="Choose your association's name in your profile. BIG uses it to find your members.">
              <Link to="/associator-profile/instructions" style={primary}>Open my profile</Link>
            </Message>
          ) : !members.length ? (
            <Message title="Nothing to show yet" text={`Your insights start when members choose “${data.name}” under industry associations in their profile.`} />
          ) : (
            <>
              <div className="rp-tiles">
                <Tile label="Members on BIG" value={members.length} />
                <Tile label="People employed" value={x.jobsFrom ? x.jobs : "Not given"} note={`Full-time, from ${of(x.jobsFrom)}`} />
              </div>
              <div className="rp-two">
                <Panel title="Members by main sector"><Bars rows={x.sector.slice(0, 10)} /></Panel>
                <Panel title="Members by province"><Bars rows={x.province} /></Panel>
                <Panel title="Members by size"><Bars rows={x.size} /></Panel>
                <Panel title="Members by yearly turnover"><Bars rows={x.turnover} /></Panel>
                <Panel title="Members by ownership">
                  {x.ownersFrom ? <Bars rows={x.ownership} /> : <p style={{ ...TYPE.body, margin: 0 }}>No member has recorded its shareholders yet.</p>}
                  {x.ownersFrom > 0 && <p style={note}>From {of(x.ownersFrom)}. One member can be in more than one group.</p>}
                </Panel>
              </div>
              <div><Link to="/associator-ecosystem/smse" style={primary}>See your members</Link></div>
            </>
          )}
    </RecordPage>
  )
}

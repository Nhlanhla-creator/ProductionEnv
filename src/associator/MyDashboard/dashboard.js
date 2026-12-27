"use client"
import React, { useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { Link } from "react-router-dom"
import { auth } from "../../firebaseConfig"
import { ui } from "../../design/kit"
import { Bars, Message, Panel, RecordPage, RecordTable, Tile, loading } from "../../components/records/RecordParts"
import { countBy, loadMembers } from "../members"

const button = { ...ui.primary, minHeight: 44, boxSizing: "border-box" }
const quiet = { ...ui.button, minHeight: 44, boxSizing: "border-box", textDecoration: "none" }
const OTHERS = [["Investors", "/associator-ecosystem/investor"], ["Catalysts", "/associator-ecosystem/catalyst"], ["Advisors", "/associator-ecosystem/advisor"]]

/** The association's own members, from the records on file. No platform-wide figures and no samples. */
export default function AssociatorDashboard() {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let on = true
    const stop = onAuthStateChanged(auth, (user) => {
      if (!user) return
      loadMembers(user.uid).then((d) => on && setData(d)).catch(() => on && setFailed(true))
    })
    return () => { on = false; stop() }
  }, [])

  const members = data?.members || []
  const given = (key) => countBy(members, key).filter((x) => x.label !== "Not given").length

  return (
    <RecordPage title="Your members" text={data?.name ? `SMEs/NGOs on BIG that say they belong to ${data.name}.` : "SMEs/NGOs on BIG that belong to your association."}>
      {failed ? <Message problem title="Your members couldn't be loaded" text="Reload the page to try again. Nothing was changed." />
        : !data ? loading("your members")
          : !data.name ? (
            <Message title="Complete your profile first" text="Choose your association's name in your profile. BIG uses it to find the members who say they belong to you.">
              <Link to="/associator-profile" style={{ ...button, textDecoration: "none" }}>Open my profile</Link>
            </Message>
          ) : !members.length ? (
            <Message title="No members on BIG yet" text={`Ask your members to choose “${data.name}” under industry associations in their BIG profile. They then appear here.`} />
          ) : (
            <>
              <div className="rp-tiles">
                <Tile label="Members on BIG" value={members.length} />
                <Tile label="Sectors" value={given("sector")} />
                <Tile label="Provinces" value={given("province")} />
              </div>
              <div className="rp-two">
                <Panel title="Members by main sector"><Bars rows={countBy(members, "sector").slice(0, 8)} /></Panel>
                <Panel title="Members by province"><Bars rows={countBy(members, "province")} /></Panel>
              </div>
              <RecordTable label="Members" rows={members.slice(0, 10)} columns={[{ key: "name", label: "Member" }, { key: "sector", label: "Main sector", show: (r) => r.sector || "Not given" }, { key: "province", label: "Province", show: (r) => r.province || "Not given" }]} />
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                <Link to="/associator-ecosystem/smse" style={{ ...button, textDecoration: "none" }}>{members.length > 10 ? `See all ${members.length} members` : "Open member details"}</Link>
                {OTHERS.map(([name, to]) => <Link key={to} to={to} style={quiet}>{name}</Link>)}
              </div>
            </>
          )}
    </RecordPage>
  )
}

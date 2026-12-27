"use client"
import React, { useEffect, useState } from "react"
import { collection, getCountFromServer, getDocs, orderBy, query, where } from "firebase/firestore"
import { db } from "../../firebaseConfig"
import { ui } from "../../design/kit"
import { Bars, Message, Panel, RecordPage, RecordTable, Tile, loading } from "../../components/records/RecordParts"
import { asDate, personName, showDate } from "../lib/adminRecords"

const ACTIVE_DAYS = 14
const activeSince = () => new Date(Date.now() - ACTIVE_DAYS * 864e5)
const users = () => collection(db, "users")

/** A count, or null when it can't be read. Never 0 or a sample in its place. */
const count = async (q) => {
  try { return (await getCountFromServer(q)).data().count } catch { return null }
}

export const lastSixMonths = (now = new Date()) => [5, 4, 3, 2, 1, 0].map((back) => {
  const from = new Date(now.getFullYear(), now.getMonth() - back, 1)
  return { from, to: new Date(from.getFullYear(), from.getMonth() + 1, 1), label: from.toLocaleDateString("en-ZA", { month: "short", year: "numeric" }) }
})

async function loadFigures() {
  const profiles = [["SMEs/NGOs", "universalProfiles"], ["Investors", "MyuniversalProfiles"], ["Catalysts", "catalystProfiles"], ["Advisors", "advisorProfiles"], ["Interns", "internProfiles"]]
  const [accounts, active, associations, types, months] = await Promise.all([
    count(users()),
    count(query(users(), where("lastActiveAt", ">=", activeSince()))),
    // Associations are saved with the SME/NGO profiles and marked `isAssociation`.
    count(query(collection(db, "universalProfiles"), where("isAssociation", "==", true))),
    Promise.all(profiles.map(async ([label, name]) => ({ label, value: await count(collection(db, name)) }))),
    Promise.all(lastSixMonths().map(async (m) => ({ label: m.label, value: await count(query(users(), where("createdAt", ">=", m.from), where("createdAt", "<", m.to))) }))),
  ])
  const byType = types.map((t, i) => (i === 0 && t.value !== null ? { ...t, value: Math.max(0, t.value - (associations || 0)) } : t))
  if (associations !== null) byType.push({ label: "Associations", value: associations })
  return { accounts, active, byType, months }
}

const known = (rows) => rows.filter((r) => r.value !== null)
const unread = "Couldn't be read. Reload to try again."
const Figures = ({ rows }) => {
  const list = known(rows)
  return (
    <>
      {list.length > 0 && <Bars rows={list} />}
      {list.length < rows.length && <p style={{ margin: "12px 0 0", fontSize: 13 }}>{list.length ? "Some figures couldn't be read, so they are left out." : unread}</p>}
    </>
  )
}

export default function AdminDashboard() {
  const [figures, setFigures] = useState(null)
  const [people, setPeople] = useState(null) // null closed, "loading", "failed", or rows

  useEffect(() => {
    let on = true
    loadFigures().then((f) => on && setFigures(f))
    return () => { on = false }
  }, [])

  const showActive = async () => {
    if (people) { setPeople(null); return }
    setPeople("loading")
    try {
      const snap = await getDocs(query(users(), where("lastActiveAt", ">=", activeSince()), orderBy("lastActiveAt", "desc")))
      setPeople(snap.docs.map((d) => { const u = d.data(); return { id: d.id, name: personName(u), email: u.email || "No email on file", lastActive: asDate(u.lastActiveAt) } }))
    } catch { setPeople("failed") }
  }

  return (
    <RecordPage title="Admin dashboard" text="Counted from the records on file when this page opened.">
      {!figures ? loading("figures") : (
        <>
          <div className="rp-tiles">
            <Tile label="Accounts" value={figures.accounts ?? "–"} note={figures.accounts === null ? unread : "Everyone who has signed up"} />
            <Tile label="Active members" value={figures.active ?? "–"} note={figures.active === null ? unread : `Signed in during the last ${ACTIVE_DAYS} days`} />
          </div>
          <div><button type="button" style={{ ...ui.button, minHeight: 44 }} aria-expanded={!!people} onClick={showActive}>{people ? "Hide active members" : "Show active members"}</button></div>
          {people === "loading" ? loading("active members")
            : people === "failed" ? <Message problem title="The active members couldn't be loaded" text="Try again in a moment." />
              : people && (people.length
                ? <RecordTable label="Active members" rows={people} columns={[{ key: "name", label: "Name" }, { key: "email", label: "Email" }, { key: "lastActive", label: "Last active", show: (r) => showDate(r.lastActive) }]} />
                : <Message title="Nobody has signed in lately" text={`No member has been active in the last ${ACTIVE_DAYS} days.`} />)}
          <div className="rp-two">
            <Panel title="Profiles by type"><Figures rows={figures.byType} /></Panel>
            <Panel title="New accounts each month"><Figures rows={figures.months} /></Panel>
          </div>
          <Panel title="Waiting to be connected">
            <div className="rp-tiles">
              <Tile label="Income" value={null} note="Needs payments confirmed by the server." />
              <Tile label="Costs and runway" value={null} note="Needs BIG's accounting records." />
              <Tile label="Successful matches" value={null} note="Needs one record of matches for all members." />
              <Tile label="Uptime and errors" value={null} note="Needs a monitoring service." />
              <Tile label="AI use and cost" value={null} note="Needs usage logged on the server." />
            </div>
          </Panel>
        </>
      )}
    </RecordPage>
  )
}

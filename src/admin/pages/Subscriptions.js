"use client"
import React, { useEffect, useMemo, useState } from "react"
import { collection, getDocs } from "firebase/firestore"
import { db } from "../../firebaseConfig"
import { PAYMENTS_LIVE } from "../../billing/payments"
import { ui } from "../../design/kit"
import { Message, RecordPage, RecordTable, Tile, loading } from "../../components/records/RecordParts"
import { planRows, showDate } from "../lib/adminRecords"

const COLUMNS = [
  { key: "name", label: "Member", show: (r) => <><b>{r.name}</b><br />{r.email || "No email on file"}</> },
  { key: "type", label: "Type" },
  { key: "plan", label: "Plan" },
  { key: "state", label: "Where it stands" },
  { key: "started", label: "Started", show: (r) => showDate(r.started) },
  { key: "ends", label: "Ends or renews", show: (r) => showDate(r.ends) },
]

/** Members' plans as saved on their accounts. Read only: plans are changed by the member, not here. */
export default function Subscriptions() {
  const [rows, setRows] = useState(null)
  const [failed, setFailed] = useState(false)
  const [search, setSearch] = useState("")
  const [state, setState] = useState("")

  useEffect(() => {
    let on = true
    getDocs(collection(db, "users"))
      .then((snap) => on && setRows(planRows(snap.docs.map((d) => ({ id: d.id, ...d.data() })))))
      .catch(() => on && setFailed(true))
    return () => { on = false }
  }, [])

  const states = useMemo(() => [...new Set((rows || []).map((r) => r.state))].sort(), [rows])
  const shown = (rows || []).filter((r) => (!state || r.state === state) && `${r.name} ${r.email}`.toLowerCase().includes(search.trim().toLowerCase()))
  const count = (...names) => rows.filter((r) => names.includes(r.state)).length

  return (
    <RecordPage title="Subscriptions" text="Members on a plan above the free one, as saved on their accounts.">
      {failed ? <Message problem title="The plans couldn't be loaded" text="Reload the page to try again. Nothing was changed." />
        : !rows ? loading("plans") : (
          <>
            <div className="rp-tiles">
              <Tile label="On a free trial" value={count("Free trial")} />
              <Tile label="On a voucher" value={count("Voucher")} />
              <Tile label="Trial or voucher ended" value={count("Trial ended", "Voucher ended")} note="Back on the free plan" />
              <Tile label="Monthly income" value={null} note={PAYMENTS_LIVE ? "Shows once the server confirms payments." : "Payments are switched off, so nobody has been charged."} />
            </div>
            {rows.length === 0 ? <Message title="No plans yet" text="Members appear here when they start a trial, use a voucher or choose a plan." /> : (
              <>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                  <label style={{ ...ui.label, flex: "1 1 240px" }}>Search by name or email<input type="search" value={search} onChange={(e) => setSearch(e.target.value)} style={ui.field} /></label>
                  <label style={{ ...ui.label, flex: "0 1 220px" }}>Where it stands
                    <select value={state} onChange={(e) => setState(e.target.value)} style={ui.field}><option value="">All ({rows.length})</option>{states.map((x) => <option key={x}>{x}</option>)}</select>
                  </label>
                </div>
                {shown.length ? <RecordTable label="Members' plans" columns={COLUMNS} rows={shown} /> : <Message title="No plans match" text="Change the search or the filter." />}
              </>
            )}
          </>
        )}
    </RecordPage>
  )
}

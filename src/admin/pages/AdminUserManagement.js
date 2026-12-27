"use client"
import React, { useEffect, useState } from "react"
import { collection, getDocs } from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"
import { Message, RecordPage, RecordTable, Tile, loading } from "../../components/records/RecordParts"
import { adminRows, showDate } from "../lib/adminRecords"

const COLUMNS = [
  { key: "name", label: "Name", show: (r) => <><b>{r.name}</b>{r.id === auth.currentUser?.uid ? " (you)" : ""}</> },
  { key: "email", label: "Email", show: (r) => r.email || "No email on file" },
  { key: "lastActive", label: "Last active", show: (r) => showDate(r.lastActive) },
]

/** The accounts the database treats as BIG admins. Read only: adding or removing one needs the server. */
export default function AdminUserManagement() {
  const [rows, setRows] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let on = true
    getDocs(collection(db, "users"))
      .then((snap) => on && setRows(adminRows(snap.docs.map((d) => ({ id: d.id, ...d.data() })))))
      .catch(() => on && setFailed(true))
    return () => { on = false }
  }, [])

  return (
    <RecordPage title="Admin users" text="Every account with the Admin role. An admin can read and change all records.">
      {failed ? <Message problem title="The admin accounts couldn't be loaded" text="Reload the page to try again. Nothing was changed." />
        : !rows ? loading("admin accounts") : (
          <>
            <div className="rp-tiles"><Tile label="Accounts with admin access" value={rows.length} note="If you don't know one of these, ask the developer to remove it." /></div>
            {rows.length ? <RecordTable label="Admin accounts" columns={COLUMNS} rows={rows} />
              : <Message title="No account has the Admin role" text="Access may have been given on the server instead. The developer can check." />}
            <p style={{ margin: 0, fontSize: 13 }}>Two-step sign-in, and admin access given on the server, can't be seen from this page.</p>
          </>
        )}
    </RecordPage>
  )
}

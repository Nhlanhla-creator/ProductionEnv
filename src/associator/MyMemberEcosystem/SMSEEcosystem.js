"use client"
import React, { useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { Link } from "react-router-dom"
import * as XLSX from "xlsx"
import { auth } from "../../firebaseConfig"
import { TYPE, ui } from "../../design/kit"
import { Message, RecordPage, RecordTable, Tile, loading } from "../../components/records/RecordParts"
import SupplierDetailsModal from "../../smses/MySupplierMatches/SupplierDetailsModal"
import { countBy, loadMembers } from "../members"

const PAGE = 20
const primary = { ...ui.primary, minHeight: 44, boxSizing: "border-box" }
const quiet = { ...ui.button, minHeight: 44, boxSizing: "border-box" }
const field = { ...ui.field, minHeight: 44 }

/** What goes into the Excel file: the same facts the page shows, so no contact details and turnover as a band. */
export const exportRows = (members) => members.map((m) => ({
  Member: m.name, "Business type": m.type, "Main sector": m.sector, Province: m.province, Size: m.size, Employees: m.employees,
  "Yearly turnover": m.turnover, "B-BBEE level": m.bbbee, "Documents on file": m.documents.join(", "),
}))

function saveExcel(members) {
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(exportRows(members)), "Members")
  XLSX.writeFile(book, `Members_${new Date().toISOString().slice(0, 10)}.xlsx`)
}

const choices = (members, key) => countBy(members, key).map((x) => x.label).filter((l) => l !== "Not given").sort()

/** The association's members, each from its company summary (see ../members.js). */
export default function SMSEEcosystem() {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const [search, setSearch] = useState("")
  const [sector, setSector] = useState("")
  const [size, setSize] = useState("")
  const [shown, setShown] = useState(PAGE)
  const [open, setOpen] = useState(null)

  useEffect(() => {
    let on = true
    const stop = onAuthStateChanged(auth, (user) => {
      if (!user) return
      loadMembers(user.uid).then((d) => on && setData(d)).catch(() => on && setFailed(true))
    })
    return () => { on = false; stop() }
  }, [])

  const members = data?.members || []
  const found = members.filter((m) => m.name.toLowerCase().includes(search.trim().toLowerCase()) && (!sector || m.sector === sector) && (!size || m.size === size))
  const pick = (set) => (e) => { set(e.target.value); setShown(PAGE) }

  return (
    <RecordPage title="Your members" text={data?.name ? `SMEs/NGOs on BIG that say they belong to ${data.name}. Turnover shows as a range, and you write to members through BIG Messages.` : "SMEs/NGOs on BIG that say they belong to your association."}>
      {failed ? <Message problem title="Your members couldn't be loaded" text="Reload the page to try again. Nothing was changed." />
        : !data ? loading("your members")
          : !data.name ? (
            <Message title="Complete your profile first" text="Choose your association's name in your profile. BIG uses it to find your members.">
              <Link to="/associator-profile/instructions" style={{ ...primary, textDecoration: "none" }}>Open my profile</Link>
            </Message>
          ) : !members.length ? (
            <Message title="No members on BIG yet" text={`Ask your members to choose “${data.name}” under industry associations in their profile. They show here once they do.`} />
          ) : (
            <>
              <div className="rp-tiles">
                <Tile label="Members on BIG" value={members.length} />
                <Tile label="Sectors" value={choices(members, "sector").length} />
                <Tile label="Provinces" value={choices(members, "province").length} />
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "end" }}>
                <label style={{ ...ui.label, flex: "1 1 220px" }}>Search by name<input type="search" value={search} onChange={pick(setSearch)} style={field} /></label>
                <label style={{ ...ui.label, flex: "0 1 200px" }}>Main sector<select value={sector} onChange={pick(setSector)} style={field}><option value="">All sectors</option>{choices(members, "sector").map((x) => <option key={x}>{x}</option>)}</select></label>
                <label style={{ ...ui.label, flex: "0 1 160px" }}>Size<select value={size} onChange={pick(setSize)} style={field}><option value="">All sizes</option>{choices(members, "size").map((x) => <option key={x}>{x}</option>)}</select></label>
                <button type="button" style={quiet} disabled={!found.length} onClick={() => saveExcel(found)}>Download Excel</button>
                <Link to="/associator-messages" style={{ ...primary, textDecoration: "none" }}>Message a member</Link>
              </div>
              {found.length ? (
                <RecordTable label="Members" rows={found.slice(0, shown)} columns={[
                  { key: "name", label: "Member" }, { key: "sector", label: "Main sector" }, { key: "province", label: "Province" }, { key: "size", label: "Size" }, { key: "turnover", label: "Yearly turnover" },
                  { key: "open", label: "Details", show: (m) => <button type="button" style={ui.quiet} aria-label={`View ${m.name}`} onClick={() => setOpen(m)}>View</button> },
                ]} />
              ) : <Message title="No members match" text="Try another name, sector or size." />}
              {found.length > shown && <button type="button" style={{ ...quiet, justifySelf: "center" }} onClick={() => setShown(shown + PAGE)}>Show more</button>}
              <p style={{ ...TYPE.body, margin: 0 }}>Showing {Math.min(shown, found.length)} of {found.length}</p>
            </>
          )}
      {open && <SupplierDetailsModal supplier={{ ...open.company, id: open.id }} isOpen onClose={() => setOpen(null)} contactNote="Members' contact details stay private. Write to them through BIG Messages." />}
    </RecordPage>
  )
}

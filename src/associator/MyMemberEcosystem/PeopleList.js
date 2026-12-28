import React, { useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import * as XLSX from "xlsx"
import { auth } from "../../firebaseConfig"
import { TYPE, ui } from "../../design/kit"
import { Message, RecordPage, RecordTable, Tile, loading } from "../../components/records/RecordParts"
import { CATALYST_KINDS } from "../../catalyst/catalystKinds"
import { readable } from "../../advisors/advisorModel"
import NameNeeded from "../NameNeeded"
import { loadPeople } from "../people"

const PAGE = 20
const quiet = { ...ui.button, minHeight: 44, boxSizing: "border-box" }
const field = { ...ui.field, minHeight: 44 }
const kindLabel = (id) => CATALYST_KINDS.find((k) => k.id === id)?.label || readable(id)

export const LISTS = {
  investor: { title: "Investors", what: "investors", one: "Investor", type: "Type", focus: "Stages", text: "Investors on BIG that say they belong to your association." },
  catalyst: { title: "Catalysts", what: "catalysts", one: "Catalyst", type: "Kind", focus: "Sector", extra: ["province", "Province"], text: "Accelerators, incubators and other support programmes on BIG that say they belong to your association." },
  advisor: { title: "Advisors", what: "advisors", one: "Advisor", type: "Headline", focus: "Expertise", extra: ["experience", "Years of experience"], text: "Advisors on BIG that say they belong to your association and agreed to be shown." },
}

/** One row as shown on the page. Saved codes become words; the server has already left out everything private. */
export const toRow = (kind, p) => ({
  id: p.id, name: p.name || "No name on file", about: p.about || "",
  type: kind === "catalyst" ? [].concat(p.type || []).map(kindLabel).join(", ") : kind === "advisor" ? p.type : readable(p.type),
  focus: readable(p.focus), province: readable(p.province), experience: readable(p.experience),
})

export function sheetRows(kind, rows) {
  const l = LISTS[kind]
  return rows.map((r) => ({ [l.one]: r.name, [l.type]: r.type, [l.focus]: r.focus, ...(l.extra ? { [l.extra[1]]: r[l.extra[0]] } : {}), About: r.about }))
}

function saveExcel(kind, rows) {
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(sheetRows(kind, rows)), LISTS[kind].title)
  XLSX.writeFile(book, `${LISTS[kind].title}_${new Date().toISOString().slice(0, 10)}.xlsx`)
}

const About = ({ row }) => row.about
  ? <details><summary aria-label={`About ${row.name}`} style={{ cursor: "pointer", fontWeight: 600 }}>Read</summary><p style={{ ...TYPE.body, margin: "8px 0 0", textAlign: "left" }}>{row.about}</p></details>
  : "Not given"

/** The investors, catalysts or advisors who chose this association. Their contact details never reach the page. */
export default function PeopleList({ kind }) {
  const l = LISTS[kind]
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const [search, setSearch] = useState("")
  const [shown, setShown] = useState(PAGE)

  useEffect(() => {
    let on = true
    setData(null); setFailed(false)
    const stop = onAuthStateChanged(auth, (user) => {
      if (user) loadPeople(user, kind).then((d) => on && setData(d)).catch(() => on && setFailed(true))
    })
    return () => { on = false; stop() }
  }, [kind])

  const rows = (data?.people || []).map((p) => toRow(kind, p))
  const found = rows.filter((r) => r.name.toLowerCase().includes(search.trim().toLowerCase()))
  const fact = (key, label) => ({ key, label, show: (r) => r[key] || "Not given" })

  return (
    <RecordPage title={l.title} text={l.text}>
      {failed ? <Message problem title={`Your ${l.what} couldn't be loaded`} text="Reload the page to try again. Nothing was changed." />
        : !data ? loading(`your ${l.what}`)
          : !data.name ? <NameNeeded {...data} />
            : !rows.length ? <Message title={`No ${l.what} yet`} text={`${l.title} show here once they choose “${data.name}” as their association in their BIG profile.`} />
              : (
                <>
                  <div className="rp-tiles"><Tile label={`${l.title} in your association`} value={rows.length} /></div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "end" }}>
                    <label style={{ ...ui.label, flex: "1 1 220px", maxWidth: 420 }}>Search by name<input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setShown(PAGE) }} style={field} /></label>
                    <button type="button" style={quiet} disabled={!found.length} onClick={() => saveExcel(kind, found)}>Download Excel</button>
                  </div>
                  {found.length ? (
                    <RecordTable label={l.title} rows={found.slice(0, shown)} columns={[
                      { key: "name", label: l.one }, fact("type", l.type), fact("focus", l.focus), ...(l.extra ? [fact(...l.extra)] : []),
                      { key: "about", label: "About", show: (r) => <About row={r} /> },
                    ]} />
                  ) : <Message title="No names match" text="Try another name." />}
                  {found.length > shown && <button type="button" style={{ ...quiet, justifySelf: "center" }} onClick={() => setShown(shown + PAGE)}>Show more</button>}
                  <p style={{ ...TYPE.body, margin: 0 }}>Showing {Math.min(shown, found.length)} of {found.length}. Phone numbers and emails stay private.</p>
                </>
              )}
    </RecordPage>
  )
}

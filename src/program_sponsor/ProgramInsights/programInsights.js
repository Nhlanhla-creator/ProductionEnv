"use client"
import React, { useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { collection, getDocs, query, where } from "firebase/firestore"
import { Link } from "react-router-dom"
import { auth, db } from "../../firebaseConfig"
import { TYPE, ui } from "../../design/kit"
import { Bars, Message, Panel, RecordPage, Tile, loading } from "../../components/records/RecordParts"
import { getActiveStages, mapStatusToStageId } from "../Matches/programSponsorStageConfig"

const blank = (v) => !v || ["n/a", "not provided", "not specified", "unspecified"].includes(String(v).trim().toLowerCase())
const first = (v) => (Array.isArray(v) ? v[0] : v)

/** Records counted by one answer, largest first, with "Not given" last. */
function countBy(records, key) {
  const n = {}
  records.forEach((r) => { const v = first(r[key]); const k = blank(v) ? "Not given" : String(v).trim(); n[k] = (n[k] || 0) + 1 })
  return Object.entries(n).map(([label, value]) => ({ label, value }))
    .sort((a, b) => (a.label === "Not given") - (b.label === "Not given") || b.value - a.value || a.label.localeCompare(b.label))
}

/** Totals from the sponsor's own internship records, with the stages its matches page uses. Nothing is estimated. */
export function insightsOf(records, stages) {
  const ids = records.map((r) => { const id = mapStatusToStageId(r.status || r.pipelineStage, stages); return stages.some((s) => s.id === id) ? id : stages[0]?.id })
  const inStage = (id) => ids.filter((x) => x === id).length
  const ratings = records.filter((r) => r.sponsorRating !== null && r.sponsorRating !== undefined && r.sponsorRating !== "").map((r) => Number(r.sponsorRating)).filter((n) => n > 0 && n <= 5)
  return {
    total: records.length, active: inStage("active"), finished: inStage("completed") + inStage("rated"),
    stages: stages.map((s) => ({ label: s.name, value: inStage(s.id) })).filter((s) => s.value > 0),
    field: countBy(records, "field"), institution: countBy(records, "institution"),
    rating: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null, rated: ratings.length,
  }
}

/** Insights for an intern sponsor: its own interns only. Other sponsors, companies and interns are never read. */
export function ProgramSponsorInsights() {
  const [records, setRecords] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let on = true
    const stop = onAuthStateChanged(auth, (user) => {
      if (!user) return
      getDocs(query(collection(db, "internshipApplications"), where("sponsorId", "==", user.uid)))
        .then((snap) => on && setRecords(snap.docs.map((d) => d.data())))
        .catch((e) => { console.warn("Insights not loaded:", e?.message || e); if (on) setFailed(true) })
    })
    return () => { on = false; stop() }
  }, [])

  const x = insightsOf(records || [], getActiveStages())
  const matches = <Link to="/program-sponsor-matches" style={{ ...ui.primary, minHeight: 44, boxSizing: "border-box", textDecoration: "none" }}>See your interns</Link>

  return (
    <RecordPage title="Insights" text="Your own interns as a group, counted from your records on BIG.">
      {failed ? <Message problem title="Your insights couldn't be loaded" text="Reload the page to try again. Nothing was changed." />
        : !records ? loading("your insights")
          : !records.length ? <Message title="Nothing to show yet" text="Your insights start when interns are matched to your programme.">{matches}</Message>
            : (
              <>
                <div className="rp-tiles">
                  <Tile label="Interns" value={x.total} note="Every stage" />
                  <Tile label="On placement now" value={x.active} />
                  <Tile label="Finished" value={x.finished} />
                  <Tile label="Your average rating" value={x.rating === null ? "None yet" : `${x.rating} of 5`} note={x.rated ? `From ${x.rated} ${x.rated === 1 ? "rating" : "ratings"}` : "Shows once you rate an intern"} />
                </div>
                <div className="rp-two">
                  <Panel title="Interns by stage"><Bars rows={x.stages} /></Panel>
                  <Panel title="Interns by field of study"><Bars rows={x.field.slice(0, 10)} /></Panel>
                  <Panel title="Interns by institution"><Bars rows={x.institution.slice(0, 10)} /></Panel>
                </div>
                <p style={{ ...TYPE.body, margin: 0 }}>{matches}</p>
              </>
            )}
    </RecordPage>
  )
}

/**
 * My Requests (advisor round, 22 Dec 2026; prototype approved by the product owner on 21 Dec).
 * Every SME/NGO that asked for the advisor, in five plain stages (New, Intro call, Proposal, Engaged, Closed),
 * with the next step on each request: accept, decline, send a proposal, confirm the work, or message.
 * Work becomes Engaged once both sides confirm it (23 Dec 2026).
 * Replaces the old deal-flow page at the same address (/advisor-dashboard). Real data only.
 */
import React, { useEffect, useMemo, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore"
import { CalendarPlus, CheckCircle2, Clock, MessageSquare, Search, X } from "lucide-react"
import { auth, db } from "../../firebaseConfig"
import { ACCENTS, BRAND, INK, KIT_CSS, RADIUS, ROLE, STATUS, TYPE, ui } from "../../design/kit"
import { ADVISOR_STAGES, daysSince, matchReasons, stageLabel, stageOf, stepsFor } from "../advisorModel"
import { ADVISOR_SME_COLLECTION } from "./requestActions"
import { Dialog, MessageDialog, StepDialog } from "./dialogs"

const ANSWER_WITHIN_DAYS = 5
const STAGE_COLOURS = { new: BRAND.birch, intro: ACCENTS.petrol, proposal: ACCENTS.violet, engaged: STATUS.good, closed: INK.muted }
const STAGE_TINTS = { new: STATUS.warnSoft, intro: STATUS.infoSoft, proposal: "#EEEDF4", engaged: STATUS.goodSoft, closed: ROLE.tagBg }
const STAGE_INK = { new: STATUS.warn, intro: ACCENTS.petrol, proposal: ACCENTS.violet, engaged: STATUS.good, closed: INK.muted }
const card = { ...ui.card, padding: 20, minWidth: 0 }
const chip = (bg = ROLE.tagBg, fg = INK.ink) => ({ display: "inline-flex", alignItems: "center", gap: 6, background: bg, color: fg, borderRadius: RADIUS.pill, padding: "3px 10px", fontSize: 12, fontWeight: 500, lineHeight: 1.4, whiteSpace: "nowrap" })
const toDate = (v) => (v && typeof v.toDate === "function" ? v.toDate() : v ? new Date(v) : null)
const fmt = (v) => { const d = toDate(v); return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" }) : "" }

function rowFrom(id, x) {
  return {
    id,
    smeId: x.smeId,
    smeUserId: x.smeUserId || x.smeId,
    name: x.smeName || "An SME/NGO",
    sector: x.smeSector || "",
    location: x.smeLocation || "",
    stage: x.smeStage || "",
    support: x.smeSupport || "",
    revenue: x.revenue || "",
    compensation: x.advisorCompensationModel || "",
    bigScore: typeof x.bigScore === "number" && x.bigScore > 0 ? Math.round(x.bigScore) : null,
    status: x.status || "Contacted",
    createdAt: x.createdAt || null,
    firstRespondedAt: x.firstRespondedAt || null,
    updatedAt: x.updatedAt || null,
    meetingStatus: x.meetingStatus || "",
    startWhen: x.smeStartWhen || "",
    advisorConfirmedAt: x.advisorConfirmedAt || null,
    smeConfirmedAt: x.smeConfirmedAt || null,
  }
}

function FitBars({ n }) {
  return (
    <span aria-label={`${n} of 3 reasons`} style={{ display: "inline-flex", gap: 3 }}>
      {[0, 1, 2].map((i) => <span key={i} aria-hidden="true" style={{ width: 14, height: 8, borderRadius: 2, background: i < n ? ACCENTS.teal : INK.line }} />)}
    </span>
  )
}

function Details({ row, reasons, onClose }) {
  const items = [
    ["What they need", row.support || "Not given yet"], ["When they'd like to start", row.startWhen],
    ["Sector", row.sector], ["Stage", row.stage], ["Location", row.location],
    ["Revenue band", row.revenue && row.revenue !== "N/A" ? row.revenue : ""],
    ["How they'd like to pay", row.compensation],
    ["BIG Score", row.bigScore ? `${row.bigScore}/100` : "Not shared"],
  ].filter(([, v]) => v)
  const timeline = [
    ["Asked you", fmt(row.createdAt)],
    ["You first replied", fmt(row.firstRespondedAt)],
    ["Last update", fmt(row.updatedAt)],
  ].filter(([, v]) => v)
  return (
    <Dialog title={row.name} onClose={onClose} labelId="details-title">
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
        <span style={chip(STAGE_TINTS[stageOf(row.status)], STAGE_INK[stageOf(row.status)])}>{stageLabel(stageOf(row.status))}</span>
        {reasons.map((r) => <span key={r} style={chip()}>{r}</span>)}
      </div>
      <dl style={{ display: "grid", gridTemplateColumns: "minmax(120px, auto) 1fr", gap: "8px 16px", margin: 0, fontSize: 14 }}>
        {items.map(([k, v]) => (
          <React.Fragment key={k}><dt style={{ color: INK.muted }}>{k}</dt><dd style={{ margin: 0, color: INK.ink, overflowWrap: "anywhere" }}>{v}</dd></React.Fragment>
        ))}
      </dl>
      {timeline.length > 0 && (
        <ol style={{ listStyle: "none", padding: 0, margin: "18px 0 0", display: "grid", gap: 8, borderTop: `1px solid ${INK.line}`, paddingTop: 14 }}>
          {timeline.map(([k, v]) => <li key={k} style={{ fontSize: 13, color: INK.body }}><b style={{ color: INK.ink }}>{v}</b> · {k}</li>)}
        </ol>
      )}
      {!row.bigScore && <p style={{ margin: "14px 0 0", fontSize: 13, color: INK.muted }}>The BIG Score shows here once the SME/NGO shares it with you.</p>}
    </Dialog>
  )
}

export default function AdvisorRequests() {
  const [uid, setUid] = useState(null)
  const [rows, setRows] = useState(undefined)
  const [profile, setProfile] = useState({})
  const [loadError, setLoadError] = useState("")
  const [stage, setStage] = useState("all")
  const [q, setQ] = useState("")
  const [dialog, setDialog] = useState(null)
  const [notice, setNotice] = useState("")

  useEffect(() => onAuthStateChanged(auth, (u) => setUid(u ? u.uid : null)), [])

  useEffect(() => {
    if (!uid) return
    let live = true
    Promise.allSettled([
      getDocs(query(collection(db, ADVISOR_SME_COLLECTION), where("advisorId", "==", uid))),
      getDoc(doc(db, "advisorProfiles", uid)),
    ]).then(([a, p]) => {
      if (!live) return
      if (a.status === "fulfilled") setRows(a.value.docs.map((d) => rowFrom(d.id, d.data())).filter((r) => r.smeId))
      else { setRows([]); setLoadError("Your requests couldn't be loaded just now. Refresh the page to try again.") }
      setProfile(p.status === "fulfilled" && p.value.exists() ? p.value.data() : {})
    })
    return () => { live = false }
  }, [uid])

  const counts = useMemo(() => {
    const c = Object.fromEntries(ADVISOR_STAGES.map((s) => [s.id, 0]))
    ;(rows || []).forEach((r) => { c[stageOf(r.status)] += 1 })
    return c
  }, [rows])

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (rows || [])
      .filter((r) => stage === "all" || stageOf(r.status) === stage)
      .filter((r) => !needle || [r.name, r.sector, r.location, r.support].join(" ").toLowerCase().includes(needle))
      .sort((a, b) => ADVISOR_STAGES.findIndex((s) => s.id === stageOf(a.status)) - ADVISOR_STAGES.findIndex((s) => s.id === stageOf(b.status))
        || (toDate(a.createdAt) || 0) - (toDate(b.createdAt) || 0))
  }, [rows, stage, q])

  const moved = (row, status, step, done = {}) => {
    const confirmed = step.id === "confirm" ? { advisorConfirmedAt: new Date() } : {}
    setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, ...confirmed, status, firstRespondedAt: r.firstRespondedAt || new Date() } : r)))
    setDialog(null)
    setNotice(step.id !== "confirm" ? `${row.name}: ${step.label.toLowerCase()} saved and your message sent.`
      : done.engaged ? `You and ${row.name} have both confirmed. They're now in My Clients.`
        : `You've confirmed. The work starts once ${row.name} confirms too.`)
  }

  if (rows === undefined) return <main style={{ padding: 32, color: INK.muted, fontFamily: "Inter, sans-serif" }} role="status">Loading your requests…</main>

  const maxCount = Math.max(1, ...Object.values(counts))

  return (
    <main className="big-kit" style={{ background: INK.canvas, minHeight: "100%", padding: "24px clamp(12px, 3vw, 32px)", fontFamily: "Inter, sans-serif", boxSizing: "border-box" }}>
      <style>{KIT_CSS}{`
        .ar-stages{display:grid;gap:10px;grid-template-columns:repeat(5,minmax(0,1fr))}
        .ar-row{display:grid;grid-template-columns:minmax(0,2.2fr) minmax(0,1.6fr) minmax(0,1fr) minmax(0,.8fr) minmax(0,1.1fr) 230px;gap:14px;align-items:center;padding:14px 16px;border-top:1px solid ${INK.line}}
        .ar-head{font-size:12px;font-weight:600;color:${INK.muted};text-transform:uppercase;letter-spacing:.03em;border-top:0;background:${INK.warm}}
        .ar-k{display:none}
        @media(max-width:900px){.ar-stages{grid-template-columns:repeat(3,minmax(0,1fr))}.ar-head{display:none}
          .ar-row{grid-template-columns:1fr;gap:8px}.ar-k{display:inline;color:${INK.muted};font-size:12px;margin-right:6px}}
        @media(max-width:480px){.ar-stages{grid-template-columns:repeat(2,minmax(0,1fr))}}
      `}</style>

      <header style={{ marginBottom: 18 }}>
        <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>My Requests</h1>
        <p style={{ margin: "6px 0 0", fontSize: 15, color: INK.body }}>SMEs/NGOs that asked for your help. Answer within {ANSWER_WITHIN_DAYS} days to keep your reply time strong.</p>
      </header>

      {loadError && <p role="alert" style={{ ...card, background: STATUS.warnSoft, borderColor: STATUS.warnSoft, margin: "0 0 16px" }}>{loadError}</p>}
      {notice && (
        <p role="status" style={{ ...card, background: STATUS.goodSoft, borderColor: STATUS.goodSoft, color: INK.ink, margin: "0 0 16px", display: "flex", gap: 8, alignItems: "center" }}>
          <CheckCircle2 size={16} color={STATUS.good} aria-hidden="true" /><span style={{ flex: 1 }}>{notice}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setNotice("")} style={{ ...ui.quiet, minWidth: 44, minHeight: 44, justifyContent: "center" }}><X size={16} aria-hidden="true" /></button>
        </p>
      )}

      <section aria-label="Requests by stage" className="ar-stages">
        {ADVISOR_STAGES.map((s, i) => {
          const on = stage === s.id
          return (
            <button key={s.id} type="button" aria-pressed={on} onClick={() => setStage(on ? "all" : s.id)}
              style={{ textAlign: "left", cursor: "pointer", fontFamily: "Inter, sans-serif", borderRadius: RADIUS.card, padding: 14, minHeight: 44, border: `1px solid ${on ? BRAND.birch : INK.line}`, background: on ? BRAND.birch : INK.card, color: on ? "#fff" : INK.ink }}>
              <div style={{ fontSize: 12, color: on ? BRAND.heatheredGrey : INK.muted }}>{i + 1} · {s.label}</div>
              <div style={{ fontSize: 28, fontWeight: 700 }}>{counts[s.id]}</div>
              <div aria-hidden="true" style={{ height: 5, borderRadius: 3, background: on ? "rgba(255,255,255,0.2)" : INK.line }}>
                <div style={{ width: `${(counts[s.id] / maxCount) * 100}%`, height: 5, borderRadius: 3, background: on ? "#fff" : STAGE_COLOURS[s.id] }} />
              </div>
              <div style={{ fontSize: 12, marginTop: 6, color: on ? BRAND.merino : INK.muted }}>{s.hint}</div>
            </button>
          )
        })}
      </section>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", margin: "18px 0 12px" }}>
        <label htmlFor="ar-search" style={{ position: "absolute", left: -9999 }}>Search requests</label>
        <div style={{ position: "relative", flex: "1 1 240px", maxWidth: 380 }}>
          <Search size={16} aria-hidden="true" style={{ position: "absolute", left: 12, top: 13, color: INK.muted }} />
          <input id="ar-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search SMEs/NGOs, sectors, places" style={{ ...ui.field, paddingLeft: 36, minHeight: 44 }} />
        </div>
        {stage !== "all" && <button type="button" onClick={() => setStage("all")} style={{ ...ui.button, borderRadius: RADIUS.pill, minHeight: 44 }}>Showing {stageLabel(stage)} · show all <X size={14} aria-hidden="true" /></button>}
      </div>

      <section aria-label="Requests" style={{ ...card, padding: 0, overflow: "hidden" }}>
        <div className="ar-row ar-head" aria-hidden="true">
          <span>SME/NGO</span><span>What they need</span><span>Why you</span><span>BIG Score</span><span>Stage</span><span>Next step</span>
        </div>
        {shown.length === 0 && (
          <p style={{ margin: 0, padding: 24, fontSize: 14, color: INK.body }}>
            {(rows || []).length ? "No requests match. Clear the search or the stage to see them all." : "No requests yet. When an SME/NGO asks for your help, it shows here and on your Home."}
          </p>
        )}
        {shown.map((r) => {
          const st = stageOf(r.status)
          const steps = stepsFor(r.status, r)
          const reasons = matchReasons(r, profile)
          const age = daysSince(r.createdAt)
          const left = st === "new" && age !== null ? ANSWER_WITHIN_DAYS - age : null
          return (
            <div key={r.id} className="ar-row">
              <div style={{ minWidth: 0 }}>
                <button type="button" onClick={() => setDialog({ kind: "details", row: r, reasons })} style={{ ...ui.quiet, color: INK.ink, fontSize: 15, textAlign: "left", overflowWrap: "anywhere", minHeight: 32 }}>{r.name}</button>
                <div style={{ fontSize: 12, color: INK.muted }}>{[r.sector, r.location].filter(Boolean).join(" · ")}</div>
              </div>
              <div style={{ fontSize: 14, color: INK.body, minWidth: 0 }}><span className="ar-k">Needs</span>{r.support || <span style={{ color: INK.muted }}>Not given yet</span>}</div>
              <div><span className="ar-k">Why you</span><FitBars n={reasons.length} /><div style={{ fontSize: 12, color: INK.muted, marginTop: 4 }}>{reasons[0] || "No overlap on file"}</div></div>
              <div style={{ fontSize: 14 }}><span className="ar-k">BIG Score</span>{r.bigScore ? <b style={{ color: INK.ink }}>{r.bigScore}<span style={{ fontWeight: 400, color: INK.muted, fontSize: 12 }}>/100</span></b> : <span style={{ color: INK.muted, fontSize: 13 }}>Not shared</span>}</div>
              <div>
                <span style={chip(left !== null && left <= 1 ? STATUS.warnSoft : STAGE_TINTS[st], left !== null && left <= 1 ? STATUS.warn : STAGE_INK[st])}>
                  {stageLabel(st)}{left !== null ? ` · ${left > 0 ? `${left} day${left === 1 ? "" : "s"} left` : "answer today"}` : ""}
                </span>
                {st === "proposal" && (r.advisorConfirmedAt || r.smeConfirmedAt) && (
                  <div style={{ fontSize: 12, color: r.advisorConfirmedAt ? INK.muted : STATUS.good, marginTop: 4, display: "flex", gap: 4, alignItems: "center" }}>
                    {r.advisorConfirmedAt ? <Clock size={12} aria-hidden="true" /> : <CheckCircle2 size={12} aria-hidden="true" />}
                    {r.advisorConfirmedAt ? "You confirmed. Waiting for them" : "They've confirmed. Your turn"}
                  </div>
                )}
                {st === "intro" && r.meetingStatus === "pending" && <div style={{ fontSize: 12, color: INK.muted, marginTop: 4, display: "flex", gap: 4, alignItems: "center" }}><CalendarPlus size={12} aria-hidden="true" /> Times sent</div>}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {steps.map((s) => (
                  <button key={s.id} type="button" onClick={() => setDialog({ kind: "step", row: r, step: s })} style={{ ...(s.primary ? ui.primary : ui.button), minHeight: 44, padding: "8px 12px", fontSize: 13 }}>{s.label}</button>
                ))}
                <button type="button" aria-label={`Message ${r.name}`} onClick={() => setDialog({ kind: "message", row: r })} style={{ ...ui.button, minHeight: 44, minWidth: 44, padding: 8 }}><MessageSquare size={16} aria-hidden="true" /></button>
              </div>
            </div>
          )
        })}
      </section>
      <p style={{ margin: "12px 0 0", fontSize: 13, color: INK.muted }}>"Why you" lists what matches between their request and your profile. It isn't a chance of success. The BIG Score shows only when the SME/NGO shares it.</p>

      {dialog?.kind === "step" && <StepDialog row={dialog.row} step={dialog.step} onClose={() => setDialog(null)} onDone={(status, done) => moved(dialog.row, status, dialog.step, done)} />}
      {dialog?.kind === "message" && <MessageDialog row={dialog.row} onClose={() => setDialog(null)} onSent={() => { setDialog(null); setNotice(`Message sent to ${dialog.row.name}.`) }} />}
      {dialog?.kind === "details" && <Details row={dialog.row} reasons={dialog.reasons} onClose={() => setDialog(null)} />}
    </main>
  )
}

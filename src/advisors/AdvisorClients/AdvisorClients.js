/**
 * My Clients (advisor round, 23 Dec 2026; agreed with the product owner the same day).
 * Replaces the old "My Advisory Cohorts" page at the same address (/advisor-cohorts). Real data only:
 * clients are the advisor's requests that reached Engaged (src/advisors/advisorModel.js clientList),
 * sessions come from the advisor's meetings (smeCalendarEvents), and each client can carry a private
 * outcome note kept in advisorProfiles/{uid}/private/clients, which only the advisor and BIG admins can read.
 */
import React, { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { onAuthStateChanged } from "firebase/auth"
import { collection, doc, getDoc, getDocs, query, updateDoc, where } from "firebase/firestore"
import { Archive, ArchiveRestore, CalendarDays, CheckCircle2, MessageSquare, NotebookPen, Users, X } from "lucide-react"
import { auth, db } from "../../firebaseConfig"
import { BRAND, INK, KIT_CSS, RADIUS, ROLE, STATUS, TYPE, ui } from "../../design/kit"
import { STAGE_STEPS, clientList } from "../advisorModel"
import { clientsRef, saveClientNote } from "../advisorPrivate"
import { ADVISOR_SME_COLLECTION } from "../AdvisorRequests/requestActions"
import { Dialog, MessageDialog, StepDialog } from "../AdvisorRequests/dialogs"

const REQUESTS_ROUTE = "/advisor-dashboard"
const card = { ...ui.card, padding: 20, minWidth: 0 }
const chip = (bg = ROLE.tagBg, fg = INK.ink) => ({ display: "inline-flex", alignItems: "center", gap: 6, background: bg, color: fg, borderRadius: RADIUS.pill, padding: "3px 10px", fontSize: 12, fontWeight: 500, lineHeight: 1.4, whiteSpace: "nowrap" })
const fmt = (d) => (d ? d.toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" }) : "")
const fmtTime = (d) => (d ? d.toLocaleString("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "")
const COMPLETE = STAGE_STEPS.engaged.find((s) => s.id === "complete")

function rowFrom(id, x) {
  return {
    id,
    smeId: x.smeId,
    smeUserId: x.smeUserId || x.smeId,
    name: x.smeName || "An SME/NGO",
    sector: x.smeSector || "",
    location: x.smeLocation || "",
    support: x.smeSupport || "",
    compensation: x.advisorCompensationModel || "",
    status: x.status || "",
    statusHistory: Array.isArray(x.statusHistory) ? x.statusHistory : [],
    archived: x.archived === true,
    createdAt: x.createdAt || null,
    updatedAt: x.updatedAt || null,
    lastActivity: x.lastActivity || null,
    firstRespondedAt: x.firstRespondedAt || null,
    advisorConfirmedAt: x.advisorConfirmedAt || null,
    smeConfirmedAt: x.smeConfirmedAt || null,
    engagedAt: x.engagedAt || null,
  }
}

function Tile({ icon, label, value, note, dark }) {
  return (
    <div style={{ ...card, background: dark ? BRAND.birch : INK.card, borderColor: dark ? BRAND.birch : INK.line, color: dark ? "#fff" : INK.ink }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: dark ? BRAND.heatheredGrey : INK.muted }}>{icon}{label}</div>
      <div style={{ fontSize: value && String(value).length > 6 ? 20 : 32, fontWeight: 700, lineHeight: 1.2, marginTop: 6 }}>{value}</div>
      {note && <div style={{ fontSize: 13, color: dark ? BRAND.merino : INK.muted }}>{note}</div>}
    </div>
  )
}

function NoteDialog({ client, uid, onClose, onSaved }) {
  const [text, setText] = useState(client.note || "")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError("")
    try {
      await saveClientNote(uid, client.smeId, text)
      onSaved(text.trim())
    } catch (err) {
      console.error("Client note failed:", err)
      setError("That didn't save. Check your connection and try again.")
      setBusy(false)
    }
  }
  return (
    <Dialog title={`Your notes: ${client.name}`} onClose={busy ? () => {} : onClose} labelId="note-title">
      <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
        <label style={ui.label}>
          Outcome and notes
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} maxLength={2000} placeholder="What you agreed, what changed for them, what's next." style={{ ...ui.field, resize: "vertical" }} />
        </label>
        <p style={{ margin: 0, fontSize: 13, color: INK.muted }}>Private to you and BIG. {client.name} doesn't see this.</p>
        {error && <p role="alert" style={{ margin: 0, color: STATUS.bad, fontSize: 14 }}>{error}</p>}
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
          <button type="button" onClick={onClose} disabled={busy} style={{ ...ui.button, minHeight: 44 }}>Cancel</button>
          <button type="submit" disabled={busy} style={{ ...ui.primary, minHeight: 44 }}>{busy ? "Saving…" : "Save note"}</button>
        </div>
      </form>
    </Dialog>
  )
}

export default function AdvisorClients() {
  const [uid, setUid] = useState(null)
  const [rows, setRows] = useState(undefined)
  const [meetings, setMeetings] = useState([])
  const [notes, setNotes] = useState({})
  const [loadError, setLoadError] = useState("")
  const [tab, setTab] = useState("active")
  const [showArchived, setShowArchived] = useState(false)
  const [dialog, setDialog] = useState(null)
  const [notice, setNotice] = useState("")

  useEffect(() => onAuthStateChanged(auth, (u) => setUid(u ? u.uid : null)), [])

  useEffect(() => {
    if (!uid) return
    let live = true
    Promise.allSettled([
      getDocs(query(collection(db, ADVISOR_SME_COLLECTION), where("advisorId", "==", uid))),
      getDocs(query(collection(db, "smeCalendarEvents"), where("advisorId", "==", uid))),
      getDoc(clientsRef(uid)),
    ]).then(([a, m, n]) => {
      if (!live) return
      if (a.status === "fulfilled") setRows(a.value.docs.map((d) => rowFrom(d.id, d.data())).filter((r) => r.smeId))
      else { setRows([]); setLoadError("Your clients couldn't be loaded just now. Refresh the page to try again.") }
      setMeetings(m.status === "fulfilled" ? m.value.docs.map((d) => ({ id: d.id, ...d.data() })) : [])
      setNotes(n.status === "fulfilled" && n.value.exists() ? n.value.data().notes || {} : {})
    })
    return () => { live = false }
  }, [uid])

  const list = useMemo(() => clientList(rows || [], meetings, notes, Date.now(), { showArchived }), [rows, meetings, notes, showArchived])
  const shown = tab === "active" ? list.active : list.past
  const all = [...list.active, ...list.past]
  const sessions = all.reduce((n, c) => n + c.sessionsHeld, 0)
  const nextUp = list.active.map((c) => c.nextSession && { ...c.nextSession, name: c.name }).filter(Boolean).sort((a, b) => a.when - b.when)[0]

  const patch = (id, change) => setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...change } : r)))
  const archive = async (c, on) => {
    try {
      await updateDoc(doc(db, ADVISOR_SME_COLLECTION, c.id), { archived: on })
      patch(c.id, { archived: on })
      setNotice(on ? `${c.name} is archived. Turn on "Show archived" to see it again.` : `${c.name} is back in your list.`)
    } catch (err) {
      console.error("Archive failed:", err)
      setNotice("That didn't save. Check your connection and try again.")
    }
  }

  if (rows === undefined) return <main style={{ padding: 32, color: INK.muted, fontFamily: "Inter, sans-serif" }} role="status">Loading your clients…</main>

  return (
    <main className="big-kit" style={{ background: INK.canvas, minHeight: "100%", padding: "24px clamp(12px, 3vw, 32px)", fontFamily: "Inter, sans-serif", boxSizing: "border-box" }}>
      <style>{KIT_CSS}{`
        .ac-tiles{display:grid;gap:16px;grid-template-columns:repeat(4,minmax(0,1fr))}
        .ac-row{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,.9fr) minmax(0,1.4fr) minmax(0,.9fr) minmax(0,1.6fr) 310px;gap:14px;align-items:center;padding:14px 16px;border-top:1px solid ${INK.line}}
        .ac-head{font-size:12px;font-weight:600;color:${INK.muted};text-transform:uppercase;letter-spacing:.03em;border-top:0;background:${INK.warm}}
        .ac-k{display:none}
        @media(max-width:1000px){.ac-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}}
        @media(max-width:900px){.ac-head{display:none}.ac-row{grid-template-columns:1fr;gap:8px}.ac-k{display:inline;color:${INK.muted};font-size:12px;margin-right:6px}}
        @media(max-width:480px){.ac-tiles{gap:10px}}
      `}</style>

      <header style={{ marginBottom: 18 }}>
        <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>My Clients</h1>
        <p style={{ margin: "6px 0 0", fontSize: 15, color: INK.body }}>SMEs/NGOs you're working with now and those you've helped before.</p>
      </header>

      {loadError && <p role="alert" style={{ ...card, background: STATUS.warnSoft, borderColor: STATUS.warnSoft, margin: "0 0 16px" }}>{loadError}</p>}
      {notice && (
        <p role="status" style={{ ...card, background: STATUS.goodSoft, borderColor: STATUS.goodSoft, color: INK.ink, margin: "0 0 16px", display: "flex", gap: 8, alignItems: "center" }}>
          <CheckCircle2 size={16} color={STATUS.good} aria-hidden="true" /><span style={{ flex: 1 }}>{notice}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setNotice("")} style={{ ...ui.quiet, minWidth: 44, minHeight: 44, justifyContent: "center" }}><X size={16} aria-hidden="true" /></button>
        </p>
      )}

      <section aria-label="At a glance" className="ac-tiles">
        <Tile dark icon={<Users size={16} aria-hidden="true" />} label="Active clients" value={list.active.length} note={list.active.length ? "Engaged with you now" : "None yet"} />
        <Tile icon={<CalendarDays size={16} aria-hidden="true" />} label="Next session" value={nextUp ? fmt(nextUp.when) : "None booked"} note={nextUp ? nextUp.name : "Book one from My Calendar"} />
        <Tile icon={<CheckCircle2 size={16} aria-hidden="true" />} label="Sessions held" value={sessions} note="Confirmed meetings that have taken place" />
        <Tile icon={<Archive size={16} aria-hidden="true" />} label="Past clients" value={list.past.length} note="Work you've completed" />
      </section>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", margin: "20px 0 12px" }}>
        <div role="tablist" aria-label="Clients" style={{ display: "inline-flex", gap: 4, background: INK.card, border: `1px solid ${INK.line}`, borderRadius: RADIUS.pill, padding: 4 }}>
          {[["active", `Active (${list.active.length})`], ["past", `Past (${list.past.length})`]].map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
              style={{ border: 0, cursor: "pointer", borderRadius: RADIUS.pill, padding: "8px 16px", minHeight: 40, fontFamily: "Inter, sans-serif", fontSize: 14, fontWeight: 500, background: tab === id ? BRAND.birch : "transparent", color: tab === id ? "#fff" : INK.ink }}>{label}</button>
          ))}
        </div>
        {list.archived > 0 && (
          <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14, color: INK.body, minHeight: 44 }}>
            <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Show archived ({list.archived})
          </label>
        )}
      </div>

      <section aria-label={tab === "active" ? "Active clients" : "Past clients"} style={{ ...card, padding: 0, overflow: "hidden" }}>
        <div className="ac-row ac-head" aria-hidden="true">
          <span>SME/NGO</span><span>Client since</span><span>Sessions</span><span>Last contact</span><span>Your notes</span><span>Actions</span>
        </div>
        {shown.length === 0 && (
          <p style={{ margin: 0, padding: 24, fontSize: 14, color: INK.body }}>
            {tab === "active"
              ? <>No active clients yet. Once you and an SME/NGO both confirm the work in <Link to={REQUESTS_ROUTE} style={ui.quiet}>My Requests</Link>, they show here.</>
              : "No past clients yet. When you mark an engagement as completed, it moves here."}
          </p>
        )}
        {shown.map((c) => (
          <div key={c.id} className="ac-row" style={c.archived ? { opacity: 0.7 } : undefined}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 600, color: INK.ink, overflowWrap: "anywhere" }}>{c.name}</div>
              <div style={{ fontSize: 12, color: INK.muted }}>{[c.sector, c.location].filter(Boolean).join(" · ")}</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
                <span style={chip(tab === "active" ? STATUS.goodSoft : ROLE.tagBg, tab === "active" ? STATUS.good : INK.muted)}>{tab === "active" ? "Engaged" : "Completed"}</span>
                {c.archived && <span style={chip()}>Archived</span>}
                {c.compensation && <span style={chip()}>{c.compensation}</span>}
              </div>
            </div>
            <div style={{ fontSize: 14, color: INK.body }}><span className="ac-k">Since</span>{fmt(c.since) || "Not recorded"}</div>
            <div style={{ fontSize: 14, color: INK.body }}>
              <span className="ac-k">Sessions</span>{c.sessionsHeld} held
              <div style={{ fontSize: 12, color: INK.muted }}>{c.nextSession ? `Next: ${fmtTime(c.nextSession.when)}` : tab === "active" ? "No session booked" : ""}</div>
            </div>
            <div style={{ fontSize: 14, color: INK.body }}><span className="ac-k">Last contact</span>{fmt(c.lastContact) || "Not recorded"}</div>
            <div style={{ fontSize: 14, color: c.note ? INK.body : INK.muted, minWidth: 0 }}>
              <span className="ac-k">Notes</span>
              <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere" }}>{c.note || "No notes yet"}</span>
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {tab === "active" && COMPLETE && <button type="button" onClick={() => setDialog({ kind: "step", row: c, step: COMPLETE })} style={{ ...ui.primary, minHeight: 44, padding: "8px 12px", fontSize: 13 }}>{COMPLETE.label}</button>}
              <button type="button" aria-label={`Notes on ${c.name}`} title="Your notes" onClick={() => setDialog({ kind: "note", row: c })} style={{ ...ui.button, minHeight: 44, minWidth: 44, padding: 8 }}><NotebookPen size={16} aria-hidden="true" /></button>
              <button type="button" aria-label={`Message ${c.name}`} title="Message" onClick={() => setDialog({ kind: "message", row: c })} style={{ ...ui.button, minHeight: 44, minWidth: 44, padding: 8 }}><MessageSquare size={16} aria-hidden="true" /></button>
              <button type="button" aria-label={c.archived ? `Restore ${c.name}` : `Archive ${c.name}`} title={c.archived ? "Restore" : "Archive"} onClick={() => archive(c, !c.archived)} style={{ ...ui.button, minHeight: 44, minWidth: 44, padding: 8 }}>
                {c.archived ? <ArchiveRestore size={16} aria-hidden="true" /> : <Archive size={16} aria-hidden="true" />}
              </button>
            </div>
          </div>
        ))}
      </section>
      <p style={{ margin: "12px 0 0", fontSize: 13, color: INK.muted }}>Sessions count confirmed meetings with each client that have already taken place. Your notes are private to you and BIG.</p>

      {dialog?.kind === "step" && <StepDialog row={dialog.row} step={dialog.step} onClose={() => setDialog(null)} onDone={(status) => {
        patch(dialog.row.id, { status, statusHistory: [...(dialog.row.statusHistory || []), { status, by: "advisor", at: new Date().toISOString() }], lastActivity: new Date().toISOString() })
        setDialog(null); setTab("past"); setNotice(`${dialog.row.name}: marked as completed and your message sent.`)
      }} />}
      {dialog?.kind === "message" && <MessageDialog row={dialog.row} subject="A message from your advisor" onClose={() => setDialog(null)} onSent={() => { setDialog(null); setNotice(`Message sent to ${dialog.row.name}.`) }} />}
      {dialog?.kind === "note" && <NoteDialog client={dialog.row} uid={uid} onClose={() => setDialog(null)} onSaved={(text) => {
        setNotes((prev) => ({ ...prev, [dialog.row.smeId]: { text, updatedAt: new Date().toISOString() } }))
        setDialog(null); setNotice(`Notes on ${dialog.row.name} saved.`)
      }} />}
    </main>
  )
}

/**
 * My Clients (advisor round, 23 Dec 2026; agreed with the product owner the same day).
 * Replaces the old "My Advisory Cohorts" page at the same address (/advisor-cohorts). Real data only:
 * (24 Dec 2026: sessions are booked, moved and cancelled from here, and a client opens to show them all.)
 * Clients are the advisor's requests that reached Engaged (src/advisors/advisorModel.js clientList),
 * sessions come from the advisor's meetings (smeCalendarEvents), and each client can carry a private
 * outcome note kept in advisorProfiles/{uid}/private/clients, which only the advisor and BIG admins can read.
 */
import React, { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { onAuthStateChanged } from "firebase/auth"
import { collection, doc, getDoc, getDocs, query, updateDoc, where } from "firebase/firestore"
import { Archive, ArchiveRestore, CalendarDays, CalendarPlus, CheckCircle2, MessageSquare, NotebookPen, Users, Video, X } from "lucide-react"
import { auth, db } from "../../firebaseConfig"
import { BRAND, INK, KIT_CSS, RADIUS, ROLE, STATUS, TYPE, ui } from "../../design/kit"
import { STAGE_STEPS, clientList, lastMessages } from "../advisorModel"
import { clientsRef, saveClientNote } from "../advisorPrivate"
import { ADVISOR_SME_COLLECTION } from "../AdvisorRequests/requestActions"
import { callLink, needsLink, placeLabel } from "../../shared/calendar/meetingPlace"
import { JoinCall } from "../../shared/calendar/VideoCall"
import { CancelSessionDialog, Dialog, MessageDialog, SessionDialog, SessionLinkDialog, StepDialog } from "../AdvisorRequests/dialogs"

const REQUESTS_ROUTE = "/advisor-dashboard"
const card = { ...ui.card, padding: 20, minWidth: 0 }
const chip = (bg = ROLE.tagBg, fg = INK.ink) => ({ display: "inline-flex", alignItems: "center", gap: 6, background: bg, color: fg, borderRadius: RADIUS.pill, padding: "3px 10px", fontSize: 12, fontWeight: 500, lineHeight: 1.4, whiteSpace: "nowrap" })
const fmt = (d) => (d ? d.toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" }) : "")
const fmtTime = (d) => (d ? d.toLocaleString("en-ZA", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "")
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

/** Everything about one client: sessions, notes and closing off the work. */
function ClientDialog({ client: c, uid, active, onClose, open, onArchive }) {
  const line = { display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", padding: "10px 0", borderTop: `1px solid ${INK.line}`, fontSize: 14, color: INK.body }
  const small = { ...ui.button, minHeight: 44, padding: "8px 12px", fontSize: 13 }
  const h3 = { fontSize: 14, fontWeight: 600, color: INK.ink, margin: 0 }
  const mine = (m) => m.createdBy === uid
  const waiting = c.waiting || c.lapsed
  return (
    <Dialog title={c.name} onClose={onClose} labelId="client-title">
      <div style={{ display: "grid", gap: 20 }}>
        <p style={{ margin: 0, fontSize: 14, color: INK.body }}>{[c.sector, c.location, c.since && `Client since ${fmt(c.since)}`].filter(Boolean).join(" · ")}{c.support && <><br /><span style={{ color: INK.muted }}>What they need: </span>{c.support}</>}</p>
        <section aria-labelledby="cd-sessions">
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 8 }}>
            <h3 id="cd-sessions" style={{ ...h3, flex: 1 }}>Sessions</h3>
            {active && !waiting && <button type="button" onClick={() => open("session", null)} style={small}><CalendarPlus size={16} aria-hidden="true" />Book a session</button>}
          </div>
          {!c.upcoming.length && !waiting && !c.held.length && <p style={{ margin: 0, fontSize: 14, color: INK.muted }}>None yet.</p>}
          {waiting && (
            <div style={line}>
              <span style={{ flex: "1 1 200px", minWidth: 0 }}><b style={{ color: INK.ink }}>{waiting.title || waiting.purpose || "Session"}</b><br />
                {c.waiting ? `Waiting for them to pick: ${waiting.times.map(fmtTime).join(", ")}` : <span style={{ color: STATUS.warn }}>The times you suggested have passed</span>}</span>
              {active && mine(waiting) && <button type="button" onClick={() => open("session", waiting)} style={small}>Change times</button>}
              {mine(waiting) && <button type="button" onClick={() => open("cancel", waiting)} style={small}>Cancel</button>}
            </div>
          )}
          {c.upcoming.map((m) => (
            <div key={m.id} style={line}>
              <span style={{ flex: "1 1 200px", minWidth: 0 }}><b style={{ color: INK.ink }}>{m.title || m.purpose || "Session"}</b><br /><span style={{ color: STATUS.good }}>Booked: {fmtTime(m.when)}</span>{placeLabel(m) ? ` · ${placeLabel(m)}` : ""}</span>
              <JoinCall link={callLink(m)} about={`${m.title || "session"} with ${c.name}`} style={{ padding: "8px 12px", fontSize: 13 }} />
              {active && mine(m) && needsLink(m) && <button type="button" onClick={() => open("link", m)} style={small}><Video size={16} aria-hidden="true" />Add video link</button>}
              {active && mine(m) && <button type="button" onClick={() => open("session", m)} style={small}>Move</button>}
              {mine(m) && <button type="button" onClick={() => open("cancel", m)} style={small}>Cancel</button>}
            </div>
          ))}
          {[...c.held].reverse().map((m) => <div key={m.id} style={line}><span><b style={{ color: INK.ink }}>{m.title || m.purpose || "Session"}</b> · held {fmt(m.when)}</span></div>)}
        </section>
        <section aria-labelledby="cd-notes">
          <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 6 }}>
            <h3 id="cd-notes" style={{ ...h3, flex: 1 }}>Your notes</h3>
            <button type="button" onClick={() => open("note")} style={small}><NotebookPen size={16} aria-hidden="true" />{c.note ? "Edit" : "Add"}</button>
          </div>
          <p style={{ margin: 0, fontSize: 14, color: c.note ? INK.body : INK.muted, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{c.note || "What you agreed, what changed for them, what's next. Private to you and BIG."}</p>
        </section>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", borderTop: `1px solid ${INK.line}`, paddingTop: 16 }}>
          <button type="button" onClick={() => open("message")} style={small}><MessageSquare size={16} aria-hidden="true" />Message</button>
          {active && COMPLETE && <button type="button" onClick={() => open("step")} style={small}><CheckCircle2 size={16} aria-hidden="true" />{COMPLETE.label}</button>}
          <button type="button" onClick={onArchive} style={small}>{c.archived ? <ArchiveRestore size={16} aria-hidden="true" /> : <Archive size={16} aria-hidden="true" />}{c.archived ? "Restore" : "Archive"}</button>
        </div>
      </div>
    </Dialog>
  )
}

export default function AdvisorClients() {
  const [uid, setUid] = useState(null)
  const [rows, setRows] = useState(undefined)
  const [meetings, setMeetings] = useState([])
  const [notes, setNotes] = useState({})
  const [messaged, setMessaged] = useState({})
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
      getDocs(query(collection(db, "messages"), where("to", "==", uid))),
      getDocs(query(collection(db, "messages"), where("from", "==", uid), where("type", "==", "sent"))),
    ]).then(([a, m, n, got, sent]) => {
      if (!live) return
      if (a.status === "fulfilled") setRows(a.value.docs.map((d) => rowFrom(d.id, d.data())).filter((r) => r.smeId))
      else { setRows([]); setLoadError("Your clients couldn't be loaded just now. Refresh the page to try again.") }
      setMeetings(m.status === "fulfilled" ? m.value.docs.map((d) => ({ id: d.id, ...d.data() })) : [])
      setNotes(n.status === "fulfilled" && n.value.exists() ? n.value.data().notes || {} : {})
      setMessaged(lastMessages([got, sent].flatMap((s) => (s.status === "fulfilled" ? s.value.docs.map((d) => d.data()) : [])), uid))
    })
    return () => { live = false }
  }, [uid])

  const list = useMemo(() => clientList(rows || [], meetings, notes, Date.now(), { showArchived, messaged }), [rows, meetings, notes, showArchived, messaged])
  const shown = tab === "active" ? list.active : list.past
  const all = [...list.active, ...list.past]
  const sessions = all.reduce((n, c) => n + c.sessionsHeld, 0)
  const nextUp = list.active.map((c) => c.nextSession && { ...c.nextSession, name: c.name }).filter(Boolean).sort((a, b) => a.when - b.when)[0]

  const patch = (id, change) => setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...change } : r)))
  const wrote = (row) => setMessaged((prev) => ({ ...prev, [row.smeUserId || row.smeId]: new Date() }))
  const keep = (meeting) => setMeetings((prev) => [...prev.filter((m) => m.id !== meeting.id), meeting])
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
    <main className="big-kit" style={{ background: INK.canvas, minHeight: "calc(100vh - 72px)", padding: "24px clamp(12px, 3vw, 32px)", fontFamily: "Inter, sans-serif", boxSizing: "border-box" }}>
      <style>{KIT_CSS}{`
        .ac-tiles{display:grid;gap:16px;grid-template-columns:repeat(4,minmax(0,1fr))}
        .ac-row{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1.7fr) minmax(0,.9fr) minmax(0,1.5fr) 250px;gap:14px;align-items:center;padding:14px 16px;border-top:1px solid ${INK.line}}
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
        <Tile icon={<CalendarDays size={16} aria-hidden="true" />} label="Next session" value={nextUp ? fmtTime(nextUp.when) : "None booked"} note={nextUp ? nextUp.name : "Book one from a client below"} />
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
          <span>SME/NGO</span><span>Sessions</span><span>Last contact</span><span>Your notes</span><span>Actions</span>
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
              <button type="button" onClick={() => setDialog({ kind: "client", row: c })} style={{ ...ui.quiet, color: INK.ink, fontSize: 15, textAlign: "left", overflowWrap: "anywhere", minHeight: 32 }}>{c.name}</button>
              <div style={{ fontSize: 12, color: INK.muted }}>{[c.sector, c.since && `Client since ${fmt(c.since)}`].filter(Boolean).join(" · ")}</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
                <span style={chip(tab === "active" ? STATUS.goodSoft : ROLE.tagBg, tab === "active" ? STATUS.good : INK.muted)}>{tab === "active" ? "Engaged" : "Completed"}</span>
                {c.archived && <span style={chip()}>Archived</span>}
                {c.compensation && <span style={chip()}>{c.compensation}</span>}
              </div>
            </div>
            <div style={{ fontSize: 14, color: INK.body, minWidth: 0 }}>
              <span className="ac-k">Sessions</span>
              {c.nextSession ? <span style={{ color: STATUS.good, fontWeight: 500 }}>Next: {fmtTime(c.nextSession.when)}</span>
                : c.waiting ? "Times sent. Waiting for them to pick" : c.lapsed && tab === "active" ? <span style={{ color: STATUS.warn }}>Your times have passed</span> : tab === "active" ? "None booked" : ""}
              <div style={{ fontSize: 12, color: INK.muted }}>{c.sessionsHeld} held</div>
            </div>
            <div style={{ fontSize: 14, color: INK.body }}><span className="ac-k">Last contact</span>{fmt(c.lastContact) || "Not recorded"}</div>
            <div style={{ fontSize: 14, color: c.note ? INK.body : INK.muted, minWidth: 0 }}>
              <span className="ac-k">Notes</span>
              <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere" }}>{c.note || "No notes yet"}</span>
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {tab === "active" && <button type="button" onClick={() => setDialog({ kind: "session", row: c, meeting: c.waiting || c.lapsed })} style={{ ...ui.primary, minHeight: 44, padding: "8px 12px", fontSize: 13 }}>{c.waiting || c.lapsed ? "Change times" : "Book a session"}</button>}
              <button type="button" aria-label={`Notes on ${c.name}`} title="Your notes" onClick={() => setDialog({ kind: "note", row: c })} style={{ ...ui.button, minHeight: 44, minWidth: 44, padding: 8 }}><NotebookPen size={16} aria-hidden="true" /></button>
              <button type="button" aria-label={`Message ${c.name}`} title="Message" onClick={() => setDialog({ kind: "message", row: c })} style={{ ...ui.button, minHeight: 44, minWidth: 44, padding: 8 }}><MessageSquare size={16} aria-hidden="true" /></button>
            </div>
          </div>
        ))}
      </section>
      <p style={{ margin: "12px 0 0", fontSize: 13, color: INK.muted }}>Sessions count confirmed meetings with each client that have already taken place. Open a client to see them all, mark the work as completed or archive it.</p>

      {dialog?.kind === "client" && (() => {
        const c = all.find((x) => x.id === dialog.row.id) || dialog.row
        return <ClientDialog client={c} uid={uid} active={list.active.some((x) => x.id === c.id)} onClose={() => setDialog(null)}
          open={(kind, meeting) => setDialog({ kind, row: c, meeting, step: COMPLETE })} onArchive={() => { setDialog(null); archive(c, !c.archived) }} />
      })()}
      {dialog?.kind === "session" && <SessionDialog row={dialog.row} meeting={dialog.meeting} onClose={() => setDialog(null)} onDone={({ meeting, told }) => {
        keep(meeting); setDialog(null)
        if (told) wrote(dialog.row)
        setNotice(told ? `Times sent to ${dialog.row.name}. It's booked once they pick one.` : `The times are saved, but the message to ${dialog.row.name} didn't send. Let them know.`)
      }} />}
      {dialog?.kind === "link" && <SessionLinkDialog row={dialog.row} meeting={dialog.meeting} onClose={() => setDialog(null)} onDone={({ meeting, told }) => {
        keep(meeting); setDialog(null)
        if (told) wrote(dialog.row)
        setNotice(told ? `Link added and sent to ${dialog.row.name}.` : `The link is saved, but the message to ${dialog.row.name} didn't send. Let them know.`)
      }} />}
      {dialog?.kind === "cancel" && <CancelSessionDialog row={dialog.row} meeting={dialog.meeting} onClose={() => setDialog(null)} onDone={({ meeting, told }) => {
        keep(meeting); setDialog(null)
        if (told) wrote(dialog.row)
        setNotice(told ? `Cancelled, and ${dialog.row.name} has been told.` : `Cancelled, but the message to ${dialog.row.name} didn't send. Let them know.`)
      }} />}
      {dialog?.kind === "step" && <StepDialog row={dialog.row} step={dialog.step} onClose={() => setDialog(null)} onDone={(status) => {
        patch(dialog.row.id, { status, statusHistory: [...(dialog.row.statusHistory || []), { status, by: "advisor", at: new Date().toISOString() }], lastActivity: new Date().toISOString() })
        setDialog(null); setTab("past"); setNotice(`${dialog.row.name}: marked as completed and your message sent.`)
      }} />}
      {dialog?.kind === "message" && <MessageDialog row={dialog.row} subject="A message from your advisor" onClose={() => setDialog(null)} onSent={() => { wrote(dialog.row); setDialog(null); setNotice(`Message sent to ${dialog.row.name}.`) }} />}
      {dialog?.kind === "note" && <NoteDialog client={dialog.row} uid={uid} onClose={() => setDialog(null)} onSaved={(text) => {
        setNotes((prev) => ({ ...prev, [dialog.row.smeId]: { text, updatedAt: new Date().toISOString() } }))
        setDialog(null); setNotice(`Notes on ${dialog.row.name} saved.`)
      }} />}
    </main>
  )
}

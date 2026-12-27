/**
 * Dialogs shared by My Requests and My Clients (advisor round; moved out of AdvisorRequests.js on 23 Dec 2026).
 */
import React, { useEffect, useState } from "react"
import { MapPin, Video, X } from "lucide-react"
import { auth } from "../../firebaseConfig"
import { INK, RADIUS, STATUS, TYPE, ui } from "../../design/kit"
import { timesProblem } from "../advisorModel"
import { ADDRESS_MAX, IN_PERSON, ONLINE, joinLink, placeProblem, placeText, readPlace } from "../../shared/calendar/meetingPlace"
import { LinkField } from "../../shared/calendar/VideoCall"
import { addSessionLink, cancelSession, moveRequest, proposeSession, sendMessage } from "./requestActions"

// Fields sit inside bold labels; what people type stays regular weight.
const field = { ...ui.field, fontWeight: 400 }

const card = { ...ui.card, padding: 20, minWidth: 0 }
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Johannesburg" } catch { return "Africa/Johannesburg" } }

export function Dialog({ title, onClose, children, labelId }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])
  return (
    <div role="presentation" onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(28,28,28,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 1000 }}>
      <div role="dialog" aria-modal="true" aria-labelledby={labelId} onClick={(e) => e.stopPropagation()} style={{ ...card, width: "min(560px, 100%)", maxHeight: "90vh", overflowY: "auto", padding: 24 }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
          <h2 id={labelId} style={{ ...TYPE.h3, margin: 0, color: INK.ink, flex: 1 }}>{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} style={{ ...ui.button, padding: 8, minWidth: 44, minHeight: 44 }}><X size={18} aria-hidden="true" /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Online or in person, then only what that choice needs. */
function PlaceField({ place, onChange }) {
  const set = (change) => onChange({ ...place, ...change })
  const input = { ...field, minHeight: 44, boxSizing: "border-box" }
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 10, minWidth: 0 }}>
      <legend style={{ ...ui.label, display: "block", padding: 0, marginBottom: 6 }}>Online or in person?</legend>
      <div style={{ display: "grid", gap: 10, gridTemplateColumns: "1fr 1fr" }}>
        {[[ONLINE, "Online", Video], [IN_PERSON, "In person", MapPin]].map(([kind, words, Icon]) => {
          const on = place.kind === kind
          return (
            <label key={kind} style={{ display: "flex", alignItems: "center", gap: 6, minHeight: 48, boxSizing: "border-box", padding: "8px", whiteSpace: "nowrap", borderRadius: RADIUS.control, border: `2px solid ${on ? INK.ink : INK.line}`, background: on ? INK.warm : "#fff", color: INK.ink, fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
              <input type="radio" name="meeting-place" checked={on} onChange={() => set({ kind })} style={{ width: 18, height: 18, margin: 0, flex: "none", accentColor: INK.ink }} />
              <Icon size={18} aria-hidden="true" style={{ flex: "none" }} />{words}
            </label>
          )
        })}
      </div>
      {place.kind === ONLINE && (
        <LinkField value={place.link} onChange={(link) => set({ link })} hint="No link yet? Add it once they've picked a time." />
      )}
      {place.kind === IN_PERSON && (
        <label style={ui.label}>Address
          <input autoComplete="off" value={place.address} onChange={(e) => set({ address: e.target.value })} maxLength={ADDRESS_MAX} style={input} />
        </label>
      )}
    </fieldset>
  )
}

export function StepDialog({ row, step, onClose, onDone }) {
  const [message, setMessage] = useState("")
  const [times, setTimes] = useState(["", "", ""])
  const [place, setPlace] = useState(() => readPlace(""))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const asksTimes = step.id === "accept"

  const submit = async (e) => {
    e.preventDefault()
    if (!message.trim()) { setError("Please write a short message. It goes to their inbox."); return }
    const problem = asksTimes && times.some(Boolean) ? timesProblem(times) || placeProblem(place) : ""
    if (problem) { setError(problem); return }
    const user = auth.currentUser
    if (!user) { setError("You've been signed out. Please sign in again."); return }
    setBusy(true); setError("")
    try {
      const done = await moveRequest({ user, row, step, message, times: asksTimes ? times.filter(Boolean) : [], location: placeText(place), timeZone: tz() })
      onDone(done.status, done)
    } catch (err) {
      console.error("Request update failed:", err)
      setError("That didn't save. Check your connection and try again.")
      setBusy(false)
    }
  }

  return (
    <Dialog title={`${step.label}: ${row.name}`} onClose={busy ? () => {} : onClose} labelId="step-title">
      <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
        <label style={ui.label}>
          Message to {row.name}
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={5} maxLength={2000} placeholder={step.ask} style={{ ...field, resize: "vertical" }} />
        </label>
        {step.id === "confirm" && (
          <ul style={{ margin: 0, listStyle: "disc", padding: "12px 12px 12px 30px", background: INK.warm, borderRadius: RADIUS.card, fontSize: 14, color: INK.body, display: "grid", gap: 6 }}>
            <li>{row.smeConfirmedAt ? `${row.name} has already confirmed, so the work starts now.` : `The work starts once ${row.name} confirms too.`}</li>
            <li>Then they can see your phone and email, and it counts towards your track record.</li>
            <li>You pay nothing.</li>
          </ul>
        )}
        {asksTimes && (
          <fieldset style={{ border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, padding: 14, margin: 0, display: "grid", gap: 10 }}>
            <legend style={{ fontSize: 13, fontWeight: 600, color: INK.ink, padding: "0 6px" }}>Suggest intro call times (optional)</legend>
            {times.map((t, i) => (
              <label key={i} style={{ ...ui.label, fontWeight: 500 }}>
                Option {i + 1}
                <input type="datetime-local" value={t} onChange={(e) => setTimes((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))} style={field} />
              </label>
            ))}
            {times.some(Boolean) && <PlaceField place={place} onChange={setPlace} />}
            <p style={{ margin: 0, fontSize: 13, color: INK.muted }}>They pick one in Messages. Each call is 30 minutes.</p>
          </fieldset>
        )}
        {error && <p role="alert" style={{ margin: 0, color: STATUS.bad, fontSize: 14 }}>{error}</p>}
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button type="button" onClick={onClose} disabled={busy} style={{ ...ui.button, minHeight: 44 }}>Cancel</button>
          <button type="submit" disabled={busy} style={{ ...ui.primary, minHeight: 44 }}>{busy ? "Saving…" : step.label}</button>
        </div>
      </form>
    </Dialog>
  )
}

export function MessageDialog({ row, onClose, onSent, subject = "Message about your request", initial = "", linkTo }) {
  const [text, setText] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const submit = async (e) => {
    e.preventDefault()
    if (!text.trim()) { setError("Write a message first."); return }
    const user = auth.currentUser
    if (!user) { setError("You've been signed out. Please sign in again."); return }
    setBusy(true); setError("")
    try {
      await sendMessage({ user, row, subject, content: text, linkTo })
      onSent()
    } catch (err) {
      console.error("Message failed:", err)
      setError("That didn't send. Check your connection and try again.")
      setBusy(false)
    }
  }
  return (
    <Dialog title={`Message ${row.name}`} onClose={busy ? () => {} : onClose} labelId="msg-title">
      <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
        <label style={ui.label}>
          Message
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} maxLength={5000} style={{ ...field, resize: "vertical" }} />
        </label>
        {error && <p role="alert" style={{ margin: 0, color: STATUS.bad, fontSize: 14 }}>{error}</p>}
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
          <button type="button" onClick={onClose} disabled={busy} style={{ ...ui.button, minHeight: 44 }}>Cancel</button>
          <button type="submit" disabled={busy} style={{ ...ui.primary, minHeight: 44 }}>{busy ? "Sending…" : "Send"}</button>
        </div>
      </form>
    </Dialog>
  )
}

const forInput = (d) => { const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}` }
const LENGTHS = [[30, "30 minutes"], [45, "45 minutes"], [60, "1 hour"], [90, "1 hour 30"], [120, "2 hours"]]
const minutesOf = (meeting) => {
  const s = (((meeting?.availableDates || [])[0] || {}).timeSlots || [])[0]
  if (!s || !s.start || !s.end) return 60
  const [a, b] = [s.start, s.end].map((x) => { const [h, m] = x.split(":").map(Number); return h * 60 + m })
  return LENGTHS.some(([n]) => n === b - a) ? b - a : 60
}

/** Suggest up to three times for a session, or new times for one already sent. Booked once the SME/NGO picks. */
export function SessionDialog({ row, meeting = null, title: heading = "Session", onClose, onDone }) {
  const [title, setTitle] = useState(meeting ? meeting.title || meeting.purpose || heading : heading)
  const [times, setTimes] = useState(() => { const t = (meeting?.times || []).map(forInput); return [0, 1, 2].map((i) => t[i] || "") })
  const [minutes, setMinutes] = useState(minutesOf(meeting))
  const [place, setPlace] = useState(() => readPlace(meeting?.location))
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const agreed = meeting && !/pending/i.test(meeting.state || "")

  const submit = async (e) => {
    e.preventDefault()
    const problem = timesProblem(times) || placeProblem(place)
    if (problem) { setError(problem); return }
    const user = auth.currentUser
    if (!user) { setError("You've been signed out. Please sign in again."); return }
    setBusy(true); setError("")
    try {
      onDone(await proposeSession({ user, row, meeting, title, times: times.filter(Boolean), minutes, location: placeText(place), message, timeZone: tz() }))
    } catch (err) {
      console.error("Session not saved:", err)
      setError("That didn't save. Check your connection and try again.")
      setBusy(false)
    }
  }
  return (
    <Dialog title={`${meeting ? "Change times" : "Book a session"}: ${row.name}`} onClose={busy ? () => {} : onClose} labelId="session-title">
      <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
        <p style={{ margin: 0, fontSize: 14, color: INK.body }}>{agreed ? "The time you agreed is released, and they pick a new one." : "Suggest up to three times. It's booked once they pick one."}</p>
        <label style={ui.label}>What it's about
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} style={{ ...field, minHeight: 44 }} />
        </label>
        <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 10, minWidth: 0 }}>
          <legend style={{ ...ui.label, display: "block", padding: 0, marginBottom: 6 }}>Times (your local time)</legend>
          {times.map((t, i) => (
            <input key={i} type="datetime-local" aria-label={`Time ${i + 1}${i ? ", optional" : ""}`} value={t} min={forInput(new Date())} onChange={(e) => setTimes((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))} style={{ ...field, minHeight: 44 }} />
          ))}
        </fieldset>
        <label style={ui.label}>How long
          <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} style={{ ...field, minHeight: 44 }}>{LENGTHS.map(([n, l]) => <option key={n} value={n}>{l}</option>)}</select>
        </label>
        <PlaceField place={place} onChange={setPlace} />
        <label style={ui.label}>Message (optional)
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3} maxLength={2000} placeholder="What to prepare." style={{ ...field, resize: "vertical" }} />
        </label>
        {error && <p role="alert" style={{ margin: 0, color: STATUS.bad, fontSize: 14 }}>{error}</p>}
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button type="button" onClick={onClose} disabled={busy} style={{ ...ui.button, minHeight: 44 }}>Cancel</button>
          <button type="submit" disabled={busy} style={{ ...ui.primary, minHeight: 44 }}>{busy ? "Sending…" : "Send times"}</button>
        </div>
      </form>
    </Dialog>
  )
}

/** Adds the video link to a session that's booked without one, and tells the SME/NGO. */
export function SessionLinkDialog({ row, meeting, onClose, onDone }) {
  const [link, setLink] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const submit = async (e) => {
    e.preventDefault()
    if (!joinLink(link)) { setError(link.trim() ? "That link doesn't look right. Copy the whole link." : "Create or paste a link first."); return }
    const user = auth.currentUser
    if (!user) { setError("You've been signed out. Please sign in again."); return }
    setBusy(true); setError("")
    try {
      onDone(await addSessionLink({ user, row, meeting, link }))
    } catch (err) {
      console.error("Link not saved:", err)
      setError("That didn't save. Check your connection and try again.")
      setBusy(false)
    }
  }
  return (
    <Dialog title={`Video link: ${row.name}`} onClose={busy ? () => {} : onClose} labelId="link-title">
      <form onSubmit={submit} noValidate style={{ display: "grid", gap: 14 }}>
        <LinkField value={link} onChange={(v) => { setLink(v); setError("") }} label="Or paste your own link" />
        <p style={{ margin: 0, fontSize: 13, color: INK.muted }}>{row.name} gets the link in Messages.</p>
        {error && <p role="alert" style={{ margin: 0, color: STATUS.bad, fontSize: 14 }}>{error}</p>}
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button type="button" onClick={onClose} disabled={busy} style={{ ...ui.button, minHeight: 44 }}>Cancel</button>
          <button type="submit" disabled={busy} style={{ ...ui.primary, minHeight: 44 }}>{busy ? "Sending…" : "Send link"}</button>
        </div>
      </form>
    </Dialog>
  )
}

/** Calling off a session tells the SME/NGO, so it asks first. */
export function CancelSessionDialog({ row, meeting, onClose, onDone }) {
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const submit = async (e) => {
    e.preventDefault()
    const user = auth.currentUser
    if (!user) { setError("You've been signed out. Please sign in again."); return }
    setBusy(true); setError("")
    try {
      onDone(await cancelSession({ user, row, meeting, message }))
    } catch (err) {
      console.error("Session not cancelled:", err)
      setError("That didn't save. Check your connection and try again.")
      setBusy(false)
    }
  }
  return (
    <Dialog title={`Cancel ${meeting.title || meeting.purpose || "session"}?`} onClose={busy ? () => {} : onClose} labelId="cancel-title">
      <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
        <label style={ui.label}>Message to {row.name} (optional)
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3} maxLength={2000} style={{ ...field, resize: "vertical" }} />
        </label>
        <p style={{ margin: 0, fontSize: 13, color: INK.muted }}>They get a message that it's cancelled.</p>
        {error && <p role="alert" style={{ margin: 0, color: STATUS.bad, fontSize: 14 }}>{error}</p>}
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button type="button" onClick={onClose} disabled={busy} style={{ ...ui.button, minHeight: 44 }}>Keep it</button>
          <button type="submit" disabled={busy} style={{ ...ui.primary, minHeight: 44, background: STATUS.bad, borderColor: STATUS.bad }}>{busy ? "Cancelling…" : "Cancel session"}</button>
        </div>
      </form>
    </Dialog>
  )
}

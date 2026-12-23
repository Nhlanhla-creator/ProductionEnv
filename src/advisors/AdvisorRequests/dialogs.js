/**
 * Dialogs shared by My Requests and My Clients (advisor round; moved out of AdvisorRequests.js on 23 Dec 2026).
 */
import React, { useEffect, useState } from "react"
import { X } from "lucide-react"
import { auth } from "../../firebaseConfig"
import { INK, RADIUS, STATUS, TYPE, ui } from "../../design/kit"
import { moveRequest, sendMessage } from "./requestActions"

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

export function StepDialog({ row, step, onClose, onDone }) {
  const [message, setMessage] = useState("")
  const [times, setTimes] = useState(["", "", ""])
  const [where, setWhere] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const asksTimes = step.id === "accept"

  const submit = async (e) => {
    e.preventDefault()
    if (!message.trim()) { setError("Please write a short message. It goes to their inbox."); return }
    const user = auth.currentUser
    if (!user) { setError("You've been signed out. Please sign in again."); return }
    setBusy(true); setError("")
    try {
      const done = await moveRequest({ user, row, step, message, times: asksTimes ? times.filter(Boolean) : [], location: where, timeZone: tz() })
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
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={5} maxLength={2000} placeholder={step.ask} style={{ ...ui.field, resize: "vertical" }} />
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
                <input type="datetime-local" value={t} onChange={(e) => setTimes((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))} style={ui.field} />
              </label>
            ))}
            <label style={{ ...ui.label, fontWeight: 500 }}>
              Where
              <input value={where} onChange={(e) => setWhere(e.target.value)} placeholder="Video call" maxLength={300} style={ui.field} />
            </label>
            <p style={{ margin: 0, fontSize: 13, color: INK.muted }}>They pick one in their calendar. Each call is 30 minutes.</p>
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
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} maxLength={5000} style={{ ...ui.field, resize: "vertical" }} />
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

/**
 * Video calls (27 Dec 2026): create a Google Meet link or paste one from anywhere, and the button that joins the call.
 * The window with Google's free limits follows board 7 of the "Run my business" designs.
 */
import React, { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { MapPin, Video, X } from "lucide-react"
import { INK, RADIUS, STATUS, TYPE, ui } from "../../design/kit"
import { ADDRESS_MAX, IN_PERSON, ONLINE, joinLink, linkSite } from "./meetingPlace"

const BAD_LINK = "That link doesn't look right. Copy the whole link."
const TAP = { minHeight: 44, boxSizing: "border-box" }
const linkInput = { ...ui.field, ...TAP, fontWeight: 400 }
// Google's limits for free accounts, read 27 Dec 2026: https://support.google.com/meet/answer/7317473
const LIMITS = [["24 hours", "Two people", STATUS.goodSoft], ["60 minutes", "Three or more people", STATUS.warnSoft]]

/** Opens the call in a new tab, and says which site it opens. `link` comes from callLink(), so it is always https. */
export function JoinCall({ link, about = "", style }) {
  if (!link) return null
  return (
    <a href={link} target="_blank" rel="noopener noreferrer" title={`Opens ${linkSite(link)}`} aria-label={`Join video call${about ? `: ${about}` : ""}. Opens ${linkSite(link)}`} style={{ ...ui.primary, ...TAP, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 8, ...style }}>
      <Video size={16} aria-hidden="true" />Join video call
    </a>
  )
}

export function MeetLinkDialog({ onAdd, onClose }) {
  const [link, setLink] = useState("")
  const [problem, setProblem] = useState("")
  const box = useRef(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const before = document.activeElement
    box.current?.focus()
    // It can sit on top of another window, so Escape closes this one only.
    const onKey = (e) => { if (e.key === "Escape") { e.stopImmediatePropagation(); close.current() } }
    window.addEventListener("keydown", onKey, true)
    return () => { window.removeEventListener("keydown", onKey, true); before?.focus?.() }
  }, [])
  const add = (e) => {
    e.preventDefault(); e.stopPropagation() // the form behind it must not send
    const url = joinLink(link)
    if (url) onAdd(url)
    else setProblem(link.trim() ? BAD_LINK : "Paste the link first.")
  }
  return createPortal(
    <div role="presentation" onClick={(e) => { e.stopPropagation(); onClose() }} style={{ position: "fixed", inset: 0, background: "rgba(28,28,28,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 1100 }}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="meet-title" onClick={(e) => e.stopPropagation()} style={{ ...ui.card, outline: "none", boxSizing: "border-box", width: "min(520px, 100%)", maxHeight: "90vh", overflowY: "auto", padding: 24 }}>
        <form onSubmit={add} noValidate style={{ display: "grid", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
            <h2 id="meet-title" style={{ ...TYPE.h3, margin: 0, color: INK.ink, flex: 1 }}>Your Google Meet link</h2>
            <button type="button" aria-label="Close" onClick={onClose} style={{ ...ui.button, padding: 8, minWidth: 44, minHeight: 44 }}><X size={18} aria-hidden="true" /></button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            {LIMITS.map(([time, who, tint]) => (
              <div key={who} style={{ background: tint, borderRadius: RADIUS.card, padding: 14, color: INK.ink }}>
                <b style={{ fontSize: "clamp(18px, 4.6vw, 22px)", display: "block", whiteSpace: "nowrap" }}>{time}</b><span style={{ fontSize: 14 }}>{who}</span>
              </div>
            ))}
          </div>
          <p style={{ margin: 0, fontSize: 14, color: INK.body }}>These are Google's limits for free accounts. A longer group meeting needs a paid Google account.</p>
          <ol style={{ margin: 0, paddingLeft: 20, listStyle: "decimal", fontSize: 14, color: INK.body, display: "grid", gap: 6 }}>
            <li>Open Google Meet and sign in.</li>
            <li>Choose <b>New meeting</b>, then <b>Create a meeting for later</b>.</li>
            <li>Copy the link and paste it below.</li>
          </ol>
          <a href="https://meet.google.com/" target="_blank" rel="noopener noreferrer" style={{ ...ui.button, ...TAP, textDecoration: "none", justifyContent: "center", display: "inline-flex", alignItems: "center", gap: 8 }}><Video size={16} aria-hidden="true" />Open Google Meet</a>
          <label style={ui.label}>Paste your link here
            <input inputMode="url" autoComplete="off" value={link} onChange={(e) => { setLink(e.target.value); setProblem("") }} maxLength={280} style={linkInput} />
          </label>
          <p style={{ margin: 0, fontSize: 13, color: INK.muted }}>Join first to let people in. To let anyone with the link in, open the call and set Host controls, Meeting access to Open.</p>
          {problem && <p role="alert" style={{ margin: 0, color: STATUS.bad, fontSize: 14 }}>{problem}</p>}
          <button type="submit" style={{ ...ui.primary, ...TAP }}>Add to meeting</button>
        </form>
      </div>
    </div>, document.body)
}

/** Create a Google Meet link, or paste one from anywhere. */
export function LinkField({ value, onChange, label = "Or paste your own link (optional)", hint }) {
  const [making, setMaking] = useState(false)
  return (
    <div style={{ display: "grid", gap: 10, minWidth: 0 }}>
      <button type="button" onClick={() => setMaking(true)} style={{ ...ui.button, ...TAP, justifyContent: "center", display: "inline-flex", alignItems: "center", gap: 8 }}><Video size={16} aria-hidden="true" />Create Google Meet link</button>
      <label style={ui.label}>{label}
        <input inputMode="url" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} maxLength={280} style={linkInput} />
        <span style={{ fontSize: 13, fontWeight: 400, color: INK.muted }}>Teams, Zoom or any other video call.{hint ? ` ${hint}` : ""}</span>
      </label>
      {making && <MeetLinkDialog onClose={() => setMaking(false)} onAdd={(url) => { onChange(url); setMaking(false) }} />}
    </div>
  )
}

/** Online or in person, then only what that choice needs. */
export function PlaceField({ place, onChange, hint }) {
  const set = (change) => onChange({ ...place, ...change })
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
        <LinkField value={place.link} onChange={(link) => set({ link })} hint={hint} />
      )}
      {place.kind === IN_PERSON && (
        <label style={ui.label}>Address
          <input autoComplete="off" value={place.address} onChange={(e) => set({ address: e.target.value })} maxLength={ADDRESS_MAX} style={linkInput} />
        </label>
      )}
    </fieldset>
  )
}

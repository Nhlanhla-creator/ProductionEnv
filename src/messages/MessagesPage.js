/**
 * Messages (design gate approved 20 Dec 2026): what needs you first, one conversation per company, and the next step
 * done inside the conversation. SMEs use it now; the other roles still use components/Messages until their round.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { ArrowLeft, CalendarDays, Check, FileText, Forward, Paperclip, PenLine, RotateCcw, Search, Send, Trash2, X } from "lucide-react"
import { ACCENTS, BRAND, FONT, INK, KIT_CSS, RADIUS, STATUS, TYPE, ui } from "../design/kit"
import { callLink, needsLink, placeLabel } from "../shared/calendar/meetingPlace"
import { JoinCall } from "../shared/calendar/VideoCall"
import { linkSetting, PERSON, saveSetting } from "../services/settingsSync"
import { bookedTime, buildConversations, canMarkRead, filesOf, forwardedRequest, isAgreement, openSlots, search, subjectFor, timeOf, when } from "./model"
import * as api from "./service"
import { dashboardOf, linkFor, linkLabel, pathOn } from "./links"

const TAP = { minHeight: 44 }
const PRIMARY = { ...ui.primary, ...TAP }
const PLAIN = { ...ui.button, ...TAP }
const WARN_TEXT = "#8A5300" // warn on warnSoft, darkened to pass AA
const ROLE_COLOUR = { Funder: BRAND.oldCopper, Customer: ACCENTS.teal, Supplier: ACCENTS.petrol, Advisor: ACCENTS.violet, Intern: ACCENTS.plum, "Internship host": ACCENTS.slate, "Support programme": ACCENTS.sienna }
const FILE_COLOUR = { PDF: ACCENTS.wine, DOC: ACCENTS.petrol, XLS: ACCENTS.teal, IMG: ACCENTS.violet, PPT: ACCENTS.sienna, FILE: ACCENTS.slate }

const CSS = `${KIT_CSS}
.msg{box-sizing:border-box;padding:24px;min-height:calc(100vh - 80px);background:${INK.canvas};font-family:${FONT.body};color:${INK.body};display:flex;flex-direction:column;gap:16px}
.msg *{box-sizing:border-box}
.msg-grid{display:grid;grid-template-columns:minmax(280px,360px) minmax(0,1fr) minmax(220px,280px);gap:16px;flex:1;align-items:stretch}
.msg-back,.msg-about-btn{display:none!important}
.msg-row:hover{background:${INK.canvas}}
.msg-thread{max-height:calc(100vh - 360px);min-height:280px;overflow-y:auto}
.msg-list{max-height:calc(100vh - 250px);overflow-y:auto}
@media (max-width:1180px){.msg-grid{grid-template-columns:minmax(260px,340px) minmax(0,1fr)}.msg-side{display:none!important}.msg-side.open{display:flex!important;grid-column:1/-1}.msg-about-btn{display:inline-flex!important}}
@media (max-width:820px){.msg{padding:12px}.msg-grid{grid-template-columns:minmax(0,1fr)}.msg.reading .msg-col-list,.msg.reading .msg-top{display:none!important}.msg:not(.reading) .msg-col-chat,.msg:not(.reading) .msg-side{display:none!important}.msg-back{display:inline-flex!important}.msg-thread,.msg-list{max-height:none}}
`

const initials = (name) => String(name).replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?"

function Avatar({ name, role, size = 44 }) {
  const person = role === "Advisor" || role === "Intern"
  return <span aria-hidden="true" style={{ flex: "none", width: size, height: size, borderRadius: person ? "50%" : RADIUS.card, background: ROLE_COLOUR[role] || BRAND.birch, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: size > 40 ? 15 : 13, fontWeight: 600 }}>{initials(name)}</span>
}

const Tag = ({ children }) => <span style={{ ...TYPE.meta, fontWeight: 600, color: WARN_TEXT, background: STATUS.warnSoft, borderRadius: RADIUS.pill, padding: "3px 10px", alignSelf: "flex-start" }}>{children}</span>

function File({ file }) {
  const box = <span aria-hidden="true" style={{ flex: "none", width: 36, height: 40, borderRadius: 6, background: FILE_COLOUR[file.kind], color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700 }}>{file.kind}</span>
  const row = { display: "flex", gap: 10, alignItems: "center", minHeight: 44, color: INK.ink, fontSize: 14, textDecoration: "none", minWidth: 0 }
  const name = <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{file.name}</span>
  return file.safe ? <a href={file.url} target="_blank" rel="noopener noreferrer" style={row}>{box}{name}</a> : <span style={row}>{box}{name}</span>
}

/** Message text with web links made clickable. Always text, never HTML. */
const Text = ({ children }) => String(children || "").split(/(https:\/\/[^\s)\]]+)/g).map((part, i) =>
  i % 2 ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", fontWeight: 600, overflowWrap: "anywhere" }}>{part}</a> : part)

function Bubble({ m, showSubject, dashboard }) {
  const files = filesOf(m)
  const link = m.mine ? "" : linkFor(m, dashboard)
  return (
    <div style={{ alignSelf: m.mine ? "flex-end" : "flex-start", maxWidth: "min(78%, 640px)", display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ padding: "12px 16px", borderRadius: 14, ...TYPE.body, background: m.mine ? BRAND.birch : "#fff", color: m.mine ? "#fff" : INK.ink, border: `1px solid ${m.mine ? BRAND.birch : INK.line}` }}>
        {showSubject && <div style={{ fontWeight: 600, marginBottom: 4 }}>{m.subject}</div>}
        <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}><Text>{m.content}</Text></div>
        {files.length > 0 && <div style={{ marginTop: 8, background: "#fff", borderRadius: RADIUS.control, padding: "4px 10px" }}>{files.map((f, i) => <File key={i} file={f} />)}</div>}
        {link && <Link to={link} style={{ ...ui.button, display: "inline-flex", alignItems: "center", minHeight: 44, marginTop: 10, textDecoration: "none" }}>{linkLabel(link)}</Link>}
      </div>
      <div style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted, alignSelf: m.mine ? "flex-end" : "flex-start" }}>
        {when(timeOf(m))}{when(timeOf(m)).includes(":") ? "" : `, ${new Date(timeOf(m)).toLocaleTimeString("en-ZA", { hour: "2-digit", minute: "2-digit" })}`}
      </div>
    </div>
  )
}

function ActionCard({ colour, icon: Icon, title, side, children }) {
  return (
    <section aria-label={title} style={{ border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, background: "#fff", overflow: "hidden", maxWidth: 640, flex: "none" }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, padding: "14px 18px", background: colour, color: "#fff" }}>
        <Icon size={20} aria-hidden="true" /><h3 style={{ ...TYPE.h3, fontSize: 16, margin: 0, flex: 1, color: "#fff" }}>{title}</h3>{side && <span style={{ fontSize: 13 }}>{side}</span>}
      </div>
      <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>{children}</div>
    </section>
  )
}

const Problem = ({ children }) => children ? <div role="alert" style={{ background: STATUS.badSoft, color: "#A32A21", borderRadius: RADIUS.control, padding: "10px 14px", fontSize: 14 }}>{children}</div> : null
const Row = ({ children }) => <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{children}</div>

function SignCard({ message, onAnswer, onAsk, upload }) {
  const thing = isAgreement(message) ? "agreement" : "term sheet"
  const files = filesOf(message)
  const [signed, setSigned] = useState(null)
  const [step, setStep] = useState("") // "", "decline"
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState("")
  const [problem, setProblem] = useState("")
  const input = useRef(null)
  const add = async (e) => {
    const file = e.target.files?.[0]; e.target.value = ""
    if (!file) return
    setBusy("upload"); setProblem("")
    try { setSigned({ name: file.name, url: await upload(message.id, file) }) }
    catch (err) { setProblem(err.code === "too-large" ? "That file is over 10 MB. Try a smaller copy." : "The file didn't upload. Check your connection and try again.") }
    setBusy("")
  }
  const answer = async (status) => {
    setBusy(status); setProblem("")
    try { await onAnswer({ message, status, feedback: note.trim() || null, signedUrl: signed?.url || null }) }
    catch { setProblem("Your answer wasn't sent. Nothing has changed. Please try again."); setBusy("") }
  }
  return (
    <ActionCard colour={BRAND.birch} icon={FileText} title={`Your ${thing} is ready`}>
      {files.length > 0 ? <div>{files.map((f, i) => <File key={i} file={f} />)}</div> : <div>No document is attached. Ask for it before you answer.</div>}
      {signed && <div style={{ display: "flex", gap: 8, alignItems: "center", color: STATUS.good, fontWeight: 600, fontSize: 14 }}><Check size={18} aria-hidden="true" />Signed copy added: {signed.name}</div>}
      {(signed || step === "decline") && (
        <label style={ui.label}>{step === "decline" ? "Why are you declining?" : "Any conditions? (optional)"}
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} style={{ ...ui.field, fontWeight: 400 }} />
        </label>
      )}
      <Problem>{problem}</Problem>
      <input ref={input} type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" onChange={add} hidden aria-label="Signed copy" />
      {step === "decline" ? (
        <Row>
          <button type="button" disabled={!note.trim() || !!busy} onClick={() => answer("declined")} style={{ ...PRIMARY, background: STATUS.bad, borderColor: STATUS.bad, opacity: note.trim() ? 1 : 0.55 }}>{busy ? "Sending…" : `Decline the ${thing}`}</button>
          <button type="button" onClick={() => { setStep(""); setNote("") }} style={PLAIN}>Go back</button>
        </Row>
      ) : (
        <Row>
          {signed
            ? <button type="button" disabled={!!busy} onClick={() => answer(note.trim() ? "accepted_with_conditions" : "accepted")} style={PRIMARY}>{busy ? "Sending…" : note.trim() ? "Accept with conditions" : "Accept and send"}</button>
            : <button type="button" disabled={!!busy} onClick={() => input.current?.click()} style={PRIMARY}><Paperclip size={17} aria-hidden="true" />{busy === "upload" ? "Adding…" : "Add signed copy"}</button>}
          {signed && <button type="button" onClick={() => input.current?.click()} style={PLAIN}>Replace the file</button>}
          <button type="button" onClick={onAsk} style={PLAIN}>Ask a question</button>
          <button type="button" onClick={() => setStep("decline")} style={{ ...PLAIN, borderColor: "transparent", color: STATUS.bad }}>Decline</button>
        </Row>
      )}
    </ActionCard>
  )
}

/** Sends a meeting request on to someone in the company. The request stays here, so either person can deal with it. */
function ForwardCard({ invite, name, me, onForward, onClose }) {
  const [team, setTeam] = useState(null)
  const [to, setTo] = useState("")
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState("")
  useEffect(() => { let on = true; api.teammates(me).then((t) => on && setTeam(t)).catch(() => on && setTeam([])); return () => { on = false } }, [me])
  const person = team?.find((t) => t.uid === to)
  const send = async () => {
    setBusy(true); setProblem("")
    try { await onForward(person, forwardedRequest(invite, name, note)) } catch { setProblem("It wasn't sent. Please try again."); setBusy(false) }
  }
  return (
    <ActionCard colour={ACCENTS.violet} icon={Forward} title="Forward to my team" side={invite.title || ""}>
      {team === null && <div role="status">Getting your team…</div>}
      {team?.length === 0 && <div>Nobody else in your organisation has their own sign-in yet. Add them under Settings, Team Members, then forward this.</div>}
      {team?.length > 0 && <>
        <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 600, color: INK.ink }}>Who should see this?
          <select value={to} onChange={(e) => setTo(e.target.value)} style={{ ...ui.field, ...TAP, fontWeight: 400 }}><option value="">Choose a person</option>{team.map((t) => <option key={t.uid} value={t.uid}>{t.name || t.email}</option>)}</select>
        </label>
        <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 600, color: INK.ink }}>Add a note (optional)
          <textarea rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} style={{ ...ui.field, fontWeight: 400 }} />
        </label>
        <div style={{ fontSize: 13, color: INK.muted }}>They get the details and the times in their Messages. {invite.status === "scheduled" ? "The meeting stays in your calendar." : "You still confirm the time here."}</div>
      </>}
      <Problem>{problem}</Problem>
      <Row>
        {team?.length > 0 && <button type="button" disabled={!person || busy} onClick={send} style={{ ...PRIMARY, opacity: person ? 1 : 0.55 }}>{busy ? "Sending…" : "Forward"}</button>}
        {team?.length === 0 && <Link to="/settings" style={{ ...PRIMARY, textDecoration: "none", display: "inline-flex", alignItems: "center" }}>Open Settings</Link>}
        <button type="button" disabled={busy} onClick={onClose} style={PLAIN}>Go back</button>
      </Row>
    </ActionCard>
  )
}

function MeetCard({ invite, name, me, calendar, onConfirm, onDecline, onForward }) {
  const slots = openSlots(invite)
  const [pick, setPick] = useState("")
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState("")
  const [reason, setReason] = useState(null) // null until they choose to decline
  const [forwarding, setForwarding] = useState(false)
  const chosen = slots.find((s) => s.key === pick)
  const run = async (action, failed) => {
    setBusy(true); setProblem("")
    try { await action() } catch (e) { setProblem(e?.message || failed); setBusy(false) }
  }
  if (forwarding) return <ForwardCard invite={invite} name={name} me={me} onClose={() => setForwarding(false)} onForward={async (...a) => { await onForward(...a); setForwarding(false) }} />
  if (reason !== null) {
    return (
      <ActionCard colour={ACCENTS.violet} icon={CalendarDays} title="Decline these times" side={placeLabel(invite)}>
        <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 600, color: INK.ink }}>Tell {name} why, so they can suggest other times
          <textarea rows={2} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} style={{ ...ui.field, fontWeight: 400 }} />
        </label>
        <Problem>{problem}</Problem>
        <Row>
          <button type="button" disabled={!reason.trim() || busy} style={{ ...PRIMARY, background: STATUS.bad, borderColor: STATUS.bad, opacity: reason.trim() ? 1 : 0.55 }} onClick={() => run(() => onDecline(invite, reason), "Your answer wasn't saved. Please try again.")}>{busy ? "Sending…" : "Decline and send"}</button>
          <button type="button" disabled={busy} onClick={() => { setReason(null); setProblem("") }} style={PLAIN}>Go back</button>
        </Row>
      </ActionCard>
    )
  }
  return (
    <ActionCard colour={ACCENTS.violet} icon={CalendarDays} title="Pick a time" side={placeLabel(invite)}>
      {invite.title && <div style={{ color: INK.ink, fontWeight: 600 }}>{invite.title}</div>}
      <div role="group" aria-label={`Times from ${name}`} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10 }}>
        {slots.map((s) => (
          <button key={s.key} type="button" aria-pressed={pick === s.key} onClick={() => setPick(s.key)} style={{ minHeight: 76, borderRadius: 10, border: `2px solid ${pick === s.key ? ACCENTS.violet : INK.line}`, background: pick === s.key ? "#EEEDF5" : "#fff", color: INK.ink, fontFamily: FONT.body, fontSize: 14, cursor: "pointer" }}>
            <strong style={{ display: "block", fontSize: 17, fontWeight: 600 }}>{s.start}{s.end ? ` to ${s.end}` : ""}</strong>{s.at.toLocaleDateString("en-ZA", { weekday: "short", day: "numeric", month: "short" })}
          </button>
        ))}
      </div>
      <Problem>{problem}</Problem>
      <Row>
        <button type="button" disabled={!chosen || busy} style={{ ...PRIMARY, opacity: chosen ? 1 : 0.55 }} onClick={() => run(() => onConfirm(invite, chosen.slot), "That time wasn't saved. Please try again.")}>{busy ? "Saving…" : "Confirm this time"}</button>
        {onDecline && <button type="button" disabled={busy} onClick={() => setReason("")} style={PLAIN}>None of these suit me</button>}
        {onForward && <button type="button" disabled={busy} onClick={() => setForwarding(true)} style={PLAIN}><Forward size={16} aria-hidden="true" />Forward to my team</button>}
        <a href={calendar} style={{ ...PLAIN, borderColor: "transparent" }}>Open my calendar</a>
      </Row>
    </ActionCard>
  )
}

/** A confirmed meeting. It stays until the meeting is over, so it can still be forwarded. */
function BookedCard({ invite, name, me, calendar, onForward }) {
  const [forwarding, setForwarding] = useState(false)
  if (forwarding) return <ForwardCard invite={invite} name={name} me={me} onClose={() => setForwarding(false)} onForward={async (...a) => { await onForward(...a); setForwarding(false) }} />
  const t = bookedTime(invite)
  const link = callLink(invite)
  return (
    <ActionCard colour={STATUS.good} icon={Check} title="Meeting booked" side={placeLabel(invite)}>
      <div style={{ color: INK.ink }}>
        {invite.title && <div style={{ fontWeight: 600 }}>{invite.title}</div>}
        <div style={{ fontSize: 15, marginTop: 2 }}>{t.at.toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long" })}, {t.start}{t.end ? ` to ${t.end}` : ""}</div>
        {needsLink(invite) && <div style={{ fontSize: 14, color: INK.muted, marginTop: 4 }}>No video link yet. It shows here once {name} adds it.</div>}
      </div>
      <Row>
        <JoinCall link={link} about={invite.title || `meeting with ${name}`} />
        {onForward && <button type="button" onClick={() => setForwarding(true)} style={link ? PLAIN : PRIMARY}><Forward size={16} aria-hidden="true" />Forward to my team</button>}
        <a href={calendar} style={PLAIN}>Open my calendar</a>
      </Row>
    </ActionCard>
  )
}

const ANSWER = { accepted: "You accepted", accepted_with_conditions: "You accepted with conditions", declined: "You declined" }

function Composer({ id, draft, onDraft, onSend, inputRef, fileRef }) {
  const [files, setFiles] = useState([])
  const [state, setState] = useState("") // "", sending, failed, sent
  const [problem, setProblem] = useState("")
  useEffect(() => { setFiles([]); setState(""); setProblem("") }, [id])
  const add = (e) => {
    const picked = [...(e.target.files || [])]; e.target.value = ""
    const ok = picked.filter((f) => f.size <= api.MAX_FILE)
    setProblem(ok.length < picked.length ? "Files must be 10 MB or smaller." : "")
    setFiles((l) => [...l, ...ok].slice(0, 5))
  }
  const send = async () => {
    if (state === "sending" || !draft.trim()) return
    setState("sending"); setProblem("")
    try { await onSend(draft.trim(), files); setFiles([]); setState("sent") }
    catch { setState("failed") }
  }
  return (
    <div style={{ borderTop: `1px solid ${INK.line}`, padding: "14px 18px", display: "flex", flexDirection: "column", gap: 10, background: "#fff", borderRadius: `0 0 ${RADIUS.card}px ${RADIUS.card}px` }}>
      {state === "failed" && <Problem>Not sent. Your message is kept here. Check your connection, then press Send again.</Problem>}
      <Problem>{problem}</Problem>
      {files.length > 0 && <Row>{files.map((f, i) => <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "#F1EFEA", borderRadius: RADIUS.control, paddingLeft: 12, fontSize: 13, color: INK.ink }}>{f.name}<button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles((l) => l.filter((_, x) => x !== i))} style={{ ...TAP, width: 40, border: "none", background: "none", cursor: "pointer" }}><X size={15} aria-hidden="true" /></button></span>)}</Row>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "flex-end" }}>
        <textarea ref={inputRef} aria-label="Your message" rows={2} placeholder="Write a message" maxLength={20000} value={draft} onChange={(e) => { onDraft(e.target.value); if (state === "sent") setState("") }} style={{ ...ui.field, flex: "1 1 120px", width: "auto", minWidth: 0, fontSize: 16, padding: 12, resize: "vertical" }} />
        <input ref={fileRef} type="file" multiple hidden onChange={add} aria-label="Files to send" />
        <button type="button" aria-label="Attach a file" onClick={() => fileRef.current?.click()} style={{ ...PLAIN, padding: "0 13px" }}><Paperclip size={18} aria-hidden="true" /></button>
        <button type="button" onClick={send} disabled={state === "sending" || !draft.trim()} style={{ ...PRIMARY, opacity: draft.trim() ? 1 : 0.55 }}><Send size={16} aria-hidden="true" />{state === "sending" ? "Sending…" : "Send"}</button>
      </div>
      <div role="status" style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>{state === "sent" ? "Sent" : draft ? "Draft saved" : "Drafts save as you type."}</div>
    </div>
  )
}

function Art() {
  return <svg aria-hidden="true" width="150" height="104" viewBox="0 0 150 104"><rect x="8" y="10" width="86" height="54" rx="14" fill={ACCENTS.teal} /><path d="M28 60v18l18-16z" fill={ACCENTS.teal} /><rect x="60" y="34" width="82" height="50" rx="14" fill={BRAND.earth} /><path d="M122 80v18l-18-16z" fill={BRAND.earth} /><path d="M26 30h48M26 42h26M78 54h46M78 66h28" stroke="#fff" strokeWidth="5" strokeLinecap="round" /></svg>
}
const Empty = ({ title, text, children }) => <div style={{ padding: "36px 24px", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 12 }}><Art /><h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>{title}</h2>{text && <div style={{ fontSize: 14, color: INK.muted, maxWidth: 320 }}>{text}</div>}{children}</div>

const DRAFTS = "messages:drafts"
const draftsKey = (uid) => `bigMessages:v1:drafts:${uid}`

export default function MessagesPage() {
  const [box] = useState(api.mailbox)
  const { uid, readOnly } = box
  const navigate = useNavigate()
  const { search: params, pathname } = useLocation()
  const dashboard = dashboardOf(pathname)
  const [messages, setMessages] = useState(null)
  const [failed, setFailed] = useState(false)
  const [invites, setInvites] = useState([])
  const [people, setPeople] = useState({})
  const [names, setNames] = useState({})
  const [me, setMe] = useState("")
  const [tab, setTab] = useState(() => ((new URLSearchParams(params).get("with") || "").startsWith("big:") ? "big" : ""))
  const [id, setId] = useState(() => new URLSearchParams(params).get("with") || "")
  const [reading, setReading] = useState(!!id)
  const [text, setText] = useState("")
  const [starting, setStarting] = useState(false)
  const [about, setAbout] = useState(false)
  const [note, setNote] = useState("")
  const [drafts, setDrafts] = useState({})
  const inputRef = useRef(null)
  const fileRef = useRef(null)
  const endRef = useRef(null)
  const asked = useRef(new Set())

  useEffect(() => {
    if (!uid) return undefined
    const stops = [api.watchMessages(uid, setMessages, () => setFailed(true)), api.watchInvites(uid, setInvites)]
    let on = true
    api.loadPeople(uid).then((p) => on && setPeople(p)).catch(() => {})
    api.myName(uid).then((n) => on && setMe(n))
    return () => { on = false; stops.forEach((f) => f()) }
  }, [uid])

  useEffect(() => {
    if (!uid || readOnly) return undefined
    const read = () => { try { setDrafts(JSON.parse(localStorage.getItem(draftsKey(uid))) || {}) } catch { setDrafts({}) } }
    read()
    return linkSetting(PERSON, uid, DRAFTS, draftsKey(uid), read)
  }, [uid, readOnly])
  // A notification can open a conversation while this page is already showing.
  const asksFor = new URLSearchParams(params).get("with") || ""
  useEffect(() => { if (asksFor) { setId(asksFor); setReading(true); setStarting(false); setTab(asksFor.startsWith("big:") ? "big" : "") } }, [asksFor])
  const setDraft = (other, value) => setDrafts((d) => {
    const next = { ...d, [other]: value }
    if (!value) delete next[other]
    saveSetting(PERSON, uid, DRAFTS, draftsKey(uid), next)
    return next
  })

  const all = useMemo(() => buildConversations({ messages: messages || [], me: uid, people, names, invites }), [messages, uid, people, names, invites])

  // ADM-11 PR B: who is being deleted. Their threads stay, marked; they aren't offered as new contacts.
  const [leaving, setLeaving] = useState({})
  const checked = useRef(new Set())
  useEffect(() => {
    const ids = [...all.people.map((c) => c.id), ...Object.keys(people)].filter((x) => x && !checked.current.has(x))
    ids.forEach((x) => {
      checked.current.add(x)
      api.isLeaving(x).then((yes) => yes && setLeaving((s) => ({ ...s, [x]: true }))).catch(() => {})
    })
  }, [all.people, people])

  // Look up a name only for people whose messages don't carry one.
  useEffect(() => {
    all.people.filter((c) => c.name === "Someone on BIG" && !asked.current.has(c.id)).forEach((c) => {
      asked.current.add(c.id)
      api.lookUpName(c.id).then((n) => n && setNames((s) => ({ ...s, [c.id]: n })))
    })
  }, [all.people])

  const view = tab || (all.needs.length ? "need" : "people")
  const list = search(view === "need" ? all.needs : view === "people" ? all.people : view === "big" ? all.big : [], text)
  const fresh = id && !id.startsWith("big:") && !leaving[id] && !all.people.some((c) => c.id === id) && people[id]
    ? { id, ...people[id], items: [], invites: [], files: [], need: null, unread: 0, last: "", at: 0, subject: "" } : null
  const open = all.people.find((c) => c.id === id) || all.big.find((c) => c.id === id) || fresh || (reading ? null : list[0]) || null
  const big = open?.message

  // Reading a conversation marks it read. Only when it is really on screen, and never for someone looking in on an SME.
  const openId = open?.id
  const unreadIds = open ? (open.items || [open.message]).filter((m) => !m.mine && !m.read && canMarkRead(m)).flatMap((m) => [m, ...(m.copies || []).filter((c) => !c.read)]).map((m) => m.id).join() : ""
  useEffect(() => {
    if (readOnly || !unreadIds || !openId || openId !== id) return
    const ids = new Set(unreadIds.split(","))
    api.markRead((messages || []).filter((m) => ids.has(m.id))).catch(() => {})
  }, [openId, id, unreadIds, readOnly]) // eslint-disable-line react-hooks/exhaustive-deps
  const count = open?.items?.length
  useEffect(() => { const el = endRef.current; if (el) el.scrollTop = el.scrollHeight }, [openId, count])

  const choose = useCallback((next) => { setId(next); setReading(true); setStarting(false); setAbout(false); setNote("") }, [])
  const ask = (words) => { if (words && !drafts[open.id]) setDraft(open.id, words); setTimeout(() => inputRef.current?.focus(), 0) }

  const send = async (words, files) => {
    await api.sendMessage({ me: uid, name: me || (await api.myName(uid)), to: open.id, toName: open.name, subject: subjectFor(open, words), text: words, files })
    setDraft(open.id, "")
  }
  const remove = async () => {
    const items = open.items || [open.message]
    try { await api.setDeleted(items, true); setId(""); setReading(false); setNote("Moved to Deleted. You can put it back from there.") }
    catch { setNote("It wasn't deleted. Please try again.") }
  }

  const forward = dashboard.personal ? undefined : async (person, { subject, text: words }) => {
    await api.sendMessage({ me: uid, name: me || (await api.myName(uid)), to: person.uid, toName: person.name || person.email, subject, text: words })
    setNote(`Forwarded to ${person.name || person.email}.`)
  }

  if (!uid) return null
  const tabs = [["need", "Needs you", all.needs.length], ["people", "People", 0], ["big", "From BIG", all.big.filter((b) => b.unread).length]]
  const contacts = Object.entries(people).map(([k, p]) => ({ id: k, ...p })).filter((p) => !leaving[p.id]).filter((p) => p.name && p.name.toLowerCase().includes(text.trim().toLowerCase())).sort((a, b) => a.name.localeCompare(b.name))
  const answered = open?.items?.filter((m) => !m.mine && m.termsheetResponse) || []

  return (
    <div className={`big-kit msg${reading && open ? " reading" : ""}`}>
      <style>{CSS}</style>
      <div className="msg-top" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 16px" }}>
        <h1 style={{ ...TYPE.h1, margin: 0, flex: "1 1 160px", color: INK.ink }}>Messages</h1>
        <label style={{ ...ui.field, ...TAP, width: "auto", flex: "0 1 320px", display: "flex", alignItems: "center", gap: 8, padding: "0 12px", color: INK.muted }}><Search size={17} aria-hidden="true" /><input value={text} onChange={(e) => setText(e.target.value)} aria-label="Search people, files and messages" placeholder="Search people, files and messages" style={{ border: "none", outline: "none", background: "none", fontSize: 16, fontFamily: FONT.body, flex: 1, minWidth: 0, color: INK.ink, padding: 0, margin: 0 }} /></label>
        {!readOnly && <button type="button" onClick={() => { setStarting((s) => !s); setText("") }} aria-expanded={starting} style={PRIMARY}><PenLine size={17} aria-hidden="true" />New message</button>}
      </div>
      {note && <div role="status" style={{ background: STATUS.infoSoft, color: INK.ink, borderRadius: RADIUS.control, padding: "10px 14px", fontSize: 14 }}>{note}</div>}

      <div className="msg-grid">
        <section aria-label="Conversations" className="msg-col-list" style={{ ...ui.card, overflow: "hidden", display: "flex", flexDirection: "column" }}>
          {starting ? (
            <>
              <div style={{ display: "flex", alignItems: "center", padding: "8px 8px 8px 16px", borderBottom: `1px solid ${INK.line}` }}><h2 style={{ ...TYPE.h3, fontSize: 16, margin: 0, flex: 1, color: INK.ink }}>Who do you want to message?</h2><button type="button" aria-label="Close" onClick={() => setStarting(false)} style={{ ...TAP, width: 44, border: "none", background: "none", cursor: "pointer" }}><X size={18} aria-hidden="true" /></button></div>
              <div className="msg-list">
                {contacts.map((p) => <button key={p.id} type="button" className="msg-row" onClick={() => { choose(p.id); setTab("people"); setTimeout(() => inputRef.current?.focus(), 50) }} style={rowStyle(false)}><Avatar name={p.name} role={p.role} /><span style={{ minWidth: 0 }}><span style={rowName}>{p.name}</span><span style={{ display: "block", fontSize: 13, color: INK.muted }}>{p.role}</span></span></button>)}
                {!contacts.length && <Empty title={text ? "No one by that name" : "No one to message yet"} text={dashboard.contacts} />}
              </div>
            </>
          ) : (
            <>
              <div role="group" aria-label="Show" style={{ display: "flex", gap: 6, padding: 12, borderBottom: `1px solid ${INK.line}` }}>
                {tabs.map(([k, label, n]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => { setTab(k); setId(""); setReading(false) }} style={{ ...TAP, flex: 1, border: "none", borderRadius: RADIUS.control, fontFamily: FONT.body, fontSize: 13, fontWeight: 600, cursor: "pointer", background: view === k ? BRAND.birch : "#F1EFEA", color: view === k ? "#fff" : INK.body }}>{label}{n ? `, ${n}` : ""}</button>)}
              </div>
              <div className="msg-list" style={{ flex: 1 }}>
                {failed && <div style={{ padding: 16 }}><Problem>We couldn't load your messages. Check your connection and reload the page.</Problem></div>}
                {!failed && messages === null && <div role="status" aria-label="Loading your conversations" style={{ padding: 16, display: "grid", gap: 20 }}>{[60, 48, 66].map((w) => <div key={w} style={{ display: "flex", gap: 12, alignItems: "center" }}><span style={{ width: 44, height: 44, borderRadius: 12, background: INK.line }} /><span style={{ flex: 1, display: "grid", gap: 8 }}><span style={{ height: 12, width: `${w}%`, borderRadius: 6, background: INK.line }} /><span style={{ height: 12, width: `${w + 22}%`, borderRadius: 6, background: INK.line }} /></span></div>)}</div>}
                {view === "deleted" && all.deleted.map((m) => (
                  <div key={m.id} style={{ ...rowStyle(false), cursor: "default", alignItems: "center" }}>
                    <span style={{ flex: 1, minWidth: 0 }}><span style={rowName}>{m.subject || "Message"}</span><span style={{ display: "block", fontSize: 13, color: INK.muted }}>{when(timeOf(m))}</span></span>
                    <button type="button" aria-label={`Put back ${m.subject || "message"}`} onClick={() => api.setDeleted([m], false).catch(() => setNote("It wasn't put back. Please try again."))} style={{ ...PLAIN, padding: "0 12px" }}><RotateCcw size={16} aria-hidden="true" /></button>
                    <button type="button" aria-label={`Delete ${m.subject || "message"} for good`} onClick={() => { if (window.confirm("Delete this message for good? You can't undo this.")) api.deleteForever(m).catch(() => setNote("It wasn't deleted. Please try again.")) }} style={{ ...PLAIN, padding: "0 12px", color: STATUS.bad }}><Trash2 size={16} aria-hidden="true" /></button>
                  </div>
                ))}
                {list.map((c) => {
                  const on = open?.id === c.id
                  return (
                    <button key={c.id} type="button" className="msg-row" aria-current={on ? "true" : undefined} onClick={() => choose(c.id)} style={rowStyle(on)}>
                      <Avatar name={c.message ? "BIG" : c.name} role={c.role} />
                      <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 3 }}>
                        <span style={{ display: "flex", gap: 8, alignItems: "baseline" }}><span style={{ ...rowName, flex: 1, fontWeight: c.unread ? 700 : 600 }}>{c.name}</span><span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted, flex: "none" }}>{when(c.at)}</span></span>
                        <span style={{ fontSize: 13, color: c.unread ? INK.ink : INK.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.last}</span>
                        {c.need && <Tag>{c.need.label}</Tag>}
                        {leaving[c.id] && <Tag>Being deleted</Tag>}
                        {c.message && c.unread > 0 && <Tag>New</Tag>}
                      </span>
                    </button>
                  )
                })}
                {messages !== null && !failed && view !== "deleted" && !list.length && (text
                  ? <Empty title="Nothing found" text={`No conversation, file or message matches "${text}".`} />
                  : view === "need" ? <Empty title="Nothing needs you right now" /> : view === "big" ? <Empty title="No updates from BIG yet" />
                    : <Empty title="No conversations yet" text={dashboard.empty.text}><button type="button" onClick={() => navigate(dashboard.empty.path)} style={PRIMARY}>{dashboard.empty.action}</button></Empty>)}
              </div>
              {all.deleted.length > 0 && !readOnly && <button type="button" aria-pressed={view === "deleted"} onClick={() => { setTab(view === "deleted" ? "people" : "deleted"); setId(""); setReading(false) }} style={{ ...ui.quiet, ...TAP, padding: "0 16px", borderTop: `1px solid ${INK.line}` }}>{view === "deleted" ? "Back to conversations" : `Deleted, ${all.deleted.length}`}</button>}
            </>
          )}
        </section>

        <section aria-label="Conversation" className="msg-col-chat" style={{ ...ui.card, display: "flex", flexDirection: "column", minWidth: 0 }}>
          {!open ? <div style={{ margin: "auto" }}><Empty title="Pick a conversation" /></div> : (
            <>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, padding: "14px 18px", borderBottom: `1px solid ${INK.line}` }}>
                <button type="button" className="msg-back" aria-label="Back to conversations" onClick={() => { setReading(false); setId("") }} style={{ ...TAP, width: 44, border: "none", background: "none", cursor: "pointer", alignItems: "center", justifyContent: "center" }}><ArrowLeft size={20} aria-hidden="true" /></button>
                <Avatar name={big ? "BIG" : open.name} role={open.role} />
                <div style={{ flex: "1 1 140px", minWidth: 0 }}><h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink, overflowWrap: "anywhere" }}>{open.name}</h2><div style={{ fontSize: 13, color: INK.muted }}>{big ? "Update from BIG Marketplace" : [open.role, open.stage, leaving[open.id] ? "Being deleted" : ""].filter(Boolean).join(", ")}</div></div>
                {!big && <button type="button" className="msg-about-btn" aria-expanded={about} onClick={() => setAbout((a) => !a)} style={PLAIN}>About</button>}
                {!readOnly && (big ? canMarkRead(big) : count > 0) && <button type="button" aria-label="Delete this conversation" title="Move to Deleted" onClick={remove} style={{ ...PLAIN, padding: "0 12px" }}><Trash2 size={17} aria-hidden="true" /></button>}
              </div>
              <div ref={endRef} className="msg-thread" style={{ flex: 1, display: "flex", flexDirection: "column", gap: 12, padding: 18, background: "#FBFAF8" }}>
                {(big ? [big] : open.items).map((m, i, l) => <Bubble key={m.id} m={m} dashboard={dashboard} showSubject={!!m.subject && !/^re:/i.test(m.subject) && m.subject !== l[i - 1]?.subject && !String(m.content || "").startsWith(m.subject)} />)}
                {!big && !open.items.length && !open.need && !open.booked?.length && <div style={{ margin: "auto", color: INK.muted, fontSize: 14 }}>Say hello to start the conversation.</div>}
                {answered.map((m) => <div key={m.id} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, fontWeight: 600, color: m.termsheetResponse.status === "declined" ? STATUS.bad : STATUS.good }}><Check size={18} aria-hidden="true" />{ANSWER[m.termsheetResponse.status] || "You answered"} the {isAgreement(m) ? "agreement" : "term sheet"}</div>)}
                {!readOnly && open.booked?.map((e) => <BookedCard key={`booked-${e.docId}`} invite={e} name={open.name} me={uid} calendar={pathOn(dashboard, "/calendar")} onForward={forward} />)}
                {!readOnly && open.need?.kind === "sign" && <SignCard key={open.need.message.id} message={open.need.message} upload={(mid, f) => api.uploadSigned(uid, mid, f)} onAsk={() => ask("")} onAnswer={(a) => api.answerTermSheet({ ...a, me: uid, name: me, toName: open.name })} />}
                {!readOnly && open.need?.kind === "meet" && <MeetCard key={open.need.invite.docId} invite={open.need.invite} name={open.name} me={uid} onForward={forward} calendar={pathOn(dashboard, "/calendar")} onConfirm={async (invite, slot) => { setId(open.id); setReading(true); const done = await api.confirmTime({ invite, slot, me: uid, name: me }); setNote(done?.told === false ? `Booked. It's in your calendar, but the message to ${open.name} wasn't sent. Please send them one.` : `Booked. It's in your calendar, and ${open.name} has been told.`) }}
                  onDecline={api.isInterview(open.need.invite) ? async (invite, reason) => { const done = await api.answerInvite({ invite, reason, me: uid, name: me }); setNote(done.told ? `Declined. ${open.name} has been told and can suggest other times.` : `Declined, but the message to ${open.name} wasn't sent. Please send them one.`) } : undefined} />}
                {!readOnly && open.need?.kind === "quote" && (
                  <ActionCard colour={ACCENTS.teal} icon={FileText} title="They want a quote">
                    <Row>
                      <button type="button" onClick={() => { ask("Please find our quote attached."); fileRef.current?.click() }} style={PRIMARY}><Paperclip size={17} aria-hidden="true" />Send a quote</button>
                      <button type="button" onClick={() => ask("")} style={PLAIN}>Ask a question</button>
                      <button type="button" onClick={() => ask("Thank you for asking us. We can't quote for this one.")} style={PLAIN}>Not for us</button>
                    </Row>
                  </ActionCard>
                )}
              </div>
              {big ? <div style={{ borderTop: `1px solid ${INK.line}`, padding: "14px 18px", fontSize: 14, color: INK.muted }}>Updates from BIG don't take replies.</div>
                : readOnly ? <div style={{ borderTop: `1px solid ${INK.line}`, padding: "14px 18px", fontSize: 14, color: INK.muted }}>You're looking at this company's messages. Only they can reply.</div>
                  : <Composer id={open.id} draft={drafts[open.id] || ""} onDraft={(v) => setDraft(open.id, v)} onSend={send} inputRef={inputRef} fileRef={fileRef} />}
            </>
          )}
        </section>

        {open && !big && (
          <aside aria-label="About this conversation" className={`msg-side${about ? " open" : ""}`} style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
            {open.about && <div style={{ ...ui.card, padding: 18, display: "grid", gap: 10 }}><h3 style={{ ...TYPE.small, fontSize: 15, fontWeight: 600, margin: 0, color: INK.ink }}>What this is about</h3>{open.subject && <div style={{ fontSize: 15, color: INK.ink, overflowWrap: "anywhere" }}>{open.subject}</div>}{open.stage && <div style={{ fontSize: 13, color: INK.muted }}>Stage: {open.stage}</div>}<button type="button" onClick={() => navigate(open.about.path)} style={{ ...ui.quiet, ...TAP, textAlign: "left" }}>{open.about.action}</button></div>}
            <div style={{ ...ui.card, padding: 18, display: "grid", gap: 8 }}><h3 style={{ ...TYPE.small, fontSize: 15, fontWeight: 600, margin: 0, color: INK.ink }}>Shared files</h3>{open.files.length ? open.files.slice(0, 12).map((f) => <File key={f.url} file={f} />) : <div style={{ fontSize: 13, color: INK.muted }}>Files you share here are kept together.</div>}</div>
          </aside>
        )}
      </div>
    </div>
  )
}

const rowStyle = (on) => ({ display: "flex", gap: 12, width: "100%", textAlign: "left", padding: 14, border: "none", borderBottom: "1px solid #F1EFEA", background: on ? BRAND.merino : "#fff", cursor: "pointer", fontFamily: FONT.body, color: INK.body })
const rowName = { display: "block", fontSize: 15, fontWeight: 600, color: INK.ink, minWidth: 0, overflowWrap: "anywhere" }

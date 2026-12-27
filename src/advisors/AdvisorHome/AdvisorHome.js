/**
 * Advisor Home, round 2 (prototype approved by the product owner, 23 Dec 2026).
 * One greeting, one score (the verification score), a "Taking clients" switch that SMEs/NGOs see, four real numbers,
 * and everything that needs the advisor now in one list with the action beside it. A new advisor sees how to get
 * Verified instead. Real numbers only: what isn't on file isn't shown.
 */
import React, { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { onAuthStateChanged } from "firebase/auth"
import { collection, doc, getDoc, getDocs, query, updateDoc, where } from "firebase/firestore"
import { AlertTriangle, ArrowRight, CheckCircle2, Handshake, Hourglass, MessageSquare, ShieldCheck, X } from "lucide-react"
import { auth, db } from "../../firebaseConfig"
import { ACCENTS, BRAND, INK, KIT_CSS, RADIUS, ROLE, STATUS, TYPE, ui } from "../../design/kit"
import { useSharedCalendar } from "../../calendar/calendarStore"
import {
  ADVISOR_STAGES, STAGE_STEPS, VERIFIED_AT, advisorName, availabilityOf, daysSince, documentAlerts, firstName, greeting, mergePrivate,
  REPLY_WINDOW_DAYS, replyTime, replyTimeText, requestRow, requestSummary, scoreSteps, agreedToBeShown, stageOf, unreadFromPeople, upcomingSessions, verificationScore,
} from "../advisorModel"
import { makePrivate, privateRef } from "../advisorPrivate"
import OptIn from "../OptIn"
import { ADVISOR_SME_COLLECTION } from "../AdvisorRequests/requestActions"
import { MessageDialog, StepDialog } from "../AdvisorRequests/dialogs"

const REQUESTS_ROUTE = "/advisor-dashboard"
const PROFILE_ROUTE = "/advisor-profile"
const CLIENTS_ROUTE = "/advisor-cohorts"
const CALENDAR_ROUTE = "/advisor-calendar"
const MESSAGES_ROUTE = "/advisor-messages"
const ANSWER_WITHIN_DAYS = 5
const SHOW_FIRST = 5

const STAGE_COLOURS = { new: BRAND.birch, intro: ACCENTS.petrol, proposal: ACCENTS.violet, engaged: STATUS.good, closed: INK.muted }
const card = { ...ui.card, padding: 20, minWidth: 0 }
const h2 = { ...TYPE.h3, margin: 0, color: INK.ink }
const small = { fontSize: 14, color: INK.body }
const chip = (bg = ROLE.tagBg, fg = INK.ink) => ({ display: "inline-flex", alignItems: "center", gap: 6, background: bg, color: fg, borderRadius: RADIUS.pill, padding: "3px 10px", fontSize: 12, fontWeight: 500, lineHeight: 1.4, whiteSpace: "nowrap" })
const initials = (name) => String(name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?"
const asDate = (d) => (d instanceof Date ? d : new Date(d))
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

function ScoreRing({ score, size = 64 }) {
  const stroke = 7
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(100, score))
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Verification score ${v} out of 100`} style={{ flex: "none" }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={INK.line} strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={v >= VERIFIED_AT ? STATUS.good : ACCENTS.teal} strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={`${(v / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" style={{ fontSize: size / 3.4, fontWeight: 700, fill: INK.ink, fontFamily: "Inter, sans-serif" }}>{v}</text>
    </svg>
  )
}

function Tile({ label, value, unit, note, dark, to, children }) {
  return (
    <Link to={to} style={{ ...card, display: "block", textDecoration: "none", background: dark ? BRAND.birch : INK.card, borderColor: dark ? BRAND.birch : INK.line, color: dark ? "#fff" : INK.ink }}>
      <span style={{ display: "block", fontSize: 13, color: dark ? BRAND.heatheredGrey : INK.muted }}>{label}</span>
      <span style={{ display: "block", fontSize: 34, fontWeight: 700, lineHeight: 1.2, marginTop: 4 }}>{value}{unit && <span style={{ fontSize: 17 }}> {unit}</span>}</span>
      {children}
      <span style={{ display: "block", fontSize: 13, marginTop: 6, color: dark ? BRAND.merino : INK.muted }}>{note}</span>
    </Link>
  )
}

/** One thing that needs the advisor, with what to do about it. */
function Todo({ icon, tint, ink, title, tag, tagStyle, text, children }) {
  return (
    <li className="ah-todo" style={{ border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, padding: 14 }}>
      <span aria-hidden="true" style={{ width: 44, height: 44, borderRadius: RADIUS.card, background: tint, color: ink, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, flex: "none" }}>{icon}</span>
      <div style={{ flex: "1 1 200px", minWidth: 0 }}>
        <div style={{ display: "flex", gap: "4px 8px", alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ fontWeight: 600, color: INK.ink, overflowWrap: "anywhere" }}>{title}</span>
          {tag && <span style={tagStyle || chip()}>{tag}</span>}
        </div>
        <div style={{ ...small, marginTop: 4, overflowWrap: "anywhere" }}>{text}</div>
      </div>
      <div className="ah-acts">{children}</div>
    </li>
  )
}

/** "Taking clients": what SMEs/NGOs see, and how many clients the advisor can take at once. */
function Availability({ uid, value, clients, onChange }) {
  const [error, setError] = useState("")
  const save = async (next) => {
    const before = value
    onChange(next); setError("")
    try {
      await updateDoc(doc(db, "advisorProfiles", uid), { availability: { ...next, updatedAt: new Date().toISOString() } })
    } catch (e) {
      console.error("Availability not saved:", e)
      onChange(before)
      setError("That didn't save. Check your connection and try again.")
    }
  }
  const { taking, places } = value
  const open = places ? Math.max(0, places - clients) : null
  return (
    <section aria-label="Taking clients" style={{ ...card, display: "flex", alignItems: "center", gap: 16 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <h2 id="taking" style={{ ...h2, fontSize: 17 }}>{taking ? "Taking clients" : "Not taking clients"}</h2>
        {taking ? (
          <>
            {places && places <= 12 && (
              <div role="img" aria-label={`${Math.min(clients, places)} of ${places} places filled`} style={{ display: "flex", gap: 4, margin: "8px 0 10px", maxWidth: 320 }}>
                {Array.from({ length: places }, (_, i) => <span key={i} style={{ flex: 1, height: 8, borderRadius: 3, background: i < clients ? ACCENTS.violet : INK.line }} />)}
              </div>
            )}
            <div style={{ ...small, display: "flex", flexWrap: "wrap", gap: "4px 8px", alignItems: "center" }}>
              {places ? <span>{open ? `${open} of ${plural(places, "place")} open` : `All ${places} places filled. Switch off to stop new requests.`}</span> : <span>How many clients can you take at once?</span>}
              <select aria-label="How many clients you can take at once" value={places || ""} onChange={(e) => save({ taking, places: Number(e.target.value) || null })}
                style={{ ...ui.field, width: "auto", minHeight: 44, padding: "6px 10px", fontSize: 14 }}>
                <option value="">Not set</option>
                {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{plural(n, "place")}</option>)}
              </select>
            </div>
          </>
        ) : <p style={{ ...small, margin: "6px 0 0" }}>SMEs/NGOs see "Fully booked" and can't send new requests. Your current clients and requests aren't affected.</p>}
        {error && <p role="alert" style={{ margin: "6px 0 0", fontSize: 13, color: STATUS.bad }}>{error}</p>}
      </div>
      <button type="button" role="switch" aria-checked={taking} aria-label="Taking clients" onClick={() => save({ taking: !taking, places })}
        style={{ width: 52, height: 44, padding: 0, border: 0, background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", flex: "none" }}>
        <span style={{ width: 52, height: 30, borderRadius: RADIUS.pill, background: taking ? STATUS.good : INK.muted, display: "flex", alignItems: "center", justifyContent: taking ? "flex-end" : "flex-start", padding: 3, boxSizing: "border-box" }}>
          <span style={{ width: 24, height: 24, borderRadius: "50%", background: "#fff" }} />
        </span>
      </button>
    </section>
  )
}

/** For an advisor with no requests yet and under 80: the way to the badge, in four steps. */
function GetVerified({ v }) {
  const part = (id) => v.parts.find((p) => p.id === id)
  const profile = part("profile"), docs = part("documents"), q = part("questionnaire"), refs = part("references")
  const steps = [
    { id: "profile", title: "Tell us about you", text: `${profile.points} of 25 points · your work, who you help and how to reach you`, done: profile.points >= 25, act: "Continue" },
    { id: "docs", title: "Upload your ID, CV and certificate", text: `${docs.points} of 30 points · private to you and BIG`, done: docs.points >= 30, act: "Upload" },
    { id: "q", title: "Answer five short sections", text: `${q.points} of 25 points · how you work, ethics and fees`, done: q.points >= 25, act: q.points ? "Continue" : "Start" },
    { id: "refs", title: "Add two references", text: refs.refs >= 2 ? "Added. 10 points once BIG confirms them" : "10 points once BIG confirms them", done: refs.refs >= 2, act: "Add" },
  ]
  const first = steps.find((s) => !s.done)
  return (
    <section aria-labelledby="verify" style={card}>
      <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 16 }}>
        <ScoreRing score={v.score} size={72} />
        <div>
          <h2 id="verify" style={h2}>Get Verified, get found</h2>
          <p style={{ ...small, margin: "4px 0 0" }}>{plural(v.toVerified, "more point")} and BIG reviews your profile.</p>
        </div>
      </div>
      <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 10 }}>
        {steps.map((s, i) => (
          <li key={s.id} style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, padding: 14 }}>
            {s.done ? <CheckCircle2 size={30} color={STATUS.good} aria-label="Done" /> : <span aria-hidden="true" style={{ width: 30, height: 30, borderRadius: "50%", border: `2px solid ${BRAND.heatheredGrey}`, boxSizing: "border-box", display: "grid", placeItems: "center", fontWeight: 700, fontSize: 14 }}>{i + 1}</span>}
            <div style={{ flex: "1 1 200px", minWidth: 0 }}><div style={{ fontWeight: 600, color: INK.ink }}>{s.title}</div><div style={small}>{s.text}</div></div>
            {!s.done && <Link to={PROFILE_ROUTE} aria-label={`${s.act}: ${s.title}`} style={{ ...(s === first ? ui.primary : ui.button), minHeight: 44, textDecoration: "none" }}>{s.act}</Link>}
          </li>
        ))}
      </ol>
    </section>
  )
}

function RequestOutline() {
  const line = (w, h = 8, bg = INK.line) => <span style={{ display: "block", height: h, width: w, borderRadius: 4, background: bg }} />
  return (
    <section aria-labelledby="outline" style={{ ...card, background: INK.warm, borderColor: INK.warm }}>
      <h2 id="outline" style={h2}>How a request looks</h2>
      <p style={{ ...small, margin: "6px 0 14px" }}>No requests yet. When an SME/NGO asks for you, it shows here.</p>
      <div role="img" aria-label="Outline of a request" style={{ border: `2px dashed ${BRAND.heatheredGrey}`, borderRadius: RADIUS.card, padding: 16, display: "grid", gap: 12 }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}><span style={{ width: 44, height: 44, borderRadius: RADIUS.card, background: INK.line, flex: "none" }} /><span style={{ flex: 1, display: "grid", gap: 8 }}>{line("60%", 10, BRAND.heatheredGrey)}{line("90%")}</span></div>
        <div style={{ display: "flex", gap: 8 }}>{line("50%", 34, BRAND.heatheredGrey)}{line("50%", 34)}</div>
      </div>
    </section>
  )
}

export default function AdvisorHome() {
  const [uid, setUid] = useState(null)
  const [profile, setProfile] = useState(undefined)
  const [userDoc, setUserDoc] = useState({})
  const [rows, setRows] = useState([])
  const [meetings, setMeetings] = useState([])
  const [messages, setMessages] = useState([])
  const [loadError, setLoadError] = useState("")
  const [dialog, setDialog] = useState(null)
  const [notice, setNotice] = useState("")
  const [showAll, setShowAll] = useState(false)
  const cal = useSharedCalendar()

  useEffect(() => onAuthStateChanged(auth, (u) => setUid(u ? u.uid : null)), [])

  useEffect(() => {
    if (!uid) return
    let live = true
    Promise.allSettled([
      getDoc(doc(db, "advisorProfiles", uid)),
      getDoc(doc(db, "users", uid)),
      getDocs(query(collection(db, ADVISOR_SME_COLLECTION), where("advisorId", "==", uid))),
      getDoc(privateRef(uid)),
      getDocs(query(collection(db, "smeCalendarEvents"), where("advisorId", "==", uid))),
      getDocs(query(collection(db, "messages"), where("to", "==", uid), where("read", "==", false))),
    ]).then(([p, u, a, pv, m, msg]) => {
      if (!live) return
      const base = p.status === "fulfilled" && p.value.exists() ? p.value.data() : {}
      makePrivate(uid, base).catch(() => {})
      setProfile(mergePrivate(base, pv.status === "fulfilled" && pv.value.exists() ? pv.value.data() : {}))
      setUserDoc(u.status === "fulfilled" && u.value.exists() ? u.value.data() : {})
      if (a.status === "fulfilled") setRows(a.value.docs.map((d) => ({ ...requestRow(d.id, d.data()), statusHistory: d.data().statusHistory })).filter((r) => r.smeId))
      else setLoadError("Your requests couldn't be loaded just now. Refresh the page to try again.")
      if (m.status === "fulfilled") setMeetings(m.value.docs.map((d) => ({ id: d.id, ...d.data() })))
      if (msg.status === "fulfilled") setMessages(msg.value.docs.map((d) => ({ id: d.id, ...d.data() })))
    })
    return () => { live = false }
  }, [uid])

  const summary = useMemo(() => requestSummary(rows), [rows])
  const v = useMemo(() => verificationScore(profile || {}, rows), [profile, rows])
  const reply = useMemo(() => replyTime(rows), [rows])

  if (profile === undefined) return <main style={{ padding: 32, color: INK.muted, fontFamily: "Inter, sans-serif" }} role="status">Loading your dashboard…</main>

  const name = advisorName(profile, userDoc, "")
  const availability = availabilityOf(profile)
  const isNew = !loadError && rows.length === 0 && v.score < VERIFIED_AT
  const step = scoreSteps(v)[0]

  const today = new Date(new Date().toDateString())
  const weekAhead = new Date(today.getTime() + 7 * 86400000)
  const booked = upcomingSessions(meetings)
  const others = [...cal.events, ...cal.external].filter((e) => e.date && !e.sample && asDate(e.date) >= today && !booked.some((b) => b.id === e.id))
    .map((e) => ({ id: e.id, title: e.title, who: "", when: asDate(e.date), time: e.time || "" }))
  const upcoming = [...booked, ...others].sort((a, b) => a.when - b.when)
  const thisWeek = upcoming.filter((e) => e.when < weekAhead)

  const proposals = rows.filter((r) => stageOf(r.status) === "proposal")
  const toConfirm = proposals.filter((r) => r.smeConfirmedAt && !r.advisorConfirmedAt)
  const waitingForThem = proposals.filter((r) => r.advisorConfirmedAt && !r.smeConfirmedAt)
  const unread = unreadFromPeople(messages, { me: uid, skip: toConfirm.map((r) => r.smeUserId) })
  const acceptStep = STAGE_STEPS.new[0]
  const confirmStep = STAGE_STEPS.proposal.find((s) => s.id === "confirm")
  const act = { ...ui.button, minHeight: 44, textDecoration: "none" }
  const main = { ...ui.primary, minHeight: 44, textDecoration: "none" }

  // Expired documents first, then what others are waiting for, then the rest.
  const docCards = documentAlerts(profile).map((a) => ({ first: a.level === "expired", node: (
    <Todo key={`doc-${a.docId}`} icon={<AlertTriangle size={20} />} tint={a.level === "expired" ? STATUS.badSoft : STATUS.warnSoft} ink={a.level === "expired" ? STATUS.bad : STATUS.warn}
      title={a.label} tag={a.text} tagStyle={{ ...chip(a.level === "expired" ? STATUS.badSoft : STATUS.warnSoft, a.level === "expired" ? STATUS.bad : STATUS.warn), whiteSpace: "normal" }}
      text={a.level === "stale" ? "A fresh letter keeps your references current." : "Upload the renewed one to keep your score."}>
      <Link to={PROFILE_ROUTE} style={act}>Upload</Link>
    </Todo>) }))
  const todos = [
    ...docCards.filter((d) => d.first).map((d) => d.node),
    ...toConfirm.map((r) => (
      <Todo key={`c-${r.id}`} icon={<Handshake size={20} />} tint={STATUS.goodSoft} ink={STATUS.good} title={`${r.name} has confirmed`} text="Confirm on your side and the work starts.">
        <button type="button" onClick={() => setDialog({ kind: "step", row: r, step: confirmStep })} style={main}>Confirm the work</button>
      </Todo>)),
    ...summary.waiting.map((r) => {
      const age = daysSince(r.createdAt)
      const left = age === null ? null : ANSWER_WITHIN_DAYS - age
      return (
        <Todo key={`r-${r.id}`} icon={initials(r.name)} tint={STATUS.infoSoft} ink={ACCENTS.petrol} title={r.name}
          tag={left === null ? "" : left > 0 ? `${plural(left, "day")} to answer` : "Answer today"} tagStyle={left !== null && left <= 2 ? chip(STATUS.warnSoft, STATUS.warn) : chip()}
          text={[r.support, r.startWhen, r.sector, r.location].filter(Boolean).join(" · ") || "Open the request to see more about them"}>
          <button type="button" onClick={() => setDialog({ kind: "step", row: r, step: acceptStep })} style={main}>Accept</button>
          <Link to={REQUESTS_ROUTE} aria-label={`View the request from ${r.name}`} style={act}>View</Link>
        </Todo>)
    }),
    ...unread.map((m) => (
      <Todo key={`m-${m.from}`} icon={<MessageSquare size={20} />} tint={STATUS.infoSoft} ink={ACCENTS.petrol} title={m.name} tag={m.count === 1 ? "New message" : `${m.count} new messages`} tagStyle={chip(STATUS.infoSoft, ACCENTS.petrol)}
        text={String(m.text).slice(0, 120)}>
        <Link to={`${MESSAGES_ROUTE}?with=${encodeURIComponent(m.from)}`} aria-label={`Read and reply to ${m.name}`} style={act}>Reply</Link>
      </Todo>)),
    ...docCards.filter((d) => !d.first).map((d) => d.node),
    ...waitingForThem.map((r) => (
      <Todo key={`w-${r.id}`} icon={<Hourglass size={20} />} tint={ROLE.tagBg} ink={ACCENTS.violet} title={r.name} tag="Waiting for them" text="You confirmed the work. It starts once they confirm too.">
        <button type="button" onClick={() => setDialog({ kind: "remind", row: r })} style={act}>Remind</button>
      </Todo>)),
  ]
  const shown = showAll ? todos : todos.slice(0, SHOW_FIRST)

  const standing = v.approval === "approved" ? "Verified by BIG" : v.approval === "pending" ? "Waiting for BIG to approve you" : v.approval === "renewal" ? "Badge on hold" : v.approval === "rejected" ? "Not approved yet" : `${plural(v.toVerified, "point")} to Verified`
  const replyText = reply && replyTimeText(reply.days)
  const maxStage = Math.max(1, ...ADVISOR_STAGES.map((s) => summary.counts[s.id]))
  const oldest = summary.waiting[0] && daysSince(summary.waiting[0].createdAt)
  const left = oldest === null || oldest === undefined ? null : ANSWER_WITHIN_DAYS - oldest

  return (
    <main className="big-kit" style={{ background: INK.canvas, minHeight: "calc(100vh - 72px)", padding: "24px clamp(12px, 3vw, 32px)", fontFamily: "Inter, sans-serif", boxSizing: "border-box" }}>
      <style>{KIT_CSS}{`
        .ah-two{display:grid;gap:16px;grid-template-columns:repeat(2,minmax(0,1fr));margin-bottom:16px}
        .ah-tiles{display:grid;gap:16px;grid-template-columns:repeat(4,minmax(0,1fr))}
        .ah-grid{display:grid;gap:20px;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);margin-top:20px;align-items:start}
        .ah-todo{display:flex;flex-wrap:wrap;gap:14px;align-items:center}.ah-acts{display:flex;gap:8px}
        @media(max-width:1000px){.ah-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}.ah-grid{grid-template-columns:1fr}}
        @media(max-width:820px){.ah-two{grid-template-columns:1fr}}
        @media(max-width:560px){.ah-tiles{gap:10px}.ah-tiles>a{padding:14px!important}.ah-acts{width:100%}.ah-acts>*{flex:1;justify-content:center}}
      `}</style>

      <header style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 13, color: INK.muted }}>{new Date().toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div>
        <h1 style={{ ...TYPE.h1, margin: "4px 0 0", color: INK.ink }}>{isNew ? "Welcome" : greeting()}{name ? `, ${firstName(name)}` : ""}</h1>
      </header>

      {loadError && <p role="alert" style={{ ...card, background: STATUS.warnSoft, borderColor: STATUS.warnSoft, color: INK.ink, margin: "0 0 16px" }}>{loadError}</p>}
      {notice && (
        <p role="status" style={{ ...card, padding: "8px 16px", background: STATUS.goodSoft, borderColor: STATUS.goodSoft, color: INK.ink, margin: "0 0 16px", display: "flex", gap: 8, alignItems: "center" }}>
          <CheckCircle2 size={16} color={STATUS.good} aria-hidden="true" /><span style={{ flex: 1 }}>{notice}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setNotice("")} style={{ ...ui.quiet, minWidth: 44, minHeight: 44, justifyContent: "center" }}><X size={16} aria-hidden="true" /></button>
        </p>
      )}

      {uid && !agreedToBeShown(profile) && (
        <OptIn uid={uid} profile={profile} onDone={(declaration) => {
          setProfile((p) => ({ ...p, formData: { ...(p.formData || {}), declarationConsent: declaration } }))
          setNotice("Thank you. SMEs/NGOs can now find you and send you requests.")
        }} />
      )}

      {isNew ? (
        <div className="ah-grid"><GetVerified v={v} /><RequestOutline /></div>
      ) : (
        <>
          <div className="ah-two">
            <section aria-label="Your standing" style={{ ...card, display: "flex", alignItems: "center", gap: 16 }}>
              <ScoreRing score={v.score} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <h2 style={{ ...h2, fontSize: 17, display: "flex", gap: 8, alignItems: "center" }}>{standing}{v.verified && <ShieldCheck size={18} color={STATUS.good} aria-hidden="true" />}</h2>
                <p style={{ ...small, margin: "2px 0 0" }}>{step ? `${step.pts} more points when ${step.waiting ? step.text : `you ${step.text}`}` : "Full marks. Nothing left to add."}</p>
              </div>
              <Link to={PROFILE_ROUTE} style={{ ...ui.quiet, minHeight: 44, whiteSpace: "nowrap" }}>My Profile</Link>
            </section>
            {uid && <Availability uid={uid} value={availability} clients={summary.clients} onChange={(next) => setProfile((p) => ({ ...p, availability: next }))} />}
          </div>

          <section aria-label="At a glance" className="ah-tiles">
            <Tile dark to={REQUESTS_ROUTE} label="Requests waiting" value={summary.counts.new} note={!summary.counts.new ? "Nothing waiting" : left === null ? `Answer within ${ANSWER_WITHIN_DAYS} days` : left > 0 ? `Answer in ${plural(left, "day")}` : "Answer today"} />
            <Tile to={REQUESTS_ROUTE} label="Your reply time" value={replyText ? replyText.value : "None yet"} unit={replyText && replyText.unit} note={reply ? `Average of ${plural(reply.count, "request")} in the last ${REPLY_WINDOW_DAYS} days. Goal: ${ANSWER_WITHIN_DAYS} days or less` : `Shows after your first reply. Counts the last ${REPLY_WINDOW_DAYS} days`}>
              {reply && <span aria-hidden="true" style={{ display: "block", height: 8, borderRadius: 4, background: INK.line, marginTop: 4 }}><span style={{ display: "block", height: 8, borderRadius: 4, width: `${Math.max(6, Math.min(100, 100 - (reply.days / ANSWER_WITHIN_DAYS) * 50))}%`, background: reply.days <= ANSWER_WITHIN_DAYS ? ACCENTS.teal : STATUS.warn }} /></span>}
            </Tile>
            <Tile to={CLIENTS_ROUTE} label="Active clients" value={summary.clients} note={summary.clients ? "Engaged with you now" : "Your clients show here"} />
            <Tile to={CALENDAR_ROUTE} label="Next 7 days" value={thisWeek.length} note={thisWeek.length ? [...new Set(thisWeek.map((e) => e.when.toLocaleDateString("en-ZA", { weekday: "long" })))].slice(0, 2).join(" and ") : "Nothing booked"} />
          </section>

          <div className="ah-grid">
            <section aria-labelledby="now" style={card}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginBottom: 14 }}>
                <h2 id="now" style={{ ...h2, flex: 1 }}>Needs you now</h2>
                {todos.length > 0 && <span style={{ fontSize: 14, color: INK.muted }}>{plural(todos.length, "thing")}</span>}
              </div>
              {todos.length ? <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 12 }}>{shown}</ul> : (
                <p style={{ ...small, margin: 0, display: "flex", gap: 8, alignItems: "center" }}><CheckCircle2 size={16} color={STATUS.good} aria-hidden="true" />{summary.total ? "You're up to date." : "No requests yet. SMEs/NGOs find you through your profile."}</p>
              )}
              {todos.length > SHOW_FIRST && <button type="button" onClick={() => setShowAll(!showAll)} style={{ ...ui.quiet, minHeight: 44, marginTop: 8 }}>{showAll ? "Show fewer" : `Show all ${todos.length}`}</button>}
            </section>

            <div style={{ display: "grid", gap: 20 }}>
              <section aria-labelledby="soon" style={card}>
                <h2 id="soon" style={{ ...h2, marginBottom: 12 }}>Coming up</h2>
                {upcoming.length ? (
                  <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 12 }}>
                    {upcoming.slice(0, 4).map((e) => (
                      <li key={e.id || `${e.title}-${e.when.toISOString()}`} style={{ display: "flex", gap: 12, alignItems: "center" }}>
                        <span style={{ width: 52, textAlign: "center", background: INK.warm, borderRadius: RADIUS.control, padding: "6px 0", flex: "none" }}>
                          <span style={{ display: "block", fontSize: 12, color: BRAND.oldCopper }}>{e.when.toLocaleDateString("en-ZA", { weekday: "short" })}</span>
                          <span style={{ display: "block", fontWeight: 700, color: INK.ink }}>{e.when.getDate()}</span>
                        </span>
                        <span style={{ ...small, minWidth: 0, overflowWrap: "anywhere" }}><b style={{ color: INK.ink }}>{e.title}</b><br />{[e.when.toLocaleDateString("en-ZA", { day: "numeric", month: "short" }), e.time, e.who].filter(Boolean).join(" · ")}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p style={{ ...small, margin: 0 }}>Nothing booked. Intro calls and sessions you agree show here.</p>}
                <Link to={CALENDAR_ROUTE} style={{ ...ui.quiet, minHeight: 44, marginTop: 8 }}>Open My Calendar <ArrowRight size={14} aria-hidden="true" /></Link>
              </section>

              <section aria-labelledby="stages" style={{ ...card, background: INK.warm, borderColor: INK.warm }}>
                <h2 id="stages" style={{ ...h2, marginBottom: 12 }}>Your requests</h2>
                <ul aria-label="Requests by stage" style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8 }}>
                  {ADVISOR_STAGES.map((s) => (
                    <li key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, color: INK.body }}>
                      <span style={{ width: 76 }}>{s.label}</span>
                      <span aria-hidden="true" style={{ flex: 1, height: 10, borderRadius: 4, background: INK.line }}><span style={{ display: "block", height: 10, borderRadius: 4, width: `${(summary.counts[s.id] / maxStage) * 100}%`, background: STAGE_COLOURS[s.id] }} /></span>
                      <b style={{ color: INK.ink, minWidth: 14, textAlign: "right" }}>{summary.counts[s.id]}</b>
                    </li>
                  ))}
                </ul>
                <Link to={REQUESTS_ROUTE} style={{ ...ui.quiet, minHeight: 44, marginTop: 8 }}>Open My Requests <ArrowRight size={14} aria-hidden="true" /></Link>
              </section>
            </div>
          </div>
        </>
      )}

      {dialog?.kind === "step" && <StepDialog row={dialog.row} step={dialog.step} onClose={() => setDialog(null)} onDone={(status, done = {}) => {
        const { row, step: s } = dialog
        setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, status, firstRespondedAt: r.firstRespondedAt || new Date(), ...(s.id === "confirm" && { advisorConfirmedAt: new Date() }) } : r)))
        setDialog(null)
        setNotice(s.id !== "confirm" ? `${row.name}: accepted and your message sent.` : done.engaged ? `You and ${row.name} have both confirmed. They're now in My Clients.` : `You've confirmed. The work starts once ${row.name} confirms too.`)
      }} />}
      {dialog?.kind === "remind" && <MessageDialog row={dialog.row} subject="A reminder to confirm the work" linkTo="/requests/advisors?tab=matches"
        initial={"Hello, I've confirmed the work on my side. When you're ready, please confirm on yours so we can start: open Advisors & Board Members, find my name and choose Confirm the work."}
        onClose={() => setDialog(null)} onSent={() => { setNotice(`Reminder sent to ${dialog.row.name}.`); setDialog(null) }} />}
    </main>
  )
}

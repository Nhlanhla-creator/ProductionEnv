/**
 * Advisor Home (advisor round, 21 Dec 2026; prototype approved by the product owner the same day).
 * One glance at what needs the advisor now: requests waiting, work in progress, clients, what's coming up,
 * and how complete the profile is. Real numbers only: nothing is shown that isn't on file.
 */
import React, { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { onAuthStateChanged } from "firebase/auth"
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore"
import { AlertTriangle, ArrowRight, CalendarDays, CheckCircle2, Circle, Inbox, Users, Workflow } from "lucide-react"
import { auth, db } from "../../firebaseConfig"
import { ACCENTS, BRAND, INK, KIT_CSS, RADIUS, ROLE, STATUS, TYPE, ui } from "../../design/kit"
import { useSharedCalendar } from "../../calendar/calendarStore"
import { ADVISOR_STAGES, advisorName, daysSince, documentAlerts, firstName, greeting, mergePrivate, profileStrength, requestSummary, stageOf } from "../advisorModel"
import { makePrivate, privateRef } from "../advisorPrivate"

// The advisor's view of each match (same collection as My Requests and My Clients).
const ADVISOR_SME_COLLECTION = "AdvisorApplications"
const REQUESTS_ROUTE = "/advisor-dashboard"
const PROFILE_ROUTE = "/advisor-profile"
const ANSWER_WITHIN_DAYS = 5

const STAGE_COLOURS = { new: BRAND.birch, intro: ACCENTS.petrol, proposal: ACCENTS.violet, engaged: STATUS.good, closed: INK.muted }
const card = { ...ui.card, padding: 20, minWidth: 0 }
const h2 = { ...TYPE.h3, margin: 0, color: INK.ink }
const chip = (bg = ROLE.tagBg, fg = INK.ink) => ({ display: "inline-flex", alignItems: "center", gap: 6, background: bg, color: fg, borderRadius: RADIUS.pill, padding: "3px 10px", fontSize: 12, fontWeight: 500, lineHeight: 1.4, whiteSpace: "nowrap" })
const initials = (name) => String(name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?"
const ymd = (d) => (d instanceof Date ? d : new Date(d))

function Ring({ value, size = 88, stroke = 10, colour = ACCENTS.teal, label }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(100, Number(value) || 0))
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label}: ${v}%`} style={{ flex: "none" }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={INK.line} strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colour} strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={`${(v / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" style={{ fontSize: size / 4.2, fontWeight: 700, fill: INK.ink, fontFamily: "Inter, sans-serif" }}>{v}%</text>
    </svg>
  )
}

function Tile({ icon, label, value, note, dark, children }) {
  return (
    <div style={{ ...card, background: dark ? BRAND.birch : INK.card, borderColor: dark ? BRAND.birch : INK.line, color: dark ? "#fff" : INK.ink }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: dark ? BRAND.heatheredGrey : INK.muted }}>{icon}{label}</div>
      <div style={{ fontSize: 36, fontWeight: 700, lineHeight: 1.15, marginTop: 4 }}>{value}</div>
      {note && <div style={{ fontSize: 13, color: dark ? BRAND.merino : INK.muted }}>{note}</div>}
      {children}
    </div>
  )
}

export default function AdvisorHome() {
  const [uid, setUid] = useState(null)
  const [profile, setProfile] = useState(undefined)
  const [userDoc, setUserDoc] = useState({})
  const [rows, setRows] = useState([])
  const [loadError, setLoadError] = useState("")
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
    ]).then(([p, u, a, pv]) => {
      if (!live) return
      const base = p.status === "fulfilled" && p.value.exists() ? p.value.data() : {}
      makePrivate(uid, base).catch(() => {})
      setProfile(mergePrivate(base, pv.status === "fulfilled" && pv.value.exists() ? pv.value.data() : {}))
      setUserDoc(u.status === "fulfilled" && u.value.exists() ? u.value.data() : {})
      if (a.status === "fulfilled") {
        setRows(a.value.docs.map((d) => {
          const x = d.data()
          return { id: d.id, smeId: x.smeId, name: x.smeName || "An SME/NGO", sector: x.smeSector, location: x.smeLocation, stage: x.smeStage, support: x.smeSupport, status: x.status, createdAt: x.createdAt, advisorConfirmedAt: x.advisorConfirmedAt || null, smeConfirmedAt: x.smeConfirmedAt || null }
        }))
      } else {
        setLoadError("Your requests couldn't be loaded just now. Open My Requests to try again.")
      }
    })
    return () => { live = false }
  }, [uid])

  const name = advisorName(profile || {}, userDoc, "")
  const strength = useMemo(() => profileStrength(profile || {}), [profile])
  const summary = useMemo(() => requestSummary(rows), [rows])
  const toConfirm = useMemo(() => rows.filter((r) => stageOf(r.status) === "proposal" && r.smeConfirmedAt && !r.advisorConfirmedAt), [rows])

  const today = new Date(new Date().toDateString())
  const weekAhead = new Date(today.getTime() + 7 * 86400000)
  const upcoming = [...cal.events, ...cal.external]
    .filter((e) => e.date && ymd(e.date) >= today)
    .sort((a, b) => ymd(a.date) - ymd(b.date))
  const thisWeek = upcoming.filter((e) => ymd(e.date) < weekAhead)

  if (profile === undefined) return <main style={{ padding: 32, color: INK.muted, fontFamily: "Inter, sans-serif" }} role="status">Loading your dashboard…</main>

  const next = strength.missing.slice(0, 3)
  const waiting = summary.waiting.slice(0, 3)
  // Documents that are expired or close to expiry come first in "Needs you now" (agreed 22 Dec).
  const docAlerts = documentAlerts(profile || {})
  const maxStage = Math.max(1, ...ADVISOR_STAGES.map((s) => summary.counts[s.id]))

  return (
    <main className="big-kit" style={{ background: INK.canvas, minHeight: "100%", padding: "24px clamp(12px, 3vw, 32px)", fontFamily: "Inter, sans-serif", boxSizing: "border-box" }}>
      <style>{KIT_CSS}{`.ah-tiles{display:grid;gap:16px;grid-template-columns:repeat(4,minmax(0,1fr))}.ah-grid{display:grid;gap:20px;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);margin-top:20px}@media(max-width:1000px){.ah-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}.ah-grid{grid-template-columns:1fr}}@media(max-width:480px){.ah-tiles{gap:10px}}`}</style>

      <header style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13, color: INK.muted }}>{new Date().toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div>
          <h1 style={{ ...TYPE.h1, margin: "4px 0 0", color: INK.ink }}>{greeting()}{name ? `, ${firstName(name)}` : ""}</h1>
        </div>
        <Link to={PROFILE_ROUTE} style={{ ...ui.button, borderRadius: RADIUS.pill, padding: "6px 16px 6px 6px", minHeight: 44 }}>
          <Ring value={strength.percent} size={36} stroke={5} label="Profile strength" colour={strength.percent >= 80 ? STATUS.good : ACCENTS.teal} />
          <span style={{ fontWeight: 500 }}>Profile {strength.percent}% complete{strength.missing.length ? ` · ${strength.missing.length} to do` : ""}</span>
        </Link>
      </header>

      {loadError && <p role="alert" style={{ ...card, background: STATUS.warnSoft, borderColor: STATUS.warnSoft, color: INK.ink, margin: "0 0 16px" }}>{loadError}</p>}

      <section aria-label="At a glance" className="ah-tiles">
        <Tile dark icon={<Inbox size={16} aria-hidden="true" />} label="Requests waiting" value={summary.counts.new}
          note={summary.counts.new ? `Answer within ${ANSWER_WITHIN_DAYS} days` : "Nothing waiting"} />
        <Tile icon={<Workflow size={16} aria-hidden="true" />} label="In progress" value={summary.inProgress} note="Intro calls and proposals" />
        <Tile icon={<Users size={16} aria-hidden="true" />} label="Active clients" value={summary.clients} note={summary.clients ? "Engaged with you now" : "Your clients show here"} />
        <Tile icon={<CalendarDays size={16} aria-hidden="true" />} label="Coming up this week" value={thisWeek.length} note="Meetings and dates" />
      </section>

      <section aria-labelledby="stages" style={{ ...card, marginTop: 20 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
          <h2 id="stages" style={{ ...h2, flex: 1 }}>Your requests by stage</h2>
          <Link to={REQUESTS_ROUTE} style={ui.quiet}>Open My Requests <ArrowRight size={14} aria-hidden="true" /></Link>
        </div>
        <ol aria-label="Requests by stage" style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 10 }}>
          {ADVISOR_STAGES.map((s, i) => {
            const n = summary.counts[s.id]
            return (
              <li key={s.id} style={{ borderRadius: RADIUS.control, padding: 12, background: INK.warm }}>
                <div style={{ fontSize: 12, color: INK.muted }}>{i + 1} · {s.label}</div>
                <div style={{ fontSize: 26, fontWeight: 700, color: INK.ink }}>{n}</div>
                <div aria-hidden="true" style={{ height: 6, borderRadius: 3, background: INK.line }}>
                  <div style={{ width: `${(n / maxStage) * 100}%`, height: 6, borderRadius: 3, background: STAGE_COLOURS[s.id] }} />
                </div>
              </li>
            )
          })}
        </ol>
      </section>

      <div className="ah-grid">
        <section aria-labelledby="now" style={card}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
            <h2 id="now" style={{ ...h2, flex: 1 }}>Needs you now</h2>
            {summary.counts.new > waiting.length && <Link to={REQUESTS_ROUTE} style={ui.quiet}>All {summary.counts.new} requests <ArrowRight size={14} aria-hidden="true" /></Link>}
          </div>
          {docAlerts.length > 0 && (
            <ul style={{ listStyle: "none", padding: 0, margin: "0 0 12px", display: "grid", gap: 12 }}>
              {docAlerts.map((a) => (
                <li key={a.docId} style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", border: `1px solid ${a.level === "expired" ? STATUS.bad : STATUS.warn}`, background: a.level === "expired" ? STATUS.badSoft : STATUS.warnSoft, borderRadius: RADIUS.card, padding: 14 }}>
                  <AlertTriangle size={20} color={a.level === "expired" ? STATUS.bad : STATUS.warn} aria-hidden="true" />
                  <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                    <div style={{ fontWeight: 600, color: INK.ink }}>{a.label}</div>
                    <div style={{ fontSize: 14, color: INK.body, marginTop: 2 }}>{a.text}</div>
                  </div>
                  <Link to="/advisor-profile" style={{ ...ui.primary, minHeight: 44 }}>Upload renewed</Link>
                </li>
              ))}
            </ul>
          )}
          {toConfirm.length > 0 && (
            <ul style={{ listStyle: "none", padding: 0, margin: "0 0 12px", display: "grid", gap: 12 }}>
              {toConfirm.map((r) => (
                <li key={r.id} style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", border: `1px solid ${STATUS.good}`, background: STATUS.goodSoft, borderRadius: RADIUS.card, padding: 14 }}>
                  <CheckCircle2 size={20} color={STATUS.good} aria-hidden="true" />
                  <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                    <div style={{ fontWeight: 600, color: INK.ink, overflowWrap: "anywhere" }}>{r.name} has confirmed</div>
                    <div style={{ fontSize: 14, color: INK.body, marginTop: 2 }}>Confirm on your side and the work starts.</div>
                  </div>
                  <Link to={REQUESTS_ROUTE} style={{ ...ui.primary, minHeight: 44 }}>Confirm the work</Link>
                </li>
              ))}
            </ul>
          )}
          {waiting.length ? (
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 12 }}>
              {waiting.map((r) => {
                const age = daysSince(r.createdAt)
                const left = age === null ? null : ANSWER_WITHIN_DAYS - age
                return (
                  <li key={r.id} style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, padding: 14 }}>
                    <span aria-hidden="true" style={{ width: 44, height: 44, borderRadius: RADIUS.card, background: STATUS.infoSoft, color: ACCENTS.petrol, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, flex: "none" }}>{initials(r.name)}</span>
                    <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <span style={{ fontWeight: 600, color: INK.ink, overflowWrap: "anywhere" }}>{r.name}</span>
                        {left !== null && <span style={left <= 1 ? chip(STATUS.warnSoft, STATUS.warn) : chip()}>{left > 0 ? `${left} day${left === 1 ? "" : "s"} to answer` : "Answer today"}</span>}
                      </div>
                      <div style={{ fontSize: 14, color: INK.body, marginTop: 4 }}>{[r.support, r.sector, r.location].filter(Boolean).join(" · ") || "Open the request to see what they need"}</div>
                    </div>
                    <Link to={REQUESTS_ROUTE} style={{ ...ui.primary, minHeight: 44 }}>Review request</Link>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p style={{ margin: 0, fontSize: 14, color: INK.body, display: "flex", gap: 8, alignItems: "center" }}>
              <CheckCircle2 size={16} color={STATUS.good} aria-hidden="true" />
              {summary.total ? "You've answered every request." : "No requests yet. A complete profile helps SMEs/NGOs find you."}
            </p>
          )}
        </section>

        <div style={{ display: "grid", gap: 20, alignContent: "start" }}>
          <section aria-labelledby="soon" style={card}>
            <h2 id="soon" style={{ ...h2, marginBottom: 12 }}>Coming up</h2>
            {upcoming.length ? (
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 12 }}>
                {upcoming.slice(0, 4).map((e) => {
                  const d = ymd(e.date)
                  return (
                    <li key={e.id || `${e.title}-${d.toISOString()}`} style={{ display: "flex", gap: 12, alignItems: "center" }}>
                      <span style={{ width: 52, textAlign: "center", background: INK.warm, borderRadius: RADIUS.control, padding: "6px 0", flex: "none" }}>
                        <span style={{ display: "block", fontSize: 11, color: BRAND.oldCopper, textTransform: "uppercase" }}>{d.toLocaleDateString("en-ZA", { weekday: "short" })}</span>
                        <span style={{ display: "block", fontWeight: 700, color: INK.ink }}>{d.getDate()}</span>
                      </span>
                      <span style={{ fontSize: 14, color: INK.body, minWidth: 0, overflowWrap: "anywhere" }}><b style={{ color: INK.ink }}>{e.title}</b>{e.time ? ` · ${e.time}` : ""}</span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p style={{ margin: 0, fontSize: 14, color: INK.body }}>Nothing coming up. Intro calls and sessions you agree show here.</p>
            )}
            <Link to="/advisor-calendar" style={{ ...ui.quiet, marginTop: 12 }}>Open My Calendar <ArrowRight size={14} aria-hidden="true" /></Link>
          </section>

          <section aria-labelledby="strength" style={{ ...card, background: INK.warm, borderColor: INK.warm }}>
            <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
              <Ring value={strength.percent} label="Profile strength" colour={strength.percent >= 80 ? STATUS.good : ACCENTS.copper} />
              <div style={{ minWidth: 0 }}>
                <h2 id="strength" style={h2}>Your profile</h2>
                <p style={{ margin: "4px 0 0", fontSize: 14, color: INK.body }}>SMEs/NGOs choose advisors with complete, checked profiles.</p>
              </div>
            </div>
            {next.length > 0 ? (
              <ul style={{ listStyle: "none", padding: 0, margin: "16px 0 0", display: "grid", gap: 8 }}>
                {next.map((m) => (
                  <li key={m.id}>
                    <Link to={PROFILE_ROUTE} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, padding: "8px 12px", borderRadius: RADIUS.control, background: INK.card, color: INK.ink, textDecoration: "none", fontSize: 14 }}>
                      <Circle size={16} color={ACCENTS.copper} aria-hidden="true" /><span style={{ flex: 1 }}>{m.label}</span><ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p style={{ display: "flex", gap: 8, alignItems: "center", margin: "14px 0 0", color: STATUS.good, fontSize: 14 }}><CheckCircle2 size={16} aria-hidden="true" /> Everything SMEs/NGOs look for is on your profile.</p>
            )}
          </section>
        </div>
      </div>
    </main>
  )
}

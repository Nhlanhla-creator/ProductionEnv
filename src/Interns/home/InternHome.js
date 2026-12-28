/**
 * Intern Home (intern round, 21 Dec 2026). The intern's talent card (exactly what companies see), how strong the
 * profile is, the next steps, their applications and what's coming up. Visual first: the page reads at a glance.
 */
import React, { useEffect, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { onAuthStateChanged } from "firebase/auth"
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore"
import { ArrowRight, CalendarDays, CheckCircle2, Circle, Eye, EyeOff, GraduationCap, Languages, MapPin, Sparkles, Clock } from "lucide-react"
import { auth, db } from "../../firebaseConfig"
import { ACCENTS, BRAND, INK, KIT_CSS, RADIUS, ROLE, STATUS, TYPE, ui } from "../../design/kit"
import { buildSummary, DEFAULT_PREFS } from "../sharing/sharing"
import { applicationStatus, availableFrom, greeting, hostName, institutionName, profileStrength, shown, STAGES, stageLabel, stageOf, tidy } from "../internModel"
import { useInternCalendar } from "../internCalendar"
import { callLink } from "../../shared/calendar/meetingPlace"
import { JoinCall } from "../../shared/calendar/VideoCall"
import { saveCardScore } from "../sharing/VisibilityPanel"
import { trackLabel } from "../UniversalProfileIntern/PlacementPreferences"

const STAGE_COLOURS = [ACCENTS.slate, ACCENTS.petrol, ACCENTS.violet, ACCENTS.copper, ACCENTS.teal, STATUS.good, ACCENTS.olive]
const card = { ...ui.card, padding: 20, minWidth: 0 }
const h2 = { ...TYPE.h3, margin: 0, color: INK.ink }
const chip = (bg = ROLE.tagBg, fg = INK.ink) => ({ display: "inline-flex", alignItems: "center", gap: 6, background: bg, color: fg, borderRadius: RADIUS.pill, padding: "4px 10px", fontSize: 13, fontWeight: 500, lineHeight: 1.3 })

function Ring({ value, size = 96, stroke = 10, colour = ACCENTS.teal, label }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(100, Number(value) || 0))
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label}: ${v}%`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={INK.line} strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colour} strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={`${(v / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" style={{ fontSize: size / 4.2, fontWeight: 700, fill: INK.ink, fontFamily: "Inter, sans-serif" }}>{v}%</text>
    </svg>
  )
}

const initials = (name) => String(name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("")
const ymd = (d) => (d instanceof Date ? d : new Date(d))

/** The card a host or sponsor sees: no contact details, ID or documents, and only the name the intern chose. */
function TalentCard({ sum, photo, score, track, listed }) {
  const skills = sum.technicalSkills.slice(0, 6)
  const study = [sum.degree, sum.fieldOfStudy].filter(Boolean).join(", ")
  const where = sum.cities.length ? sum.cities.slice(0, 3).map(tidy).join(", ") : sum.provinces.map(tidy).join(", ")
  return (
    <section aria-labelledby="talent-card" style={{ ...card, padding: 0, overflow: "hidden" }}>
      <div style={{ background: BRAND.birch, color: "#fff", padding: "18px 20px", display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
        {photo
          ? <img src={photo} alt="" style={{ width: 72, height: 72, borderRadius: "50%", objectFit: "cover", border: "3px solid #fff" }} />
          : <span aria-hidden="true" style={{ width: 72, height: 72, borderRadius: "50%", background: BRAND.earth, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, fontWeight: 700 }}>{initials(sum.displayName)}</span>}
        <div style={{ flex: "1 1 180px", minWidth: 0 }}>
          <h2 id="talent-card" style={{ ...TYPE.h2, margin: 0, color: "#fff", overflowWrap: "anywhere" }}>{sum.displayName}</h2>
          <div style={{ fontSize: 14, opacity: 0.9, marginTop: 2 }}>{study || "Add your studies"}</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            {track && <span style={chip("rgba(255,255,255,0.16)", "#fff")}>{track}</span>}
            {sum.yearOfStudy && <span style={chip("rgba(255,255,255,0.16)", "#fff")}>{sum.yearOfStudy}</span>}
          </div>
        </div>
        <div style={{ textAlign: "center" }}>
          <div style={{ background: "#fff", borderRadius: "50%", padding: 4 }}><Ring value={score} size={78} stroke={8} colour={score >= 75 ? STATUS.good : score >= 50 ? STATUS.warn : STATUS.bad} label="BIG Intern Score" /></div>
          <div style={{ fontSize: 12, marginTop: 4, opacity: 0.9 }}>BIG Intern Score</div>
        </div>
      </div>
      <div style={{ padding: 20, display: "grid", gap: 14 }}>
        <Row icon={<GraduationCap size={16} />} label={/graduat|complet|alumn/i.test(sum.yearOfStudy) ? "Studied at" : "Studying at"}>{institutionName(sum.institution) || "Not added yet"}</Row>
        <Row icon={<MapPin size={16} />} label="Can work in">{where || "Not added yet"}{sum.locationFlexibility.length ? ` · ${sum.locationFlexibility.some((f) => /^all$/i.test(f)) ? "remote, hybrid or in person" : sum.locationFlexibility.join(", ")}` : ""}</Row>
        <Row icon={<Clock size={16} />} label="Available">{[availableFrom(sum.availabilityStart).replace(/^now$/, "Now"), sum.availableHours && `${sum.availableHours} hours a week`].filter(Boolean).join(", ") || "Not added yet"}</Row>
        <Row icon={<Languages size={16} />} label="Languages">{sum.languagesSpoken.map(tidy).join(", ") || "Not added yet"}</Row>
        <div>
          <div style={{ ...TYPE.meta, color: INK.muted, marginBottom: 6 }}>Top skills</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {skills.length ? skills.map((s, i) => <span key={s} style={chip(`${Object.values(ACCENTS)[i % 10]}1A`, INK.ink)}>{s}</span>) : <span style={{ fontSize: 14, color: INK.muted }}>Add at least 5 skills</span>}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, borderTop: `1px solid ${INK.line}`, paddingTop: 12, fontSize: 13, color: INK.muted, flexWrap: "wrap" }}>
          {listed ? <Eye size={16} color={STATUS.good} aria-hidden="true" /> : <EyeOff size={16} color={STATUS.warn} aria-hidden="true" />}
          <span style={{ flex: 1, minWidth: 180 }}>{listed ? "This is exactly what hosts and sponsors see. Your contact details and documents stay private until you apply." : "Hidden: hosts and sponsors can't find you. Turn this on in My Profile."}</span>
          <Link to="/intern-profile" style={ui.quiet}>Edit</Link>
        </div>
      </div>
    </section>
  )
}

function Row({ icon, label, children }) {
  return (
    <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
      <span aria-hidden="true" style={{ color: BRAND.oldCopper, marginTop: 2 }}>{icon}</span>
      <div style={{ minWidth: 0 }}>
        <div style={{ ...TYPE.meta, color: INK.muted }}>{label}</div>
        <div style={{ fontSize: 15, color: INK.ink, overflowWrap: "anywhere" }}>{children}</div>
      </div>
    </div>
  )
}

export default function InternHome() {
  const navigate = useNavigate()
  const [uid, setUid] = useState(null)
  const [profile, setProfile] = useState(undefined)
  const [summary, setSummary] = useState(null)
  const [score, setScore] = useState(0)
  const [apps, setApps] = useState([])
  const cal = useInternCalendar()

  useEffect(() => onAuthStateChanged(auth, (u) => setUid(u ? u.uid : null)), [])
  useEffect(() => {
    if (!uid) return
    let live = true
    const settle = (p) => p.then((x) => x, () => null)
    Promise.all([
      settle(getDoc(doc(db, "internProfiles", uid))),
      settle(getDoc(doc(db, "internSummaries", uid))),
      settle(getDoc(doc(db, "internEvaluations", uid))),
      settle(getDocs(query(collection(db, "internshipApplications"), where("applicantId", "==", uid)))),
    ]).then(([p, s, e, a]) => {
      if (!live) return
      const data = p?.exists() ? { id: p.id, ...p.data() } : null
      setProfile(data)
      setSummary(s?.exists() ? s.data() : null)
      const own = Number(e?.exists() && e.data()?.scores?.bigInternScore) || Number(data?.bigInternScore) || 0
      setScore(own)
      // Cards saved before 28 Dec 2026 lost their score; this puts it back, so companies see the same score.
      saveCardScore(uid, own)
      setApps(a ? a.docs.map((d) => ({ id: d.id, ...d.data() })) : [])
    })
    return () => { live = false }
  }, [uid])

  const fd = profile?.formData || {}
  const prefs = summary ? { listed: summary.listed !== false, showFullName: summary.showFullName === true } : DEFAULT_PREFS
  const sum = useMemo(() => buildSummary(uid || "", profile || {}, prefs), [uid, profile, prefs.listed, prefs.showFullName]) // eslint-disable-line react-hooks/exhaustive-deps
  const strength = profileStrength(fd)
  const firstName = (fd.personalOverview?.fullName || "").split(/\s+/)[0]
  const photo = (() => { const x = fd.requiredDocuments?.profilePhoto; const f = Array.isArray(x) ? x[0] : x; return typeof f === "string" ? f : f?.url || null })()
  const track = trackLabel(fd.placementPreferences?.track)

  const counts = STAGES.map((s) => ({ ...s, n: apps.filter((a) => stageOf(applicationStatus(a)) === s.id).length }))
  const active = apps.filter((a) => !["declined", "completed"].includes(stageOf(applicationStatus(a))))
  const latest = [...apps].sort((a, b) => String(b.updatedAt || b.appliedDate || "").localeCompare(String(a.updatedAt || a.appliedDate || ""))).slice(0, 3)

  const today = new Date(new Date().toDateString())
  const upcoming = [
    ...cal.saved,
    ...cal.external,
  ].filter((e) => e.date && ymd(e.date) >= today).sort((a, b) => ymd(a.date) - ymd(b.date)).slice(0, 4)

  if (profile === undefined) return <main style={{ padding: 32, color: INK.muted }} role="status">Loading your dashboard…</main>

  const next = strength.missing.slice(0, 3)
  return (
    <main style={{ background: INK.canvas, minHeight: "100%", padding: "24px clamp(12px, 3vw, 32px)", fontFamily: "Inter, sans-serif" }}>
      <style>{KIT_CSS}{`.ih-grid{display:grid;gap:20px;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr)}@media(max-width:900px){.ih-grid{grid-template-columns:1fr}}`}</style>
      <header style={{ background: `linear-gradient(120deg, ${BRAND.birch}, ${BRAND.oldCopper})`, color: "#fff", borderRadius: RADIUS.card, padding: "22px 24px", marginBottom: 20, display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 260px" }}>
          <h1 style={{ ...TYPE.h1, margin: 0, color: "#fff" }}>{greeting()}{firstName ? `, ${firstName}` : ""}</h1>
          <p style={{ margin: "6px 0 0", fontSize: 15, opacity: 0.92 }}>
            {strength.percent < 100 ? `Your profile is ${strength.percent}% ready. A complete card gets more matches.` : "Your profile is complete. Keep it fresh as you learn."}
            {active.length ? ` You have ${active.length} application${active.length === 1 ? "" : "s"} in progress.` : ""}
          </p>
        </div>
        <button type="button" onClick={() => navigate(next.length ? `/intern-profile?step=${next[0].step}` : "/intern-matches")} style={{ ...ui.button, background: "#fff", borderColor: "#fff", color: BRAND.birch, minHeight: 44 }}>
          {next.length ? `Next: ${next[0].label.toLowerCase()}` : "See my matches"} <ArrowRight size={16} aria-hidden="true" />
        </button>
      </header>

      <div className="ih-grid">
        <TalentCard sum={sum} photo={photo} score={score} track={track} listed={prefs.listed} />

        <div style={{ display: "grid", gap: 20, alignContent: "start" }}>
          <section aria-labelledby="strength" style={card}>
            <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
              <Ring value={strength.percent} label="Profile strength" colour={strength.percent >= 80 ? STATUS.good : ACCENTS.copper} />
              <div style={{ minWidth: 0 }}>
                <h2 id="strength" style={h2}>Profile strength</h2>
                <p style={{ margin: "4px 0 0", fontSize: 14, color: INK.body }}>{strength.done} of {strength.total} done</p>
              </div>
            </div>
            {next.length > 0 && (
              <ul style={{ listStyle: "none", padding: 0, margin: "16px 0 0", display: "grid", gap: 8 }}>
                {next.map((m) => (
                  <li key={m.id}>
                    <Link to={`/intern-profile?step=${m.step}`} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, padding: "8px 12px", borderRadius: RADIUS.control, background: INK.warm, color: INK.ink, textDecoration: "none", fontSize: 14 }}>
                      <Circle size={16} color={ACCENTS.copper} aria-hidden="true" /><span style={{ flex: 1 }}>{m.label}</span><ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {!next.length && <p style={{ display: "flex", gap: 8, alignItems: "center", margin: "14px 0 0", color: STATUS.good, fontSize: 14 }}><CheckCircle2 size={16} aria-hidden="true" /> Everything a host looks for is on your card.</p>}
          </section>

          <section aria-labelledby="charm" style={{ ...card, background: INK.warm, display: "flex", gap: 14, alignItems: "center" }}>
            <span aria-hidden="true" style={{ width: 48, height: 48, borderRadius: RADIUS.card, background: ACCENTS.plum, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><Sparkles size={22} /></span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <h2 id="charm" style={h2}>BIG Charm School</h2>
              <p style={{ margin: "4px 0 0", fontSize: 14, color: INK.body }}>2.5 days, 20 practical lessons, and the Charm Challenge. Get ready before your first day at work.</p>
            </div>
            <Link to="/intern-calendar" style={ui.quiet}>See dates</Link>
          </section>
        </div>
      </div>

      <section aria-labelledby="applications" style={{ ...card, marginTop: 20 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
          <h2 id="applications" style={{ ...h2, flex: 1 }}>My applications</h2>
          <Link to="/intern-matches" style={ui.quiet}>See all matches <ArrowRight size={14} aria-hidden="true" /></Link>
        </div>
        <ol aria-label="Applications by stage" style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 8 }}>
          {counts.map((s, i) => (
            <li key={s.id} style={{ borderRadius: RADIUS.control, padding: "12px 12px 10px", background: s.n ? `${STAGE_COLOURS[i]}14` : INK.canvas, borderTop: `4px solid ${s.n ? STAGE_COLOURS[i] : INK.line}` }}>
              <div style={{ fontSize: 26, fontWeight: 700, color: s.n ? INK.ink : INK.muted }}>{s.n}</div>
              <div style={{ fontSize: 13, color: INK.body }}>{s.label}</div>
            </li>
          ))}
        </ol>
        {latest.length > 0 ? (
          <ul style={{ listStyle: "none", padding: 0, margin: "16px 0 0", display: "grid", gap: 8 }}>
            {latest.map((a) => {
              const st = stageOf(applicationStatus(a))
              return (
                <li key={a.id} style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", padding: "10px 0", borderTop: `1px solid ${INK.line}` }}>
                  <span aria-hidden="true" style={{ width: 40, height: 40, borderRadius: RADIUS.control, background: ACCENTS.teal, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 600, flex: "none" }}>{initials(hostName(a.sponsorName))}</span>
                  <div style={{ flex: "1 1 200px", minWidth: 0 }}>
                    <div style={{ fontSize: 15, fontWeight: 600, color: INK.ink, overflowWrap: "anywhere" }}>{hostName(a.sponsorName)}</div>
                    <div style={{ fontSize: 13, color: INK.muted }}>{[tidy(a.role), tidy(a.location)].filter(Boolean).join(" · ") || "Internship"}</div>
                  </div>
                  <span style={chip(st === "declined" ? STATUS.badSoft : st === "placed" || st === "offer" ? STATUS.goodSoft : STATUS.infoSoft)}>{stageLabel(st)}</span>
                </li>
              )
            })}
          </ul>
        ) : (
          <p style={{ margin: "16px 0 0", fontSize: 14, color: INK.body }}>No applications yet. <Link to="/intern-matches" style={ui.quiet}>Find internships that fit you</Link></p>
        )}
      </section>

      <section aria-labelledby="coming-up" style={{ ...card, marginTop: 20 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
          <h2 id="coming-up" style={{ ...h2, flex: 1 }}>Coming up</h2>
          <Link to="/intern-calendar" style={ui.quiet}>Open my calendar <ArrowRight size={14} aria-hidden="true" /></Link>
        </div>
        {upcoming.length ? (
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
            {upcoming.map((e) => {
              const d = ymd(e.date)
              const deadline = e.kind === "critical"
              return (
                <li key={e.id} style={{ display: "flex", gap: 12, alignItems: "flex-start", border: `1px solid ${INK.line}`, borderRadius: RADIUS.control, padding: 12 }}>
                  <span style={{ flex: "none", width: 48, textAlign: "center", borderRadius: RADIUS.control, background: deadline ? STATUS.badSoft : `${ACCENTS.petrol}14`, padding: "6px 0" }}>
                    <span style={{ display: "block", fontSize: 11, fontWeight: 600, color: deadline ? STATUS.bad : ACCENTS.petrol, textTransform: "uppercase" }}>{d.toLocaleDateString("en-ZA", { month: "short" })}</span>
                    <span style={{ display: "block", fontSize: 20, fontWeight: 700, color: INK.ink }}>{d.getDate()}</span>
                  </span>
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: 14, fontWeight: 600, color: INK.ink, overflowWrap: "anywhere" }}>{e.title}</span>
                    <span style={{ display: "block", fontSize: 13, color: INK.muted }}>{e.with || (deadline ? "Deadline" : "Event")}{e.time ? ` · ${e.time}` : ""}{e.sample ? " · Sample" : ""}</span>
                    {e.status === "scheduled" && <JoinCall link={callLink({ location: e.where })} about={e.title} style={{ marginTop: 8, padding: "8px 12px", fontSize: 13 }} />}
                  </span>
                </li>
              )
            })}
          </ul>
        ) : (
          <p style={{ margin: 0, fontSize: 14, color: INK.body, display: "flex", gap: 8, alignItems: "center" }}><CalendarDays size={16} aria-hidden="true" /> Nothing in the next while. Interviews and events you register for will show here.</p>
        )}
      </section>
    </main>
  )
}

/**
 * My Insights for interns (intern round, 21 Dec 2026), replacing the sponsor figures ("Total Interns", "your
 * internship programs"). Three questions, answered at a glance:
 * 1. How strong am I? BIG Intern Score and its four parts, and profile strength.
 * 2. How are my applications doing? Stages, offer rate and how long hosts take to reply.
 * 3. What's out there? Open internships, how many pay a stipend, the roles and provinces in demand.
 * Bars are one hue with the value written on each, so nothing depends on colour alone.
 */
import React, { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { onAuthStateChanged } from "firebase/auth"
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore"
import { ArrowRight, Briefcase, CheckCircle2, Clock, MapPin, Wallet } from "lucide-react"
import { auth, db } from "../../firebaseConfig"
import { ACCENTS, INK, KIT_CSS, RADIUS, STATUS, TYPE, ui } from "../../design/kit"
import { profileStrength, summariseInsights as summarise } from "../internModel"

const card = { ...ui.card, padding: 20, minWidth: 0 }
const h2 = { ...TYPE.h3, margin: 0, color: INK.ink }

/** Horizontal bars: one hue, value written at the end, native tooltip on hover. */
export function Bars({ rows, max, colour = ACCENTS.teal, unit = "", label }) {
  const top = max || Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul aria-label={label} style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 10 }}>
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${r.value}${unit}`} style={{ display: "grid", gridTemplateColumns: "minmax(90px, 38%) 1fr", gap: 10, alignItems: "center" }}>
          <span style={{ fontSize: 13, color: INK.body, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.label}</span>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span aria-hidden="true" style={{ flex: 1, height: 10, borderRadius: 4, background: INK.canvas, overflow: "hidden" }}>
              <span style={{ display: "block", height: "100%", width: `${Math.max(r.value ? 2 : 0, (r.value / top) * 100)}%`, background: colour, borderRadius: 4 }} />
            </span>
            <strong style={{ fontSize: 13, color: INK.ink, minWidth: 36, textAlign: "right" }}>{r.value}{unit}</strong>
          </span>
        </li>
      ))}
    </ul>
  )
}

function Stat({ icon: Icon, value, label, note }) {
  return (
    <div style={{ ...card, padding: 16, display: "flex", gap: 12, alignItems: "center" }}>
      <span aria-hidden="true" style={{ width: 40, height: 40, borderRadius: RADIUS.control, background: `${ACCENTS.teal}14`, color: ACCENTS.teal, display: "grid", placeItems: "center", flex: "none" }}><Icon size={18} /></span>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 24, fontWeight: 700, color: INK.ink, lineHeight: 1.1 }}>{value}</div>
        <div style={{ fontSize: 13, color: INK.body }}>{label}</div>
        {note && <div style={{ fontSize: 12, color: INK.muted }}>{note}</div>}
      </div>
    </div>
  )
}

export default function MyInsights() {
  const [uid, setUid] = useState(null)
  const [data, setData] = useState(null)
  useEffect(() => onAuthStateChanged(auth, (u) => setUid(u ? u.uid : null)), [])
  useEffect(() => {
    if (!uid) return
    const settle = (p) => p.then((x) => x, () => null)
    Promise.all([
      settle(getDoc(doc(db, "internProfiles", uid))),
      settle(getDoc(doc(db, "internEvaluations", uid))),
      settle(getDocs(query(collection(db, "internshipApplications"), where("applicantId", "==", uid)))),
      settle(getDocs(query(collection(db, "internApplicationsV2"), where("status", "in", ["submitted", "Submitted"])))),
    ]).then(([p, e, a, l]) => setData({
      profile: p?.exists() ? p.data() : {},
      scores: e?.exists() ? e.data().scores || {} : {},
      apps: a ? a.docs.map((d) => d.data()) : [],
      listings: l ? l.docs.map((d) => d.data()).filter((x) => x.userId !== uid) : [],
    }))
  }, [uid])

  const fd = data?.profile?.formData || {}
  const strength = profileStrength(fd)
  const s = useMemo(() => summarise({ apps: data?.apps, listings: data?.listings, myProvinces: fd.personalOverview?.provinces || [] }), [data, fd.personalOverview])
  const sc = data?.scores || {}
  const score = Math.round(Number(sc.bigInternScore) || Number(data?.profile?.bigInternScore) || 0)
  const parts = [
    { label: "Academic foundation", value: Math.round(Number(sc.academic) || 0) },
    { label: "Work experience", value: Math.round(Number(sc.workExperience) || 0) },
    { label: "Professional skills", value: Math.round(Number(sc.professionalSkills) || 0) },
    { label: "Professional presentation", value: Math.round(Number(sc.professionalPresentation) || 0) },
  ]
  const weakest = [...parts].sort((a, b) => a.value - b.value)[0]

  if (!data) return <main role="status" style={{ padding: 32, color: INK.muted }}>Loading your insights…</main>
  return (
    <main style={{ background: INK.canvas, minHeight: "100%", padding: "24px clamp(12px, 3vw, 32px)", fontFamily: "Inter, sans-serif" }}>
      <style>{KIT_CSS}{`.mi-grid{display:grid;gap:20px;grid-template-columns:repeat(auto-fit,minmax(300px,1fr))}`}</style>
      <h1 style={{ ...TYPE.h1, margin: "0 0 4px", color: INK.ink }}>My Insights</h1>
      <p style={{ margin: "0 0 20px", color: INK.body }}>How strong your profile is, how your applications are going, and what hosts are looking for.</p>

      <div className="mi-grid">
        <section aria-labelledby="standing" style={card}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 14 }}>
            <h2 id="standing" style={{ ...h2, flex: 1 }}>BIG Intern Score</h2>
            <strong style={{ fontSize: 28, color: score >= 75 ? STATUS.good : score >= 50 ? INK.ink : STATUS.warn }}>{score}%</strong>
          </div>
          <Bars rows={parts} max={100} unit="%" label="BIG Intern Score by part" />
          {weakest && weakest.value < 75 && (
            <p style={{ margin: "14px 0 0", fontSize: 14, color: INK.body }}>
              Biggest gain: <strong>{weakest.label.toLowerCase()}</strong>. <Link to="/intern-dashboard" style={ui.quiet}>See how to raise it <ArrowRight size={14} aria-hidden="true" /></Link>
            </p>
          )}
        </section>

        <section aria-labelledby="profile-strength" style={card}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 14 }}>
            <h2 id="profile-strength" style={{ ...h2, flex: 1 }}>Profile strength</h2>
            <strong style={{ fontSize: 28, color: INK.ink }}>{strength.percent}%</strong>
          </div>
          <div aria-hidden="true" style={{ height: 12, borderRadius: 4, background: INK.canvas, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${strength.percent}%`, background: ACCENTS.copper, borderRadius: 4 }} />
          </div>
          <p style={{ margin: "10px 0 0", fontSize: 14, color: INK.body }}>{strength.done} of {strength.total} things hosts look for are on your card.</p>
          {strength.missing.length > 0 && (
            <ul style={{ margin: "10px 0 0", paddingLeft: 18, fontSize: 14, color: INK.body, display: "grid", gap: 4 }}>
              {strength.missing.slice(0, 3).map((m) => <li key={m.id}><Link to={`/intern-profile?step=${m.step}`} style={{ color: INK.ink }}>{m.label}</Link></li>)}
            </ul>
          )}
        </section>
      </div>

      <h2 style={{ ...TYPE.h2, margin: "28px 0 12px", color: INK.ink }}>My applications</h2>
      <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", marginBottom: 20 }}>
        <Stat icon={Briefcase} value={s.total} label="Applications" />
        <Stat icon={CheckCircle2} value={s.offerRate === null ? "–" : `${s.offerRate}%`} label="Offer rate" note={s.offerRate === null ? "Shows once hosts decide" : "Of applications a host has decided"} />
        <Stat icon={Clock} value={s.replyDays === null ? "–" : `${s.replyDays} days`} label="Average time to a reply" note={s.replyDays === null ? "Shows once a host replies" : null} />
      </div>
      <section aria-labelledby="by-stage" style={card}>
        <h2 id="by-stage" style={{ ...h2, marginBottom: 14 }}>Where they stand</h2>
        {s.total ? <Bars rows={s.stages} label="Applications by stage" colour={ACCENTS.petrol} /> : <p style={{ margin: 0, fontSize: 14, color: INK.body }}>No applications yet. <Link to="/intern-matches" style={ui.quiet}>See internships you can apply for</Link></p>}
      </section>

      <h2 style={{ ...TYPE.h2, margin: "28px 0 12px", color: INK.ink }}>What's out there</h2>
      <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", marginBottom: 20 }}>
        <Stat icon={Briefcase} value={data.profile && Object.keys(data.profile).length ? s.open : "–"} label="Open internships on BIG" note={data.profile && Object.keys(data.profile).length ? null : "Shows once your profile is saved"} />
        <Stat icon={Wallet} value={s.paidShare === null ? "–" : `${s.paidShare}%`} label="Pay a stipend" />
        <Stat icon={MapPin} value={s.nearMe === null ? "–" : s.nearMe} label="In the provinces you picked" note={s.nearMe === null ? "Add where you can work" : null} />
      </div>
      <div className="mi-grid">
        <section aria-labelledby="roles" style={card}>
          <h2 id="roles" style={{ ...h2, marginBottom: 14 }}>Roles hosts want most</h2>
          {s.roles.length ? <Bars rows={s.roles} label="Open internships by role" colour={ACCENTS.violet} /> : <p style={{ margin: 0, fontSize: 14, color: INK.muted }}>Shows once internships are published.</p>}
        </section>
        <section aria-labelledby="where" style={card}>
          <h2 id="where" style={{ ...h2, marginBottom: 14 }}>Where the internships are</h2>
          {s.provinces.length ? <Bars rows={s.provinces} label="Open internships by province" colour={ACCENTS.olive} /> : <p style={{ margin: 0, fontSize: 14, color: INK.muted }}>Shows once internships are published.</p>}
        </section>
      </div>
    </main>
  )
}

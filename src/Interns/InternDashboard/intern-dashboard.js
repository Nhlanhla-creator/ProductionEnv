"use client"
/**
 * My BIG Score for interns (intern round, 22 Dec 2026), in the premium style of the rest of the intern dashboard.
 * - Hero: the BIG Intern Score, its band, and what it means for applying.
 * - Four parts as tiles: score, weight, band, and the one thing that lifts it most (from the profile checklist).
 * - The readiness report (AI, from the deployed Cloud Function).
 * - Score details: the four existing evaluation cards. They still run the AI evaluations and report their scores
 *   here; BigInternScore stays mounted (out of sight) because it works out and saves the overall score.
 */
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { doc, getDoc, onSnapshot } from "firebase/firestore"
import { ArrowRight, Award, Briefcase, GraduationCap, Presentation, Wrench } from "lucide-react"
import { db, auth } from "../../firebaseConfig"
import { ACCENTS, BRAND, INK, KIT_CSS, RADIUS, STATUS, TYPE, ui } from "../../design/kit"
import { APPLY_RULES, profileChecklist } from "../internModel"
import { BigInternScore } from "./BigInternScore"
import { AcademicFoundation } from "./AcademicFoundation"
import { ProfessionalSkills } from "./ProfessionalSkills"
import { WorkExperience } from "./WorkExperience"
import { ProfessionalPresentation } from "./ProfessionalPresentation"
import { InternSummaryReportCard } from "./BigInternReportSummary"

// Same weights as BigInternScore (Academic 35%, Professional skills 40%, Work experience 5%, Presentation 20%).
const PARTS = [
  { id: "academic", label: "Academic foundation", weight: 35, icon: GraduationCap, colour: ACCENTS.violet, lifts: ["studies", "transcript"], raise: "add your latest results, honours or extra certificates", step: "studies", what: "Your qualification, results and honours." },
  { id: "skills", label: "Professional skills", weight: 40, icon: Wrench, colour: ACCENTS.teal, lifts: ["skills", "languages", "cover"], raise: "answer your case study in more depth: name the problem, give your reasons and suggest a fresh idea", step: "show", what: "The skills you list and how you show problem-solving." },
  { id: "work", label: "Work experience", weight: 5, icon: Briefcase, colour: ACCENTS.petrol, lifts: ["experience"], raise: "say what you did and what changed because of it, for each job or project", step: "experience", what: "Work, projects, volunteering and leadership." },
  { id: "presentation", label: "Professional presentation", weight: 20, icon: Presentation, colour: ACCENTS.copper, lifts: ["cover", "photo", "cv"], raise: "tighten your cover letter and CV, and check the spelling", step: "show", what: "Your cover letter, case study, CV and photo." },
]
export const band = (v) => (v >= 75 ? { label: "Strong", colour: STATUS.good, bg: STATUS.goodSoft } : v >= 50 ? { label: "Developing", colour: STATUS.warn, bg: STATUS.warnSoft } : { label: "Building", colour: STATUS.bad, bg: STATUS.badSoft })

function Ring({ value, size = 120, stroke = 12, colour, track = "rgba(255,255,255,.16)", text = "#fff", label }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, Math.round(value || 0)))
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label}: ${v}%`} style={{ flex: "none" }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colour} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" style={{ fontSize: size / 4.2, fontWeight: 700, fill: text, fontFamily: "Inter, sans-serif" }}>{v}%</text>
    </svg>
  )
}

// The old evaluation cards keep working; this gives them the kit's look on this page only.
const DETAIL_CSS = `
.is-details>div{border-radius:${RADIUS.card}px!important;box-shadow:none!important;border:1px solid ${INK.line}!important;overflow:hidden}
.is-details h2,.is-details h3,.is-details h4{font-family:Inter,sans-serif!important}
.is-details button{font-family:Inter,sans-serif!important;border-radius:8px!important}
.is-grid{display:grid;gap:16px;grid-template-columns:repeat(4,minmax(0,1fr))}
@media(max-width:1100px){.is-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:620px){.is-grid{grid-template-columns:1fr}}
`

export default function InternDashboard() {
  const [scores, setScores] = useState({ academic: 0, skills: 0, work: 0, presentation: 0 })
  const [bigInternScore, setBigInternScore] = useState(0)
  const [saved, setSaved] = useState({ total: 0, at: null })
  const [profileData, setProfileData] = useState(null)
  const [loading, setLoading] = useState(true)
  const set = (k) => (v) => setScores((s) => (s[k] === v ? s : { ...s, [k]: v }))
  const apiKey = "server" // AI runs in Cloud Functions; this only switches the evaluation cards on.

  useEffect(() => {
    const uid = auth.currentUser?.uid
    if (!uid) { setLoading(false); return undefined }
    getDoc(doc(db, "internEvaluations", uid)).then((s) => {
      if (s.exists()) setSaved({ total: Number(s.data()?.scores?.bigInternScore) || 0, at: s.data()?.scores?.lastUpdated || s.data()?.updatedAt || null })
    }).catch(() => {})
    return onSnapshot(doc(db, "internProfiles", uid), (d) => {
      setProfileData(d.exists() ? { id: d.id, formData: d.data() } : null)
      setLoading(false)
    }, () => setLoading(false))
  }, [])

  const total = Math.round(bigInternScore || saved.total || 0)
  const b = band(total)
  const missing = profileChecklist(profileData?.formData?.formData || {}).filter((c) => !c.done)
  const liftFor = (p) => missing.find((m) => p.lifts.includes(m.id))
  const weakest = [...PARTS].sort((x, y) => (scores[x.id] || 0) - (scores[y.id] || 0))[0]
  const updated = saved.at ? (saved.at.toDate ? saved.at.toDate() : new Date(saved.at)) : null

  if (loading) return <main role="status" style={{ padding: 32, color: INK.muted }}>Loading your BIG Intern Score…</main>

  return (
    <main style={{ background: INK.canvas, minHeight: "100%", padding: "24px clamp(12px, 3vw, 32px)", fontFamily: "Inter, sans-serif" }}>
      <style>{KIT_CSS}{DETAIL_CSS}</style>

      <section aria-labelledby="score-title" style={{ background: `linear-gradient(120deg, ${BRAND.birch}, ${BRAND.oldCopper})`, color: "#fff", borderRadius: RADIUS.card, padding: "24px clamp(16px, 3vw, 28px)", display: "flex", gap: 24, alignItems: "center", flexWrap: "wrap", marginBottom: 20 }}>
        <Ring value={total} colour={b.label === "Strong" ? "#8FD3B0" : b.label === "Developing" ? "#F2C27A" : "#F2A39C"} label="BIG Intern Score" />
        <div style={{ flex: "1 1 280px" }}>
          <h1 id="score-title" style={{ ...TYPE.h1, margin: 0, color: "#fff" }}>My BIG Intern Score</h1>
          <p style={{ margin: "6px 0 0", fontSize: 15, opacity: 0.92 }}>
            <strong>{b.label}.</strong> {total >= APPLY_RULES.minScore ? `You can apply for internships (from ${APPLY_RULES.minScore}%).` : `You can apply for internships from ${APPLY_RULES.minScore}%.`}
            {updated && !Number.isNaN(updated.getTime()) ? ` Updated ${updated.toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" })}.` : ""}
          </p>
          <p style={{ margin: "6px 0 0", fontSize: 14, opacity: 0.85 }}>Hosts see this score on your talent card. It updates when you change your profile.</p>
        </div>
        {weakest && (
          <Link to={`/intern-profile?step=${(liftFor(weakest) || weakest).step}`} style={{ ...ui.button, background: "#fff", borderColor: "#fff", color: BRAND.birch, minHeight: 44, textDecoration: "none" }}>
            Raise {weakest.label.toLowerCase()} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        )}
      </section>

      <section aria-label="The four parts of your score" className="is-grid" style={{ marginBottom: 20 }}>
        {PARTS.map((p) => {
          const v = Math.round(scores[p.id] || 0), pb = band(v), lift = liftFor(p)
          return (
            <article key={p.id} style={{ ...ui.card, padding: 18, display: "grid", gap: 12, borderTop: `4px solid ${p.colour}` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span aria-hidden="true" style={{ width: 36, height: 36, borderRadius: RADIUS.control, background: `${p.colour}1A`, color: p.colour, display: "grid", placeItems: "center", flex: "none" }}><p.icon size={18} /></span>
                <div style={{ minWidth: 0 }}>
                  <h2 style={{ ...TYPE.h3, fontSize: 16, margin: 0, color: INK.ink }}>{p.label}</h2>
                  <div style={{ fontSize: 12, color: INK.muted }}>{p.weight}% of your score</div>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <Ring value={v} size={72} stroke={8} colour={pb.colour} track={INK.line} text={INK.ink} label={p.label} />
                <div>
                  <span style={{ display: "inline-block", padding: "2px 10px", borderRadius: 999, fontSize: 12, fontWeight: 600, background: pb.bg, color: pb.colour }}>{pb.label}</span>
                  <p style={{ margin: "6px 0 0", fontSize: 13, color: INK.body }}>{p.what}</p>
                </div>
              </div>
              {lift
                ? <Link to={`/intern-profile?step=${lift.step}`} style={{ ...ui.quiet, fontSize: 13 }}>Lift it: {lift.label.toLowerCase()} <ArrowRight size={13} aria-hidden="true" /></Link>
                : v < 75 ? <Link to={`/intern-profile?step=${p.step}`} style={{ ...ui.quiet, fontSize: 13, alignItems: "flex-start" }}>To raise it, {p.raise} <ArrowRight size={13} aria-hidden="true" style={{ flex: "none", marginTop: 3 }} /></Link>
                : <span style={{ fontSize: 13, color: STATUS.good, display: "inline-flex", gap: 6, alignItems: "center" }}><Award size={14} aria-hidden="true" /> Everything for this part is on your profile</span>}
            </article>
          )
        })}
      </section>

      <section aria-labelledby="report-title" style={{ marginBottom: 20 }}>
        <h2 id="report-title" style={{ ...TYPE.h2, margin: "0 0 12px", color: INK.ink }}>Your readiness report</h2>
        <div className="is-details">
          <InternSummaryReportCard userId={auth.currentUser?.uid} apiKey={apiKey} scoredOn={updated} styles={{ display: "flex", flexDirection: "column" }} />
        </div>
      </section>

      <section aria-labelledby="details-title">
        <h2 id="details-title" style={{ ...TYPE.h2, margin: "0 0 4px", color: INK.ink }}>Score details</h2>
        <p style={{ margin: "0 0 12px", color: INK.body, fontSize: 14 }}>Open a part for its breakdown, or run its evaluation again after you update your profile.</p>
        <div className="is-grid is-details">
          <AcademicFoundation profileData={profileData?.formData} onScoreUpdate={set("academic")} apiKey={apiKey} />
          <ProfessionalSkills profileData={profileData?.formData} onScoreUpdate={set("skills")} apiKey={apiKey} />
          <WorkExperience profileData={profileData?.formData} onScoreUpdate={set("work")} apiKey={apiKey} />
          <ProfessionalPresentation profileData={profileData?.formData} onScoreUpdate={set("presentation")} apiKey={apiKey} />
        </div>
      </section>

      {/* Works out and saves the overall score from the four parts. Kept out of sight: the hero shows it. */}
      <div hidden>
        <BigInternScore profileData={profileData} academicScore={scores.academic} professionalSkillsScore={scores.skills}
          workExperienceScore={scores.work} professionalPresentationScore={scores.presentation} onScoreUpdate={setBigInternScore} />
      </div>
    </main>
  )
}

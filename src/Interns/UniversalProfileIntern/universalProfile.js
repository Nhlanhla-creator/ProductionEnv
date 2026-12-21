"use client"
/**
 * Intern profile in five steps (intern round, 21 Dec 2026), replacing the eight tabs:
 * About me, Studies, Experience, Skills and availability, Show yourself, then a short Consent and share screen.
 * - Track (academic or independent) and formats sit in Studies, from the BIG Launch kit.
 * - Bank details and the sponsor programme are not asked for to join: "Placement and stipend" opens once a
 *   placement is offered or confirmed (decision A).
 * - Every change saves as you go; the summary hosts see is kept in step.
 * - ?step=about|studies|experience|skills|show|finish opens a step (Home's next steps link here).
 */
import { useEffect, useMemo, useRef, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { ArrowLeft, ArrowRight, Briefcase, Check, GraduationCap, Landmark, Lock, Sparkles, User, Wrench, ShieldCheck } from "lucide-react"
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"
import { ACCENTS, BRAND, INK, KIT_CSS, RADIUS, STATUS, TYPE, ui } from "../../design/kit"
import PersonalOverview from "./PersonalOverview"
import AcademicOverview from "./AcademicOverview"
import ExperienceTrackRecord from "./Experience&TrackRecord"
import ProgramAffiliation from "./ProgramAffiliation"
import SkillsInterests from "./Skills&Interests"
import ProfessionalPresentation from "./ProfessionalPresentation"
import PlacementPreferences from "./PlacementPreferences"
import ConsentStep, { consentComplete } from "./ConsentStep"
import InternDocuments from "../MyDocuments/intern-documents"
import VisibilityPanel, { saveSummary } from "../sharing/VisibilityPanel"
import { applicationStatus, profileChecklist, stageOf } from "../internModel"

export const STEPS = [
  { id: "about", label: "About me", icon: User, colour: ACCENTS.teal, sections: ["personalOverview"], intro: "Your name, contact details and where you can work. Hosts see only your first name and initial, and the places you can work." },
  { id: "studies", label: "Studies", icon: GraduationCap, colour: ACCENTS.violet, sections: ["placementPreferences", "academicOverview"], intro: "Your track, how you can work, and what you're studying." },
  { id: "experience", label: "Experience", icon: Briefcase, colour: ACCENTS.petrol, sections: ["experienceTrackRecord"], intro: "Work, projects, volunteering and leadership all count. Short is fine." },
  { id: "skills", label: "Skills", icon: Wrench, colour: ACCENTS.copper, sections: ["skillsInterests"], intro: "Skills drive your matches. Aim for 10 to 15, and say when you can start." },
  { id: "show", label: "Show yourself", icon: Sparkles, colour: ACCENTS.plum, sections: ["professionalPresentation", "documents"], intro: "A short cover letter, the case study, and your documents. You choose what each host sees when you apply." },
  { id: "finish", label: "Consent and share", icon: ShieldCheck, colour: STATUS.good, sections: ["visibility", "declarationConsent"], intro: "Choose how hosts see you, and tick the consents." },
]
const TRIGGERS = {
  academicOverview: ["triggerAcademicEvaluation"],
  placementPreferences: ["triggerAcademicEvaluation"],
  skillsInterests: ["triggerAcademicEvaluation", "triggerProfessionalSkillsEvaluation"],
  professionalPresentation: ["triggerPresentationEvaluation", "triggerProfessionalSkillsEvaluation"],
  experienceTrackRecord: ["triggerWorkExperienceEvaluation"],
}

export default function UniversalProfile() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [formData, setFormData] = useState({})
  const [completed, setCompleted] = useState({})
  const [loading, setLoading] = useState(true)
  const [saved, setSaved] = useState("")
  const [placed, setPlaced] = useState(false)
  const step = STEPS.find((s) => s.id === params.get("step")) || STEPS[0]
  const go = (id) => { setParams({ step: id }, { replace: false }); window.scrollTo({ top: 0, behavior: "smooth" }) }

  useEffect(() => {
    const uid = auth.currentUser?.uid
    if (!uid) { setLoading(false); return }
    getDoc(doc(db, "internProfiles", uid)).then((s) => {
      if (s.exists()) { setFormData(s.data().formData || {}); setCompleted(s.data().completedSections || {}) }
    }).catch(() => {}).finally(() => setLoading(false))
    // Placement and stipend opens once a host has made an offer or the placement is confirmed.
    getDocs(query(collection(db, "internshipApplications"), where("applicantId", "==", uid)))
      .then((q) => setPlaced(q.docs.some((d) => ["offer", "placed"].includes(stageOf(applicationStatus(d.data()))))))
      .catch(() => setPlaced(false))
  }, [])

  const save = async (data, done, section) => {
    const uid = auth.currentUser?.uid
    if (!uid) return
    const payload = { formData: data, completedSections: done, lastUpdated: new Date() }
    ;(TRIGGERS[section] || []).forEach((t) => { payload[t] = true })
    const ref = doc(db, "internProfiles", uid)
    setSaved("Saving…")
    try {
      await updateDoc(ref, payload).catch(async (err) => {
        if (err.code === "not-found") await setDoc(ref, { ...payload, createdAt: new Date(), userId: uid, userEmail: auth.currentUser?.email })
        else throw err
      })
      await saveSummary({ formData: data }).catch(() => {})
      setSaved("Saved")
    } catch {
      setSaved("Not saved. Check your connection.")
    }
  }

  // Saves as you type, at most once every 0.8 seconds per section, from the latest copy of the form.
  const latest = useRef(formData)
  const timers = useRef({})
  useEffect(() => { latest.current = formData }, [formData])
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), [])
  const update = (section) => (data) => {
    const next = { ...latest.current, [section]: { ...(latest.current[section] || {}), ...data } }
    latest.current = next
    setFormData(next)
    setSaved("Saving…")
    clearTimeout(timers.current[section])
    timers.current[section] = setTimeout(() => save(latest.current, completed, section), 800)
  }
  // A document saved in the list below is already on the profile; keep the local copy in step so a later save
  // never writes an old list back.
  const docSaved = (id, files) => {
    const next = { ...latest.current, requiredDocuments: { ...(latest.current.requiredDocuments || {}), [id]: files } }
    latest.current = next
    setFormData(next)
  }

  const checklist = useMemo(() => profileChecklist(formData), [formData])
  const stepDone = (s) => {
    if (s.id === "finish") return consentComplete(formData.declarationConsent)
    if (s.id === "studies" && !formData.placementPreferences?.track) return false
    const items = checklist.filter((c) => c.step === s.id)
    return items.length > 0 && items.every((c) => c.done)
  }
  const index = STEPS.indexOf(step)

  const next = async () => {
    const done = { ...completed, [step.id]: true }
    setCompleted(done)
    Object.values(timers.current).forEach(clearTimeout)
    await save(latest.current, done)
    if (index < STEPS.length - 1) go(STEPS[index + 1].id)
    else navigate("/intern-home")
  }

  const render = (section) => {
    const props = { data: formData[section] || {}, updateData: update(section), profileData: { formData } }
    switch (section) {
      case "personalOverview": return <PersonalOverview {...props} />
      case "placementPreferences": return <PlacementPreferences {...props} />
      case "academicOverview": return <AcademicOverview {...props} />
      case "experienceTrackRecord": return <ExperienceTrackRecord {...props} />
      case "skillsInterests": return <SkillsInterests {...props} />
      case "professionalPresentation": return <ProfessionalPresentation {...props} />
      case "documents": return <InternDocuments embedded excludeTypes={["Placement"]} onSaved={docSaved} />
      case "visibility": return <VisibilityPanel formData={formData} />
      case "declarationConsent": return <ConsentStep {...props} />
      default: return null
    }
  }

  if (loading) return <main role="status" style={{ padding: 32, color: INK.muted }}>Loading your profile…</main>

  const doneCount = STEPS.filter(stepDone).length
  return (
    <main style={{ background: INK.canvas, minHeight: "100%", padding: "24px clamp(12px, 3vw, 32px)", fontFamily: "Inter, sans-serif" }}>
      <style>{KIT_CSS}{`.ip-steps{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}@media(max-width:760px){.ip-steps{grid-template-columns:repeat(3,minmax(0,1fr))}}`}</style>
      <header style={{ display: "flex", gap: 16, alignItems: "flex-end", flexWrap: "wrap", marginBottom: 16 }}>
        <div style={{ flex: "1 1 260px" }}>
          <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>My Profile</h1>
          <p style={{ margin: "4px 0 0", color: INK.body }}>{doneCount} of {STEPS.length} steps done. Everything saves as you go.</p>
        </div>
        <button type="button" onClick={() => navigate("/intern-home")} style={{ ...ui.button, minHeight: 44 }}>See my talent card</button>
      </header>

      <nav aria-label="Profile steps">
        <ol className="ip-steps" style={{ listStyle: "none", padding: 0, margin: "0 0 20px" }}>
          {STEPS.map((s, i) => {
            const on = s.id === step.id
            const done = stepDone(s)
            return (
              <li key={s.id}>
                <button type="button" aria-current={on ? "step" : undefined} onClick={() => go(s.id)}
                  style={{ width: "100%", minHeight: 64, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 6, padding: "10px 12px", borderRadius: RADIUS.card, cursor: "pointer", fontFamily: "inherit", textAlign: "left",
                    border: `2px solid ${on ? s.colour : INK.line}`, background: on ? `${s.colour}12` : INK.card, color: INK.ink }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 8, width: "100%" }}>
                    <span aria-hidden="true" style={{ width: 28, height: 28, borderRadius: "50%", background: done ? STATUS.good : on ? s.colour : INK.line, color: done || on ? "#fff" : INK.muted, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
                      {done ? <Check size={15} /> : <s.icon size={15} />}
                    </span>
                    <span style={{ fontSize: 12, color: INK.muted }}>Step {i + 1}</span>
                  </span>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{s.label}<span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{done ? ", done" : ""}</span></span>
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      <section aria-labelledby="step-title" style={{ ...ui.card, padding: "clamp(16px, 3vw, 28px)" }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 18 }}>
          <span aria-hidden="true" style={{ width: 44, height: 44, borderRadius: RADIUS.card, background: step.colour, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><step.icon size={22} /></span>
          <div>
            <h2 id="step-title" style={{ ...TYPE.h2, margin: 0, color: INK.ink }}>{step.label}</h2>
            <p style={{ margin: "2px 0 0", fontSize: 14, color: INK.body }}>{step.intro}</p>
          </div>
        </div>
        <div style={{ display: "grid", gap: 24 }}>
          {step.sections.map((s) => <div key={s}>{render(s)}</div>)}
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", borderTop: `1px solid ${INK.line}`, marginTop: 24, paddingTop: 16 }}>
          {index > 0 && <button type="button" onClick={() => go(STEPS[index - 1].id)} style={{ ...ui.button, minHeight: 44 }}><ArrowLeft size={16} aria-hidden="true" /> Back</button>}
          <span role="status" style={{ flex: 1, fontSize: 13, color: saved.startsWith("Not") ? STATUS.bad : INK.muted }}>{saved}</span>
          <button type="button" onClick={next} disabled={step.id === "finish" && !consentComplete(formData.declarationConsent)}
            style={{ ...ui.primary, minHeight: 44, opacity: step.id === "finish" && !consentComplete(formData.declarationConsent) ? 0.5 : 1 }}>
            {step.id === "finish" ? "Finish and see my card" : `Next: ${STEPS[index + 1].label}`} <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </section>

      <section aria-labelledby="stipend-title" style={{ ...ui.card, padding: 20, marginTop: 20, background: placed ? INK.card : INK.warm }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
          <span aria-hidden="true" style={{ width: 44, height: 44, borderRadius: RADIUS.card, background: placed ? ACCENTS.copper : INK.line, color: placed ? "#fff" : INK.muted, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>{placed ? <Landmark size={20} /> : <Lock size={20} />}</span>
          <div style={{ flex: "1 1 240px" }}>
            <h2 id="stipend-title" style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>Placement and stipend</h2>
            <p style={{ margin: "2px 0 0", fontSize: 14, color: INK.body }}>
              {placed ? "You have an offer. Add your programme and bank details so your stipend can be paid." : "Opens once a host offers you a placement. We never ask for bank details before then."}
            </p>
          </div>
        </div>
        {placed && <div style={{ marginTop: 16 }}><ProgramAffiliation data={formData.programAffiliation || {}} updateData={update("programAffiliation")} profileData={{ formData }} /></div>}
      </section>
      <p style={{ fontSize: 12, color: BRAND.oldCopper, marginTop: 12 }}>Your ID number, phone, email and documents are never on your card.</p>
    </main>
  )
}

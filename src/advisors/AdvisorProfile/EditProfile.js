/**
 * Edit profile (advisor round 2, 24 Dec 2026; prototype approved 23 Dec). Four short parts in place of the old
 * seven-step form, with "How SMEs and NGOs see you" updating beside it. On a phone the parts come one at a time.
 * Nothing is published until Save, because SMEs/NGOs read this page's answers straight away.
 */
import React, { useEffect, useRef, useState } from "react"
import { ArrowLeft, Check, Lock, X } from "lucide-react"
import { ACCENTS, INK, KIT_CSS, RADIUS, ROLE, STATUS, TYPE, ui } from "../../design/kit"
import { HELP_AREAS, helpIds, readable } from "../advisorModel"
import ProfilePreview from "./ProfilePreview"
import {
  ACT_AS, BIO_WORDS, CHARGES, CLIENTS, COUNTRIES, ENTITIES, HOURS, LANGUAGES, PART_OF_FIELD, PROVINCES, QUALIFICATIONS, REGIONS, SECTORS,
  STAGES, TURNOVER, YEARS, partsOf, problems, toggleHelp, wordCount,
} from "./profileForm"

const listOf = (v) => (Array.isArray(v) ? v : v ? [v] : [])
const labelStyle = { ...TYPE.small, fontSize: 14, fontWeight: 600, color: INK.ink }
const hint = { ...TYPE.small, fontWeight: 400, color: INK.muted, margin: 0 }
const field = { ...ui.field, minHeight: 44, fontSize: 15 }

function Field({ id, label, optional, error, note, children }) {
  return (
    <div style={{ display: "grid", gap: 6, minWidth: 0, alignContent: "start" }}>
      <label htmlFor={id} style={labelStyle}>{label}{optional && <span style={{ color: INK.muted, fontWeight: 400 }}> (optional)</span>}</label>
      {children}
      {error ? <p id={`${id}-note`} role="alert" style={{ ...hint, color: STATUS.bad }}>{error}</p> : note ? <p id={`${id}-note`} style={hint}>{note}</p> : null}
    </div>
  )
}

function Chips({ label, options, value, onToggle, optional }) {
  return (
    <div role="group" aria-label={label} style={{ display: "grid", gap: 8 }}>
      <div style={labelStyle}>{label}{optional && <span style={{ color: INK.muted, fontWeight: 400 }}> (optional)</span>}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {options.map(([id, text]) => {
          const on = value.includes(id)
          return (
            <button key={id} type="button" aria-pressed={on} onClick={() => onToggle(id)}
              style={{ ...ui.button, minHeight: 44, borderRadius: RADIUS.pill, fontWeight: 500, padding: "8px 16px", background: on ? ROLE.action : INK.card, color: on ? "#FFFFFF" : INK.ink, borderColor: on ? ROLE.action : INK.line }}>
              {on && <Check size={14} aria-hidden="true" />}{text}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** A long list: pick from the menu, and each choice becomes a chip that can be taken off. */
function PickMany({ id, label, options, value, onChange, optional, note, prompt = "Add one…" }) {
  const textOf = (v) => (options.find(([o]) => o === v) || [v, readable(v)])[1]
  return (
    <Field id={id} label={label} optional={optional} note={note}>
      <select id={id} value="" onChange={(e) => e.target.value && onChange([...value, e.target.value])} aria-describedby={note ? `${id}-note` : undefined} style={field}>
        <option value="">{prompt}</option>
        {options.filter(([o]) => !value.includes(o)).map(([o, t]) => <option key={o} value={o}>{t}</option>)}
      </select>
      {value.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {value.map((v) => (
            <button key={v} type="button" aria-label={`Remove ${textOf(v)}`} onClick={() => onChange(value.filter((x) => x !== v))}
              style={{ ...ui.button, minHeight: 44, borderRadius: RADIUS.pill, fontWeight: 500, padding: "8px 14px", background: ROLE.tagBg }}>
              {textOf(v)}<X size={14} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </Field>
  )
}

/** A menu. An answer the old form saved that isn't offered any more still shows, so it isn't lost by opening the page. */
function Pick({ id, label, options, value, onChange, optional, note }) {
  const known = !value || options.some(([o]) => o === value)
  return (
    <Field id={id} label={label} optional={optional} note={note}>
      <select id={id} value={value || ""} onChange={(e) => onChange(e.target.value)} style={field}>
        <option value="">Choose…</option>
        {!known && <option value={value}>{readable(value)}</option>}
        {options.map(([o, t]) => <option key={o} value={o}>{t}</option>)}
      </select>
    </Field>
  )
}

function Part({ n, part, current, sub, aside, children }) {
  return (
    <section id={`part-${part.id}`} aria-labelledby={`part-${part.id}-title`} className="ep-part" data-current={current} style={{ ...ui.card, minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <span aria-hidden="true" className="ep-num" style={{ width: 32, height: 32, borderRadius: "50%", background: part.missing.length ? ROLE.action : STATUS.good, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 14, flex: "none" }}>
          {part.missing.length ? n : <Check size={16} />}
        </span>
        <div style={{ flex: 1, minWidth: 180 }}>
          <h2 id={`part-${part.id}-title`} tabIndex={-1} style={{ ...TYPE.h3, margin: 0, color: INK.ink, outline: "none" }}>{part.title}</h2>
          <p style={hint}>{sub}</p>
        </div>
        {aside}
      </div>
      <div style={{ display: "grid", gap: 18 }}>{children}</div>
      {part.missing.length > 0 && <p style={{ ...hint, marginTop: 16, paddingTop: 12, borderTop: `1px solid ${INK.line}` }}>Still to add: {part.missing.join(", ")}</p>}
    </section>
  )
}

function Tick({ id, checked, onChange, children }) {
  return (
    <label htmlFor={id} style={{ display: "flex", gap: 12, alignItems: "flex-start", ...TYPE.small, fontSize: 14, color: INK.ink, cursor: "pointer" }}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} style={{ width: 20, height: 20, margin: 0, flex: "none", accentColor: ROLE.action }} />
      <span>{children}</span>
    </label>
  )
}

export default function EditProfile({ start, firstTime, startPart = "about", verified, onSave, onBack }) {
  const [form, setForm] = useState(start)
  const [current, setCurrent] = useState(startPart)
  const [dirty, setDirty] = useState(false)
  const [state, setState] = useState("")
  const [showErrors, setShowErrors] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const latest = useRef(start)

  const change = (next) => { latest.current = next; setForm(next); setDirty(true); setState("") }
  const set = (section, values) => change({ ...latest.current, [section]: { ...(latest.current[section] || {}), ...values } })

  useEffect(() => {
    if (!dirty) return undefined
    const warn = (e) => { e.preventDefault(); e.returnValue = "" }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  const goTo = (id) => {
    setCurrent(id)
    // Wait for the part to show before moving to it.
    setTimeout(() => {
      const title = document.getElementById(`part-${id}-title`)
      if (title) { title.focus({ preventScroll: true }); if (title.scrollIntoView) title.closest("section").scrollIntoView({ block: "start" }) }
    }, 0)
  }
  useEffect(() => { if (startPart !== "about") goTo(startPart) }, [startPart])

  const p = form.personalProfessionalOverview || {}
  const c = form.contactDetails || {}
  const s = form.selectionCriteria || {}
  const cred = form.professionalCredentials || {}
  const d = form.declarationConsent || {}
  const parts = partsOf(form)
  const at = parts.findIndex((x) => x.id === current)
  const found = problems(form)
  const errors = showErrors ? found : {}
  const bioWords = wordCount(p.briefBio)
  const name = [c.name, c.surname].filter(Boolean).join(" ").trim() || "Your name"
  const toggle = (section, key, id) => {
    const now = listOf((latest.current[section] || {})[key])
    set(section, { [key]: now.includes(id) ? now.filter((x) => x !== id) : [...now, id] })
  }

  // Resolves to true only once everything is stored.
  const save = async () => {
    const bad = Object.keys(problems(latest.current))
    if (bad.length) {
      setShowErrors(true); setState("check"); setCurrent(PART_OF_FIELD[bad[0]])
      setTimeout(() => { const el = document.getElementById(`ep-${bad[0]}`); if (el) el.focus() }, 0)
      return false
    }
    const sent = latest.current
    setState("saving")
    try {
      await onSave(sent)
      if (latest.current === sent) { setDirty(false); setState("saved") } else setState("")
      setShowErrors(false)
      return true
    } catch (e) {
      setState("failed")
      return false
    }
  }
  const saveAndNext = async () => {
    if (!(await save())) return
    if (at < parts.length - 1) goTo(parts[at + 1].id)
    else onBack(true)
  }
  const back = () => (dirty ? setLeaving(true) : onBack(false))
  const status = state === "saving" ? "Saving…" : state === "saved" ? (d.dataSharingConsent === true ? "Saved. SMEs/NGOs can see your changes." : "Saved. SMEs/NGOs can't see your profile yet.") : state === "failed" ? "Not saved. Check your connection and try again."
    : state === "check" ? "Not saved yet: one answer needs another look." : dirty ? "You have changes that aren't saved." : ""
  const busy = state === "saving"
  const statusColour = state === "saved" ? STATUS.good : state === "failed" || state === "check" ? STATUS.bad : INK.muted
  const invalid = (k) => (errors[k] ? { "aria-invalid": true, "aria-describedby": `ep-${k}-note` } : {})
  const edge = (k) => (errors[k] ? { ...field, borderColor: STATUS.bad } : field)

  return (
    <main className="big-kit" style={{ background: INK.canvas, minHeight: "100%", padding: "24px clamp(12px, 3vw, 32px) 0", fontFamily: "Inter, sans-serif", boxSizing: "border-box" }}>
      <style>{KIT_CSS}{`.ep-grid{display:grid;gap:20px;grid-template-columns:minmax(0,1.7fr) minmax(280px,1fr);align-items:start}.ep-parts{display:grid;gap:16px;min-width:0}.ep-part{padding:22px 24px;scroll-margin-top:90px}.ep-two{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))}.ep-side{position:sticky;top:88px;max-height:calc(100vh - 180px);overflow-y:auto}.ep-steps{display:none}.ep-phone{display:none!important}.ep-bar{position:sticky;bottom:0;z-index:5;margin:20px calc(-1 * clamp(12px, 3vw, 32px)) 0;padding:12px clamp(12px, 3vw, 32px);background:${INK.card};border-top:1px solid ${INK.line};display:flex;gap:12px;align-items:center;flex-wrap:wrap}@media(max-width:1000px){.ep-grid{grid-template-columns:1fr}.ep-side{position:static;max-height:none}}@media(max-width:700px){.ep-part{padding:18px 16px}.ep-part[data-current=false]{display:none}.ep-steps{display:flex}.ep-desk,.ep-num{display:none!important}.ep-phone{display:inline-flex!important}.ep-bar p{flex-basis:100%!important}}`}</style>

      <header style={{ marginBottom: 20 }}>
        {!firstTime && <button type="button" onClick={back} style={{ ...ui.quiet, minHeight: 44 }}><ArrowLeft size={16} aria-hidden="true" />Back to My Profile</button>}
        <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>{firstTime ? "Set up your profile" : "Edit profile"}</h1>
        <p style={{ ...TYPE.body, color: INK.body, margin: "4px 0 0" }}>Four short parts, about five minutes.{firstTime ? " Save whenever you like and come back later." : ""}</p>
      </header>

      <ol className="ep-steps" aria-label="Progress" style={{ listStyle: "none", margin: "0 0 16px", padding: 0, gap: 6 }}>
        {parts.map((x) => {
          const here = x.id === current
          return (
            <li key={x.id} style={{ flex: 1, minWidth: 0 }}>
              <button type="button" onClick={() => goTo(x.id)} aria-current={here ? "step" : undefined} aria-label={`${x.title}${x.missing.length ? "" : ", complete"}`}
                style={{ width: "100%", minHeight: 44, border: 0, background: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 12, fontWeight: here ? 600 : 400, color: here ? INK.ink : INK.muted }}>
                <span aria-hidden="true" style={{ display: "block", height: 6, borderRadius: 3, marginBottom: 6, background: here ? ROLE.action : x.missing.length ? INK.line : STATUS.good }} />{x.short}
              </button>
            </li>
          )
        })}
      </ol>

      <div className="ep-grid">
        <div className="ep-parts">
          <Part n={1} part={parts[0]} current={current === "about"} sub="The first thing SMEs/NGOs read">
            <div className="ep-two">
              <Field id="ep-name" label="First name"><input id="ep-name" autoComplete="given-name" maxLength={60} value={c.name || ""} onChange={(e) => set("contactDetails", { name: e.target.value })} style={field} /></Field>
              <Field id="ep-surname" label="Last name"><input id="ep-surname" autoComplete="family-name" maxLength={60} value={c.surname || ""} onChange={(e) => set("contactDetails", { surname: e.target.value })} style={field} /></Field>
            </div>
            <Field id="ep-headline" label="Headline" note="One line: what you do and who for."><input id="ep-headline" maxLength={120} aria-describedby="ep-headline-note" value={p.professionalHeadline || ""} onChange={(e) => set("personalProfessionalOverview", { professionalHeadline: e.target.value })} style={field} /></Field>
            <Field id="ep-briefBio" label="Short bio" error={errors.briefBio} note={`${bioWords} of ${BIO_WORDS} words`}>
              <textarea id="ep-briefBio" rows={5} aria-describedby="ep-briefBio-note" aria-invalid={!!errors.briefBio} value={p.briefBio || ""} onChange={(e) => set("personalProfessionalOverview", { briefBio: e.target.value })} style={{ ...edge("briefBio"), resize: "vertical", lineHeight: 1.5 }} />
            </Field>
            <Field id="ep-proud" label="A result you're proud of" optional note="No client names, please.">
              <textarea id="ep-proud" rows={2} maxLength={400} aria-describedby="ep-proud-note" value={cred.keyAchievements || ""} onChange={(e) => set("professionalCredentials", { keyAchievements: e.target.value })} style={{ ...field, resize: "vertical", lineHeight: 1.5 }} />
            </Field>
            <div className="ep-two">
              <PickMany id="ep-quals" label="Qualifications" options={QUALIFICATIONS} value={listOf(cred.qualifications)} onChange={(v) => set("professionalCredentials", { qualifications: v })} />
              <PickMany id="ep-langs" label="Languages" optional options={LANGUAGES} value={listOf(p.languagesSpoken)} onChange={(v) => set("personalProfessionalOverview", { languagesSpoken: v })} />
            </div>
          </Part>

          <Part n={2} part={parts[1]} current={current === "help"} sub="Tap all that fit. These help SMEs/NGOs find you.">
            <Chips label="I help with" options={HELP_AREAS.map((a) => [a.id, a.label])} value={helpIds(form)} onToggle={(id) => change(toggleHelp(latest.current, id))} />
            <Chips label="I work with" options={CLIENTS} value={listOf(s.clientTypes)} onToggle={(id) => toggle("selectionCriteria", "clientTypes", id)} />
            <Chips label="Their stage" options={STAGES} value={listOf(s.smeStageFit)} onToggle={(id) => toggle("selectionCriteria", "smeStageFit", id)} />
            <PickMany id="ep-sectors" label="Sectors you know" optional options={SECTORS.map((x) => [x, x])} value={listOf(p.industryExperience)} onChange={(v) => set("personalProfessionalOverview", { industryExperience: v })} prompt="Add a sector…" note="Matched with the SME/NGO's sector." />
            <Chips label="I can act as" optional options={ACT_AS} value={listOf(s.preferredAdvisorRole)} onToggle={(id) => toggle("selectionCriteria", "preferredAdvisorRole", id)} />
            <div className="ep-two">
              <Pick id="ep-turnover" label="Their yearly turnover" optional options={TURNOVER} value={s.revenueThreshold} onChange={(v) => set("selectionCriteria", { revenueThreshold: v })} />
              <Pick id="ep-entity" label="Type of organisation" optional options={ENTITIES} value={s.legalEntityFit} onChange={(v) => set("selectionCriteria", { legalEntityFit: v })} />
            </div>
          </Part>

          <Part n={3} part={parts[2]} current={current === "where"} sub="So the right requests reach you">
            <div className="ep-two">
              <Pick id="ep-country" label="Country you live in" options={COUNTRIES.map((x) => [x, x])} value={c.country} onChange={(v) => set("contactDetails", { country: v, ...(v !== c.country && { province: "", city: "" }) })} />
              {c.country === "South Africa" && <Pick id="ep-province" label="Province" optional options={PROVINCES} value={c.province} onChange={(v) => set("contactDetails", { province: v })} />}
              <Field id="ep-city" label="City or town" optional><input id="ep-city" maxLength={80} value={c.city || ""} onChange={(e) => set("contactDetails", { city: e.target.value })} style={field} /></Field>
            </div>
            <Chips label="I can work in" optional options={[["online", "Online"], ...REGIONS]} value={[...(c.remoteVirtualAvailable ? ["online"] : []), ...listOf(p.regionFamiliarity)]}
              onToggle={(id) => (id === "online" ? set("contactDetails", { remoteVirtualAvailable: !c.remoteVirtualAvailable }) : toggle("personalProfessionalOverview", "regionFamiliarity", id))} />
            <div className="ep-two">
              <Pick id="ep-years" label="Years of experience" options={YEARS} value={p.yearsOfExperience} onChange={(v) => set("personalProfessionalOverview", { yearsOfExperience: v })} />
              <Pick id="ep-hours" label="Hours a month" options={HOURS} value={s.timeCommitment} onChange={(v) => set("selectionCriteria", { timeCommitment: v })} />
              <Pick id="ep-charge" label="How you charge" options={CHARGES} value={s.compensationModel} onChange={(v) => set("selectionCriteria", { compensationModel: v })} />
            </div>
          </Part>

          <Part n={4} part={parts[3]} current={current === "contact"} sub="SMEs/NGOs see these only once you both confirm the work"
            aside={<span style={{ display: "inline-flex", alignItems: "center", gap: 6, ...TYPE.meta, color: ACCENTS.violet, background: ROLE.tagBg, borderRadius: RADIUS.pill, padding: "4px 12px" }}><Lock size={13} aria-hidden="true" />Private</span>}>
            <div className="ep-two">
              <Field id="ep-mobile" label="Phone" error={errors.mobile}><input id="ep-mobile" type="tel" autoComplete="tel" maxLength={30} {...invalid("mobile")} value={c.mobile || ""} onChange={(e) => set("contactDetails", { mobile: e.target.value })} style={edge("mobile")} /></Field>
              <Field id="ep-email" label="Email" error={errors.email}><input id="ep-email" type="email" autoComplete="email" maxLength={120} {...invalid("email")} value={c.email || ""} onChange={(e) => set("contactDetails", { email: e.target.value })} style={edge("email")} /></Field>
            </div>
            <Field id="ep-linkedinProfile" label="LinkedIn" optional error={errors.linkedinProfile}><input id="ep-linkedinProfile" type="url" maxLength={200} {...invalid("linkedinProfile")} value={c.linkedinProfile || ""} onChange={(e) => set("contactDetails", { linkedinProfile: e.target.value })} style={edge("linkedinProfile")} /></Field>
            <fieldset style={{ border: 0, borderTop: `1px solid ${INK.line}`, margin: 0, padding: "16px 0 0", display: "grid", gap: 14, minWidth: 0 }}>
              <legend style={{ ...labelStyle, float: "left", width: "100%", marginBottom: 14, padding: 0 }}>Your agreement</legend>
              <Tick id="ep-conduct" checked={d.codeOfConduct === true} onChange={(v) => set("declarationConsent", { codeOfConduct: v })}>I give honest advice, act in my clients' interest and keep their information confidential.</Tick>
              <Tick id="ep-sharing" checked={d.dataSharingConsent === true} onChange={(v) => set("declarationConsent", { dataSharingConsent: v })}>BIG may show my profile to SMEs/NGOs. My contact details are shared only once we both confirm the work.</Tick>
              {d.dataSharingConsent !== true && <p style={hint}>Without this one, SMEs/NGOs can't see you or send you requests.</p>}
            </fieldset>
          </Part>
        </div>

        <div className="ep-side">
          <ProfilePreview profile={{ formData: form }} name={name} v={{ verified }} />
          <p style={{ ...hint, margin: "12px 4px 0" }}>Your documents, questionnaire and references are on My Profile, next to your verification score.</p>
        </div>
      </div>

      <div className="ep-bar">
        <p role="status" style={{ ...TYPE.small, color: statusColour, margin: 0, flex: 1, minWidth: 160 }}>{status}</p>
        {at > 0 && <button type="button" className="ep-phone" onClick={() => goTo(parts[at - 1].id)} disabled={busy} style={{ ...ui.button, minHeight: 44, flex: 1 }}>Back</button>}
        <button type="button" className="ep-phone" onClick={saveAndNext} disabled={busy} style={{ ...ui.primary, minHeight: 44, flex: 2 }}>{at < parts.length - 1 ? "Save and next" : "Save and finish"}</button>
        <button type="button" className="ep-desk" onClick={save} disabled={busy || !dirty} style={{ ...ui.button, minHeight: 44, opacity: busy || !dirty ? 0.6 : 1 }}>Save</button>
        <button type="button" className="ep-desk" onClick={async () => { if (!dirty || (await save())) onBack(dirty) }} disabled={busy} style={{ ...ui.primary, minHeight: 44 }}>{dirty ? "Save and finish" : "Done"}</button>
      </div>

      {leaving && (
        <div role="presentation" style={{ position: "fixed", inset: 0, background: "rgba(28,28,28,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 1000 }}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="ep-leave" onKeyDown={(e) => { if (e.key === "Escape") setLeaving(false) }} style={{ ...ui.card, padding: 24, width: "min(440px, 100%)" }}>
            <h2 id="ep-leave" style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>Save your changes?</h2>
            <p style={{ ...TYPE.small, color: INK.body, margin: "6px 0 20px" }}>They'll be lost if you leave now.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "flex-end" }}>
              <button type="button" onClick={() => onBack(false)} style={{ ...ui.button, minHeight: 44 }}>Leave without saving</button>
              <button type="button" autoFocus onClick={async () => { setLeaving(false); if (await save()) onBack(true) }} style={{ ...ui.primary, minHeight: 44 }}>Save</button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

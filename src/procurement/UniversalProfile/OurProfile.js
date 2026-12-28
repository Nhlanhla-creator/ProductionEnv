"use client"

/**
 * Our profile (BIG Prism): goals first, then one short step at a time. White-label sites keep the earlier form.
 * Edits stay in this browser tab until their step is saved, so moving between steps or pages loses nothing.
 */
import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Check, Plus } from "lucide-react"
import { BRAND, INK, KIT_CSS, RADIUS, STATUS, TYPE, ui } from "../../design/kit"
import { answer, fromSignUp, problems, profileSteps, toSave } from "../data/profileSteps"
import { useAuth } from "../../context/useAuth"
import { accountKey } from "../hooks/prismRecords"
import { useBuyerProfile } from "../hooks/useBuyerProfile"
import { usePrismGoals } from "../hooks/usePrismGoals"
import GoalsPanel from "./GoalsPanel"

const DRAFT = "prism_profile_draft"
const readDraft = () => {
  try {
    return JSON.parse(sessionStorage.getItem(accountKey(DRAFT))) || {}
  } catch {
    return {}
  }
}
const pathsOf = (step) => (step.fields || []).flatMap((f) => (f.type === "ticks" ? f.ticks.map(([p]) => p) : [f.path]))
const idOf = (path) => `p-${path.replace(/\./g, "-")}`

const chip = (on) => ({ ...ui.button, minHeight: 44, borderRadius: RADIUS.pill, fontWeight: 500, textAlign: "left", background: on ? BRAND.birch : INK.card, borderColor: on ? BRAND.birch : INK.line, color: on ? "#FFFFFF" : INK.ink })
const legend = { padding: 0, marginBottom: 8, fontSize: 14, fontWeight: 600, color: INK.ink }
const hintText = { margin: "0 0 8px", fontSize: 13, color: INK.muted }
const Needed = () => <span style={{ fontWeight: 400, color: INK.muted }}> (needed)</span>

function Many({ field: f, value, onChange }) {
  const [own, setOwn] = useState("")
  const picked = Array.isArray(value) ? value : []
  const all = [...f.options, ...picked.filter((p) => !f.options.includes(p))]
  const add = () => {
    const v = own.trim()
    if (v && !picked.includes(v)) onChange([...picked, v])
    setOwn("")
  }
  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {all.map((o) => {
          const on = picked.includes(o)
          return (
            <button key={o} type="button" aria-pressed={on} onClick={() => onChange(on ? picked.filter((p) => p !== o) : [...picked, o])} style={chip(on)}>
              {on && <Check size={14} aria-hidden="true" />}{o}
            </button>
          )
        })}
      </div>
      {f.own && (
        <div style={{ display: "flex", gap: 8, marginTop: 10, maxWidth: 420 }}>
          <input aria-label={f.own} placeholder={f.own} value={own} onChange={(e) => setOwn(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add() } }} style={{ ...ui.field, minHeight: 44 }} />
          <button type="button" onClick={add} disabled={!own.trim()} style={{ ...ui.button, minHeight: 44 }}><Plus size={14} aria-hidden="true" /> Add</button>
        </div>
      )}
    </>
  )
}

function Field({ field: f, profile, draft, set, error }) {
  const id = f.path && idOf(f.path)
  const value = f.path ? answer(f, profile, draft) : undefined
  const err = error && <span id={`${id}-error`} style={{ display: "block", marginTop: 6, fontSize: 13, fontWeight: 500, color: STATUS.bad }}>{error}</span>

  if (["many", "ticks", "yesno"].includes(f.type)) {
    return (
      <fieldset id={id} tabIndex={-1} aria-describedby={error ? `${id}-error` : undefined} style={{ gridColumn: "1 / -1", border: 0, margin: 0, padding: 0, minWidth: 0 }}>
        <legend style={legend}>{f.label}{f.required && <Needed />}</legend>
        {f.hint && <p style={hintText}>{f.hint}</p>}
        {f.type === "many" && <Many field={f} value={value} onChange={(v) => set(f.path, v)} />}
        {f.type === "ticks" && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 24px" }}>
            {f.ticks.map(([path, label]) => (
              <label key={path} style={{ display: "inline-flex", alignItems: "center", gap: 10, minHeight: 44, cursor: "pointer" }}>
                <input type="checkbox" checked={answer(f, profile, draft, path)} onChange={(e) => set(path, e.target.checked)} style={{ width: 18, height: 18, accentColor: BRAND.birch }} />{label}
              </label>
            ))}
          </div>
        )}
        {f.type === "yesno" && (
          <div style={{ display: "flex", gap: 8 }}>
            {[[true, "Yes"], [false, "No"]].map(([v, label]) => <button key={label} type="button" aria-pressed={value === v} onClick={() => set(f.path, v)} style={{ ...chip(value === v), justifyContent: "center", minWidth: 84 }}>{label}</button>)}
          </div>
        )}
        {err}
      </fieldset>
    )
  }

  const options = (f.options || []).map((o) => (Array.isArray(o) ? [o[0], o[1] || o[0]] : [o, o]))
  if (f.type === "select" && value && !options.some(([v]) => v === value)) options.push([value, value]) // an earlier answer stays visible
  const common = { id, value: value ?? "", placeholder: f.placeholder, "aria-invalid": !!error, "aria-describedby": error ? `${id}-error` : undefined, onChange: (e) => set(f.path, e.target.value), style: { ...ui.field, minHeight: 44, fontSize: 15, ...(error ? { borderColor: STATUS.bad } : {}) } }
  return (
    <div style={{ minWidth: 0, ...(f.type === "long" ? { gridColumn: "1 / -1" } : {}) }}>
      <label htmlFor={id} style={{ ...legend, display: "block" }}>{f.label}{f.required && <Needed />}</label>
      {f.type === "select" ? (
        <select {...common}><option value="">Choose</option>{options.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>
      ) : f.type === "long" ? (
        <textarea rows={4} {...common} />
      ) : (
        <input type={f.type || "text"} min={f.type === "number" ? 0 : undefined} {...common} />
      )}
      {f.hint && <p style={{ ...hintText, margin: "6px 0 0" }}>{f.hint}</p>}
      {err}
    </div>
  )
}

export default function OurProfile() {
  const navigate = useNavigate()
  const { goals, profile, loading } = usePrismGoals()
  const { saveSections, saving, seedCompleteProfile } = useBuyerProfile()
  const [openId, setOpenId] = useState(null)
  const [draft, setDraft] = useState(readDraft)
  const [errors, setErrors] = useState({})
  const [said, setSaid] = useState("")
  const [askExample, setAskExample] = useState(false)
  const heading = useRef(null)
  const goalsTop = useRef(null)

  // What they told us at sign-up fills the blanks. It is saved with the step, once they have seen it
  const { userData } = useAuth()
  const signUp = loading ? {} : fromSignUp(profile, userData)
  const shown = { ...signUp, ...draft }

  const steps = profileSteps(goals, profile)
  const open = steps.find((s) => s.id === openId && s.fields)
  const next = steps.find((s) => !s.done && !s.soon)
  const edited = (s) => pathsOf(s).some((p) => p in draft)
  const anyEdited = steps.some(edited)

  useEffect(() => {
    try {
      sessionStorage.setItem(accountKey(DRAFT), JSON.stringify(draft))
    } catch {}
  }, [draft])

  useEffect(() => {
    if (!openId || !heading.current) return
    heading.current.focus({ preventScroll: true })
    heading.current.scrollIntoView?.({ block: "start" })
  }, [openId])

  const go = (s) => {
    setErrors({})
    setSaid("")
    if (s.id === "goals") {
      setOpenId(null)
      goalsTop.current?.scrollIntoView?.({ block: "start" })
    } else setOpenId(s.id === openId ? null : s.id)
  }

  const set = (path, value) => {
    setDraft((d) => ({ ...d, [path]: value }))
    setErrors(({ [path]: _, ...rest }) => rest)
    setSaid("")
  }

  const save = async (e) => {
    e.preventDefault()
    const found = problems(open, profile, shown)
    setErrors(found)
    const first = open.fields.find((f) => found[f.path])
    if (first) {
      const el = document.getElementById(idOf(first.path))
      const box = el?.closest("details")
      if (box) box.open = true
      el?.focus()
      return
    }
    const saved = draft
    const sections = toSave(open, profile, shown)
    if (!(await saveSections(sections))) return // the page says so; what was typed stays
    // Anything typed while it was saving is kept
    setDraft((d) => Object.fromEntries(Object.entries(d).filter(([p, v]) => !(pathsOf(open).includes(p) && v === saved[p]))))
    const after = profileSteps(goals, { ...profile, ...Object.fromEntries(Object.entries(sections).map(([k, v]) => [k, { ...profile[k], ...v }])) })
    const following = after.find((s) => !s.done && s.fields)
    setSaid(`${open.title} saved.`)
    setOpenId(following ? following.id : null)
  }

  const useExample = async () => {
    setAskExample(false)
    if (await seedCompleteProfile()) {
      setDraft({})
      setErrors({})
      setSaid("Example company added.")
    }
  }

  const page = { background: INK.canvas, minHeight: "100%", padding: "24px clamp(12px, 3vw, 32px) 48px", boxSizing: "border-box", fontFamily: TYPE.body.fontFamily, fontSize: 15, color: INK.body }
  const statusOf = (s) => (s.soon ? "Opens later" : edited(s) ? "Not saved" : s.done ? "Done" : "To do")

  return (
    <main className="big-kit" style={page} aria-busy={loading}>
      <style>{KIT_CSS}</style>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start" }}>
        <div ref={goalsTop} style={{ flex: "2 1 420px", minWidth: 0 }}><GoalsPanel /></div>

        <section aria-labelledby="steps" style={{ ...ui.card, flex: "1 1 280px", minWidth: 0, padding: 22 }}>
          <h2 id="steps" style={{ ...TYPE.h3, margin: "0 0 6px", color: INK.ink }}>Your profile steps</h2>
          <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {steps.map((s, i) => {
              const row = (
                <>
                  <span aria-hidden="true" style={{ flex: "none", width: 28, height: 28, borderRadius: "50%", display: "grid", placeItems: "center", fontSize: 13, fontWeight: 600, color: "#FFFFFF", background: s.soon ? INK.muted : s.colour }}>{s.done ? <Check size={15} /> : i + 1}</span>
                  <span style={{ flex: 1, minWidth: 0, fontWeight: 500, color: INK.ink }}>{s.title}</span>
                  <span style={{ fontSize: 13, color: statusOf(s) === "Not saved" ? STATUS.bad : INK.muted }}>{statusOf(s)}</span>
                </>
              )
              const style = { width: "100%", minHeight: 52, display: "flex", alignItems: "center", gap: 12, padding: 0, fontFamily: "inherit", fontSize: 15, textAlign: "left" }
              return (
                <li key={s.id} style={{ borderBottom: `1px solid ${INK.line}` }}>
                  {s.soon ? <div style={style}>{row}</div> : <button type="button" disabled={loading} aria-expanded={s.fields ? s.id === openId : undefined} onClick={() => go(s)} style={{ ...style, border: 0, background: "none", cursor: "pointer" }}>{row}</button>}
                </li>
              )
            })}
          </ol>
          <button type="button" disabled={loading} onClick={() => (next ? next.id !== openId && go(next) : navigate("/procurement/home"))} style={{ ...ui.primary, width: "100%", minHeight: 48, marginTop: 16, fontSize: 15 }}>
            {next ? `Next: ${next.title}` : "Go to Home"}
          </button>
          <p role="status" style={{ margin: said ? "12px 0 0" : 0, fontSize: 14, color: STATUS.good, fontWeight: 600 }}>{said}</p>
          {seedCompleteProfile && !askExample && <button type="button" onClick={() => setAskExample(true)} style={{ ...ui.quiet, minHeight: 44, marginTop: 6 }}>Use example company (test site)</button>}
          {seedCompleteProfile && askExample && (
            <div style={{ marginTop: 12, fontSize: 14 }}>
              This replaces your saved answers with a made-up company. Your goals stay.
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                <button type="button" onClick={useExample} disabled={saving} style={{ ...ui.primary, minHeight: 44 }}>Replace our answers</button>
                <button type="button" onClick={() => setAskExample(false)} style={{ ...ui.button, minHeight: 44 }}>Cancel</button>
              </div>
            </div>
          )}
        </section>
      </div>

      {open && (
        <form key={open.id} noValidate onSubmit={save} aria-labelledby="step-title" style={{ ...ui.card, marginTop: 8, overflow: "hidden" }}>
          <h2 id="step-title" ref={heading} tabIndex={-1} style={{ ...TYPE.h3, margin: 0, padding: "14px 22px", background: open.colour, color: "#FFFFFF", outlineOffset: -4 }}>{open.title}</h2>
          <div style={{ padding: 22, display: "grid", gap: 22 }}>
            {[open.fields.filter((f) => !f.more), open.fields.filter((f) => f.more)].map((fields, i) => {
              if (!fields.length) return null
              const grid = (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 260px), 1fr))", gap: 20 }}>
                  {fields.map((f) => <Field key={f.path || f.label} field={f.path in signUp && !(f.path in draft) ? { ...f, hint: "From your sign-up. Change it if it isn't right." } : f} profile={profile} draft={shown} set={set} error={errors[f.path]} />)}
                </div>
              )
              return i === 0 ? <div key="main">{grid}</div> : (
                <details key="more">
                  <summary style={{ cursor: "pointer", minHeight: 44, lineHeight: "44px", fontWeight: 600, color: INK.ink }}>More details, if you have them</summary>
                  <div style={{ paddingTop: 12 }}>{grid}</div>
                </details>
              )
            })}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <button type="submit" disabled={saving} style={{ ...ui.primary, minHeight: 48, padding: "0 22px", fontSize: 15 }}>{saving ? "Saving…" : "Save and continue"}</button>
              <button type="button" onClick={() => setOpenId(null)} style={{ ...ui.button, minHeight: 48 }}>Close</button>
            </div>
            {anyEdited && <p style={{ margin: 0, fontSize: 13, color: INK.muted }}>Changes are kept in this tab until you save them.</p>}
          </div>
        </form>
      )}
    </main>
  )
}

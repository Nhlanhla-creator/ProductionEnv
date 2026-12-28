"use client"

/**
 * Objectives step of the catalyst profile (rebuilt on the kit, 28 Dec 2026).
 * 1. What kind of catalyst you are: the same five kinds as sign-up (src/catalyst/catalystKinds.js).
 *    This replaces "Catalyst Activities", which was also asked again in Entity Overview.
 * 2. Goals: the same list as sign-up, for the kinds picked (product owner, 28 Dec 2026: one list, not two).
 *    Saved as `catalystGoals` and `primaryGoal`; until then it starts from the sign-up goals.
 * 3. Questions for the kinds picked, saved under `kindDetails`.
 */
import React from "react"
import { ArrowRight, CheckCircle2 } from "lucide-react"
import { CATALYST_KINDS, KIND_QUESTIONS, cleanKinds, goalsForKinds, goalsOf, keepGoalsFor, toggleKind } from "../catalystKinds"
import { INK, ROLE, RADIUS, STATUS, TYPE, ui } from "../../design/kit"

const card = (on) => ({
  display: "flex", gap: 10, alignItems: "flex-start", padding: on ? "11px 13px" : "12px 14px",
  border: on ? `2px solid ${ROLE.action}` : `1px solid ${INK.line}`, borderRadius: RADIUS.card,
  background: on ? INK.canvas : INK.card, cursor: "pointer", textAlign: "left",
})
const tick = { width: 18, height: 18, marginTop: 1, accentColor: ROLE.action, flexShrink: 0 }
const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 10 }
const h3 = { ...TYPE.h3, color: INK.ink, margin: 0 }
const hint = { ...TYPE.small, color: INK.muted, margin: "4px 0 12px" }

function KindField({ field, value, onChange }) {
  const id = `kind-${field.id}`
  if (field.type === "choices") {
    const picked = Array.isArray(value) ? value : []
    return (
      <fieldset style={{ border: "none", padding: 0, margin: 0, minWidth: 0 }}>
        <legend style={{ ...ui.label, marginBottom: 6 }}>{field.label}</legend>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {field.options.map((o) => {
            const on = picked.includes(o)
            return (
              <label key={o} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: RADIUS.pill, border: `1px solid ${on ? ROLE.action : INK.line}`, background: on ? INK.canvas : INK.card, fontSize: 14, color: INK.ink, cursor: "pointer" }}>
                <input type="checkbox" checked={on} onChange={() => onChange(on ? picked.filter((x) => x !== o) : [...picked, o])} style={{ accentColor: ROLE.action }} />
                {o}
              </label>
            )
          })}
        </div>
      </fieldset>
    )
  }
  return (
    <label htmlFor={id} style={ui.label}>
      {field.label}
      {field.type === "textarea" ? (
        <textarea id={id} rows={3} value={value || ""} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} style={{ ...ui.field, fontWeight: 400, resize: "vertical" }} />
      ) : field.type === "select" ? (
        <select id={id} value={value || ""} onChange={(e) => onChange(e.target.value)} style={{ ...ui.field, fontWeight: 400 }}>
          <option value="">Select</option>
          {field.options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : (
        <input id={id} type={field.type === "date" ? "date" : "text"} value={value || ""} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} style={{ ...ui.field, fontWeight: 400 }} />
      )}
    </label>
  )
}

export default function CatalystObjectives({ data = {}, updateData, kinds = [], onKindsChange, userGoals = {}, onContinue, onSave }) {
  const picked = cleanKinds(kinds)
  const details = data.kindDetails || {}
  const offered = goalsForKinds(picked)
  const { selected, primary } = goalsOf({ objectives: data, userData: userGoals, kinds: picked })

  const saveGoals = (next) => updateData({ catalystGoals: next.selected, primaryGoal: next.primary })
  const toggleGoal = (id) => {
    const list = selected.includes(id) ? selected.filter((g) => g !== id) : [...selected, id]
    saveGoals({ selected: list, primary: list.includes(primary) ? primary : "" })
  }
  // Kinds that no longer apply take their goals with them, as at sign-up.
  const changeKinds = (next) => {
    onKindsChange?.(next)
    const kept = keepGoalsFor(next, { selected, primary })
    if (kept.selected.length !== selected.length || kept.primary !== primary) saveGoals(kept)
  }
  const setDetail = (kind, id, value) => updateData({ kindDetails: { ...details, [kind]: { ...(details[kind] || {}), [id]: value } } })

  const isComplete = picked.length > 0 && selected.length > 0

  return (
    <div style={{ display: "grid", gap: 28, fontFamily: TYPE.body.fontFamily }}>
      <div>
        <h2 style={{ ...TYPE.h2, color: INK.ink, margin: 0 }}>Your catalyst and your goals</h2>
        <p style={{ ...TYPE.body, color: INK.body, margin: "6px 0 0" }}>
          These choices shape your menu, your programme workspace and your matches. You can change them at any time.
        </p>
      </div>

      <section aria-labelledby="obj-kinds">
        <h3 id="obj-kinds" style={h3}>1. What kind of catalyst are you? <span style={{ color: STATUS.bad }}>*</span></h3>
        <p style={hint}>Pick all that apply. This is the same question you answered when you signed up.</p>
        <div style={grid}>
          {CATALYST_KINDS.map((k) => {
            const on = picked.includes(k.id)
            return (
              <label key={k.id} style={card(on)}>
                <input type="checkbox" checked={on} onChange={() => changeKinds(toggleKind(picked, k.id))} style={tick} />
                <span style={{ ...TYPE.small, color: INK.muted }}><b style={{ display: "block", fontSize: 14, fontWeight: 600, color: INK.ink }}>{k.label}</b>{k.text}</span>
              </label>
            )
          })}
        </div>
      </section>

      <section aria-labelledby="obj-goals">
        <h3 id="obj-goals" style={h3}>2. Your goals on BIG <span style={{ color: STATUS.bad }}>*</span></h3>
        <p style={hint}>The goals for the kinds you picked, the same as at sign-up. Pick all that apply.</p>
        {offered.length === 0 ? (
          <p style={{ ...TYPE.small, color: INK.muted, margin: 0 }}>Your goals appear here once you pick a kind.</p>
        ) : (
          <div style={grid}>
            {offered.map((g) => {
              const on = selected.includes(g.id)
              return (
                <label key={g.id} style={card(on)}>
                  <input type="checkbox" checked={on} onChange={() => toggleGoal(g.id)} style={tick} />
                  <span style={{ ...TYPE.small, color: INK.muted }}><b style={{ display: "block", fontSize: 14, fontWeight: 600, color: INK.ink }}>{g.title}</b>{g.service}</span>
                </label>
              )
            })}
          </div>
        )}
        {selected.length > 1 && (
          <label htmlFor="obj-main" style={{ ...ui.label, marginTop: 14, maxWidth: 480 }}>
            Your main goal
            <select id="obj-main" value={primary} onChange={(e) => saveGoals({ selected, primary: e.target.value })} style={{ ...ui.field, fontWeight: 400 }}>
              <option value="">Select</option>
              {offered.filter((g) => selected.includes(g.id)).map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
            </select>
          </label>
        )}
      </section>

      {picked.map((kind, i) => {
        const q = KIND_QUESTIONS[kind]
        if (!q) return null
        return (
          <section key={kind} aria-labelledby={`obj-${kind}`}>
            <h3 id={`obj-${kind}`} style={h3}>{3 + i}. {q.title}</h3>
            <p style={hint}>Optional. It helps SMEs/NGOs, students and partners understand what you offer.</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 16 }}>
              {q.fields.map((f) => (
                <div key={f.id} style={f.type === "textarea" || f.type === "choices" ? { gridColumn: "1 / -1" } : undefined}>
                  <KindField field={{ ...f, id: `${kind}-${f.id}` }} value={details[kind]?.[f.id]} onChange={(v) => setDetail(kind, f.id, v)} />
                </div>
              ))}
            </div>
          </section>
        )
      })}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", borderTop: `1px solid ${INK.line}`, paddingTop: 16 }}>
        <p role="status" style={{ ...TYPE.small, margin: 0, color: isComplete ? STATUS.good : INK.muted, display: "flex", alignItems: "center", gap: 6 }}>
          {isComplete ? <><CheckCircle2 size={16} aria-hidden="true" /> Objectives set</> : "Pick at least one kind and one goal to carry on."}
        </p>
        <div style={{ display: "flex", gap: 12 }}>
          {onSave && <button type="button" onClick={onSave} style={ui.button}>Save draft</button>}
          {onContinue && (
            <button type="button" onClick={onContinue} disabled={!isComplete} style={{ ...ui.primary, opacity: isComplete ? 1 : 0.5, cursor: isComplete ? "pointer" : "not-allowed" }}>
              Continue to Entity Overview <ArrowRight size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

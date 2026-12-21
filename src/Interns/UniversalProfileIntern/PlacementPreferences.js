/**
 * Track and formats (intern round, 21 Dec 2026), from the BIG Launch kit:
 * - two tracks: academic placement (WIL: the faculty sets learning goals and assesses) and independent placement
 *   (an agreed brief, a reference and a stipend);
 * - four formats: short projects, holiday work, part-time and fixed-term.
 * Saved in formData.placementPreferences. Matching reads the track and formats from the intern's summary.
 */
import React from "react"
import { BookOpenCheck, Briefcase, CalendarRange, Clock3, Sun, Zap } from "lucide-react"
import { ACCENTS, INK, RADIUS, STATUS, TYPE, ui } from "../../design/kit"

export const TRACKS = [
  { id: "academic", label: "Academic placement (WIL)", icon: BookOpenCheck, colour: ACCENTS.violet,
    text: "I must be placed before I graduate. My faculty sets the learning goals and assesses me." },
  { id: "independent", label: "Independent placement", icon: Briefcase, colour: ACCENTS.teal,
    text: "I want experience, a reference and a stipend. I deliver an agreed brief." },
]
export const FORMATS = [
  { id: "short", label: "Short projects", hint: "From 2 weeks", icon: Zap },
  { id: "holiday", label: "Holiday work", hint: "June/July and December", icon: Sun },
  { id: "parttime", label: "Part-time", hint: "2–5 hours a day, around lectures", icon: Clock3 },
  { id: "fixed", label: "Fixed-term", hint: "3 to 12 months", icon: CalendarRange },
]
export const trackLabel = (id) => (TRACKS.find((t) => t.id === id) || {}).label || ""
export const formatLabels = (ids = []) => FORMATS.filter((f) => ids.includes(f.id)).map((f) => f.label)

const choice = (on, colour) => ({
  textAlign: "left", display: "flex", gap: 12, alignItems: "flex-start", width: "100%", minHeight: 44,
  border: `2px solid ${on ? colour : INK.line}`, background: on ? `${colour}12` : INK.card, borderRadius: RADIUS.card,
  padding: 14, cursor: "pointer", fontFamily: "inherit", color: INK.ink,
})

export default function PlacementPreferences({ data = {}, updateData }) {
  const formats = Array.isArray(data.formats) ? data.formats : []
  const set = (patch) => updateData({ ...data, ...patch })
  const toggle = (id) => set({ formats: formats.includes(id) ? formats.filter((x) => x !== id) : [...formats, id] })
  return (
    <section aria-labelledby="track-heading" style={{ display: "grid", gap: 20 }}>
      <div>
        <h3 id="track-heading" style={{ ...TYPE.h3, margin: "0 0 4px", color: INK.ink }}>Your track</h3>
        <p style={{ margin: "0 0 12px", fontSize: 14, color: INK.body }}>Hosts see this first, so they know what you need from them.</p>
        <div role="radiogroup" aria-label="Your track" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
          {TRACKS.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={data.track === t.id} onClick={() => set({ track: t.id })} style={choice(data.track === t.id, t.colour)}>
              <span aria-hidden="true" style={{ width: 40, height: 40, borderRadius: RADIUS.control, background: t.colour, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><t.icon size={20} /></span>
              <span><strong style={{ display: "block", fontSize: 15 }}>{t.label}</strong><span style={{ fontSize: 14, color: INK.body }}>{t.text}</span></span>
            </button>
          ))}
        </div>
      </div>

      {data.track === "academic" && (
        <label style={ui.label}>
          What your faculty requires (optional)
          <textarea value={data.learningGoals || ""} onChange={(e) => set({ learningGoals: e.target.value.slice(0, 600) })} rows={3}
            placeholder="For example: 6 weeks of supervised work in marketing, a logbook and a host assessment" style={{ ...ui.field, resize: "vertical" }} />
          <span style={{ fontWeight: 400, color: INK.muted }}>Hosts commit to these before you start.</span>
        </label>
      )}

      <div>
        <h3 style={{ ...TYPE.h3, margin: "0 0 4px", color: INK.ink }}>How you can work</h3>
        <p style={{ margin: "0 0 12px", fontSize: 14, color: INK.body }}>Pick every format that fits your time.</p>
        <div role="group" aria-label="Formats" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
          {FORMATS.map((f) => {
            const on = formats.includes(f.id)
            return (
              <button key={f.id} type="button" aria-pressed={on} onClick={() => toggle(f.id)} style={choice(on, ACCENTS.copper)}>
                <f.icon size={18} aria-hidden="true" color={on ? ACCENTS.copper : INK.muted} style={{ flex: "none", marginTop: 2 }} />
                <span><strong style={{ display: "block", fontSize: 14 }}>{f.label}</strong><span style={{ fontSize: 13, color: INK.muted }}>{f.hint}</span></span>
              </button>
            )
          })}
        </div>
        {!formats.length && <p style={{ margin: "8px 0 0", fontSize: 13, color: STATUS.warn }}>Pick at least one, so we can match you.</p>}
      </div>
    </section>
  )
}

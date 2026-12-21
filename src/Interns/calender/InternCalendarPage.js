/**
 * My Calendar for interns (intern round, 21 Dec 2026). Uses the one shared calendar without changing it:
 * - Events for you: Charm School, industry masterclasses and public events, filterable, on top.
 * - The calendar below shows the intern's interviews, deadlines and events, and syncs like everyone else's.
 * Test accounts get intern samples (src/Interns/internSamples.js), never the SME's samples.
 */
import React, { useState } from "react"
import { CalendarPlus, GraduationCap, MapPin, Presentation, Sparkles, Users } from "lucide-react"
import UnifiedCalendar from "../../mos/preview/calendar"
import { MODULES } from "../../mos/preview/data"
import { useSharedCalendar } from "../../calendar/calendarStore"
import { ACCENTS, INK, KIT_CSS, RADIUS, TYPE, ui } from "../../design/kit"
import { INTERN_SAMPLE_CRITICAL, INTERN_SAMPLE_EXTERNAL, INTERN_SAMPLE_OTHER } from "../internSamples"

const KINDS = [
  { id: "charm", label: "Charm School", icon: Sparkles, colour: ACCENTS.plum },
  { id: "masterclass", label: "Masterclasses", icon: Presentation, colour: ACCENTS.petrol },
  { id: "public", label: "Public events", icon: Users, colour: ACCENTS.olive },
]
const kindOf = (e) => KINDS.find((k) => k.id === e.category) || KINDS[2]

export default function InternCalendarPage() {
  const cal = useSharedCalendar()
  const [kind, setKind] = useState("all")
  const today = new Date(new Date().toDateString())
  const events = [...(cal.demo ? INTERN_SAMPLE_OTHER : []), ...cal.events.filter((e) => e.kind !== "critical")]
    .filter((e) => e.date && e.date >= today).sort((a, b) => a.date - b.date)
  const shown = events.filter((e) => kind === "all" || kindOf(e).id === kind)
  const saved = [...(cal.demo ? [...INTERN_SAMPLE_CRITICAL, ...INTERN_SAMPLE_OTHER] : []), ...cal.events]
  const external = [...(cal.demo && cal.external.length === 0 ? INTERN_SAMPLE_EXTERNAL : []), ...cal.external]
  const tab = (on) => ({ ...ui.button, minHeight: 40, padding: "6px 14px", borderRadius: RADIUS.pill, background: on ? INK.ink : INK.card, color: on ? "#fff" : INK.ink, borderColor: on ? INK.ink : INK.line })

  return (
    <main style={{ background: INK.canvas, minHeight: "100%", padding: "24px clamp(12px, 3vw, 32px)", fontFamily: "Inter, sans-serif" }}>
      <style>{KIT_CSS}</style>
      <h1 style={{ ...TYPE.h1, margin: "0 0 4px", color: INK.ink }}>My Calendar</h1>
      <p style={{ margin: "0 0 18px", color: INK.body }}>Interviews, deadlines and events in one place. Sync it with Outlook, Google or Apple Calendar.</p>

      <section aria-labelledby="events-for-you" style={{ ...ui.card, padding: 20, marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 14 }}>
          <h2 id="events-for-you" style={{ ...TYPE.h3, margin: 0, color: INK.ink, flex: "1 1 160px" }}>Events for you</h2>
          <div role="group" aria-label="Filter events" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button type="button" aria-pressed={kind === "all"} onClick={() => setKind("all")} style={tab(kind === "all")}>All</button>
            {KINDS.map((k) => <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)} style={tab(kind === k.id)}><k.icon size={14} aria-hidden="true" /> {k.label}</button>)}
          </div>
        </div>
        {shown.length ? (
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 12 }}>
            {shown.map((e) => {
              const k = kindOf(e)
              return (
                <li key={e.id} style={{ border: `1px solid ${INK.line}`, borderTop: `4px solid ${k.colour}`, borderRadius: RADIUS.card, padding: 14, display: "grid", gap: 8, background: INK.card }}>
                  <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                    <span style={{ flex: "none", width: 48, textAlign: "center", borderRadius: RADIUS.control, background: `${k.colour}14`, padding: "6px 0" }}>
                      <span style={{ display: "block", fontSize: 11, fontWeight: 600, color: k.colour, textTransform: "uppercase" }}>{e.date.toLocaleDateString("en-ZA", { month: "short" })}</span>
                      <span style={{ display: "block", fontSize: 20, fontWeight: 700, color: INK.ink }}>{e.date.getDate()}</span>
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12, color: k.colour, fontWeight: 600 }}>{k.label}</div>
                      <h3 style={{ margin: 0, fontSize: 15, color: INK.ink, overflowWrap: "anywhere" }}>{e.title}</h3>
                    </div>
                  </div>
                  {e.where && <div style={{ fontSize: 13, color: INK.muted, display: "flex", gap: 6, alignItems: "center" }}><MapPin size={14} aria-hidden="true" /> {e.where}</div>}
                  {e.note && <p style={{ margin: 0, fontSize: 13, color: INK.body }}>{e.note}</p>}
                </li>
              )
            })}
          </ul>
        ) : (
          <p style={{ margin: 0, fontSize: 14, color: INK.body, display: "flex", gap: 8, alignItems: "center" }}><GraduationCap size={16} aria-hidden="true" /> No events in this group yet. Charm School dates, masterclasses and events from hosts and universities show here.</p>
        )}
        <p style={{ margin: "12px 0 0", fontSize: 13, color: INK.muted, display: "flex", gap: 6, alignItems: "center" }}><CalendarPlus size={14} aria-hidden="true" /> Use "Add an event" below for your own dates, such as exams.</p>
      </section>

      <UnifiedCalendar
        mods={MODULES} title="My calendar" showInternal={false} demo={false}
        external={external} saved={saved} governance={[]} team={cal.team} me={cal.me?.uid || ""}
        onAdd={cal.addEvent} onRemove={cal.removeEvent} onOpenMeeting={() => {}}
      />
    </main>
  )
}

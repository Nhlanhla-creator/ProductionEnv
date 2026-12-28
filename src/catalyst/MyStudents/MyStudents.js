/**
 * My Students, for universities (catalyst round step 3, 28 Dec 2026). Lists only the students who picked this
 * university on their intern profile and ticked "Share my progress". The server builds each row
 * (`/api/university/students`); this page never reads a student's own records.
 */
import React, { useEffect, useMemo, useState } from "react"
import { auth } from "../../firebaseConfig"
import { FONT, INK, KIT_CSS, RADIUS, ROLE, STATUS, TYPE, ui } from "../../design/kit"
import { GROUPS } from "../universityStudents"

export async function loadStudents() {
  const token = await auth.currentUser?.getIdToken()
  const r = await fetch("/api/university/students", { headers: { Authorization: `Bearer ${token}` } })
  const body = await r.json().catch(() => ({}))
  if (!r.ok || body.success === false) throw new Error(body.error || "Your students couldn't be loaded. Please try again.")
  return body
}

const TONE = { looking: INK.muted, interviewing: STATUS.info, placed: STATUS.good, finished: ROLE.accent }
const dash = (v) => v || "—"
const date = (v) => {
  const d = v ? new Date(v) : null
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" }) : dash(v)
}

export default function MyStudents() {
  const [data, setData] = useState(null)
  const [problem, setProblem] = useState("")
  const [group, setGroup] = useState("")
  const [open, setOpen] = useState("")

  const load = () => {
    setProblem("")
    loadStudents().then(setData).catch((e) => setProblem(e.message))
  }
  useEffect(() => {
    const stop = auth.onAuthStateChanged((u) => { if (u) load() })
    return stop
  }, [])

  const shown = useMemo(() => (data?.students || []).filter((s) => !group || s.group === group), [data, group])

  return (
    <main className="big-kit" style={{ padding: 24, fontFamily: FONT.body, display: "grid", gap: 20, maxWidth: 1200, alignContent: "start" }}>
      <style>{KIT_CSS + MS_CSS}</style>
      <header>
        <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>My Students</h1>
        <p style={{ ...TYPE.body, margin: "6px 0 0", color: INK.body }}>
          Students who chose your university on BIG and agreed to share their progress. They can stop sharing at any time.
        </p>
      </header>

      {problem && (
        <div role="alert" style={{ ...ui.card, padding: 16, borderColor: STATUS.bad, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ ...TYPE.body, color: STATUS.bad }}>{problem}</span>
          <button type="button" style={ui.button} onClick={load}>Try again</button>
        </div>
      )}
      {!data && !problem && <p role="status" style={{ ...TYPE.body, color: INK.muted }}>Loading your students…</p>}

      {data && (
        <>
          <div className="ms-tiles" role="group" aria-label="Students by stage">
            {GROUPS.map((g) => {
              const on = group === g.id
              return (
                <button key={g.id} type="button" aria-pressed={on} onClick={() => setGroup(on ? "" : g.id)} style={{ ...ui.card, textAlign: "left", padding: 16, cursor: "pointer", border: on ? `2px solid ${ROLE.action}` : ui.card.border }}>
                  <span style={{ display: "block", fontSize: 30, fontWeight: 600, color: INK.ink, lineHeight: 1.1 }}>{data.counts?.[g.id] || 0}</span>
                  <span style={{ ...TYPE.small, color: TONE[g.id] }}>{g.label}</span>
                </button>
              )
            })}
          </div>

          {data.students.length === 0 ? (
            <section style={{ ...ui.card, padding: 24 }}>
              <h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>No students are sharing with you yet</h2>
              <p style={{ ...TYPE.body, color: INK.body, margin: "6px 0 0" }}>
                Students choose their university on their BIG intern profile, under "Consent and share", and tick "Share my progress". Ask yours to do that, and they'll appear here.
              </p>
            </section>
          ) : (
            <section aria-label="Students" style={{ display: "grid", gap: 10, alignContent: "start" }}>
              {group && <p style={{ ...TYPE.small, color: INK.muted, margin: 0 }}>Showing {shown.length} of {data.students.length}. <button type="button" style={ui.quiet} onClick={() => setGroup("")}>Show all</button></p>}
              {shown.map((s) => (
                <article key={s.id} style={{ ...ui.card, padding: 16 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", alignItems: "baseline" }}>
                    <h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink, flex: "1 1 220px" }}>{s.name}</h2>
                    <span style={{ ...TYPE.meta, color: TONE[s.group], background: INK.canvas, borderRadius: RADIUS.pill, padding: "3px 10px" }}>{s.stageLabel}</span>
                  </div>
                  <dl className="ms-facts">
                    <div><dt>Studies</dt><dd>{[s.qualification, s.field].filter(Boolean).join(", ") || "—"}{s.year ? ` · ${s.year}` : ""}</dd></div>
                    <div><dt>Host</dt><dd>{dash(s.host)}{s.role ? ` · ${s.role}` : ""}</dd></div>
                    <div><dt>Dates</dt><dd>{s.startDate || s.endDate ? `${date(s.startDate)} to ${date(s.endDate)}` : "—"}</dd></div>
                    <div><dt>Email</dt><dd>{s.email ? <a href={`mailto:${s.email}`} style={{ color: ROLE.link }}>{s.email}</a> : "—"}</dd></div>
                  </dl>
                  {s.learningGoals && (
                    <div style={{ marginTop: 8 }}>
                      <button type="button" style={ui.quiet} aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? "" : s.id)}>
                        {open === s.id ? "Hide learning goals" : "Learning goals"}
                      </button>
                      {open === s.id && <p style={{ ...TYPE.body, color: INK.body, margin: "6px 0 0", whiteSpace: "pre-wrap" }}>{s.learningGoals}</p>}
                    </div>
                  )}
                </article>
              ))}
            </section>
          )}
          <p style={{ ...TYPE.small, color: INK.muted, margin: 0 }}>Host assessments will show here in a later update.</p>
        </>
      )}
    </main>
  )
}

const MS_CSS = `
.ms-tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; align-items: start; }
@media (max-width: 720px) { .ms-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.ms-facts { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px 16px; margin: 10px 0 0; }
.ms-facts dt { font-size: 12px; font-weight: 500; color: ${INK.muted}; }
.ms-facts dd { margin: 2px 0 0; font-size: 14px; color: ${INK.ink}; overflow-wrap: anywhere; }
`

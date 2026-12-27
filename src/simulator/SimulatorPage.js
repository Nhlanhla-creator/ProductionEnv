/** BIG admin: runs journeys between made-up members on the test site and shows a tick or cross for each step. */
import React, { useEffect, useMemo, useRef, useState } from "react"
import { Check, Circle, Loader2, Minus, Play, X } from "lucide-react"
import { ACCENTS, FONT, INK, KIT_CSS, STATUS, TYPE, ui } from "../design/kit"
import { INTERNS, INTERNSHIPS } from "./cast"
import { INTERNSHIP } from "./journeys/internship"
import { checkInternMatching } from "./matching"
import { FAIL, PASS, RUNNING, runJourney, SKIPPED } from "./run"
import { call, openSession } from "./session"

const LANES = { host: { label: "Host", color: ACCENTS.teal }, intern: { label: "Intern", color: ACCENTS.violet }, stranger: { label: "Someone else", color: ACCENTS.slate } }
const LOOK = {
  [PASS]: { Icon: Check, color: STATUS.good, soft: STATUS.goodSoft, word: "Passed" },
  [FAIL]: { Icon: X, color: STATUS.bad, soft: STATUS.badSoft, word: "Failed" },
  [RUNNING]: { Icon: Loader2, color: STATUS.info, soft: STATUS.infoSoft, word: "Running" },
  [SKIPPED]: { Icon: Minus, color: INK.muted, soft: INK.canvas, word: "Not run" },
}
const IDLE = { Icon: Circle, color: INK.muted, soft: INK.canvas, word: "Not run yet" }
const CSS = `${KIT_CSS}
.sim-lanes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px 12px; list-style: none; margin: 0; padding: 0; }
.sim-spin { animation: sim-spin 1s linear infinite; } @keyframes sim-spin { to { transform: rotate(360deg); } }
.sim-lane-tag { display: none; }
@media (max-width: 760px) { .sim-lanes { grid-template-columns: minmax(0, 1fr); } .sim-lanes > li { grid-column: 1 !important; } .sim-heads { display: none !important; } .sim-lane-tag { display: inline !important; } }`

const Mark = ({ look, size = 28 }) => (
  <span role="img" aria-label={look.word} style={{ width: size, height: size, borderRadius: 999, background: look.soft, color: look.color, display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
    <look.Icon size={size * 0.57} className={look.word === "Running" ? "sim-spin" : ""} aria-hidden="true" />
  </span>
)

function Matching() {
  const pairs = useMemo(checkInternMatching, [])
  const good = pairs.filter((p) => p.ok).length
  return (
    <section style={{ ...ui.card, padding: 20, minWidth: 0 }}>
      <h2 style={{ ...TYPE.h2, margin: 0, color: INK.ink }}>Intern matching</h2>
      <p style={{ ...TYPE.small, margin: "4px 0 14px", color: good === pairs.length ? STATUS.good : STATUS.bad, fontWeight: 600 }}>{good} of {pairs.length} pairs score as they should</p>
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "separate", borderSpacing: 6, width: "100%", minWidth: 520, fontSize: 13 }}>
          <thead><tr><td />{INTERNS.map((i) => <th key={i.id} scope="col" style={{ textAlign: "left", color: INK.body, fontWeight: 600, padding: "0 4px" }}>{i.name}</th>)}</tr></thead>
          <tbody>{INTERNSHIPS.map((job) => (
            <tr key={job.id}><th scope="row" style={{ textAlign: "left", color: INK.body, fontWeight: 500, paddingRight: 8 }}>{job.title}</th>
              {INTERNS.map((i) => {
                const p = pairs.find((x) => x.internId === i.id && x.jobId === job.id)
                return <td key={i.id} style={{ background: !p.ok ? STATUS.badSoft : p.right ? STATUS.goodSoft : INK.canvas, borderRadius: 8, padding: "10px 12px", color: INK.ink }}>
                  <strong>{p.intern}%</strong>{p.right && <span style={{ color: STATUS.good }}> right match</span>}{p.host !== p.intern && <span style={{ color: STATUS.bad }}> host sees {p.host}%</span>}</td>
              })}</tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  )
}

export default function SimulatorPage() {
  const [ready, setReady] = useState(null) // null while checking, then { ok, problem, leftovers }
  const [results, setResults] = useState([])
  const [busy, setBusy] = useState("")
  const [note, setNote] = useState("")
  const live = useRef(true)
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])
  const check = () => call("status").then((r) => ({ ok: true, leftovers: r.leftovers }), (e) => ({ ok: false, problem: e.message, problems: e.problems || [] })).then((r) => live.current && setReady(r))
  useEffect(() => { check() }, [])

  const { steps, title, sides } = INTERNSHIP
  const run = async () => {
    setNote(""); setResults([]); setBusy("Setting up the made-up members…")
    let session
    try {
      session = await openSession()
      if (live.current) setBusy("Running…")
      await runJourney(steps, session.members, (r) => live.current && setResults(r))
    } catch (e) { if (live.current) setNote(`The run couldn't start. ${e.message}`) }
    if (session) {
      if (live.current) setBusy("Cleaning up…")
      try { await session.close(); if (live.current) setNote("Everything this run made has been removed.") } catch { if (live.current) setNote("The run is done, but some made-up records are still there. Use Remove leftovers.") }
    }
    if (live.current) { setBusy(""); check() }
  }
  const clear = async () => {
    setBusy("Removing leftovers…")
    try { const { removed } = await call("clear", {}); setNote(`Removed ${removed} unfinished ${removed === 1 ? "run" : "runs"}.`) } catch (e) { setNote(e.message) }
    setBusy(""); check()
  }

  const passed = results.filter((r) => r.state === PASS).length
  const failed = results.filter((r) => r.state === FAIL).length
  return (
    <main className="big-kit" style={{ padding: "24px clamp(16px, 3vw, 32px)", background: INK.canvas, minHeight: "100vh", fontFamily: FONT.body, color: INK.body, display: "grid", gap: 20, alignContent: "start" }}>
      <style>{CSS}</style>
      <header>
        <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>Simulator</h1>
        <p style={{ ...TYPE.body, margin: "6px 0 0", maxWidth: 640 }}>Made-up members try the real site for you. No emails are sent, and everything they make is removed afterwards.</p>
      </header>

      <section style={{ ...ui.card, padding: 20, minWidth: 0 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <h2 style={{ ...TYPE.h2, margin: 0, color: INK.ink }}>{title}</h2>
            <p role="status" style={{ ...TYPE.small, margin: "4px 0 0", fontWeight: 600, color: failed ? STATUS.bad : passed === steps.length ? STATUS.good : INK.muted }}>
              {busy || (results.length ? `${passed} of ${steps.length} steps passed${failed ? `, ${failed} failed` : ""}` : `${steps.length} steps, about a minute`)}
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {ready?.leftovers > 0 && <button type="button" onClick={clear} disabled={!!busy} style={{ ...ui.button, minHeight: 44 }}>Remove leftovers ({ready.leftovers})</button>}
            <button type="button" onClick={run} disabled={!!busy || !ready?.ok} style={{ ...ui.primary, minHeight: 44, opacity: busy || !ready?.ok ? 0.55 : 1 }}><Play size={16} aria-hidden="true" />{results.length ? "Run again" : "Run"}</button>
          </div>
        </div>
        <div aria-hidden="true" style={{ height: 8, borderRadius: 999, background: INK.line, overflow: "hidden", display: "flex", margin: "14px 0 18px" }}>
          <span style={{ width: `${(passed / steps.length) * 100}%`, background: STATUS.good }} /><span style={{ width: `${(failed / steps.length) * 100}%`, background: STATUS.bad }} />
        </div>
        {ready && !ready.ok && (
          <div role="alert" style={{ background: STATUS.warnSoft, color: INK.ink, borderRadius: 8, padding: "10px 14px", margin: "0 0 14px" }}>
            {ready.problem}
            {ready.problems.length > 0 && <>
              <ul style={{ margin: "6px 0", paddingLeft: 20, overflowWrap: "anywhere" }}>{ready.problems.map((p) => <li key={p}>{p}</li>)}</ul>
              Correct them, redeploy, then reload this page.
            </>}
          </div>
        )}
        {note && <p role="status" style={{ background: STATUS.infoSoft, color: INK.ink, borderRadius: 8, padding: "10px 14px", margin: "0 0 14px" }}>{note}</p>}
        <div className="sim-heads" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12, marginBottom: 8 }}>
          {Object.entries(LANES).map(([who, l]) => <div key={who} style={{ borderTop: `4px solid ${l.color}`, paddingTop: 8 }}><strong style={{ color: INK.ink }}>{l.label}</strong>{who !== "stranger" && <div style={{ fontSize: 12, color: INK.muted }}>{sides[who]}</div>}</div>)}
        </div>
        <ol className="sim-lanes">
          {steps.map((s, i) => {
            const r = results[i]
            const look = LOOK[r?.state] || IDLE
            return (
              <li key={s.id} style={{ gridColumn: Object.keys(LANES).indexOf(s.who) + 1, border: `1px solid ${r?.state === FAIL ? STATUS.bad : INK.line}`, borderLeft: `4px solid ${LANES[s.who].color}`, borderRadius: 10, padding: "10px 12px", background: INK.card, display: "flex", gap: 10, minWidth: 0 }}>
                <Mark look={look} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14, color: INK.ink, fontWeight: 600 }}>{i + 1}. <span className="sim-lane-tag">{LANES[s.who].label}: </span>{s.title}</div>
                  {r?.detail && <div style={{ fontSize: 13, color: r.state === FAIL ? STATUS.bad : INK.muted, overflowWrap: "anywhere" }}>{r.detail}</div>}
                </div>
              </li>
            )
          })}
        </ol>
      </section>
      <Matching />
    </main>
  )
}

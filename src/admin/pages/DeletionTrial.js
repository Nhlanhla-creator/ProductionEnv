/**
 * The deletion trial, on the test site only (28 Dec 2026): makes a member up whose 30 days have passed, and after
 * "Remove personal data" shows what was kept, what went and whether anything personal is left. Server: backend/deletion/trial.js.
 */
import React, { useCallback, useEffect, useState } from "react"
import { auth } from "../../firebaseConfig"
import { INK, STATUS, TYPE, ui } from "../../design/kit"
import { samplesAllowed } from "../../utils/siteMode"

async function ask(path, method = "POST") {
  const token = await auth.currentUser?.getIdToken()
  const r = await fetch(`/api/deletion/trial${path}`, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, ...(method === "POST" ? { body: "{}" } : {}) })
  const body = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(body.error || "The server didn't answer. Try again.")
  return body
}
const STATE = { kept: "Kept, nothing personal", gone: "Removed", same: "Kept as it was" }
const TAP = { minHeight: 44 }

/** `changed` goes up each time the list above it changes, so the result shows straight after a removal. */
export default function DeletionTrial({ changed, onChange }) {
  const [trials, setTrials] = useState([])
  const [busy, setBusy] = useState("")
  const [problem, setProblem] = useState("")
  const allowed = samplesAllowed()

  const load = useCallback(async () => {
    try { setTrials((await ask("", "GET")).trials) } catch (e) { setProblem(e.message) }
  }, [])
  useEffect(() => { if (allowed) load() }, [allowed, load, changed])
  if (!allowed) return null

  const run = async (path, word) => {
    setBusy(word); setProblem("")
    try { await ask(path); await load(); onChange() } catch (e) { setProblem(e.message) }
    setBusy("")
  }
  const waiting = trials.some((t) => !t.removed)
  return (
    <section aria-label="Deletion trial" style={{ ...ui.card, padding: 18, maxWidth: 900, display: "grid", gap: 12 }}>
      <div>
        <div style={{ ...TYPE.h3, color: INK.ink }}>Try it on a made-up member</div>
        <p style={{ ...TYPE.small, margin: "4px 0 0" }}>
          {waiting ? "Trial Bakery is ready in the list on this page. Press \"Remove personal data\" on it, and the result shows here." : trials.length ? "This is what the removal left. Clear the trial when you have seen it, so its figures don't stay on the test site." : "Test site only. Makes a member called Trial Bakery whose 30 days have passed."}
        </p>
      </div>
      {problem && <div role="alert" style={{ background: STATUS.badSoft, color: "#A32A21", borderRadius: 8, padding: 12 }}>{problem}</div>}
      {trials.filter((t) => t.removed).map((t) => {
        const wrong = t.rows.filter((r) => !r.ok).length
        return (
          <div key={t.uid} style={{ display: "grid", gap: 6 }}>
            <div role="status" style={{ fontWeight: 600, color: INK.ink }}>{wrong ? `${wrong} of ${t.rows.length} checks failed` : `All ${t.rows.length} checks passed`}</div>
            {t.rows.map((r) => (
              <div key={r.what} style={{ display: "flex", gap: 12, flexWrap: "wrap", borderTop: `1px solid ${INK.line}`, paddingTop: 6, ...TYPE.small }}>
                <span style={{ background: r.ok ? STATUS.goodSoft : STATUS.badSoft, color: r.ok ? INK.ink : "#A32A21", borderRadius: 999, padding: "2px 10px", fontWeight: 600 }}>{r.ok ? "Pass" : "Fail"}</span>
                <span style={{ minWidth: 220, color: INK.ink }}>{r.what}</span>
                <span>{!r.ok && r.left.length ? `Still says: ${r.left.join(", ")}` : STATE[r.state]}</span>
              </div>
            ))}
          </div>
        )
      })}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {!trials.length && <button type="button" disabled={!!busy} onClick={() => run("/start", "start")} style={{ ...ui.button, ...TAP }}>{busy === "start" ? "Working…" : "Make a trial member"}</button>}
        {trials.length > 0 && <button type="button" disabled={!!busy} onClick={() => run("/clear", "clear")} style={{ ...ui.button, ...TAP }}>{busy === "clear" ? "Working…" : "Clear the trial"}</button>}
      </div>
    </section>
  )
}

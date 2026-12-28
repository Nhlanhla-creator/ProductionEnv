/**
 * BIG admin: accounts and roles being deleted (ADM-11). Restore any time in the 30 days;
 * from day 30, "Remove personal data" keeps the anonymous record for BIG Insights and My Portfolio.
 * Plan: claude/account-deletion-plan.md.
 */
import React, { useCallback, useEffect, useState } from "react"
import { FONT, INK, KIT_CSS, STATUS, TYPE, ui } from "../../design/kit"
import { loadPendingDeletions, restoreRoles, removePersonalData, roleLabel, formatDay } from "../../utils/accountDeletion"
import DeletionTrial from "./DeletionTrial"
import { askServerToSaveSummary } from "../../services/companySummary"

const TAP = { minHeight: 44 }
const STAGE = {
  signIn: { label: "Can still sign in", bg: STATUS.infoSoft, fg: STATUS.info },
  hidden: { label: "Closed", bg: STATUS.warnSoft, fg: STATUS.warn },
  due: { label: "Due for removal", bg: STATUS.badSoft, fg: STATUS.bad },
}

export default function PendingDeletion() {
  const [items, setItems] = useState(null)
  const [busy, setBusy] = useState("")
  const [problem, setProblem] = useState("")
  const [done, setDone] = useState("")
  const [loads, setLoads] = useState(0)

  const load = useCallback(async () => {
    try { setItems(await loadPendingDeletions()); setLoads((n) => n + 1) } catch (e) { setProblem(`We couldn't load the list (${e?.code || e?.message || "no connection"}).`) }
  }, [])
  useEffect(() => { load() }, [load])

  const restore = async (item, roles) => {
    if (!window.confirm(`Restore ${roles.map(roleLabel).join(", ")} for ${item.name}? They can sign in again and other members see them again.`)) return
    setBusy(item.uid); setDone(""); setProblem("")
    try { await restoreRoles(item.uid, roles); await askServerToSaveSummary(item.uid); setDone(`Restored ${item.name}.`) } catch (e) { setProblem(`Not restored: ${e?.message || e}`) }
    setBusy(""); load()
  }
  const remove = async (item, roles) => {
    if (!window.confirm(`Remove the personal data of ${item.name} (${roles.map(roleLabel).join(", ")})?\n\nNames, contact details, documents, messages and free text go for good. Figures stay without a name. Payment records are kept as they are. This can't be undone.`)) return
    setBusy(item.uid); setDone(""); setProblem("")
    try {
      const r = await removePersonalData(item.uid)
      setDone(`${item.name}: ${r.records} records removed or made anonymous, ${r.linked} other members' records updated, ${r.messages} messages and ${r.files} files removed${r.tenders ? `, ${r.tenders} tender records dealt with` : ""}.${r.signInRemoved ? " The sign-in account was deleted too." : ""}${!r.finished ? ` Not finished, so it stays in this list to try again. Not done: ${r.problems.join("; ")}` : r.problems.length ? ` Not done: ${r.problems.join("; ")}` : ""}`)
    } catch (e) { setProblem(e?.message || "Nothing was removed.") }
    setBusy(""); load()
  }

  return (
    <div className="big-kit" style={{ padding: 24, background: INK.canvas, minHeight: "100vh", fontFamily: FONT.body, color: INK.body, display: "grid", gap: 16, alignContent: "start" }}>
      <style>{KIT_CSS}</style>
      <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>Pending deletion</h1>
      <p style={{ ...TYPE.body, margin: 0, maxWidth: 680 }}>
        Members and BIG admins can delete one or more roles, or a whole account. For 7 days the member can still sign in and keep it. From day 7 to day 30 it's closed, and only you can restore it. From day 30, remove the personal data: the anonymous figures stay in BIG Insights and My Portfolio.
      </p>
      {problem && <div role="alert" style={{ background: STATUS.badSoft, color: "#A32A21", borderRadius: 8, padding: 14, maxWidth: 680 }}>{problem}</div>}
      {done && <div role="status" style={{ ...ui.card, padding: 16, maxWidth: 680 }}>{done}</div>}
      {items === null && !problem && <div role="status">Loading…</div>}
      {items && items.length === 0 && <div style={{ ...ui.card, padding: 18, maxWidth: 680 }}>Nothing is waiting to be deleted.</div>}
      {items && items.map((item) => {
        const due = item.roles.filter((r) => r.stage === "due").map((r) => r.role)
        return (
          <section key={item.uid} style={{ ...ui.card, padding: 18, maxWidth: 900, display: "grid", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div>
                <div style={{ ...TYPE.h3, color: INK.ink }}>{item.name}</div>
                {item.email && item.email !== item.name && <div style={{ ...TYPE.small, color: INK.muted }}>{item.email}</div>}
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" disabled={busy === item.uid} onClick={() => restore(item, item.roles.map((r) => r.role))} style={{ ...ui.button, ...TAP }}>Restore</button>
                {due.length > 0 && <button type="button" disabled={busy === item.uid} onClick={() => remove(item, due)} style={{ ...ui.primary, background: STATUS.bad, borderColor: STATUS.bad, ...TAP }}>{busy === item.uid ? "Working…" : "Remove personal data"}</button>}
              </div>
            </div>
            {item.roles.map((r) => {
              const s = STAGE[r.stage] || STAGE.signIn
              return (
                <div key={r.role} style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", borderTop: `1px solid ${INK.line}`, paddingTop: 10 }}>
                  <span style={{ fontWeight: 600, color: INK.ink, minWidth: 160 }}>{roleLabel(r.role)}</span>
                  <span style={{ background: s.bg, color: s.fg, borderRadius: 999, padding: "3px 10px", fontSize: 12, fontWeight: 600 }}>{s.label}</span>
                  <span style={{ ...TYPE.small }}>
                    Deleted {r.deletedAt ? formatDay(r.deletedAt) : "earlier"} by {r.deletedBy === "admin" ? "BIG" : "the member"} · {r.stage === "due" ? "removal due now" : `removed on ${formatDay(r.removeOn)} (${r.daysToRemoval} days)`}
                  </span>
                </div>
              )
            })}
          </section>
        )
      })}
      <DeletionTrial changed={loads} onChange={load} />
    </div>
  )
}

/** Admin: moves ID numbers and home addresses out of company profiles. Check first, then one company, then the rest. */
import React, { useState } from "react"
import { FONT, INK, KIT_CSS, STATUS, TYPE, ui } from "../../design/kit"
import { cleanCopy, moveProfile, scan } from "./moveRegisters"
import { saveEverySummary } from "../../services/companySummary"
import { countMissing, createMissing } from "./internSummaries"

const Tile = ({ n, label, tone }) => <div style={{ ...ui.card, padding: 18, flex: "1 1 160px" }}><div style={{ fontSize: 30, fontWeight: 600, color: tone || INK.ink }}>{n}</div><div style={{ fontSize: 13, color: INK.muted }}>{label}</div></div>
const TAP = { minHeight: 44 }

function InternSummaries() {
  const [found, setFound] = useState(null)
  const [busy, setBusy] = useState("")
  const [done, setDone] = useState("")
  const check = async () => { setBusy("Checking…"); try { setFound(await countMissing()) } catch (e) { setDone(`We couldn't check (${e?.code || "no connection"}).`) } setBusy("") }
  const run = async () => {
    if (!window.confirm(`Create matching summaries for ${found.missing.length} interns? They will show to companies with their first name and initial, and no contact details.`)) return
    setBusy("Creating…"); const r = await createMissing(found.missing); setDone(`Created ${r.made}.${r.failed.length ? ` Not created: ${r.failed.join(", ")}` : ""}`); setBusy(""); check()
  }
  return (
    <section style={{ display: "grid", gap: 12, marginTop: 24 }}>
      <h2 style={{ ...TYPE.h2, margin: 0, color: INK.ink }}>Intern summaries</h2>
      <p style={{ ...TYPE.body, margin: 0, maxWidth: 640 }}>Companies match against a short summary of each intern, never the full profile. Interns who saved their profile before 21 Dec 2026 don't have one yet. Checking changes nothing.</p>
      <div><button type="button" disabled={!!busy} onClick={check} style={{ ...ui.button, ...TAP }}>{found ? "Check again" : "Check interns"}</button></div>
      {busy && <div role="status">{busy}</div>}
      {found && <div style={{ display: "flex", flexWrap: "wrap", gap: 12, maxWidth: 600 }}><Tile n={found.interns} label="Intern profiles" /><Tile n={found.missing.length} label="Without a summary" tone={found.missing.length ? STATUS.warn : STATUS.good} /></div>}
      {found?.missing.length > 0 && <div><button type="button" disabled={!!busy} onClick={run} style={{ ...ui.primary, ...TAP }}>Create the missing summaries</button></div>}
      {done && <div role="status">{done}</div>}
    </section>
  )
}

/** Fills in the summaries without waiting for the daily job. Safe to press again: unchanged ones are left alone. */
export function CompanySummaries() {
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null)
  const [problem, setProblem] = useState("")
  const run = async () => {
    setBusy(true); setProblem(""); setDone(null)
    try { setDone(await saveEverySummary()) } catch (e) { setProblem(e.message) }
    setBusy(false)
  }
  return (
    <section style={{ display: "grid", gap: 12, marginTop: 24 }}>
      <h2 style={{ ...TYPE.h2, margin: 0, color: INK.ink }}>Company summaries</h2>
      <p style={{ ...TYPE.body, margin: 0, maxWidth: 640 }}>The short version of each company that other members will see: no contact details, exact turnover, tax numbers or files. This creates the missing ones and updates the rest. Profiles don't change.</p>
      <div><button type="button" disabled={busy} onClick={run} style={{ ...ui.button, ...TAP }}>{busy ? "Working…" : "Create or update summaries"}</button></div>
      {problem && <div role="alert" style={{ color: STATUS.bad }}>{problem}</div>}
      {done && <div role="status" style={{ display: "flex", flexWrap: "wrap", gap: 12, maxWidth: 900 }}>
        <Tile n={done.saved} label="Created or updated" tone={STATUS.good} />
        <Tile n={done.same} label="No change needed" />
        <Tile n={done.removed} label="Removed" />
        <Tile n={done.failed} label="Failed" tone={done.failed ? STATUS.bad : STATUS.good} />
        <Tile n={done.offeringsLost ?? "–"} label="Offerings that didn't carry over" tone={done.offeringsLost ? STATUS.bad : STATUS.good} />
        <Tile n={done.offeringsBlank ?? "–"} label="Only blank offering rows, so not in supplier matches" />
      </div>}
    </section>
  )
}

export default function ProfilePrivacyMove() {
  const [found, setFound] = useState(null)
  const [busy, setBusy] = useState("")
  const [problem, setProblem] = useState("")
  const [done, setDone] = useState(null)

  const check = async () => {
    setBusy("Checking…"); setProblem("")
    try { setFound(await scan()) } catch (e) { setProblem(`We couldn't check the profiles (${e?.code || "no connection"}). Nothing was changed.`) }
    setBusy("")
  }
  const run = async (limit) => {
    const list = found.todo.slice(0, limit)
    const copies = limit === 1 ? [] : found.copies
    let people = 0; let companies = 0; let cleaned = 0; const failed = []
    for (const p of list) {
      setBusy(`Moving ${companies + failed.length + 1} of ${list.length}…`)
      try { people += await moveProfile(p.id); companies += 1 } catch (e) { failed.push(`${p.id} (${e?.code || "error"})`) }
    }
    for (const c of copies) {
      setBusy(`Cleaning copies, ${cleaned + 1} of ${copies.length}…`)
      try { await cleanCopy(c); cleaned += 1 } catch (e) { failed.push(`${c.name}/${c.id} (${e?.code || "error"})`) }
    }
    setDone({ people, companies, cleaned, failed })
    await check()
  }
  const left = found ? found.todo.length : 0
  const clean = found && !left && !found.copies.length && !found.unread.length

  return (
    <div className="big-kit" style={{ padding: 24, background: INK.canvas, minHeight: "100vh", fontFamily: FONT.body, color: INK.body, display: "grid", gap: 16, alignContent: "start" }}>
      <style>{KIT_CSS}</style>
      <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>Profile privacy</h1>
      <p style={{ ...TYPE.body, margin: 0, maxWidth: 640 }}>Moves the ID numbers and home addresses of shareholders and directors into a private record that only the company and BIG admins can open. Checking changes nothing.</p>
      <div><button type="button" onClick={check} disabled={!!busy} style={{ ...(found ? ui.button : ui.primary), ...TAP }}>{found ? "Check again" : "Check the profiles"}</button></div>
      {busy && <div role="status">{busy}</div>}
      {problem && <div role="alert" style={{ background: STATUS.badSoft, color: "#A32A21", borderRadius: 8, padding: 14 }}>{problem}</div>}
      {found && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, maxWidth: 900 }}>
          <Tile n={found.profiles} label="Company profiles" />
          <Tile n={left} label="Still hold private details" tone={left ? STATUS.bad : STATUS.good} />
          <Tile n={found.todo.reduce((s, p) => s + p.people, 0)} label="People to move" />
          <Tile n={found.copies.length} label="Analysis copies to clean" tone={found.copies.length ? STATUS.bad : STATUS.good} />
        </div>
      )}
      {found?.unread.length > 0 && <div style={{ color: STATUS.warn }}>Could not check: {found.unread.join(", ")}.</div>}
      {clean && <div role="status" style={{ background: STATUS.goodSoft, color: "#1F5A41", borderRadius: 8, padding: 14, maxWidth: 640 }}>All clear. No profile or analysis copy holds an ID number or home address.</div>}
      {found && !clean && (left > 0 || found.copies.length > 0) && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {left > 0 && <button type="button" disabled={!!busy} onClick={() => run(1)} style={{ ...ui.primary, ...TAP }}>Move one company first</button>}
          <button type="button" disabled={!!busy} onClick={() => { if (window.confirm(`Move the private details of ${left} companies and clean ${found.copies.length} analysis copies?`)) run(Infinity) }} style={{ ...ui.button, ...TAP }}>Move them all</button>
        </div>
      )}
      {done && <div role="status" style={{ ...ui.card, padding: 16, maxWidth: 640 }}>Moved {done.people} people in {done.companies} {done.companies === 1 ? "company" : "companies"}, and cleaned {done.cleaned} copies.{done.failed.length > 0 && <div style={{ color: STATUS.bad, marginTop: 8, overflowWrap: "anywhere" }}>Not moved, still as they were: {done.failed.join(", ")}</div>}</div>}
      <CompanySummaries />
      <InternSummaries />
    </div>
  )
}

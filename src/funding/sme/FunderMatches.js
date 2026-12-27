/**
 * Funder matches as a Smart Table (Platform QA brief v2, 5.2: funder, instrument, funding range, match relevance,
 * key eligibility, deadline), plus the adjusted BIG Score against each funder. Clicking the score opens the
 * breakdown. Fit and eligibility come from the matching engine; this page never makes up a score.
 */
import React, { useState } from "react"
import { BRAND, INK, STATUS, TYPE, RADIUS, ui } from "../../design/kit"
import SmartTable from "../../components/smartTable/SmartTable"
import { getInstrumentLabel } from "../models/instruments"
import AdjustedScorePanel from "./AdjustedScorePanel"
import { Monogram, FitSignal, ScoreChange, FunderScale, FunderBars } from "./visuals"

const rand = (n) => (n >= 1e6 ? `R${(n / 1e6).toLocaleString("en-ZA", { maximumFractionDigits: 1 })}m` : `R${Math.round(n / 1e3).toLocaleString("en-ZA")}k`)
const range = (m) => `${rand(m.ticketMin)} to ${rand(m.ticketMax)}`
const dateLabel = (m) => {
  if (!m.deadline) return m.rolling ? "Open all year" : "Not given"
  const d = new Date(m.deadline)
  const days = Math.ceil((d - new Date()) / 86400000)
  return `${d.toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" })}${days <= 14 ? ` (${days} day${days === 1 ? "" : "s"})` : ""}`
}
// Funding types by family, so debt, equity and grants read apart at a glance.
const TYPE_TONE = (id = "") => (/equity|convertible|safe/.test(id) ? ["#4E3F7A", "#EEEBF6"] : /grant/.test(id) ? ["#3F6630", "#EAF2E4"] : ["#1F5F6E", STATUS.infoSoft])
const FIT = { high: ["Strong fit", STATUS.good, STATUS.goodSoft], medium: ["Good fit", "#1F5F6E", STATUS.infoSoft], low: ["Weak fit", INK.muted, "#F1F1F1"] }
const ELIG = { eligible: ["Meets criteria", STATUS.good], provisional: ["Check criteria", "#8A5300"], ineligible: ["Doesn't meet criteria", STATUS.bad] }
const Pill = ({ c, b, children }) => <span style={{ display: "inline-block", fontSize: 12, fontWeight: 600, color: c, background: b, borderRadius: RADIUS.pill, padding: "3px 10px", whiteSpace: "nowrap" }}>{children}</span>

export default function FunderMatches({ matches, closedCount = 0, sample, sampleScores, onApply, title = "Funder matches" }) {
  const [open, setOpen] = useState(null)
  const fmt = (n) => (Math.round(n * 10) / 10).toFixed(1)
  const big = matches[0]?.result?.bigScore

  const columns = [
    { key: "funder", label: "Funder", width: 260, pinned: true, sortValue: (m) => m.funder, exportValue: (m) => `${m.funder}: ${m.opportunity}`, wrap: true,
      render: (m) => (
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <Monogram name={m.funder} size={34} />
          <div style={{ display: "grid", gap: 1, minWidth: 0 }}>
            <strong style={{ color: INK.ink, fontWeight: 600 }}>{m.funder}</strong>
            <span style={{ ...TYPE.small, color: INK.muted }}>{m.opportunity}</span>
          </div>
        </div>
      ) },
    { key: "instrument", label: "Funding type", width: 200, filter: "options", sortValue: (m) => getInstrumentLabel(m.instrument), wrap: true,
      render: (m) => <span style={{ display: "inline-block", fontSize: 13, fontWeight: 600, color: TYPE_TONE(m.instrument)[0], background: TYPE_TONE(m.instrument)[1], borderRadius: 6, padding: "3px 8px" }}>{getInstrumentLabel(m.instrument)}</span> },
    { key: "range", label: "Funding range", width: 150, sortValue: (m) => m.ticketMax, exportValue: range, render: range },
    { key: "fit", label: "Match relevance", width: 150, filter: "options", sortValue: (m) => m.fitScore, exportValue: (m) => FIT[m.fit]?.[0],
      hint: "From the matching engine: how well this funder's mandate fits your request.",
      render: (m) => <span title={(m.fitReasons || []).join(". ")}><FitSignal fit={m.fit} /></span> },
    { key: "adjusted", label: "Your BIG Score for this funder", width: 200, sortValue: (m) => m.result?.adjusted, exportValue: (m) => m.result?.adjusted,
      hint: "Your pillar scores, weighted the way this funder judges an organisation. Click to see how.",
      render: (m) => {
        const r = m.result
        if (r?.status !== "assessed") return <span style={{ color: INK.muted }}>Not assessed</span>
        return (
          <button type="button" onClick={() => setOpen(m)} aria-label={`Your BIG Score for ${m.funder}: ${fmt(r.adjusted)}. See how it was calculated`}
            style={{ all: "unset", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8, padding: "4px 10px 4px 12px", borderRadius: RADIUS.pill, border: `1px solid ${INK.line}`, background: "#FBFAF7" }}>
            <strong style={{ fontSize: 17, color: INK.ink }}>{fmt(r.adjusted)}</strong>
            <ScoreChange delta={r.delta} />
            <span aria-hidden="true" style={{ color: BRAND.oldCopper, fontWeight: 700 }}>›</span>
          </button>
        )
      } },
    { key: "eligibility", label: "Key eligibility", width: 230, filter: "options", sortValue: (m) => ELIG[m.eligibility]?.[0], wrap: true,
      hint: "The main criterion, and whether your profile shows you meet it. A strong score doesn't confirm eligibility.",
      render: (m) => { const [l, c] = ELIG[m.eligibility] || ELIG.provisional; return <div style={{ display: "grid", gap: 2 }}><span style={{ color: c, fontWeight: 600, fontSize: 13 }}>{l}</span>{m.keyCriteria && <span style={{ ...TYPE.small, color: INK.muted }}>{m.keyCriteria}</span>}</div> } },
    { key: "deadline", label: "Deadline", width: 160, sortValue: (m) => m.deadline || "9999", exportValue: dateLabel,
      render: (m) => { const soon = m.deadline && (new Date(m.deadline) - new Date()) / 86400000 <= 14; return soon ? <Pill c={STATUS.bad} b={STATUS.badSoft}>{dateLabel(m)}</Pill> : <span>{dateLabel(m)}</span> } },
    { key: "tasks", label: "Still to provide", width: 140, defaultVisible: false, sortValue: (m) => m.mandatoryTasks, render: (m) => `${m.mandatoryTasks} item${m.mandatoryTasks === 1 ? "" : "s"}` },
  ]

  const strong = matches.filter((m) => m.fit === "high").length
  const best = matches.filter((m) => m.result?.status === "assessed").sort((a, b) => b.result.adjusted - a.result.adjusted)[0]
  const soon = matches.filter((m) => m.deadline && (new Date(m.deadline) - new Date()) / 86400000 <= 14).length
  const Tile = ({ n, label, tone }) => (
    <div style={{ flex: "1 1 120px", background: tone[1], borderRadius: RADIUS.card, padding: "12px 14px", display: "grid", gap: 2 }}>
      <span style={{ fontSize: 26, fontWeight: 700, color: tone[0], lineHeight: 1.1 }}>{n}</span>
      <span style={{ fontSize: 13, color: INK.body }}>{label}</span>
    </div>
  )
  return (
    <div style={{ display: "grid", gap: 14 }}>
      {sample && (
        <div role="note" style={{ background: STATUS.infoSoft, borderRadius: RADIUS.card, padding: "10px 14px", ...TYPE.small, color: INK.body }}>
          {sampleScores ? "These are sample funders and sample BIG Score pillars, to show how matching will work." : "These are sample funders while funder matching is being connected. Your pillar scores and BIG's weights are real; the funders and their weights are examples."}
          {" You can't apply to a sample funder; Apply opens when real funders are listed."}
        </div>
      )}
      {matches.length > 0 && (
        <section aria-label="Your funder matches at a glance" style={{ border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, padding: 16, display: "grid", gap: 12, background: INK.card }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Tile n={matches.length} label="funders matched" tone={[INK.ink, INK.canvas]} />
            <Tile n={strong} label="strong fits" tone={[STATUS.good, STATUS.goodSoft]} />
            {best && <Tile n={fmt(best.result.adjusted)} label={`best score, with ${best.funder.split(" ")[0]}`} tone={[BRAND.oldCopper, "#F6EDE5"]} />}
            {soon > 0 && <Tile n={soon} label="closing in 14 days" tone={[STATUS.bad, STATUS.badSoft]} />}
          </div>
          <style>{`.fm-scale{display:block}.fm-bars{display:none}@media (max-width:640px){.fm-scale{display:none}.fm-bars{display:grid}}`}</style>
          <div className="fm-scale"><FunderScale matches={matches} big={big} onPick={setOpen} /></div>
          <div className="fm-bars"><FunderBars matches={matches} big={big} onPick={setOpen} /></div>
        </section>
      )}
      <SmartTable
        id="opportunities.funderMatches"
        title={title}
        columns={columns}
        rows={matches}
        rowKey="opportunityId"
        defaultSort={[{ key: "fit", dir: "desc" }]}
        search={{ placeholder: "Search funders", text: (m) => `${m.funder} ${m.opportunity} ${getInstrumentLabel(m.instrument)}` }}
        exportName="Funder matches"
        rowActionsLabel=""
        rowActions={sample ? undefined : (m) => <button type="button" onClick={() => onApply?.(m)} style={{ ...ui.button, padding: "6px 14px" }}>{m.eligibility === "ineligible" ? "View" : "Apply"}</button>}
        empty={<span>No funder matches yet. Finish a funding request in My Requests and we'll match it.</span>}
      />
      {closedCount > 0 && <p style={{ margin: 0, ...TYPE.small, color: INK.muted }}>{closedCount} closed call{closedCount > 1 ? "s are" : " is"} hidden. Closed calls are kept in your history, not your matches.</p>}
      {open && <AdjustedScorePanel match={open} result={open.result} onClose={() => setOpen(null)} />}
    </div>
  )
}

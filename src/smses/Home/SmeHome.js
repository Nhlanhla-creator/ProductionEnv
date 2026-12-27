/**
 * Home for every SME/NGO, whatever their plan (product owner, 27 Dec 2026). They land here after sign-in.
 * It is about the whole dashboard; running the business day to day stays on the Growth Suite landing page.
 */
import React, { useState } from "react"
import { Link, Navigate } from "react-router-dom"
import { ChevronRight } from "lucide-react"
import { INK, TYPE } from "../../design/kit"
import { Activity, card, Changes, ComingUp, h2, HOME_CSS, HomeHeader, InTouch, link, Priorities, ScoreCard } from "../../shared/home/HomeParts"
import { activity, changes, inTouch, PERIODS, periodStart, planTools, priorities, summary } from "./homeModel"
import { useHome } from "./useHome"

const PERIOD_WORDS = { visit: "since your last visit", 7: "in the last 7 days", 30: "in the last 30 days" }

function PlanCard({ plan, tools, canChange }) {
  const status = plan.sponsor ? `Sponsored by ${plan.sponsor}` : plan.until ? `Free trial until ${plan.until}` : ""
  return (
    <section aria-labelledby="hm-plan" style={card}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 16px", alignItems: "center", marginBottom: 12 }}>
        <div style={{ flex: "1 1 220px" }}>
          <h2 id="hm-plan" style={h2}>What you get with {plan.label}</h2>
          {(status || plan.added.length > 0) && <p style={{ margin: "2px 0 0", fontSize: 14, color: INK.body }}>{[status, plan.added.length > 0 && `Added: ${plan.added.join(", ")}`].filter(Boolean).join(". ")}</p>}
        </div>
        {canChange && <Link to="/billing/subscriptions" style={link}>My plan</Link>}
      </div>
      <ul className="hm-tools">
        {tools.map((t) => (
          <li key={t.id}>
            <Link to={t.to} className="hm-link" style={{ display: "flex", gap: 8, alignItems: "center", minHeight: 64, height: "100%", boxSizing: "border-box", padding: "10px 14px", border: `1px solid ${INK.line}`, borderRadius: 12, background: "#fff", color: INK.ink, textDecoration: "none" }}>
              <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", fontSize: 15, fontWeight: 600 }}>{t.label}</b><span style={{ fontSize: 13, color: INK.muted }}>{t.text}</span></span>
              <ChevronRight size={18} color={INK.muted} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

const Block = ({ h, colour = "#fff" }) => <div style={{ height: h, borderRadius: 16, background: colour, border: `1px solid ${INK.line}`, boxSizing: "border-box" }} />

export default function SmeHome() {
  const h = useHome()
  const [chosen, setChosen] = useState("")
  // Someone looking in on an SME/NGO (a funder or facilitator) doesn't see its private Home.
  const lookingIn = sessionStorage.getItem("viewingSMEId") && (sessionStorage.getItem("investorViewMode") === "true" || sessionStorage.getItem("viewOrigin") === "cmf")
  if (h.signedOut || lookingIn) return <Navigate to={h.signedOut ? "/auth" : "/profile"} replace />
  if (h.loading) {
    return (
      <main className="hm" aria-busy="true"><style>{HOME_CSS}</style>
        <p role="status" style={{ ...TYPE.h3, margin: 0 }}>Getting your Home ready…</p>
        <div className="hm-main"><div className="hm-col"><Block h={230} colour="#D3D2CE" /><Block h={260} /></div><div className="hm-col"><Block h={170} /><Block h={220} /></div></div>
      </main>
    )
  }
  const { org, conversations, coming, sees } = h
  const period = chosen || (org.previous ? "visit" : "7")
  const from = periodStart(period, org.previous)
  const reads = sees("messages")
  const threads = reads ? conversations : []
  const people = inTouch(threads)
  const docs = sees("documents") ? org.docs : []
  const profile = sees("profile") ? org.profile : null
  const trial = sees("billing") ? org.trial : null
  const scoreTo = org.ngo ? "/donor-readiness" : "/dashboard"
  const tiles = activity({ conversations: threads, coming, from }).filter((t) => (t.id === "week" ? sees("calendar") : reads))
  const top = priorities({ people, docs, profile, trial })
  const changed = changes({ conversations: threads, me: h.uid, scoreMoves: sees("dashboard") && !org.ngo ? org.history : [], docs, profile, trial, from, scoreTo })
  const tools = org.plan ? planTools(org.plan, sees, { ...h.notes, ...(org.filed ? { documents: `${org.filed} on file, expiry dates watched` } : {}) }) : []
  const contacted = tiles.find((t) => t.id === "people")?.value || 0
  const name = org.name.includes("@") ? "" : org.name.trim().split(/\s+/)[0]
  return (
    <main className="hm big-kit">
      <style>{HOME_CSS}</style>
      <HomeHeader name={name} periods={PERIODS.filter((p) => p.id !== "visit" || org.previous)} period={period} onPeriod={setChosen}
        text={reads ? summary({ people: contacted, waiting: people.filter((p) => p.waiting).length, periodWords: PERIOD_WORDS[period] }) : "Here's what's new."} />
      <div className="hm-main">
        <div className="hm-col">
          <Priorities list={top} />
          {reads && <InTouch people={people.slice(0, 4)} failed={h.mailFailed} empty={<>Nobody has contacted you yet. {sees("profile") && <Link to="/profile">A complete profile helps people find you.</Link>}</>} />}
        </div>
        <div className="hm-col">
          {sees("dashboard") && (org.ngo
            ? <ScoreCard title="Donor readiness" score={null} text="See where you stand and what funders ask for." action="See my readiness" to={scoreTo} />
            : <ScoreCard title="My BIG Score" score={org.score} text={org.score === null ? "Open it once to see where you stand." : "See what moves it up."} action={org.score === null ? "See my score" : "Improve my score"} to={scoreTo} />)}
          {sees("calendar") && <ComingUp events={coming} />}
        </div>
      </div>
      {tiles.length > 0 && <Activity tiles={tiles} />}
      <Changes changes={changed} />
      {tools.length > 0 && <PlanCard plan={org.plan} tools={tools} canChange={sees("billing")} />}
    </main>
  )
}

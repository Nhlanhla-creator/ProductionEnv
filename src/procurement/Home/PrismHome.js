/**
 * BIG Prism Home (prototype approved by the product owner, 23 Dec 2026).
 * What needs the corporate now, its modules, and what's coming up. Its own saved records only, never samples.
 */
import { Link } from "react-router-dom"
import { ArrowRight, CheckCircle2 } from "lucide-react"
import { BRAND, INK, KIT_CSS, RADIUS, TYPE, ui } from "../../design/kit"
import { firstName, greeting } from "../../advisors/advisorModel"
import { publicId, useMyPublished } from "../../opportunities/corporateTenders"
import { auth } from "../../firebaseConfig"
import { GOALS, MODULES, daysTo, isOpenTender, needsYou } from "../data/modules"
import { profileProgress } from "../data/profileSteps"
import { usePrismGoals } from "../hooks/usePrismGoals"
import { usePrismRecords } from "../hooks/prismRecords"

const card = { ...ui.card, padding: 20, minWidth: 0 }
const h2 = { ...TYPE.h2, margin: 0, color: INK.ink }
const colourOf = (id) => MODULES.find((m) => m.id === id)?.colour
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const dueOf = (t) => t.revisedDueDate || t.dueDate

function Ring({ value }) {
  const c = 2 * Math.PI * 42
  return (
    <svg width="104" height="104" viewBox="0 0 104 104" role="img" aria-label={`Profile ${value}% complete`} style={{ flex: "none" }}>
      <circle cx="52" cy="52" r="42" fill="none" stroke="#5B4A42" strokeWidth="10" />
      <circle cx="52" cy="52" r="42" fill="none" stroke={BRAND.heatheredGrey} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(value / 100) * c} ${c}`} transform="rotate(-90 52 52)" />
      <text x="52" y="52" dominantBaseline="central" textAnchor="middle" fontSize="22" fontWeight="700" fill="#FFFFFF">{value}%</text>
    </svg>
  )
}

function ModuleCard({ module: m, figure, unit, note, action, bars = [], chosen }) {
  const body = (
    <>
      <div style={{ background: m.colour, color: "#FFFFFF", padding: "12px 18px", fontWeight: 600 }}>{m.label}</div>
      <div style={{ padding: 18, display: "grid", gap: 10 }}>
        {m.soon ? (
          <>
            <strong style={{ fontSize: 20, color: INK.ink }}>Opening soon</strong>
            <span style={{ fontSize: 13, color: INK.muted }}>{chosen ? "We've saved your choice. It will show here when it opens." : "Add it to your goals and we'll show it here when it opens."}</span>
          </>
        ) : (
          <>
            {figure !== undefined && <span><strong style={{ fontSize: 34, lineHeight: 1, color: INK.ink }}>{figure}</strong> {unit}</span>}
            {bars.some((b) => b.n > 0) && (
              <span aria-hidden="true" style={{ display: "flex", gap: 4, height: 10 }}>
                {bars.filter((b) => b.n > 0).map((b) => <span key={b.key} style={{ flex: `${b.n} 1 0`, borderRadius: 4, background: b.colour }} />)}
              </span>
            )}
            <span style={{ fontSize: 13, color: INK.muted }}>{note}</span>
            <span style={ui.quiet}>{action} <ArrowRight size={14} aria-hidden="true" /></span>
          </>
        )}
      </div>
    </>
  )
  const style = { ...ui.card, display: "block", overflow: "hidden", color: INK.body, textDecoration: "none" }
  return m.soon ? <div style={style}>{body}</div> : <Link to={m.to || m.route} style={style}>{body}</Link>
}

export default function PrismHome() {
  const { goals, modules, profile, loading } = usePrismGoals()
  const tenders = usePrismRecords("tenders")
  const programmes = usePrismRecords("programmes")
  const requests = usePrismRecords("requests")
  const shortlist = usePrismRecords("shortlist")
  const uid = auth.currentUser?.uid || null
  const shared = useMyPublished(uid)

  const page = { background: INK.canvas, minHeight: "100%", padding: "24px clamp(12px, 3vw, 32px) 48px", boxSizing: "border-box", fontFamily: TYPE.body.fontFamily, fontSize: 15, color: INK.body, display: "grid", gap: 24, alignContent: "start" }

  if (loading || [tenders, programmes, requests, shortlist].some((r) => r.loading)) {
    return (
      <main style={page} aria-busy="true">
        <p role="status" style={{ margin: 0, fontWeight: 600, color: INK.ink }}>Getting your dashboard ready…</p>
        <div style={{ height: 170, borderRadius: RADIUS.card, background: INK.line }} />
      </main>
    )
  }

  const open = tenders.records.filter((t) => isOpenTender(t))
  const members = programmes.records.reduce((n, p) => n + (p.members || []).length, 0)
  const todo = needsYou({ tenders: tenders.records, requests: requests.records, published: Object.fromEntries(tenders.records.map((t) => [t.id, shared[publicId(uid, t.id)]])) })
  const progress = profileProgress(goals, profile)
  const contact = firstName(profile?.organisation?.primaryContact?.name)
  const coming = open.filter((t) => daysTo(dueOf(t)) !== null).sort((a, b) => daysTo(dueOf(a)) - daysTo(dueOf(b))).slice(0, 4)

  const figures = {
    procurement: open.length || shortlist.records.length || tenders.records.length
      ? {
          figure: open.length,
          unit: open.length === 1 ? "open tender" : "open tenders",
          note: `${count(shortlist.records.length, "supplier")} shortlisted`,
          action: "Open tenders",
          bars: [{ key: "open", n: open.length, colour: colourOf("procurement") }, { key: "closed", n: tenders.records.length - open.length, colour: INK.line }],
        }
      : { figure: 0, unit: "open tenders", note: "Nothing here yet", action: "Find your first supplier", to: "/procurement/matches" },
    esd: { figure: members, unit: members === 1 ? "supplier supported" : "suppliers supported", note: programmes.records.length ? count(programmes.records.length, "programme") : "Nothing here yet", action: programmes.records.length ? "Open programmes" : "Set up a programme" },
    reports: { note: "Results from your saved records", action: "Open reports" },
  }

  const [heroText, heroLabel, heroTo] = !goals.length
    ? ["Tell us what you want to do and we'll set up your dashboard.", "Choose your goals", "/procurement/profile"]
    : todo.length
    ? [`${count(todo.length, "thing")} ${todo.length === 1 ? "needs" : "need"} you now.`, todo[0].action, todo[0].route]
    : progress < 100
    ? ["Nothing is waiting for you. Finish your profile for better matches.", "Finish our profile", "/procurement/profile"]
    : ["Nothing is waiting for you.", "See preferred suppliers", "/procurement/matches"]

  return (
    <main className="big-kit" style={page}>
      <style>{KIT_CSS}</style>
      <section style={{ background: BRAND.birch, color: BRAND.merino, borderRadius: RADIUS.card, padding: "28px clamp(20px, 3vw, 32px)", display: "flex", flexWrap: "wrap", gap: 24, alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ flex: "1 1 280px", display: "grid", gap: 12, justifyItems: "start" }}>
          <h1 style={{ ...TYPE.h1, margin: 0, color: "#FFFFFF" }}>{greeting()}{contact ? `, ${contact}` : ""}</h1>
          <span style={{ fontSize: 17 }}>{heroText}</span>
          <Link to={heroTo} style={{ ...ui.button, minHeight: 48, padding: "0 22px", background: BRAND.merino, borderColor: BRAND.merino, color: BRAND.birch }}>{heroLabel}</Link>
        </div>
        <Link to="/procurement/profile" style={{ display: "flex", alignItems: "center", gap: 14, color: BRAND.merino, textDecoration: "none", fontSize: 14 }}>
          <Ring value={progress} /> <span style={{ maxWidth: 120 }}>of your profile is done</span>
        </Link>
      </section>

      {todo.length > 0 ? (
        <section aria-labelledby="needs" style={card}>
          <h2 id="needs" style={{ ...h2, marginBottom: 14 }}>Needs you now</h2>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
            {todo.slice(0, 5).map((t) => (
              <li key={t.id} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", border: `1px solid ${INK.line}`, borderRadius: RADIUS.card, padding: 14 }}>
                <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: 4, background: colourOf(t.module), flex: "none" }} />
                <span style={{ flex: "1 1 200px", minWidth: 0 }}><strong style={{ color: INK.ink, overflowWrap: "anywhere" }}>{t.title}</strong><br /><span style={{ fontSize: 14 }}>{t.text}</span></span>
                <Link to={t.route} style={{ ...ui.primary, minHeight: 44 }}>{t.action}</Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="modules" style={{ display: "grid", gap: 14 }}>
        <h2 id="modules" style={h2}>Your modules</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 212px), 1fr))", gap: 16 }}>
          {modules.map((m) => { const { to, ...rest } = figures[m.id] || {}; return <ModuleCard key={m.id} module={{ ...m, to }} chosen={goals.some((g) => GOALS.find((x) => x.id === g)?.module === m.id)} {...rest} /> })}
        </div>
      </section>

      <section aria-labelledby="coming" style={{ display: "grid", gap: 14 }}>
        <h2 id="coming" style={h2}>Coming up</h2>
        {coming.length ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 230px), 1fr))", gap: 12 }}>
            {coming.map((t) => {
              const [y, mo, d] = dueOf(t).split("-").map(Number)
              return (
                <Link key={t.id} to="/procurement/requests" style={{ ...ui.card, padding: 14, display: "flex", gap: 14, alignItems: "center", color: INK.ink, textDecoration: "none" }}>
                  <span style={{ flex: "none", width: 54, borderRadius: RADIUS.control, textAlign: "center", color: "#FFFFFF", padding: "6px 0", background: colourOf("procurement") }}>
                    <span style={{ display: "block", fontSize: 12 }}>{new Date(y, mo - 1, d).toLocaleDateString("en-ZA", { month: "short" })}</span>
                    <strong style={{ display: "block", fontSize: 22, lineHeight: 1.1 }}>{d}</strong>
                  </span>
                  <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>Tender closes: {t.tenderName || "Untitled"}</span>
                </Link>
              )
            })}
          </div>
        ) : (
          <p style={{ ...card, margin: 0, display: "flex", gap: 10, alignItems: "center" }}><CheckCircle2 size={18} aria-hidden="true" /> No dates yet. Tender closing dates show here.</p>
        )}
      </section>
    </main>
  )
}

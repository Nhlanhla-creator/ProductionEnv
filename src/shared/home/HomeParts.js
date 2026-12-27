/**
 * The shared parts of a Home page, in the order agreed for every dashboard (27 Dec 2026):
 * greeting, top priorities, who's been in touch, activity, what changed, then the dashboard's own cards and Coming up.
 * Each dashboard passes its own words and records. Used by the SME/NGO Home first.
 */
import React from "react"
import { Link } from "react-router-dom"
import { ArrowRight, CheckCircle2, ChevronRight, CircleAlert, TrendingDown, TrendingUp } from "lucide-react"
import { ACCENTS, BRAND, INK, KIT_CSS, RADIUS, ROLE, STATUS, TYPE, ui } from "../../design/kit"

export const HOME_CSS = `${KIT_CSS}
.hm{background:${INK.canvas};min-height:calc(100vh - 72px);padding:24px clamp(14px,3vw,32px) 48px;box-sizing:border-box;font-family:Inter,sans-serif;color:${INK.ink};display:grid;gap:20px;align-content:start}
.hm ul,.hm ol{list-style:none;margin:0;padding:0}
.hm-main{display:grid;gap:20px;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);align-items:start}
.hm-col{display:grid;gap:20px;min-width:0}
.hm-tiles{display:grid;gap:14px;grid-template-columns:repeat(4,minmax(0,1fr))}
.hm-three{display:grid;gap:14px;grid-template-columns:repeat(3,minmax(0,1fr))}
.hm-tools{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(min(100%,210px),1fr))}
.hm-row{display:flex;flex-wrap:wrap;gap:12px;align-items:center}
.hm a.hm-link:hover{border-color:${INK.muted}}
@media(max-width:1000px){.hm-main{grid-template-columns:minmax(0,1fr)}.hm-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}.hm-three{grid-template-columns:minmax(0,1fr)}}
@media(max-width:560px){.hm-row>a{width:100%}.hm-seg{width:100%}.hm-seg>*{flex:1}}`

const wrap = { overflowWrap: "anywhere" }
export const card = { ...ui.card, padding: 20, minWidth: 0, boxSizing: "border-box" }
export const h2 = { ...TYPE.h3, margin: 0, color: INK.ink }
export const act = { ...ui.button, minHeight: 44, boxSizing: "border-box" }
export const actFirst = { ...ui.primary, minHeight: 44, boxSizing: "border-box" }
export const link = { ...ui.quiet, minHeight: 44 }
const COLOURS = [ACCENTS.violet, ACCENTS.teal, ACCENTS.petrol, ACCENTS.copper, ACCENTS.plum, ACCENTS.olive]
const initials = (name) => String(name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?"
const colourFor = (name) => COLOURS[[...String(name)].reduce((n, x) => n + x.charCodeAt(0), 0) % COLOURS.length]
export const greeting = (hour = new Date().getHours()) => (hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening")
export function ago(at, now = new Date()) {
  const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((day(now) - day(new Date(at))) / 864e5)
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : days < 7 ? `${days} days ago` : new Date(at).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" })
}

export function HomeHeader({ name, text, periods, period, onPeriod }) {
  return (
    <header style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-end" }}>
      <div style={{ flex: "1 1 280px", minWidth: 0 }}>
        <h1 style={{ ...TYPE.h1, fontWeight: 700, margin: 0, ...wrap }}>{greeting()}{name ? `, ${name}` : ""}</h1>
        <p style={{ margin: "6px 0 0", fontSize: 15, color: INK.body }}>{text}</p>
      </div>
      <div role="group" aria-label="Show activity from" className="hm-seg" style={{ display: "flex", background: INK.line, borderRadius: RADIUS.card, padding: 4, boxSizing: "border-box" }}>
        {periods.map((p) => <button key={p.id} type="button" aria-pressed={period === p.id} onClick={() => onPeriod(p.id)} style={{ minHeight: 44, padding: "0 14px", border: 0, borderRadius: 9, background: period === p.id ? "#fff" : "transparent", color: INK.ink, fontFamily: "inherit", fontSize: 14, fontWeight: 600, whiteSpace: "nowrap", cursor: "pointer" }}>{p.label}</button>)}
      </div>
    </header>
  )
}

export function Priorities({ list }) {
  return (
    <section aria-labelledby="hm-top" style={{ background: BRAND.birch, color: "#fff", borderRadius: 16, padding: "20px 22px 12px" }}>
      <h2 id="hm-top" style={{ ...TYPE.h2, margin: "0 0 12px", color: "#fff" }}>Your top priorities</h2>
      {list.length ? (
        <ol>
          {list.map((p, i) => (
            <li key={p.id} style={{ borderTop: "1px solid #5D4F48" }}>
              <Link to={p.to} style={{ display: "flex", gap: 14, alignItems: "center", minHeight: 64, padding: "10px 0", boxSizing: "border-box", color: "#fff", textDecoration: "none" }}>
                <span aria-hidden="true" style={{ flex: "none", width: 34, height: 34, borderRadius: "50%", background: BRAND.merino, color: BRAND.birch, fontWeight: 700, display: "grid", placeItems: "center" }}>{i + 1}</span>
                <span style={{ flex: 1, minWidth: 0, ...wrap }}><b style={{ display: "block", fontSize: 15, fontWeight: 600 }}>{p.title}</b><span style={{ fontSize: 13, color: "#EFEBE3" }}>{p.text}</span></span>
                <ChevronRight size={20} aria-hidden="true" style={{ flex: "none" }} />
              </Link>
            </li>
          ))}
        </ol>
      ) : <p style={{ display: "flex", gap: 10, alignItems: "center", margin: "0 0 12px", fontSize: 15 }}><CheckCircle2 size={20} aria-hidden="true" />Nothing needs you right now.</p>}
    </section>
  )
}

export function InTouch({ people, allTo = "/messages", empty, failed }) {
  return (
    <section aria-labelledby="hm-touch" style={card}>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}><h2 id="hm-touch" style={{ ...h2, flex: 1 }}>Who's been in touch</h2><Link to={allTo} style={link}>All messages</Link></div>
      {failed ? <p role="alert" style={{ margin: "8px 0 0", color: STATUS.bad, fontSize: 14 }}>We couldn't load your messages. Reload the page to try again.</p>
        : people.length ? (
          <ul>
            {people.map((p) => (
              <li key={p.id} className="hm-row" style={{ borderTop: `1px solid ${INK.line}`, padding: "14px 0" }}>
                <span aria-hidden="true" style={{ flex: "none", width: 44, height: 44, borderRadius: RADIUS.card, background: colourFor(p.name), color: "#fff", display: "grid", placeItems: "center", fontWeight: 700, fontSize: 14 }}>{initials(p.name)}</span>
                <div style={{ flex: "1 1 190px", minWidth: 0, ...wrap }}>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>{p.name} {p.role && <span style={{ fontWeight: 400, color: INK.muted }}>{p.role}</span>}</div>
                  <div style={{ fontSize: 14, color: INK.body, marginTop: 2 }}>{p.text}</div>
                  {p.at > 0 && <div style={{ fontSize: 13, color: INK.muted, marginTop: 2 }}>{ago(p.at)}</div>}
                </div>
                <Link to={p.to} aria-label={`${p.action}: ${p.name}`} style={{ ...(p.waiting && p.kind !== "read" ? actFirst : act), minWidth: 104 }}>{p.action}</Link>
              </li>
            ))}
          </ul>
        ) : <div style={{ borderTop: `1px solid ${INK.line}`, paddingTop: 14, marginTop: 8, fontSize: 14, color: INK.body }}>{empty}</div>}
    </section>
  )
}

export function Activity({ tiles }) {
  return (
    <section aria-label="Activity" className="hm-tiles">
      {tiles.map((t, i) => {
        const top = Math.max(1, ...(t.bars || []))
        return (
          <Link key={t.id} to={t.to} className="hm-link" style={{ ...card, padding: 16, color: INK.ink, textDecoration: "none", display: "grid", gap: 6, alignContent: "start" }}>
            <span style={{ fontSize: 14, color: INK.body }}>{t.label}</span>
            <span style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 8 }}>
              <b style={{ fontSize: 32, lineHeight: 1 }}>{t.value}</b>
              {t.value > 0 && t.bars && <svg aria-hidden="true" width="64" height="30" viewBox="0 0 64 30">{t.bars.map((n, j) => <rect key={j} x={j * 11} y={30 - Math.max(3, (n / top) * 30)} width="8" height={Math.max(3, (n / top) * 30)} rx="2" fill={n ? COLOURS[i % COLOURS.length] : INK.line} />)}</svg>}
            </span>
            <span style={{ fontSize: 13, color: INK.muted, ...wrap }}>{t.note}</span>
          </Link>
        )
      })}
    </section>
  )
}

const KINDS = [
  { id: "highlights", label: "Highlights", icon: TrendingUp, ink: STATUS.good, bg: STATUS.goodSoft, none: "No highlights in this period" },
  { id: "lowlights", label: "Lowlights", icon: TrendingDown, ink: "#8A5300", bg: STATUS.warnSoft, none: "No lowlights in this period" },
  { id: "issues", label: "Issues", icon: CircleAlert, ink: STATUS.bad, bg: STATUS.badSoft, none: "No issues" },
]
const SHOW = 4
export function Changes({ changes }) {
  return (
    <section aria-labelledby="hm-changed" style={{ display: "grid", gap: 12 }}>
      <h2 id="hm-changed" style={h2}>What changed</h2>
      <div className="hm-three">
        {KINDS.map(({ id, label, icon: Icon, ink, bg, none }) => {
          const list = changes[id] || []
          return (
            <section key={id} aria-label={label} style={{ ...ui.card, overflow: "hidden", minWidth: 0 }}>
              <h3 style={{ display: "flex", gap: 10, alignItems: "center", margin: 0, padding: "12px 16px", background: bg, fontSize: 16, fontWeight: 700, color: INK.ink }}><Icon size={20} color={ink} aria-hidden="true" />{label}<span style={{ marginLeft: "auto", color: ink }}>{list.length}</span></h3>
              {list.length ? (
                <ul style={{ padding: "2px 16px 8px" }}>
                  {list.slice(0, SHOW).map((x, i) => (
                    <li key={x.id} style={{ borderTop: i ? `1px solid ${INK.line}` : 0 }}>
                      <Link to={x.to} style={{ display: "block", minHeight: 44, padding: "10px 0", boxSizing: "border-box", color: INK.ink, textDecoration: "none", ...wrap }}><b style={{ display: "block", fontSize: 15, fontWeight: 600, lineHeight: 1.4 }}>{x.title}</b><span style={{ fontSize: 13, color: INK.body }}>{x.text}</span></Link>
                    </li>
                  ))}
                  {list.length > SHOW && <li style={{ fontSize: 13, color: INK.muted, padding: "6px 0" }}>and {list.length - SHOW} more</li>}
                </ul>
              ) : <p style={{ margin: 0, padding: 16, fontSize: 14, color: INK.muted }}>{none}</p>}
            </section>
          )
        })}
      </div>
    </section>
  )
}

export function ScoreCard({ title, score, text, action, to }) {
  const r = 38, c = 2 * Math.PI * r
  return (
    <section aria-label={title} style={{ ...card, display: "grid", gap: 14 }}>
      <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
        {score !== null && (
          <svg role="img" aria-label={`${title}: ${score} out of 100`} width="88" height="88" viewBox="0 0 92 92" style={{ flex: "none" }}>
            <circle cx="46" cy="46" r={r} fill="none" stroke={INK.line} strokeWidth="10" />
            <circle cx="46" cy="46" r={r} fill="none" stroke={ACCENTS.teal} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(Math.min(100, Math.max(0, score)) / 100) * c} ${c}`} transform="rotate(-90 46 46)" />
            <text x="46" y="55" textAnchor="middle" fontSize="26" fontWeight="700" fill={INK.ink} fontFamily="Inter, sans-serif">{score}</text>
          </svg>
        )}
        <div style={{ minWidth: 0 }}><h2 style={h2}>{title}</h2><p style={{ margin: "4px 0 0", fontSize: 14, lineHeight: 1.45, color: INK.body }}>{text}</p></div>
      </div>
      <Link to={to} style={act}>{action}</Link>
    </section>
  )
}

export function ComingUp({ events, to = "/calendar" }) {
  return (
    <section aria-labelledby="hm-soon" style={card}>
      <h2 id="hm-soon" style={{ ...h2, marginBottom: 8 }}>Coming up</h2>
      {events.length ? (
        <ul>
          {events.slice(0, 4).map((e) => (
            <li key={e.id || `${e.title}-${e.at.getTime()}`} style={{ display: "flex", gap: 14, alignItems: "center", padding: "8px 0" }}>
              <span style={{ flex: "none", width: 52, textAlign: "center", background: ROLE.tagBg, borderRadius: RADIUS.card, padding: "6px 0" }}><b style={{ display: "block", fontSize: 19 }}>{e.at.getDate()}</b><span style={{ fontSize: 12, color: BRAND.oldCopper }}>{e.at.toLocaleDateString("en-ZA", { month: "short" })}</span></span>
              <span style={{ minWidth: 0, ...wrap }}><b style={{ display: "block", fontSize: 15, fontWeight: 600 }}>{e.title}</b><span style={{ fontSize: 13, color: INK.muted }}>{[e.time, e.with].filter(Boolean).join(", ") || "All day"}</span></span>
            </li>
          ))}
        </ul>
      ) : <p style={{ margin: 0, fontSize: 14, color: INK.body }}>Nothing booked yet.</p>}
      <Link to={to} style={{ ...link, marginTop: 6 }}>Open My Calendar<ArrowRight size={15} aria-hidden="true" /></Link>
    </section>
  )
}

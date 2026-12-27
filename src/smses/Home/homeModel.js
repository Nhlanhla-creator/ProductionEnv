/**
 * What an SME/NGO's Home shows, worked out from saved records. No Firebase here, so it can be tested on its own.
 *
 * - The order is the Home standard agreed on 27 Dec 2026: priorities, who's been in touch, activity, what changed.
 * - "Your plan" lists only what the organisation's plan and added modules include. Nothing locked is shown.
 * - Nothing is guessed: a record that isn't there leaves its line out.
 */
import { NGO_GOAL_EARN_INCOME, NGO_GOAL_TELL_STORY } from "../ngo/ngoMenu"
import { bookedInvite, bookedTime, isQuoteRequest, openSlots, timeOf } from "../../messages/model"

export const DAY = 864e5
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const date = (v) => (!v ? null : v.toDate ? v.toDate() : v instanceof Date ? v : new Date(v))
const ms = (v) => { const d = date(v); return d && !Number.isNaN(d.getTime()) ? d.getTime() : 0 }
const dayText = (d) => d.toLocaleDateString("en-ZA", { day: "numeric", month: "long" })
const chat = (id) => `/messages?with=${encodeURIComponent(id)}`

/* ---------- When they were last here ---------- */
const VISIT_GAP = 30 * 60000 // reloading the page is not a new visit
/** The record to keep, from the one kept before. `previous` is the visit before this one. */
export function nextVisit(kept, now = Date.now()) {
  if (!kept?.current) return { current: now, previous: null }
  return now - kept.current > VISIT_GAP ? { current: now, previous: kept.current } : { ...kept, current: now }
}
export const PERIODS = [{ id: "visit", label: "Last visit" }, { id: "7", label: "7 days" }, { id: "30", label: "30 days" }]
export const periodStart = (id, previous, now = Date.now()) => (id === "visit" && previous ? previous : now - (id === "30" ? 30 : 7) * DAY)

/* ---------- The plan ---------- */
const has = (plan, id) => plan.modules.has(id)
const earns = (c) => !c.ngo || c.goals.has(NGO_GOAL_EARN_INCOME)
/**
 * `section` is the menu item a team member needs. `in` says whether the plan includes it, and must match the plan's
 * own list in src/billing/billingLogic.js. `text` is what this plan gives there.
 */
const TOOLS = [
  { id: "score", section: "dashboard", to: (c) => (c.ngo ? "/donor-readiness" : "/dashboard"), label: (c) => (c.ngo ? "Donor readiness" : "My BIG Score"), in: () => true, text: (c) => (c.idx ? "Live, with what to improve" : "Your snapshot and what to improve") },
  { id: "documents", section: "documents", to: () => "/my-documents", label: () => "My Documents", in: (c) => c.idx >= 1, text: () => "Expiry dates watched for you" },
  { id: "tenders", section: "tender-matches", to: () => "/opportunities/tenders", label: () => "Tenders", in: (c) => earns(c) && (!c.ngo || has(c, "bids")), text: (c) => (has(c, "bids") ? "Every tender that fits you" : "3 picks a month") },
  { id: "funding", section: "funding-programs", to: () => "/opportunities/funding", label: (c) => (c.ngo ? "Funding calls" : "Funding"), in: () => true, text: (c) => ((c.ngo ? c.idx >= 2 : has(c, "funding")) ? "Matched to you" : "Browse what's open") },
  { id: "programmes", section: "support-matches", to: () => "/opportunities/support", label: () => "Support programmes", in: (c) => c.ngo || c.idx >= 2, text: (c) => (c.idx >= 2 ? "Matched to you" : "Browse what's open") },
  { id: "customers", section: "customer-matches", to: () => "/opportunities/customers", label: () => "Customers", in: (c) => c.idx >= 2 && earns(c), text: () => "Requests that fit you" },
  { id: "products", section: "products-services", to: () => "/requests/products-services", label: () => "Suppliers", in: (c) => c.idx >= 2 && !c.ngo, text: () => "Matched to what you need" },
  { id: "advisors", section: "advisors", to: () => "/requests/advisors", label: (c) => (c.ngo ? "Advisors and trustees" : "Advisors"), in: (c) => c.idx >= (c.ngo ? 3 : 2), text: () => "Matched to what you need" },
  { id: "interns", section: "interns", to: () => "/requests/interns", label: () => "Interns", in: () => true, text: () => "Matched to what you need" },
  { id: "marketing", section: "marketing-studio", to: () => "/growth/marketing-studio", label: () => "Marketing Studio", in: (c) => has(c, "marketing") && (!c.ngo || c.goals.has(NGO_GOAL_TELL_STORY)), text: (c) => (c.ngo ? "Donor updates and campaigns" : "Plans, content and campaigns") },
  { id: "suite", section: "growth-tools", to: (c) => (c.mos ? "/mos" : "/growth"), label: () => "Growth Suite", in: (c) => c.idx >= 3, text: (c) => (c.ngo ? "Run programmes, report impact" : "Run the business day to day") },
]
/**
 * @param c     { idx, modules: Set of module ids the plan includes, ngo, goals: Set, mos }
 * @param sees  (section) => whether this team member may open it
 * @param notes { toolId: "2 matching" } from the organisation's own records; replaces the general line
 */
export const planTools = (c, sees = () => true, notes = {}) =>
  TOOLS.filter((t) => t.in(c) && sees(t.section)).map((t) => ({ id: t.id, label: t.label(c), to: t.to(c), text: notes[t.id] || t.text(c) }))

/* ---------- Documents ---------- */
/** Documents that have expired or will within 30 days, soonest first. `rows` are { label, date }. */
export function documentIssues(rows, now = Date.now()) {
  return rows.map((r) => ({ ...r, at: ms(r.date) })).filter((r) => r.at && r.at - now <= 30 * DAY)
    .map((r) => ({ ...r, days: Math.ceil((r.at - now) / DAY) })).sort((a, b) => a.at - b.at)
}

/* ---------- Who's been in touch ---------- */
const NEED = {
  sign: (c) => ({ text: `${c.need.label}. They're waiting for your answer`, action: "Open" }),
  meet: (c, now) => ({ text: `Asked to meet: ${c.need.invite.title || "Meeting"}. ${plural(openSlots(c.need.invite, now).length, "time")} offered`, action: "Answer" }),
  quote: () => ({ text: "Wants a quote from you", action: "Send a quote" }),
  read: (c) => ({ text: c.last, action: "Reply" }),
}
const URGENT = { sign: 0, meet: 1, quote: 2, read: 3 }
/** People whose last word came from them, those waiting for an answer first. */
export function inTouch(conversations, now = Date.now()) {
  return conversations.map((c) => {
    const theirs = [...c.items].reverse().find((m) => !m.mine)
    const at = Math.max(theirs ? timeOf(theirs) : 0, ...c.invites.map((e) => ms(e.createdAt)), 0)
    return { c, at }
  }).filter((x) => x.at || x.c.need).map(({ c, at }) => {
    const need = c.need ? NEED[c.need.kind](c, now) : { text: c.last, action: "Open" }
    return { id: c.id, name: c.name, role: c.role, at, waiting: !!c.need, kind: c.need?.kind || "", to: chat(c.id), ...need }
  }).sort((a, b) => (URGENT[a.kind] ?? 9) - (URGENT[b.kind] ?? 9) || b.at - a.at)
}

/* ---------- Activity ---------- */
const bars = (times, from, now) => {
  const step = (now - from) / 6 || 1
  const out = [0, 0, 0, 0, 0, 0]
  times.forEach((t) => { out[Math.min(5, Math.max(0, Math.floor((t - from) / step)))] += 1 })
  return out
}
export function activity({ conversations, coming = [], from, now = Date.now() }) {
  const inside = (t) => t >= from && t <= now
  const received = conversations.flatMap((c) => c.items.filter((m) => !m.mine).map((m) => ({ id: c.id, m, at: timeOf(m) }))).filter((x) => inside(x.at))
  const invites = conversations.flatMap((c) => c.invites.filter((e) => e.isInvitation).map((e) => ({ id: c.id, e, at: ms(e.createdAt) }))).filter((x) => inside(x.at))
  const quotes = received.filter((x) => isQuoteRequest(x.m))
  const all = [...received, ...invites]
  const waiting = conversations.filter((c) => c.need).length
  const toAnswer = (kind) => conversations.filter((c) => c.need?.kind === kind).length
  const week = coming.filter((e) => e.at - now <= 7 * DAY)
  const note = (n, some, none) => (n ? some : none)
  return [
    { id: "people", label: "Contacted you", value: new Set(all.map((x) => x.id)).size, bars: bars(all.map((x) => x.at), from, now), note: note(waiting, `${waiting} waiting for you`, "No one is waiting"), to: "/messages" },
    { id: "quotes", label: "Enquiries and quotes", value: quotes.length, bars: bars(quotes.map((x) => x.at), from, now), note: note(toAnswer("quote"), `${toAnswer("quote")} to answer`, "None to answer"), to: "/messages" },
    { id: "meetings", label: "Meeting requests", value: invites.length, bars: bars(invites.map((x) => x.at), from, now), note: note(toAnswer("meet"), `${toAnswer("meet")} to answer`, "None to answer"), to: "/messages" },
    { id: "week", label: "Next 7 days", value: week.length, note: week[0] ? `Next: ${week[0].title}` : "Nothing booked", to: "/calendar" },
  ]
}

/* ---------- Highlights, lowlights, issues ---------- */
const meetingAnswer = (m) => /^Meeting (confirmed|declined|cancelled): (.+)/i.exec(m.subject || "")
export function changes({ conversations, me, scoreMoves = [], docs = [], profile, trial, from, now = Date.now(), scoreName = "BIG Score", scoreTo = "/dashboard" }) {
  const highlights = [], lowlights = [], issues = []
  const moves = scoreMoves.filter((s) => Number.isFinite(s.score) && s.at).sort((a, b) => a.at - b.at)
  const last = moves[moves.length - 1]
  const before = [...moves].reverse().find((s) => s.at < from) || moves[0]
  const diff = last && before && last !== before ? Math.round(last.score) - Math.round(before.score) : 0
  if (diff) (diff > 0 ? highlights : lowlights).push({ id: "score", title: `${scoreName} ${diff > 0 ? "up" : "down"} from ${Math.round(before.score)} to ${Math.round(last.score)}`, text: diff > 0 ? "See what helped" : "See what changed", to: scoreTo })

  conversations.forEach((c) => {
    c.invites.filter((e) => bookedInvite(e, me, now) && ms(e.updatedAt) >= from).forEach((e) => {
      const t = bookedTime(e)
      highlights.push({ id: `b-${e.docId}`, title: `Meeting booked with ${c.name}`, text: `${dayText(t.at)}, ${t.start}`, to: "/calendar" })
    })
    c.items.filter((m) => !m.mine && timeOf(m) >= from).forEach((m) => {
      const answer = meetingAnswer(m)
      if (answer) (answer[1].toLowerCase() === "confirmed" ? highlights : lowlights).push({ id: `m-${m.id}`, title: `${c.name} ${answer[1].toLowerCase()} your meeting`, text: answer[2], to: chat(c.id) })
    })
    if (c.need?.kind === "sign") highlights.push({ id: `s-${c.id}`, title: `${c.name} sent you ${/agreement/i.test(c.need.label) ? "an agreement" : "a term sheet"}`, text: "Read it and answer", to: chat(c.id) })
    const first = c.need && [...c.items].reverse().find((m) => !m.mine)
    const days = first ? Math.floor((now - timeOf(first)) / DAY) : 0
    if (first && days >= 3) lowlights.push({ id: `w-${c.id}`, title: `${c.name} has waited ${days} days for you`, text: c.need.label, to: chat(c.id) })
  })

  docs.forEach((d) => issues.push({ id: `d-${d.label}`, title: d.days <= 0 ? `${d.label} has expired` : `${d.label} expires on ${dayText(new Date(d.at))}`, text: "Upload the new one", to: "/my-documents" }))
  if (trial?.ended) issues.push({ id: "trial", title: "Your free trial has ended", text: `You're on ${trial.plan} now. Nothing was charged`, to: "/billing/subscriptions" })
  else if (trial?.days <= 7) issues.push({ id: "trial", title: trial.days <= 1 ? "Your free trial ends today or tomorrow" : `Your free trial ends in ${trial.days} days`, text: "See your options", to: "/billing/subscriptions" })
  if (profile && profile.pct < 100) issues.push({ id: "profile", title: `Your profile is ${profile.pct}% complete`, text: profile.next ? `Next: ${profile.next}` : "Finish it for better matches", to: "/profile" })
  return { highlights, lowlights, issues }
}

/* ---------- Top priorities ---------- */
/** At most three, what others wait for and what has lapsed first. */
export function priorities({ people, docs = [], profile, trial, max = 3 }) {
  const list = []
  const add = (rank, id, title, text, to) => list.push({ rank, id, title, text, to })
  people.filter((p) => p.waiting).forEach((p) => add({ sign: 0, meet: 1, quote: 2, read: 5 }[p.kind], `p-${p.id}`, p.kind === "read" ? `Reply to ${p.name}` : p.kind === "quote" ? `Send ${p.name} a quote` : `Answer ${p.name}`, p.text, p.to))
  docs.forEach((d) => add(d.days <= 0 ? 0.5 : d.days <= 14 ? 3 : 7, `d-${d.label}`, `Renew: ${d.label}`, d.days <= 0 ? "It has expired" : `Expires in ${plural(d.days, "day")}`, "/my-documents"))
  if (profile && profile.pct < 100) add(profile.pct < 50 ? 4 : 6, "profile", "Finish your profile", `${profile.pct}% done${profile.next ? `. Next: ${profile.next}` : ""}`, "/profile")
  if (trial && !trial.ended && trial.days <= 7) add(4.5, "trial", "Choose what happens after your trial", trial.days <= 1 ? "It ends today or tomorrow" : `It ends in ${trial.days} days`, "/billing/subscriptions")
  return list.sort((a, b) => a.rank - b.rank).slice(0, max)
}

/* ---------- Coming up ---------- */
export function comingUp(events, now = Date.now()) {
  const today = new Date(now); today.setHours(0, 0, 0, 0)
  const seen = new Set()
  return events.filter((e) => e && e.date && !e.sample).map((e) => {
    const at = new Date(date(e.date))
    const [h, m] = String(e.time || "").split(":").map(Number)
    if (Number.isFinite(h)) at.setHours(h, m || 0, 0, 0)
    return { id: e.id, title: e.title || "Event", at, time: e.time || "", with: e.with || "" }
  }).filter((e) => e.at >= today).sort((a, b) => a.at - b.at).filter((e) => { const k = `${e.title}|${e.at.getTime()}`; return seen.has(k) ? false : seen.add(k) })
}

/** The one sentence under the greeting. */
export function summary({ people, waiting, periodWords }) {
  if (waiting) return `${plural(waiting, "person is", "people are")} waiting for an answer from you.`
  return people ? `${plural(people, "person", "people")} contacted you ${periodWords}. Nobody is waiting for an answer.` : "Nobody is waiting for an answer from you."
}

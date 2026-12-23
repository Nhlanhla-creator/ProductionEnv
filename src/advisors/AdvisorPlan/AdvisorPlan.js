/**
 * My Plan (advisor round, 23 Dec 2026; agreed with the product owner the same day).
 * Advisors join free and pay nothing. The page says so plainly, shows the Verified badge as earned (not bought),
 * explains the SME/NGO match fee once (R199 incl. VAT per confirmed engagement), lists each engagement's fee
 * status for the advisor's information, and gives an honest billing history. Practice (firms) is "coming soon".
 * Payments are off (PAYMENTS_LIVE=false): nothing is charged or bought here.
 * Replaces the SME billing pages the advisor links used to open (/advisor/billing/*).
 */
import React, { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { onAuthStateChanged } from "firebase/auth"
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore"
import { BadgeCheck, Building2, CalendarCheck, CheckCircle2, Handshake, Inbox, Mail, MessageSquare, Receipt, ShieldCheck, Sparkles, Users } from "lucide-react"
import { auth, db } from "../../firebaseConfig"
import { ACCENTS, BRAND, INK, KIT_CSS, RADIUS, ROLE, STATUS, TYPE, ui } from "../../design/kit"
import { PAYMENTS_LIVE, mailtoFor } from "../../billing/payments"
import { LAUNCH_OFFER_DAYS, MATCH_FEE, clientList, engagementFees, mergePrivate, verificationScore } from "../advisorModel"
import { privateRef } from "../advisorPrivate"
import { ADVISOR_SME_COLLECTION } from "../AdvisorRequests/requestActions"

const PROFILE_ROUTE = "/advisor-profile"
const card = { ...ui.card, padding: 20, minWidth: 0 }
const h2 = { ...TYPE.h3, margin: 0, color: INK.ink }
const chip = (bg = ROLE.tagBg, fg = INK.ink) => ({ display: "inline-flex", alignItems: "center", gap: 6, background: bg, color: fg, borderRadius: RADIUS.pill, padding: "3px 10px", fontSize: 12, fontWeight: 500, lineHeight: 1.4, whiteSpace: "nowrap" })
const fmt = (d) => (d ? new Date(d).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" }) : "")

const INCLUDED = [
  [Users, "Your profile, seen by SMEs/NGOs"],
  [Inbox, "Unlimited requests"],
  [MessageSquare, "Messages"],
  [CalendarCheck, "Calendar and intro calls"],
  [Handshake, "My Clients and private notes"],
]

const STEPS = [
  [Inbox, "An SME/NGO asks for you"],
  [MessageSquare, "You have an intro call"],
  [Handshake, "You both confirm the work"],
  [Receipt, `The SME/NGO pays R${MATCH_FEE.amount} incl. VAT`],
]

function rowFrom(id, x) {
  return {
    id,
    smeId: x.smeId,
    smeUserId: x.smeUserId || x.smeId,
    name: x.smeName || "An SME/NGO",
    status: x.status || "",
    statusHistory: Array.isArray(x.statusHistory) ? x.statusHistory : [],
    archived: x.archived === true,
    createdAt: x.createdAt || null,
    updatedAt: x.updatedAt || null,
    lastActivity: x.lastActivity || null,
    advisorConfirmedAt: x.advisorConfirmedAt || null,
    smeConfirmedAt: x.smeConfirmedAt || null,
    engagedAt: x.engagedAt || null,
  }
}

export default function AdvisorPlan() {
  const [uid, setUid] = useState(null)
  const [profile, setProfile] = useState(undefined)
  const [rows, setRows] = useState([])

  useEffect(() => onAuthStateChanged(auth, (u) => setUid(u ? u.uid : null)), [])

  useEffect(() => {
    if (!uid) return
    let live = true
    Promise.allSettled([
      getDoc(doc(db, "advisorProfiles", uid)),
      getDoc(privateRef(uid)),
      getDocs(query(collection(db, ADVISOR_SME_COLLECTION), where("advisorId", "==", uid))),
    ]).then(([p, pv, a]) => {
      if (!live) return
      const base = p.status === "fulfilled" && p.value.exists() ? p.value.data() : {}
      setProfile(mergePrivate(base, pv.status === "fulfilled" && pv.value.exists() ? pv.value.data() : {}))
      setRows(a.status === "fulfilled" ? a.value.docs.map((d) => rowFrom(d.id, d.data())).filter((r) => r.smeId) : [])
    })
    return () => { live = false }
  }, [uid])

  const v = useMemo(() => verificationScore(profile || {}, rows), [profile, rows])
  const fees = useMemo(() => {
    const l = clientList(rows, [], {}, Date.now(), { showArchived: true })
    return engagementFees([...l.active, ...l.past], { paymentsLive: PAYMENTS_LIVE })
  }, [rows])

  if (profile === undefined) return <main style={{ padding: 32, color: INK.muted, fontFamily: "Inter, sans-serif" }} role="status">Loading your plan…</main>

  const badge = v.verified
    ? { text: "Verified by BIG", bg: STATUS.goodSoft, fg: STATUS.good, note: "SMEs/NGOs see your Verified badge." }
    : v.approval === "renewal"
      ? { text: "Renewal needed", bg: STATUS.warnSoft, fg: STATUS.warn, note: "A document expired. Upload the renewed one to keep your badge." }
      : v.approval === "pending"
        ? { text: "Waiting for BIG approval", bg: STATUS.infoSoft, fg: ACCENTS.petrol, note: "A BIG person reviews your profile next." }
        : { text: `${v.score} of 100`, bg: ROLE.tagBg, fg: INK.ink, note: `${v.toVerified} more points to reach Verified (80).` }

  return (
    <main className="big-kit" style={{ background: INK.canvas, minHeight: "100%", padding: "24px clamp(12px, 3vw, 32px)", fontFamily: "Inter, sans-serif", boxSizing: "border-box" }}>
      <style>{KIT_CSS}{`
        .ap-top{display:grid;gap:20px;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr)}
        .ap-steps{display:grid;gap:12px;grid-template-columns:repeat(4,minmax(0,1fr));list-style:none;padding:0;margin:14px 0 0}
        .ap-fee{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr) minmax(0,2fr) auto;gap:12px;align-items:center;padding:12px 0;border-top:1px solid ${INK.line}}
        @media(max-width:900px){.ap-top{grid-template-columns:1fr}.ap-steps{grid-template-columns:repeat(2,minmax(0,1fr))}.ap-fee{grid-template-columns:1fr 1fr}}
      `}</style>

      <header style={{ marginBottom: 18 }}>
        <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>My Plan</h1>
        <p style={{ margin: "6px 0 0", fontSize: 15, color: INK.body }}>Joining BIG as an advisor is free. You never pay to be listed or to answer requests.</p>
      </header>

      <div className="ap-top">
        <section aria-labelledby="plan-title" style={{ ...card, background: BRAND.birch, borderColor: BRAND.birch, color: "#fff" }}>
          <div style={{ fontSize: 13, color: BRAND.heatheredGrey }}>Your plan</div>
          <h2 id="plan-title" style={{ ...TYPE.h1, margin: "4px 0 2px", color: "#fff" }}>Free to join</h2>
          <div style={{ fontSize: 15, color: BRAND.merino }}>R0 a month · nothing to cancel</div>
          <ul style={{ listStyle: "none", padding: 0, margin: "16px 0 0", display: "grid", gap: 10 }}>
            {INCLUDED.map(([Icon, text]) => (
              <li key={text} style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 15 }}><Icon size={18} aria-hidden="true" color={BRAND.merino} />{text}</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="badge-title" style={card}>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <BadgeCheck size={22} color={v.verified ? STATUS.good : INK.muted} aria-hidden="true" />
            <h2 id="badge-title" style={h2}>Verified badge</h2>
          </div>
          <p style={{ margin: "10px 0", fontSize: 14, color: INK.body }}>Earned, not bought: reach 80 on your verification score and a BIG person approves it.</p>
          <span style={chip(badge.bg, badge.fg)}>{badge.text}</span>
          <p style={{ margin: "10px 0 14px", fontSize: 13, color: INK.muted }}>{badge.note}</p>
          <Link to={PROFILE_ROUTE} style={{ ...ui.button, minHeight: 44, textDecoration: "none" }}><ShieldCheck size={16} aria-hidden="true" /> Open My Profile</Link>
        </section>
      </div>

      <section aria-labelledby="fees-title" style={{ ...card, marginTop: 20 }}>
        <h2 id="fees-title" style={h2}>How fees work</h2>
        <p style={{ margin: "6px 0 0", fontSize: 14, color: INK.body }}>The SME/NGO pays a small match fee once you both confirm the work. You pay nothing.</p>
        <ol className="ap-steps" aria-label="From request to fee">
          {STEPS.map(([Icon, text], i) => (
            <li key={text} style={{ background: i === STEPS.length - 1 ? STATUS.goodSoft : INK.warm, borderRadius: RADIUS.card, padding: 14 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, color: INK.muted }}><Icon size={16} aria-hidden="true" color={i === STEPS.length - 1 ? STATUS.good : ACCENTS.teal} />Step {i + 1}</div>
              <div style={{ fontSize: 15, fontWeight: 600, color: INK.ink, marginTop: 6 }}>{text}</div>
            </li>
          ))}
        </ol>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
          <span style={chip(STATUS.goodSoft, STATUS.good)}><CheckCircle2 size={14} aria-hidden="true" /> Free on Growth Suite</span>
          <span style={chip()}><CheckCircle2 size={14} aria-hidden="true" /> No fee if you cancel before the first session</span>
          <span style={chip(STATUS.infoSoft, ACCENTS.petrol)}><Sparkles size={14} aria-hidden="true" /> Launch offer: no fees for the first {LAUNCH_OFFER_DAYS} days after launch</span>
        </div>
        {!PAYMENTS_LIVE && <p style={{ margin: "12px 0 0", fontSize: 13, color: INK.muted }}>Payments aren't switched on yet, so no SME/NGO is charged for now.</p>}

        <h3 style={{ ...TYPE.small, fontSize: 15, fontWeight: 600, color: INK.ink, margin: "20px 0 4px" }}>Your engagements</h3>
        {fees.length === 0
          ? <p style={{ margin: 0, fontSize: 14, color: INK.body }}>None yet. When you and an SME/NGO confirm the work, it shows here with its fee status.</p>
          : fees.map((f) => (
            <div key={f.id} className="ap-fee">
              <span style={{ fontWeight: 600, color: INK.ink, overflowWrap: "anywhere" }}>{f.name}</span>
              <span style={{ fontSize: 14, color: INK.body }}>{fmt(f.since) || "Date not recorded"}</span>
              <span style={{ fontSize: 14, color: INK.body }}>{f.status}</span>
              <span style={{ fontSize: 14, fontWeight: 600, color: INK.ink }}>{f.amount ? `R${f.amount}` : "R0"}</span>
            </div>
          ))}
      </section>

      <div className="ap-top" style={{ marginTop: 20 }}>
        <section aria-labelledby="history-title" style={card}>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <Receipt size={20} color={ACCENTS.teal} aria-hidden="true" />
            <h2 id="history-title" style={h2}>Billing history</h2>
          </div>
          <p style={{ margin: "10px 0 0", fontSize: 15, color: INK.body }}>You haven't been charged anything. Advisors don't pay on BIG.</p>
        </section>

        <section aria-labelledby="practice-title" style={card}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <Building2 size={20} color={ACCENTS.violet} aria-hidden="true" />
            <h2 id="practice-title" style={h2}>Practice, for firms</h2>
            <span style={chip()}>Coming soon</span>
          </div>
          <p style={{ margin: "10px 0 14px", fontSize: 14, color: INK.body }}>Several advisors under one firm, a shared client list and a team calendar.</p>
          <a href={mailtoFor("the advisor Practice plan for my firm")} style={{ ...ui.button, minHeight: 44, textDecoration: "none" }}><Mail size={16} aria-hidden="true" /> Tell us you're interested</a>
        </section>
      </div>
    </main>
  )
}

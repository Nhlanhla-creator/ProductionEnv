/**
 * For BIG admins: asks advisors who haven't agreed to be shown to opt in (24 Dec 2026). Each gets one message in
 * My Messages with a link to Home, where they can agree. Nobody is asked twice within two weeks.
 */
import React, { useEffect, useState } from "react"
import { addDoc, collection, getDocs, query, where } from "firebase/firestore"
import { Send } from "lucide-react"
import { db } from "../../firebaseConfig"
import { INK, STATUS, TYPE, ui } from "../../design/kit"

export const OPT_IN_KIND = "advisor-opt-in"
export const ASK_AGAIN_DAYS = 14
const DAY = 86400000

/** Who to ask now, and who was asked too recently. `asked` maps an advisor to when they were last asked. */
export function whoToAsk(rows = [], asked = {}, now = Date.now()) {
  const hidden = rows.filter((r) => r.hidden)
  const recent = hidden.filter((r) => asked[r.id] && now - new Date(asked[r.id]).getTime() < ASK_AGAIN_DAYS * DAY)
  return { hidden, recent, ask: hidden.filter((r) => !recent.includes(r)) }
}

export function optInMessage(row, now = new Date()) {
  const first = row.name && row.name !== "Name not given" ? row.name.split(/\s+/)[0] : ""
  return {
    from: "BIG Marketplace", fromName: "BIG Marketplace", sender: "BIG Marketplace", to: row.id, toName: row.name || "",
    subject: "SMEs/NGOs can't see your profile yet",
    content: `${first ? `Hi ${first},` : "Hello,"}\n\nSMEs/NGOs on BIG are looking for advisors, but your profile is hidden from them because we don't have your agreement to show it.\n\nTo be matched with SMEs/NGOs and get their requests, open Home and press "I agree, show my profile". Your phone and email stay private until you and the SME/NGO both confirm the work.\n\nIf you'd rather stay hidden, you don't need to do anything.\n\nThe BIG team`,
    date: now.toISOString(), read: false, type: "inbox", kind: OPT_IN_KIND, linkTo: "/advisor-home", attachments: [], attachmentNames: [],
  }
}

export default function OptInRequests({ rows }) {
  const [asked, setAsked] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  useEffect(() => {
    getDocs(query(collection(db, "messages"), where("kind", "==", OPT_IN_KIND)))
      .then((s) => setAsked(s.docs.map((d) => d.data()).reduce((m, x) => ({ ...m, [x.to]: !m[x.to] || x.date > m[x.to] ? x.date : m[x.to] }), {})))
      .catch(() => setAsked(false))
  }, [])

  const { hidden, recent, ask } = whoToAsk(rows, asked || {})
  if (!hidden.length) return null
  const people = (n) => `${n} ${n === 1 ? "advisor" : "advisors"}`

  const send = async () => {
    setBusy(true); setResult(null)
    const sent = {}
    let failed = 0
    for (const row of ask) {
      try {
        const m = optInMessage(row)
        await addDoc(collection(db, "messages"), m)
        sent[row.id] = m.date
      } catch (e) { failed += 1 }
    }
    setAsked((a) => ({ ...a, ...sent }))
    setBusy(false); setConfirming(false)
    setResult({ sent: Object.keys(sent).length, failed })
  }

  return (
    <section aria-labelledby="oi-title" style={{ ...ui.card, padding: 20, marginBottom: 16, display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
      <div style={{ flex: "1 1 320px", minWidth: 0 }}>
        <h2 id="oi-title" style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>{hidden.length} of {people(rows.length)} hidden from SMEs/NGOs</h2>
        <p style={{ ...TYPE.small, color: INK.body, margin: "4px 0 0" }}>
          They haven't agreed to show their profile.{recent.length ? ` ${people(recent.length)} asked in the last ${ASK_AGAIN_DAYS} days.` : ""}
        </p>
        {confirming && <p style={{ ...TYPE.small, color: INK.ink, margin: "8px 0 0" }}>This sends one message each to: {ask.map((r) => r.name).join(", ")}.</p>}
        {asked === false && <p role="alert" style={{ ...TYPE.small, color: STATUS.bad, margin: "8px 0 0" }}>We couldn't check who was asked before, so sending is off. Refresh to try again.</p>}
        {result && <p role="status" style={{ ...TYPE.small, color: result.failed ? STATUS.bad : STATUS.good, margin: "8px 0 0" }}>{people(result.sent)} asked.{result.failed ? ` ${result.failed} didn't send: try again.` : ""}</p>}
      </div>
      {asked && ask.length > 0 && (confirming ? (
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" onClick={() => setConfirming(false)} disabled={busy} style={{ ...ui.button, minHeight: 44 }}>Cancel</button>
          <button type="button" onClick={send} disabled={busy} style={{ ...ui.primary, minHeight: 44 }}>{busy ? "Sending…" : `Send to ${ask.length}`}</button>
        </div>
      ) : <button type="button" onClick={() => { setResult(null); setConfirming(true) }} style={{ ...ui.primary, minHeight: 44 }}><Send size={16} aria-hidden="true" />Ask {people(ask.length)} to opt in</button>)}
    </section>
  )
}

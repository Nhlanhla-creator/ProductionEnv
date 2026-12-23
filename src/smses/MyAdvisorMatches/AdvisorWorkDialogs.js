/**
 * The two moments an SME/NGO acts on an advisor (agreed with the product owner, 23 Dec 2026):
 *  - asking for help: they say what they need, so the advisor isn't left guessing;
 *  - confirming the work: it starts, and the match fee applies, only once both sides confirm.
 */
import React, { useState } from "react"
import { CalendarCheck, Mail, Receipt } from "lucide-react"
import { INK, RADIUS, STATUS, ui } from "../../design/kit"
import { PAYMENTS_LIVE } from "../../billing/payments"
import { MATCH_FEE } from "../../advisors/advisorModel"
import { Dialog } from "../../advisors/AdvisorRequests/dialogs"

export const START_OPTIONS = ["As soon as possible", "In the next month", "In the next three months", "Not sure yet"]

function Actions({ onClose, busy, label }) {
  return (
    <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
      <button type="button" onClick={onClose} disabled={busy} style={{ ...ui.button, minHeight: 44 }}>Cancel</button>
      <button type="submit" disabled={busy} style={{ ...ui.primary, minHeight: 44 }}>{busy ? "Saving…" : label}</button>
    </div>
  )
}

const Problem = ({ text }) => (text ? <p role="alert" style={{ margin: 0, color: STATUS.bad, fontSize: 14 }}>{text}</p> : null)

export function AskAdvisorDialog({ advisor, onClose, onSend }) {
  const [need, setNeed] = useState("")
  const [startWhen, setStartWhen] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const submit = async (e) => {
    e.preventDefault()
    if (need.trim().length < 10) { setError("Tell them what you need in a sentence or two."); return }
    setBusy(true); setError("")
    const sent = await onSend({ need: need.trim().slice(0, 500), startWhen })
    if (!sent) { setError("That didn't send. Check your connection and try again."); setBusy(false) }
  }
  return (
    <Dialog title={`Ask ${advisor.name} for help`} onClose={busy ? () => {} : onClose} labelId="ask-title">
      <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
        <label style={ui.label}>
          What do you need help with?
          <textarea value={need} onChange={(e) => setNeed(e.target.value)} rows={4} maxLength={500} placeholder="For example: a pricing plan before we approach two new retailers." style={{ ...ui.field, resize: "vertical" }} />
        </label>
        <label style={ui.label}>
          When would you like to start?
          <select value={startWhen} onChange={(e) => setStartWhen(e.target.value)} style={{ ...ui.field, minHeight: 44 }}>
            <option value="">Choose one (optional)</option>
            {START_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </label>
        <p style={{ margin: 0, fontSize: 13, color: INK.muted }}>They'll also see your organisation's name, sector, stage and location. Asking is free.</p>
        <Problem text={error} />
        <Actions onClose={onClose} busy={busy} label="Send request" />
      </form>
    </Dialog>
  )
}

export function ConfirmWorkDialog({ advisor, advisorConfirmed, onClose, onConfirm }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError("")
    const ok = await onConfirm()
    if (!ok) { setError("That didn't save. Refresh the page and try again."); setBusy(false) }
  }
  const points = [
    [CalendarCheck, advisorConfirmed ? `${advisor.name} has confirmed, so the work starts now.` : `The work starts once ${advisor.name} confirms too.`],
    [Mail, "You'll then see their phone and email on their profile, under Contact."],
    [Receipt, `A once-off match fee of R${MATCH_FEE.amount} (VAT included) applies once you've both confirmed. It's free on Growth Suite, and there's no fee if the advisor cancels before the first session.${PAYMENTS_LIVE ? "" : " Payments aren't switched on yet, so you won't be charged now."}`],
  ]
  return (
    <Dialog title={`Confirm the work with ${advisor.name}`} onClose={busy ? () => {} : onClose} labelId="confirm-title">
      <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
        <ul style={{ listStyle: "none", margin: 0, padding: 14, background: INK.warm, borderRadius: RADIUS.card, display: "grid", gap: 12 }}>
          {points.map(([Icon, text]) => (
            <li key={text} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 14, color: INK.body }}>
              <Icon size={18} aria-hidden="true" color={STATUS.good} style={{ flex: "none", marginTop: 1 }} />{text}
            </li>
          ))}
        </ul>
        <p style={{ margin: 0, fontSize: 13, color: INK.muted }}>Only confirm once you've agreed the work, the timing and the advisor's own fees with them.</p>
        <Problem text={error} />
        <Actions onClose={onClose} busy={busy} label="Confirm the work" />
      </form>
    </Dialog>
  )
}

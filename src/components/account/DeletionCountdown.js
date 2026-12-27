/**
 * The countdown a member sees in the first 7 days after deleting a role or their account (ADM-11).
 * Big on the first page after signing in, then a bar at the foot of every page, each with
 * "Keep my account". Shown by ProtectedRoute, so it appears on every dashboard.
 */
import React, { useState } from "react"
import { Clock } from "lucide-react"
import { BRAND, INK, STATUS } from "../../design/kit"
import { restoreRoles, roleLabel, formatDay } from "../../utils/accountDeletion"
import { askServerToSaveSummary } from "../../services/companySummary"

const SEEN_KEY = "big:deletion-countdown-seen"

export default function DeletionCountdown({ uid, countingDown = [], wholeAccount = false }) {
  const [big, setBig] = useState(() => { try { return !sessionStorage.getItem(SEEN_KEY) } catch { return true } })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  if (!countingDown.length) return null

  const first = countingDown[0]
  const days = first.daysToRemoval
  const what = wholeAccount ? "Your account" : countingDown.length === 1 ? `Your ${roleLabel(first.role)} role` : `${countingDown.length} of your roles`
  const close = () => { try { sessionStorage.setItem(SEEN_KEY, "1") } catch {} setBig(false) }
  const keep = async () => {
    setBusy(true); setError("")
    try {
      await restoreRoles(uid, countingDown.map((r) => r.role))
      await askServerToSaveSummary(uid) // back in other members' lists
      try { sessionStorage.removeItem(SEEN_KEY) } catch {}
      window.location.reload()
    } catch (e) {
      setError(`We couldn't keep it. Try again. ${e?.message || ""}`)
      setBusy(false)
    }
  }
  const keepButton = (
    <button type="button" onClick={keep} disabled={busy}
      style={{ padding: "10px 18px", borderRadius: 8, border: "none", background: BRAND.oldCopper, color: "#FFFFFF", fontWeight: 600, cursor: busy ? "wait" : "pointer" }}>
      {busy ? "Keeping…" : wholeAccount ? "Keep my account" : "Keep my roles"}
    </button>
  )

  if (big) {
    return (
      <div role="dialog" aria-modal="true" aria-labelledby="deletion-countdown-title"
        style={{ position: "fixed", inset: 0, background: "rgba(28,28,28,.6)", zIndex: 4500, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, fontFamily: "Inter, system-ui, sans-serif" }}>
        <div style={{ background: INK.card, borderRadius: 16, maxWidth: 460, width: "100%", padding: "28px 24px", textAlign: "center", color: INK.body }}>
          <div style={{ fontSize: 72, fontWeight: 800, lineHeight: 1, color: STATUS.bad }}>{days}</div>
          <div style={{ fontSize: 14, fontWeight: 600, color: STATUS.bad, letterSpacing: ".04em", textTransform: "uppercase", marginTop: 4 }}>{days === 1 ? "day left" : "days left"}</div>
          <h2 id="deletion-countdown-title" style={{ fontSize: 20, color: INK.ink, margin: "18px 0 8px" }}>{what} will be deleted on {formatDay(first.removeOn)}</h2>
          <p style={{ margin: "0 0 6px" }}>Other members can't see {wholeAccount ? "you" : "it"} now.</p>
          <p style={{ margin: "0 0 18px" }}>You can keep {wholeAccount ? "your account" : "it"} with one click until <strong>{formatDay(first.signInUntil)}</strong>. After that, only BIG can restore it.</p>
          {countingDown.length > 1 && <p style={{ margin: "0 0 18px", fontSize: 14, color: INK.muted }}>{countingDown.map((r) => roleLabel(r.role)).join(", ")}</p>}
          {error && <p role="alert" style={{ color: STATUS.bad }}>{error}</p>}
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            {keepButton}
            <button type="button" onClick={close} style={{ padding: "10px 18px", borderRadius: 8, border: `1px solid ${INK.line}`, background: INK.card, color: INK.ink, fontWeight: 600, cursor: "pointer" }}>Continue</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div role="status" style={{ position: "fixed", left: "50%", bottom: 16, transform: "translateX(-50%)", zIndex: 3500, background: INK.ink, color: "#FFFFFF", borderRadius: 12, padding: "10px 12px 10px 16px", display: "flex", alignItems: "center", gap: 12, boxShadow: "0 10px 30px rgba(0,0,0,.25)", maxWidth: "calc(100vw - 32px)", fontFamily: "Inter, system-ui, sans-serif", fontSize: 14 }}>
      <Clock size={18} style={{ flex: "none" }} />
      <span><strong>{days} {days === 1 ? "day" : "days"}</strong> until {what.toLowerCase().replace(/^your /, "your ")} is deleted ({formatDay(first.removeOn)})</span>
      {error && <span role="alert" style={{ color: STATUS.badSoft }}>{error}</span>}
      {keepButton}
    </div>
  )
}

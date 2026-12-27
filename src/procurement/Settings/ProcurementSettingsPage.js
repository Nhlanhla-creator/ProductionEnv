/**
 * BIG Prism settings. The supplier registration page is kept in one place, our profile, and only shown here.
 * The earlier switches (alerts, sign-off limits, record keeping) were saved but nothing read them, so they are
 * no longer offered; what was saved in them is untouched.
 * Delete (ADM-11) opens the same dialog as every other dashboard. Live tenders pause while the account counts down.
 */
import { useState } from "react"
import { Link } from "react-router-dom"
import { INK, KIT_CSS, STATUS, TYPE, ui } from "../../design/kit"
import { auth } from "../../firebaseConfig"
import DeleteRolesDialog from "../../components/account/DeleteRolesDialog"
import { usePrismGoals } from "../hooks/usePrismGoals"
import { GOALS } from "../data/modules"

const Row = ({ title, value, action }) => (
  <section style={{ ...ui.card, padding: 20, display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center", justifyContent: "space-between" }}>
    <div style={{ flex: "1 1 240px", minWidth: 0 }}>
      <h2 style={{ ...TYPE.h3, margin: "0 0 4px", color: INK.ink }}>{title}</h2>
      <p style={{ margin: 0, color: INK.body, overflowWrap: "anywhere" }}>{value}</p>
    </div>
    <Link to="/procurement/profile" style={{ ...ui.button, minHeight: 44 }}>{action}</Link>
  </section>
)

export default function ProcurementSettingsPage() {
  const { goals, profile, loading } = usePrismGoals()
  const [deleting, setDeleting] = useState(null) // "roles" or "account"
  const chosen = GOALS.filter((g) => goals.includes(g.id)).map((g) => g.title)
  return (
    <main className="big-kit" style={{ background: INK.canvas, minHeight: "100%", padding: "24px clamp(12px, 3vw, 32px) 48px", boxSizing: "border-box", fontFamily: TYPE.body.fontFamily, fontSize: 15, color: INK.body }}>
      <style>{KIT_CSS}</style>
      <div style={{ maxWidth: 820, display: "grid", gap: 16 }}>
        <div>
          <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>Settings</h1>
          <p style={{ margin: "6px 0 0" }}>These come from your profile. Change them there and they change everywhere.</p>
        </div>
        {loading ? <p role="status">Loading your settings…</p> : (
          <>
            <Row title="Supplier registration page" value={profile?.currentEnvironment?.portalUrl || "Not given yet. Suppliers you approve register there."} action="Change in our profile" />
            <Row title="Your goals" value={chosen.length ? chosen.join(", ") : "None chosen yet. Your goals decide what your menu shows."} action="Change your goals" />
          </>
        )}
        <section aria-labelledby="prism-delete" style={{ ...ui.card, padding: 20, display: "grid", gap: 10, marginTop: 16 }}>
          <h2 id="prism-delete" style={{ ...TYPE.h3, margin: 0, color: STATUS.bad }}>Delete</h2>
          <p style={{ margin: 0 }}>Deleting starts a 30-day countdown. For the first 7 days you can keep it with one click. While it counts down, your live tenders are paused, so suppliers can't see them; bids already sent are kept.</p>
          <p style={{ margin: 0 }}>After 30 days your details and BIG Prism records are removed. Anonymous figures, such as what was bought and roughly for how much, stay in BIG's insights.</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button type="button" onClick={() => setDeleting("roles")} style={{ ...ui.button, minHeight: 44, color: STATUS.bad, border: `1px solid ${STATUS.bad}` }}>Delete a role</button>
            <button type="button" onClick={() => setDeleting("account")} style={{ ...ui.button, minHeight: 44, color: STATUS.bad, border: `1px solid ${STATUS.bad}` }}>Delete account</button>
          </div>
        </section>
      </div>
      <DeleteRolesDialog open={!!deleting} preselectAll={deleting === "account"} uid={auth.currentUser?.uid} onClose={() => setDeleting(null)} />
    </main>
  )
}

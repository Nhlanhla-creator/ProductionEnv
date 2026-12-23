/**
 * Advisor Settings (advisor round; rebuilt on the design kit 23 Dec 2026).
 * Account: first and last name, kept in step with the profile so the header, menu and SMEs/NGOs see one name
 *   (bug A1, 22 Dec). The sign-in email is shown, not edited here (editing it only changed a copy before).
 * Security: change password (the advisor types their current password; nothing else is touched on success).
 * Notifications: which updates the advisor wants by email and SMS, saved on their account.
 * Your roles: remove the advisor role (soft delete, retrievable for 30 days, as before).
 * Delete account: a request to BIG, because one account can hold several roles and BIG must delete it
 *   properly (the old button removed the sign-in first and left the record behind).
 * The Appearance tab (it only said "English") is gone.
 */
import React, { useEffect, useState } from "react"
import { onAuthStateChanged, updatePassword, EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth"
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore"
import { CheckCircle2, Eye, EyeOff, Mail, X } from "lucide-react"
import { auth, db } from "../../firebaseConfig"
import { INK, KIT_CSS, RADIUS, STATUS, TYPE, ui } from "../../design/kit"
import { PAYMENTS_CONTACT } from "../../billing/payments"

const card = { ...ui.card, padding: 24, minWidth: 0 }
const h2 = { ...TYPE.h3, margin: 0, color: INK.ink }
const TABS = [["account", "Account"], ["security", "Security"], ["notifications", "Notifications"], ["roles", "Roles and account"]]
const ADVISOR_ROLES = ["Advisor", "Advisors"]

function Notice({ kind = "good", text, onClose }) {
  if (!text) return null
  const bad = kind === "bad"
  return (
    <p role={bad ? "alert" : "status"} style={{ margin: "0 0 16px", padding: "10px 14px", borderRadius: RADIUS.control, display: "flex", gap: 8, alignItems: "center", background: bad ? STATUS.badSoft : STATUS.goodSoft, color: INK.ink, fontSize: 14 }}>
      {!bad && <CheckCircle2 size={16} color={STATUS.good} aria-hidden="true" />}<span style={{ flex: 1 }}>{text}</span>
      {onClose && <button type="button" aria-label="Dismiss" onClick={onClose} style={{ ...ui.quiet, minWidth: 44, minHeight: 44, justifyContent: "center" }}><X size={16} aria-hidden="true" /></button>}
    </p>
  )
}

function PasswordField({ label, value, onChange, autoComplete }) {
  const [show, setShow] = useState(false)
  return (
    <label style={ui.label}>
      {label}
      <span style={{ position: "relative", display: "block" }}>
        <input type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} style={{ ...ui.field, paddingRight: 48 }} />
        <button type="button" aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} onClick={() => setShow((s) => !s)} style={{ position: "absolute", right: 2, top: 2, ...ui.quiet, minWidth: 44, minHeight: 40, justifyContent: "center" }}>
          {show ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
        </button>
      </span>
    </label>
  )
}

export default function AdvisorSettings() {
  const [tab, setTab] = useState("account")
  const [user, setUser] = useState(null)
  const [account, setAccount] = useState({ firstName: "", lastName: "", email: "", notifications: true, sms: false })
  const [roles, setRoles] = useState([])
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" })
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState({ kind: "good", text: "" })

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    setUser(u || null)
    if (!u) return
    try {
      const [snap, prof] = await Promise.all([getDoc(doc(db, "users", u.uid)), getDoc(doc(db, "advisorProfiles", u.uid)).catch(() => null)])
      const data = snap.exists() ? snap.data() : {}
      const contact = (prof && prof.exists() && prof.data().formData && prof.data().formData.contactDetails) || {}
      setAccount({
        firstName: contact.name || data.firstName || "",
        lastName: contact.surname || data.lastName || "",
        email: u.email || data.email || "",
        notifications: data.notifications ?? true,
        sms: data.sms ?? false,
      })
      setRoles(Array.isArray(data.roleArray) ? data.roleArray : typeof data.role === "string" ? data.role.split(",").map((r) => r.trim()).filter(Boolean) : [])
    } catch (err) {
      console.error("Settings load failed:", err)
      setNote({ kind: "bad", text: "Your settings couldn't be loaded just now. Refresh the page to try again." })
    }
  }), [])

  const show = (kind, text) => setNote({ kind, text })

  const saveName = async (e) => {
    e.preventDefault()
    if (!user) return
    const first = account.firstName.trim()
    const last = account.lastName.trim()
    if (!first) { show("bad", "Please add your first name."); return }
    setBusy(true); show("good", "")
    try {
      await updateDoc(doc(db, "users", user.uid), { firstName: first, lastName: last })
      const ref = doc(db, "advisorProfiles", user.uid)
      const snap = await getDoc(ref)
      if (snap.exists()) await setDoc(ref, { formData: { contactDetails: { name: first, ...(last && { surname: last }) } } }, { merge: true })
      show("good", "Saved. Your name now shows on your profile.")
    } catch (err) {
      console.error("Name save failed:", err)
      show("bad", "That didn't save. Check your connection and try again.")
    }
    setBusy(false)
  }

  const savePassword = async (e) => {
    e.preventDefault()
    if (!user) return
    if (pw.next.length < 8) { show("bad", "Your new password needs at least 8 characters."); return }
    if (pw.next !== pw.confirm) { show("bad", "The new passwords don't match."); return }
    setBusy(true); show("good", "")
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, pw.current))
      await updatePassword(user, pw.next)
      setPw({ current: "", next: "", confirm: "" })
      show("good", "Your password is changed.")
    } catch (err) {
      const wrong = /wrong-password|invalid-credential|invalid-login/i.test(String(err && err.code))
      show("bad", wrong ? "Your current password isn't right. Please try again." : "Your password couldn't be changed just now. Sign out and in again, then retry.")
    }
    setBusy(false)
  }

  const saveNotifications = async (change) => {
    if (!user) return
    const next = { ...account, ...change }
    setAccount(next)
    try {
      await updateDoc(doc(db, "users", user.uid), { notifications: next.notifications, sms: next.sms })
      show("good", "Saved.")
    } catch (err) {
      console.error("Notification save failed:", err)
      show("bad", "That didn't save. Check your connection and try again.")
    }
  }

  const removeAdvisorRole = async () => {
    if (!user) return
    const role = roles.find((r) => ADVISOR_ROLES.includes(r))
    if (!role) return
    if (!window.confirm("Remove your advisor role? Your advisor profile stops showing to SMEs/NGOs. You can get it back within 30 days by signing in.")) return
    setBusy(true)
    try {
      const ref = doc(db, "users", user.uid)
      const snap = await getDoc(ref)
      const data = snap.exists() ? snap.data() : {}
      const roleArray = (Array.isArray(data.roleArray) ? data.roleArray : roles).filter((r) => r !== role)
      const roleString = typeof data.role === "string" ? data.role.split(",").map((r) => r.trim()).filter((r) => r && r !== role).join(",") : roleArray.join(",")
      // As before: the roles map keeps the removal date so sign-in can offer it back for 30 days (LoginRegister.js).
      // Accounts that hold roles as a plain list just lose the role from the list.
      const nextRoles = Array.isArray(data.roles) ? data.roles.filter((r) => r !== role) : { ...(data.roles || {}), [role]: { deletedStatus: true, deletedAt: Date.now() } }
      await updateDoc(ref, { roleArray, role: roleString, roles: nextRoles })
      setRoles(roleArray)
      show("good", "Your advisor role is removed. Sign in within 30 days to get it back.")
    } catch (err) {
      console.error("Role removal failed:", err)
      show("bad", "That didn't work. Please try again.")
    }
    setBusy(false)
  }

  const deleteRequest = `mailto:${PAYMENTS_CONTACT}?subject=${encodeURIComponent("Please delete my BIG account")}&body=${encodeURIComponent(`Please delete my BIG Marketplace account (${account.email}). I understand this removes all my roles and data.`)}`

  return (
    <main className="big-kit" style={{ background: INK.canvas, minHeight: "100%", padding: "24px clamp(12px, 3vw, 32px)", fontFamily: "Inter, sans-serif", boxSizing: "border-box" }}>
      <style>{KIT_CSS}{`.as-grid{display:grid;gap:14px;grid-template-columns:repeat(2,minmax(0,1fr))}@media(max-width:700px){.as-grid{grid-template-columns:1fr}}`}</style>
      <header style={{ marginBottom: 18 }}>
        <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>Settings</h1>
        <p style={{ margin: "6px 0 0", fontSize: 15, color: INK.body }}>Your name, password, notifications and roles.</p>
      </header>

      <div role="tablist" aria-label="Settings" style={{ display: "flex", flexWrap: "wrap", gap: 4, background: INK.card, border: `1px solid ${INK.line}`, borderRadius: RADIUS.pill, padding: 4, marginBottom: 16, width: "fit-content", maxWidth: "100%" }}>
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => { setTab(id); show("good", "") }}
            style={{ border: 0, cursor: "pointer", borderRadius: RADIUS.pill, padding: "8px 16px", minHeight: 40, fontFamily: "Inter, sans-serif", fontSize: 14, fontWeight: 500, background: tab === id ? INK.ink : "transparent", color: tab === id ? "#fff" : INK.ink }}>{label}</button>
        ))}
      </div>

      <Notice kind={note.kind} text={note.text} onClose={() => show("good", "")} />

      {tab === "account" && (
        <form onSubmit={saveName} style={{ ...card, display: "grid", gap: 16, maxWidth: 720 }}>
          <h2 style={h2}>Your name</h2>
          <div className="as-grid">
            <label style={ui.label}>First name<input value={account.firstName} onChange={(e) => setAccount((a) => ({ ...a, firstName: e.target.value }))} autoComplete="given-name" maxLength={80} style={ui.field} /></label>
            <label style={ui.label}>Last name<input value={account.lastName} onChange={(e) => setAccount((a) => ({ ...a, lastName: e.target.value }))} autoComplete="family-name" maxLength={80} style={ui.field} /></label>
          </div>
          <div>
            <div style={{ fontSize: 13, color: INK.muted }}>Sign-in email</div>
            <div style={{ fontSize: 15, color: INK.ink, overflowWrap: "anywhere" }}>{account.email || "Not available"}</div>
            <div style={{ fontSize: 13, color: INK.muted, marginTop: 4 }}>To change it, email <a href={`mailto:${PAYMENTS_CONTACT}`} style={ui.quiet}>{PAYMENTS_CONTACT}</a>.</div>
          </div>
          <div><button type="submit" disabled={busy} style={{ ...ui.primary, minHeight: 44 }}>{busy ? "Saving…" : "Save"}</button></div>
        </form>
      )}

      {tab === "security" && (
        <form onSubmit={savePassword} style={{ ...card, display: "grid", gap: 16, maxWidth: 520 }}>
          <h2 style={h2}>Change password</h2>
          <PasswordField label="Current password" value={pw.current} onChange={(v) => setPw((p) => ({ ...p, current: v }))} autoComplete="current-password" />
          <PasswordField label="New password" value={pw.next} onChange={(v) => setPw((p) => ({ ...p, next: v }))} autoComplete="new-password" />
          <PasswordField label="Confirm new password" value={pw.confirm} onChange={(v) => setPw((p) => ({ ...p, confirm: v }))} autoComplete="new-password" />
          <p style={{ margin: 0, fontSize: 13, color: INK.muted }}>At least 8 characters.</p>
          <div><button type="submit" disabled={busy || !pw.current || !pw.next} style={{ ...ui.primary, minHeight: 44 }}>{busy ? "Saving…" : "Change password"}</button></div>
        </form>
      )}

      {tab === "notifications" && (
        <section style={{ ...card, display: "grid", gap: 14, maxWidth: 720 }}>
          <h2 style={h2}>Tell me about new requests and messages</h2>
          {[["notifications", "By email"], ["sms", "By SMS"]].map(([key, label]) => (
            <label key={key} style={{ display: "flex", gap: 12, alignItems: "center", minHeight: 44, fontSize: 15, color: INK.ink, cursor: "pointer" }}>
              <input type="checkbox" checked={!!account[key]} onChange={(e) => saveNotifications({ [key]: e.target.checked })} style={{ width: 20, height: 20 }} />
              {label}
            </label>
          ))}
          <p style={{ margin: 0, fontSize: 13, color: INK.muted }}>Email and SMS alerts are being switched on. Until then, everything arrives in My Messages and on your Home.</p>
        </section>
      )}

      {tab === "roles" && (
        <div style={{ display: "grid", gap: 16, maxWidth: 720 }}>
          <section style={{ ...card, display: "grid", gap: 10 }}>
            <h2 style={h2}>Your roles</h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {roles.length ? roles.map((r) => <span key={r} style={{ background: INK.warm, borderRadius: RADIUS.pill, padding: "4px 12px", fontSize: 13, color: INK.ink }}>{r}</span>) : <span style={{ fontSize: 14, color: INK.muted }}>No roles on file</span>}
            </div>
            {roles.some((r) => ADVISOR_ROLES.includes(r)) && (
              <>
                <p style={{ margin: "6px 0 0", fontSize: 14, color: INK.body }}>Removing your advisor role hides your advisor profile. Your other roles stay. You can get it back within 30 days.</p>
                <div><button type="button" onClick={removeAdvisorRole} disabled={busy} style={{ ...ui.button, minHeight: 44, color: STATUS.bad, borderColor: STATUS.bad }}>Remove advisor role</button></div>
              </>
            )}
          </section>
          <section style={{ ...card, display: "grid", gap: 10, borderColor: STATUS.badSoft }}>
            <h2 style={h2}>Delete your account</h2>
            <p style={{ margin: 0, fontSize: 14, color: INK.body }}>This removes every role on your account and all your data. BIG deletes it for you so nothing is left behind.</p>
            <div><a href={deleteRequest} style={{ ...ui.button, minHeight: 44, textDecoration: "none", color: STATUS.bad, borderColor: STATUS.bad }}><Mail size={16} aria-hidden="true" /> Ask BIG to delete my account</a></div>
          </section>
        </div>
      )}
    </main>
  )
}

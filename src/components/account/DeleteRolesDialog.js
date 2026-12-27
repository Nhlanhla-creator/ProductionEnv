/**
 * Delete one or more roles, or the whole account (ADM-11). Used by every Settings page and by the
 * BIG admin lists, so the rules are the same for everyone. Plan: claude/account-deletion-plan.md.
 *
 * <DeleteRolesDialog open uid={uid} onClose={...} />                      a member, from Settings
 * <DeleteRolesDialog open uid={uid} preselect={role} onClose={...} />     the ✕ beside a role in the profile menu
 * <DeleteRolesDialog open uid={row.id} mode="admin" name={row.companyName} onDone={reload} onClose={...} />
 */
import React, { useEffect, useState } from "react"
import { doc, getDoc } from "firebase/firestore"
import { X, AlertTriangle } from "lucide-react"
import { db, auth } from "../../firebaseConfig"
import { BRAND, INK, STATUS } from "../../design/kit"
import { listRoles, isOneOf, roleDeletion, roleLabel, scheduleDeletion, formatDay, SIGN_IN_DAYS, REMOVE_DAYS } from "../../utils/accountDeletion"
import { askServerToSaveSummary } from "../../services/companySummary"

const DAY = 24 * 60 * 60 * 1000

export default function DeleteRolesDialog({ open, onClose, uid, mode = "self", name = "", preselectAll = false, preselect = "", onDone }) {
  const [userData, setUserData] = useState(null)
  const [picked, setPicked] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!open || !uid) return
    let live = true
    setLoading(true); setError(""); setPicked([])
    getDoc(doc(db, "users", uid))
      .then((snap) => {
        if (!live) return
        const data = snap.exists() ? snap.data() : {}
        setUserData(data)
        const free = listRoles(data).filter((r) => !roleDeletion(data.roles?.[r]))
        if (preselect) setPicked(free.filter((r) => isOneOf(r, [preselect])))
        else if (preselectAll || free.length === 1) setPicked(free)
      })
      .catch((e) => live && setError(`We couldn't load this account: ${e?.message || e}`))
      .finally(() => live && setLoading(false))
    return () => { live = false }
  }, [open, uid, preselectAll, preselect])

  if (!open) return null

  const roles = listRoles(userData || {})
  const free = roles.filter((r) => !roleDeletion(userData?.roles?.[r]))
  const pending = roles.filter((r) => roleDeletion(userData?.roles?.[r]))
  const everything = free.length > 0 && picked.length === free.length && pending.length === 0
  const today = Date.now()
  const signInEnds = formatDay(today + SIGN_IN_DAYS * DAY)
  const removeOn = formatDay(today + REMOVE_DAYS * DAY)
  const who = mode === "admin" ? (name || "This member") : "You"
  const toggle = (r) => setPicked((p) => (p.includes(r) ? p.filter((x) => x !== r) : [...p, r]))

  const confirm = async () => {
    if (!picked.length) { setError("Pick at least one role."); return }
    setBusy(true); setError("")
    try {
      await scheduleDeletion(uid, picked, { by: mode === "admin" ? "admin" : "self", byUid: auth.currentUser?.uid || null })
      await askServerToSaveSummary(uid) // other members stop seeing them now, not tomorrow
      onDone && onDone({ roles: picked })
      if (mode === "self") window.location.reload()
      else onClose()
    } catch (e) {
      setError(`Nothing was deleted. ${e?.message || e}`)
    } finally {
      setBusy(false)
    }
  }

  const row = { display: "flex", gap: 12, padding: "10px 0", borderTop: `1px solid ${INK.line}` }
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="delete-roles-title" onClick={onClose}
      style={{ position: "fixed", inset: 0, background: "rgba(28,28,28,.55)", zIndex: 4000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, fontFamily: "Inter, system-ui, sans-serif" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: INK.card, borderRadius: 14, width: "100%", maxWidth: 520, maxHeight: "92vh", overflowY: "auto", padding: 24, color: INK.body, boxShadow: "0 20px 50px rgba(0,0,0,.25)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
          <h2 id="delete-roles-title" style={{ margin: 0, fontSize: 20, color: INK.ink }}>{mode === "admin" ? `Delete ${name || "this member"}` : "Delete roles or your account"}</h2>
          <button type="button" onClick={onClose} aria-label="Close" style={{ border: "none", background: "none", cursor: "pointer", color: INK.muted, padding: 4 }}><X size={20} /></button>
        </div>

        {loading ? <p style={{ color: INK.muted }}>Loading…</p> : (
          <>
            <p style={{ margin: "12px 0 8px", fontWeight: 600, color: INK.ink }}>Which roles?</p>
            {free.length === 0 && <p style={{ color: INK.muted, margin: 0 }}>Every role on this account is already being deleted.</p>}
            {free.map((r) => (
              <label key={r} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", cursor: "pointer" }}>
                <input type="checkbox" checked={picked.includes(r)} onChange={() => toggle(r)} style={{ width: 18, height: 18, accentColor: STATUS.bad }} />
                <span>{roleLabel(r)}</span>
              </label>
            ))}
            {free.length > 1 && (
              <button type="button" onClick={() => setPicked(everything ? [] : free)} style={{ border: "none", background: "none", color: BRAND.oldCopper, cursor: "pointer", padding: "4px 0", fontWeight: 600 }}>
                {everything ? "Clear" : "Pick every role (delete the account)"}
              </button>
            )}
            {pending.map((r) => {
              const d = roleDeletion(userData.roles?.[r])
              return <p key={r} style={{ margin: "6px 0", color: INK.muted, fontSize: 14 }}>{roleLabel(r)}: already being deleted on {formatDay(d.removeOn)}.</p>
            })}

            <div style={{ marginTop: 16, background: STATUS.warnSoft, borderRadius: 10, padding: "4px 14px" }}>
              <div style={{ ...row, borderTop: "none" }}><strong style={{ minWidth: 92, color: INK.ink }}>Now</strong><span>Hidden from other members: matching, lists and searches.</span></div>
              <div style={row}><strong style={{ minWidth: 92, color: INK.ink }}>Until {signInEnds.split(" ").slice(0, 2).join(" ")}</strong><span>{who === "You" ? "You can still sign in" : "They can still sign in"} and keep the {everything ? "account" : "roles"} with one click.</span></div>
              <div style={row}><strong style={{ minWidth: 92, color: INK.ink }}>Until {removeOn.split(" ").slice(0, 2).join(" ")}</strong><span style={{ minWidth: 0, overflowWrap: "anywhere" }}>Closed. {who === "You" ? "To keep it, contact" : "Members contact"} BIG at support@bigmarketplace.africa.</span></div>
              <div style={row}><strong style={{ minWidth: 92, color: INK.ink }}>{removeOn.split(" ").slice(0, 2).join(" ")}</strong><span>Names, contacts, documents and messages are removed. Anonymous figures (sector, province, size, scores, deals) stay in BIG's market insights.</span></div>
            </div>

            {everything && (
              <p style={{ display: "flex", gap: 8, alignItems: "flex-start", margin: "14px 0 0", color: STATUS.bad, fontSize: 14 }}>
                <AlertTriangle size={18} style={{ flex: "none", marginTop: 1 }} />
                {mode === "admin" ? "Every role is picked, so the whole account will be deleted." : "Every role is picked, so your whole account will be deleted."}
              </p>
            )}
            {error && <p role="alert" style={{ color: STATUS.bad, margin: "12px 0 0" }}>{error}</p>}

            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 20, flexWrap: "wrap" }}>
              <button type="button" onClick={onClose} style={{ padding: "10px 18px", borderRadius: 8, border: `1px solid ${INK.line}`, background: INK.card, color: INK.ink, cursor: "pointer", fontWeight: 600 }}>Cancel</button>
              <button type="button" onClick={confirm} disabled={busy || !picked.length}
                style={{ padding: "10px 18px", borderRadius: 8, border: "none", background: STATUS.bad, color: "#FFFFFF", cursor: busy || !picked.length ? "not-allowed" : "pointer", opacity: busy || !picked.length ? 0.6 : 1, fontWeight: 600 }}>
                {busy ? "Deleting…" : everything ? (mode === "admin" ? "Delete the account" : "Delete my account") : `Delete ${picked.length || ""} role${picked.length === 1 ? "" : "s"}`.replace("  ", " ")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

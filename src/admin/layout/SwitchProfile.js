import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { ArrowRightLeft } from "lucide-react"
import { useRoles } from "../../hooks/useRoles"
import { getRoleRoute, isSameRole, roleLabel } from "../../config/headerConfig"
import { INK } from "../../design/kit"
import styles from "./admin-header.module.css"

/** Lets a BIG admin who also has other roles go back to them, as Switch Profile does on every other dashboard. */
export default function SwitchProfile() {
  const navigate = useNavigate()
  const { availableRoles, switchRole } = useRoles()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState("")
  const box = useRef(null)
  const others = availableRoles.filter((r) => !isSameRole(r, "Admin") && getRoleRoute(r))

  useEffect(() => {
    if (!open) return undefined
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false) }
    const esc = (e) => { if (e.key === "Escape") setOpen(false) }
    document.addEventListener("mousedown", away)
    document.addEventListener("keydown", esc)
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc) }
  }, [open])

  if (!others.length) return null

  const go = async (role) => {
    setError("")
    try {
      await switchRole(role)
      navigate(getRoleRoute(role))
    } catch (e) {
      console.error("Could not switch profile:", e)
      setError("We couldn't switch profile. Please try again.")
    }
  }

  const button = { display: "flex", alignItems: "center", gap: 8, minHeight: 40, padding: "0 12px", borderRadius: 8, background: INK.card, color: INK.ink, font: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }
  return (
    <div ref={box} style={{ position: "relative", flex: "none" }}>
      <button type="button" aria-label="Switch profile" title="Switch profile" aria-expanded={open} onClick={() => { setError(""); setOpen(!open) }} style={{ ...button, border: `1px solid ${INK.line}` }}>
        <ArrowRightLeft size={16} aria-hidden="true" /> <span className={styles["switch-label"]}>Switch profile</span>
      </button>
      {open && (
        <div role="group" aria-label="Your other profiles" style={{ position: "absolute", top: 46, right: 0, minWidth: 200, padding: 6, background: INK.card, border: `1px solid ${INK.line}`, borderRadius: 10, boxShadow: "0 10px 30px rgba(0,0,0,.12)", zIndex: 1000 }}>
          {others.map((role) => (
            <button key={role} type="button" onClick={() => go(role)} style={{ ...button, width: "100%", border: "none" }}>{roleLabel(role)}</button>
          ))}
          {error && <p role="alert" style={{ margin: 8, fontSize: 13, color: INK.body }}>{error}</p>}
        </div>
      )}
    </div>
  )
}

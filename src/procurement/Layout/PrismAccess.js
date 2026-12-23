// BIG Prism is for corporate accounts. Anyone else gets a plain explanation, not an empty dashboard.
import { useCallback, useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { doc, getDoc } from "firebase/firestore"
import { db } from "../../firebaseConfig"
import { useAuth } from "../../context/useAuth"
import { devBypassOn } from "../../utils/siteMode"
import { FONT, INK, ui } from "../../design/kit"

const ROLES = ["corporate", "procurement", "procurementmanager", "procurementbuyer", "buyer", "admin"]

export const canOpenPrism = (account = {}) =>
  [account.role, account.roleArray, account.roles]
    .flat()
    .flatMap((r) => (typeof r === "string" ? r.split(",") : []))
    .some((r) => ROLES.includes(r.toLowerCase().replace(/[^a-z]/g, "")))

export default function PrismAccess({ children }) {
  const { user, userData, userRoles = [] } = useAuth()
  const navigate = useNavigate()
  const uid = user?.uid
  const known = devBypassOn() || canOpenPrism(userData || {}) || canOpenPrism({ roles: userRoles })
  const [answer, setAnswer] = useState(null) // null while checking, then yes | no | error

  // Straight after sign-up or a role change the roles held in memory can be old, so ask once before saying no
  const check = useCallback(async () => {
    setAnswer(null)
    try {
      const snap = await getDoc(doc(db, "users", uid))
      setAnswer(snap.exists() && canOpenPrism(snap.data()) ? "yes" : "no")
    } catch (err) {
      console.error("[BIG Prism] role check failed:", err)
      setAnswer("error")
    }
  }, [uid])

  useEffect(() => {
    if (!known && uid) check()
  }, [known, uid, check])

  if (known || answer === "yes") return children

  const [title, text] =
    answer === "no"
      ? ["BIG Prism is for corporate accounts", "This account doesn't have a corporate role. Sign in with your corporate account to open it."]
      : answer === "error"
      ? ["We couldn't check your account", "Check your connection and try again."]
      : ["Opening BIG Prism", "One moment."]

  return (
    <div className="big-kit" role="status" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, fontFamily: FONT.body, color: INK.ink }}>
      <div style={{ ...ui.card, maxWidth: 440, padding: 24, display: "grid", gap: 12 }}>
        <h1 style={{ margin: 0, fontSize: 20 }}>{title}</h1>
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>{text}</p>
        {answer === "no" && <button type="button" style={{ ...ui.primary, justifySelf: "start" }} onClick={() => navigate("/")}>Back to BIG Marketplace</button>}
        {answer === "error" && <button type="button" style={{ ...ui.primary, justifySelf: "start" }} onClick={check}>Try again</button>}
      </div>
    </div>
  )
}

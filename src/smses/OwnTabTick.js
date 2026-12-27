/** The "separate login" tick box on the sign-in page, test site only. What it does is in utils/ownTabLogin.js. */
import React from "react"
import { INK, ROLE } from "../design/kit"
import { isOwnTab, ownTabAllowed, setOwnTab } from "../utils/ownTabLogin"

export default function OwnTabTick() {
  if (!ownTabAllowed()) return null
  const on = isOwnTab()
  return (
    <div style={{ textAlign: "left", fontFamily: "Inter, sans-serif" }}>
      <label htmlFor="own-tab-login" style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, margin: 0, fontSize: 14, fontWeight: 500, color: INK.ink, cursor: "pointer" }}>
        <input id="own-tab-login" type="checkbox" checked={on} aria-describedby="own-tab-login-hint" onChange={(e) => setOwnTab(e.target.checked)} style={{ width: 20, height: 20, margin: 0, flex: "none", accentColor: ROLE.action }} />
        Use a separate login in this tab
      </label>
      <p id="own-tab-login-hint" style={{ margin: "0 0 8px 30px", fontSize: 13, lineHeight: 1.45, color: INK.muted }}>
        {on ? "Your other tabs keep their own login. Closing this tab signs you out of it." : "For demos on the test site. Tick this before you type your details."}
      </p>
    </div>
  )
}

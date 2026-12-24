/** The tick box on the sign-in page. What it does is in hooks/staySignedIn.js. */
import React from "react"
import { INK, ROLE } from "../design/kit"

export default function StaySignedInTick({ checked, onChange }) {
  return (
    <div style={{ textAlign: "left", fontFamily: "Inter, sans-serif" }}>
      <label htmlFor="stay-signed-in" style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, margin: 0, fontSize: 14, fontWeight: 500, color: INK.ink, cursor: "pointer" }}>
        <input id="stay-signed-in" type="checkbox" checked={checked} aria-describedby="stay-signed-in-hint" onChange={(e) => onChange(e.target.checked)} style={{ width: 20, height: 20, margin: 0, flex: "none", accentColor: ROLE.action }} />
        Keep me signed in on this device
      </label>
      <p id="stay-signed-in-hint" style={{ margin: "0 0 8px 30px", fontSize: 13, lineHeight: 1.45, color: INK.muted }}>
        {checked ? "You'll stay signed in until you haven't used BIG for 14 days. Don't use this on a shared computer." : "We'll sign you out after 30 minutes without use, or when you close your browser."}
      </p>
    </div>
  )
}

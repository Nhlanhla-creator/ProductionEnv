/** Shown for an address that doesn't exist. Before this, a wrong link opened a blank white page. */
import React from "react"
import { Link } from "react-router-dom"
import { FONT, INK, KIT_CSS, TYPE, ui } from "../design/kit"

export default function NotFound() {
  return (
    <main className="big-kit" style={{ minHeight: "100vh", background: INK.canvas, fontFamily: FONT.body, color: INK.body, display: "grid", placeItems: "center", padding: 24 }}>
      <style>{KIT_CSS}</style>
      <div style={{ textAlign: "center", maxWidth: 420 }}>
        <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true" fill="none" stroke={INK.ink} strokeWidth="3" strokeLinecap="round"><circle cx="42" cy="42" r="26" /><path d="M61 61l20 20M34 42h16" /></svg>
        <h1 style={{ ...TYPE.h1, color: INK.ink, margin: "16px 0 8px" }}>We can't find that page</h1>
        <p style={{ ...TYPE.body, margin: "0 0 20px" }}>The link may be old or mistyped.</p>
        <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
          <Link to="/" style={{ ...ui.primary, minHeight: 44, display: "inline-flex", alignItems: "center", textDecoration: "none" }}>Go to the home page</Link>
          <Link to="/auth" style={{ ...ui.button, minHeight: 44, display: "inline-flex", alignItems: "center", textDecoration: "none" }}>Sign in</Link>
        </div>
      </div>
    </main>
  )
}

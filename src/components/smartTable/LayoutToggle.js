/**
 * Cards or table, per page and per user. Agreed 14 Dec 2026 for Tenders, Events, Ventures and Open calls:
 * a table view where it is easier to follow, as long as it looks better. The choice is saved with the user
 * (services/settingsSync.js), with a copy in this browser.
 */
import React, { useCallback, useEffect, useState } from "react"
import { LayoutGrid, Rows3 } from "lucide-react"
import { linkSetting, PERSON, saveSetting } from "../../services/settingsSync"
import { auth } from "../../firebaseConfig"
import { INK, BRAND, FONT } from "../../design/kit"

const keyFor = (page, uid) => `bigLayout:v1:${page}:${uid || "anon"}`

export function useLayout(page, fallback = "table") {
  const [uid, setUid] = useState(() => auth?.currentUser?.uid || null)
  const key = keyFor(page, uid)
  const read = useCallback(() => {
    try {
      const v = (window.localStorage.getItem(key) || "").replace(/"/g, "") // older choices were saved without quotes
      return v === "cards" || v === "table" ? v : fallback
    } catch {
      return fallback
    }
  }, [key, fallback])
  const [layout, setLayoutState] = useState(read)
  useEffect(() => (typeof auth?.onAuthStateChanged === "function" ? auth.onAuthStateChanged((u) => setUid(u?.uid || null)) : undefined), [])
  useEffect(() => {
    setLayoutState(read())
    return linkSetting(PERSON, uid, `layout:${page}`, key, () => setLayoutState(read()))
  }, [uid, page, key, read])
  // Saved only when someone picks, so a page they have never switched keeps following BIG's default.
  const choose = (v) => { setLayoutState(v); saveSetting(PERSON, uid, `layout:${page}`, key, v) }
  return [layout, choose]
}

const OPTIONS = [
  ["cards", "Cards", LayoutGrid],
  ["table", "Table", Rows3],
]

export default function LayoutToggle({ value, onChange, label = "Layout" }) {
  return (
    <div role="group" aria-label={label} style={{ display: "inline-flex", padding: 3, borderRadius: 10, background: INK.canvas, border: `1px solid ${INK.line}`, gap: 2 }}>
      {OPTIONS.map(([k, l, Icon]) => {
        const on = value === k
        return (
          <button key={k} type="button" aria-pressed={on} onClick={() => onChange(k)} title={`Show as ${l.toLowerCase()}`}
            style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 8, border: "none", cursor: "pointer", fontFamily: FONT.body, fontSize: 13, fontWeight: 600,
              background: on ? "#FFFFFF" : "transparent", color: on ? BRAND.birch : INK.muted, boxShadow: on ? "0 1px 3px rgba(28,28,28,0.10)" : "none" }}>
            <Icon size={15} aria-hidden="true" />{l}
          </button>
        )
      })}
    </div>
  )
}

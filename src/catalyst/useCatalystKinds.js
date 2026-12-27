/**
 * The signed-in catalyst's kinds, for the menu and the billing pages (catalyst round step 2, 28 Dec 2026).
 * Read once per visit; `announceKinds` updates every open copy after the profile or the one-time question saves.
 */
import { useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { auth } from "../firebaseConfig"
import { loadKindsState } from "./CatalystKindsPrompt"

const EVENT = "big:catalyst-kinds"
let known = null // { uid, kinds }

export const announceKinds = (uid, kinds) => {
  known = { uid, kinds }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: known }))
}

/** `null` while loading, then the list (empty when none is saved). */
export function useCatalystKinds() {
  const [kinds, setKinds] = useState(known?.kinds ?? null)
  useEffect(() => {
    let live = true
    const onChange = (e) => { known = e.detail; if (live) setKinds(e.detail.kinds) }
    window.addEventListener(EVENT, onChange)
    const stop = onAuthStateChanged(auth, async (user) => {
      if (!user) { if (live) setKinds([]); return }
      if (known?.uid === user.uid) { if (live) setKinds(known.kinds); return }
      try {
        const { saved } = await loadKindsState(user.uid)
        known = { uid: user.uid, kinds: saved }
        if (live) setKinds(saved)
      } catch (error) {
        console.warn("Couldn't read the kind of catalyst:", error?.message || error)
        if (live) setKinds([])
      }
    })
    return () => { live = false; stop(); window.removeEventListener(EVENT, onChange) }
  }, [])
  return kinds
}

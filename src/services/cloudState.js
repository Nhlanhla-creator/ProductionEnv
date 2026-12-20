/**
 * Saved state: keeps small named records in one Firestore collection and in step across devices.
 * Used by the Growth Suite (mos/{companyId}/state) and by each user's own settings (users/{uid}/appState).
 *
 * The two rules that protect data:
 *  - Nothing is written until the server's copy has been read. Otherwise an offline start would look like
 *    "nothing saved yet" and the first edit would replace real data with the starting values.
 *  - A record is written only when someone changes it, never because a screen opened.
 *
 * Each record is one document: { key, value (JSON text), v, updatedAt, ...stamp }. JSON text, because Firestore
 * can't store lists inside lists, which the Growth Suite registers use.
 */
import { doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore"

const VERSION = 1
const MAX_CHARS = 700000 // Firestore's limit is 1 MiB a document; some characters take up to 3 bytes
const DATE = "__date"

export const encode = (value) => JSON.stringify(value, function replace(k, v) {
  // JSON.stringify has already turned a Date into text by the time it gets here, so look at the original.
  const raw = this[k]
  return raw instanceof Date ? { [DATE]: raw.toISOString() } : v
})
export const decode = (text) => JSON.parse(text, (k, v) => (v && typeof v === "object" && typeof v[DATE] === "string" ? new Date(v[DATE]) : v))
export const docIdFor = (key) => encodeURIComponent(key).replace(/\./g, "%2E")

/**
 * @param collectionRef Firestore collection that holds the records
 * @param stamp         () => fields the security rules need on every write
 * @param onRecord      (key, value) => void, for records read at the start or changed on another device
 * @param onStatus      ({ state, at }) => void; state: loading, ready, saving, saved, error, unavailable
 */
export function openCloudState({ collectionRef, stamp, onRecord, onStatus = () => {}, delay = 800, loadTimeout = 12000, io = { doc, onSnapshot, setDoc, serverTimestamp } }) {
  const waiting = new Map() // key -> text still to send
  const sending = new Map() // key -> text on its way
  const timers = new Map()
  const known = new Map() // key -> text the server has
  let loaded = false
  let closed = false
  let stopListening = () => {}

  const report = (state) => { if (!closed) onStatus({ state, at: new Date() }) }
  const busy = () => waiting.size > 0 || sending.size > 0

  async function send(key) {
    clearTimeout(timers.get(key)); timers.delete(key)
    if (sending.has(key) || !waiting.has(key)) return // one write at a time per record, so the newest always lands last
    const text = waiting.get(key)
    waiting.delete(key)
    sending.set(key, text)
    try {
      await io.setDoc(io.doc(collectionRef, docIdFor(key)), { key, value: text, v: VERSION, updatedAt: io.serverTimestamp(), ...stamp() })
      sending.delete(key)
      known.set(key, text)
      if (waiting.has(key)) send(key)
      else if (!busy()) report("saved")
    } catch (error) {
      sending.delete(key)
      if (!waiting.has(key)) waiting.set(key, text) // keep it, so the next change or Try again sends it
      console.error("Could not save:", key, error?.code || error?.message)
      report("error")
    }
  }

  const ready = new Promise((resolve) => {
    const giveUp = () => { if (!loaded && !closed) { closed = true; stopListening(); onStatus({ state: "unavailable", at: new Date() }); resolve(false) } }
    const timer = setTimeout(giveUp, loadTimeout)
    report("loading")
    stopListening = io.onSnapshot(collectionRef, { includeMetadataChanges: true }, (snap) => {
      if (closed || (!loaded && snap.metadata.fromCache)) return
      snap.docs.forEach((d) => {
        const { key, value } = d.data()
        if (!key || typeof value !== "string" || d.metadata?.hasPendingWrites) return
        if (known.get(key) === value || waiting.has(key) || sending.has(key)) return
        known.set(key, value)
        try { onRecord(key, decode(value)) } catch { console.error("Skipped a saved record that could not be read:", key) }
      })
      if (!loaded) { loaded = true; clearTimeout(timer); report("ready"); resolve(true) }
    }, (error) => {
      console.error("Saved state is not available:", error?.code || error?.message)
      clearTimeout(timer)
      if (loaded) report("error"); else giveUp()
    })
  })

  return {
    ready,
    /** Queue a change. Returns false when it can't be saved. */
    save(key, value) {
      if (!loaded || closed) return false
      const text = encode(value)
      if (text === undefined || text.length > MAX_CHARS) { console.error("Too large to save:", key); report("error"); return false }
      if (text === known.get(key) && !waiting.has(key) && !sending.has(key)) return true
      waiting.set(key, text)
      report("saving")
      clearTimeout(timers.get(key))
      timers.set(key, setTimeout(() => send(key), delay))
      return true
    },
    /** Send everything now: when the page is hidden, or for Try again. */
    flush: () => Promise.all([...waiting.keys()].map(send)),
    busy,
    close() { if (closed) return Promise.resolve(); const last = Promise.all([...waiting.keys()].map(send)); closed = true; stopListening(); return last },
  }
}

/** Sends waiting changes when the page is hidden, and asks before closing while something is unsaved. */
export function guardPage(getState) {
  const hide = () => { if (document.visibilityState === "hidden") getState()?.flush() }
  const leave = (e) => { if (getState()?.busy()) { getState().flush(); e.preventDefault(); e.returnValue = "" } }
  document.addEventListener("visibilitychange", hide)
  window.addEventListener("beforeunload", leave)
  return () => { document.removeEventListener("visibilitychange", hide); window.removeEventListener("beforeunload", leave) }
}

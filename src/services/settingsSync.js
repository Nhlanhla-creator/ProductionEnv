/**
 * Settings that follow a person, or a company, from one device to the next: table views, cards or table,
 * saved tenders and events, publishing channels.
 *
 * This browser keeps a copy, so screens open at once and still work when saving isn't available. Firestore is the
 * shared copy: users/{uid}/appState for one person, users/{ownerUid}/companyState for a company's team.
 * The first time someone opens a setting after this release, the choices already in their browser are moved up.
 */
import { collection } from "firebase/firestore"
import { auth, db } from "../firebaseConfig"
import { guardPage, openCloudState } from "./cloudState"

export const PERSON = "appState"
export const COMPANY = "companyState"

const spaces = new Map() // "appState:uid" -> space
let watching = false

const readText = (k) => { try { return window.localStorage.getItem(k) } catch { return null } }
const writeText = (k, v) => { try { window.localStorage.setItem(k, v) } catch { /* private browsing or full storage: this session still works */ } }
const parse = (t) => { try { return t == null ? null : JSON.parse(t) } catch { return null } }

function watchSignIn() {
  if (watching || typeof auth?.onAuthStateChanged !== "function") return
  watching = true
  // Another person signing in on this computer gets their own settings, never the last person's.
  auth.onAuthStateChanged((u) => spaces.forEach((s, id) => { if (s.by !== (u?.uid || null)) { s.cloud.close(); spaces.delete(id) } }))
  guardPage(() => ({ flush: () => spaces.forEach((s) => s.cloud.flush()), busy: () => [...spaces.values()].some((s) => s.cloud.busy()) }))
}

function spaceFor(kind, uid) {
  const me = auth?.currentUser?.uid
  if (!me || !uid || (kind === PERSON && uid !== me)) return null
  const id = `${kind}:${uid}`
  if (spaces.has(id)) return spaces.get(id)
  watchSignIn()
  const s = { by: me, ready: false, server: new Map(), links: new Map(), early: new Map(), cloud: null }
  s.cloud = openCloudState({
    collectionRef: collection(db, "users", uid, kind),
    stamp: () => (kind === COMPANY ? { updatedBy: me } : {}),
    onRecord: (key, value) => {
      s.server.set(key, value)
      if (s.early.has(key)) return // changed here while loading: the newer choice wins
      const link = s.links.get(key)
      if (link) { writeText(link.localKey, JSON.stringify(value)); link.tell.forEach((f) => f()) }
    },
  })
  s.cloud.ready.then((ok) => {
    if (!ok) return
    s.ready = true
    s.links.forEach((link, key) => settle(s, key, link))
    s.early.clear()
  })
  spaces.set(id, s)
  return s
}

/** Brings this browser's copy and the saved copy together, once the saved copy has been read. */
function settle(s, key, link) {
  if (s.early.has(key)) { s.cloud.save(key, s.early.get(key)); return }
  if (s.server.has(key)) {
    const text = JSON.stringify(s.server.get(key))
    if (text !== readText(link.localKey)) { writeText(link.localKey, text); link.tell.forEach((f) => f()) }
    return
  }
  const mine = parse(readText(link.localKey))
  if (mine != null) s.cloud.save(key, mine)
}

/** Keep one setting in step. `onChange` runs when another device's choice arrives. Returns a function that stops it. */
export function linkSetting(kind, uid, key, localKey, onChange) {
  const s = spaceFor(kind, uid)
  if (!s) return () => {}
  const fresh = !s.links.has(key)
  const link = s.links.get(key) || { localKey, tell: new Set() }
  s.links.set(key, link)
  link.tell.add(onChange)
  if (fresh && s.ready) settle(s, key, link)
  return () => { link.tell.delete(onChange) }
}

/** Save a choice: here at once, and to the shared copy when there is one. */
export function saveSetting(kind, uid, key, localKey, value) {
  writeText(localKey, JSON.stringify(value))
  const s = spaceFor(kind, uid)
  if (!s) return
  s.server.set(key, value)
  if (s.ready) s.cloud.save(key, value); else s.early.set(key, value)
}

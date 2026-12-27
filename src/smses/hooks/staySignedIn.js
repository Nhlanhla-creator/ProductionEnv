/**
 * "Keep me signed in on this device" (product owner, 24 Dec 2026), for every dashboard.
 *
 * Ticked: signed out after 14 days without using BIG on this device.
 * Not ticked: signed out after 30 minutes without use, or when the browser closes.
 *
 * Firebase's own per-tab sessions aren't used: they would ask people to sign in again in every new tab. Instead a
 * cookie that ends with the browser is shared by all tabs, and a page that opens without it signs the person out.
 * A tab with its own login (utils/ownTabLogin.js, test site only) ends with the tab, so it leaves that cookie alone.
 */
import { isOwnTab } from "../../utils/ownTabLogin"
import { lastActivity } from "./sharedActivity"

export const SHORT_MS = 30 * 60 * 1000
export const LONG_MS = 14 * 24 * 60 * 60 * 1000
const KEY = "big:session"
const COOKIE = "big_session"

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null } catch { return null } }
const write = (value) => { try { localStorage.setItem(KEY, JSON.stringify(value)) } catch { /* no storage: 30 minutes applies */ } }
const hasCookie = () => { try { return document.cookie.split("; ").includes(`${COOKIE}=1`) } catch { return false } }
const cookie = (value, extra = "") => {
  try { document.cookie = `${COOKIE}=${value}; path=/; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}${extra}` } catch { /* cookies are off */ }
}

/** BIG admins can open everyone's records, so the longer time never applies to them. */
export function isBigAdmin(account = {}) {
  const { role, roles, roleArray, currentRole } = account || {}
  const names = [
    ...(Array.isArray(roleArray) ? roleArray : []), ...String(role || "").split(","), currentRole,
    ...(Array.isArray(roles) ? roles : Object.keys(roles || {})),
  ]
  return names.some((r) => String(r || "").trim().toLowerCase() === "admin")
}

/** Starts a session. `cookie` records whether the browser kept ours, so people who block cookies aren't signed out on every page. */
export function startSession(uid, keep = false) {
  if (isOwnTab()) return write({ uid, keep: false, cookie: false })
  cookie("1")
  write({ uid, keep: keep === true, cookie: hasCookie() })
}
/** Someone is signed in: start a 30-minute session unless theirs is already there (another tab may have saved their choice). */
export const ensureSession = (uid) => { if ((read() || {}).uid !== uid) startSession(uid) }
export function endSession() {
  try { localStorage.removeItem(KEY) } catch { /* nothing kept */ }
  if (!isOwnTab()) cookie("", "; Max-Age=0")
}
/** Called by the sign-in page once the account has been read. */
export const rememberSignIn = (uid, keep, account) => startSession(uid, keep === true && !isBigAdmin(account))

export const idleLimit = () => ((read() || {}).keep === true ? LONG_MS : SHORT_MS)

/** When a page opens with someone already signed in: should they be signed out? Sessions from before this change carry on. */
export function sessionEnded(uid, now = Date.now()) {
  const session = read()
  if (!session || session.uid !== uid) return false
  const last = lastActivity(0, now)
  if (last && now - last >= idleLimit()) return true
  return !session.keep && session.cookie === true && !hasCookie()
}

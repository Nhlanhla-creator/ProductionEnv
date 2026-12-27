/**
 * "Use a separate login in this tab" (product owner, 27 Dec 2026): several accounts side by side, for demos and tests.
 * Test site and local development only.
 *
 * Normally one login is shared by every tab. A tab with this on keeps its own login, and everything the pages remember
 * about a person (role, cached profile, last activity), in storage that belongs to that tab and ends when it closes.
 * It must be known before anything else runs, so src/index.js imports this first, and turning it on or off reloads the page.
 * Kept free of imports: firebaseConfig.js uses it.
 */
const KEY = "big:own-login"
const allowedOn = (host) => /(^|\.)bigmarketplace\.biz$|^(localhost|127\.0\.0\.1)$/i.test(host || "")

export const ownTabAllowed = (host = typeof window !== "undefined" ? window.location.hostname : "") => allowedOn(host)

const marked = () => { try { return ownTabAllowed() && window.sessionStorage.getItem(KEY) === "1" } catch { return false } }
const mark = () => { try { window.sessionStorage.setItem(KEY, "1"); return true } catch { return false } }

let own = marked()
export const isOwnTab = () => own

if (own) {
  // Pages read and write localStorage in over a hundred places. In this tab, all of them get the tab's own storage.
  try { Object.defineProperty(window, "localStorage", { configurable: true, get: () => window.sessionStorage }) } catch { /* the login itself is still separate */ }
  // Signing out empties the tab's storage. The tab stays separate, so it never picks up another tab's login.
  window.addEventListener("pagehide", () => { if (own) mark() })
}

/** Turns it on or off for this tab, then reloads so that everything starts from the right login. */
export function setOwnTab(on, reload = () => window.location.reload()) {
  if (!ownTabAllowed()) return
  if (on) { if (!mark()) return }
  else {
    own = false
    try { window.sessionStorage.clear() } catch { /* nothing kept */ }
  }
  reload()
}

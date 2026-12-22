/**
 * The last time this person did anything, shared by all their open tabs. Each tab used to keep its own 30-minute
 * timer, so a tab left alone signed them out while they were working in another (final QA, 22 Dec 2026).
 */
const KEY = "big:last-activity"
const WRITE_EVERY_MS = 5000
let lastWrite = 0

export function noteActivity(now = Date.now(), force = false) {
  if (!force && now - lastWrite < WRITE_EVERY_MS && now >= lastWrite) return
  lastWrite = now
  try { localStorage.setItem(KEY, String(now)) } catch { /* no storage: this tab's own timer still works */ }
}

/** The newer of this tab's last activity and any other tab's. A time in the future is ignored. */
export function lastActivity(own, now = Date.now()) {
  let shared = 0
  try { shared = Number(localStorage.getItem(KEY)) || 0 } catch { /* as above */ }
  return Math.max(own || 0, shared <= now ? shared : 0)
}

/* ════════════════════════════════════════════════════════════════════════════
   AI waste guard (14 Dec 2026). First step towards the BIG Companion rule
   "generate intelligence once per input version, reuse everywhere".

   cachedCallable(name, payload, options) calls a Cloud Function that produces
   an AI analysis, but only when this exact input has not been analysed before:

   - the key is the function name + a version + a stable hash of the input;
     any change in the input (a new figure, a corrected field) gives a new key,
     so a stale answer is never served for changed data;
   - identical calls made at the same time share one request (coalescing);
   - answers are kept in memory, in this browser, and in Firestore under the
     user (users/{uid}/aiInsights) so they survive refreshes and devices;
   - every saved answer records when it was made (cachedAt) for "as of" labels;
   - `force: true` (a "Regenerate" button) always calls the model.

   Use it only for analyses whose answer depends on the input alone. Never for
   document validation, emails, chat or anything that writes on the server.
   ════════════════════════════════════════════════════════════════════════ */
import { getFunctions, httpsCallable } from "firebase/functions"
import { getAuth } from "firebase/auth"
import { doc, getDoc, setDoc } from "firebase/firestore"
import { db } from "../firebaseConfig"

const DAY = 24 * 60 * 60 * 1000
const memory = new Map()
const inflight = new Map()
const stats = { hits: 0, calls: 0 }

/** JSON with sorted keys, so the same data always gives the same text. */
export function stableStringify(v) {
  if (v === null || typeof v !== "object") return JSON.stringify(v === undefined ? null : v)
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(",")}]`
  return `{${Object.keys(v).filter((k) => v[k] !== undefined && typeof v[k] !== "function").sort().map((k) => `${JSON.stringify(k)}:${stableStringify(v[k])}`).join(",")}}`
}

/** Two 32-bit FNV-1a hashes side by side: short, fast and collision-safe enough for a cache key. */
export function hashOf(value) {
  const s = typeof value === "string" ? value : stableStringify(value)
  let h1 = 0x811c9dc5
  let h2 = 0x01000193 ^ s.length
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0
  }
  return h1.toString(36) + h2.toString(36)
}

const lsGet = (k) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null } catch { return null } }
const lsSet = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)) } catch {
    // Storage full: drop our older entries and try once more.
    try { Object.keys(localStorage).filter((x) => x.startsWith("aiInsight:")).slice(0, 50).forEach((x) => localStorage.removeItem(x)); localStorage.setItem(k, JSON.stringify(v)) } catch { /* give up quietly */ }
  }
}
const fresh = (entry, ttlDays) => entry && entry.cachedAt && Date.now() - new Date(entry.cachedAt).getTime() < ttlDays * DAY

/**
 * @param {string} name      Cloud Function name, e.g. "generateKpiAnalysis"
 * @param {object} payload   exactly what the function receives
 * @param {object} [opts]
 * @param {string} [opts.version="1"]  bump when the function's prompt changes, so old answers are not reused
 * @param {number} [opts.ttlDays=30]   maximum age of a reused answer
 * @param {boolean} [opts.force=false] skip the cache (Regenerate)
 * @param {boolean} [opts.shared=false] true when the answer does not depend on who asks (no user data in the key's owner)
 * @returns {Promise<{data: any, cached: boolean, cachedAt: string}>} same `data` shape as httpsCallable
 */
export async function cachedCallable(name, payload, { version = "1", ttlDays = 30, force = false, functionsInstance } = {}) {
  const key = `${name}:v${version}:${hashOf(payload)}`
  const uid = getAuth().currentUser?.uid || "anon"
  const lsKey = `aiInsight:${uid}:${key}`

  if (!force) {
    const m = memory.get(lsKey)
    if (fresh(m, ttlDays)) { stats.hits += 1; return { data: m.data, cached: true, cachedAt: m.cachedAt } }
    const l = lsGet(lsKey)
    if (fresh(l, ttlDays)) { memory.set(lsKey, l); stats.hits += 1; return { data: l.data, cached: true, cachedAt: l.cachedAt } }
    if (inflight.has(lsKey)) return inflight.get(lsKey)
  }

  const run = (async () => {
    if (!force && uid !== "anon") {
      try {
        const snap = await getDoc(doc(db, "users", uid, "aiInsights", key.replace(/[/:]/g, "_")))
        const f = snap.exists() ? snap.data() : null
        if (f && fresh(f, ttlDays)) {
          const entry = { data: f.data, cachedAt: f.cachedAt }
          memory.set(lsKey, entry); lsSet(lsKey, entry); stats.hits += 1
          return { ...entry, cached: true }
        }
      } catch { /* no read access: fall through to the model */ }
    }
    stats.calls += 1
    const res = await httpsCallable(functionsInstance || getFunctions(), name)(payload)
    const entry = { data: res.data, cachedAt: new Date().toISOString() }
    memory.set(lsKey, entry)
    lsSet(lsKey, entry)
    if (uid !== "anon") {
      // Firestore can't store undefined; JSON round-trip drops it. Large answers are kept in the browser only.
      const body = JSON.parse(JSON.stringify(entry))
      if (JSON.stringify(body).length < 800000) {
        setDoc(doc(db, "users", uid, "aiInsights", key.replace(/[/:]/g, "_")), { ...body, capability: name, version, inputHash: key.split(":").pop() }).catch(() => {})
      }
    }
    return { ...entry, cached: false }
  })()

  inflight.set(lsKey, run)
  try { return await run } finally { inflight.delete(lsKey) }
}

/** For checks and the cost audit: how many answers were reused versus generated in this session. */
export const aiCacheStats = () => ({ ...stats })

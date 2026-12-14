/**
 * Keeps AI match results for this browser session when saving them to Firestore is refused.
 *
 * The AI analysis runs in a Cloud Function and returns its scores to the browser, which then saves them.
 * The Firestore rules currently let only admins write those results, so the save fails for SMEs. Until
 * the Cloud Function saves the results itself (see the Developer notes log), the scores are kept here so
 * the person who ran the analysis still sees them in this session. Nothing here is shared or permanent.
 */
const memory = new Map()
const key = (kind, id) => `bigAiMatches:${kind}:${id}`

export function keepAiResults(kind, id, results) {
  if (!id || !results) return
  memory.set(key(kind, id), results)
  try {
    window.sessionStorage.setItem(key(kind, id), JSON.stringify(results))
  } catch {
    // Storage can be full or blocked; the in-memory copy still serves this page.
  }
}

export function readAiResults(kind, id) {
  if (!id) return null
  if (memory.has(key(kind, id))) return memory.get(key(kind, id))
  try {
    const raw = window.sessionStorage.getItem(key(kind, id))
    if (raw) {
      const parsed = JSON.parse(raw)
      memory.set(key(kind, id), parsed)
      return parsed
    }
  } catch {
    // Ignore unreadable storage.
  }
  return null
}

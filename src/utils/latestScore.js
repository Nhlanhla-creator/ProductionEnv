/**
 * The BIG Score this person last saw on My BIG Score, kept in their own browser so their other pages show the same
 * number. It is for the member's own screens only: funders, buyers and matching never read it.
 * The saved record (bigEvaluations) stays the source for everyone else.
 */
const keyFor = (uid) => `big:latest-score:${uid}`

export function rememberLatestScore(uid, { scores, stage, gateCap }) {
  if (!uid || !scores) return
  try {
    localStorage.setItem(keyFor(uid), JSON.stringify({ scores, stage: stage || null, gateCap: Number.isFinite(gateCap) ? gateCap : null, at: new Date().toISOString() }))
  } catch { /* private window or full storage: other pages use the saved record */ }
}

export function readLatestScore(uid) {
  try {
    const v = JSON.parse(localStorage.getItem(keyFor(uid)) || "null")
    return v && v.scores && !Number.isNaN(Date.parse(v.at)) ? v : null
  } catch { return null }
}

/** Whichever is newer: what the person last saw, or the saved record. */
export function newestScores(latest, saved) {
  const savedAt = Date.parse(saved?.scores?.lastUpdated || saved?.updatedAt || "") || 0
  if (latest && Date.parse(latest.at) >= savedAt) return { scores: latest.scores, stage: latest.stage, gateCap: latest.gateCap }
  return { scores: saved?.scores || {}, stage: null, gateCap: saved?.gateCap ?? null }
}

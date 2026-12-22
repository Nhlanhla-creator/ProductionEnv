import { useEffect, useState } from "react"

/**
 * The five pillar cards each report a first, partial score and then correct it as their evidence loads. Adding
 * those up as they arrive made the BIG Score change on screen (17, then 15) and look like a real drop.
 * This waits until every pillar has a score and none has changed for a moment, then hands over the whole set.
 *
 * @param scores  { compliance, legitimacy, leadership, operational, fundability }
 * @param owner   whose scores these are; a different owner starts again
 * @returns { scores, ready, timedOut } where scores is null until ready
 */
export const PILLAR_KEYS = ["compliance", "legitimacy", "leadership", "operational", "fundability"]

export function useSettledScores(scores, owner, { quiet = 1500, max = 12000 } = {}) {
  const [settled, setSettled] = useState({ owner: null, scores: null })
  const [timedOutFor, setTimedOutFor] = useState(null)
  const signature = PILLAR_KEYS.map((k) => (Number.isFinite(scores?.[k]) ? scores[k] : "")).join("|")

  useEffect(() => {
    if (!owner) return undefined
    const parts = signature.split("|")
    if (parts.some((p) => p === "")) return undefined
    const t = setTimeout(() => {
      setSettled({ owner, scores: Object.fromEntries(PILLAR_KEYS.map((k, i) => [k, Number(parts[i])])) })
    }, quiet)
    return () => clearTimeout(t)
  }, [signature, owner, quiet])

  useEffect(() => {
    if (!owner) return undefined
    const t = setTimeout(() => setTimedOutFor(owner), max)
    return () => clearTimeout(t)
  }, [owner, max])

  const ready = !!owner && settled.owner === owner && !!settled.scores
  return { ready, scores: ready ? settled.scores : null, timedOut: !ready && !!owner && timedOutFor === owner }
}

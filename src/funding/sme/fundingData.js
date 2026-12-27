/**
 * Data for the SME funding screens.
 *
 * - Pillar scores: the set last shown on My BIG Score, or bigEvaluations/{uid}.scores if that is newer, with the
 *   stage from the profile.
 * - Funder matches: from the funding matching endpoint once it exists. Until then the screens show the sample
 *   funders in fixtures/smeFundingDemo.js and say so on the page. On the test site only: the live site shows none.
 *
 * Closed opportunities are left out of the matches (opportunity lifecycle rule), and the page says how many.
 */
import { useEffect, useState } from "react"
import { doc, getDoc } from "firebase/firestore"
import { onAuthStateChanged } from "firebase/auth"
import { auth, db } from "../../firebaseConfig"
import { resolveStage } from "../../smses/SMSEDashboard/big-score-methodology"
import { adjustedBigScore, bigWeightsFor } from "../models/adjustedScore"
import { demoScores, demoMatches } from "../fixtures/smeFundingDemo"
import { readLatestScore, newestScores } from "../../utils/latestScore"
import { samplesAllowed } from "../../utils/siteMode"
import { listMyRequests } from "../services/fundingRequestService"

const today = () => new Date().toISOString().slice(0, 10)
export const isClosed = (m) => !!m.deadline && m.deadline < today()

/** bigEvaluations uses "fundability" for Capital appeal; the methodology uses "capitalAppeal". */
const fromEvaluation = (s = {}) => ({
  compliance: s.compliance, legitimacy: s.legitimacy, governanceLeadership: s.governanceLeadership ?? s.leadership,
  operational: s.operational, capitalAppeal: s.capitalAppeal ?? s.fundability,
})

export function useFundingData() {
  const [state, setState] = useState({ loading: true })
  useEffect(() => onAuthStateChanged(auth, async (u) => {
    let scoreInfo = null
    if (u) {
      try {
        const [ev, prof] = await Promise.all([getDoc(doc(db, "bigEvaluations", u.uid)), getDoc(doc(db, "universalProfiles", u.uid))])
        const newest = newestScores(readLatestScore(u.uid), ev.exists() ? ev.data() : null)
        const scores = fromEvaluation(newest.scores)
        const stage = newest.stage || resolveStage(prof.exists() ? prof.data() : {}).stage
        if (stage && Object.values(scores).every(Number.isFinite)) scoreInfo = { stage, gateCap: newest.gateCap || 100, scores, sample: false }
      } catch { /* fall back to the sample */ }
    }
    // Funding endpoints don't exist yet: samples on the test site, nothing on the live site.
    const samples = samplesAllowed()
    const info = scoreInfo || (samples ? { ...demoScores, sample: true } : null)
    const all = samples ? demoMatches : []
    const open = all.filter((m) => !isClosed(m))
    const matches = open.map((m) => ({ ...m, result: adjustedBigScore({ scores: info.scores, stage: info.stage, gateCap: info.gateCap, funderWeights: m.weights || bigWeightsFor(info.stage) }) }))
    let requests = []
    try { requests = u ? await listMyRequests() : [] } catch { /* none */ }
    setState({ loading: false, scoreInfo: info, matches, closedCount: all.length - open.length, requests, sampleMatches: samples })
  }), [])
  return state
}

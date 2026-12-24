/** Compares every made-up intern with every made-up internship, as each side sees it. No database. */
import { matchForHost, matchForIntern } from "../Interns/internMatch"
import { APPLY_RULES } from "../Interns/internModel"
import { buildSummary, DEFAULT_PREFS, summaryAsProfile } from "../Interns/sharing/sharing"
import { INTERNS, INTERNSHIPS, RIGHT_INTERN_PAIRS } from "./cast"

export const STRONG = 80
export function checkInternMatching() {
  return INTERNSHIPS.flatMap((job) => INTERNS.map((intern) => {
    // A host reads the intern's summary, never the full profile, so the check does the same.
    const seenByHost = summaryAsProfile(buildSummary(intern.id, intern.profile, DEFAULT_PREFS))
    const right = RIGHT_INTERN_PAIRS.some(([i, j]) => i === intern.id && j === job.id)
    const mine = matchForIntern(intern.profile, job.request).score
    const theirs = matchForHost(job.request, seenByHost).score
    return { name: `${intern.id} and ${job.id}`, internId: intern.id, jobId: job.id, right, intern: mine, host: theirs,
      ok: mine === theirs && (right ? mine >= STRONG : mine < APPLY_RULES.minMatch) }
  }))
}

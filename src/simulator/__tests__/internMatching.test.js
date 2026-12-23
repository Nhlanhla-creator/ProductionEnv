import { matchForHost, matchForIntern, matchForInvite } from "../../Interns/internMatch"
import { APPLY_RULES } from "../../Interns/internModel"
import { buildSummary, DEFAULT_PREFS, summaryAsProfile } from "../../Interns/sharing/sharing"
import { INTERNS, INTERNSHIPS, RIGHT_INTERN_PAIRS } from "../cast"

const pairs = INTERNSHIPS.flatMap((job) => INTERNS.map((intern) => {
  // A host reads the intern's summary, never the full profile, so the check does the same.
  const seenByHost = summaryAsProfile(buildSummary(intern.id, intern.profile, DEFAULT_PREFS))
  return {
    name: `${intern.id} and ${job.id}`,
    right: RIGHT_INTERN_PAIRS.some(([i, j]) => i === intern.id && j === job.id),
    intern: matchForIntern(intern.profile, job.request).score,
    host: matchForHost(job.request, seenByHost).score,
    invite: matchForInvite(seenByHost, job.request).score,
  }
}))
const right = pairs.filter((p) => p.right)
const wrong = pairs.filter((p) => !p.right)

test("the right intern and internship match strongly, whoever is looking", () => {
  expect(right).toHaveLength(RIGHT_INTERN_PAIRS.length)
  right.forEach((p) => {
    expect([p.name, p.intern >= 80, p.host >= 80]).toEqual([p.name, true, true])
    expect([p.name, p.host]).toEqual([p.name, p.intern])
  })
})

test("an intern can't apply for a role that doesn't fit", () => {
  wrong.forEach((p) => expect([p.name, p.intern < APPLY_RULES.minMatch]).toEqual([p.name, true]))
})

test("the host's list and the invitation it saves show the same percentage", () => {
  pairs.forEach((p) => expect([p.name, p.invite]).toEqual([p.name, p.host]))
})

// Known fault, found by the simulator on 23 Dec 2026: the host's score ignores role fit, so these pairs look like fair
// matches to the host while the intern is told they don't fit. When both sides use one formula, empty this list.
const HOST_SEES_A_FALSE_MATCH = [
  "sim-intern-fin and sim-job-web",
  "sim-intern-dev and sim-job-books",
  "sim-intern-env and sim-job-cyber",
]
test("no new false matches on the host's side", () => {
  expect(wrong.filter((p) => p.host >= APPLY_RULES.minMatch).map((p) => p.name)).toEqual(HOST_SEES_A_FALSE_MATCH)
})

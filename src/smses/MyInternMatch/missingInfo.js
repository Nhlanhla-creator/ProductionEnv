/**
 * Which interns a host doesn't see (28 Dec 2026).
 *
 * The old rule hid anyone missing more than 4 of 12 facts, counting sponsor, funding, start date and scores. The
 * intern profile no longer asks for a sponsor or funding (21 Dec), so interns who chose to be found were hidden.
 * Now: hidden only when there is nothing to judge them by, so no studies and no skills. Anyone who applied, or
 * whom the host already contacted, always shows.
 */
const EMPTY = ["", "-", "n/a", "null", "various", "unknown", "unspecified", "not specified", "not provided"]
const given = (v) => !EMPTY.includes(String(v ?? "").trim().toLowerCase())

export function hasTooLittleToJudge(intern) {
  if (intern.applicationId || (intern.status && intern.status !== "Matched")) return false
  return ![intern.institution, intern.degree, intern.field, intern.role].some(given)
}

import { loadCompanySummaries } from "../services/companySummary"

/**
 * The companies that host internships, from their summaries, never their full profiles (profile privacy plan, step 3).
 * A company being deleted, or one that hasn't given its name, has no summary: its internships are hidden, except from an
 * intern who already applied. Throws when the summaries can't be read, so a failed load never looks like "no hosts".
 */
export async function loadHosts() {
  const byId = Object.fromEntries((await loadCompanySummaries()).map((c) => [c.id, c]))
  return { byId, hidden: (hostId, applied) => !byId[hostId] && !applied }
}

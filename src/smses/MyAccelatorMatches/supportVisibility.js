/* ════════════════════════════════════════════════════════════════════════════
   Which support programmes are listed (QA SME-07, NGO-05, 23 Dec 2026).

   - A match below MIN_SUPPORT_MATCH is hidden: 0% and 12% "matches" were listed. 40 is the same
     cut-off as supplier matching (supplierMatching.js MATCH_THRESHOLD).
   - A programme whose closing date has passed is hidden: one that closed on 28 Oct 2025 still
     offered Apply. "Rolling", "unspecified" and dates that can't be read stay listed.
   - Anything the SME/NGO has already applied to stays listed, whatever its score or date, so
     tracked applications never disappear.
   The table shows `listed`, and the pipeline counts the same rows, so the two always agree.
   ════════════════════════════════════════════════════════════════════════ */

export const MIN_SUPPORT_MATCH = 40

/** True when `deadline` is a readable date before today (local, whole days). */
export function isClosed(deadline, today = new Date()) {
  if (!deadline || typeof deadline !== "string" && !(deadline instanceof Date) && typeof deadline?.toDate !== "function") return false
  const d = typeof deadline?.toDate === "function" ? deadline.toDate() : new Date(deadline)
  if (Number.isNaN(d.getTime())) return false
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return d < start
}

/** Split rows into those listed and those hidden as weak or closed. */
export function listSupportRows(rows = [], { showAll = false, today = new Date() } = {}) {
  const listed = []
  let hiddenWeak = 0
  let hiddenClosed = 0
  rows.forEach((r) => {
    if (r.applied || showAll) { listed.push(r); return }
    if (isClosed(r.deadline, today)) { hiddenClosed += 1; return }
    if ((r.matchPercentage || 0) < MIN_SUPPORT_MATCH) { hiddenWeak += 1; return }
    listed.push(r)
  })
  return { listed, hiddenWeak, hiddenClosed }
}

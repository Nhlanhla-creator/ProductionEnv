/**
 * My Requests → matches, for advisors and interns (28 Dec 2026).
 *
 * The match tab scores everyone itself. Saved match records only say which request a person was matched to, and a
 * request can have none. So the link narrows the tab to the request only when it has saved records; otherwise it
 * opens every match, never an empty table.
 */

/** The query for the match tab. `scores` are the request's saved match scores; `range` is the chosen score band. */
export function matchQuery(appId, scores = [], range = [0, 100]) {
  if (!scores.length) return ""
  return new URLSearchParams({ applicationId: appId, matchMin: String(range[0]), matchMax: String(range[1]) }).toString()
}

/**
 * Saved records → person id → { latest, all }. A person can be matched to several requests: `latest` is the one
 * shown by default, `all` holds each by request id, so opening an older request still finds them.
 * records: [{ personId, stamp, applicationFullId, ...details }]
 */
export function linkRequests(records) {
  const links = {}
  records.forEach(({ personId, stamp = 0, ...details }) => {
    if (!personId || !details.applicationFullId) return
    const link = links[personId] || (links[personId] = { stamp: -1, latest: null, all: {} })
    link.all[details.applicationFullId] = details
    if (stamp >= link.stamp) { link.stamp = stamp; link.latest = details }
  })
  return links
}

/** The rows for one request, each showing that request's details. Without a request, every row unchanged. */
export function rowsForRequest(rows, requestId) {
  if (!requestId) return rows
  return rows.filter((r) => r.requests?.[requestId]).map((r) => ({ ...r, ...r.requests[requestId] }))
}

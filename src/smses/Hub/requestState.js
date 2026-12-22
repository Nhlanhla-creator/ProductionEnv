/**
 * One line for each kind of request in the My activity strip: "2 matching, 1 draft". Works on the plain data of a
 * company's requests, so the strip says the same as the list under it.
 */
const isSent = (d) => ["submitted", "matching", "complete"].includes(String(d?.status || "").toLowerCase()) || !!d?.submittedAt || d?.applicationSubmitted === true
const isClosed = (d) => String(d?.status || "").toLowerCase() === "closed"

export function requestState(list = []) {
  const closed = list.filter(isClosed).length
  const matching = list.filter((d) => !isClosed(d) && isSent(d)).length
  const drafts = list.length - closed - matching
  const words = [matching && `${matching} matching`, drafts && `${drafts} draft${drafts > 1 ? "s" : ""}`].filter(Boolean)
  if (words.length) return { word: words.join(", "), kind: matching ? "matching" : "draft" }
  return closed ? { word: `${closed} closed`, kind: "closed" } : { word: "Not started", kind: "none" }
}

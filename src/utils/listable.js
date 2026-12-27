/**
 * ADM-11 PR B (agreed 27 Dec 2026): who other members can see.
 * A member being deleted (days 0 to 30) or already anonymised (after day 30) is left out of
 * match tables, directories and member lists. BIG Insights and My Portfolio figures still count
 * every record, because they are anonymous anyway. BIG admin lists keep them, with a note.
 */
const plain = (r) => (r && typeof r.data === "function" ? r.data() : r) || {}

export const beingDeleted = (r) => plain(r).deletionPending === true
export const anonymisedRecord = (r) => plain(r).anonymised === true

/** True when a record may appear in another member's list. Takes a record or a Firestore document. */
export const shownToOthers = (r) => !beingDeleted(r) && !anonymisedRecord(r)

/** Firestore documents (or records) with members being deleted or anonymised left out. */
export const visibleDocs = (docs = []) => (Array.isArray(docs) ? docs : []).filter(shownToOthers)

const day = (v) => {
  const d = v?.toDate ? v.toDate() : v ? new Date(v) : null
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("en-ZA", { day: "numeric", month: "long", year: "numeric" }) : ""
}

/** The admin-list note: "" for an ordinary member. */
export function deletionNote(r) {
  const d = plain(r)
  if (d.anonymised === true) return "Former member, personal details removed"
  if (d.deletionPending !== true) return ""
  const on = day(d.deletionRemoveOn)
  return on ? `Being deleted, removed on ${on}` : "Being deleted"
}

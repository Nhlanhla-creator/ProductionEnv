/**
 * Online or in person: where an advisor's intro call or session happens (27 Dec 2026).
 * Saved as one line of text in the meeting's `location`, the field Messages, both calendars and the calendar feed
 * already show, and the only one the database rules let an advisor set on a new meeting.
 */
export const ONLINE = "online"
export const IN_PERSON = "in-person"
export const ADDRESS_MAX = 280 // leaves room for "In person: "
const clean = (v) => String(v || "").trim().replace(/\s+/g, " ")

/** The link as it will be saved: with https in front if it was left out. "" when it isn't a web address. */
export function joinLink(raw) {
  const text = String(raw || "").trim()
  if (!text || /\s/.test(text)) return ""
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`)
    return url.protocol === "https:" && url.hostname.includes(".") && !url.username ? url.href : ""
  } catch { return "" }
}

/** What to fix before it can be sent, or "". */
export function placeProblem({ kind, link, address } = {}) {
  if (kind === ONLINE) return clean(link) && !joinLink(link) ? "That link doesn't look right. Copy the whole link, or leave it empty." : ""
  if (kind === IN_PERSON) return clean(address) ? "" : "Add the address, so they know where to go."
  return "Choose Online or In person."
}

/** The line everyone sees. */
export function placeText({ kind, link, address } = {}) {
  if (kind === IN_PERSON) return `In person: ${clean(address).slice(0, ADDRESS_MAX)}`
  const url = joinLink(link)
  return url ? `Video call: ${url}` : "Video call"
}

/** The choice back from a saved line. Older meetings hold free text: what can't be told apart is asked again. */
export function readPlace(location) {
  const text = clean(location)
  const none = { kind: "", link: "", address: "" }
  if (!text) return none
  const person = /^in person: (.+)$/i.exec(text)
  if (person) return { ...none, kind: IN_PERSON, address: person[1] }
  const link = joinLink(text.replace(/^video call: /i, ""))
  if (/^https:/i.test(text.replace(/^video call: /i, "")) && link) return { ...none, kind: ONLINE, link }
  if (/^(video call|online|virtual|zoom|teams|microsoft teams|google meet)$/i.test(text)) return { ...none, kind: ONLINE }
  return { ...none, address: text }
}

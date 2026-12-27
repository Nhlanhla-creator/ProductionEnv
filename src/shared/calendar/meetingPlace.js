/**
 * Online or in person, and the link to join (27 Dec 2026). Advisors use it now; the other roles follow.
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

// A bare web address in an old "where" box could be a map, so only these count as a video call.
const CALL_SITES = /(^|\.)(meet\.google\.com|zoom\.us|zoom\.com|teams\.microsoft\.com|teams\.live\.com|webex\.com|whereby\.com|meet\.jit\.si)$/i
export const linkSite = (link) => { try { return new URL(link).hostname.replace(/^www\./, "") } catch { return "" } }

/** The link to join a meeting, from any role's record, or "". Always https. */
export function callLink(meeting) {
  const own = joinLink(meeting?.meetingLink)
  if (own) return own
  const text = clean(meeting?.location)
  const link = readPlace(text).link
  return link && (/^video call: /i.test(text) || CALL_SITES.test(linkSite(link))) ? link : ""
}

/** Where it is, in a few words: a long link becomes "Video call", because the button carries the link. */
export const placeLabel = (meeting) => (callLink(meeting) ? "Video call" : clean(meeting?.location))

/** Online, but nobody has added a link yet. */
export const needsLink = (meeting) => !callLink(meeting) && readPlace(meeting?.location).kind === ONLINE

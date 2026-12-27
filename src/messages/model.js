/**
 * Messages: turns the stored messages into conversations and works out what needs the person.
 * Pure functions, no Firebase, so they can be tested on their own.
 *
 * Stored messages are kept as they are: one "inbox" copy for the receiver and one "sent" copy for the sender.
 * Nothing here is guessed: a date, amount or step shows only when the record holds it.
 */
import { slotKey, toDate } from "../shared/calendar/calendarUtils"

export const timeOf = (m) => {
  const v = m?.date || m?.createdAt || m?.timestamp || m?.sentAt
  if (!v) return 0
  if (typeof v.toMillis === "function") return v.toMillis()
  if (typeof v.seconds === "number") return v.seconds * 1000
  const t = new Date(v).getTime()
  return Number.isNaN(t) ? 0 : t
}

const GENERIC = new Set(["", "User", "Unknown", "Unknown SME", "Unknown Sender", "SME", "You", "Investment Team", "Calendar user"])
export const isGenericName = (n) => GENERIC.has(String(n || "").trim())
const emailName = (e) => (e ? String(e).split("@")[0] : "")

/**
 * Some updates were stored twice: the same words, from and to the same people, within two minutes. They show once.
 * The hidden record stays on `copies`, so deleting or putting back a message covers both.
 */
export function withoutRepeats(list, gap = 120000) {
  const kept = []
  const byKey = new Map()
  const key = (m) => JSON.stringify([m.type, m.from, m.to, String(m.subject || "").trim(), String(m.content || "").trim(), m.attachments || []])
  for (const m of [...list].sort((a, b) => timeOf(a) - timeOf(b))) {
    const k = key(m)
    const same = byKey.get(k)
    if (same && String(m.content || "").trim() && timeOf(m) - timeOf(same) <= gap) { same.copies = [...(same.copies || []), m]; same.read = !!same.read && !!m.read; continue }
    const row = { ...m }
    byKey.set(k, row)
    kept.push(row)
  }
  return kept
}

/** Updates from BIG, and the confirmations the platform sends you about your own actions. */
export const isFromBig = (m, me) =>
  m.type === "billing" || !m.from || m.from === me || m.from === "system" || /^big ?marketplace\b/i.test(m.from)

const bareSubject = (s) => String(s || "").replace(/^((re|fwd?):\s*)+/i, "").trim()
export const isTermSheet = (m) => !/^((re|fwd?):)/i.test(m.subject || "") && /Termsheet Shared|Support Approved|Support Agreement/.test(m.subject || "")
export const isAgreement = (m) => /Support/.test(m.subject || "")
export const isQuoteRequest = (m) => /^quote request from/i.test(m.subject || "")

/** Times on an invitation that can still be chosen, soonest first. */
export function openSlots(invite, now = Date.now()) {
  return (invite?.availableDates || [])
    .filter((s) => s?.status === "available" && s.timeSlots?.[0]?.start)
    .map((slot) => {
      const day = toDate(slot.date)
      if (!day) return null
      const [h, min] = slot.timeSlots[0].start.split(":").map(Number)
      const at = new Date(day)
      at.setHours(h || 0, min || 0, 0, 0)
      return { key: slotKey(slot), slot, at, start: slot.timeSlots[0].start, end: slot.timeSlots[0].end || "" }
    })
    .filter((s) => s && s.at.getTime() > now)
    .sort((a, b) => a.at - b.at)
}

/**
 * Who an invitation is for. An advisor's times name the SME/NGO in `smeId` and carry no `to`, because the
 * database rules don't allow that field on them (24 Dec 2026: until then nobody could pick one).
 */
export const inviteIsFor = (e, me) => !!me && (e.to ? e.to === me : !!e.advisorId && e.createdBy === e.advisorId && e.smeId === me)

export const pendingInvite = (e, me) =>
  !!e && e.isInvitation === true && inviteIsFor(e, me) && e.createdBy !== me && (e.status || e.meetingStatus || "pending") === "pending"

/** The day and time a meeting was booked for, or null. */
export function bookedTime(e) {
  const day = toDate(e?.scheduledDate)
  const slot = e?.scheduledTimeSlot
  if (!day || Number.isNaN(day.getTime()) || !slot?.start) return null
  const at = (clock) => { const [h, m] = clock.split(":").map(Number); const d = new Date(day); d.setHours(h || 0, m || 0, 0, 0); return d }
  return { at: at(slot.start), until: slot.end ? at(slot.end) : new Date(at(slot.start).getTime() + 36e5), start: slot.start, end: slot.end || "" }
}
/** An invitation this person confirmed that hasn't finished yet. It stays in the conversation, so it can still be forwarded. */
export const bookedInvite = (e, me, now = Date.now()) =>
  !!e && e.isInvitation === true && inviteIsFor(e, me) && e.createdBy !== me && (e.status || e.meetingStatus) === "scheduled" && bookedTime(e)?.until.getTime() > now

/** The one thing to do next in a conversation, or null. */
function needOf(items, invites, me, now) {
  const inbox = items.filter((m) => !m.mine)
  const sign = [...inbox].reverse().find((m) => isTermSheet(m) && !m.termsheetResponse)
  if (sign) return { kind: "sign", label: isAgreement(sign) ? "Agreement to sign" : "Term sheet to sign", message: sign }
  const meet = invites.find((e) => pendingInvite(e, me) && openSlots(e, now).length)
  if (meet) return { kind: "meet", label: "Pick a time", invite: meet }
  const quote = [...inbox].reverse().find(isQuoteRequest)
  if (quote && !items.some((m) => m.mine && timeOf(m) > timeOf(quote))) return { kind: "quote", label: "Quote wanted", message: quote }
  if (inbox.some((m) => !m.read)) return { kind: "read", label: "New message" }
  return null
}

/**
 * @param messages  stored messages, with id and type
 * @param me        whose mailbox this is
 * @param people    { uid: { name, role, about, stage } } from the person's own applications
 * @param names     { uid: name } looked up where a message has no name
 * @param invites   calendar invitations
 */
export function buildConversations({ messages, me, people = {}, names = {}, invites = [], now = Date.now() }) {
  const groups = new Map()
  const big = []
  const deleted = []
  for (const m of withoutRepeats(messages.filter((x) => !x.deleted)).concat(withoutRepeats(messages.filter((x) => x.deleted)))) {
    if (m.deleted) { deleted.push(m); continue }
    if (isFromBig(m, me) && m.type !== "sent") { big.push(m); continue }
    const mine = m.type === "sent"
    const other = mine ? m.to : m.from
    if (!other || other === me) continue
    if (!groups.has(other)) groups.set(other, [])
    groups.get(other).push({ ...m, mine })
  }
  // An invitation can arrive before any message does.
  invites.filter((e) => e.createdBy && ((pendingInvite(e, me) && openSlots(e, now).length) || bookedInvite(e, me, now))).forEach((e) => { if (!groups.has(e.createdBy)) groups.set(e.createdBy, []) })

  const conversations = [...groups].map(([id, list]) => {
    const items = list.sort((a, b) => timeOf(a) - timeOf(b))
    const theirInvites = invites.filter((e) => e.createdBy === id)
    const last = items[items.length - 1]
    const known = people[id] || {}
    const stored = [...items].reverse().map((m) => (m.mine ? m.toName : m.fromName || m.sender)).find((n) => !isGenericName(n))
    const name = known.name || stored || (!isGenericName(names[id]) && names[id]) || theirInvites[0]?.requesterName ||
      emailName(items.map((m) => (m.mine ? m.toEmail : m.fromEmail)).find(Boolean)) || "Someone on BIG"
    return {
      id, name, role: known.role || "", about: known.about || null, stage: known.stage || "",
      items, invites: theirInvites, need: needOf(items, theirInvites, me, now),
      booked: theirInvites.filter((e) => bookedInvite(e, me, now)).sort((a, b) => bookedTime(a).at - bookedTime(b).at),
      unread: items.filter((m) => !m.mine && !m.read).length,
      files: filesIn(items),
      last: last ? (last.mine ? "You: " : "") + preview(last) : "Invited you to meet",
      at: last ? timeOf(last) : timeOf(theirInvites[0]),
      subject: bareSubject([...items].reverse().find((m) => m.subject)?.subject),
    }
  }).sort((a, b) => b.at - a.at)

  return {
    people: conversations,
    needs: conversations.filter((c) => c.need).sort((a, b) => ORDER[a.need.kind] - ORDER[b.need.kind] || b.at - a.at),
    big: big.sort((a, b) => timeOf(b) - timeOf(a)).map((m) => ({ id: `big:${m.id}`, message: m, name: bareSubject(m.subject) || "Update", at: timeOf(m), last: preview(m), unread: canMarkRead(m) && !m.read ? 1 : 0 })),
    deleted: deleted.sort((a, b) => timeOf(b) - timeOf(a)),
  }
}
const ORDER = { sign: 0, meet: 1, quote: 2, read: 3 }

/** Inbox and billing messages can be marked as read (billing since B23, 27 Dec 2026, with its own rule). */
export const canMarkRead = (m) => m.type === "inbox" || m.type === "billing"

const preview = (m) => String(m.content || m.subject || "").replace(/\s+/g, " ").trim().slice(0, 120)

const KINDS = { pdf: "PDF", doc: "DOC", docx: "DOC", xls: "XLS", xlsx: "XLS", csv: "XLS", png: "IMG", jpg: "IMG", jpeg: "IMG", webp: "IMG", ppt: "PPT", pptx: "PPT" }
export function fileInfo(entry, storedName) {
  const url = typeof entry === "string" ? entry : entry?.url || ""
  let name = storedName || (typeof entry === "object" && entry?.name) || ""
  if (!name) {
    try { name = decodeURIComponent(url.split("?")[0]).split("/").pop().replace(/^\d{10,}_/, "") } catch { name = "" }
  }
  return { url, name: name || "File", kind: KINDS[(name.split(".").pop() || "").toLowerCase()] || "FILE", safe: /^https:\/\//i.test(url) }
}
export const filesOf = (m) => (Array.isArray(m.attachments) ? m.attachments : []).filter(Boolean).map((a, i) => fileInfo(a, m.attachmentNames?.[i]))
function filesIn(items) {
  const seen = new Set()
  return [...items].reverse().flatMap(filesOf).filter((f) => f.safe && !seen.has(f.url) && seen.add(f.url))
}

export function search(list, text) {
  const q = text.trim().toLowerCase()
  if (!q) return list
  const hit = (s) => String(s || "").toLowerCase().includes(q)
  return list.filter((c) => hit(c.name) || hit(c.role) || (c.files || []).some((f) => hit(f.name)) ||
    (c.items || [c.message]).some((m) => hit(m.subject) || hit(m.content)))
}

/** A reply keeps the subject going; a new conversation uses its first words. */
export function subjectFor(conversation, text) {
  if (conversation?.subject) return `Re: ${conversation.subject}`.slice(0, 300)
  return (text.trim().split("\n")[0] || "Message").slice(0, 80)
}

export function when(ms, now = new Date()) {
  if (!ms) return ""
  const d = new Date(ms)
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((day(now) - day(d)) / 864e5)
  if (days === 0) return d.toLocaleTimeString("en-ZA", { hour: "2-digit", minute: "2-digit" })
  if (days === 1) return "Yesterday"
  if (days > 1 && days < 7) return d.toLocaleDateString("en-ZA", { weekday: "short" })
  return d.toLocaleDateString("en-ZA", { day: "numeric", month: "short", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) })
}

/** The words a teammate gets when a meeting request is forwarded to them. Only what the request itself says. */
export function forwardedRequest(invite, from, note = "", now = Date.now()) {
  const day = (d) => d.toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long" })
  const booked = invite.status === "scheduled" ? bookedTime(invite) : null
  const times = booked ? [] : openSlots(invite, now).map((s) => `- ${day(s.at)}, ${s.start}${s.end ? ` to ${s.end}` : ""}`)
  const title = invite.title || "Meeting"
  return {
    subject: `${booked ? "Meeting booked" : "Meeting request"}: ${title}`.slice(0, 300),
    text: [note.trim(), `${from} asked to meet: ${title}.`, invite.location && `Where: ${invite.location}`, invite.description, booked && `Booked for ${day(booked.at)}, ${booked.start}${booked.end ? ` to ${booked.end}` : ""}.`, times.length && `Times offered:\n${times.join("\n")}`].filter(Boolean).join("\n\n"),
  }
}

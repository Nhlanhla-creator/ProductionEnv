/**
 * Saving what an advisor does with a request (advisor round, 22 Dec 2026).
 * Writes the same records as the old Update Stage modal (old deal-flow page, removed 23 Dec 2026):
 * both views of the match (AdvisorApplications and SmeAdvisorApplications), the message pair in Messages,
 * and, when the advisor proposes times, the meeting request in smeCalendarEvents.
 * Unlike the old modal it sends no email from the browser; emails belong on the server (backend round).
 */
import { addDoc, arrayUnion, collection, doc, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore"
import { db } from "../../firebaseConfig"
import { advisorName as nameOf, meetingSlots } from "../advisorModel"
import { confirmWork } from "../confirmWork"
import { ONLINE, placeText } from "../../shared/calendar/meetingPlace"

export const ADVISOR_SME_COLLECTION = "AdvisorApplications"
export const SME_ADVISOR_COLLECTION = "SmeAdvisorApplications"
export const advisorSmeId = (advisorId, smeId) => `${advisorId}_${smeId}`
export const smeAdvisorId = (smeId, advisorId) => `${smeId}_${advisorId}`

async function myName(user) {
  try {
    const [p, u] = await Promise.all([getDoc(doc(db, "advisorProfiles", user.uid)), getDoc(doc(db, "users", user.uid))])
    return nameOf(p.exists() ? p.data() : {}, u.exists() ? u.data() : {}, "Your advisor")
  } catch {
    return "Your advisor"
  }
}

/** One message, in the SME/NGO's inbox and the advisor's sent items. */
export async function sendMessage({ user, row, subject, content, fromName, linkTo }) {
  const text = String(content || "").trim()
  if (!text) return
  const name = fromName || (await myName(user))
  const payload = {
    from: user.uid,
    fromName: name,
    to: row.smeUserId || row.smeId,
    toName: row.name,
    subject: String(subject || "").slice(0, 200),
    content: text.slice(0, 5000),
    attachments: [],
    attachmentNames: [],
    date: new Date().toISOString(),
    applicationId: advisorSmeId(user.uid, row.smeId),
  }
  await Promise.all([
    addDoc(collection(db, "messages"), { ...payload, type: "inbox", read: false, sender: name, ...(linkTo && { linkTo }) }),
    addDoc(collection(db, "messages"), { ...payload, type: "sent", read: true, sender: "You" }),
  ])
}

const talkTo = (uid) => `/messages?with=${encodeURIComponent(uid)}`
const PICK = (what, n) => `I've suggested ${n === 1 ? "a time" : `${n} times`} for ${what}. ${n === 1 ? "Confirm it" : "Choose one"} under "Pick a time" in our conversation.`

/** The meeting request an SME/NGO answers in Messages. The rules allow exactly these fields from an advisor. */
function sessionEvent({ user, row, name, title, message, where, slots }) {
  const documentId = advisorSmeId(user.uid, row.smeId)
  return {
    smeId: row.smeUserId || row.smeId,
    smeName: row.name,
    advisorId: user.uid,
    requesterId: user.uid,
    requesterName: name,
    requesterType: "Advisor",
    createdBy: user.uid,
    createdByName: name,
    advisorApplicationId: documentId,
    applicationId: documentId,
    title,
    purpose: title,
    description: String(message || "").trim() || `${title} with ${name}`,
    location: where,
    availableDates: slots,
    timeZone: slots[0].timeZone,
    status: "pending",
    meetingStatus: "pending",
    requestType: "meeting_request",
    source: "advisor",
    isInvitation: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }
}

/**
 * Suggests times for a session, or new times for one already suggested or agreed (24 Dec 2026). It is booked only
 * once the SME/NGO picks a time. Returns the meeting as it now stands, for the page to show.
 */
export async function proposeSession({ user, row, meeting = null, title, times, minutes, location = "", message = "", timeZone }) {
  const name = await myName(user)
  const slots = meetingSlots(times, timeZone, minutes)
  const heading = String(title || "").trim().slice(0, 120) || "Session"
  const where = String(location || "").trim() || "Video call"
  let id = meeting && meeting.id
  let saved
  if (id) {
    // Only what the rules let the person who created a meeting change.
    saved = { title: heading, description: String(message || "").trim() || `${heading} with ${name}`, location: where, availableDates: slots, status: "pending", meetingStatus: "pending", scheduledDate: null, scheduledTimeSlot: null, updatedAt: new Date().toISOString() }
    await updateDoc(doc(db, "smeCalendarEvents", id), saved)
  } else {
    const ref = doc(collection(db, "smeCalendarEvents"))
    id = ref.id
    saved = sessionEvent({ user, row, name, title: heading, message, where, slots })
    await setDoc(ref, saved)
  }
  const told = await tellThem({
    user, row, name, linkTo: talkTo(user.uid),
    subject: `${meeting ? "New times" : "Times"} for ${heading}`,
    content: [String(message || "").trim(), PICK(heading, slots.length), `Where: ${where}`].filter(Boolean).join("\n\n"),
  })
  return { meeting: { ...(meeting || {}), ...saved, id }, told }
}

/** Adds the video link to a booked session. The time stays as agreed. */
export async function addSessionLink({ user, row, meeting, link }) {
  const change = { location: placeText({ kind: ONLINE, link }), updatedAt: new Date().toISOString() }
  await updateDoc(doc(db, "smeCalendarEvents", meeting.id), change)
  const heading = meeting.title || meeting.purpose || "Session"
  const told = await tellThem({ user, row, subject: `Video link: ${heading}`, content: `Here's the link for ${heading}.\n\n${change.location}`, linkTo: talkTo(user.uid) })
  return { meeting: { ...meeting, ...change }, told }
}

/** Calls off a session, agreed or only suggested, and tells the SME/NGO. */
export async function cancelSession({ user, row, meeting, message = "" }) {
  const change = { status: "cancelled", meetingStatus: "cancelled", updatedAt: new Date().toISOString() }
  await updateDoc(doc(db, "smeCalendarEvents", meeting.id), change)
  const heading = meeting.title || meeting.purpose || "Session"
  const told = await tellThem({ user, row, subject: `Cancelled: ${heading}`, content: [String(message || "").trim(), `I've cancelled ${heading}.`].filter(Boolean).join("\n\n"), linkTo: talkTo(user.uid) })
  return { meeting: { ...meeting, ...change }, told }
}

/**
 * Moves a request to a new stored status, tells the SME/NGO, and books proposed intro times.
 * Records the advisor's first reply time once, so reply times can be measured honestly.
 * Returns { status, engaged }: "Confirm the work" only reaches Engaged once the SME/NGO has confirmed too.
 */
export async function moveRequest({ user, row, step, message, times = [], location = "", timeZone }) {
  const name = await myName(user)
  if (step.id === "confirm") {
    const { engaged } = await confirmWork({ advisorId: user.uid, smeId: row.smeId, by: "advisor", message })
    const after = engaged
      ? "\n\nYou've both confirmed, so the work is on. My phone and email are now on my profile, under Contact."
      : "\n\nPlease confirm on your side too: open Advisors & Board Members, find my name and choose Confirm the work."
    await tellThem({ user, row, name, subject: `${engaged ? "Work confirmed" : "I've confirmed the work"}: ${row.name}`, content: `${String(message || "").trim()}${after}`, linkTo: "/requests/advisors?tab=matches" })
    return { status: engaged ? step.to : row.status, engaged }
  }
  const documentId = advisorSmeId(user.uid, row.smeId)
  const slots = meetingSlots(times, timeZone)
  const payload = {
    advisorId: user.uid,
    smeId: row.smeId,
    smeName: row.name,
    status: step.to,
    pipelineStage: step.to,
    updatedAt: serverTimestamp(),
    lastActivity: new Date().toISOString(),
    ...(message && { lastMessage: String(message).slice(0, 2000) }),
    ...(!row.firstRespondedAt && { firstRespondedAt: serverTimestamp() }),
    // A record of each step, so finished work still counts as track record after it is closed.
    statusHistory: arrayUnion({ status: step.to, step: step.id || null, by: "advisor", at: new Date().toISOString() }),
  }

  let booked = null
  if (slots.length) {
    const meetingEventId = `advisor_${documentId}`
    const where = String(location || "").trim() || "Video call"
    const event = sessionEvent({ user, row, name, title: "Intro call", message, where, slots })
    await setDoc(doc(db, "smeCalendarEvents", meetingEventId), event, { merge: true })
    booked = { ...event, id: meetingEventId }
    payload.meetingRequestId = meetingEventId
    payload.meetingStatus = "pending"
    payload.meetingDetails = { location: where, purpose: "Intro call", availableDates: slots }
  }

  await Promise.all([
    setDoc(doc(db, ADVISOR_SME_COLLECTION, documentId), payload, { merge: true }),
    setDoc(doc(db, SME_ADVISOR_COLLECTION, smeAdvisorId(row.smeId, user.uid)), payload, { merge: true }),
  ])

  const extra = slots.length ? `\n\n${PICK("an intro call", slots.length)}\n\nWhere: ${booked.location}` : ""
  await tellThem({ user, row, name, subject: `${step.label}: ${row.name}`, content: `${String(message || "").trim()}${extra}`, linkTo: slots.length ? talkTo(user.uid) : undefined })
  return { status: step.to, engaged: false, meeting: booked }
}

async function tellThem({ user, row, name, subject, content, linkTo }) {
  try {
    await sendMessage({ user, row, fromName: name, subject, content, linkTo })
    return true
  } catch (e) {
    // The step is saved; a failed message shouldn't undo it.
    console.warn("Request moved but the message wasn't sent:", e)
    return false
  }
}

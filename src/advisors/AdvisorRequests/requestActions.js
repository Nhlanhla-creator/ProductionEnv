/**
 * Saving what an advisor does with a request (advisor round, 22 Dec 2026).
 * Writes the same records as the old Update Stage modal (old deal-flow page, removed 23 Dec 2026):
 * both views of the match (AdvisorApplications and SmeAdvisorApplications), the message pair in Messages,
 * and, when the advisor proposes times, the meeting request in smeCalendarEvents.
 * Unlike the old modal it sends no email from the browser; emails belong on the server (backend round).
 */
import { addDoc, arrayUnion, collection, doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore"
import { db } from "../../firebaseConfig"
import { advisorName as nameOf, meetingSlots } from "../advisorModel"
import { confirmWork } from "../confirmWork"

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

  if (slots.length) {
    const meetingEventId = `advisor_${documentId}`
    const where = String(location || "").trim() || "Video call"
    await setDoc(doc(db, "smeCalendarEvents", meetingEventId), {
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
      title: "Intro call",
      purpose: "Intro call",
      description: String(message || "").trim() || `Intro call with ${name}`,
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
    }, { merge: true })
    payload.meetingRequestId = meetingEventId
    payload.meetingStatus = "pending"
    payload.meetingDetails = { location: where, purpose: "Intro call", availableDates: slots }
  }

  await Promise.all([
    setDoc(doc(db, ADVISOR_SME_COLLECTION, documentId), payload, { merge: true }),
    setDoc(doc(db, SME_ADVISOR_COLLECTION, smeAdvisorId(row.smeId, user.uid)), payload, { merge: true }),
  ])

  const extra = slots.length ? "\n\nI've suggested times for an intro call. Open My Calendar to pick one." : ""
  await tellThem({ user, row, name, subject: `${step.label}: ${row.name}`, content: `${String(message || "").trim()}${extra}` })
  return { status: step.to, engaged: false }
}

async function tellThem({ user, row, name, subject, content, linkTo }) {
  try {
    await sendMessage({ user, row, fromName: name, subject, content, linkTo })
  } catch (e) {
    // The step is saved; a failed message shouldn't undo it.
    console.warn("Request moved but the message wasn't sent:", e)
  }
}

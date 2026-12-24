/**
 * Interviews and placement meetings between a host and an intern (simulator step 2, 23 Dec 2026).
 * The host's page, the intern's Messages and the simulator all save through here, so a simulated booking is a real one.
 * The records are `internCalendarEvents/sponsor_{applicationId}`. The security rule lets the host propose times and the
 * intern accept one or decline; the shapes below match it, so don't add fields here alone.
 */
import { collection, doc, onSnapshot, query, runTransaction, serverTimestamp, setDoc, where } from "firebase/firestore"
import { db } from "../firebaseConfig"
import { slotKey } from "../shared/calendar/calendarUtils"

export const INTERVIEWS = "internCalendarEvents"
export const interviewId = (applicationId) => `sponsor_${applicationId}`
const clean = (v) => String(v || "").trim()

/** What a host's proposal looks like. Proposing again clears an earlier answer, so an old time never shows as booked. */
export function buildInterview({ applicationId, internId, internName, sponsorId, userId, hostName, purpose, location, note, slots = [], timeZone }) {
  const title = clean(purpose).slice(0, 300) || "Internship meeting"
  const host = clean(hostName) || "Internship host"
  return {
    internId, internName: clean(internName),
    sponsorId, requesterId: userId, requesterName: host, requesterType: "Sponsor", createdBy: userId, createdByName: host,
    internshipApplicationId: applicationId, applicationId,
    title, purpose: title, description: clean(note) || `Meeting request from ${host}`, location: clean(location) || "Online",
    availableDates: slots, timeZone: slots[0]?.timeZone || timeZone || "Africa/Johannesburg",
    status: "pending", meetingStatus: "pending", requestType: "meeting_request", source: "sponsor", isInvitation: true,
    scheduledDate: null, scheduledTimeSlot: null, declineReason: "", respondedAt: null,
  }
}

/** The host proposes times. Saved under one id per application, so trying again never makes a second meeting. */
export async function proposeInterview(details, database = db) {
  const id = interviewId(details.applicationId)
  await setDoc(doc(database, INTERVIEWS, id), { ...buildInterview(details), createdAt: serverTimestamp(), updatedAt: serverTimestamp() }, { merge: true })
  return id
}

/** An intern's interviews, in the shape the Messages page uses for invitations. */
export const watchInterviews = (uid, onChange, database = db) =>
  onSnapshot(query(collection(database, INTERVIEWS), where("internId", "==", uid)),
    (s) => onChange(s.docs.map((d) => ({ ...d.data(), to: uid, docId: d.id, collection: INTERVIEWS }))),
    () => onChange([])) // interviews not loading must not stop messages

/** What an answer changes. Throws, in plain words, when it can't be given. Pure, so it can be tested. */
export function answerFor(interview, { slot = null, reason = "" }, now = new Date().toISOString()) {
  if ((interview?.status || "pending") !== "pending") throw new Error("This invitation has already been answered. Reload the page to see it.")
  if (!slot) {
    if (!clean(reason)) throw new Error("Say why these times don't suit you, so the host can suggest others.")
    return { status: "cancelled", meetingStatus: "cancelled", declineReason: clean(reason).slice(0, 1000), respondedAt: now, updatedAt: now }
  }
  const key = slotKey(slot)
  const chosen = (interview.availableDates || []).find((s) => slotKey(s) === key && s.status === "available")
  if (!chosen) throw new Error("That time is no longer available. Reload the page to see the current times.")
  return {
    status: "scheduled", meetingStatus: "scheduled", scheduledDate: chosen.date, scheduledTimeSlot: chosen.timeSlots[0],
    availableDates: interview.availableDates.map((s) => ({ ...s, status: slotKey(s) === key ? "scheduled" : "unavailable" })),
    respondedAt: now, updatedAt: now,
  }
}

/** The intern accepts one of the times, or declines with a reason. Reads the record first, so two answers can't clash. */
export async function answerInterview({ id, slot, reason }, database = db) {
  const ref = doc(database, INTERVIEWS, id)
  return runTransaction(database, async (t) => {
    const snap = await t.get(ref)
    if (!snap.exists()) throw new Error("This invitation no longer exists.")
    const changes = answerFor(snap.data(), { slot, reason })
    t.update(ref, changes)
    return { ...snap.data(), ...changes }
  })
}

/** The message the host gets with the answer. */
export function answerMessage(interview) {
  const name = clean(interview.internName) || "The intern"
  if (interview.status !== "scheduled") return { subject: `Interview declined: ${interview.title}`, text: `${name} can't make the times you proposed.\n\nReason: ${interview.declineReason}\n\nYou can propose other times from your intern requests.` }
  const day = new Date(interview.scheduledDate).toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: interview.timeZone || "Africa/Johannesburg" })
  return { subject: `Interview confirmed: ${interview.title}`, text: `${name} accepted ${day} at ${interview.scheduledTimeSlot?.start || ""}.\n\nWhere: ${interview.location || "Online"}` }
}

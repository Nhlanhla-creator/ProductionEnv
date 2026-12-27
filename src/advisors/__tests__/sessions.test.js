/** Booking a session from a client (24 Dec 2026), and the SME/NGO being able to pick one of the times. */
const mockWrites = []
jest.mock("../../firebaseConfig", () => ({ db: {}, storage: {}, auth: {} }))
jest.mock("firebase/functions", () => ({ getFunctions: () => ({}), httpsCallable: () => async () => ({}) }))
jest.mock("firebase/firestore", () => ({
  collection: (_db, n) => n, doc: (a, ...p) => (typeof a === "string" ? { id: "new1", path: `${a}/new1` } : { id: p[p.length - 1], path: p.join("/") }),
  getDoc: async () => ({ exists: () => true, data: () => ({ formData: { contactDetails: { name: "Sample", surname: "Advisor" } } }) }),
  setDoc: async (r, d) => { mockWrites.push([r.path, d]) }, updateDoc: async (r, d) => { mockWrites.push([r.path, d]) },
  addDoc: async (c, d) => { mockWrites.push([c, d]) }, serverTimestamp: () => "now", arrayUnion: (x) => [x], runTransaction: jest.fn(),
}))
import { runTransaction } from "firebase/firestore"
import { updateMeetingStatus } from "../../shared/calendar/calendarService"
import { sessionsWith, timesProblem } from "../advisorModel"
import { addSessionLink, cancelSession, moveRequest, proposeSession } from "../AdvisorRequests/requestActions"
import { buildConversations, pendingInvite } from "../../messages/model"

const user = { uid: "adv" }
const row = { smeId: "sme", smeUserId: "sme", name: "Sample Co" }
const NOW = Date.parse("2026-12-24T08:00:00Z")
// The exact fields the database rules allow on a meeting an advisor creates (partnerEventCreate).
const ALLOWED = ["smeId", "smeName", "advisorId", "requesterId", "requesterName", "requesterType", "createdBy", "createdByName", "advisorApplicationId", "applicationId", "title", "purpose", "description", "location", "availableDates", "timeZone", "status", "meetingStatus", "requestType", "source", "isInvitation", "createdAt", "updatedAt"]
// What the rules let a meeting's creator change afterwards (eventUpdate).
const CHANGEABLE = ["title", "description", "location", "meetingLink", "meetingType", "availableDates", "updatedAt", "originEventId", "originCollection", "inviteeEventId", "status", "meetingStatus", "scheduledDate", "scheduledTimeSlot", "declineReason"]
beforeEach(() => { mockWrites.length = 0 })

test("a suggested session has only fields the rules allow, and the SME/NGO can pick a time", async () => {
  const { meeting, told } = await proposeSession({ user, row, title: "Budget review", times: ["2099-01-05T10:00", "2099-01-06T10:00"], minutes: 60, timeZone: "Africa/Johannesburg" })
  const [path, event] = mockWrites.find(([p]) => p.startsWith("smeCalendarEvents"))
  expect(path).toBe("smeCalendarEvents/new1")
  expect(Object.keys(event).filter((k) => !ALLOWED.includes(k))).toEqual([])
  expect(event).toMatchObject({ status: "pending", meetingStatus: "pending", createdBy: "adv", advisorId: "adv", smeId: "sme" })
  expect(event.availableDates[0].timeSlots[0]).toEqual({ start: "10:00", end: "11:00" })
  expect(told).toBe(true)
  const inbox = mockWrites.map(([, d]) => d).find((d) => d.type === "inbox")
  expect(inbox).toMatchObject({ to: "sme", linkTo: "/messages?with=adv" })
  expect(inbox.content).toMatch("2 times for Budget review")

  const invite = { ...meeting, docId: "new1" }
  expect(pendingInvite(invite, "sme")).toBe(true)
  expect(pendingInvite(invite, "adv")).toBe(false)
  expect(pendingInvite(invite, "someone")).toBe(false)
  expect(pendingInvite({ ...invite, status: "scheduled" }, "sme")).toBe(false)
  // Only the advisor's own event counts without a `to`, and a `to` always wins.
  expect(pendingInvite({ ...invite, createdBy: "other" }, "sme")).toBe(false)
  expect(pendingInvite({ ...invite, to: "third" }, "sme")).toBe(false)
  const all = buildConversations({ messages: [], me: "sme", invites: [invite], now: NOW })
  const talk = Object.values(all).flat().find((x) => x && x.id === "adv")
  expect(talk.need).toMatchObject({ kind: "meet", label: "Pick a time" })
})

test("the SME/NGO can confirm one of the times, and nobody else can", async () => {
  const slot = { date: "2099-01-05T08:00:00.000Z", timeSlots: [{ start: "10:00", end: "11:00" }], status: "available" }
  const event = { advisorId: "adv", createdBy: "adv", smeId: "sme", isInvitation: true, status: "pending", title: "Session", availableDates: [slot] }
  const changed = []
  runTransaction.mockImplementation(async (_db, run) => run({ get: async () => ({ exists: () => true, data: () => event }), update: (_r, d) => changed.push(d) }))
  const confirm = (uid) => updateMeetingStatus({ meeting: { collection: "smeCalendarEvents", docId: "e1" }, currentUid: uid, action: "scheduled", selectedSlot: slot, senderName: "Sample Co" })
  await confirm("sme")
  expect(changed[0]).toMatchObject({ status: "scheduled", scheduledDate: "2099-01-05T08:00:00.000Z" })
  expect(mockWrites.map(([, d]) => d).find((d) => d.type === "inbox")).toMatchObject({ to: "adv", subject: "Meeting confirmed: Session" })
  await expect(confirm("adv")).rejects.toThrow()
  await expect(confirm("stranger")).rejects.toThrow()
})

test("moving or cancelling changes only what the rules allow", async () => {
  await proposeSession({ user, row, meeting: { id: "e1", title: "Session" }, title: "Session", times: ["2099-01-05T10:00"], minutes: 30, timeZone: "x" })
  await cancelSession({ user, row, meeting: { id: "e1", title: "Session" } })
  const events = mockWrites.filter(([p]) => p === "smeCalendarEvents/e1").map(([, d]) => d)
  expect(events.map((e) => e.status)).toEqual(["pending", "cancelled"])
  expect(events[0].scheduledDate).toBeNull()
  events.forEach((e) => expect(Object.keys(e).filter((k) => !CHANGEABLE.includes(k))).toEqual([]))
})

test("times that all passed are lapsed, not waiting", () => {
  const p = (...d) => ({ smeId: "sme", meetingStatus: "pending", availableDates: d.map((date) => ({ date })) })
  expect(sessionsWith(row, [p("2026-12-01T10:00:00Z")], NOW)).toMatchObject({ waiting: null, next: null, held: [] })
  expect(sessionsWith(row, [p("2026-12-01T10:00:00Z")], NOW).lapsed).toBeTruthy()
  expect(sessionsWith(row, [p("2026-12-01T10:00:00Z", "2026-12-29T10:00:00Z")], NOW).waiting.times).toHaveLength(1)
  expect(sessionsWith(row, [{ ...p("2026-12-29T10:00:00Z"), meetingStatus: "cancelled" }], NOW).waiting).toBeNull()
  expect(sessionsWith({ smeId: "other" }, [p("2026-12-29T10:00:00Z")], NOW).waiting).toBeNull()
})

test("times are checked before they are sent", () => {
  expect(timesProblem(["", ""], NOW)).toMatch("at least one")
  expect(timesProblem(["2026-12-01T10:00"], NOW)).toMatch("still to come")
  expect(timesProblem(["2099-01-05T10:00", "2099-01-05T10:00"], NOW)).toMatch("same")
  expect(timesProblem(["2099-01-05T10:00", ""], NOW)).toBe("")
})

test("an intro call tells the SME/NGO where it is, with only fields the rules allow", async () => {
  const step = { id: "accept", label: "Accept", to: "Intro call" }
  await moveRequest({ user, row, step, message: "Hello", times: ["2099-01-05T10:00"], location: "In person: 1 Main Rd", timeZone: "Africa/Johannesburg" })
  const [, event] = mockWrites.find(([p]) => p.startsWith("smeCalendarEvents"))
  expect(event.location).toBe("In person: 1 Main Rd")
  expect(Object.keys(event).filter((k) => !ALLOWED.includes(k))).toEqual([])
  expect(mockWrites.map(([, d]) => d).find((d) => d.type === "inbox").content).toMatch("Where: In person: 1 Main Rd")
})

test("adding a link changes only what the rules allow, keeps the time, and tells the SME/NGO", async () => {
  const { meeting } = await addSessionLink({ user, row, meeting: { id: "e1", title: "Budget review", status: "scheduled" }, link: "zoom.us/j/1" })
  const [, change] = mockWrites.find(([p]) => p === "smeCalendarEvents/e1")
  expect(Object.keys(change).sort()).toEqual(["location", "updatedAt"])
  expect(meeting).toMatchObject({ status: "scheduled", location: "Video call: https://zoom.us/j/1" })
  expect(mockWrites.map(([, d]) => d).find((d) => d.type === "inbox")).toMatchObject({ to: "sme", subject: "Video link: Budget review" })
})

test("a session stays booked until it ends, so its link can still be opened", () => {
  const m = { smeId: "sme", meetingStatus: "scheduled", scheduledDate: "2026-12-24T07:30:00Z", scheduledTimeSlot: { start: "09:30", end: "10:30" } }
  expect(sessionsWith(row, [m], NOW)).toMatchObject({ next: { scheduledDate: m.scheduledDate }, held: [] })
  expect(sessionsWith(row, [{ ...m, scheduledTimeSlot: { start: "09:30", end: "10:00" } }], NOW)).toMatchObject({ next: null, held: [{}] })
})

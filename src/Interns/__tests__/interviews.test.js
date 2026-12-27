import { answerFor, answerMessage, buildInterview, interviewId } from "../interviews"
import { callLink, ONLINE, placeText } from "../../shared/calendar/meetingPlace"
import { shapeBooking } from "../internCalendar"

jest.mock("../../firebaseConfig", () => ({ __esModule: true, auth: {}, db: {} }))
jest.mock("firebase/firestore", () => ({ __esModule: true }))

const slot = (day, start = "10:00") => ({ date: `2099-01-${day}T08:00:00.000Z`, timeSlots: [{ start, end: "10:30" }], timeZone: "Africa/Johannesburg", status: "available" })
const details = { applicationId: "host_intern", internId: "intern", internName: "Naledi Simelane-Test", sponsorId: "host", userId: "host", hostName: "Simulated Water Works", purpose: "Interview", location: "Online", note: "We'd like to meet you.", slots: [slot("05"), slot("06")] }
const interview = { ...buildInterview(details), createdBy: "host" }

// The published security rule refuses any other field.
const RULE_FIELDS = ["internId", "internName", "sponsorId", "requesterId", "requesterName", "requesterType", "createdBy", "createdByName", "internshipApplicationId", "applicationId", "title", "purpose", "description", "location", "availableDates", "timeZone", "status", "meetingStatus", "requestType", "source", "isInvitation", "createdAt", "updatedAt", "scheduledDate", "scheduledTimeSlot", "declineReason", "respondedAt"]
const RULE_ANSWER_FIELDS = ["status", "meetingStatus", "scheduledDate", "scheduledTimeSlot", "availableDates", "declineReason", "respondedAt", "updatedAt"]
const only = (fields, allowed) => expect(Object.keys(fields).filter((k) => !allowed.includes(k))).toEqual([])

test("a proposal fits the security rule and names the host", () => {
  only(interview, RULE_FIELDS)
  expect(interviewId("host_intern")).toBe("sponsor_host_intern")
  expect(interview).toMatchObject({ status: "pending", meetingStatus: "pending", requesterName: "Simulated Water Works", internId: "intern", isInvitation: true })
  expect(Object.values(interview)).not.toContain(undefined) // the database refuses undefined
  expect(Object.values(buildInterview({ applicationId: "a", internId: "i", sponsorId: "h", userId: "h" }))).not.toContain(undefined)
})

test("accepting books the chosen time and closes the others", () => {
  const answer = answerFor(interview, { slot: slot("06") }, "now")
  only(answer, RULE_ANSWER_FIELDS)
  expect(answer).toMatchObject({ status: "scheduled", meetingStatus: "scheduled", scheduledDate: slot("06").date, scheduledTimeSlot: { start: "10:00" } })
  expect(answer.availableDates.map((s) => s.status)).toEqual(["unavailable", "scheduled"])
  const { subject, text } = answerMessage({ ...interview, ...answer })
  expect(subject).toBe("Interview confirmed: Interview")
  expect(text).toMatch(/Naledi Simelane-Test accepted Tuesday.*6 January 2099 at 10:00/)
})

test("declining needs a reason, and the host gets it", () => {
  expect(() => answerFor(interview, {})).toThrow(/why these times don't suit you/)
  const answer = answerFor(interview, { reason: " I write exams that week. " }, "now")
  only(answer, RULE_ANSWER_FIELDS)
  expect(answer).toMatchObject({ status: "cancelled", declineReason: "I write exams that week." })
  expect(answerMessage({ ...interview, ...answer }).text).toContain("Reason: I write exams that week.")
})

test("an answered invitation or a time that is gone can't be answered", () => {
  expect(() => answerFor({ ...interview, status: "scheduled" }, { slot: slot("05") })).toThrow(/already been answered/)
  expect(() => answerFor(interview, { slot: slot("09") })).toThrow(/no longer available/)
})

test("proposing again after an answer clears it", () => {
  const booked = { ...interview, ...answerFor(interview, { slot: slot("05") }, "now") }
  const again = { ...booked, ...buildInterview({ ...details, slots: [slot("20")] }) }
  expect(again).toMatchObject({ status: "pending", scheduledDate: null, scheduledTimeSlot: null, declineReason: "", respondedAt: null })
  expect(again.availableDates).toHaveLength(1)
})

test("a video link goes with the interview to the intern, their calendar and the host's confirmation", () => {
  const location = placeText({ kind: ONLINE, link: "meet.google.com/abc-defg-hij" })
  const interview = buildInterview({ ...details, location })
  expect(Object.keys(interview).filter((k) => !RULE_FIELDS.includes(k))).toEqual([])
  expect(callLink(interview)).toBe("https://meet.google.com/abc-defg-hij")
  expect(callLink({ location: shapeBooking("1", interview).where })).toBe("https://meet.google.com/abc-defg-hij")
  const accepted = { ...interview, ...answerFor(interview, { slot: interview.availableDates[0] }) }
  expect(callLink(accepted)).toBe("https://meet.google.com/abc-defg-hij")
  expect(answerMessage(accepted).text).toMatch("Where: Video call: https://meet.google.com/abc-defg-hij")
})

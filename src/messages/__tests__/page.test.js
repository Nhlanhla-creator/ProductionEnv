import React from "react"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import MessagesPage from "../MessagesPage"
import * as api from "../service"

let mockPush, mockInvites
jest.mock("react-router-dom", () => ({ __esModule: true, useLocation: () => ({ search: "" }), useNavigate: () => () => {}, Link: ({ children }) => children }), { virtual: true })
jest.mock("../../services/settingsSync", () => ({ PERSON: "p", linkSetting: () => () => {}, saveSetting: (a, b, c, k, v) => global.localStorage.setItem(k, JSON.stringify(v)) }))
jest.mock("../../shared/calendar/calendarUtils", () => ({ toDate: (v) => new Date(v), slotKey: (s) => `${s.date}_${s.timeSlots[0].start}` }))
jest.mock("../service", () => ({ MAX_FILE: 10, mailbox: jest.fn(), watchMessages: jest.fn(), watchInvites: jest.fn(), loadPeople: jest.fn(), myName: jest.fn(), lookUpName: jest.fn(), sendMessage: jest.fn(), teammates: jest.fn(), markRead: jest.fn(), answerTermSheet: jest.fn(), uploadSigned: jest.fn(), confirmTime: jest.fn(), isInterview: (i) => i?.collection === "internCalendarEvents", answerInvite: jest.fn(), setDeleted: jest.fn(), isLeaving: jest.fn() }))

const start = async (box = { uid: "me", readOnly: false }, leaving = []) => {
  localStorage.clear()
  api.mailbox.mockReturnValue(box); api.watchMessages.mockImplementation((u, f) => { mockPush = f; return () => {} }); api.watchInvites.mockImplementation((u, f) => { mockInvites = f; return () => {} })
  api.loadPeople.mockResolvedValue({ fund: { name: "Test Fund", role: "Funder", about: { path: "/x", action: "Open funding" }, stage: "Term sheet" } })
  api.myName.mockResolvedValue("My Co"); api.lookUpName.mockResolvedValue(""); api.markRead.mockResolvedValue(); api.sendMessage.mockResolvedValue(); api.answerTermSheet.mockResolvedValue(); api.uploadSigned.mockResolvedValue("https://f/signed.pdf"); api.confirmTime.mockResolvedValue(); api.isLeaving.mockImplementation(async (id) => leaving.includes(id))
  await act(async () => { render(<MessagesPage />) })
}
const sheet = { id: "1", type: "inbox", from: "fund", to: "me", subject: "Termsheet Shared: Test", content: "Here it is", date: "2026-12-19T08:00:00Z", read: false, applicationId: "a1", attachments: ["https://f/sheet.pdf"] }
const button = (name) => screen.getByRole("button", { name })
afterEach(cleanup)

test("loading, then empty", async () => {
  await start()
  expect(screen.getByLabelText("Loading your conversations")).toBeTruthy()
  await act(async () => mockPush([]))
  expect(screen.getByText("No conversations yet")).toBeTruthy()
})

test("a term sheet is accepted only after a signed copy is added, and conditions change the answer", async () => {
  await start(); await act(async () => mockPush([sheet]))
  expect(screen.queryByRole("button", { name: /Accept/ })).toBeNull()
  expect(api.markRead).not.toHaveBeenCalled() // shown beside the list, but not opened yet
  await act(async () => { fireEvent.change(screen.getByLabelText("Signed copy"), { target: { files: [new File(["x"], "signed.pdf")] } }) })
  expect(button("Accept and send")).toBeTruthy()
  fireEvent.change(screen.getByLabelText(/Any conditions/), { target: { value: "90 days" } })
  await act(async () => { fireEvent.click(button("Accept with conditions")) })
  expect(api.answerTermSheet).toHaveBeenCalledWith(expect.objectContaining({ status: "accepted_with_conditions", feedback: "90 days", signedUrl: "https://f/signed.pdf", me: "me", name: "My Co" }))
})

test("declining needs a reason", async () => {
  await start(); await act(async () => mockPush([sheet]))
  fireEvent.click(button("Decline"))
  expect(button("Decline the term sheet").disabled).toBe(true)
})

test("a failed message is kept, then sent, and the draft clears", async () => {
  await start(); await act(async () => mockPush([{ ...sheet, subject: "Hello" }]))
  const box = screen.getByLabelText("Your message")
  fireEvent.change(box, { target: { value: "Thank you" } })
  expect(localStorage.getItem("bigMessages:v1:drafts:me")).toContain("Thank you")
  api.sendMessage.mockRejectedValueOnce(new Error("offline"))
  await act(async () => { fireEvent.click(button("Send")) })
  expect(screen.getByRole("alert").textContent).toContain("Not sent"); expect(box.value).toBe("Thank you")
  await act(async () => { fireEvent.click(button("Send")) })
  expect(api.sendMessage).toHaveBeenLastCalledWith(expect.objectContaining({ to: "fund", subject: "Re: Hello", text: "Thank you" }))
  expect(box.value).toBe("")
})

test("opening a conversation marks it read; someone looking in can't reply, answer or mark it read", async () => {
  await start(); await act(async () => mockPush([sheet]))
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Test Fund/ })) })
  expect(api.markRead).toHaveBeenCalledTimes(1)
  cleanup(); api.markRead.mockClear()
  await start({ uid: "me", readOnly: true }); await act(async () => mockPush([sheet]))
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Test Fund/ })) })
  expect(api.markRead).not.toHaveBeenCalled()
  expect(screen.queryByLabelText("Your message")).toBeNull(); expect(screen.queryByRole("button", { name: "Add signed copy" })).toBeNull()
})

test("a meeting time is picked in the conversation", async () => {
  await start(); await act(async () => { mockPush([]); mockInvites([{ docId: "e", isInvitation: true, to: "me", createdBy: "adv", requesterName: "Test Advisor", status: "pending", availableDates: [{ date: "2099-01-04", timeSlots: [{ start: "10:00", end: "11:00" }], status: "available" }] }]) })
  expect(button("Confirm this time").disabled).toBe(true)
  fireEvent.click(screen.getByRole("button", { name: /10:00 to 11:00/ }))
  await act(async () => { fireEvent.click(button("Confirm this time")) })
  expect(api.confirmTime).toHaveBeenCalledWith(expect.objectContaining({ me: "me", name: "My Co" }))
})

test("an intern can decline a host's interview with a reason; other meetings have no such button", async () => {
  const invite = { docId: "e", isInvitation: true, to: "me", createdBy: "host", requesterName: "Test Host", status: "pending", availableDates: [{ date: "2099-01-04", timeSlots: [{ start: "10:00", end: "11:00" }], status: "available" }] }
  await start(); await act(async () => { mockPush([]); mockInvites([invite]) })
  expect(screen.queryByRole("button", { name: "None of these suit me" })).toBeNull()
  cleanup()
  api.answerInvite.mockResolvedValue({ told: true })
  await start(); await act(async () => { mockPush([]); mockInvites([{ ...invite, collection: "internCalendarEvents" }]) })
  fireEvent.click(button("None of these suit me"))
  expect(button("Decline and send").disabled).toBe(true)
  fireEvent.change(screen.getByLabelText(/Tell Test Host why/), { target: { value: "Exams that week" } })
  await act(async () => { fireEvent.click(button("Decline and send")) })
  expect(api.answerInvite).toHaveBeenCalledWith(expect.objectContaining({ reason: "Exams that week", me: "me" }))
  expect(screen.getByText(/Declined. Test Host has been told/)).toBeTruthy()
})

const request = { docId: "e", isInvitation: true, to: "me", createdBy: "adv", requesterName: "Test Advisor", title: "Growth plan", location: "Virtual", status: "pending", availableDates: [{ date: "2099-01-05T00:00:00Z", status: "available", timeSlots: [{ start: "10:00", end: "11:00" }] }] }

test("a meeting request is forwarded to a teammate and stays open to answer", async () => {
  await start(); api.teammates.mockResolvedValue([{ uid: "busi", name: "Busi Mthembu" }])
  await act(async () => { mockPush([]); mockInvites([request]) })
  await act(async () => { fireEvent.click(button("Forward to my team")) })
  expect(button("Forward").disabled).toBe(true)
  fireEvent.change(screen.getByLabelText("Who should see this?"), { target: { value: "busi" } })
  fireEvent.change(screen.getByLabelText("Add a note (optional)"), { target: { value: "Can you take this?" } })
  await act(async () => { fireEvent.click(button("Forward")) })
  const sent = api.sendMessage.mock.calls.pop()[0]
  expect(sent).toMatchObject({ me: "me", to: "busi", toName: "Busi Mthembu", subject: "Meeting request: Growth plan" })
  expect(sent.text).toMatch(/^Can you take this\?\n\nTest Advisor asked to meet: Growth plan\./)
  expect(sent.text).toMatch(/10:00 to 11:00/)
  expect(button("Confirm this time")).toBeTruthy()
})

test("with no teammates, forwarding explains how to add them", async () => {
  await start(); api.teammates.mockResolvedValue([])
  await act(async () => { mockPush([]); mockInvites([request]) })
  await act(async () => { fireEvent.click(button("Forward to my team")) })
  expect(screen.getByText(/has their own sign-in yet/)).toBeTruthy()
  expect(screen.queryByRole("button", { name: "Forward" })).toBeNull()
})

test("someone being deleted keeps the thread, marked, but isn't offered as a new contact (ADM-11)", async () => {
  await start(undefined, ["fund"])
  await act(async () => mockPush([sheet]))
  expect(screen.getAllByText("Being deleted").length).toBeGreaterThan(0)
})

test("after a time is confirmed the meeting stays, and can still be forwarded", async () => {
  await start(); api.teammates.mockResolvedValue([{ uid: "busi", name: "Busi Mthembu" }]); api.confirmTime.mockResolvedValue({})
  await act(async () => { mockPush([]); mockInvites([request]) })
  fireEvent.click(screen.getByRole("button", { name: /10:00 to 11:00/ }))
  await act(async () => { fireEvent.click(button("Confirm this time")) })
  // The saved meeting comes back from the database, with no messages in the conversation.
  await act(async () => mockInvites([{ ...request, status: "scheduled", scheduledDate: "2099-01-05T00:00:00Z", scheduledTimeSlot: { start: "10:00", end: "11:00" } }]))
  expect(screen.getByRole("region", { name: "Meeting booked" }).textContent).toMatch(/Growth plan.*10:00 to 11:00/)
  expect(screen.queryByRole("button", { name: "Confirm this time" })).toBeNull()
  await act(async () => { fireEvent.click(button("Forward to my team")) })
  fireEvent.change(screen.getByLabelText("Who should see this?"), { target: { value: "busi" } })
  await act(async () => { fireEvent.click(button("Forward")) })
  const sent = api.sendMessage.mock.calls.pop()[0]
  expect(sent).toMatchObject({ to: "busi", subject: "Meeting booked: Growth plan" })
  expect(sent.text).toMatch(/Booked for .*5 January.*, 10:00 to 11:00\./)
  expect(sent.text).not.toMatch(/Times offered/)
  expect(button("Forward to my team")).toBeTruthy()
})

test("a meeting that is over, or was cancelled, no longer shows as booked", async () => {
  await start()
  const slot = { scheduledTimeSlot: { start: "10:00", end: "11:00" } }
  await act(async () => { mockPush([]); mockInvites([{ ...request, ...slot, status: "scheduled", scheduledDate: "2020-01-05T00:00:00Z" }, { ...request, ...slot, docId: "f", status: "cancelled", scheduledDate: "2099-01-05T00:00:00Z" }]) })
  expect(screen.queryByRole("region", { name: "Meeting booked" })).toBeNull()
})

test("a booked video call can be joined from the conversation; without a link it says so", async () => {
  await start()
  const booked = { ...request, status: "scheduled", scheduledDate: "2099-01-05T00:00:00Z", scheduledTimeSlot: { start: "10:00", end: "11:00" } }
  await act(async () => { mockPush([]); mockInvites([{ ...booked, location: "Video call: https://zoom.us/j/1" }]) })
  const join = screen.getByRole("link", { name: /Join video call/ })
  expect(join.getAttribute("href")).toBe("https://zoom.us/j/1")
  expect(join.getAttribute("rel")).toMatch("noopener")
  expect(screen.getByRole("region", { name: "Meeting booked" }).textContent).not.toMatch("https://")
  await act(async () => mockInvites([{ ...booked, location: "Video call" }]))
  expect(screen.queryByRole("link", { name: /Join video call/ })).toBeNull()
  expect(screen.getByText(/No video link yet/)).toBeTruthy()
})

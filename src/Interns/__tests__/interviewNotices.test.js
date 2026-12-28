import React from "react"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import InternBell from "../InternBell"
import { hostNotice, internNotice } from "../interviewNotices"

const mockGo = jest.fn()
const mockListeners = {}
jest.mock("react-router-dom", () => ({ __esModule: true, useNavigate: () => mockGo }), { virtual: true })
jest.mock("../../firebaseConfig", () => ({ auth: {}, db: {} }))
jest.mock("firebase/auth", () => ({ onAuthStateChanged: (a, f) => { f({ uid: "me" }); return () => {} } }))
jest.mock("firebase/firestore", () => ({ collection: (d, name) => name, where: (f, o, v) => `${f}=${v}`, query: (name, w) => `${name}?${w}`, onSnapshot: (name, ok, bad) => { mockListeners[name] = { ok, bad }; return () => {} } }))

const invite = { id: "sponsor_a1", internId: "me", internName: "Test Intern", sponsorId: "host", createdBy: "host", requesterName: "Test Host", title: "First interview", status: "pending", availableDates: [{ date: "2099-01-05" }], updatedAt: "2026-12-28T08:00:00Z" }
const KEY = "internCalendarEvents?internId=me"
const show = async (e) => {
  localStorage.clear(); mockGo.mockClear()
  await act(async () => { render(<InternBell />) })
  await act(async () => mockListeners[KEY].ok({ docs: [{ id: e.id, data: () => e }] }))
}
afterEach(cleanup)

test("an invitation shows on the intern's bell and opens where it is answered", async () => {
  await show(invite)
  expect(document.querySelector(".notification-badge").textContent).toBe("1")
  fireEvent.click(screen.getByRole("button", { name: "Notifications" }))
  expect(document.querySelectorAll(".notification-item.unread")).toHaveLength(1)
  fireEvent.click(screen.getByRole("button", { name: /Interview invitation/ }))
  expect(mockGo).toHaveBeenCalledWith("/intern-messages?with=host")
})

test("once answered, it leaves the intern's bell", async () => {
  await show({ ...invite, status: "scheduled" })
  expect(document.querySelector(".notification-badge")).toBeNull()
})

test("new times are a new notice; the same invitation is not", () => {
  const again = { ...invite, updatedAt: "2026-12-29T08:00:00Z" }
  expect(internNotice(again).id).toBe(internNotice(invite).id)
  expect(internNotice({ ...again, availableDates: [{ date: "2099-02-01" }] }).id).not.toBe(internNotice(invite).id)
})

test("the host hears the answer, and nothing while waiting", () => {
  expect(hostNotice(invite)).toBeNull()
  const yes = hostNotice({ ...invite, status: "scheduled", scheduledDate: "2027-01-05T08:00:00Z", scheduledTimeSlot: { start: "10:00" }, respondedAt: "2026-12-28T11:00:00Z" })
  expect(yes.message).toMatch(/Test Intern accepted "First interview" on .*2027 at 10:00/)
  expect(yes.to).toBe("/calendar")
  expect(hostNotice({ ...invite, status: "cancelled" })).toMatchObject({ title: "Interview declined", to: "/messages?with=me" })
})

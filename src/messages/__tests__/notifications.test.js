import React from "react"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import Notifications from "../../Notifications"
import { dashboardOf, notificationPath } from "../links"

const mockGo = jest.fn()
const mockListeners = {}
jest.mock("react-router-dom", () => ({ __esModule: true, useNavigate: () => mockGo }), { virtual: true })
jest.mock("../../firebaseConfig", () => ({ auth: {}, db: {} }))
jest.mock("firebase/auth", () => ({ onAuthStateChanged: (a, f) => { f({ uid: "me" }); return () => {} } }))
jest.mock("firebase/firestore", () => ({ collection: (d, name) => name, where: () => null, query: (name) => name, onSnapshot: (name, f) => { mockListeners[name] = f; return () => {} } }))

const event = (id, over) => ({ id, data: () => ({ smeId: "me", title: "Growth plan", createdBy: "adv", advisorId: "adv", createdByName: "Test Advisor", isInvitation: true, status: "pending", date: "2099-01-05", createdAt: "2026-12-27T08:00:00Z", ...over }) })
const show = async (list) => {
  localStorage.clear(); mockGo.mockClear()
  await act(async () => { render(<Notifications />) })
  await act(async () => mockListeners.smeCalendarEvents(list))
  fireEvent.click(screen.getByRole("button", { name: "Notifications" }))
}
afterEach(cleanup)

test("a meeting request opens the conversation where it can be answered", async () => {
  await show([event("1", {})])
  fireEvent.click(screen.getByRole("button", { name: /Answer this request/ }))
  expect(mockGo).toHaveBeenCalledWith("/messages?with=adv")
})

test("a confirmed meeting opens the calendar", async () => {
  await show([event("1", { status: "scheduled" })])
  fireEvent.click(screen.getByRole("button", { name: /Meeting Scheduled/ }))
  expect(mockGo).toHaveBeenCalledWith("/calendar")
})

test("opening the bell keeps them unread; opening one marks only that one", async () => {
  await show([event("1", {}), event("2", { title: "Second" })])
  expect(document.querySelectorAll(".notification-item.unread")).toHaveLength(2)
  fireEvent.click(screen.getByRole("button", { name: /Second/ }))
  fireEvent.click(screen.getByRole("button", { name: "Notifications" }))
  expect(document.querySelectorAll(".notification-item.unread")).toHaveLength(1)
})

test("each dashboard opens its own pages", () => {
  expect(notificationPath({ answerTo: "h" }, dashboardOf("/intern-home"))).toBe("/intern-messages?with=h")
  expect(notificationPath({}, dashboardOf("/dashboard"))).toBe("/calendar")
})

import React from "react"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { getDocs } from "firebase/firestore"
import { dashboardOf, linkFor, linkLabel, pathOn } from "../links"
import MessagesPage from "../MessagesPage"
import * as api from "../service"

let mockPath = "/messages", mockPush
const mockNavigate = jest.fn()
jest.mock("react-router-dom", () => ({ __esModule: true, useLocation: () => ({ search: "", pathname: mockPath }), useNavigate: () => mockNavigate, Link: ({ to, children }) => <a href={to}>{children}</a> }), { virtual: true })
jest.mock("../../firebaseConfig", () => ({ __esModule: true, auth: {}, db: {} }))
jest.mock("firebase/firestore", () => ({ __esModule: true, collection: (_, name) => name, where: (field) => field, query: (name, field) => `${name}.${field}`, getDocs: jest.fn(), getDoc: jest.fn(), doc: jest.fn() }))
jest.mock("firebase/storage", () => ({ __esModule: true }))
jest.mock("../../shared/calendar/calendarService", () => ({ updateMeetingStatus: jest.fn() }))
jest.mock("../../services/settingsSync", () => ({ PERSON: "p", linkSetting: () => () => {}, saveSetting: () => {} }))

afterEach(() => { cleanup(); jest.restoreAllMocks(); mockNavigate.mockClear() })

const INTERN = dashboardOf("/intern-messages")
const SME = dashboardOf("/messages")

test("links in messages open the intern's own pages, and stay as they are for everyone else", () => {
  expect(pathOn(INTERN, "/my-documents")).toBe("/intern-documents")
  expect(pathOn(INTERN, "/calendar?meeting=1")).toBe("/intern-calendar")
  expect(pathOn(INTERN, "/requests/interns")).toBe("/intern-matches")
  expect(pathOn(INTERN, "/opportunities/funding")).toBe("/opportunities/funding")
  expect(linkFor({ subject: "BIG Score Reminder: 17%" }, INTERN)).toBe("/intern-dashboard")
  expect(linkFor({ linkTo: "/sponsor/applications" }, INTERN)).toBe("/intern-matches")
  expect(linkFor({ subject: "Hello" }, INTERN)).toBe("")
  expect(linkFor({ linkTo: "/requests/interns" })).toBe("/requests/interns")
  expect(linkFor({ linkTo: "/requests/interns" }, SME)).toBe("/requests/interns")
  expect([dashboardOf("/advisor-messages"), dashboardOf(undefined)]).toEqual([SME, SME])
})

test("every intern link has a clear name", () => {
  Object.values(INTERN.paths).filter((p) => p !== "/intern-messages").forEach((p) => expect(linkLabel(p)).not.toBe("Open"))
})

const open = async (at, messages = []) => {
  mockPath = at
  jest.spyOn(api, "mailbox").mockReturnValue({ uid: "me", readOnly: false })
  jest.spyOn(api, "watchMessages").mockImplementation((u, f) => { mockPush = f; return () => {} })
  jest.spyOn(api, "watchInvites").mockReturnValue(() => {})
  jest.spyOn(api, "loadPeople").mockResolvedValue({})
  jest.spyOn(api, "myName").mockResolvedValue("Me")
  jest.spyOn(api, "lookUpName").mockResolvedValue("")
  await act(async () => { render(<MessagesPage />) })
  await act(async () => mockPush(messages))
}

test("the empty page speaks to interns, and still speaks to SMEs/NGOs", async () => {
  await open("/intern-messages")
  expect(screen.getByText(/apply for an internship or a host invites you/)).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "See my matches" }))
  expect(mockNavigate).toHaveBeenCalledWith("/intern-matches")
  cleanup()
  await open("/messages")
  fireEvent.click(screen.getByRole("button", { name: "See who matches you" }))
  expect(mockNavigate).toHaveBeenLastCalledWith("/opportunities/customers")
})

test("a link inside a conversation opens the intern page", async () => {
  await open("/intern-messages", [{ id: "1", type: "inbox", from: "host", fromName: "Test Host", to: "me", subject: "Meeting Request", content: "Pick a time", date: "2026-12-19T08:00:00Z", read: true }])
  expect(screen.getByRole("link", { name: "Open my calendar" }).getAttribute("href")).toBe("/intern-calendar")
})

test("an intern's host is named as one, with the stage in the intern's words; the host still sees the stored stage", async () => {
  const row = { applicantId: "intern", sponsorId: "host", sponsorName: "Test Host", internName: "Test Intern", pipelineStage: "Confirmed/Term Sheet Sign" }
  getDocs.mockImplementation(async (q) => ({ docs: q === "internshipApplications.applicantId" ? [{ data: () => row }] : [] }))
  expect((await api.loadPeople("intern")).host).toEqual({ name: "Test Host", role: "Internship host", about: { path: "/intern-matches", action: "Open my matches" }, stage: "Offer" })
  getDocs.mockImplementation(async (q) => ({ docs: q === "internshipApplications.sponsorId" ? [{ data: () => row }] : [] }))
  expect((await api.loadPeople("host")).intern).toMatchObject({ role: "Intern", about: { path: "/requests/interns" }, stage: "Confirmed/Term Sheet Sign" })
})

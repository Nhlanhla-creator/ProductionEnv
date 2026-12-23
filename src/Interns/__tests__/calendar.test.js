import React from "react"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import UnifiedCalendar from "../../mos/preview/calendar"
import { MODULES } from "../../mos/preview/data"
import { buildInternCalendar, metWith, shapeBooking } from "../internCalendar"

jest.mock("../../firebaseConfig", () => ({ __esModule: true, auth: {}, db: {} }))
jest.mock("firebase/firestore", () => ({ __esModule: true }))
jest.mock("firebase/auth", () => ({ __esModule: true }))
jest.mock("../../calendar/calendarStore", () => ({ __esModule: true, VISIBILITY: { public: "Everyone in the company", private: "Only the people I choose" }, getFeedLink: jest.fn(), useSharedCalendar: jest.fn() }))

afterEach(cleanup)
const today = new Date(new Date().toDateString())
const booking = { requesterName: "Test Host", requesterType: "Sponsor", title: "Interview", status: "pending", availableDates: [{ date: today.toISOString(), timeSlots: [{ start: "10:00" }] }] }

test("a meeting a host books shows as an interview with a host, and leaves when it is cancelled", () => {
  expect(shapeBooking("1", booking)).toMatchObject({ id: "intern-1", with: "Test Host", type: "Host", time: "10:00", status: "pending" })
  expect(shapeBooking("1", { ...booking, meetingStatus: "cancelled" })).toBe(null)
  expect(shapeBooking("1", { title: "No date" })).toBe(null)
  expect(["SME", "Customer", "Catalyst", "Advisor", "Sponsor", undefined].map(metWith)).toEqual(["Host", "Host", "University", "BIG", "Sponsor", "Host"])
})

test("samples show on test accounts only, are marked, and sample meetings give way to a real one", () => {
  const demo = buildInternCalendar({ demo: true })
  expect(demo.external.length).toBeGreaterThan(0)
  expect([...demo.external, ...demo.saved].every((e) => e.sample)).toBe(true)
  expect(buildInternCalendar({ demo: true }, [shapeBooking("1", booking)]).external).toHaveLength(1)
  expect(buildInternCalendar({ demo: false })).toEqual({ external: [], saved: [] })
})

test("meetings older than the calendar shows are not counted and don't hide the samples", () => {
  const now = new Date(2026, 11, 23)
  const old = { id: "a", type: "SME", date: new Date(2026, 9, 2) }
  const lastMonth = { id: "b", type: "SME", date: new Date(2026, 10, 1) }
  expect(buildInternCalendar({ external: [old] }, [], now).external).toEqual([])
  expect(buildInternCalendar({ demo: true, external: [old] }, [], now).external.every((e) => e.sample)).toBe(true)
  expect(buildInternCalendar({ demo: true, external: [old, lastMonth] }, [], now).external).toEqual([{ ...lastMonth, type: "Host" }])
})

const show = (props) => render(<UnifiedCalendar mods={MODULES} title="My calendar" showInternal={false} me="me" onAdd={jest.fn()} onRemove={() => {}} onOpenMeeting={() => {}} {...props} />)

test("the calendar speaks to interns", () => {
  show({ audience: "intern", external: [shapeBooking("1", booking)], governance: [{ id: "g", meetingId: "g", title: "Board meeting", date: today, time: "09:00" }] })
  ;[/Interviews and placement meetings \(1\)/, "Deadlines", "Charm School, masterclasses and events"].forEach((name) => expect(screen.getByRole("button", { name })).toBeTruthy())
  ;["Host", "Sponsor", "University", "BIG"].forEach((t) => expect(screen.getByText(t)).toBeTruthy())
  ;[/Company meeting/i, /Board meeting/, /Ecosystem/, /Investor/, /Supplier/].forEach((t) => expect(screen.queryByText(t)).toBeNull())
  fireEvent.click(screen.getByRole("button", { name: /Test Host/ }))
  expect(screen.getByText(/send them a message in My Messages/)).toBeTruthy()
})

test("an intern's own date is private, with no company or function to choose", async () => {
  const onAdd = jest.fn().mockResolvedValue()
  show({ audience: "intern", onAdd })
  fireEvent.click(screen.getByRole("button", { name: /Add an event/ }))
  expect(screen.queryByText("Everyone in the company")).toBeNull()
  expect(screen.queryByLabelText("Function")).toBeNull()
  expect(screen.queryByText(/company account/)).toBeNull()
  fireEvent.change(screen.getByLabelText("Event"), { target: { value: "Statistics exam" } })
  fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2027-01-20" } })
  fireEvent.click(screen.getByRole("button", { name: "Add to the calendar" }))
  expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ kind: "critical", title: "Statistics exam", visibility: "private", module: null, participants: [], participantEmails: [] }))
  await screen.findByRole("button", { name: /Add an event/, expanded: false })
})

test("everyone else keeps the calendar they had", () => {
  show({ demo: true })
  ;[/Company meetings/, "Critical events", "Conferences and other events", /Ecosystem meetings and opportunity dates/].forEach((name) => expect(screen.getByRole("button", { name })).toBeTruthy())
  ;["Investor", "Customer", "Supplier", "Catalyst", "Advisor", "SME"].forEach((t) => expect(screen.getByText(t)).toBeTruthy())
  fireEvent.click(screen.getByRole("button", { name: /Add an event/ }))
  expect(screen.getByLabelText("Function")).toBeTruthy()
  expect(screen.getByRole("radio", { name: /Everyone in the company/ })).toBeTruthy()
})

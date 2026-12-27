import { clientList, everEngaged, lastMessages, meetingDate } from "../advisorModel"
import { advisorPath, BUTTONS } from "../AdvisorMessages/advisorLinks"

const NOW = new Date("2026-12-23T08:00:00Z").getTime()

describe("My Clients", () => {
  const rows = [
    { id: "a", smeId: "s1", name: "Engaged Co", status: "Engaged/Placed", statusHistory: [{ status: "Engaged/Placed", at: "2026-11-01T09:00:00Z" }], lastActivity: "2026-12-01T09:00:00Z" },
    { id: "b", smeId: "s2", name: "Done Co", status: "Closed", statusHistory: [{ status: "Engaged/Placed", at: "2026-06-01T09:00:00Z" }, { status: "Closed", at: "2026-09-01T09:00:00Z" }] },
    { id: "c", smeId: "s3", name: "Declined Co", status: "Declined", statusHistory: [{ status: "Declined" }] },
    { id: "d", smeId: "s4", name: "New Co", status: "Contacted" },
    { id: "e", smeId: "s5", name: "Archived Co", status: "Engaged/Placed", archived: true },
  ]
  const meetings = [
    { smeId: "s1", scheduledDate: "2026-12-10T10:00:00Z", meetingStatus: "confirmed" },
    { smeId: "s1", scheduledDate: "2026-12-12T10:00:00Z", meetingStatus: "cancelled" },
    { smeId: "s1", availableDates: [{ date: "2026-12-30T10:00:00Z" }], meetingStatus: "pending", title: "Session 2" },
    { smeId: "s1", scheduledDate: "2026-12-05T10:00:00Z", meetingStatus: "pending" },
    { smeId: "s2", scheduledDate: "2026-07-01T10:00:00Z", status: "completed" },
  ]

  test("only engaged requests are clients; declined and new are not", () => {
    const l = clientList(rows, meetings, {}, NOW)
    expect(l.active.map((c) => c.name)).toEqual(["Engaged Co"])
    expect(l.past.map((c) => c.name)).toEqual(["Done Co"])
    expect(everEngaged(rows[2])).toBe(false)
    expect(everEngaged({ status: "Completed" })).toBe(true)
  })

  test("sessions held count confirmed past meetings only; suggested times are waiting, not booked", () => {
    const [c] = clientList(rows, meetings, {}, NOW).active
    expect(c.sessionsHeld).toBe(1)
    expect(c.nextSession).toBeNull()
    expect(c.waiting.times[0].toISOString()).toBe("2026-12-30T10:00:00.000Z")
    const [booked] = clientList(rows, [...meetings, { smeId: "s1", scheduledDate: "2026-12-28T10:00:00Z", meetingStatus: "scheduled" }], {}, NOW).active
    expect(booked.nextSession.when.toISOString()).toBe("2026-12-28T10:00:00.000Z")
    expect(c.since.toISOString()).toBe("2026-11-01T09:00:00.000Z")
    expect(c.lastContact.toISOString()).toBe("2026-12-10T10:00:00.000Z")
  })

  test("last contact counts messages either way, and only with that client", () => {
    const messaged = lastMessages([
      { from: "me", to: "s1", date: "2026-12-20T09:00:00Z" }, { from: "s1", to: "me", date: "2026-12-22T09:00:00Z" },
      { from: "s2", to: "me", date: "2026-12-23T07:00:00Z" }, { from: "me", to: "me", date: "2026-12-23T07:30:00Z" }, { from: "s1", to: "me" },
    ], "me")
    expect(Object.keys(messaged)).toEqual(["s1", "s2"])
    const at = (row) => clientList([{ ...rows[0], ...row }], meetings, {}, NOW, { messaged }).active[0].lastContact.toISOString()
    expect(at({})).toBe("2026-12-22T09:00:00.000Z")
    expect(at({ smeId: "company", smeUserId: "s1" })).toBe("2026-12-22T09:00:00.000Z")
    expect(at({ smeId: "s9" })).toBe("2026-12-01T09:00:00.000Z")
  })

  test("archived clients are hidden unless asked for, and counted", () => {
    expect(clientList(rows, [], {}, NOW).archived).toBe(1)
    expect(clientList(rows, [], {}, NOW, { showArchived: true }).active.map((c) => c.name)).toContain("Archived Co")
  })

  test("private notes are attached by SME id", () => {
    const [c] = clientList(rows, [], { s1: { text: "Board pack done", updatedAt: "2026-12-20T09:00:00Z" } }, NOW).active
    expect(c.note).toBe("Board pack done")
    expect(clientList(rows, [], {}, NOW).active[0].note).toBe("")
  })

  test("meeting date uses the confirmed date before the first proposed one", () => {
    expect(meetingDate({ scheduledDate: "2026-12-01T00:00:00Z", availableDates: [{ date: "2026-12-05T00:00:00Z" }] }).toISOString()).toBe("2026-12-01T00:00:00.000Z")
    expect(meetingDate({})).toBeNull()
  })
})

describe("advisor message links", () => {
  test("SME links go to the advisor's own pages", () => {
    expect(advisorPath("/calendar")).toBe("/advisor-calendar")
    expect(advisorPath("https://bigmarketplace.biz/requests/advisors")).toBe("/advisor-dashboard")
    expect(advisorPath("/unknown")).toBeNull()
    expect(advisorPath("/advisor/connections/abc_def")).toBe("/advisor-dashboard")
    expect(BUTTONS["See who matches you"]).toBe("/advisor-dashboard")
  })
})

describe("My Plan fees", () => {
  const { engagementFees, launchOfferOn, MATCH_FEE } = require("../advisorModel")
  test("the launch offer covers 30 days from launch, and everything before a launch date is set", () => {
    expect(launchOfferOn(new Date("2027-01-10"), "2027-01-01")).toBe(true)
    expect(launchOfferOn(new Date("2027-02-05"), "2027-01-01")).toBe(false)
    expect(launchOfferOn(new Date("2026-12-23"), null)).toBe(true)
  })
  test("fee status per engagement", () => {
    const rows = [
      { id: "a", name: "A", since: new Date("2027-03-01") },
      { id: "b", name: "B", since: new Date("2027-03-01"), growthSuite: true },
      { id: "c", name: "C", since: new Date("2027-01-05") },
    ]
    const [a, b] = engagementFees(rows, { launch: "2027-01-01" })
    expect(a).toMatchObject({ status: "Not charged: payments not live yet", amount: MATCH_FEE.amount })
    expect(b).toMatchObject({ status: "Included on Growth Suite", amount: 0 })
    // What the SME/NGO recorded when it confirmed the work.
    expect(engagementFees([{ id: "d", since: new Date("2027-03-01"), smeGrowthSuite: true }])[0]).toMatchObject({ status: "Included on Growth Suite", amount: 0 })
    const live = engagementFees(rows, { launch: "2027-01-01", paymentsLive: true })
    expect(live[0].status).toBe("Paid by the SME/NGO")
    expect(live[2]).toMatchObject({ status: "Launch offer: no fee", amount: 0 })
  })
})

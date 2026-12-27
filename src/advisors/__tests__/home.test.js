/** Home, round 2 (23 Dec 2026). */
import { availabilityOf, replyTime, replyTimeText, scoreSteps, unreadFromPeople, upcomingSessions, verificationScore } from "../advisorModel"

test("reply time averages real first replies and stays empty until there is one", () => {
  expect(replyTime([{ createdAt: "2026-12-01T00:00:00Z" }], new Date("2026-12-27T00:00:00Z"))).toBeNull()
  const rows = [
    { createdAt: "2026-12-01T00:00:00Z", firstRespondedAt: "2026-12-02T00:00:00Z" },
    { createdAt: "2026-12-01T00:00:00Z", firstRespondedAt: "2026-12-04T00:00:00Z" },
    { createdAt: "2026-12-05T00:00:00Z", firstRespondedAt: "2026-12-01T00:00:00Z" },
  ]
  const now = new Date("2026-12-27T00:00:00Z")
  expect(replyTime(rows, now)).toEqual({ days: 2, count: 2 })
  // Requests made more than 90 days ago no longer count.
  const old = [...rows, { createdAt: "2026-09-01T00:00:00Z", firstRespondedAt: "2026-11-30T00:00:00Z" }]
  expect(replyTime(old, now)).toEqual({ days: 2, count: 2 })
  expect(replyTime(old, now, 365).count).toBe(3)
  expect(replyTime([old[3]], now)).toBeNull()
  expect([0.01, 0.5, 0.99, 1.24, 12.4].map(replyTimeText)).toEqual([
    { value: "Under 1", unit: "hour" }, { value: "12", unit: "hours" }, { value: "1", unit: "day" }, { value: "1.2", unit: "days" }, { value: "12", unit: "days" }])
})

test("advisors take clients unless they switch it off", () => {
  expect(availabilityOf({})).toEqual({ taking: true, places: null })
  expect(availabilityOf({ availability: { taking: false, places: 4 } })).toEqual({ taking: false, places: 4 })
  expect(availabilityOf({ availability: { places: -1 } }).places).toBeNull()
})

test("the next step is the advisor's own; waiting for BIG comes last", () => {
  const refs = [{ name: "A", relationship: "r", phone: "1" }, { name: "B", relationship: "r", email: "b" }]
  const steps = scoreSteps(verificationScore({ references: refs }, [{ status: "Engaged/Placed" }]))
  expect(steps[0].waiting).toBeUndefined()
  expect(steps[steps.length - 1]).toMatchObject({ waiting: true, pts: 10 })
  // What is left always adds up to the missing points.
  const v = verificationScore({ references: refs }, [{ status: "Engaged/Placed" }])
  expect(steps.reduce((n, s) => n + s.pts, 0)).toBe(100 - v.score)
})

test("unread messages: people only, one line each, newest first", () => {
  const m = (from, date, x = {}) => ({ from, fromName: from, subject: `s-${date}`, type: "inbox", read: false, date, ...x })
  const list = unreadFromPeople([m("a", "2026-12-01"), m("a", "2026-12-03"), m("b", "2026-12-02"), m("BigMarketplace Billing", "2026-12-04"), m("me", "2026-12-05"), m("c", "2026-12-06"), m("d", "2026-12-06", { deleted: true })], { me: "me", skip: ["c"] })
  expect(list.map((x) => [x.from, x.count, x.text])).toEqual([["a", 2, "s-2026-12-03"], ["b", 1, "s-2026-12-02"]])
})

test("only agreed meetings from today on are coming up", () => {
  const now = new Date("2026-12-23T12:00:00")
  const at = (d, state) => ({ id: d + state, scheduledDate: d, meetingStatus: state })
  expect(upcomingSessions([at("2026-12-24T09:00:00", "scheduled"), at("2026-12-23T08:00:00", "scheduled"), at("2026-12-24T10:00:00", "pending"), at("2026-12-20T10:00:00", "scheduled"), at("2026-12-25T10:00:00", "cancelled")], now).map((s) => s.id)).toEqual(["2026-12-23T08:00:00scheduled", "2026-12-24T09:00:00scheduled"])
})

import { buildConversations, fileInfo, openSlots, search, subjectFor } from "../model"

jest.mock("../../shared/calendar/calendarUtils", () => {
  const toDate = (v) => (v ? new Date(v) : null)
  return { toDate, toISO: (v) => toDate(v)?.toISOString(), slotKey: (s) => `${s.date}_${s.timeSlots?.[0]?.start}` }
})
const NOW = new Date("2026-12-20T12:00:00Z").getTime()
const msg = (o) => ({ id: Math.random().toString(36), type: "inbox", from: "fund", to: "me", fromName: "Test Fund", subject: "Hello", content: "Hi", date: "2026-12-20T08:00:00Z", read: true, ...o })
const run = (messages, more = {}) => buildConversations({ messages, me: "me", now: NOW, ...more })
const invite = (o = {}) => ({ docId: "e1", isInvitation: true, to: "me", createdBy: "adv", requesterName: "Test Advisor", status: "pending", availableDates: [{ date: "2026-12-18", timeSlots: [{ start: "09:00" }], status: "available" }, { date: "2026-12-22", timeSlots: [{ start: "10:00", end: "11:00" }], status: "available" }], ...o })

test("received and sent messages with one company become one conversation, oldest first", () => {
  const r = run([msg({ date: "2026-12-20T09:00:00Z", content: "second", type: "sent", from: "me", to: "fund", toName: "Test Fund" }), msg({ content: "first" })])
  expect(r.people).toHaveLength(1)
  expect(r.people[0].items.map((m) => m.content)).toEqual(["first", "second"])
  expect(r.people[0].last).toBe("You: second")
  expect(r.needs).toHaveLength(0)
})

test("a term sheet needs you until it is answered, and an older one still counts", () => {
  const sheet = msg({ subject: "Termsheet Shared: Test", attachments: ["https://x/a.pdf"] })
  expect(run([sheet, msg({ date: "2026-12-20T11:00:00Z" })]).needs[0].need.kind).toBe("sign")
  expect(run([{ ...sheet, termsheetResponse: { status: "accepted" } }]).needs).toHaveLength(0)
  expect(run([msg({ subject: "Re: Termsheet Shared: Test" })]).needs).toHaveLength(0)
})

test("a quote request needs you until you reply", () => {
  const q = msg({ subject: "Quote request from Test Coal" })
  expect(run([q]).needs[0].need.kind).toBe("quote")
  expect(run([q, msg({ type: "sent", from: "me", to: "fund", date: "2026-12-20T10:00:00Z" })]).needs).toHaveLength(0)
})

test("only times that are still ahead can be picked, and an expired invitation asks for nothing", () => {
  expect(openSlots(invite(), NOW).map((s) => s.start)).toEqual(["10:00"])
  expect(run([], { invites: [invite()] }).needs[0]).toMatchObject({ id: "adv", name: "Test Advisor", need: { kind: "meet" } })
  expect(run([], { invites: [invite({ status: "scheduled" })] }).people).toHaveLength(0)
  expect(buildConversations({ messages: [], me: "me", invites: [invite()], now: new Date("2027-01-05").getTime() }).needs).toHaveLength(0)
})

test("updates from BIG and your own confirmations stay out of People, and an unread billing message shows as unread (B23)", () => {
  const r = run([msg({ from: "system" }), msg({ from: "BigMarketplace Billing", type: "billing", read: false }), msg({ from: "me", subject: "Interest sent", read: false })])
  expect(r.people).toHaveLength(0)
  expect(r.big.map((b) => b.unread).sort()).toEqual([0, 1, 1])
})

test("signing comes before meetings, quotes and unread messages", () => {
  const r = run([msg({ from: "a", read: false }), msg({ from: "b", subject: "Quote request from B" }), msg({ from: "c", subject: "Support Agreement" })], { invites: [invite()] })
  expect(r.needs.map((c) => c.need.kind)).toEqual(["sign", "meet", "quote", "read"])
})

test("a generic stored name is replaced, and deleted messages leave the conversation", () => {
  expect(run([msg({ fromName: "SME" })], { names: { fund: "Real Name" } }).people[0].name).toBe("Real Name")
  const r = run([msg({ deleted: true })])
  expect(r.people).toHaveLength(0); expect(r.deleted).toHaveLength(1)
})

test("files keep their names, and an unsafe link is never clickable", () => {
  expect(fileInfo("https://h/o/messages%2Fu%2F1766200000000_Quote%20A.pdf?alt=media&token=x")).toMatchObject({ name: "Quote A.pdf", kind: "PDF", safe: true })
  expect(fileInfo("javascript:alert(1)").safe).toBe(false)
})

test("search covers people, files and words; replies keep the subject", () => {
  const r = run([msg({ content: "about bowsers" }), msg({ from: "x", fromName: "Other", attachments: ["https://h/plan.pdf"] })])
  expect(search(r.people, "bowser")).toHaveLength(1); expect(search(r.people, "plan")[0].name).toBe("Other")
  expect(subjectFor(r.people[0], "x")).toBe("Re: Hello"); expect(subjectFor(null, "New one\nmore")).toBe("New one")
})

describe("an update stored twice", () => {
  const { withoutRepeats } = require("../model")
  const m = (id, extra = {}) => ({ id, type: "inbox", from: "host", to: "me", subject: "Application update", content: "You are shortlisted", date: "2026-12-20T08:00:00.000Z", read: true, ...extra })
  test("shows once, and keeps the other record so deleting covers both", () => {
    const [one, ...rest] = withoutRepeats([m("a"), m("b", { date: "2026-12-20T08:00:03.000Z", read: false })])
    expect(rest).toEqual([])
    expect(one).toMatchObject({ id: "a", read: false, copies: [{ id: "b" }] })
  })
  test("the same words sent later, or by someone else, or with another file, are separate messages", () => {
    expect(withoutRepeats([m("a"), m("b", { date: "2026-12-20T09:00:00.000Z" }), m("c", { from: "other" }), m("d", { attachments: ["x.pdf"] })])).toHaveLength(4)
  })
})

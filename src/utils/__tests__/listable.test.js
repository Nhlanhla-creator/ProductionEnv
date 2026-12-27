import { shownToOthers, visibleDocs, deletionNote, beingDeleted } from "../listable"

const snap = (data) => ({ id: "x", data: () => data })

describe("who other members can see (ADM-11 PR B)", () => {
  it("hides members being deleted and anonymised records", () => {
    expect(shownToOthers({})).toBe(true)
    expect(shownToOthers({ deletionPending: true })).toBe(false)
    expect(shownToOthers({ anonymised: true })).toBe(false)
    expect(shownToOthers({ deletionPending: false })).toBe(true)
  })
  it("takes Firestore documents as well as records", () => {
    expect(beingDeleted(snap({ deletionPending: true }))).toBe(true)
    expect(visibleDocs([snap({}), snap({ deletionPending: true }), snap({ anonymised: true }), snap({ name: "B" })]).length).toBe(2)
    expect(visibleDocs(undefined)).toEqual([])
  })
  it("gives BIG admins a note with the removal date", () => {
    expect(deletionNote({})).toBe("")
    expect(deletionNote({ deletionPending: true, deletionRemoveOn: "2027-01-23T10:00:00Z" })).toMatch(/^Being deleted, removed on 23 January 2027$/)
    expect(deletionNote({ deletionPending: true })).toBe("Being deleted")
    expect(deletionNote({ anonymised: true })).toBe("Former member, personal details removed")
    expect(deletionNote(snap({ deletionPending: true, deletionRemoveOn: { toDate: () => new Date("2027-02-01T08:00:00Z") } }))).toContain("1 February 2027")
  })
})

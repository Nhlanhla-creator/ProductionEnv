jest.mock("../../firebaseConfig", () => ({ __esModule: true, db: {}, storage: {} }))
import { roleDeletion, accountDeletionState, listRoles, noticesDue, roleLabel, rolesToOpen } from "../accountDeletion"

const DAY = 24 * 60 * 60 * 1000
const start = Date.UTC(2026, 11, 24)

describe("roleDeletion", () => {
  const record = { deletedStatus: true, deletedAt: start }
  it("lets the member in for 7 days", () => {
    const d = roleDeletion(record, start + 3 * DAY)
    expect(d.stage).toBe("signIn")
    expect(d.daysToRemoval).toBe(27)
    expect(d.daysToSignInEnd).toBe(4)
  })
  it("hides and closes the role from day 7 to day 30", () => {
    expect(roleDeletion(record, start + 7 * DAY).stage).toBe("hidden")
    expect(roleDeletion(record, start + 29 * DAY).stage).toBe("hidden")
  })
  it("is due for removal from day 30", () => {
    expect(roleDeletion(record, start + 30 * DAY).stage).toBe("due")
  })
  it("ignores roles that aren't being deleted", () => {
    expect(roleDeletion({ deletedStatus: false }, start)).toBeNull()
    expect(roleDeletion(undefined, start)).toBeNull()
  })
  it("reads removed roles", () => {
    expect(roleDeletion({ removedAt: start }, start).stage).toBe("removed")
  })
})

describe("accountDeletionState", () => {
  const user = {
    roleArray: ["SME", "Advisor"],
    role: "SME",
    roles: { SME: { deletedStatus: true, deletedAt: start }, Advisor: {}, Admin: {} },
  }
  it("lists roles once, without admin", () => {
    expect(listRoles(user)).toEqual(["SME", "Advisor"])
  })
  it("keeps a role open with a countdown in its first 7 days", () => {
    const s = accountDeletionState(user, start + DAY)
    expect(s.open).toEqual(["SME", "Advisor"])
    expect(s.countingDown.map((r) => r.role)).toEqual(["SME"])
    expect(s.nothingOpen).toBe(false)
  })
  it("closes the role after 7 days but keeps the other open", () => {
    const s = accountDeletionState(user, start + 8 * DAY)
    expect(s.open).toEqual(["Advisor"])
    expect(s.closed.map((r) => r.role)).toEqual(["SME"])
    expect(s.nothingOpen).toBe(false)
  })
  it("blocks sign-in when every role is closed", () => {
    const all = { ...user, roles: { SME: { deletedStatus: true, deletedAt: start }, Advisor: { deletedStatus: true, deletedAt: start } } }
    expect(accountDeletionState(all, start + 8 * DAY).nothingOpen).toBe(true)
    expect(accountDeletionState(all, start + 2 * DAY).nothingOpen).toBe(false)
  })
  it("blocks an anonymised account", () => {
    expect(accountDeletionState({ anonymised: true }, start).nothingOpen).toBe(true)
  })
})

describe("admin notices", () => {
  it("asks for the day 7 notice once the role closes, and the day 30 notice once it is due", () => {
    const item = { roles: [{ role: "SME", stage: "hidden", removeOn: 1 }, { role: "Advisor", stage: "due", removeOn: 2 }], notices: { Advisor: { day30: 5 } } }
    expect(noticesDue(item)).toEqual([{ role: "SME", kind: "day7", removeOn: 1 }])
  })
})

describe("roleLabel", () => {
  it("names roles the way members see them", () => {
    expect(roleLabel("SMSEs")).toBe("SME / NGO")
    expect(roleLabel("Investor")).toBe("Funder")
  })
})

describe("rolesToOpen, what sign-in offers", () => {
  const now = new Date(2026, 11, 24).getTime()
  test("a BIG admin who is also an SME chooses between both", () => {
    expect(rolesToOpen({ role: "SMSE,Admin", roleArray: ["SMSE", "Admin"] }, now).active).toEqual(["Admin", "SMSE"])
    expect(rolesToOpen({ roleArray: ["admin", "SME"], roles: { SME: {} } }, now).active).toEqual(["Admin", "SME"])
  })
  test("an admin with no other role goes straight to admin, and is never sent to the deletion notice", () => {
    expect(rolesToOpen({ role: "Admin" }, now)).toMatchObject({ active: ["Admin"], nothingOpen: false })
    const gone = { roleArray: ["Admin", "SME"], roles: { SME: { deletedStatus: true, deletedAt: now - 20 * 864e5 } } }
    expect(rolesToOpen(gone, now)).toMatchObject({ active: ["Admin"], nothingOpen: false })
  })
  test("everyone else is offered exactly what they were before", () => {
    const sme = { role: "SMSE", roleArray: ["SMSE", "Intern"] }
    expect(rolesToOpen(sme, now).active).toEqual(accountDeletionState(sme, now).open)
    expect(rolesToOpen({ anonymised: true, role: "Admin" }, now).nothingOpen).toBe(true)
    expect(listRoles({ roleArray: ["Admin", "SME"] })).toEqual(["SME"]) // Admin still can't be deleted
  })
})

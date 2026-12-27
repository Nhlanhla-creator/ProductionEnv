import { adminRows, hasAdminAccess, planRows, planState } from "../lib/adminRecords"

const now = new Date("2026-12-27T10:00:00Z")

describe("admin records", () => {
  it("finds admins the way the database rules do", () => {
    expect(hasAdminAccess({ roleArray: ["SMSEs", "Admin"] })).toBe(true)
    expect(hasAdminAccess({ role: "SMSE, admin" })).toBe(true)
    expect(hasAdminAccess({ roles: ["Admin"] })).toBe(true)
    expect(hasAdminAccess({ role: "Administrator" })).toBe(false)
    expect(hasAdminAccess({ userRole: "admin", role: "SMSE" })).toBe(false) // an admin of one company, not of BIG
    expect(hasAdminAccess({})).toBe(false)
  })

  it("lists only admins, latest active first, and invents nothing", () => {
    const rows = adminRows([{ id: "a", role: "Admin" }, { id: "b", role: "SMSE" }, { id: "c", role: "Admin", firstName: "Naledi", lastActiveAt: "2026-12-20" }])
    expect(rows.map((r) => r.id)).toEqual(["c", "a"])
    expect(rows[1]).toEqual({ id: "a", name: "No name on file", email: "", lastActive: null })
  })

  it("says where each plan stands", () => {
    expect(planState({ plan: "Premium", isTrialPeriod: true, trialEndDate: "2027-01-10" }, now)).toBe("Free trial")
    expect(planState({ plan: "Engage", isTrialPeriod: true, trialEndDate: "2026-08-25" }, now)).toBe("Trial ended")
    expect(planState({ plan: "Premium", source: "voucher", voucherExpiresAt: "2026-01-01" }, now)).toBe("Voucher ended")
    expect(planState({ plan: "Standard", status: "Success" }, now)).toBe("On the plan")
    expect(planState({ plan: "Free" }, now)).toBeNull()
    expect(planState(undefined, now)).toBeNull()
  })

  it("lists members with a plan, under the names members see", () => {
    const rows = planRows([{ id: "1", companyName: "Test Co", currentSubscription: { plan: "Standard", status: "trial", userType: "smse", trialStartDate: "2026-12-20", trialEndDate: "2027-01-19" } }, { id: "2" }], now)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ name: "Test Co", plan: "Matchmaking", type: "SME/NGO", state: "Free trial" })
  })
})

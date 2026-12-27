/* Trials are 30 days, once, and end honestly. Association prices as agreed 27 Dec 2026. No two-factor promise, no invented fees. */
import fs from "fs"
import path from "path"
jest.mock("firebase/auth", () => ({ getAuth: jest.fn(() => ({})), onAuthStateChanged: jest.fn() }))
jest.mock("firebase/firestore", () => ({}))
import { FREE_TRIAL_DAYS, trialDates, trialEndedOn, trialUsed } from "../components/Subscriptions/freeTrial"
import { ASSOCIATION_PLANS, planFor, yearly } from "../associator/plans"

const src = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8")

test("a trial lasts 30 days", () => {
  const { start, end } = trialDates(new Date("2026-12-27T10:00:00Z"))
  expect(FREE_TRIAL_DAYS).toBe(30)
  expect(Math.round((end - start) / 86400000)).toBe(30)
})

test("a trial that ran out says when; a running or paid one doesn't", () => {
  const past = "2026-08-25T00:00:00.000Z", future = new Date(Date.now() + 864e5).toISOString()
  expect(trialEndedOn({ plan: "Engage", status: "Success", isTrialPeriod: true, trialEndDate: past })).toBe(past)
  expect(trialEndedOn({ isTrialPeriod: true, trialEndDate: future })).toBeNull()
  expect(trialEndedOn({ isTrialPeriod: true, trialEndDate: past, paidFrom: past })).toBeNull()
  expect(trialEndedOn(null)).toBeNull()
})

test("a trial is given once, whichever record remembers it", () => {
  expect(trialUsed({}, [])).toBe(false)
  expect(trialUsed({ currentSubscription: { plan: "Discover", trialStartDate: "2026-05-25" } })).toBe(true)
  expect(trialUsed({}, [{ isTrialPeriod: true }])).toBe(true)
})

test("association prices", () => {
  expect(ASSOCIATION_PLANS.map((p) => [p.label, p.upTo, p.monthly, yearly(p)])).toEqual([["Start", 25, 0, 0], ["Association", 100, 950, 9500], ["Association Growth", 500, 2450, 24500], ["Federation", 2000, 5500, 55000]])
  expect([0, 25, 26, 100, 101, 2000].map((n) => planFor(n).label)).toEqual(["Start", "Start", "Association", "Association", "Association Growth", "Federation"])
  expect(planFor(2001)).toBeNull()
})

test("no page offers three months, a fixed 3% fee, sample deals or two-factor", () => {
  const billing = ["components/Subscriptions/Subscriptions.js", "components/Subscriptions/BillingHistory.js", "components/Subscriptions/Styles.js", "program_sponsor/BillingPayments/program-sponsor-subscription.js", "program_sponsor/BillingPayments/billing-history-program-sponsor.js", "catalyst/CatalystBillingAndPayments/billing-history-catalyst.js", "services/billingNotificationService.js"]
  billing.forEach((f) => expect(src(f)).not.toMatch(/3[ -]months? free|first 3 months|free for 3 months|\(3%\)|"3%"|InfoTech|WillieTech/i))
  ;["smses/Settings/Settings.js", "associator/Settings/settings.js", "catalyst/CatalystSettings/supportSettings.js"].forEach((f) => expect(src(f)).not.toMatch(/Two-Factor|2FA/i))
})

test("old profile addresses open the matching section", () => {
  expect(src("App.js")).toContain('path="/profile/products-services" element={<Navigate to="/profile?section=productsServices" replace />}')
})

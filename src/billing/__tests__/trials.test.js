import { PLANS, TRIAL_DAYS, trialDaysFor, readAccount, quote, subscriptionLapsed, effectivePlanName } from "../billingLogic";
import { resolveSubscriptionPlan } from "../../hooks/useSubscriptionPlan";

jest.mock("../../firebaseConfig", () => ({ db: {}, auth: {} }));

const day = 86400000;
const plan = (key) => PLANS.find((p) => p.key === key);

test("trial lengths are 14, 30 and 60 days by plan, and Start has none", () => {
  expect(TRIAL_DAYS).toEqual({ verified: 14, standard: 30, premium: 60 });
  expect(trialDaysFor(plan("free"))).toBe(0);
  expect(trialDaysFor(plan("premium"))).toBe(60);
});

test("a company on Start gets a no-card trial of the plan's length, once", () => {
  const now = new Date("2026-12-21T10:00:00Z");
  const q = quote(readAccount({}), { kind: "plan", idx: PLANS.findIndex((p) => p.key === "standard") }, "monthly", now);
  expect(q.trial).toBe(true);
  expect(q.today).toBe(0);
  expect(q.days).toBe(30);
  expect(Math.round((q.firstCharge - now) / day)).toBe(30);
  const used = readAccount({ trialUsed: { plan: "Verified" } });
  expect(quote(used, { kind: "plan", idx: 1 }, "monthly", now).days).toBe(0);
});

test("an ended trial goes back to Start everywhere", () => {
  const ended = { plan: "Premium", status: "trial", isTrialPeriod: true, noCard: true, trialStartDate: "2026-10-01T00:00:00Z", trialEndDate: "2026-11-30T00:00:00Z" };
  const now = new Date("2026-12-21T00:00:00Z");
  expect(subscriptionLapsed(ended, now)).toBe(true);
  expect(effectivePlanName(ended, now)).toBe("Free");
  const acc = readAccount({ currentSubscription: ended });
  expect(acc.idx).toBe(0);
  expect(acc.trialUsed).toBe(true);
  expect(acc.trialEnded).toBe("2026-11-30T00:00:00Z");
  expect(resolveSubscriptionPlan({ currentSubscription: { ...ended, userType: "smse" } }, "sme")).toBe("basic");
});

test("a running trial keeps the plan", () => {
  const live = { plan: "Standard", status: "trial", isTrialPeriod: true, noCard: true, trialStartDate: new Date().toISOString(), trialEndDate: new Date(Date.now() + 10 * day).toISOString(), userType: "smse" };
  expect(effectivePlanName(live)).toBe("Standard");
  expect(readAccount({ currentSubscription: live }).idx).toBe(2);
  expect(resolveSubscriptionPlan({ currentSubscription: live }, "sme")).toBe("standard");
});

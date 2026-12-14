jest.mock("../firebaseConfig", () => ({ auth: {}, db: {} }))

import { resolveSubscriptionPlan } from "./useSubscriptionPlan"

describe("resolveSubscriptionPlan", () => {
  test.each([
    ["Discover", "basic"],
    ["Engage", "standard"],
    ["Partner", "premium"],
  ])("maps the investor plan %s to %s", (plan, expected) => {
    expect(
      resolveSubscriptionPlan({
        currentSubscription: { plan, status: "Success", userType: "investor" },
      })
    ).toBe(expected)
  })

  test("does not grant investor access from an SME subscription", () => {
    expect(
      resolveSubscriptionPlan({
        currentSubscription: { plan: "Premium", status: "Success", userType: "smse" },
      })
    ).toBe("basic")
  })

  test("unlocks SME funding matching on an active Premium plan", () => {
    expect(
      resolveSubscriptionPlan(
        { currentSubscription: { plan: "Premium", status: "Success", userType: "smse" } },
        "smse"
      )
    ).toBe("premium")
  })

  test("keeps SME Free and Standard plans below the funding-match tier", () => {
    expect(
      resolveSubscriptionPlan(
        { currentSubscription: { plan: "Free", status: "Success", userType: "smse" } },
        "smse"
      )
    ).toBe("basic")
    expect(
      resolveSubscriptionPlan(
        { currentSubscription: { plan: "Standard", status: "Success", userType: "smse" } },
        "smse"
      )
    ).toBe("standard")
  })

  test("does not grant SME access from an investor subscription", () => {
    expect(
      resolveSubscriptionPlan(
        { currentSubscription: { plan: "Partner", status: "Success", userType: "investor" } },
        "smse"
      )
    ).toBe("basic")
  })

  test("does not grant access for inactive paid subscriptions", () => {
    expect(
      resolveSubscriptionPlan({
        currentSubscription: { plan: "Engage", status: "cancelled", userType: "investor" },
      })
    ).toBe("basic")
  })
})

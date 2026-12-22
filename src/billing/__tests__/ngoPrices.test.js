import * as billing from "../billingLogic";

jest.mock("../../firebaseConfig", () => ({ db: {}, auth: {} }));

// NGO prices (approved 22 Dec 2026): 20% below the SME price, VAT included; same stored plans and trials.
test("an NGO account reads the NGO price book", () => {
  const acc = billing.readAccount({ roleArray: ["NonProfit"] });
  expect(billing.NGO_PRICES).toBe(true);
  expect(billing.PLANS.map((p) => [p.stored, p.label, p.m])).toEqual([
    ["Free", "Start", 0],
    ["Verified", "Verified NGO", 96],
    ["Standard", "Funding and Partners", 360],
    ["Premium", "Growth Suite (NGO)", 960],
  ]);
  expect(acc.plan.label).toBe("Start");
  const shown = billing.MODULES.filter((m) => !m.hidden).map((m) => [m.id, m.m]);
  expect(shown).toEqual([["marketing", 280]]);
})

test("an NGO on Funding and Partners still has tenders, though BIG BIDS isn't sold on its own", () => {
  const acc = billing.readAccount({ roleArray: ["NonProfit"], currentSubscription: { plan: "Standard", status: "active" } });
  expect(billing.hasModule(acc, "bids")).toBe(true);
  expect(billing.hasModule(acc, "marketing")).toBe(false);
  const q = billing.quote(acc, { kind: "module", id: "marketing" }, "monthly");
  expect(q.amount).toBe(280);
})

test("the NGO trial quote uses the NGO price", () => {
  const acc = billing.readAccount({ roleArray: ["NonProfit"] });
  const q = billing.quote(acc, { kind: "plan", idx: 2 }, "monthly", new Date("2026-12-22T10:00:00Z"));
  expect(q.amount).toBe(360);
  expect(q.days).toBe(30);
  expect(q.title).toBe("Funding and Partners plan");
})

test("an SME account switches back to SME prices", () => {
  billing.readAccount({ roleArray: ["NonProfit"] });
  billing.readAccount({ roleArray: ["Business"] });
  expect(billing.NGO_PRICES).toBe(false);
  expect(billing.PLANS.map((p) => p.m)).toEqual([0, 120, 450, 1200]);
  expect(billing.MODULES.map((m) => m.m)).toEqual([250, 400, 350]);
})

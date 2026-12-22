import * as billing from "../billingLogic";

jest.mock("../../firebaseConfig", () => ({ db: {}, auth: {} }));
jest.mock("firebase/auth", () => ({ getAuth: () => ({ currentUser: { uid: "ngo-1" } }) }));

// An NGO that signed up as SME has no NonProfit role; its NGO profile decides (22 Dec 2026).
test("an NGO profile gets NGO prices without the NonProfit role", () => {
  billing.readAccount({ roleArray: ["Business"] });
  expect(billing.NGO_PRICES).toBe(false);
  billing.rememberNgo("ngo-1", true);
  billing.readAccount({ roleArray: ["Business"] });
  expect(billing.NGO_PRICES).toBe(true);
  expect(billing.PLANS[1].m).toBe(96);
});

test("an empty placeholder read keeps the NGO prices (no reset on re-render)", () => {
  billing.rememberNgo("ngo-1", true);
  billing.readAccount({ roleArray: ["Business"] });
  expect(billing.NGO_PRICES).toBe(true);
  billing.readAccount({});
  expect(billing.NGO_PRICES).toBe(true);
  expect(billing.PLANS[2].label).toBe("Funding and Partners");
});

test("other accounts stay on SME prices", () => {
  billing.rememberNgo("ngo-1", false);
  billing.readAccount({ roleArray: ["Business"] });
  expect(billing.NGO_PRICES).toBe(false);
});

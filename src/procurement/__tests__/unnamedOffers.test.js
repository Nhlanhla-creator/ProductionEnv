import { mapProcurementSupplier } from "../hooks/useProcurementMatches";
import { categoriesOf, isPreferred } from "../data/supplierFacts";
import { offeringsFor, tenderMatch } from "../../opportunities/tenderMatch";
jest.mock("../../firebaseConfig", () => ({ db: {}, auth: {} }));

// An older profile: products and services saved in groups without a name
const farm = {
  entityOverview: { tradingName: "Example Farm Supplies" }, bigScore: 87,
  documents: Object.fromEntries(["registrationCertificate", "taxClearanceCert", "bbbeeCert", "coidaLetter", "bankConfirmationLetter"].map((k) => [k, "https://files.example/x.pdf"])),
  productsServices: {
    deliveryModes: ["Onsite"],
    productCategories: [{ name: "", products: [{ name: "Irrigation kits", description: "Drip systems for farmers." }, { name: "Soil testing kits", description: "Soil analysis to improve crop yield." }] }],
    serviceCategories: [{ name: "", services: [{ name: "Farm support", description: "Installation and training on farming tools." }] }],
  },
};
const mine = ["Engineering & Fabrication", "Industrial Equipment & Spares", "Mining Consumables & Drilling", "PPE & Safety Equipment"];
const demand = { requestOverview: { categories: mine, offerings: offeringsFor(mine), keywords: mine.join(" ") }, matchingPreferences: {} };

test("products in a group without a name are shown", () => {
  expect(categoriesOf(farm.productsServices)).toEqual(["Irrigation kits", "Soil testing kits", "Farm support"]);
  expect(categoriesOf({ productCategories: [{ name: "PPE", products: [{ name: "Gloves" }] }, "Tools", { name: "" }] })).toEqual(["PPE", "Tools"]);
});

test("everyday words such as testing, installation and training don't make a farming supplier a mine's preferred supplier", () => {
  const row = mapProcurementSupplier(farm, "f", demand);
  expect(row.passportStatus).toBe("Active");
  expect(row.requirementFit).toBeLessThan(50);
  expect(isPreferred(row)).toBe(false);
  expect(tenderMatch({ title: "Electrical maintenance", category_name: "Engineering & Fabrication" }, farm).score).toBeLessThan(50);
});

test("a supplier that names the trade still matches", () => {
  const electrician = { ...farm, productsServices: { deliveryModes: ["Onsite"], serviceCategories: [{ name: "Electrical maintenance and testing" }] } };
  expect(mapProcurementSupplier(electrician, "e", demand).requirementFit).toBeGreaterThanOrEqual(50);
});

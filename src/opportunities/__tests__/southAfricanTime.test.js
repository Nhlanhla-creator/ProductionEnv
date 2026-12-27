import { daysTo, fmtDate } from "../engine";
import { offerOnly, saysWhatItSells, tenderMatch } from "../tenderMatch";

jest.mock("../../firebaseConfig", () => ({ db: {}, auth: {} }));

describe("closing dates are South African, wherever the reader is", () => {
  beforeEach(() => jest.useFakeTimers().setSystemTime(new Date("2026-12-27T18:35:00Z"))); // 20:35 in South Africa
  afterEach(() => jest.useRealTimers());
  test("the time shown is the buyer's", () => expect(fmtDate("2026-12-27T18:50:00Z")).toMatch(/27 Dec 2026.*20:50/));
  test("closing later today is today, not a day away", () => expect(daysTo("2026-12-27T18:50:00Z")).toBe(0));
  test("just after midnight in South Africa is tomorrow", () => expect(daysTo("2026-12-27T22:30:00Z")).toBe(1));
  test("yesterday is past, however few hours ago", () => expect(daysTo("2026-12-26T21:30:00Z")).toBe(-1));
  test("no date gives no days", () => { expect(daysTo("")).toBeNull(); expect(daysTo("soon")).toBeNull(); });
});

describe("who a supplier sells to isn't what it sells", () => {
  const agri = { productsServices: { targetMarket: "Mining and engineering companies that need PPE" } };
  test("a target market alone gives no match", () => {
    expect(saysWhatItSells(agri)).toBe(false);
    expect(tenderMatch({ title: "PPE", category_name: "PPE & Safety Equipment" }, agri).score).toBeNull();
  });
  test("it adds nothing for a supplier that does say what it sells", () => {
    const farm = { productsServices: { productCategories: [{ name: "Fresh vegetables" }] } };
    const t = { title: "PPE", category_name: "PPE & Safety Equipment" };
    expect(tenderMatch(t, { productsServices: { ...farm.productsServices, ...agri.productsServices } }).score).toBe(tenderMatch(t, farm).score);
  });
  test("the saved profile isn't changed", () => { offerOnly(agri); expect(agri.productsServices.targetMarket).toMatch(/Mining/); });
});

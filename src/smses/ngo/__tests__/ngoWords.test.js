import { ngoWord, ngoKpi, ngoField } from "../ngoWords";
import { ngoMenu } from "../ngoMenu";

describe("NGO words for Commercial Performance", () => {
  test("section and measure names read as income and fundraising", () => {
    expect(ngoWord("Commercial Performance")).toBe("Income and Fundraising");
    expect(ngoWord("Revenue Concentration")).toBe("Income Concentration");
    expect(ngoWord("Pipeline Visibility")).toBe("Fundraising Pipeline");
    expect(ngoWord("Top 3 Customers")).toBe("Top 3 Funders");
    expect(ngoWord("Campaign Performance")).toBe("Fundraising Campaigns");
  });
  test("anything without an NGO word is unchanged", () => {
    expect(ngoWord("Cost")).toBe("Cost");
    expect(ngoWord(undefined)).toBeUndefined();
  });
  test("a measure keeps its id and formula, only name and meaning change", () => {
    const k = ngoKpi({ id: "conversionRate", name: "Conversion Rate", meaning: "SME text", unit: "%", formula: "a/b" });
    expect(k).toMatchObject({ id: "conversionRate", name: "Success Rate", unit: "%", formula: "a/b" });
    expect(k.meaning).toMatch(/funded/);
    expect(ngoKpi({ id: "custom1", name: "My KPI", meaning: "mine" })).toMatchObject({ name: "My KPI", meaning: "mine" });
  });
  test("pipeline fields get NGO labels and choices", () => {
    const f = ngoField({ id: "tier", label: "Tier Category", options: ["Gold"] });
    expect(f.label).toBe("Funder Tier");
    expect(f.options).toContain("Anchor funder");
    expect(ngoField({ id: "x", label: "Next CTA", options: ["a"] })).toMatchObject({ label: "Next Step", options: ["a"] });
  });
  test("the NGO menu renames Commercial Performance and its sections", () => {
    const items = [{ id: "commercial-performance", label: "Commercial Performance", subItems: [{ id: "commercial-performance-pipeline-visibility", label: "Pipeline Visibility" }] }];
    const [cp] = ngoMenu(items, ["tell-story"], {});
    expect(cp.label).toBe("Income and Fundraising");
  });
});

test("leftover Income Concentration labels have NGO words", () => {
  expect(ngoWord("Spend")).toBe("Fundraising Spend");
  expect(ngoWord("Total Spend")).toBe("Total Fundraising Spend");
  expect(ngoWord("Top 3 Concentration")).toBe("Top 3 Income Sources");
  expect(ngoWord("Channel Performance")).toBe("Income Channel Performance");
  expect(ngoWord("Concentration Risk Analysis")).toBe("Income Concentration Risk");
});

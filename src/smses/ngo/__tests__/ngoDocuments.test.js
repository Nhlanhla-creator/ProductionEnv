import { ngoDocumentTabs, ngoDocumentLabels, ngoExpiryDate, dsdReportDue, uploadedAtOf, NGO_PRIVATE_DOCUMENTS } from "../ngoDocuments";

jest.mock("../ngoMenu", () => ({ NGO_GOAL_EARN_INCOME: "sell-b2b" }));

const ymd = (d) => d.toISOString().slice(0, 10);

describe("NGO documents", () => {
  test("Earn income tab only with the earn-income goal", () => {
    expect(ngoDocumentTabs().map((t) => t.title)).toEqual(["Donor readiness", "Funders", "Growth Suite"]);
    const withGoal = ngoDocumentTabs({ goals: new Set(["sell-b2b"]), passport: [["Corporate buyers", [["Tax Clearance Certificate", "x"]]]] });
    expect(withGoal.map((t) => t.title)).toEqual(["Donor readiness", "Funders", "Earn income", "Growth Suite"]);
  });
  test("no SME loan or share documents; NGO essentials and private trustee IDs are listed", () => {
    const labels = ngoDocumentLabels(ngoDocumentTabs());
    for (const l of ["NPO Registration Certificate", "SARS PBO Approval Letter", "SARS Section 18A Approval Letter", "Annual NPO Report to DSD", "Certified IDs of Trustees / Board Members"]) expect(labels).toContain(l);
    for (const l of ["Share Register", "Debtors Age Analysis", "Loan Agreements", "Pitch Deck"]) expect(labels).not.toContain(l);
    expect(NGO_PRIVATE_DOCUMENTS).toContain("Certified IDs of Trustees / Board Members");
  });
  test("documents expire after their normal life; certificates don't", () => {
    const up = new Date(2026, 0, 15);
    expect(ymd(ngoExpiryDate("Tax Clearance Certificate", up))).toBe(ymd(new Date(2027, 0, 15)));
    expect(ymd(ngoExpiryDate("Bank Details Confirmation Letter", up))).toBe(ymd(new Date(2026, 3, 15)));
    expect(ngoExpiryDate("NPO Registration Certificate", up)).toBeNull();
    expect(ngoExpiryDate("Tax Clearance Certificate", null)).toBeNull();
  });
  test("DSD annual report is due 9 months after the financial year end", () => {
    const now = new Date(2026, 11, 22);
    // Year ends February: last end 28 Feb 2026, due 28 Nov 2026 (overdue now if not uploaded since).
    expect(dsdReportDue("2026-02", null, now).getMonth()).toBe(10);
    expect(dsdReportDue("2026-02", null, now).getFullYear()).toBe(2026);
    // Uploaded after that year end: next one due Nov 2027.
    expect(dsdReportDue("2026-02", new Date(2026, 9, 1), now).getFullYear()).toBe(2027);
    // No year end on the profile: a year after upload.
    expect(ymd(dsdReportDue("", new Date(2026, 5, 1), now))).toBe(ymd(new Date(2027, 5, 1)));
  });
  test("reads stored upload times", () => {
    expect(uploadedAtOf({ aUpdatedAt: { seconds: 0 } }, "a").getTime()).toBe(0);
    expect(uploadedAtOf({ b_uploadedAt: "2026-01-02" }, "b")).toBeInstanceOf(Date);
    expect(uploadedAtOf({}, "c")).toBeNull();
  });
});

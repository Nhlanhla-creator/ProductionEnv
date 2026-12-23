import { scoreNgoDonorReadiness, documentState, incomeSpread, runwayMonths, ngoBand, NGO_GATE_CAP } from "../ngoScore";
import { ngoMenu } from "../ngoMenu";

const now = new Date(2026, 11, 23);
const recent = { seconds: Math.floor(new Date(2026, 10, 1).getTime() / 1000) };
const lens = (r, id) => r.lenses.find((l) => l.id === id);

describe("NGO donor-readiness score", () => {
  test("an empty profile scores 0, Getting started, with steps", () => {
    const r = scoreNgoDonorReadiness({}, { now });
    expect(r.score).toBe(0);
    expect(r.band).toBe("Getting started");
    expect(r.nextSteps[0].label).toBe("NPO Registration Certificate");
    expect(r.lenses.reduce((a, l) => a + l.max, 0)).toBe(100);
  });

  test("answers score without documents, and the gate caps at 40 without an NPO certificate", () => {
    const profile = {
      ownershipManagement: { directors: [{ name: "A" }, { name: "B" }, { name: "C" }] },
      financialOverview: { incomeAmount_philanthropicGrants: "100000", incomeAmount_publicDonations: "60000", unrestrictedCash: "60000", monthlyOperatingExpenditure: "10000", keyFunders: [{ funderName: "Foundation A" }] },
      productsServices: { offerings: [{ offeringType: "Programme", name: "Reading club", targetBeneficiaryGroups: ["Children"] }] },
      contactDetails: { website: "thrive.example.org" },
    };
    const r = scoreNgoDonorReadiness(profile, { now });
    expect(lens(r, "governance").score).toBe(5);
    expect(lens(r, "funding").score).toBe(8);
    expect(lens(r, "impact").score).toBe(5);
    expect(lens(r, "legitimacy").score).toBe(6);
    expect(r.raw).toBe(24);
    expect(r.capped).toBe(false); // under the cap anyway
  });

  test("uploaded documents count but mark the score provisional; checked ones don't", () => {
    const uploaded = scoreNgoDonorReadiness({ documents: { npoCertificate: "u", npoCertificateUpdatedAt: recent } }, { now });
    expect(lens(uploaded, "compliance").score).toBe(6);
    expect(uploaded.provisional).toBe(true);
    const checked = scoreNgoDonorReadiness({ documents: { npoCertificate: "u" }, verification: { npoCertificate: { status: "verified" } } }, { now });
    expect(checked.provisional).toBe(false);
  });

  test("expired and rejected documents score nothing", () => {
    const old = { seconds: Math.floor(new Date(2025, 0, 1).getTime() / 1000) };
    expect(documentState({ documents: { taxClearanceCert: "u", taxClearanceCertUpdatedAt: old } }, "Tax Clearance Certificate", { now })).toBe("expired");
    expect(documentState({ documents: { npoCertificate: "u" }, verification: { npoCertificate: { status: "wrong_type" } } }, "NPO Registration Certificate", { now })).toBe("rejected");
    expect(documentState({ documents: { npoCertificate: "u" }, verification: { npoCertificate: { expiryDate: "2026-01-01" } } }, "NPO Registration Certificate", { now })).toBe("expired");
  });

  test("private trustee IDs count from private storage, for 3 months", () => {
    expect(documentState({}, "Certified IDs of Trustees / Board Members", { now, privateFiles: { count: 0 } })).toBe("missing");
    expect(documentState({}, "Certified IDs of Trustees / Board Members", { now, privateFiles: { count: 1, newest: new Date(2026, 10, 1) } })).toBe("uploaded");
    expect(documentState({}, "Certified IDs of Trustees / Board Members", { now, privateFiles: { count: 1, newest: new Date(2026, 5, 1) } })).toBe("expired");
  });

  test("the gate caps a high score without the NPO certificate", () => {
    const docs = {};
    const verification = {};
    const labels = ["pboApprovalLetter", "section18aLetter", "taxClearanceCert", "bankDetailsConfirmation", "foundingDocument", "financialStatements", "annualImpactReport"];
    labels.forEach((id) => { docs[id] = "u"; verification[id] = { status: "verified" }; });
    const r = scoreNgoDonorReadiness({ documents: docs, verification, contactDetails: { website: "x.org" },
      ownershipManagement: { directors: [{ name: "A" }, { name: "B" }, { name: "C" }] },
      financialOverview: { incomeAmount_philanthropicGrants: "1", incomeAmount_publicDonations: "1", unrestrictedCash: "100", monthlyOperatingExpenditure: "10", keyFunders: [{ funderName: "F" }] },
      productsServices: { offerings: [{ offeringType: "Programme", name: "P", targetBeneficiaryGroups: ["x"] }] },
    }, { now });
    expect(r.raw).toBeGreaterThan(NGO_GATE_CAP);
    expect(r.capped).toBe(true);
    expect(r.score).toBe(NGO_GATE_CAP);
  });

  test("helpers", () => {
    expect(incomeSpread({ incomeAmount_philanthropicGrants: "90", incomeAmount_publicDonations: "10" })).toEqual({ sources: 2, topShare: 0.9 });
    expect(runwayMonths({ unrestrictedCash: "", monthlyOperatingExpenditure: "10" })).toBeNull();
    expect(runwayMonths({ unrestrictedCash: "R 30 000", monthlyOperatingExpenditure: "10000" })).toBe(3);
    expect([ngoBand(40), ngoBand(41), ngoBand(61), ngoBand(81), ngoBand(91)]).toEqual(["Getting started", "Building", "Donor-ready", "Strong", "Excellent"]);
  });

  test("the NGO menu's My BIG Score opens the donor-readiness page", () => {
    const [item] = ngoMenu([{ id: "dashboard", label: "My BIG Score", route: "/dashboard" }], new Set(), {});
    expect(item.route).toBe("/donor-readiness");
    expect(item.label).toBe("My BIG Score");
  });
});

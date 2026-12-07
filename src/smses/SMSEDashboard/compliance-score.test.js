jest.mock("../../utils/documentSyncService", () => ({
  getDocumentUrlFromAnyLocation: () => "",
}));

import {
  buildDocumentAnalysisFields,
  readDocVerdict,
} from "./compliance-score";

describe("Compliance document analysis", () => {
  test("reads saved analysis from a multi-upload document record", () => {
    const analysis = "The certificate includes the business name and registration number.";
    const verdict = readDocVerdict(
      {
        documents: {
          registrationCertificate_multiple: [
            {
              url: "https://example.com/registration.pdf",
              status: "verified",
              analysis,
              identifiedDocumentType: "Company registration certificate",
            },
          ],
        },
      },
      "Company Registration Certificate"
    );

    expect(verdict.documentAnalysis).toEqual([
      expect.objectContaining({
        analysis,
        identifiedDocumentType: "Company registration certificate",
      }),
    ]);
  });

  test("reads saved analysis from a single-upload verification", () => {
    const analysis = "The tax certificate is present but is expired.";
    const verdict = readDocVerdict(
      {
        documents: {
          taxClearanceCert: "https://example.com/tax.pdf",
        },
        verification: {
          taxClearanceCert: {
            status: "expired",
            analysis,
          },
        },
      },
      "Tax Clearance Certificate"
    );

    expect(verdict.state).toBe("expired");
    expect(verdict.documentAnalysis).toEqual([
      expect.objectContaining({ analysis }),
    ]);
  });

  test("shows the rejection reason and analysis in Compliance Analysis", () => {
    const fields = buildDocumentAnalysisFields([
      {
        displayName: "Company Registration Certificate",
        documentAnalysis: [
          {
            status: "name_mismatch",
            message: "Company name does not match your registered name",
            analysis: "The document is issued to Example Holdings.",
            extractedCompanyName: "Example Holdings",
          },
        ],
      },
    ]);

    expect(fields).toEqual([
      {
        label: "Company Registration Certificate",
        text: expect.stringContaining(
          "Rejection reason: Company name does not match your registered name"
        ),
        tone: "bad",
      },
    ]);
    expect(fields[0].text).toContain(
      "The document is issued to Example Holdings."
    );
    expect(fields[0].text).toContain("Company name read: Example Holdings.");
  });
});

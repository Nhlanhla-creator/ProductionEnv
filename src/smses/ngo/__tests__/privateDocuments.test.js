jest.mock("firebase/storage", () => ({}));
import { privateFileName, privateFileProblem, privatePath } from "../privateDocuments";

test("private files go to the owner's private folder", () => {
  expect(privatePath("u1", "trusteeIds")).toBe("privateDocuments/u1/trusteeIds");
  expect(privatePath("u1", "trusteeIds", "a.pdf")).toBe("privateDocuments/u1/trusteeIds/a.pdf");
});
test("file names are dated and safe", () => {
  const n = privateFileName({ name: "Jane Doe ID (certified).pdf" }, new Date("2026-12-22T10:00:00Z"));
  expect(n).toMatch(/^2026-12-22T10-00-00-000Z_Jane_Doe_ID_certified_.pdf$/);
});
test("only PDF, JPG or PNG under 10 MB", () => {
  expect(privateFileProblem({ type: "application/pdf", size: 1000 })).toBe("");
  expect(privateFileProblem({ type: "application/zip", size: 1000 })).toMatch(/PDF/);
  expect(privateFileProblem({ type: "image/png", size: 11 * 1024 * 1024 })).toMatch(/10 MB/);
  expect(privateFileProblem(null)).toMatch(/Choose/);
});

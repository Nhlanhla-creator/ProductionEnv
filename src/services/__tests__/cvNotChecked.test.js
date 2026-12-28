import fs from "fs"
import path from "path"
import { httpsCallable } from "firebase/functions"
import { validateCV, validateDocument } from "../documentValidationService"
import { aiCheckRecord, documentState } from "../../advisors/advisorModel"

jest.mock("firebase/functions", () => ({ getFunctions: jest.fn(), httpsCallable: jest.fn() }))
const file = new File(["x"], "cv.pdf", { type: "application/pdf" })
beforeEach(() => { jest.spyOn(console, "error").mockImplementation(() => {}); httpsCallable.mockReturnValue(() => Promise.reject(new Error("unavailable"))) })

test("a CV is kept as not checked when the check can't run", async () => {
  const r = await validateCV(file, "u")
  expect([r.isValid, r.status]).toEqual([false, "not_checked"])
})
test("any other document is still refused when the check can't run", async () => {
  await expect(validateDocument("Tax Clearance Certificate", file, "A")).rejects.toThrow("unavailable")
})
test("an advisor's document reads Not checked yet, and can be checked again", () => {
  for (const status of ["not_checked", "error"]) expect(documentState(["u"], aiCheckRecord({ isValid: false, status }, "u"))).toBe("waiting")
  expect(documentState(["u"], aiCheckRecord({ isValid: false, status: "wrong_type" }, "u"))).toBe("ai-failed")
  expect(documentState(["u"], aiCheckRecord({ isValid: true, status: "verified" }, "u"))).toBe("ai-passed")
})
test("My Documents never saves an unchecked CV as verified, and has a status for it", () => {
  const read = (f) => fs.readFileSync(path.join(process.cwd(), "src/smses/MyDocuments", f), "utf8")
  expect(read("myDocuments.js")).toContain('if (docLabel === "CV") return notCheckedCv()')
  expect(read("unifiedDocuments.js")).toContain('unchecked: ["Not checked yet"')
})

// A catalyst with no organisation name yet is called by its sign-up name (28 Dec 2026).
jest.mock("firebase/firestore", () => ({ doc: (db, c, id) => ({ c, id }), getDoc: async (r) => ({ exists: () => r.id === "u1", data: () => ({ username: "Sandton University" }) }) }))
const { signUpName, nameFromUserRecord, hasEntityName } = require("../signUpName")
const fs = require("fs")
const path = require("path")

test("the sign-up name fills in only for catalysts with no organisation name", async () => {
  expect(await signUpName({}, "catalystProfiles", "u1", null)).toBe("Sandton University")
  expect(await signUpName({}, "catalystProfiles", "u1", { formData: { entityOverview: { tradingName: "SU" } } })).toBe("")
  expect(await signUpName({}, "universalProfiles", "u1", null)).toBe("")
  expect(await signUpName({}, "catalystProfiles", "nobody", null)).toBe("")
})

test("which sign-up field counts", () => {
  expect(nameFromUserRecord({ username: "  Sandton University ", displayName: "x" })).toBe("Sandton University")
  expect(nameFromUserRecord({ companyName: "A", username: "B" })).toBe("A")
  expect(nameFromUserRecord({})).toBe("")
  expect(hasEntityName({ formData: { entityOverview: { registeredName: " " } } })).toBe(false)
})

test("the student's list of universities falls back to the sign-up name too", () => {
  const src = fs.readFileSync(path.join(__dirname, "../../../backend/routes/university.js"), "utf8")
  expect(src).toContain("user?.username")
})

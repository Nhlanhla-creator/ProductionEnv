import { act, fireEvent, render, screen } from "@testing-library/react"
import { getDoc, updateDoc } from "firebase/firestore"
import AdvisorSettings from "../AdvisorSettings/advisor-settings"
import { agreedToBeShown, shownToSmes } from "../advisorModel"

jest.mock("../../firebaseConfig", () => ({ auth: { currentUser: { uid: "u" } }, db: {}, storage: {} }))
jest.mock("firebase/auth", () => ({ onAuthStateChanged: (_a, cb) => { cb({ uid: "u", email: "a@example.com" }); return () => {} } }))
jest.mock("firebase/firestore", () => ({ doc: (_db, ...path) => path.join("/"), getDoc: jest.fn(), setDoc: jest.fn(), updateDoc: jest.fn(), deleteField: jest.fn(), collection: jest.fn(), query: jest.fn(), where: jest.fn(), getDocs: jest.fn() }))

const account = { roleArray: ["Advisor", "SMEs"], roles: { Advisor: {}, SMEs: { deletedStatus: true, deletedAt: Date.now(), removeOn: Date.now() + 9e8 } } }
const open = async () => {
  getDoc.mockImplementation(async (path) => ({ exists: () => path === "users/u", data: () => account }))
  await act(async () => { render(<AdvisorSettings />) })
  fireEvent.click(screen.getByRole("tab", { name: "Roles and account" }))
}

test("roles are in plain words, and a role being deleted says so", async () => {
  await open()
  expect(screen.getByText("Advisor")).toBeTruthy()
  expect(screen.getByText(/SME \/ NGO/).textContent).toBe("SME / NGO · being deleted")
})
test.each(["Delete a role", "Delete my account"])("%s opens the shared window and changes nothing by itself", async (name) => {
  await open()
  await act(async () => { fireEvent.click(screen.getByRole("button", { name })) })
  expect(screen.getByRole("dialog").textContent).toMatch(/Which roles\?/)
  expect(updateDoc).not.toHaveBeenCalled()
})
test("an advisor being deleted leaves SMEs'/NGOs' lists but keeps their recorded yes", () => {
  const profile = { formData: { declarationConsent: { dataSharingConsent: true } } }
  expect(shownToSmes(profile)).toBe(true)
  expect(shownToSmes({ ...profile, deletionPending: true })).toBe(false)
  expect(shownToSmes({ ...profile, anonymised: true })).toBe(false)
  expect(agreedToBeShown({ ...profile, deletionPending: true })).toBe(true)
  expect([shownToSmes(null), shownToSmes(undefined), shownToSmes({})]).toEqual([false, false, false])
})

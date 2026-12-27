import { fireEvent, render, screen, within } from "@testing-library/react"
import { getDoc, updateDoc } from "firebase/firestore"
import Header from "../Header"

jest.mock("../../../../firebaseConfig", () => ({ auth: { currentUser: { uid: "u" } }, db: {}, storage: {} }))
jest.mock("firebase/auth", () => ({ onAuthStateChanged: (_a, cb) => { cb({ uid: "u", email: "a@example.com" }); return () => {} } }))
jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true })
jest.mock("firebase/storage", () => ({}))
jest.mock("firebase/firestore", () => ({ doc: (_db, ...path) => path.join("/"), getDoc: jest.fn(), getDocs: jest.fn(), updateDoc: jest.fn(), setDoc: jest.fn(), deleteField: jest.fn(), deleteDoc: jest.fn(), writeBatch: jest.fn(), collection: jest.fn(), query: jest.fn(), where: jest.fn(), orderBy: jest.fn(), limit: () => {}, onSnapshot: () => () => {} }))
jest.mock("../../../../hooks/useHeaderProfile", () => ({ useHeaderProfile: () => ({ user: { uid: "u" }, userName: "Melanie", profileLogo: null, profileData: {} }) }))
const mockRoles = { availableRoles: ["Advisors", "Associator", "SMSEs", "Admin"], selectedRole: "Advisors", addRole: jest.fn(), switchRole: jest.fn() }
jest.mock("../../../../hooks/useRoles", () => ({ useRoles: () => mockRoles }))
jest.mock("../../../../Feedback", () => () => null)
jest.mock("../../../../main_pages/BookSession", () => () => null)

const saved = { roleArray: ["Advisor", "BusinessAssociation", "SMEs", "Admin"], roles: { Advisor: {}, BusinessAssociation: {}, SMEs: {} } }

beforeEach(() => {
  jest.clearAllMocks()
  getDoc.mockResolvedValue({ exists: () => true, data: () => saved })
})
const openMenu = () => {
  const { container } = render(<Header user={{ uid: "u" }} userName="Melanie" portalName="Advisor Portal" />)
  fireEvent.click(container.querySelector(".profileButton"))
}

test("the ✕ opens the shared window with only that role ticked, and changes nothing by itself", async () => {
  openMenu()
  fireEvent.click(screen.getByRole("button", { name: "Delete the Association role" }))
  const box = within(await screen.findByRole("dialog"))
  expect((await box.findByRole("checkbox", { name: "Association" })).checked).toBe(true)
  expect(box.getByRole("checkbox", { name: "Advisor" }).checked).toBe(false)
  expect(box.getByRole("checkbox", { name: "SME / NGO" }).checked).toBe(false)
  expect(box.getByRole("button", { name: "Delete 1 role" })).toBeTruthy()
  expect(updateDoc).not.toHaveBeenCalled()
  fireEvent.click(box.getByRole("button", { name: "Cancel" }))
  expect(screen.queryByRole("dialog")).toBeNull()
  expect(updateDoc).not.toHaveBeenCalled()
})
test("no ✕ beside the role in use, or beside Admin", () => {
  openMenu()
  expect(screen.getAllByRole("button", { name: /^Delete the .* role$/ }).map((b) => b.getAttribute("aria-label"))).toEqual(["Delete the Association role", "Delete the SME/NGO role"])
})

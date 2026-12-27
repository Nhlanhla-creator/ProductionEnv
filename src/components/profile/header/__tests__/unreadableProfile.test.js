import { render, screen, fireEvent } from "@testing-library/react"
import AssociateHeader from "../../../../associator/AssociateHeader/header"
import { headerProfiles } from "../../../../config/headerConfig"

const mockDenied = Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" })
const mockRead = jest.fn()
jest.mock("../../../../firebaseConfig", () => ({ auth: { currentUser: { uid: "u" } }, db: {}, storage: {} }))
jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true })
jest.mock("firebase/auth", () => ({ onAuthStateChanged: (_a, cb) => { cb({ uid: "u", email: "a@example.com" }); return () => {} } }))
jest.mock("firebase/storage", () => ({}))
jest.mock("firebase/firestore", () => ({
  doc: (_db, ...path) => path.join("/"), collection: (_db, n) => n, query: (n) => n, where: () => {}, orderBy: () => {}, limit: () => {},
  getDoc: async () => ({ exists: () => false }), getDocs: async () => ({ docs: [] }), updateDoc: () => {}, setDoc: () => {}, deleteField: () => {}, deleteDoc: () => {}, writeBatch: () => {},
  onSnapshot: (target, ok, bad) => {
    mockRead(target)
    if (target === "users/u") ok({ exists: () => true, data: () => ({ roleArray: ["Advisor", "Associator"], currentRole: "Associator" }) })
    else if (typeof target === "string" && target.includes("/")) bad(mockDenied)
    return () => {}
  },
}))
jest.mock("../../../../Feedback", () => () => null)
jest.mock("../../../../main_pages/BookSession", () => () => null)
jest.mock("../../../../Notifications", () => () => null)

test("a profile the database refuses to read doesn't blank the page: the member can still switch profile", () => {
  jest.spyOn(console, "error").mockImplementation(() => {})
  const { container } = render(<AssociateHeader />)
  fireEvent.click(container.querySelector(".profileButton"))
  expect(screen.getByRole("button", { name: "Advisors" }).disabled).toBe(false)
  expect(container.querySelector("[aria-current='true']").textContent).toBe("Association")
})
test("the Association header reads the record associations save to", () => {
  expect(headerProfiles.associator.collection).toBe("universalProfiles")
  jest.spyOn(console, "error").mockImplementation(() => {})
  render(<AssociateHeader />)
  expect(mockRead).toHaveBeenCalledWith("universalProfiles/u")
  expect(mockRead).not.toHaveBeenCalledWith("associatorProfiles/u")
})

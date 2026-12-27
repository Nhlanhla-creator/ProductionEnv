import React from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import { getDoc } from "firebase/firestore"
import SupplierDetailsModal from "../SupplierDetailsModal"
import CustomerDetailsModal from "../../MyCustomerMatches/CustomerDetailsModal"

jest.mock("../../../firebaseConfig", () => ({ db: {}, auth: {} }))
jest.mock("firebase/firestore", () => ({ ...jest.requireActual("firebase/firestore"), doc: (...a) => a.slice(1).join("/"), getDoc: jest.fn() }))

const summary = { id: "u", entityOverview: { registeredName: "Test Mine" }, financialOverview: { turnoverBand: { label: "R5m to R10m", min: 5e6, max: 1e7 } }, ownershipManagement: { totals: { blackOwnership: 60, womenOwnership: 30, youthOwnership: 0, disabilityOwnership: 0 } }, documentsOnFile: ["B-BBEE Certificate"] }
const full = { entityOverview: { registrationNumber: "2020/1" }, contactDetails: { email: "a@test.co.za" }, financialOverview: { incomeTurnoverCurrent: "7654321" }, legalCompliance: { taxNumber: "TAX-1" }, ownershipManagement: { shareholders: [{ name: "Person One", race: "Black" }] } }
const open = (name) => fireEvent.click(screen.getByRole("button", { name }))
beforeEach(() => { getDoc.mockReset(); getDoc.mockResolvedValue({ exists: () => true, data: () => full }) })

describe.each([["supplier", SupplierDetailsModal], ["customer", CustomerDetailsModal]])("%s details", (prop, Modal) => {
  test("before they are dealing: the band, no contact details, and the full profile is never read", () => {
    render(<Modal {...{ [prop]: summary }} isOpen onClose={() => {}} />)
    expect(screen.getByText("R5m to R10m")).toBeTruthy()
    open(/Contact/); expect(screen.getByText(/reach them through BIG Messages/)).toBeTruthy()
    open(/Ownership/); expect(screen.getByText("60.0%")).toBeTruthy()
    expect(getDoc).not.toHaveBeenCalled()
  })
  test("once they are: contact details and the figure, but never tax numbers or shareholders", async () => {
    render(<Modal {...{ [prop]: summary }} dealing isOpen onClose={() => {}} />)
    expect(await screen.findByText(/7.654.321/)).toBeTruthy()
    open(/Contact/); expect(screen.getByText("a@test.co.za")).toBeTruthy()
    open(/Compliance/); expect(screen.queryByText(/Tax Number|TAX-1/)).toBeNull()
    open(/Ownership/); expect(screen.queryByText("Person One")).toBeNull()
  })
  test("a refused profile falls back to the summary", async () => {
    getDoc.mockRejectedValue(new Error("permission-denied"))
    render(<Modal {...{ [prop]: summary }} dealing isOpen onClose={() => {}} />)
    open(/Contact/); expect(await screen.findByText(/aren't available right now/)).toBeTruthy()
  })
})

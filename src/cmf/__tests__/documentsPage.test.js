/** The CMF's My Documents: every file findable, names readable, and a refused file never replaces a good one. */
import React from "react"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { CMF_DOCUMENTS, filesOf, statusOf, tabsFor, withFile } from "../CMFDocuments/documentList"

const mockSet = jest.fn(async () => {}), mockUpload = jest.fn(async () => {}), mockCheck = jest.fn()
const mockProfile = { formData: { business: { registeredName: "GrowthBridge" }, documents: { idVerification: ["https://x/o/cmfProfile%2Fabc%2F0?alt=media&token=secret"] } }, documents: { proofOfAddress: [{ name: "address.pdf", url: "https://x/a", validationStatus: "verified" }] } }
jest.mock("../../firebaseConfig", () => ({ auth: { currentUser: { uid: "u" } }, db: {}, storage: {} }))
jest.mock("firebase/auth", () => ({ onAuthStateChanged: (a, cb) => { cb({ uid: "u" }); return () => {} } }))
jest.mock("firebase/firestore", () => ({ doc: (d, ...p) => p.join("/"), getDoc: async () => ({ exists: () => false }), setDoc: (...a) => mockSet(...a), onSnapshot: (p, cb) => { cb({ exists: () => true, data: () => mockProfile }); return () => {} } }))
jest.mock("firebase/storage", () => ({ ref: (s, p) => p, uploadBytes: (...a) => mockUpload(...a), getDownloadURL: async () => "https://x/new" }))
jest.mock("firebase/functions", () => ({ getFunctions: () => ({}), httpsCallable: () => (...a) => mockCheck(...a) }))
const CMFDocuments = require("../CMFDocuments/CMFDocuments").default

const sendAddress = async () => {
  const file = new File(["x"], "dummy.pdf", { type: "application/pdf" })
  await act(async () => { fireEvent.change(screen.getByLabelText("Replace: Proof of Business Address"), { target: { files: [file] } }) })
}
beforeEach(() => { mockSet.mockClear(); mockUpload.mockClear(); mockCheck.mockReset() })

test("each document is listed once", () => {
  const all = CMF_DOCUMENTS.map((d) => d.label)
  expect(new Set(all).size).toBe(all.length)
  const shown = (p) => tabsFor(p).flatMap((t) => t.cats.flatMap(([, d]) => d.map(([l]) => l)))
  expect(shown({})).not.toContain("Company Logo")
  expect(shown({ formData: { documents: { logo: ["https://x/logo"] } } })).toContain("Company Logo")
})

test("files the profile form saved still show, by name and never by address", () => {
  const [f] = filesOf(mockProfile, "Identity Verification of Account Holder")
  expect(f.name).toBe("Identity Verification of Account Holder")
  expect(statusOf(mockProfile, "Identity Verification of Account Holder")).toBe("checking")
  expect(statusOf(mockProfile, "Proof of Business Address")).toBe("verified")
  expect(statusOf(mockProfile, "Tax Compliance Evidence")).toBe("missing")
  expect(filesOf({ documents: { proofOfAddress: [{ name: "", url: "" }] } }, "Proof of Business Address")).toEqual([])
})

test("one document is replaced; a list grows, or changes in one place", () => {
  expect(withFile(["a"], "b", { multiple: false })).toEqual(["b"])
  expect(withFile(["a"], "b", { multiple: true })).toEqual(["a", "b"])
  expect(withFile(["a", "c"], "b", { multiple: true, index: 0 })).toEqual(["b", "c"])
})

test("a refused file changes nothing and says the earlier one stays", async () => {
  mockCheck.mockResolvedValue({ data: { validationResult: { isValid: false, status: "wrong_type", message: "Please upload a Proof of Business Address document" } } })
  render(<CMFDocuments />); await sendAddress()
  await waitFor(() => screen.getByText(/Your earlier file is still in place/))
  expect(mockUpload).not.toHaveBeenCalled(); expect(mockSet).not.toHaveBeenCalled()
})

test("a failed check says so plainly and changes nothing", async () => {
  mockCheck.mockRejectedValue(Object.assign(new Error("INTERNAL"), { code: "functions/internal" }))
  render(<CMFDocuments />); await sendAddress()
  await waitFor(() => screen.getByText(/Nothing was changed/))
  expect(mockSet).not.toHaveBeenCalled()
})

test("an accepted file is saved for that document only", async () => {
  mockCheck.mockResolvedValue({ data: { validationResult: { isValid: true, status: "verified", message: "Document verified" } } })
  render(<CMFDocuments />); await sendAddress()
  await waitFor(() => expect(mockSet).toHaveBeenCalled())
  expect(mockCheck.mock.calls[0][0]).toMatchObject({ documentLabel: "Proof of Business Address", registeredName: "GrowthBridge" })
  expect(mockSet.mock.calls[0][0]).toBe("cmfProfiles/u_cmf")
  expect(Object.keys(mockSet.mock.calls[0][1].documents)).toEqual(["proofOfAddress"])
})

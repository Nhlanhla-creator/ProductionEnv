import { deleteObject, getDownloadURL, uploadBytes } from "firebase/storage"
import { getDoc, setDoc } from "firebase/firestore"
import { mergePrivate, splitPrivate } from "../advisorModel"
import { movePrivateOff, moveFilesPrivate } from "../advisorPrivate"

jest.mock("../../firebaseConfig", () => ({ db: {}, storage: {} }))
jest.mock("firebase/firestore", () => ({
  doc: (db, ...path) => path.join("/"),
  getDoc: jest.fn(),
  setDoc: jest.fn(() => Promise.resolve()),
  deleteField: () => "__DELETE__",
  serverTimestamp: () => "now",
}))
jest.mock("firebase/storage", () => ({
  ref: (s, path) => path,
  uploadBytes: jest.fn(() => Promise.resolve()),
  getDownloadURL: jest.fn(),
  deleteObject: jest.fn(() => Promise.resolve()),
}))

const PROFILE = "advisorProfiles/u1"
const VERIFICATION = "advisorProfiles/u1/private/verification"
const CONTACT = "advisorProfiles/u1/private/contact"
const OLD = "https://firebasestorage.googleapis.com/v0/b/x/o/advisorProfile%2Fu1%2FrequiredDocuments%2FidPassport%2F0?alt=media&token=t"
const NEW = "https://firebasestorage.googleapis.com/v0/b/x/o/privateDocuments%2Fu1%2FadvisorDocs%2Fid?alt=media&token=n"
let stored
const writes = (path) => setDoc.mock.calls.filter(([p]) => p === path).map(([, d]) => d)

beforeEach(() => {
  stored = {}
  setDoc.mockReset().mockResolvedValue()
  getDoc.mockReset().mockImplementation((p) => Promise.resolve({ exists: () => !!stored[p], data: () => stored[p] }))
  uploadBytes.mockReset().mockResolvedValue()
  getDownloadURL.mockReset().mockResolvedValue(NEW)
  deleteObject.mockReset().mockResolvedValue()
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, blob: () => Promise.resolve({ type: "application/pdf" }) }))
})

const form = {
  contactDetails: { name: "Ann", surname: "Demo", country: "South Africa", email: "a@example.com", mobile: "000", linkedinProfile: "in/x" },
  requiredDocuments: { idPassport: [OLD] },
  personalProfessionalOverview: { briefBio: "Hi" },
}

test("the open half of the profile has no phone, email, LinkedIn or document links", () => {
  const { open, contact, documents } = splitPrivate(form)
  expect(open.contactDetails).toEqual({ name: "Ann", surname: "Demo", country: "South Africa" })
  expect(open.requiredDocuments).toBeUndefined()
  expect(JSON.stringify(open)).not.toMatch(/example\.com|firebasestorage|in\/x/)
  expect(contact).toEqual({ email: "a@example.com", mobile: "000", linkedinProfile: "in/x" })
  expect(documents).toEqual({ idPassport: [OLD] })
  expect(form.contactDetails.email).toBe("a@example.com")
})

test("splitting and merging gives the advisor the same form back", () => {
  const { open, contact, documents } = splitPrivate(form)
  expect(mergePrivate({ formData: open }, { documents }, contact).formData).toEqual(form)
})

test("old details are copied to the private records before they leave the profile", async () => {
  expect(await movePrivateOff("u1", { formData: form })).toBe(true)
  expect(writes(VERIFICATION)[0].documents).toEqual({ idPassport: [OLD] })
  expect(writes(CONTACT)[0]).toMatchObject({ email: "a@example.com", mobile: "000" })
  expect(writes(PROFILE)).toEqual([{ formData: { contactDetails: { email: "__DELETE__", mobile: "__DELETE__", linkedinProfile: "__DELETE__" }, requiredDocuments: "__DELETE__" } }])
  expect(setDoc.mock.calls[setDoc.mock.calls.length - 1][0]).toBe(PROFILE)
})

test("private values already there win, and a failed copy leaves the profile alone", async () => {
  stored[CONTACT] = { email: "new@example.com", mobile: "1", linkedinProfile: "in/y" }
  await movePrivateOff("u1", { formData: form })
  expect(writes(CONTACT)).toEqual([])
  setDoc.mockReset().mockRejectedValue(new Error("denied"))
  await expect(movePrivateOff("u1", { formData: form })).rejects.toThrow("denied")
  expect(writes(PROFILE)).toEqual([])
})

test("nothing private on the profile means nothing is written", async () => {
  expect(await movePrivateOff("u1", { formData: { contactDetails: { name: "Ann" } } })).toBe(false)
  expect(setDoc).not.toHaveBeenCalled()
})

test("old files move to the private folder, keep their AI result, and the old copy goes", async () => {
  stored[VERIFICATION] = { documents: { idPassport: [OLD] }, aiChecks: { idPassport: { passed: true, fileUrl: OLD } } }
  expect(await moveFilesPrivate("u1")).toBe(1)
  expect(uploadBytes.mock.calls[0][0]).toMatch(/^privateDocuments\/u1\/advisorDocs\/idPassport_.*\.pdf$/)
  expect(writes(VERIFICATION)[0]).toMatchObject({ documents: { idPassport: [NEW] }, aiChecks: { idPassport: { fileUrl: NEW } } })
  expect(deleteObject).toHaveBeenCalledWith(OLD)
})

test("a file that can't be read keeps its link; an old copy that can't be deleted is listed", async () => {
  stored[VERIFICATION] = { documents: { idPassport: [OLD] } }
  global.fetch = jest.fn(() => Promise.reject(new Error("blocked")))
  expect(await moveFilesPrivate("u1")).toBe(0)
  expect(setDoc).not.toHaveBeenCalled()
  expect(deleteObject).not.toHaveBeenCalled()
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, blob: () => Promise.resolve({ type: "image/png" }) }))
  deleteObject.mockRejectedValue({ code: "storage/unauthorized" })
  await moveFilesPrivate("u1")
  expect(writes(VERIFICATION).pop().oldFiles).toEqual([OLD])
})

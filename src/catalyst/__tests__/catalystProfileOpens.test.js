/** A catalyst's My Profile opens, submitted or not, whatever shape its older answers were saved in. */
import React from "react"
import { render, waitFor } from "@testing-library/react"
let mockProfile, mockUser
jest.mock("../../firebaseConfig", () => ({ auth: {}, db: {}, storage: {} }))
jest.mock("firebase/auth", () => ({ getAuth: () => ({}), onAuthStateChanged: (a, cb) => { cb({ uid: "u", email: "a@b.c" }); return () => {} } }))
jest.mock("firebase/storage", () => ({ getStorage: () => ({}), ref: jest.fn(), uploadBytes: jest.fn(), getDownloadURL: jest.fn(), deleteObject: jest.fn() }))
jest.mock("firebase/firestore", () => ({ getFirestore: () => ({}), doc: (d, c) => c, setDoc: jest.fn(), getDocs: async () => ({ docs: [] }), collection: jest.fn(), query: jest.fn(), where: jest.fn(),
  getDoc: async (c) => ({ exists: () => true, data: () => (c === "users" ? mockUser : mockProfile) }) }))
const P = require("../CatalystUniversalProfile/catalyst-universal-profile").default
const base = { objectives: { catalystActivities: ["acceleration"], platformObjectives: ["find_businesses"] }, entityOverview: { registeredName: "I", industrySector: "x" }, contactDetails: {}, programBriefMatchingPreference: { programName: "P", sectorFocus: ["a"], supportFocus: ["b"], geographicFocus: ["c"] }, applicationBrief: {}, documentUpload: { standardNda: { url: "u" } }, declarationConsent: { accuracy: true } }
const cases = {
  plain: { formData: base }, kinds: { catalystTypes: ["accelerator"], formData: base }, noObjectives: { formData: { ...base, objectives: null } },
  sectorArray: { formData: { ...base, entityOverview: { registeredName: "I", industrySector: ["ict", "agri"] } } },
  legalArray: { formData: { ...base, entityOverview: { registeredName: "I", legalEntityType: ["x"] } } },
  sizeNumber: { formData: { ...base, entityOverview: { companySize: 12 } } },
  newProfile: {},
  briefObjects: { formData: { ...base, programBriefMatchingPreference: { sectorFocus: [{ value: "a", label: "A" }] } } },
}
for (const [n, p] of Object.entries(cases)) for (const done of [true, false])
  test(`${n} ${done ? "summary" : "form"}`, async () => {
    mockUser = {}; mockProfile = { ...p, profileSubmitted: done, completedSections: {} }
    const { container } = render(<P />)
    await waitFor(() => expect(container.textContent).not.toMatch(/^Loading/)); await new Promise((r) => setTimeout(r, 50))
    expect(container.textContent.length).toBeGreaterThan(50)
  })

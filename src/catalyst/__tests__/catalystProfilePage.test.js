import React from "react"
// Catalyst My Profile draws for a new, empty, partial and submitted profile (28 Dec 2026).
import { render, screen } from "@testing-library/react"
let mockDoc = null
jest.mock("react-router-dom", () => ({ __esModule: true, Link: ({ children }) => <a>{children}</a>, useNavigate: () => () => {}, useLocation: () => ({ pathname: "/" }) }), { virtual: true })
jest.mock("../../firebaseConfig", () => ({ auth: {}, db: {}, storage: {} }))
jest.mock("firebase/auth", () => ({ onAuthStateChanged: (a, cb) => { setTimeout(() => cb({ uid: "u1", email: "x@y" }), 0); return () => {} } }))
jest.mock("firebase/storage", () => ({ ref: jest.fn(), uploadBytes: jest.fn(), getDownloadURL: jest.fn() }))
jest.mock("firebase/firestore", () => ({ doc: jest.fn(), setDoc: jest.fn(), getDoc: async () => mockDoc, updateDoc: jest.fn(), collection: jest.fn(), query: jest.fn(), where: jest.fn(), getDocs: async () => ({ docs: [] }), onSnapshot: () => () => {} }))
jest.mock("../CatalystKindsPrompt", () => ({ __esModule: true, default: () => null, loadKindsState: async () => ({ saved: ["university"], userGoals: { roleObjectives: ["place-students"], primaryObjective: "place-students" } }) }))
const P = require("../CatalystUniversalProfile/catalyst-universal-profile").default
const cases = {
  none: { exists: () => false },
  empty: { exists: () => true, data: () => ({ catalystTypes: ["university"] }) },
  submitted: { exists: () => true, data: () => ({ catalystTypes: ["university"], formData: {}, profileSubmitted: true }) },
  partial: { exists: () => true, data: () => ({ catalystTypes: ["university"], formData: { objectives: {}, entityOverview: {} } }) },
}
// #235 left My Profile blank for every catalyst (blankProfile was never defined). Each case must draw the page.
Object.entries(cases).forEach(([n, d]) => test(`My Profile opens: ${n}`, async () => {
  mockDoc = d
  render(<P />)
  expect(await screen.findByText(n === "submitted" ? "Catalyst Profile Summary" : "My Catalyst Profile", {}, { timeout: 3000 })).toBeTruthy()
}))

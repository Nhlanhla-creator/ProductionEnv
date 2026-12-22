import { act, render } from "@testing-library/react"
import { signOut } from "firebase/auth"
import { useAuth } from "../useAuth"

jest.mock("../../../firebaseConfig", () => ({ auth: {} }))
jest.mock("firebase/auth", () => ({
  onAuthStateChanged: jest.fn((_a, cb) => { cb({ uid: "u1" }); return () => {} }),
  signOut: jest.fn(() => Promise.resolve()), signInAnonymously: jest.fn(),
}))

const MIN = 60000
let state
const Probe = () => { state = useAuth(); return null }
const pass = (minutes) => act(() => { jest.advanceTimersByTime(minutes * MIN) })
const otherTabIsUsed = () => localStorage.setItem("big:last-activity", String(Date.now()))

beforeEach(() => {
  jest.useFakeTimers(); localStorage.clear(); signOut.mockClear()
  const { onAuthStateChanged } = require("firebase/auth")
  onAuthStateChanged.mockImplementation((_a, cb) => { cb({ uid: "u1" }); return () => {} })
  signOut.mockImplementation(() => Promise.resolve())
})
afterEach(() => jest.useRealTimers())

test("signs out after 30 minutes when no tab is used, with a warning first", () => {
  render(<Probe />)
  pass(29)
  expect(state.showIdleModal).toBe(true)
  expect(signOut).not.toHaveBeenCalled()
  pass(1.1)
  expect(signOut).toHaveBeenCalledTimes(1)
})
test("a tab left alone doesn't sign you out while another is used", () => {
  render(<Probe />)
  for (let i = 0; i < 6; i += 1) { pass(10); otherTabIsUsed() }
  expect(signOut).not.toHaveBeenCalled()
  expect(state.showIdleModal).toBe(false)
  pass(30.1)
  expect(signOut).toHaveBeenCalledTimes(1)
})
test("the warning closes when another tab is used", () => {
  render(<Probe />)
  pass(29)
  expect(state.showIdleModal).toBe(true)
  otherTabIsUsed()
  pass(0.05)
  expect(state.showIdleModal).toBe(false)
  pass(5)
  expect(signOut).not.toHaveBeenCalled()
})

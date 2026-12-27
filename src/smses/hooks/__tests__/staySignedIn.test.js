import { act, render } from "@testing-library/react"
import { onAuthStateChanged, signOut } from "firebase/auth"
import { resetPageCheck, useAuth } from "../useAuth"
import { LONG_MS, ensureSession, idleLimit, isBigAdmin, rememberSignIn, sessionEnded } from "../staySignedIn"

jest.mock("../../../firebaseConfig", () => ({ auth: {} }))
jest.mock("firebase/auth", () => ({ onAuthStateChanged: jest.fn(), signOut: jest.fn(), signInAnonymously: jest.fn() }))

const MIN = 60000, DAY = 24 * 60 * MIN
const closeBrowser = () => { document.cookie = "big_session=; Max-Age=0; path=/" }
const used = (ago) => localStorage.setItem("big:last-activity", String(Date.now() - ago))
const session = () => JSON.parse(localStorage.getItem("big:session"))
let listeners, states
const answer = (u) => act(() => { [...listeners].forEach((cb) => cb(u)) })
const Probe = ({ n }) => { states[n] = useAuth(); return null }
const openPage = () => { resetPageCheck(); listeners = []; states = []; return render(<><Probe n={0} /><Probe n={1} /></>) }

beforeEach(() => {
  jest.useFakeTimers(); localStorage.clear(); closeBrowser()
  onAuthStateChanged.mockImplementation((_a, cb) => { listeners.push(cb); return () => {} })
  signOut.mockReset().mockResolvedValue()
})
afterEach(() => jest.useRealTimers())

test("not ticked: 30 minutes, and it ends with the browser", () => {
  rememberSignIn("u", false, {})
  used(5 * MIN)
  expect(idleLimit()).toBe(30 * MIN)
  expect(sessionEnded("u")).toBe(false) // a new tab, or a refresh
  closeBrowser()
  expect(sessionEnded("u")).toBe(true)
})
test("ticked: closing the browser is fine, 14 days without use is not", () => {
  rememberSignIn("u", true, { role: "SMEs" })
  closeBrowser(); used(13 * DAY)
  expect(sessionEnded("u")).toBe(false)
  used(14 * DAY)
  expect(sessionEnded("u")).toBe(true)
})
test("ticking does nothing for a BIG admin, however the role is stored", () => {
  ;[{ role: "Advisor,Admin" }, { roleArray: ["admin"] }, { roles: { Admin: {} } }, { roles: ["Admin"] }, { currentRole: "admin" }].forEach((a) => {
    expect(isBigAdmin(a)).toBe(true)
    rememberSignIn("u", true, a)
    expect(idleLimit()).toBe(30 * MIN)
  })
  expect(isBigAdmin({ role: "SMEs,Advisor" })).toBe(false)
  expect(isBigAdmin(undefined)).toBe(false)
})
test("with cookies blocked, a refresh doesn't sign people out", () => {
  const spy = jest.spyOn(document, "cookie", "get").mockReturnValue("")
  rememberSignIn("u", false, {}); used(MIN)
  expect(sessionEnded("u")).toBe(false)
  spy.mockRestore()
})
test("another tab doesn't undo the choice, and the next person doesn't inherit it", () => {
  rememberSignIn("u", true, {})
  ensureSession("u")
  expect(idleLimit()).toBe(LONG_MS)
  ensureSession("someone-else")
  expect(idleLimit()).toBe(30 * MIN)
})
test("a session that ended while closed is signed out and never shown as signed in", async () => {
  rememberSignIn("u", false, {}); closeBrowser()
  openPage()
  answer({ uid: "u" })
  expect(signOut).toHaveBeenCalledTimes(1)
  states.forEach((s) => expect(s).toMatchObject({ user: null, loading: true }))
  answer(null)
  states.forEach((s) => expect(s).toMatchObject({ user: null, loading: false }))
  answer({ uid: "u" }) // signs in again
  states.forEach((s) => expect(s.user).toEqual({ uid: "u" }))
  expect(signOut).toHaveBeenCalledTimes(1)
})
test("people signed in before this change stay signed in", () => {
  openPage(); answer({ uid: "u" })
  expect(signOut).not.toHaveBeenCalled()
  expect(session()).toMatchObject({ uid: "u", keep: false, cookie: true })
})
test("ticked just after signing in: no sign-out at 30 minutes; signing out clears it", () => {
  openPage(); answer(null); answer({ uid: "u" })
  rememberSignIn("u", true, {})
  act(() => { jest.advanceTimersByTime(3 * 60 * MIN) })
  expect(signOut).not.toHaveBeenCalled()
  expect(states[0].showIdleModal).toBe(false)
  answer(null)
  expect(session()).toBe(null)
})

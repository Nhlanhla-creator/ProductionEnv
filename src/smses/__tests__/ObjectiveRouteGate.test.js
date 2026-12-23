import React from "react"
import { createRoot } from "react-dom/client"
import { act } from "react"
import ObjectiveRouteGate from "../ObjectiveRouteGate"

let mockPath = "/requests/funding"
let mockView = {}
let mockNgo = {}
jest.mock("react-router-dom", () => ({ useLocation: () => ({ pathname: mockPath }) }), { virtual: true })
jest.mock("../../hooks/useSmeObjectiveView", () => ({ useSmeObjectiveView: () => mockView }))
jest.mock("../SMEAccess", () => ({ useSmeAccess: () => ({ isCompanyMember: false, loading: false, error: null }) }))
jest.mock("../ngo/useNgoAccount", () => ({ useNgoAccount: () => mockNgo }))

global.IS_REACT_ACT_ENVIRONMENT = true
const show = () => {
  const el = document.createElement("div")
  act(() => { createRoot(el).render(<ObjectiveRouteGate><p>The page</p></ObjectiveRouteGate>) })
  return el.textContent
}

beforeEach(() => {
  sessionStorage.clear()
  mockView = { primaryObjective: "readiness", showEverything: false, setShowEverything: () => {}, loading: false }
  mockNgo = { loading: false, isNgo: false }
})

test.each(["/requests/funding", "/requests/advisors", "/requests/interns", "/requests/products-services", "/opportunities/funding"])(
  "an NGO focused on credibility can open %s", (path) => {
    mockPath = path
    mockNgo = { loading: false, isNgo: true }
    expect(show()).toBe("The page")
  })

test("an SME focused on credibility still sees the message", () => {
  mockPath = "/requests/funding"
  expect(show()).toContain("outside your credibility view")
})

test("the message never flashes while the organisation type is being read", () => {
  mockPath = "/requests/funding"
  mockNgo = { loading: true, isNgo: false }
  expect(show()).toContain("Loading")
})

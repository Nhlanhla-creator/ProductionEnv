// Kinds of catalyst (product owner, 27 Dec 2026): sign-up asks the kind, and goals follow it.
import fs from "fs"
import path from "path"
import React from "react"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { CATALYST_KINDS, goalsForKinds, keepGoalsFor, kindsOf, guessKinds, toggleKind, cleanKinds, goalsOf } from "../catalystKinds"

const mockSaved = []
let mockUser = {}
let mockProfile = null
jest.mock("../../firebaseConfig", () => ({ auth: {}, db: {} }))
jest.mock("firebase/auth", () => ({ onAuthStateChanged: (a, fn) => { fn({ uid: "cat1" }); return () => {} } }))
jest.mock("firebase/firestore", () => ({
  doc: (db, name, id) => ({ name, id }),
  getDoc: async (ref) => {
    const data = ref.name === "users" ? mockUser : mockProfile
    return { exists: () => !!data, data: () => data }
  },
  setDoc: async (ref, data, opts) => { mockSaved.push({ ref, data, opts }) },
}))
const CatalystKindsPrompt = require("../CatalystKindsPrompt").default

const ids = (goals) => goals.map((g) => g.id)

test("five kinds, the fifth for agencies and NGOs that run programmes", () => {
  expect(CATALYST_KINDS.map((k) => k.id)).toEqual(["university", "incubator", "accelerator", "esd", "other"])
})

test("no kind picked: no goals", () => {
  expect(goalsForKinds([])).toEqual([])
})

test("a university gets the student goals, not cohort recruitment", () => {
  const g = ids(goalsForKinds(["university"]))
  expect(g).toEqual(["place-students", "run-entrepreneurship", "commercialise-research", "report-placements"])
})

test("two kinds get both sets, each shared goal once", () => {
  const g = ids(goalsForKinds(["incubator", "accelerator"]))
  expect(g).toContain("help-compliance")
  expect(g).toContain("demo-day")
  expect(g.filter((id) => id === "recruit-cohort")).toHaveLength(1)
  expect(new Set(g).size).toBe(g.length)
})

test("the goal ids catalysts already saved are still offered", () => {
  const all = ids(goalsForKinds(CATALYST_KINDS.map((k) => k.id)))
  ;["recruit-cohort", "assess-participants", "help-compliance", "deliver-support", "match-participants", "manage-providers", "report-outcomes", "sponsor-internships"]
    .forEach((id) => expect(all).toContain(id))
})

test("changing kinds drops goals that are no longer offered, and the main goal with them", () => {
  expect(keepGoalsFor(["university"], { selected: ["place-students", "demo-day"], primary: "demo-day" })).toEqual({ selected: ["place-students"], primary: "" })
  expect(keepGoalsFor(["accelerator"], { selected: ["demo-day"], primary: "demo-day" })).toEqual({ selected: ["demo-day"], primary: "demo-day" })
})

test("kinds are kept in order, once, and unknown ones are ignored", () => {
  expect(toggleKind(["esd"], "university")).toEqual(["university", "esd"])
  expect(toggleKind(["university", "esd"], "university")).toEqual(["esd"])
  expect(cleanKinds(["esd", "esd", "made-up"])).toEqual(["esd"])
})

test("saved kinds come from the profile first, then the sign-up record", () => {
  expect(kindsOf({ catalystTypes: ["university"] }, { catalystTypes: ["esd"] })).toEqual(["esd"])
  expect(kindsOf({ catalystTypes: ["university"] }, {})).toEqual(["university"])
  expect(kindsOf(null, null)).toEqual([])
})

test("an existing profile pre-fills its kinds", () => {
  expect(guessKinds({ formData: { objectives: { catalystActivities: ["acceleration", "esd"] } } })).toEqual(["accelerator", "esd"])
  expect(guessKinds({ formData: { entityOverview: { organisationType: "university_higher_ed" } } })).toEqual(["university"])
  expect(guessKinds({ formData: { entityOverview: { organisationType: "government_public" } } })).toEqual(["other"])
  expect(guessKinds(null)).toEqual([])
})

test("sign-up uses the shared list and saves the kinds", () => {
  const src = fs.readFileSync(path.join(__dirname, "../../smses/LoginRegister.js"), "utf8")
  expect(src).toContain("Catalyst: CATALYST_GOALS")
  expect(src).toContain("What kind of catalyst are you?")
  expect(src).toMatch(/catalystTypes: isCatalystRole\(primaryRole\) \? catalystKinds : \[\]/)
})

describe("the one-time question", () => {
  beforeEach(() => { mockSaved.length = 0; mockUser = {}; mockProfile = null; sessionStorage.clear() })

  test("asks a catalyst with no kinds, pre-filled, and saves on its own profile", async () => {
    mockProfile = { formData: { objectives: { catalystActivities: ["acceleration"] } } }
    render(<CatalystKindsPrompt />)
    expect(await screen.findByRole("dialog", { name: "What kind of catalyst are you?" })).toBeTruthy()
    expect(screen.getByRole("checkbox", { name: /Accelerator/ }).checked).toBe(true)
    fireEvent.click(screen.getByRole("checkbox", { name: /University or college/ }))
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(mockSaved).toHaveLength(1))
    expect(mockSaved[0].ref).toEqual({ name: "catalystProfiles", id: "cat1" })
    expect(mockSaved[0].data.catalystTypes).toEqual(["university", "accelerator"])
    expect(mockSaved[0].opts).toEqual({ merge: true })
  })

  test("doesn't ask again once kinds are saved, at sign-up or later", async () => {
    mockUser = { catalystTypes: ["esd"] }
    render(<CatalystKindsPrompt />)
    await new Promise((r) => setTimeout(r, 0))
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  test("needs at least one kind, and Not now hides it for the visit", async () => {
    render(<CatalystKindsPrompt />)
    await screen.findByRole("dialog")
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(screen.getByRole("alert").textContent).toBe("Pick at least one.")
    fireEvent.click(screen.getByRole("button", { name: "Not now" }))
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(mockSaved).toHaveLength(0)
  })
})

test("the profile's goals: saved first, then sign-up, then the old objectives", () => {
  expect(goalsOf({ objectives: { catalystGoals: ["demo-day"], primaryGoal: "demo-day" }, userData: { roleObjectives: ["recruit-cohort"] }, kinds: ["accelerator"] })).toEqual({ selected: ["demo-day"], primary: "demo-day" })
  expect(goalsOf({ objectives: {}, userData: { roleObjectives: ["recruit-cohort"], primaryObjective: "recruit-cohort" }, kinds: ["accelerator"] })).toEqual({ selected: ["recruit-cohort"], primary: "recruit-cohort" })
  expect(goalsOf({ objectives: { platformObjectives: ["find_businesses", "track_outcomes"] }, kinds: ["incubator"] }).selected).toEqual(["recruit-cohort", "report-outcomes"])
  expect(goalsOf({ objectives: { platformObjectives: ["find_businesses"] }, kinds: ["university"] }).selected).toEqual([])
})

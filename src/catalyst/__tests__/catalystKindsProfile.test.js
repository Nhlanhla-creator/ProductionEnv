// Catalyst round step 2 (28 Dec 2026): profile, menu and billing follow the kinds; universities are free.
import fs from "fs"
import path from "path"
import React from "react"
import { render, screen, fireEvent } from "@testing-library/react"
import { catalystMenuFor, isUniversity, activitiesForKinds, KIND_QUESTIONS, CATALYST_KINDS } from "../catalystKinds"

let mockKinds = null
jest.mock("react-router-dom", () => ({ __esModule: true, Link: ({ to, children, ...p }) => <a href={to} {...p}>{children}</a> }), { virtual: true })
jest.mock("../useCatalystKinds", () => ({ useCatalystKinds: () => mockKinds, announceKinds: () => {} }))
const { freeForUniversities } = require("../CatalystBillingAndPayments/FreeForUniversities")
const CatalystObjectives = require("../CatalystUniversalProfile/catalyst-objectives").default

const MENU = [{ id: "home", label: "Home" }, { id: "cohorts", label: "My Cohorts" }, { id: "billing", label: "Billing & Payments" }, { id: "settings", label: "Settings" }]
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8")

test("universities don't see Billing & Payments; others do", () => {
  expect(catalystMenuFor(["university"], MENU).map((m) => m.id)).toEqual(["home", "cohorts", "settings"])
  expect(catalystMenuFor(["university", "incubator"], MENU).map((m) => m.id)).not.toContain("billing")
  expect(catalystMenuFor(["accelerator"], MENU).map((m) => m.id)).toContain("billing")
  expect(catalystMenuFor([], MENU)).toEqual(MENU)
})

test("an ESD programme calls its cohorts My Suppliers", () => {
  expect(catalystMenuFor(["esd"], MENU).find((m) => m.id === "cohorts").label).toBe("My Suppliers")
  expect(catalystMenuFor(["esd", "accelerator"], MENU).find((m) => m.id === "cohorts").label).toBe("My Cohorts")
})

test("the old activities follow the kinds", () => {
  expect(activitiesForKinds(["incubator", "accelerator", "esd", "university"])).toEqual(["incubation", "acceleration", "esd"])
  expect(isUniversity(["esd"])).toBe(false)
})

test("every kind has its own questions", () => {
  CATALYST_KINDS.forEach((k) => expect(KIND_QUESTIONS[k.id].fields.length).toBeGreaterThan(0))
})

test("a new profile starts blank: no made-up organisation, documents or ticked declarations", () => {
  const src = read("CatalystUniversalProfile/catalyst-universal-profile.js")
  ;["Ubuntu", "Nomsa", "Catalyst Innovation Hub", "2021/456789/07", "accepted"].forEach((w) => expect(src).not.toContain(w))
  expect(src).toContain("localKey(\"catalystProfileData\", currentUser.uid)")
})

test("Entity Overview no longer asks the kinds again", () => {
  const src = read("CatalystUniversalProfile/catalyst-entity-overview.js")
  expect(src).not.toContain("CATALYST_ACTIVITIES")
  expect(src).toContain("You can change this on the Objectives step.")
})

describe("Objectives step", () => {
  test("asks the kinds and the questions for the kinds picked", () => {
    const onKindsChange = jest.fn()
    const updateData = jest.fn()
    render(<CatalystObjectives data={{ catalystGoals: [] }} updateData={updateData} kinds={["university"]} onKindsChange={onKindsChange} />)
    expect(screen.getByRole("checkbox", { name: /University or college/ }).checked).toBe(true)
    expect(screen.getByRole("heading", { name: /About your university or college/ })).toBeTruthy()
    expect(screen.queryByRole("heading", { name: /About your accelerator/ })).toBeNull()
    fireEvent.click(screen.getByRole("checkbox", { name: /Accelerator/ }))
    expect(onKindsChange).toHaveBeenCalledWith(["university", "accelerator"])
    fireEvent.change(screen.getByLabelText("Faculties or schools that place students"), { target: { value: "Engineering" } })
    expect(updateData).toHaveBeenCalledWith({ kindDetails: { university: { faculties: "Engineering" } } })
  })

  test("goals are the sign-up goals for the kinds picked, starting from what was picked at sign-up", () => {
    const updateData = jest.fn()
    render(<CatalystObjectives data={{}} updateData={updateData} kinds={["university"]} userGoals={{ roleObjectives: ["place-students", "recruit-cohort"], primaryObjective: "place-students" }} />)
    expect(screen.getByRole("checkbox", { name: /Place students in internships/ }).checked).toBe(true)
    expect(screen.queryByRole("checkbox", { name: /Recruit or onboard a new cohort/ })).toBeNull()
    expect(screen.queryByText("Find suitable SMEs/NGOs")).toBeNull()
    fireEvent.click(screen.getByRole("checkbox", { name: /Run an entrepreneurship programme/ }))
    expect(updateData).toHaveBeenCalledWith({ catalystGoals: ["place-students", "run-entrepreneurship"], primaryGoal: "place-students" })
  })

  test("removing a kind drops its goals", () => {
    const updateData = jest.fn()
    render(<CatalystObjectives data={{ catalystGoals: ["place-students", "demo-day"], primaryGoal: "demo-day" }} updateData={updateData} kinds={["university", "accelerator"]} onKindsChange={() => {}} />)
    fireEvent.click(screen.getByRole("checkbox", { name: /Accelerator/ }))
    expect(updateData).toHaveBeenCalledWith({ catalystGoals: ["place-students"], primaryGoal: "" })
  })

  test("Continue needs a kind and a goal", () => {
    render(<CatalystObjectives data={{ catalystGoals: ["report-outcomes"] }} updateData={() => {}} kinds={[]} onContinue={() => {}} />)
    expect(screen.getByRole("button", { name: /Continue to Entity Overview/ }).disabled).toBe(true)
  })
})

describe("billing pages", () => {
  const Page = freeForUniversities(() => <p>Plans and prices</p>)
  test("a university sees that BIG is free", () => {
    mockKinds = ["university"]
    render(<Page />)
    expect(screen.getByRole("heading", { name: "BIG is free for universities and colleges" })).toBeTruthy()
    expect(screen.queryByText("Plans and prices")).toBeNull()
  })
  test("other catalysts see the page as before", () => {
    mockKinds = ["accelerator"]
    render(<Page />)
    expect(screen.getByText("Plans and prices")).toBeTruthy()
  })
})

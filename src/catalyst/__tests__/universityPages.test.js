// Catalyst round step 3 (28 Dec 2026): the student's choice and the university's My Students page.
import React from "react"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"

jest.mock("../../firebaseConfig", () => ({ auth: { currentUser: { uid: "s1", getIdToken: async () => "t" }, onAuthStateChanged: (fn) => { fn({ uid: "u" }); return () => {} } }, db: {} }))
const UniversityShare = require("../../Interns/sharing/UniversityShare").default
const MyStudents = require("../MyStudents/MyStudents").default

const reply = (body, ok = true) => Promise.resolve({ ok, json: async () => body })
let calls
beforeEach(() => { calls = [] })

test("a student picks their university and ticks to share", async () => {
  global.fetch = jest.fn((url, opts = {}) => {
    calls.push([url, opts.method || "GET", opts.body])
    if (url.endsWith("/list")) return reply({ success: true, universities: [{ id: "uni1", name: "Sandton University" }] })
    if (url.endsWith("/link") && !opts.method) return reply({ success: true, link: null })
    return reply({ success: true, link: {} })
  })
  render(<UniversityShare />)
  fireEvent.change(await screen.findByLabelText("Your university on BIG"), { target: { value: "uni1" } })
  fireEvent.click(screen.getByRole("checkbox", { name: "Share my progress with Sandton University" }))
  fireEvent.click(screen.getByRole("button", { name: "Save" }))
  await screen.findByText("Saved")
  expect(calls.find((c) => c[1] === "POST")[2]).toBe(JSON.stringify({ universityId: "uni1", share: true }))
})

test("a university that isn't listed can be typed in, and nothing is shared", async () => {
  global.fetch = jest.fn((url, opts = {}) => {
    calls.push([url, opts.method || "GET", opts.body])
    if (url.endsWith("/list")) return reply({ success: true, universities: [] })
    if (url.endsWith("/link") && !opts.method) return reply({ success: true, link: null })
    return reply({ success: true, link: {} })
  })
  render(<UniversityShare />)
  fireEvent.change(await screen.findByLabelText("Your university on BIG"), { target: { value: "__other" } })
  expect(screen.queryByRole("checkbox")).toBeNull()
  fireEvent.change(screen.getByLabelText(/Your university's name/), { target: { value: "University of Mars" } })
  fireEvent.click(screen.getByRole("button", { name: "Save" }))
  await screen.findByText("Saved. BIG will ask your university to join.")
  expect(calls.find((c) => c[1] === "POST")[2]).toBe(JSON.stringify({ otherName: "University of Mars" }))
})

test("My Students shows tiles and students, and filters by tile", async () => {
  global.fetch = jest.fn(() => reply({
    success: true,
    counts: { looking: 1, interviewing: 0, placed: 1, finished: 0 },
    students: [
      { id: "s1", name: "Thabo Test", email: "thabo@example.test", qualification: "Diploma", field: "Civil", year: "3rd year", stageLabel: "Placed", group: "placed", host: "Kopano Test Supplies", startDate: "2027-02-01", endDate: "", learningGoals: "Site supervision" },
      { id: "s2", name: "Lindi Test", email: "", qualification: "", field: "", year: "", stageLabel: "Not applied yet", group: "looking", host: "" },
    ],
  }))
  render(<MyStudents />)
  expect(await screen.findByRole("heading", { name: "Thabo Test" })).toBeTruthy()
  expect(screen.getByRole("link", { name: "thabo@example.test" })).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: /1\s*Placed/ }))
  expect(screen.queryByRole("heading", { name: "Lindi Test" })).toBeNull()
  fireEvent.click(screen.getByRole("button", { name: "Learning goals" }))
  expect(screen.getByText("Site supervision")).toBeTruthy()
})

test("My Students says how students get there when none share yet", async () => {
  global.fetch = jest.fn(() => reply({ success: true, counts: {}, students: [] }))
  render(<MyStudents />)
  expect(await screen.findByRole("heading", { name: "No students are sharing with you yet" })).toBeTruthy()
})

test("a failure says so and offers Try again", async () => {
  global.fetch = jest.fn(() => reply({ success: false, error: "Only a university can see this." }, false))
  render(<MyStudents />)
  await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Only a university can see this."))
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy()
})

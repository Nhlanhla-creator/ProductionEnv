import fs from "fs"
import path from "path"
import React from "react"
import { render, screen } from "@testing-library/react"

jest.mock("react-router-dom", () => ({ Link: ({ children }) => children }), { virtual: true })
const mockGetDocs = jest.fn()
const mockCollection = jest.fn()
jest.mock("../../firebaseConfig", () => ({ auth: {}, db: {} }))
jest.mock("firebase/auth", () => ({ onAuthStateChanged: (_, fn) => { fn({ uid: "sponsor" }); return () => {} } }))
jest.mock("firebase/firestore", () => ({ collection: (...a) => mockCollection(...a), query: jest.fn(), where: jest.fn(), getDocs: (...a) => mockGetDocs(...a) }))

const { ProgramSponsorInsights, insightsOf } = require("../ProgramInsights/programInsights")
const { DEFAULT_STAGES } = require("../Matches/programSponsorStageConfig")
const show = (docs) => { mockGetDocs.mockResolvedValueOnce({ docs: docs.map((d) => ({ data: () => d })) }); return render(<ProgramSponsorInsights />) }

test("counts the sponsor's own interns and leaves blanks as Not given", () => {
  const x = insightsOf([{ status: "Active", field: "Finance", sponsorRating: 4 }, { status: "Rated", field: "Finance", sponsorRating: "5" }, { status: "Something odd", field: "Not Provided" }], DEFAULT_STAGES)
  expect(x).toMatchObject({ total: 3, active: 1, finished: 1, rating: 4.5, rated: 2 })
  expect(x.field).toEqual([{ label: "Finance", value: 2 }, { label: "Not given", value: 1 }])
  expect(x.stages.reduce((n, s) => n + s.value, 0)).toBe(3)
})

test("no ratings gives no figure", () => {
  expect(insightsOf([{ status: "New Match", sponsorRating: null }], DEFAULT_STAGES)).toMatchObject({ rating: null, rated: 0 })
})

test("a sponsor with no interns sees an empty state, not made-up figures", async () => {
  const { container } = show([])
  expect(await screen.findByText("Nothing to show yet")).toBeTruthy()
  expect(container.textContent).not.toMatch(/4\.3|68\.5|18d/)
})

test("says so when the records can't be read", async () => {
  mockGetDocs.mockRejectedValueOnce(new Error("denied"))
  render(<ProgramSponsorInsights />)
  expect(await screen.findByText("Your insights couldn't be loaded")).toBeTruthy()
})

test("the page reads the sponsor's own records only", async () => {
  mockCollection.mockClear()
  show([{ status: "Active", field: "Finance" }])
  await screen.findByText("Interns by stage")
  expect(mockCollection.mock.calls.map((c) => c[1])).toEqual(["internshipApplications"])
})

test("the intern list never loads every company profile", () => {
  const code = fs.readFileSync(path.join(__dirname, "../Matches/program-sponsor-intern-table.js"), "utf8")
  expect(code).not.toMatch(/collection\(db,\s*["']universalProfiles["']\)/)
})

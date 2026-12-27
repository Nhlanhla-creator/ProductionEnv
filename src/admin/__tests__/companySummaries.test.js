import React from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import { CompanySummaries } from "../pages/ProfilePrivacyMove"
const { isAdmin } = require("../../../backend/services/isAdmin")

jest.mock("../../firebaseConfig", () => ({ auth: { currentUser: { uid: "a", getIdToken: async () => "t" } }, db: {} }))
const answer = (status, body) => { global.fetch = jest.fn(async () => ({ ok: status < 400, status, json: async () => body })) }

test("nothing runs until it is pressed, then the counts show", async () => {
  answer(200, { saved: 74, same: 0, removed: 2, failed: 0 })
  render(<CompanySummaries />)
  expect(global.fetch).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole("button", { name: "Create or update summaries" }))
  expect(await screen.findByText("74")).toBeTruthy()
  expect(global.fetch).toHaveBeenCalledWith("/api/summary/all", expect.objectContaining({ method: "POST" }))
})

test("a refusal is shown in words", async () => {
  answer(403, { error: "Only BIG admins can do this." })
  render(<CompanySummaries />)
  fireEvent.click(screen.getByRole("button"))
  expect((await screen.findByRole("alert")).textContent).toBe("Only BIG admins can do this.")
})

test("only a BIG admin counts as one", async () => {
  const db = (d) => ({ collection: () => ({ doc: () => ({ get: async () => ({ exists: !!d, data: () => d }) }) }) })
  expect(await isAdmin(db({ roleArray: ["Admin"] }), { uid: "a" })).toBe(true)
  expect(await isAdmin(db({ role: "SMEs, Investor" }), { uid: "a" })).toBe(false)
  expect(await isAdmin(db(null), { uid: "a" })).toBe(false)
})

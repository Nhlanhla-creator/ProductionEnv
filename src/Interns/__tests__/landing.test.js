import React from "react"
import fs from "fs"
import path from "path"
import { render, screen } from "@testing-library/react"
import { getRoleRoute } from "../../config/headerConfig"
import { clearRememberedPortal, getDashboardRoute } from "../../utils/roleRoutes"
import Settings from "../../smses/Settings/Settings"

let mockPath = "/settings"
jest.mock("react-router-dom", () => ({ __esModule: true, useLocation: () => ({ pathname: mockPath }) }), { virtual: true })
jest.mock("../../firebaseConfig", () => ({ __esModule: true, auth: { currentUser: null }, db: {} }))
jest.mock("firebase/auth", () => ({ __esModule: true, onAuthStateChanged: () => () => {} }))
jest.mock("firebase/firestore", () => ({ __esModule: true }))
jest.mock("../../TwoFactorSetup", () => ({ __esModule: true, default: () => null }))

const read = (f) => fs.readFileSync(path.join(__dirname, "../..", f), "utf8")
const LOGIN = "smses/LoginRegister.js"
const PUBLIC_HEADER = "main_pages/Header.js"

test("interns land on Home from every place that sends members to a dashboard", () => {
  clearRememberedPortal()
  ;["Intern", "Interns", "Intern Dashboard"].forEach((r) => expect(getRoleRoute(r)).toBe("/intern-home"))
  expect(getDashboardRoute(["Interns"])).toBe("/intern-home")
  ;[LOGIN, PUBLIC_HEADER].forEach((f) => {
    expect(read(f)).not.toContain("/intern-profile")
    expect(read(f).match(/\bINTERNS?["']?: ["']\/intern-home["']/gi)).toHaveLength(3)
  })
  expect(read("App.js")).toContain('path="/intern-home"')
})

test("programme sponsors are sent to a page that exists", () => {
  ;[LOGIN, PUBLIC_HEADER].forEach((f) => {
    expect(read(f)).not.toContain("/intern-sponsor-profile")
    expect(read(f)).toContain("/program-sponsor-profile")
  })
  expect(read("App.js")).toContain('path="/program-sponsor-profile"')
})

const open = (at) => { mockPath = at; return render(<Settings />) }

test("Settings has no Team Members tab for interns; the other dashboards keep theirs", () => {
  const { unmount } = open("/intern-settings")
  expect(screen.getByRole("button", { name: "Security" })).toBeTruthy()
  expect(screen.queryByRole("button", { name: /Team Members/ })).toBeNull()
  unmount()
  const sme = open("/settings")
  expect(screen.getByRole("button", { name: "Team Members" }).disabled).toBe(false)
  sme.unmount()
  open("/cmf-settings")
  expect(screen.getByRole("button", { name: /Team Members/ }).disabled).toBe(true)
})

test("the intern header opens the intern settings page", () => {
  expect(read("Interns/Header/header.js")).toContain('settingsRoute="/intern-settings"')
  expect(read("components/profile/header/Header.js")).toContain("navigate(settingsRoute)")
})

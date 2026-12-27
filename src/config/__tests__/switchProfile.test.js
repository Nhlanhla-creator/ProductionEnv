import fs from "fs"
import path from "path"
import { getRoleRoute, headerProfiles, isSameRole, roleInUse, settingsFor } from "../headerConfig"

const read = (f) => fs.readFileSync(path.join(__dirname, "../..", f), "utf8")
// Role names as the profile menu lists them (utils/profileHelpers)
const DASHBOARDS = {
  investor: "Investor", intern: "Interns", advisor: "Advisors", catalyst: "Catalysts", sme: "SMSEs",
  programSponsor: "Program Sponsor", associator: "Associator", capitalMarketFacilitator: "CapitalMarketFacilitators", procurement: "Procurement",
}
const ROLES = [...Object.values(DASHBOARDS), "Admin"]

test("every dashboard is covered", () => {
  expect(Object.keys(DASHBOARDS).sort()).toEqual(Object.keys(headerProfiles).sort())
})
test.each(Object.entries(DASHBOARDS))("%s: only its own role is locked, whatever role was saved last", (key, own) => {
  ROLES.forEach((saved) => {
    const current = roleInUse(ROLES, headerProfiles[key].portalName, saved)
    expect(ROLES.filter((r) => isSameRole(r, current))).toEqual([own])
  })
})
test("every role in the list has a page to open", () => {
  ROLES.forEach((r) => expect(getRoleRoute(r)).toBeTruthy())
})
test("on a dashboard for a role the member doesn't hold, nothing is locked", () => {
  expect(roleInUse(["SMSEs", "Admin"], "Advisor Portal", "SMSEs")).toBe("")
})
test.each(Object.values(headerProfiles).map((p) => [p.portalName]))("%s has its own Settings page", (name) => {
  expect(read("App.js")).toMatch(new RegExp(`path ?= ?"${settingsFor(name)}"`))
  if (name !== "SMSE Dashboard") expect(settingsFor(name)).not.toBe("/settings")
})
test("Association uses the shared header, and admin can switch back", () => {
  expect(read("associator/AssociateHeader/header.js")).toContain("components/profile/header/Header")
  expect(read("admin/layout/AdminHeader.js")).toContain("<SwitchProfile />")
})

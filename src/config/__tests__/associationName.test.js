jest.mock("../../firebaseConfig", () => ({ __esModule: true, db: {}, storage: {} }));
import fs from "fs";
import path from "path";
import { getRoleRoute, headerProfiles, isSameRole } from "../headerConfig";
import { getPrimaryRole } from "../../utils/roleRoutes";
import { listRoles, roleLabel, isOneOf } from "../../utils/accountDeletion";

const SPELLINGS = ["Associator", "Association", "BusinessAssociation"];

test.each(SPELLINGS)("%s is the Association role everywhere", (role) => {
  expect(getRoleRoute(role)).toBe("/associator-profile");
  expect(getPrimaryRole([role])).toBe("associator");
  expect(roleLabel(role)).toBe("Association");
  SPELLINGS.forEach((other) => {
    expect(isSameRole(role, other)).toBe(true);
    expect(isOneOf(role, [other])).toBe(true);
  });
  expect(isSameRole(role, headerProfiles.associator.portalName)).toBe(true);
  expect(isSameRole(role, "Advisors")).toBe(false);
});

test("an account saved under two spellings lists the role once", () => {
  expect(listRoles({ roles: { BusinessAssociation: {} }, roleArray: ["Associator", "Advisor"] })).toEqual(["BusinessAssociation", "Advisor"]);
});

test("people don't see the word Associator on these pages", () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, "../..", f), "utf8");
  ["associator/AssociateSidebar/sidebar.js", "associator/MyBillings/billings.js", "associator/MyDashboard/dashboard.js", "App.js"].forEach((f) =>
    expect(read(f)).not.toMatch(/["'>]Associator (Portal|Pro|Dashboard|Profile)["'<]/));
});

test("the sign-in page knows the older name: right dashboard, right words", () => {
  const signIn = fs.readFileSync(path.join(__dirname, "../../smses/LoginRegister.js"), "utf8");
  expect(signIn).toContain('Associator: "/associator-profile"');
  expect(signIn).toContain('Associator: "Association Dashboard"');
});

import fs from "fs";
import path from "path";
import { getRoleRoute, headerProfiles, isSameRole } from "../headerConfig";
import { getDashboardRoute, clearRememberedPortal } from "../../utils/roleRoutes";

const read = (f) => fs.readFileSync(path.join(__dirname, "../..", f), "utf8");
const BIG_PRISM = "/procurement/profile";

test("a corporate lands on BIG Prism from every place that sends members to a dashboard", () => {
  clearRememberedPortal();
  ["Corporate", "Procurement", "Buyer", "BIG Prism"].forEach((r) => expect(getRoleRoute(r)).toBe(BIG_PRISM));
  expect(getDashboardRoute(["Corporate"])).toBe(BIG_PRISM);
  expect(read("smses/LoginRegister.js")).toContain(`"Corporate": "${BIG_PRISM}"`);
  expect(read("main_pages/Header.js")).toContain(`Corporate: '${BIG_PRISM}'`);
});

test("the old corporate page, which never existed, is not used anywhere", () => {
  ["smses/LoginRegister.js", "main_pages/Header.js", "config/headerConfig.js", "utils/roleRoutes.js"].forEach((f) =>
    expect(read(f)).not.toContain("/corporate-profile"));
  expect(read("App.js")).toContain(`path="${BIG_PRISM}"`);
});

test("the dashboard is called BIG Prism and matches the stored role", () => {
  expect(headerProfiles.procurement.portalName).toBe("BIG Prism");
  expect(isSameRole("Procurement", "BIG Prism")).toBe(true);
  expect(isSameRole("Corporate", "BIG Prism")).toBe(true);
  expect(isSameRole("SMSEs", "BIG Prism")).toBe(false);
  ["procurement/Layout/ProcurementHeader.js", "procurement/Layout/ProcurementSidebar.js"].forEach((f) =>
    expect(read(f)).not.toContain("Procurement Portal"));
});

test("opening BIG Prism never changes a member's roles", () => {
  expect(read("procurement/Layout/ProcurementHeader.js")).not.toMatch(/updateDoc|setDoc|roleArray/);
});

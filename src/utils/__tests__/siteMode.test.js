import { isLocalDev, devBypassOn, samplesAllowed } from "../siteMode";
jest.mock("../../firebaseConfig", () => ({ auth: {}, db: {} }));

const SITES = ["www.bigmarketplace.biz", "bigmarketplace.africa", "www.bigmarketplace.africa", "productionenv-git-main.vercel.app", "localhost.evil.com"];

afterEach(() => { sessionStorage.clear(); window.history.pushState({}, "", "/"); });

test("sign-in can never be skipped on a live or test site, whatever is typed or stored", () => {
  window.history.pushState({}, "", "/admin/dashboard?dev=true");
  sessionStorage.setItem("devMode", "true");
  SITES.forEach((h) => { expect(isLocalDev(h)).toBe(false); expect(devBypassOn(h)).toBe(false); });
  expect(devBypassOn("localhost")).toBe(true);
});

test("on a developer's computer it is off until asked for", () => {
  expect(devBypassOn("localhost")).toBe(false);
});

test("samples show on the test site and locally only", () => {
  expect(samplesAllowed("www.bigmarketplace.biz")).toBe(true);
  expect(samplesAllowed("localhost")).toBe(true);
  expect(samplesAllowed("www.bigmarketplace.africa")).toBe(false);
  expect(samplesAllowed("x.vercel.app")).toBe(false);
});

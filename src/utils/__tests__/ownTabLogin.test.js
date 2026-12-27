const load = () => { let mod; jest.isolateModules(() => { mod = require("../ownTabLogin"); }); return mod; };
const shared = Object.getOwnPropertyDescriptor(window, "localStorage") || Object.getOwnPropertyDescriptor(Window.prototype, "localStorage");
afterEach(() => { Object.defineProperty(window, "localStorage", { ...shared, configurable: true }); window.localStorage.clear(); window.sessionStorage.clear(); });

test("only the test site and local development offer it, never the live site", () => {
  const { ownTabAllowed } = load();
  expect(ownTabAllowed("www.bigmarketplace.biz")).toBe(true);
  expect(ownTabAllowed("localhost")).toBe(true);
  ["www.bigmarketplace.africa", "bigmarketplace.africa", "bigmarketplace.biz.example.com", "notbigmarketplace.biz", ""].forEach((h) => expect(ownTabAllowed(h)).toBe(false));
});

test("an ordinary tab keeps the shared storage", () => {
  const { isOwnTab } = load();
  expect(isOwnTab()).toBe(false);
  localStorage.setItem("role", "SME");
  expect(sessionStorage.getItem("role")).toBeNull();
});

test("turned on, the tab starts afresh: other tabs' role and profile aren't seen or changed", () => {
  localStorage.setItem("role", "SME");
  const other = window.localStorage;
  const reload = jest.fn();
  load().setOwnTab(true, reload);
  expect(reload).toHaveBeenCalledTimes(1);
  const { isOwnTab } = load(); // the reloaded page
  expect(isOwnTab()).toBe(true);
  expect(localStorage.getItem("role")).toBeNull();
  localStorage.setItem("role", "Corporate");
  expect(other.getItem("role")).toBe("SME");
});

test("signing out empties the tab but it stays separate; turning it off gives the shared login back", () => {
  sessionStorage.setItem("big:own-login", "1");
  const own = load();
  sessionStorage.clear(); // what the menus do on sign-out
  window.dispatchEvent(new Event("pagehide"));
  expect(load().isOwnTab()).toBe(true);
  own.setOwnTab(false, () => {});
  sessionStorage.clear();
  expect(load().isOwnTab()).toBe(false);
});

test("its session never touches the cookie the other tabs rely on", () => {
  document.cookie = "big_session=1; path=/";
  sessionStorage.setItem("big:own-login", "1");
  let stay; jest.isolateModules(() => { require("../ownTabLogin"); stay = require("../../smses/hooks/staySignedIn"); });
  stay.rememberSignIn("u1", true, {});
  expect(stay.idleLimit()).toBe(stay.SHORT_MS);
  stay.endSession();
  expect(document.cookie).toContain("big_session=1");
});

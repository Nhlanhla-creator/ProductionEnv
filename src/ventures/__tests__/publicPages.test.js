import fs from "fs";
import { render, screen } from "@testing-library/react";
import { OpportunitiesPublic, plainDate } from "../IdeasPages";

let mockUser = null;
jest.mock("../../firebaseConfig", () => ({ db: {}, auth: { get currentUser() { return mockUser; } } }));
jest.mock("firebase/auth", () => ({ onAuthStateChanged: (_a, cb) => { cb(mockUser); return () => {}; } }));
jest.mock("react-router-dom", () => ({ useParams: () => ({}) }), { virtual: true });
jest.mock("../../main_pages/Header", () => () => null);
jest.mock("../../main_pages/Footer", () => () => null);

test("the site menu's styles never touch a page's own title block", () => {
  const css = fs.readFileSync("src/main_pages/Header.js", "utf8").split("<style>{`")[1];
  expect(css).toMatch(/\.site-header \{/);
  expect(css).not.toMatch(/(^|\n)\s*header\s*\{/);
});
test("visitors are asked to sign in, members aren't, and dates read plainly", () => {
  const page = () => render(<OpportunitiesPublic />);
  const { unmount } = page();
  expect(screen.getByText("Sign in to apply")).toBeTruthy(); expect(screen.getAllByText(/close 28 Feb 2027/).length).toBe(1);
  unmount(); mockUser = { uid: "u1" }; page();
  expect(screen.getByText("See and apply")).toBeTruthy(); expect(screen.queryByText("Sign in to see more")).toBeNull();
  expect(plainDate("2027-03-31")).toBe("31 Mar 2027");
});

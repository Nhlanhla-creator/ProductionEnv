import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { activeLeaves } from "../../smses/UniversalProfile/taxonomyData";
import Notifications from "../../Notifications";
import { corporateNotices, matchCheckDue, matchesFound, matchNotice, openedNotices, supplierNotices, waitForMatch } from "../tenderNotices";

const mockGo = jest.fn();
jest.mock("react-router-dom", () => ({ __esModule: true, useNavigate: () => mockGo, useLocation: () => ({ search: "" }) }), { virtual: true });
jest.mock("../../firebaseConfig", () => ({ auth: { currentUser: { uid: "me" } }, db: {} }));
jest.mock("../../services/settingsSync", () => ({ PERSON: "p", linkSetting: () => () => {}, saveSetting: () => {} }));
jest.mock("firebase/auth", () => ({ onAuthStateChanged: (_a, f) => { f({ uid: "me" }); return () => {}; }, getAuth: () => ({}) }));
jest.mock("firebase/storage", () => ({ getStorage: () => ({}) }));
jest.mock("firebase/functions", () => ({ getFunctions: () => ({}), httpsCallable: () => () => {} }));
jest.mock("firebase/firestore", () => ({ collection: () => null, where: () => null, query: () => null, onSnapshot: () => () => {}, doc: () => null, getDoc: async () => ({ exists: () => false }) }));
beforeEach(() => { localStorage.clear(); mockGo.mockClear(); });

const NOW = Date.parse("2026-12-27T10:00:00Z");
const leaf = (n) => activeLeaves.find((l) => l.category === n).id;
const sells = (n) => ({ entityOverview: { province: "Northern Cape" }, productsServices: { offerings: [{ taxonomyLeafId: leaf(n), name: n }] } });
const tender = (id, over) => ({ id, status: "published", issuer_name: "Corporate Test", title: "Drill rods", category_name: "Mining Consumables & Drilling", province: "Northern Cape", returnables: [], submission_method: "big", published_at: "2026-12-27T08:00:00Z", closing_datetime: "2027-01-15T10:00:00Z", ...over });

test("a supplier hears about every tender that matches it, and no others", () => {
  const list = [tender("a"), tender("b", { title: "Blast holes" }), tender("c", { title: "Office cleaning", category_name: "Cleaning & Waste Management" })];
  const out = supplierNotices(list, [], sells("Drill consumables"), NOW);
  expect(out.map((n) => n.id)).toEqual(["tender:a", "tender:b"]);
  expect(out[0]).toMatchObject({ title: "A tender matches you", to: "/opportunities/tenders?open=a" });
  expect(out[0].message).toMatch(/^Corporate Test: Drill rods\. \d+% match\. Closes 15 Jan 2027\.$/);
});

test("an invited supplier hears whatever the match", () => {
  expect(supplierNotices([tender("a", { invited: true })], [], sells("Catering"), NOW)[0].title).toBe("You're invited to bid");
});

test("no news about a tender that has closed, been taken down or already has this supplier's bid", () => {
  const list = [tender("a", { closing_datetime: "2026-12-27T09:00:00Z" }), tender("b", { status: "removed" }), tender("c")];
  expect(supplierNotices(list, [{ tenderId: "c" }], sells("Drill consumables"), NOW)).toEqual([]);
});

test("bidders hear once the bids are opened", () => {
  const sent = [{ tenderId: "a", issuerName: "Corporate Test", tenderTitle: "Drill rods" }, { tenderId: "b" }];
  const out = openedNotices(sent, { a: { bids_opened_at: "2026-12-27T09:00:00Z" }, b: { bids_opened_at: null } });
  expect(out.map((n) => n.message)).toEqual(["Corporate Test has opened the bids for Drill rods."]);
});

test("a corporate hears when its tender closes, and never that a bid has come in or how many there are", () => {
  const past = "2026-12-27T09:00:00Z";
  const list = [tender("open"), tender("done", { closing_datetime: past }), tender("read", { closing_datetime: past, bids_opened_at: past }), tender("own", { status: "closed", closing_datetime: past }), tender("mail", { closing_datetime: past, submission_method: "email" }), tender("gone", { closing_datetime: past, status: "removed" })];
  const out = corporateNotices(list, NOW);
  expect(out.map((n) => n.id.split(":")[1])).toEqual(["done"]);
  expect(out[0].message).toBe("Drill rods has closed. Open the bids when you're ready to compare them.");
});

test("after \"No matches yet\" BIG looks once a day, and says when there is one", () => {
  expect(matchCheckDue("me")).toBe(false);
  waitForMatch("me");
  expect(matchCheckDue("me")).toBe(false);
  const later = Date.now() + 25 * 3600 * 1000;
  expect(matchCheckDue("me", later)).toBe(true);
  matchesFound("me", 0, later);
  expect(matchCheckDue("me", later + 1000)).toBe(false);
  expect(matchNotice("me")).toEqual([]);
  matchesFound("me", 2, later);
  expect(matchNotice("me")[0].message).toBe("2 preferred suppliers match what you buy.");
  expect(matchCheckDue("me", later * 2)).toBe(false);
  expect(matchNotice("other")).toEqual([]);
});

test("the bell counts a tender notice, opens the tender, and remembers what was read or removed", async () => {
  const extra = supplierNotices([tender("a"), tender("b", { title: "Blast holes" })], [], sells("Drill consumables"), NOW);
  let view;
  await act(async () => { view = render(<Notifications extra={extra} />); });
  expect(document.querySelector(".notification-badge").textContent).toBe("2");
  fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
  fireEvent.click(screen.getByText(/Drill rods/));
  expect(mockGo).toHaveBeenCalledWith("/opportunities/tenders?open=a");
  fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
  fireEvent.click(screen.getAllByRole("button", { name: "Delete notification" })[1]);
  view.unmount();
  await act(async () => { render(<Notifications extra={extra} />); });
  fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
  expect(document.querySelectorAll(".notification-item")).toHaveLength(1);
});

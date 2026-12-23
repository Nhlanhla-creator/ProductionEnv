import fs from "fs";
import path from "path";
import { shapeInterview } from "../ecosystemEvents";

jest.mock("../../../firebaseConfig", () => ({ __esModule: true, auth: {}, db: {} }));
jest.mock("firebase/firestore", () => ({ __esModule: true }));
jest.mock("firebase/auth", () => ({ __esModule: true }));

const proposed = { title: "Interview", internName: "Naledi Simelane-Test", status: "pending", availableDates: [{ date: "2027-01-05T08:00:00.000Z", timeSlots: [{ start: "10:00" }] }], scheduledDate: null, scheduledTimeSlot: null };

test("a host sees the interviews it proposed, and which are accepted", () => {
  expect(shapeInterview("a", proposed)).toMatchObject({ type: "Intern", with: "Naledi Simelane-Test", time: "10:00", status: "waiting for the intern" });
  const accepted = shapeInterview("a", { ...proposed, status: "scheduled", scheduledDate: "2027-01-06T08:00:00.000Z", scheduledTimeSlot: { start: "14:00" } });
  expect(accepted).toMatchObject({ time: "14:00", status: "accepted" });
  expect(accepted.date.toISOString()).toBe("2027-01-06T08:00:00.000Z");
});

test("a declined interview or one without a date is left out", () => {
  expect(shapeInterview("a", { ...proposed, status: "cancelled" })).toBe(null);
  expect(shapeInterview("a", { ...proposed, availableDates: [] })).toBe(null);
});

test("internship emails link to the site in use, never to a fixed address", () => {
  ["Interns/MyMatches/intern-table.js", "smses/MyInternMatch/intern-table.js"].forEach((f) =>
    expect(fs.readFileSync(path.join(__dirname, "../../..", f), "utf8")).not.toMatch(/https:\/\/www\.bigmarketplace/));
});

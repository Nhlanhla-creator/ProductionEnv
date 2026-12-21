import { shapeEvent, governanceItems, canSee, isDemoSite } from "../calendarStore";

jest.mock("../../firebaseConfig", () => ({ db: {}, auth: {} }));
jest.mock("../../mos/services/ecosystemEvents", () => ({ useEcosystemEvents: () => [] }));
jest.mock("../../opportunities/engine", () => ({ useRecords: () => [], useMine: () => [{}], calendarItems: () => [] }));

test("a saved event keeps its day, time and who may see it", () => {
  const e = shapeEvent("a1", { title: "Board prep", kind: "meeting", date: "2027-01-15", time: "10:00", visibility: "private", participants: ["u2"], createdBy: "u1" });
  expect(e.date.getFullYear()).toBe(2027);
  expect(e.date.getDate()).toBe(15);
  expect(e.time).toBe("10:00");
  expect(e.visibility).toBe("private");
  expect(shapeEvent("bad", { title: "x", date: "" })).toBeNull();
});

test("private events are seen only by the person who added them and the people chosen", () => {
  const priv = { visibility: "private", createdBy: "u1", participants: ["u2"] };
  expect(canSee(priv, "u1")).toBe(true);
  expect(canSee(priv, "u2")).toBe(true);
  expect(canSee(priv, "u3")).toBe(false);
  expect(canSee({ visibility: "public", createdBy: "u1", participants: [] }, "u3")).toBe(true);
});

test("company meetings show once per date, on the local day they were saved for", () => {
  const items = governanceItems([{ id: "m1", title: "Exco", categoryColor: "#5F7D95", instances: [
    { date: "2027-01-12T00:00:00.000Z", time: "09:00", status: "scheduled" },
    { date: "2027-01-19T00:00:00.000Z", time: "09:00", status: "cancelled" },
  ] }]);
  expect(items).toHaveLength(1);
  expect(items[0].date.getDate()).toBe(12);
  expect(items[0].meetingId).toBe("m1");
});

test("only the test site counts as a demo site", () => {
  expect(isDemoSite("www.bigmarketplace.biz")).toBe(true);
  expect(isDemoSite("bigmarketplace.biz")).toBe(true);
  expect(isDemoSite("www.bigmarketplace.africa")).toBe(false);
  expect(isDemoSite("bigmarketplace.biz.evil.com")).toBe(false);
});

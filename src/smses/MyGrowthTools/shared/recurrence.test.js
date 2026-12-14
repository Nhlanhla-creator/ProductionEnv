import { meetingDates, recurrenceLabel } from "./recurrence";

const d = (s) => { const [y, m, day] = s.split("-").map(Number); return new Date(y, m - 1, day); };
const keys = (list) => list.map((x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`);
const today = d("2026-12-10"); // a Thursday

describe("meetingDates", () => {
  test("daily includes today and runs to the end date", () => {
    expect(keys(meetingDates({ startDate: "2026-12-10", endDate: "2026-12-13", repeatType: "daily", today })))
      .toEqual(["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]);
  });
  test("daily without an end date runs about 3 months", () => {
    const list = meetingDates({ startDate: "2026-12-10", repeatType: "daily", today });
    expect(list.length).toBe(93);
  });
  test("weekdays skip Saturday and Sunday", () => {
    expect(keys(meetingDates({ startDate: "2026-12-11", endDate: "2026-12-15", repeatType: "weekdays", today })))
      .toEqual(["2026-12-11", "2026-12-14", "2026-12-15"]);
  });
  test("weekdays starting on a Saturday move to Monday", () => {
    expect(keys(meetingDates({ startDate: "2026-12-12", endDate: "2026-12-14", repeatType: "weekdays", today })))
      .toEqual(["2026-12-14"]);
  });
  test("custom every 2 weeks", () => {
    expect(keys(meetingDates({ startDate: "2026-12-10", endDate: "2027-01-10", repeatType: "custom", custom: { interval: 2, unit: "weeks" }, today })))
      .toEqual(["2026-12-10", "2026-12-24", "2027-01-07"]);
  });
  test("custom every 3 days and every 2 months", () => {
    expect(keys(meetingDates({ startDate: "2026-12-10", endDate: "2026-12-17", repeatType: "custom", custom: { interval: 3, unit: "days" }, today })))
      .toEqual(["2026-12-10", "2026-12-13", "2026-12-16"]);
    expect(keys(meetingDates({ startDate: "2026-12-10", endDate: "2027-04-30", repeatType: "custom", custom: { interval: 2, unit: "months" }, today })))
      .toEqual(["2026-12-10", "2027-02-10", "2027-04-10"]);
  });
  test("custom needs an interval", () => {
    expect(() => meetingDates({ startDate: "2026-12-10", repeatType: "custom", custom: { interval: 0, unit: "days" }, today })).toThrow();
  });
  test("weekly and monthly unchanged", () => {
    expect(keys(meetingDates({ startDate: "2026-12-10", endDate: "2026-12-31", repeatType: "weekly", today })))
      .toEqual(["2026-12-10", "2026-12-17", "2026-12-24", "2026-12-31"]);
    expect(meetingDates({ startDate: "2026-12-10", repeatType: "monthly", today }).length).toBe(13);
  });
  test("past start dates only produce dates from today", () => {
    expect(keys(meetingDates({ startDate: "2026-12-08", endDate: "2026-12-11", repeatType: "daily", today })))
      .toEqual(["2026-12-10", "2026-12-11"]);
    expect(() => meetingDates({ startDate: "2026-12-01", repeatType: "none", today })).toThrow();
  });
});

describe("recurrenceLabel", () => {
  test("labels", () => {
    expect(recurrenceLabel({ isRecurring: false })).toBe("One-time");
    expect(recurrenceLabel({ isRecurring: true, recurrencePattern: "daily" })).toBe("Daily");
    expect(recurrenceLabel({ isRecurring: true, recurrencePattern: "weekdays" })).toBe("Weekdays");
    expect(recurrenceLabel({ isRecurring: true, recurrencePattern: "custom", recurrenceCustom: { interval: 2, unit: "weeks" } })).toBe("Every 2 weeks");
    expect(recurrenceLabel({ isRecurring: true, recurrencePattern: "custom", recurrenceCustom: { interval: 1, unit: "days" } })).toBe("Every day");
  });
});

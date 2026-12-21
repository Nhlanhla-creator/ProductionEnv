/** @jest-environment node */
const { buildIcs, sast } = require("../../../backend/routes/calendarFeed");

test("times are South African and the feed is valid iCalendar", () => {
  const at = sast("2027-01-15", "10:00");
  expect(at.start.toISOString()).toBe("2027-01-15T08:00:00.000Z");
  const day = sast("2027-01-20", "");
  expect(day.allDay.toISOString().slice(0, 10)).toBe("2027-01-20");
  const ics = buildIcs([{ id: "a", title: "Exco; monthly", ...at, minutes: 30 }, { id: "b", title: "WSP due", ...day, alarmDays: 7 }], "BIG Marketplace");
  expect(ics.startsWith("BEGIN:VCALENDAR")).toBe(true);
  expect(ics).toContain("DTSTART:20270115T080000Z");
  expect(ics).toContain("DTSTART;VALUE=DATE:20270120");
  expect(ics).toContain("SUMMARY:Exco\\; monthly");
  expect(ics).toContain("TRIGGER:-P7D");
  expect(ics.trim().endsWith("END:VCALENDAR")).toBe(true);
});

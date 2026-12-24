/** @jest-environment node */
const { buildIcs, interviewEvent, sast } = require("../../../backend/routes/calendarFeed");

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

test("interviews sync for the host and the intern, each in their own words", () => {
  const d = { title: "Interview", internId: "i", internName: "Naledi Simelane-Test", sponsorId: "h", requesterName: "Simulated Water Works", status: "pending",
    availableDates: [{ date: "2027-01-15T08:00:00.000Z", timeSlots: [{ start: "10:00" }] }], location: "Online" };
  expect(interviewEvent("a", d, "h")).toMatchObject({ title: "Proposed: Interview with Naledi Simelane-Test", minutes: 30, notes: expect.stringMatching(/Waiting for the intern/) });
  expect(interviewEvent("a", d, "i")).toMatchObject({ title: "Proposed: Interview with Simulated Water Works", notes: expect.stringMatching(/My Messages/) });
  const booked = interviewEvent("a", { ...d, status: "scheduled", meetingStatus: "scheduled", scheduledDate: "2027-01-16T12:00:00.000Z" }, "h");
  expect(booked.title).toBe("Interview with Naledi Simelane-Test");
  expect(buildIcs([booked], "BIG")).toContain("DTSTART:20270116T120000Z");
  expect(interviewEvent("a", { ...d, status: "cancelled", meetingStatus: "cancelled" }, "h")).toBe(null);
  expect(interviewEvent("a", { ...d, availableDates: [] }, "h")).toBe(null);
});

/**
 * mos/services/ics.js
 *
 * Calendar files and links so meetings can go into Outlook, Google Calendar or Apple Calendar.
 * events: [{ id, title, start: Date, minutes, where, notes, alarmDays }]
 */
const pad = (n) => String(n).padStart(2, "0");
const stamp = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
const esc = (s = "") => String(s).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, (c) => `\\${c}`);
const end = (e) => new Date(e.start.getTime() + (e.minutes || 60) * 60000);

/** An .ics calendar holding every event. Lines are folded at 75 characters as the standard requires. */
export function buildIcs(events, name = "BIG Marketplace calendar") {
  const fold = (line) => line.match(/.{1,74}/g).join("\r\n ");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//BIG Marketplace//Growth Suite//EN", "CALSCALE:GREGORIAN", `X-WR-CALNAME:${esc(name)}`];
  const now = stamp(new Date());
  events.forEach((e) => {
    lines.push("BEGIN:VEVENT", `UID:${esc(e.id)}@bigmarketplace`, `DTSTAMP:${now}`, `DTSTART:${stamp(e.start)}`, `DTEND:${stamp(end(e))}`, `SUMMARY:${esc(e.title)}`);
    if (e.where) lines.push(`LOCATION:${esc(e.where)}`);
    if (e.notes) lines.push(`DESCRIPTION:${esc(e.notes)}`);
    if (e.alarmDays) lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, `TRIGGER:-P${Math.round(e.alarmDays)}D`, "END:VALARM");
    lines.push("END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n");
}

/** Save an .ics file in the browser. */
export function downloadIcs(events, filename = "big-calendar.ics", name) {
  const blob = new Blob([buildIcs(events, name)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Open a new Google Calendar event, filled in. */
export const googleLink = (e) => `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(e.title)}&dates=${stamp(e.start)}/${stamp(end(e))}&details=${encodeURIComponent(e.notes || "")}&location=${encodeURIComponent(e.where || "")}`;

/** Open a new Outlook (Microsoft 365 or Outlook.com) event, filled in. */
export const outlookLink = (e) => `https://outlook.office.com/calendar/0/deeplink/compose?subject=${encodeURIComponent(e.title)}&startdt=${e.start.toISOString()}&enddt=${end(e).toISOString()}&body=${encodeURIComponent(e.notes || "")}&location=${encodeURIComponent(e.where || "")}`;

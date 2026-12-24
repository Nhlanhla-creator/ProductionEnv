/**
 * GET /api/calendar/feed/:token.ics
 *
 * A private calendar feed that Outlook, Google Calendar and Apple Calendar subscribe to. The token is made in My
 * Calendar (calendarFeeds/{uid}.token) and can be reset there. The feed holds what that person may see on BIG:
 * meetings from matchmaking, interviews, company meetings from the Governance Calendar, public events of their company, and
 * private events they added or were added to. It reads Firestore with the server's service account, which stays on
 * the server; without it the feed answers 503 and nothing else changes.
 */
const express = require("express");

const router = express.Router();
const DAY = 86400000;

function firestore() {
  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
  if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) return null;
  const admin = require("firebase-admin");
  const app = admin.apps.find((a) => a.name === "calendar-feed") || admin.initializeApp({
    credential: admin.credential.cert({ projectId: FIREBASE_PROJECT_ID, clientEmail: FIREBASE_CLIENT_EMAIL, privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n") }),
  }, "calendar-feed");
  return app.firestore();
}

const pad = (n) => String(n).padStart(2, "0");
const stamp = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
const dayStamp = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
const esc = (s = "") => String(s).replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/[,;]/g, (c) => `\\${c}`);
const toDate = (v) => (!v ? null : v.toDate ? v.toDate() : new Date(v));

/** South African time (UTC+2, no daylight saving) for dates saved as a day and a time. */
function sast(day, time) {
  const [y, m, d] = String(day).slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return null;
  if (!time) return { allDay: new Date(Date.UTC(y, m - 1, d)) };
  const [h, mm] = String(time).split(":").map(Number);
  return { start: new Date(Date.UTC(y, m - 1, d, (h || 0) - 2, mm || 0)) };
}

/** iCalendar text. Each event: { id, title, start?, allDay?, minutes, where, notes, alarmDays }. Exported for tests. */
function buildIcs(events, name) {
  const fold = (line) => (line.match(/.{1,74}/g) || [""]).join("\r\n ");
  const now = stamp(new Date());
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//BIG Marketplace//Calendar//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(name)}`, "X-WR-TIMEZONE:Africa/Johannesburg", "REFRESH-INTERVAL;VALUE=DURATION:PT4H", "X-PUBLISHED-TTL:PT4H"];
  events.forEach((e) => {
    lines.push("BEGIN:VEVENT", `UID:${esc(e.id)}@bigmarketplace`, `DTSTAMP:${now}`);
    if (e.allDay) {
      lines.push(`DTSTART;VALUE=DATE:${dayStamp(e.allDay)}`, `DTEND;VALUE=DATE:${dayStamp(new Date(e.allDay.getTime() + DAY))}`);
    } else {
      lines.push(`DTSTART:${stamp(e.start)}`, `DTEND:${stamp(new Date(e.start.getTime() + (e.minutes || 60) * 60000))}`);
    }
    lines.push(`SUMMARY:${esc(e.title)}`);
    if (e.where) lines.push(`LOCATION:${esc(e.where)}`);
    if (e.notes) lines.push(`DESCRIPTION:${esc(e.notes)}`);
    if (e.alarmDays) lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, `TRIGGER:-P${Math.round(e.alarmDays)}D`, "END:VALARM");
    lines.push("END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n");
}

async function ownerOf(db, uid) {
  const me = await db.collection("users").doc(uid).get();
  const companyId = me.exists ? me.get("companyId") : "";
  if (companyId) {
    const company = await db.collection("companies").doc(companyId).get();
    const owner = company.exists ? company.get("ownerId") || company.get("createdBy") : "";
    if (owner) return owner;
  }
  return uid;
}

/** An interview between a host and an intern (internCalendarEvents), in the feed of whoever is subscribed. */
function interviewEvent(id, d, uid) {
  if (["cancelled", "declined"].includes(String(d.meetingStatus || d.status || "").toLowerCase())) return null;
  const slot = (d.availableDates || [])[0];
  const start = toDate(d.scheduledDate) || toDate(slot && slot.date);
  if (!start || isNaN(start)) return null;
  const isHost = d.internId !== uid;
  const who = isHost ? d.internName : d.requesterName || d.createdByName;
  const waiting = !d.scheduledDate;
  return {
    id: `internCalendarEvents-${id}`, title: `${waiting ? "Proposed: " : ""}${d.title || "Interview"}${who ? ` with ${who}` : ""}`, start,
    minutes: Number(d.duration) || 30, where: d.location || "",
    notes: waiting ? (isHost ? "Waiting for the intern to accept a time." : "Accept or decline this in My Messages on BIG.") : "Interview booked on BIG Marketplace.",
  };
}

/** Everything this person may see, from 60 days ago to a year ahead. */
async function eventsFor(db, uid) {
  const from = Date.now() - 60 * DAY;
  const until = Date.now() + 366 * DAY;
  const inRange = (d) => d && !isNaN(d) && d.getTime() >= from && d.getTime() <= until;
  const owner = await ownerOf(db, uid);
  const out = [];

  // Meetings booked through matchmaking.
  const [sme, supplier] = await Promise.all([
    db.collection("smeCalendarEvents").where("smeId", "==", uid).get(),
    db.collection("supplierCalendarEvents").where("supplierId", "==", uid).get(),
  ]);
  [...sme.docs, ...supplier.docs].forEach((s) => {
    const d = s.data();
    if (["cancelled", "declined"].includes(d.meetingStatus || d.status)) return;
    const slot = (d.availableDates || [])[0];
    const start = toDate(d.scheduledDate) || toDate(slot && slot.date);
    if (!inRange(start)) return;
    const who = d.counterpartName || d.requesterName || d.createdByName || d.toName || "";
    out.push({ id: `${s.ref.parent.id}-${s.id}`, title: who ? `${d.name || d.purpose || "Meeting"} with ${who}` : d.name || d.purpose || "Meeting", start, minutes: Number(d.duration) || 60, where: d.meetingLink || d.location || "", notes: "BIG Marketplace meeting. Reschedule or cancel it in My Calendar." });
  });

  // Interviews, for the host who proposed them and the intern they are with. If these can't be read, the rest still syncs.
  const interviews = db.collection("internCalendarEvents");
  const sides = await Promise.all(["sponsorId", "internId"].map((side) => interviews.where(side, "==", uid).get().catch(() => ({ docs: [] }))));
  sides.flatMap((s) => s.docs).forEach((s) => {
    const event = interviewEvent(s.id, s.data(), uid);
    if (event && inRange(event.start)) out.push(event);
  });

  // Company meetings from the Governance Calendar.
  const gov = await db.collection("governanceCalendar").doc(owner).get();
  (gov.exists ? gov.get("meetings") || [] : []).forEach((m) => (m.instances || []).forEach((i) => {
    if (i.status === "cancelled") return;
    const at = sast(String(i.date || "").slice(0, 10), i.time);
    const when = at && (at.start || at.allDay);
    if (!inRange(when)) return;
    out.push({ id: `gov-${m.id}-${String(i.date).slice(0, 10)}`, title: m.title || "Company meeting", ...at, minutes: 60, notes: [m.category, m.purpose].filter(Boolean).join(". ") });
  }));

  // Events added on the calendar: public ones of the company, and private ones this person is part of.
  const col = db.collection("calendarEvents");
  const [pub, part, mine] = await Promise.all([
    col.where("ownerId", "==", owner).where("visibility", "==", "public").get(),
    col.where("participants", "array-contains", uid).get(),
    col.where("createdBy", "==", uid).get(),
  ]);
  const seen = new Set();
  [...pub.docs, ...part.docs, ...mine.docs].forEach((s) => {
    if (seen.has(s.id)) return;
    seen.add(s.id);
    const d = s.data();
    const at = sast(d.date, d.time);
    const when = at && (at.start || at.allDay);
    if (!inRange(when)) return;
    out.push({ id: `cal-${s.id}`, title: d.kind === "critical" ? `Deadline: ${d.title}` : d.title, ...at, minutes: Number(d.duration) || 60, where: d.where || "", notes: d.note || "", alarmDays: Number(d.remind) || 0 });
  });
  return out;
}

router.get("/feed/:token", async (req, res) => {
  const token = String(req.params.token || "").replace(/\.ics$/, "");
  if (!/^[a-f0-9]{32,64}$/.test(token)) return res.status(404).type("text/plain").send("Calendar not found.");
  let db;
  try { db = firestore(); } catch { db = null; }
  if (!db) return res.status(503).type("text/plain").send("Calendar sync is not switched on yet.");
  try {
    const hit = await db.collection("calendarFeeds").where("token", "==", token).limit(1).get();
    if (hit.empty) return res.status(404).type("text/plain").send("Calendar not found. The link may have been reset.");
    const events = await eventsFor(db, hit.docs[0].id);
    res.set("Cache-Control", "private, max-age=900");
    res.type("text/calendar; charset=utf-8").send(buildIcs(events, "BIG Marketplace"));
  } catch (error) {
    res.status(500).type("text/plain").send("Could not build the calendar. Try again later.");
  }
});

module.exports = router;
module.exports.buildIcs = buildIcs;
module.exports.sast = sast;
module.exports.interviewEvent = interviewEvent;

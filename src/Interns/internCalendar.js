/**
 * What an intern sees on their calendar, for Home and My Calendar alike (QA INT-08), so the two never disagree:
 * - meetings hosts book with them (internCalendarEvents, saved from the SME's intern table) and shared calendar dates;
 * - who each meeting is with, in an intern's words: Host, Sponsor, University or BIG;
 * - samples on test accounts. Sample meetings step aside as soon as there is a real one.
 */
import { useEffect, useState } from "react"
import { collection, getDocs, query, where } from "firebase/firestore"
import { db } from "../firebaseConfig"
import { useSharedCalendar } from "../calendar/calendarStore"
import { INTERN_SAMPLE_CRITICAL, INTERN_SAMPLE_EXTERNAL, INTERN_SAMPLE_OTHER } from "./internSamples"

const WITH = { Host: "Host", Sponsor: "Sponsor", University: "University", BIG: "BIG", Catalyst: "University", Advisor: "BIG" }
/** The shared calendar names people as SMEs do. Everyone an intern meets who isn't listed above is a host. */
export const metWith = (type) => WITH[type] || "Host"

const toDate = (v) => (!v ? null : v.toDate ? v.toDate() : new Date(v))
/** A meeting a host asked for. Its first proposed time shows until one is confirmed. The records call hosts "Sponsor". */
export function shapeBooking(id, d) {
  const slot = (d.availableDates || [])[0]
  const date = toDate(d.scheduledDate) || toDate(slot?.date)
  if (!date || isNaN(date) || ["cancelled", "declined"].includes(String(d.meetingStatus || d.status || "").toLowerCase())) return null
  return {
    id: `intern-${id}`, title: d.title || d.purpose || "Interview", date, time: d.scheduledTimeSlot?.start || slot?.timeSlots?.[0]?.start || "",
    with: d.requesterName || d.createdByName || "", type: "Host", status: d.meetingStatus || d.status || "pending",
    where: d.location || "", duration: Number(d.duration) || 60, from: "My Matches",
  }
}

/** The meetings hosts booked with this intern, for the intern's calendar and the simulator. */
export const loadBookings = async (uid, database = db) =>
  (await getDocs(query(collection(database, "internCalendarEvents"), where("internId", "==", uid)))).docs.map((d) => shapeBooking(d.id, d.data())).filter(Boolean)

export function buildInternCalendar({ demo = false, events = [], external = [] }, bookings = [], now = new Date()) {
  // The calendar opens from last month. Older meetings can't be seen on it, so they don't count or replace the samples.
  const from = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const meetings = [...bookings, ...external.map((e) => ({ ...e, type: metWith(e.type) }))].filter((e) => e.date >= from)
  return {
    external: demo && !meetings.length ? INTERN_SAMPLE_EXTERNAL : meetings,
    saved: [...(demo ? [...INTERN_SAMPLE_CRITICAL, ...INTERN_SAMPLE_OTHER] : []), ...events],
  }
}

export function useInternCalendar() {
  const cal = useSharedCalendar()
  const uid = cal.me?.uid || ""
  const [bookings, setBookings] = useState([])
  useEffect(() => {
    let live = true
    setBookings([])
    if (!uid) return undefined
    loadBookings(uid)
      .then((list) => live && setBookings(list))
      .catch(() => {}) // the rest of the calendar still shows
    return () => { live = false }
  }, [uid])
  return { ...cal, ...buildInternCalendar(cal, bookings) }
}

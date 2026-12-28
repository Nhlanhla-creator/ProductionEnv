/**
 * Interviews in the notifications bell (28 Dec 2026). They are saved in internCalendarEvents, which the bell didn't
 * read, so an intern wasn't told about an invitation and a host wasn't told about the answer.
 */
import { useEffect, useState } from "react"
import { collection, onSnapshot, query, where } from "firebase/firestore"
import { onAuthStateChanged } from "firebase/auth"
import { auth, db } from "../firebaseConfig"
import { INTERVIEWS } from "./interviews"

const toDate = (v) => {
  const d = typeof v?.toDate === "function" ? v.toDate() : new Date(v || 0)
  return Number.isNaN(d.getTime()) ? new Date(0) : d
}
const dayOf = (v, timeZone) => toDate(v).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric", timeZone: timeZone || "Africa/Johannesburg" })

/** What the intern is told: an invitation waits for an answer. Their own answer is not news to them. */
export function internNotice(e) {
  if (e.status !== "pending" || !e.createdBy) return null
  return {
    id: `${INTERVIEWS}:${e.id}:pending:${(e.availableDates || []).map((s) => s.date).join()}`,
    category: "calendar", type: "info", status: "pending", title: "Interview invitation",
    message: `${e.requesterName || "A host"} invited you to "${e.title || "an interview"}". Choose a time or decline.`,
    timestamp: toDate(e.updatedAt || e.createdAt),
    answerTo: e.createdBy, to: `/intern-messages?with=${encodeURIComponent(e.createdBy)}`,
  }
}

/** What the host is told: the intern's answer. */
export function hostNotice(e) {
  if (e.status !== "scheduled" && e.status !== "cancelled") return null
  const yes = e.status === "scheduled"
  const name = e.internName || "The intern"
  const when = yes ? ` on ${dayOf(e.scheduledDate, e.timeZone)}${e.scheduledTimeSlot?.start ? ` at ${e.scheduledTimeSlot.start}` : ""}` : ""
  return {
    id: `${INTERVIEWS}:${e.id}:${e.status}:${e.respondedAt || ""}`,
    category: "calendar", type: yes ? "success" : "warning", status: yes ? "accepted" : "declined",
    title: yes ? "Interview accepted" : "Interview declined",
    message: yes ? `${name} accepted "${e.title || "your interview"}"${when}.` : `${name} can't make the times you offered for "${e.title || "your interview"}".`,
    timestamp: toDate(e.respondedAt || e.updatedAt),
    to: yes ? "/calendar" : `/messages?with=${encodeURIComponent(e.internId || "")}`,
  }
}

const SIDES = { intern: ["internId", internNotice], host: ["sponsorId", hostNotice] }

/** Live notices for one side: "intern" or "host". */
export function useInterviewNotices(side) {
  const [notices, setNotices] = useState([])
  useEffect(() => {
    const [field, notice] = SIDES[side]
    let stop = () => {}
    const off = onAuthStateChanged(auth, (user) => {
      stop(); stop = () => {}
      if (!user) return setNotices([])
      stop = onSnapshot(query(collection(db, INTERVIEWS), where(field, "==", user.uid)),
        (s) => setNotices(s.docs.map((d) => notice({ ...d.data(), id: d.id })).filter(Boolean)),
        () => setNotices([])) // interviews not loading must not empty the rest of the bell
    })
    return () => { stop(); off() }
  }, [side])
  return notices
}

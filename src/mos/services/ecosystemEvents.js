/**
 * mos/services/ecosystemEvents.js
 *
 * Meetings with the rest of the BIG ecosystem (funders, customers, suppliers, catalysts, advisors), read from the
 * same Firestore collections My Calendar uses, and shaped for the unified calendar. Read-only: booking and
 * rescheduling still happen in My Calendar's meetings screens.
 */
import { useEffect, useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { db, auth } from "../../firebaseConfig";

const toDate = (v) => (!v ? null : v.toDate ? v.toDate() : new Date(v));
const timeOf = (slot) => (typeof slot === "string" ? slot : slot?.start || slot?.time || slot?.startTime || "");

function shape(docSnap, uid) {
  const d = docSnap.data();
  const firstSlot = (d.availableDates || [])[0];
  const date = toDate(d.scheduledDate) || toDate(firstSlot?.date);
  if (!date || isNaN(date)) return null;
  const type = d.catalystId ? "Catalyst" : d.funderId ? "Investor" : d.customerId ? "Customer" : d.supplierId && d.supplierId !== uid ? "Supplier" : d.advisorId ? "Advisor" : d.requesterType || "SME";
  return {
    id: `${docSnap.ref.parent.id}-${docSnap.id}`,
    title: d.name || d.purpose || "Meeting",
    date,
    time: timeOf(d.scheduledTimeSlot) || timeOf(firstSlot?.timeSlots?.[0]) || "",
    with: d.counterpartName || d.requesterName || d.createdByName || d.toName || "",
    type,
    status: d.meetingStatus || d.status || "pending",
    where: d.meetingLink || d.location || "",
    duration: Number(d.duration) || 60,
  };
}

/** An interview this host proposed to an intern (internCalendarEvents), for the host's own calendar. */
export function shapeInterview(id, d) {
  const status = String(d.status || "pending").toLowerCase();
  if (["cancelled", "declined"].includes(status)) return null;
  const firstSlot = (d.availableDates || [])[0];
  const date = toDate(d.scheduledDate) || toDate(firstSlot?.date);
  if (!date || isNaN(date)) return null;
  return {
    id: `internCalendarEvents-${id}`, title: d.title || "Interview", date,
    time: timeOf(d.scheduledTimeSlot) || timeOf(firstSlot?.timeSlots?.[0]) || "",
    with: d.internName || "", type: "Intern", status: status === "scheduled" ? "accepted" : "waiting for the intern",
    where: d.location || "", duration: Number(d.duration) || 30, from: "My Requests: Interns",
    change: "To change this interview, propose new times from the intern's row in My Requests: Interns.",
  };
}

/** The interviews this host proposed, for the host's calendar and the simulator. */
export const loadHostInterviews = async (uid, database = db) =>
  (await getDocs(query(collection(database, "internCalendarEvents"), where("sponsorId", "==", uid)))).docs.map((s) => shapeInterview(s.id, s.data())).filter(Boolean);

/** Ecosystem meetings for the signed-in user. Returns [] while loading or when there are none. */
export function useEcosystemEvents() {
  const [events, setEvents] = useState([]);
  useEffect(() => {
    let alive = true;
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) { if (alive) setEvents([]); return; }
      try {
        const [sme, supplier, interviews] = await Promise.all([
          getDocs(query(collection(db, "smeCalendarEvents"), where("smeId", "==", user.uid))),
          getDocs(query(collection(db, "supplierCalendarEvents"), where("supplierId", "==", user.uid))),
          loadHostInterviews(user.uid).catch(() => []), // the other meetings still show
        ]);
        const list = [...[...sme.docs, ...supplier.docs].map((s) => shape(s, user.uid)), ...interviews].filter(Boolean);
        if (alive) setEvents(list);
      } catch {
        if (alive) setEvents([]);
      }
    });
    return () => { alive = false; unsub(); };
  }, []);
  return events;
}

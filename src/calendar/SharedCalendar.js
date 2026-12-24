/**
 * The one BIG calendar, shown in My Calendar (everyone) and in Growth Suite Review (filtered to a function).
 * Both read and save through useSharedCalendar, so they always show the same events.
 */
import React, { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { useNavigate } from "react-router-dom";
import UnifiedCalendar from "../mos/preview/calendar";
import { MODULES } from "../mos/preview/data";
import { MEETINGS_DEFAULT, mergeMeetings, onCalendar } from "../mos/preview/meetingList";
import { stateRef } from "../mos/services/mosStore";
import { decode, docIdFor } from "../services/cloudState";
import { useSharedCalendar } from "./calendarStore";

/** The meetings kept in the Growth Suite's Meeting setup, read here when the page doesn't pass them in (My Calendar). */
function useStartingMeetings(ownerId, wanted) {
  const [list, setList] = useState([]);
  useEffect(() => {
    if (!wanted || !ownerId) { setList([]); return undefined; }
    let alive = true;
    const put = (x) => { if (alive) setList(x); };
    Promise.resolve().then(() => getDoc(doc(stateRef(ownerId), docIdFor("setup:meetings"))))
      .then((s) => put(s.exists() ? decode(s.data().value) : MEETINGS_DEFAULT))
      .catch(() => put([])); // without access to Growth Suite records, only booked meetings show
    return () => { alive = false; };
  }, [ownerId, wanted]);
  return list;
}

export default function SharedCalendar({ mod, showInternal = false, title = "My calendar", onOpenMeeting, sampleCompany = false, internal }) {
  const cal = useSharedCalendar();
  const starting = useStartingMeetings(cal.ownerId, showInternal && !internal);
  const navigate = useNavigate();
  const open = onOpenMeeting || ((id) => navigate(`/calendar?meeting=${encodeURIComponent(id)}#company-meetings`));
  return (
    <UnifiedCalendar
      mod={mod} mods={MODULES} title={title} showInternal={showInternal} demo={cal.demo || sampleCompany}
      external={cal.external} saved={cal.events} governance={cal.governance} internal={internal || onCalendar(mergeMeetings(starting, cal.companyMeetings || []))} team={cal.team} me={cal.me?.uid || ""}
      onAdd={cal.addEvent} onRemove={cal.removeEvent} onOpenMeeting={open}
    />
  );
}

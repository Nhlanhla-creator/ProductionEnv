/**
 * The one BIG calendar, shown in My Calendar (everyone) and in Growth Suite Review (filtered to a function).
 * Both read and save through useSharedCalendar, so they always show the same events.
 */
import React from "react";
import { useNavigate } from "react-router-dom";
import UnifiedCalendar from "../mos/preview/calendar";
import { MODULES } from "../mos/preview/data";
import { useSharedCalendar } from "./calendarStore";

export default function SharedCalendar({ mod, showInternal = false, title = "My calendar", onOpenMeeting, sampleCompany = false, audience = "business" }) {
  const cal = useSharedCalendar();
  const navigate = useNavigate();
  const open = onOpenMeeting || ((id) => navigate(`/calendar?meeting=${encodeURIComponent(id)}#company-meetings`));
  return (
    <UnifiedCalendar
      mod={mod} mods={MODULES} title={title} showInternal={showInternal} demo={cal.demo || sampleCompany}
      external={cal.external} saved={cal.events} governance={cal.governance} team={cal.team} me={cal.me?.uid || ""}
      onAdd={cal.addEvent} onRemove={cal.removeEvent} onOpenMeeting={open} audience={audience}
    />
  );
}

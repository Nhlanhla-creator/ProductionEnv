/** The company's own meetings, their actions and its people, live for every Growth Suite page. */
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { auth } from "../../firebaseConfig";
import { resolveOwner } from "../../calendar/calendarStore";
import { changeMeetings, loadTeam, watchMeetings } from "../services/companyMeetings";
import { useSession } from "./session";
import { MEETINGS_DEFAULT, mergeMeetings } from "./meetingList";

const EMPTY = { meetings: [], team: [], state: "off", change: () => Promise.reject(new Error("Company meetings aren't open.")) };
const CompanyContext = createContext(EMPTY);

export function CompanyProvider({ children }) {
  const ownerId = auth.currentUser?.uid || "";
  const [meetings, setMeetings] = useState([]);
  const [state, setState] = useState("loading"); // loading, ready, unavailable
  const [team, setTeam] = useState([]);
  useEffect(() => {
    if (!ownerId) return undefined;
    return watchMeetings(ownerId, (list) => { setMeetings(list); setState("ready"); }, (e) => { console.error("Company meetings are not available:", e?.code || e?.message); setState("unavailable"); });
  }, [ownerId]);
  useEffect(() => { let alive = true; loadTeam(resolveOwner).then((t) => { if (alive) setTeam(t); }); return () => { alive = false; }; }, [ownerId]);
  const value = useMemo(() => ({ meetings, team, state, me: ownerId, change: (fn) => changeMeetings(ownerId, fn) }), [meetings, team, state, ownerId]);
  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
}
export const useCompanyRecords = () => useContext(CompanyContext);

/** Every meeting: the starting ones the company kept, and its own. */
export function useMeetings() {
  const [starting] = useSession("setup:meetings", MEETINGS_DEFAULT);
  const { meetings } = useCompanyRecords();
  return useMemo(() => mergeMeetings(starting, meetings), [starting, meetings]);
}

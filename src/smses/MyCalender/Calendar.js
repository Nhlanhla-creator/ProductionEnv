"use client";

import React, { useEffect, useState } from "react";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { collection, query, where, getDocs } from "firebase/firestore";

import { db } from "../../firebaseConfig";
import EventData from "./event-data";
import Meetings from "./meetings";
import { CALENDAR_ROLES } from "../../utils/calendarRoles";
import { resolveCounterpartProfile } from "../../utils/counterpartProfile";

import "./Calendar.css";
import { useLocation } from "react-router-dom";
import SharedCalendar from "../../calendar/SharedCalendar";
import GovernanceCalendar from "../MyGrowthTools/GovernanceCalendar";
import { getMosSwitch } from "../../mos/services/mosStore";

const Calendar = ({ role = "sme" }) => {
  const roleConfig = CALENDAR_ROLES[role] || CALENDAR_ROLES.sme;

  const [stats, setStats] = useState({
    created: 0,
    scheduled: 0,
    completed: 0,
    rescheduled: 0,
    cancelled: 0,
  });

  const [matchesList, setMatchesList] = useState([]);
  // One calendar, shared with Growth Suite Review: everything saved on BIG that this person may see.
  const location = useLocation();
  useEffect(() => {
    if (location.hash !== "#company-meetings" && !new URLSearchParams(location.search).get("meeting")) return;
    const t = setTimeout(() => document.getElementById("company-meetings")?.scrollIntoView({ behavior: "smooth", block: "start" }), 400);
    return () => clearTimeout(t);
  }, [location.hash, location.search]);
  const [mosOn, setMosOn] = useState(false);
  useEffect(() => {
    if (role !== "sme") return undefined;
    const unsub = onAuthStateChanged(getAuth(), async (u) => { const sw = u ? await getMosSwitch(u.uid) : { enabled: false }; setMosOn(!!sw.enabled); });
    return () => unsub();
  }, [role]);
  const [loadingRecipients, setLoadingRecipients] = useState(true);

  useEffect(() => {
    const auth = getAuth();
    const isInvestorView = sessionStorage.getItem("investorViewMode") === "true";
    const viewingSMEId = sessionStorage.getItem("viewingSMEId");

    const unsubscribe = onAuthStateChanged(auth, async (rawUser) => {
      const user = (isInvestorView && viewingSMEId && rawUser) ? { ...rawUser, uid: viewingSMEId } : rawUser;
      if (!user) {
        setMatchesList([]);
        setLoadingRecipients(false);
        return;
      }

      setLoadingRecipients(true);

      try {
        const recipientsMap = new Map();

        const addRecipient = (id, name, extra = {}) => {
          if (!id || !name) return;
          if (!recipientsMap.has(id)) {
            recipientsMap.set(id, { id, name, ...extra });
          }
        };

        const snapshots = await Promise.all(
          roleConfig.matches.map((match) =>
            getDocs(
              query(
                collection(db, match.collection),
                where(match.myField, "==", user.uid)
              )
            )
          )
        );

        // Names not already stored on the application doc get resolved
        // afterwards against every role's profile collection.
        const pendingLookups = [];

        snapshots.forEach((snapshot, index) => {
          const match = roleConfig.matches[index];

          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const counterpartId = data[match.counterpartField];

            const directName =
              (match.nameFields || []).map((f) => data[f]).find(Boolean) ||
              null;

            if (directName) {
              addRecipient(counterpartId, directName, { type: match.type });
            } else if (counterpartId) {
              pendingLookups.push({ id: counterpartId, type: match.type });
            }
          });
        });

        if (pendingLookups.length > 0) {
          const resolved = await Promise.all(
            pendingLookups.map(({ id }) => resolveCounterpartProfile(id))
          );

          resolved.forEach(({ name }, index) => {
            const { id, type } = pendingLookups[index];
            addRecipient(id, name || type, { type });
          });
        }

        const recipients = Array.from(recipientsMap.values()).sort((a, b) =>
          a.name.localeCompare(b.name)
        );

        setMatchesList(recipients);
      } catch (error) {
        console.error("Error fetching recipients for calendar:", error);
      } finally {
        setLoadingRecipients(false);
      }
    });

    return () => unsubscribe();
  }, [role, roleConfig]);

  return (
    <main className="calendar-system">
      <div className="calendar-page-shell">
        <section className="calendar-stats-section">
          <EventData />
        </section>

        <section style={{ margin: "16px 0" }}>
          <SharedCalendar showInternal={mosOn} title="My calendar" audience={role === "intern" ? "intern" : "business"} />
        </section>

        {role === "sme" && (
          <section id="company-meetings" style={{ margin: "16px 0", scrollMarginTop: 80 }}>
            <GovernanceCalendar embedded />
          </section>
        )}

        <section className="calendar-meetings-section">
          <Meetings
            role={role}
            stats={stats}
            setStats={setStats}
            matchesList={matchesList}
            loadingRecipients={loadingRecipients}
          />
        </section>
      </div>
    </main>
  );
};

export default Calendar;
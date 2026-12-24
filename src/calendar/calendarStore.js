/**
 * calendar/calendarStore.js
 *
 * One calendar feed for My Calendar and Growth Suite Review. Everything here is saved on BIG, so an event added in one
 * place shows in the other, for everyone who may see it:
 *  - ecosystem meetings from matchmaking (smeCalendarEvents, supplierCalendarEvents);
 *  - dates followed or saved on My Opportunities;
 *  - company meetings from the Governance Calendar (governanceCalendar/{owner});
 *  - critical events, conferences and team meetings added on the calendar (calendarEvents). Public ones are seen by
 *    everyone on the company account; private ones only by the person who added them and the people they chose.
 * Sample events are kept for demo accounts only (users/{owner}.demoAccount == true).
 */
import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { auth, db } from "../firebaseConfig";
import { useEcosystemEvents } from "../mos/services/ecosystemEvents";
import { useRecords, useMine, calendarItems } from "../opportunities/engine";

// The test site (bigmarketplace.biz) has no real partners, so every account there keeps the sample events.
export const isDemoSite = (host = typeof window !== "undefined" ? window.location.hostname : "") => /(^|\.)bigmarketplace\.biz$/i.test(host);

export const VISIBILITY = { public: "Everyone in the company", private: "Only the people I choose" };
const toDate = (v) => (!v ? null : v.toDate ? v.toDate() : new Date(v));
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The account whose calendar this is: the company owner for a team member, otherwise the person signed in. */
export async function resolveOwner(uid) {
  try {
    const me = await getDoc(doc(db, "users", uid));
    const companyId = me.exists() ? me.data().companyId : "";
    if (companyId) {
      const company = await getDoc(doc(db, "companies", companyId));
      const owner = company.exists() ? company.data().ownerId || company.data().createdBy : "";
      if (owner) return { ownerId: owner, companyId };
    }
    return { ownerId: uid, companyId: companyId || "" };
  } catch {
    return { ownerId: uid, companyId: "" };
  }
}

/** Saved event → calendar item. */
export function shapeEvent(id, d) {
  const date = d.date ? new Date(`${d.date}T00:00:00`) : null;
  if (!date || isNaN(date)) return null;
  return {
    id, saved: true, kind: d.kind || "other", title: d.title || "Event", date, time: d.time || "", duration: Number(d.duration) || 60,
    module: d.module || null, remind: Number(d.remind) || 0, note: d.note || "", where: d.where || "",
    visibility: d.visibility === "private" ? "private" : "public", participants: d.participants || [],
    participantNames: d.participantNames || [], participantEmails: d.participantEmails || [],
    createdBy: d.createdBy || "", createdByName: d.createdByName || "",
  };
}

/** Governance Calendar meetings → one item per date. */
export function governanceItems(meetings = []) {
  const out = [];
  meetings.forEach((m) => (m.instances || []).forEach((i) => {
    const d = toDate(i.date);
    if (!d || isNaN(d) || i.status === "cancelled") return;
    const local = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    out.push({ id: `gov-${m.id}-${ymd(local)}`, meetingId: m.id, title: m.title || "Company meeting", date: local, time: i.time || "", category: m.category || m.department || "", color: m.categoryColor || m.departmentColor || "#5F7D95", participants: (m.participants || []).map((p) => p.name || p.email).filter(Boolean), purpose: m.purpose || "", recurring: !!m.isRecurring });
  }));
  return out;
}

/** Only this person's own events, and private ones they are part of. Exported for tests. */
export function canSee(ev, uid) {
  return ev.visibility === "public" || ev.createdBy === uid || (ev.participants || []).includes(uid);
}

export function useSharedCalendar() {
  const [me, setMe] = useState(null);
  const [owner, setOwner] = useState({ ownerId: "", companyId: "" });
  const [demo, setDemo] = useState(false);
  const [saved, setSaved] = useState({ pub: [], part: [], mine: [] });
  const [companyMeetings, setCompanyMeetings] = useState([]);
  const governance = useMemo(() => governanceItems(companyMeetings), [companyMeetings]);
  const [team, setTeam] = useState([]);
  const meetings = useEcosystemEvents();
  const opportunities = useRecords();
  const [mineOpps] = useMine();

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    setMe(user || null);
    if (!user) { setOwner({ ownerId: "", companyId: "" }); return; }
    const o = await resolveOwner(user.uid);
    setOwner(o);
    if (isDemoSite()) { setDemo(true); return; }
    try { const s = await getDoc(doc(db, "users", o.ownerId)); setDemo(!!(s.exists() && s.data().demoAccount === true)); } catch { setDemo(false); }
  }), []);

  // Saved events: public ones for the company, ones I'm part of, and ones I added.
  useEffect(() => {
    if (!me || !owner.ownerId) return undefined;
    let col;
    try { col = collection(db, "calendarEvents"); } catch { return undefined; }
    const put = (key) => (snap) => setSaved((s) => ({ ...s, [key]: snap.docs.map((x) => shapeEvent(x.id, x.data())).filter(Boolean) }));
    const quiet = () => {};
    const listen = (q, key) => { try { return onSnapshot(q(), put(key), quiet); } catch { return quiet; } };
    const subs = [
      listen(() => query(col, where("ownerId", "==", owner.ownerId), where("visibility", "==", "public")), "pub"),
      listen(() => query(col, where("participants", "array-contains", me.uid)), "part"),
      listen(() => query(col, where("createdBy", "==", me.uid)), "mine"),
    ];
    return () => subs.forEach((u) => u());
  }, [me, owner.ownerId]);

  // Company meetings from the Governance Calendar, kept live so edits there show at once.
  useEffect(() => {
    if (!owner.ownerId) return undefined;
    try {
      return onSnapshot(doc(db, "governanceCalendar", owner.ownerId), (s) => setCompanyMeetings(s.exists() ? s.data().meetings || [] : []), () => setCompanyMeetings([]));
    } catch { return undefined; }
  }, [owner.ownerId]);

  // People on the company account, to choose from for a private meeting.
  useEffect(() => {
    if (!owner.companyId) { setTeam([]); return; }
    Promise.resolve().then(() => getDocs(query(collection(db, "users"), where("companyId", "==", owner.companyId))))
      .then((snap) => setTeam(snap.docs.map((x) => ({ uid: x.id, name: x.data().fullName || x.data().name || x.data().displayName || x.data().email || "Team member", email: x.data().email || "" }))))
      .catch(() => setTeam([]));
  }, [owner.companyId]);

  const events = useMemo(() => {
    const seen = new Map();
    [...saved.pub, ...saved.part, ...saved.mine].forEach((e) => { if (me && canSee(e, me.uid)) seen.set(e.id, e); });
    return [...seen.values()];
  }, [saved, me]);

  const external = useMemo(() => [...meetings, ...calendarItems(opportunities, mineOpps)], [meetings, opportunities, mineOpps]);

  // A name to show beside private events, not an email address.
  const myName = (team.find((t) => me && t.uid === me.uid) || {}).name || "";
  const addEvent = async (e) => {
    if (!me || !owner.ownerId) throw new Error("Sign in to add an event.");
    const priv = e.visibility === "private";
    const people = priv ? team.filter((t) => (e.participants || []).includes(t.uid) && t.uid !== me.uid) : [];
    await addDoc(collection(db, "calendarEvents"), {
      ownerId: owner.ownerId, createdBy: me.uid, createdByName: myName || me.displayName || "",
      title: String(e.title).trim().slice(0, 200), kind: e.kind, date: ymd(e.date), time: e.time || "", duration: Number(e.duration) || 60,
      module: e.kind === "critical" ? e.module || null : null, remind: Number(e.remind) || 0, note: String(e.note || "").slice(0, 2000), where: String(e.where || "").slice(0, 300),
      visibility: priv ? "private" : "public", participants: people.map((p) => p.uid), participantNames: people.map((p) => p.name),
      participantEmails: (e.participantEmails || []).slice(0, 50), createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  };
  const removeEvent = (id) => deleteDoc(doc(db, "calendarEvents", id));

  return { me, ownerId: owner.ownerId, demo, events, governance, companyMeetings, external, team, addEvent, removeEvent };
}

/** A private link for Outlook, Google or Apple Calendar to subscribe to. Made once, kept until reset. */
export async function getFeedLink(uid, reset = false) {
  const ref = doc(db, "calendarFeeds", uid);
  let token = "";
  if (!reset) { try { const s = await getDoc(ref); token = s.exists() ? s.data().token : ""; } catch { token = ""; } }
  if (!token) {
    const bytes = new Uint8Array(24);
    window.crypto.getRandomValues(bytes);
    token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    await setDoc(ref, { token, createdAt: serverTimestamp() });
  }
  const https = `${window.location.origin}/api/calendar/feed/${token}.ics`;
  const webcal = https.replace(/^https?:/, "webcal:");
  return {
    https, webcal,
    google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`,
    outlook: `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(https)}&name=${encodeURIComponent("BIG Marketplace")}`,
    outlookWork: `https://outlook.office.com/calendar/0/addfromweb?url=${encodeURIComponent(https)}&name=${encodeURIComponent("BIG Marketplace")}`,
  };
}

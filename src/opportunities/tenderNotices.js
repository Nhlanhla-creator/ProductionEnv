/**
 * Tender notices in the bell (product owner, 27 Dec 2026). In the bell only, never by email.
 *   Supplier: a tender that matches it by 50% or more, or that it was invited to; and when a buyer opens its bid.
 *   Corporate: when its tender has closed, and when a first supplier matches after "No matches yet". It is never told that a
 *   bid has come in: that would give away how many sealed bids there are.
 * Like meeting notices, these are worked out from records the member may already read. Nothing is written, so nothing can be missed
 * or sent twice, and a notice goes away when its tender does.
 */
import { useEffect, useMemo, useState } from "react";
import { collection, doc, getDoc, onSnapshot, query, where } from "firebase/firestore";
import { auth, db } from "../firebaseConfig";
import { isNgoProfileData } from "../smses/UniversalProfile/ngoTaxonomy";
import { useCorporateTenders } from "./corporateTenders";
import { mayBidForCorporates } from "./bids/bidsLogic";
import { useSme } from "./OpportunityHub";
import { TENDER_MATCH, tenderMatch } from "./tenderMatch";

const DAY = 86400000;
const date = (v) => (v?.toDate ? v.toDate() : v ? new Date(v) : null);
const onDay = (v) => date(v).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Johannesburg" });
const tenderLink = (id) => `/opportunities/tenders?open=${encodeURIComponent(id)}`;

/** Open tenders worth telling this supplier about. One it has already bid on isn't news. */
export function supplierNotices(tenders, sent, profile, now = Date.now()) {
  const bidOn = new Set(sent.map((b) => b.tenderId));
  return tenders
    .filter((o) => o.status === "published" && date(o.closing_datetime) > now && !bidOn.has(o.id))
    .map((o) => ({ o, score: tenderMatch(o, profile).score }))
    .filter(({ o, score }) => o.invited || (score !== null && score >= TENDER_MATCH))
    .map(({ o, score }) => ({
      id: `tender:${o.id}`, category: "tender", type: "info", to: tenderLink(o.id), timestamp: date(o.published_at) || new Date(now),
      title: o.invited ? "You're invited to bid" : "A tender matches you",
      message: `${o.issuer_name}: ${o.title}. ${o.invited || score === null ? "" : `${score}% match. `}Closes ${onDay(o.closing_datetime)}.`,
    }));
}

/** Bids whose buyer has opened them. tenders: the tender records, by id. */
export const openedNotices = (sent, tenders) =>
  sent.filter((b) => tenders[b.tenderId]?.bids_opened_at).map((b) => ({
    id: `opened:${b.tenderId}`, category: "tender", type: "info", to: "/opportunities/tenders?view=bids", timestamp: date(tenders[b.tenderId].bids_opened_at),
    title: "Your bid has been opened", message: `${b.issuerName} has opened the bids for ${b.tenderTitle}.`,
  }));

/** Tenders that have reached their closing time with bids still sealed. One the corporate closed itself isn't news. */
export const corporateNotices = (tenders, now = Date.now()) =>
  tenders.filter((t) => t.status === "published" && t.submission_method === "big" && !t.bids_opened_at && date(t.closing_datetime) <= now).map((t) => ({
    id: `closed:${t.id}:${date(t.closing_datetime).getTime()}`, category: "tender", type: "info", to: "/procurement/requests", timestamp: date(t.closing_datetime),
    title: "Your tender has closed", message: `${t.title} has closed. Open the bids when you're ready to compare them.`,
  }));

/** The buyers' side of recent bids, by tender id. A supplier may read any tender it has bid on. */
export function useTendersBidOn(sent) {
  const [asked, setAsked] = useState({});
  const recent = sent.filter((b) => Date.now() - date(b.sentAt) < 180 * DAY).map((b) => b.tenderId).sort().slice(0, 30).join(",");
  useEffect(() => {
    let live = true;
    if (!recent) { setAsked({}); return undefined; }
    Promise.all(recent.split(",").map((id) => getDoc(doc(db, "opportunities", id)).then((d) => [id, d.exists() ? d.data() : null]).catch(() => [id, null])))
      .then((rows) => live && setAsked(Object.fromEntries(rows)));
    return () => { live = false; };
  }, [recent]);
  return asked;
}

export function useSupplierNotices() {
  const sme = useSme();
  const profile = sme.profile || {};
  const { tenders, sent } = useCorporateTenders(sme.uid || null, !!sme.uid && mayBidForCorporates(profile, isNgoProfileData(profile)));
  const asked = useTendersBidOn(sent);
  const key = JSON.stringify([tenders.map((t) => [t.id, t.updated_at]), sent.map((b) => b.id), Object.keys(asked)]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => [...supplierNotices(tenders, sent, profile), ...openedNotices(sent, asked)], [key, sme.profile]);
}

// ---------- "No matches yet" on Preferred suppliers ----------
const waitKey = (uid) => `prism_waiting_for_match:${uid}`;
const readWait = (uid) => { try { return JSON.parse(localStorage.getItem(waitKey(uid))); } catch { return null; } };
const writeWait = (uid, v) => { try { localStorage.setItem(waitKey(uid), JSON.stringify(v)); } catch { /* storage unavailable: no notice */ } };

/** The corporate has been told "No matches yet": look again once a day until there is one. */
export const waitForMatch = (uid = auth.currentUser?.uid) => { if (uid) writeWait(uid, { checked: Date.now() }); };
export const matchCheckDue = (uid, now = Date.now()) => { const w = readWait(uid); return !!w && !w.found && now - (w.checked || 0) > DAY; };
export function matchesFound(uid, count, now = Date.now()) {
  if (readWait(uid)) writeWait(uid, count > 0 ? { found: count, at: now } : { checked: now });
}
export function matchNotice(uid) {
  const w = uid && readWait(uid);
  return w?.found ? [{
    id: `match:${w.at}`, category: "tender", type: "success", to: "/procurement/matches", timestamp: new Date(w.at),
    title: w.found === 1 ? "A supplier now matches you" : "Suppliers now match you", message: `${w.found} preferred ${w.found === 1 ? "supplier matches" : "suppliers match"} what you buy.`,
  }] : [];
}

export function useCorporateNotices(uid) {
  const [mine, setMine] = useState([]);
  useEffect(() => {
    setMine([]);
    if (!uid) return undefined;
    return onSnapshot(query(collection(db, "opportunities"), where("issuer_id", "==", uid)),
      (s) => setMine(s.docs.map((d) => ({ id: d.id, ...d.data() }))), (err) => console.error("[tenders] notices not loaded:", err));
  }, [uid]);
  return useMemo(() => corporateNotices(mine), [mine]);
}

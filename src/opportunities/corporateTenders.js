/**
 * Tenders that corporates publish from BIG Prism, and the bids SMEs/NGOs send back (agreed 24 Dec 2026).
 *   opportunities/{issuer}_{tender}            what suppliers may read. The corporate's own copy stays in bigPrism/{issuer}/tenders.
 *   tenderInvites/{issuer}_{tender}_{supplier} who was invited, when only preferred suppliers may see it. Kept apart so
 *                                              invited suppliers can't see who else was asked.
 *   tenderBids/{issuer}_{tender}_{supplier}    one bid for each supplier. Sealed: the corporate can read it only after the
 *                                              tender has closed and it has opened the bids, and then it can't reopen the tender.
 * The database rules enforce all of this (src/firestore.rules).
 */
import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch } from "firebase/firestore";
import { auth, db } from "../firebaseConfig";

export const TENDER_DOCUMENTS = [
  "Company Registration Certificate", "Tax Clearance Certificate", "B-BBEE Certificate", "COIDA Letter of Good Standing", "Bank Details Confirmation Letter",
  "Financial Statements", "Company Profile / Brochure", "Industry Accreditations", "Client references / Support Letters",
];
export const AUDIENCE_CHOICES = [
  ["big_ecosystem", "All matching SMEs/NGOs", "Every SME, and NGOs that earn income, can find it. Those it fits see it first."],
  ["preferred_suppliers", "Preferred suppliers only", "Only suppliers with an active passport and a match of 50% or more."],
];
export const RESPONSE_CHOICES = [["big", "Here on BIG"], ["portal", "On our own supplier page"], ["email", "By email"]];
const MAX_INVITES = 400;

export const publicId = (issuerId, tenderId) => `${issuerId}_${tenderId}`;
/** A South African date and time as one moment: "2027-01-15", "12:00". */
export const closingMoment = (date, time) => (date ? new Date(`${date}T${/^\d{2}:\d{2}$/.test(time || "") ? time : "12:00"}:00+02:00`) : null);
export const tenderCloses = (t = {}) => closingMoment((t.revisedDueDate || "").trim() || (t.dueDate || "").trim(), t.dueTime);

/** What still has to be filled in before suppliers can be shown the tender. Keyed by form field. */
export function publishGaps(t, now = Date.now()) {
  const gaps = {};
  const need = (k, text) => { if (!String(t[k] ?? "").trim()) gaps[k] = text; };
  need("tenderName", "Give the tender a name");
  need("overview", "Say what the work is");
  need("category", "Choose what you're buying");
  need("province", "Choose where the work is");
  const closes = tenderCloses(t);
  if (!closes || Number.isNaN(closes.getTime())) gaps.dueDate = "Choose a closing date";
  else if (closes.getTime() <= now) gaps.dueDate = "Choose a closing time that is still to come";
  if (t.respondBy === "portal" && !/^https:\/\/\S+\.\S+/.test(t.respondUrl || "")) gaps.respondUrl = "Give the full address, starting with https://";
  if (t.respondBy === "email" && !/^\S+@\S+\.\S+$/.test(t.respondEmail || "")) gaps.respondEmail = "Give the email address for bids";
  if (t.packUrl && !/^https:\/\/\S+\.\S+/.test(t.packUrl)) gaps.packUrl = "Give the full address, starting with https://";
  return gaps;
}

/** The supplier's version of a tender. Nothing internal (department, status notes, who was invited) goes in. */
export function publicTender(t, { issuerId, issuerName, savedBy }) {
  const by = t.respondBy || "big";
  const briefing = closingMoment(t.briefingDate, t.briefingTime || "10:00");
  return {
    type: "tender", source_channel: "big_prism", entity_type: "big_prism", issuer_id: issuerId, issuer_name: issuerName,
    title: t.tenderName.trim(), tender_number: (t.tenderNumber || "").trim(), category_name: t.category, industries: [t.category],
    country: "South Africa", province: t.province === "National" ? null : t.province, description_short: t.overview.trim(),
    returnables: t.documents || [], closing_datetime: Timestamp.fromDate(tenderCloses(t)),
    briefing_datetime: briefing ? Timestamp.fromDate(briefing) : null, briefing_required: !!(briefing && t.briefingRequired), briefing_location: briefing ? (t.briefingPlace || "").trim() : "",
    estimated_value_max: Number(t.value) > 0 ? Number(t.value) : null, currency: "ZAR",
    submission_method: by, submission_url: by === "portal" ? t.respondUrl.trim() : "", submission_email: by === "email" ? t.respondEmail.trim() : "",
    source_url: (t.packUrl || "").trim(), audience: t.audience || "big_ecosystem", status: t.statusOverride === "Closed" ? "closed" : "published", saved_by: savedBy,
  };
}

/**
 * Save the corporate's own copy and the suppliers' copy together: both are saved, or neither.
 * record: the tender as the corporate keeps it. preferredIds: who to invite when only preferred suppliers may see it.
 */
export async function savePublished({ record, issuerName, preferredIds = [], first }) {
  const uid = auth.currentUser.uid;
  const id = publicId(uid, record.id);
  const batch = writeBatch(db);
  batch.set(doc(db, "bigPrism", uid, "tenders", record.id), { ...JSON.parse(JSON.stringify(record)), ownerId: uid, savedBy: uid, savedAt: serverTimestamp() });
  const shared = { ...publicTender(record, { issuerId: uid, issuerName, savedBy: uid }), updated_at: serverTimestamp() };
  if (first) batch.set(doc(db, "opportunities", id), { ...shared, published_at: serverTimestamp() });
  else batch.update(doc(db, "opportunities", id), shared);
  preferredIds.slice(0, MAX_INVITES).forEach((supplierId) =>
    batch.set(doc(db, "tenderInvites", `${id}_${supplierId}`), { tenderId: id, issuerId: uid, supplierId, invitedAt: serverTimestamp() }));
  await batch.commit();
}

const iso = (v) => (v?.toDate ? v.toDate().toISOString() : v || null);
/** A stored tender in the shape the Tenders page uses, where every date is text. */
export const fromStore = (id, d, extra = {}) => ({
  target_segments: [], documents: [], returnables: [], industries: [], ...d, ...extra, id, corporate: true,
  closing_datetime: iso(d.closing_datetime), briefing_datetime: iso(d.briefing_datetime), published_at: iso(d.published_at), updated_at: iso(d.updated_at),
});
const bidFrom = (s) => ({ ...s.data(), id: s.id, sentAt: iso(s.data({ serverTimestamps: "estimate" }).sentAt), updatedAt: iso(s.data({ serverTimestamps: "estimate" }).updatedAt) });

/** The corporate tenders this SME/NGO may see, and the bids it has sent. */
export function useCorporateTenders(uid, allowed = true) {
  const [open, setOpen] = useState([]);
  const [invited, setInvited] = useState([]);
  const [sent, setSent] = useState([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setOpen([]); setInvited([]); setSent([]); setFailed(false);
    if (!uid) return undefined;
    const fail = (what) => (err) => { console.error(`[tenders] ${what} not loaded:`, err); setFailed(true); };
    let live = true;
    const stops = [onSnapshot(query(collection(db, "tenderBids"), where("bidderId", "==", uid)), (s) => setSent(s.docs.map(bidFrom)), fail("bids"))];
    if (allowed) {
      stops.push(onSnapshot(query(collection(db, "opportunities"), where("audience", "==", "big_ecosystem"), where("status", "==", "published")),
        (s) => setOpen(s.docs.map((d) => fromStore(d.id, d.data()))), fail("tenders")));
      stops.push(onSnapshot(query(collection(db, "tenderInvites"), where("supplierId", "==", uid)), async (s) => {
        // An invitation to a tender that has since closed can't be read any more; the others still show
        const rows = await Promise.all(s.docs.map((d) => getDoc(doc(db, "opportunities", d.data().tenderId)).then((t) => (t.exists() ? fromStore(t.id, t.data(), { invited: true }) : null)).catch(() => null)));
        if (live) setInvited(rows.filter(Boolean));
      }, fail("invitations")));
    }
    return () => { live = false; stops.forEach((f) => f()); };
  }, [uid, allowed]);
  const ids = new Set(invited.map((o) => o.id));
  return { tenders: [...invited, ...open.filter((o) => !ids.has(o.id))].filter((o) => o.issuer_id !== uid), sent, failed };
}

/**
 * The bids on each tender whose bids have been opened. Until then they are sealed: the database refuses them, so none are asked for.
 * openedIds: ids of the published tenders with opened bids.
 * Returns the bids by tender: a list once they have loaded, null if they couldn't be loaded, nothing while they are loading.
 */
export function useBidsReceived(uid, openedIds, onError) {
  const [bids, setBids] = useState({});
  const key = [...openedIds].sort().join(",");
  useEffect(() => {
    setBids({});
    if (!uid || !key) return undefined;
    const stops = key.split(",").map((id) => onSnapshot(query(collection(db, "tenderBids"), where("issuerId", "==", uid), where("tenderId", "==", id)),
      (s) => setBids((all) => ({ ...all, [id]: s.docs.map(bidFrom) })), (err) => { console.error("[tenders] bids not loaded:", err); setBids((all) => ({ ...all, [id]: null })); onError?.(); }));
    return () => stops.forEach((f) => f());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, key]);
  return bids;
}

/**
 * How the suppliers' copies stand, by tender: { status, opened }. BIG sets status to removed when it takes one down.
 * opened is true only once the database has confirmed it (bids_opened_at is null until then). Asking for the bids any sooner is refused.
 */
export function useMyPublished(uid) {
  const [mine, setMine] = useState({});
  useEffect(() => {
    setMine({});
    if (!uid) return undefined;
    return onSnapshot(query(collection(db, "opportunities"), where("issuer_id", "==", uid)),
      (s) => setMine(Object.fromEntries(s.docs.map((d) => [d.id, { status: d.data().status, opened: !!d.data().bids_opened_at }]))), (err) => console.error("[tenders] published copies not loaded:", err));
  }, [uid]);
  return mine;
}

/** Opens the sealed bids. The database allows it only after the tender has closed, and it can't be undone. */
export async function openBids(id) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) throw new Error("offline");
  await updateDoc(doc(db, "opportunities", id), { bids_opened_at: serverTimestamp(), updated_at: serverTimestamp(), saved_by: auth.currentUser.uid });
}

/** "R1 250 000,50", "1,250,000.50" or "1250000" as a number of rand; null when it isn't one amount. */
export function rand(text) {
  let s = String(text ?? "").replace(/[R\s\u00a0]/gi, "");
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) s = s.replace(/,/g, "");
  else if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(",", ".");
  return /^\d+(\.\d{1,2})?$/.test(s) && Number(s) > 0 ? Number(s) : null;
}
export const showRand = (n) => (Number.isFinite(Number(n)) && n !== null ? `R${Number(n).toLocaleString("en-ZA", { maximumFractionDigits: 2 }).replace(/[\u00a0\u202f,](?=\d{3})/g, " ")}` : "Not given");

/** Bid documents are links to files already in BIG's storage. Anything else a bid carries is never shown as a link. */
export const isBigFile = (url) => /^https:\/\/firebasestorage\.googleapis\.com\//.test(String(url || ""));

export async function sendBid({ tender, bidderName, price, message, documents, before }) {
  const uid = auth.currentUser.uid;
  if (typeof navigator !== "undefined" && navigator.onLine === false) throw new Error("offline");
  const ref = doc(db, "tenderBids", `${tender.id}_${uid}`);
  const answer = { price, message: message.trim(), documents, updatedAt: serverTimestamp() };
  if (before) await updateDoc(ref, answer);
  else await setDoc(ref, { tenderId: tender.id, issuerId: tender.issuer_id, bidderId: uid, bidderName, tenderTitle: tender.title, issuerName: tender.issuer_name, sentAt: serverTimestamp(), ...answer });
}
export const withdrawBid = (tenderId) => deleteDoc(doc(db, "tenderBids", `${tenderId}_${auth.currentUser.uid}`));

/** BIG admin: every corporate tender, and taking one down or putting it back. */
export function useAllCorporateTenders() {
  const [rows, setRows] = useState({ list: null, failed: false });
  useEffect(() => onSnapshot(query(collection(db, "opportunities"), where("source_channel", "==", "big_prism")),
    (s) => setRows({ list: s.docs.map((d) => fromStore(d.id, d.data())), failed: false }), () => setRows({ list: [], failed: true })), []);
  return rows;
}
export const setTakenDown = (id, down) => updateDoc(doc(db, "opportunities", id), { status: down ? "removed" : "published", updated_at: serverTimestamp() });

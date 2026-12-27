/**
 * Company meetings and their actions: governanceCalendar/{owner}, one document with a meetings list. My Calendar,
 * the Growth tools pages and the Growth Suite all read and write this one record, so nothing is copied across.
 * Changes run in a transaction on the newest copy, so two people working at once don't undo each other.
 */
import { collection, doc, getDocs, onSnapshot, query, runTransaction, where } from "firebase/firestore";
import { auth, db } from "../../firebaseConfig";

const ref = (ownerId) => doc(db, "governanceCalendar", ownerId);

export function watchMeetings(ownerId, onData, onError) {
  try { return onSnapshot(ref(ownerId), (s) => onData(s.exists() ? s.data().meetings || [] : []), onError); }
  catch (e) { onError(e); return () => {}; }
}

/** `change` gets the newest meetings list and returns the new one. */
export function changeMeetings(ownerId, change) {
  const user = auth.currentUser;
  if (!user) return Promise.reject(new Error("Sign in to change company meetings."));
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref(ownerId));
    const meetings = change(snap.exists() ? snap.data().meetings || [] : []);
    tx.set(ref(ownerId), { meetings, updatedAt: new Date().toISOString(), userId: ownerId, updatedBy: user.uid }, { merge: true });
  });
}

/** People with their own sign-in on the company account: [{ uid, name, email }]. The signed-in person is always there. */
export async function loadTeam(resolveOwner) {
  const user = auth.currentUser;
  if (!user) return [];
  const me = { uid: user.uid, name: user.displayName || "", email: user.email || "" };
  try {
    const { companyId } = await resolveOwner(user.uid);
    if (!companyId) return [me];
    const snap = await getDocs(query(collection(db, "users"), where("companyId", "==", companyId)));
    const team = snap.docs.map((d) => { const x = d.data(); return { uid: d.id, name: x.fullName || x.name || x.displayName || "", email: x.email || "" }; });
    return team.some((t) => t.uid === me.uid) ? team : [me, ...team];
  } catch { return [me]; }
}

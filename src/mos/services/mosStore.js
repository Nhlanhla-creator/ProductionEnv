/**
 * mos/services/mosStore.js
 *
 * The only place MOS code talks to Firestore. Everything goes through mosDb(), so moving
 * MOS data to another database later (for example africa-south1) is a change here only.
 */
import { collection, doc, getDoc, getDocs, writeBatch } from "firebase/firestore";
import { db, auth } from "../../firebaseConfig";
import { MOS_ROOT, MOS_SECTIONS, MOS_STATE, mosSwitch } from "../models/store";
import { migrateGovernanceCalendar, MIGRATION_ID } from "../models/governanceMigration";

export const mosDb = () => db;

export const companyRef = (companyId) => doc(mosDb(), MOS_ROOT, companyId);
export const sectionRef = (companyId, section) => collection(mosDb(), MOS_ROOT, companyId, section);
/** Saved Growth Suite records (preview/session.js). */
export const stateRef = (companyId) => collection(mosDb(), MOS_ROOT, companyId, MOS_STATE);
export const recordRef = (companyId, section, id) => doc(mosDb(), MOS_ROOT, companyId, section, id);

/** True only when an admin has switched the company on (Ocean Blue Mine is the pilot). */
export async function getMosSwitch(companyId) {
  if (!companyId) return mosSwitch(null);
  try {
    const snap = await getDoc(companyRef(companyId));
    return mosSwitch(snap.exists() ? snap.data() : null);
  } catch {
    // No read access, or offline: treat as off so the current Growth Suite screens show.
    return mosSwitch(null);
  }
}

export async function listSection(companyId, section) {
  const snap = await getDocs(sectionRef(companyId, section));
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
}

const WRITE_LIMIT = 450; // Firestore allows 500 writes per batch; keep a margin for the log entries.

/**
 * Brings anything new from governanceCalendar/{companyId} into the MOS tree. Records already
 * in the MOS are skipped, never overwritten, so it is safe to run as often as needed.
 * The source document is not changed.
 */
export async function syncGovernanceCalendar(companyId) {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in before bringing in your RAPs.");
  const source = await getDoc(doc(mosDb(), "governanceCalendar", companyId));
  const out = migrateGovernanceCalendar(source.exists() ? source.data() : null, { companyId, migratedBy: user.uid });

  const sections = [
    [MOS_SECTIONS.MEETINGS, out.meetings],
    [MOS_SECTIONS.MEETING_INSTANCES, out.instances],
    [MOS_SECTIONS.ACTIONS, out.actions],
  ];
  const existing = await Promise.all(sections.map(([section]) => listSection(companyId, section)));
  const writes = [];
  const added = {};
  sections.forEach(([section, records], i) => {
    const have = new Set(existing[i].map((r) => r.id));
    const fresh = records.filter((r) => !have.has(r.id));
    added[section] = fresh.length;
    fresh.forEach((r) => writes.push([section, r]));
  });
  for (let i = 0; i < writes.length; i += WRITE_LIMIT) {
    const batch = writeBatch(mosDb());
    writes.slice(i, i + WRITE_LIMIT).forEach(([section, { id, ...data }]) => batch.set(recordRef(companyId, section, id), data));
    await batch.commit();
  }
  const at = out.summary.at;
  if (writes.length) {
    const log = writeBatch(mosDb());
    log.set(recordRef(companyId, MOS_SECTIONS.MIGRATIONS, `gc_sync_${at.replace(/[^0-9]/g, "")}`),
      { companyId, updatedBy: user.uid, at, migrationId: MIGRATION_ID, added, skipped: out.summary.skipped });
    log.set(doc(sectionRef(companyId, MOS_SECTIONS.AUDIT_LOG)),
      { companyId, actor: user.uid, at, event: "governance_sync", detail: { added } });
    await log.commit();
  }
  return { added, summary: await getMosSummary(companyId) };
}

/** What the company has in the MOS so far. */
export async function getMosSummary(companyId) {
  const [meetings, instances, actions] = await Promise.all([
    listSection(companyId, MOS_SECTIONS.MEETINGS),
    listSection(companyId, MOS_SECTIONS.MEETING_INSTANCES),
    listSection(companyId, MOS_SECTIONS.ACTIONS),
  ]);
  return {
    counts: { meetings: meetings.length, instances: instances.length, actions: actions.length },
    unlinkedOwners: actions.filter((a) => !a.byWhom).length,
    legacyDoneWithoutEvidence: actions.filter((a) => a.legacyClosedWithoutEvidence).length,
  };
}

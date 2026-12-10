/**
 * mos/services/mosStore.js
 *
 * The only place MOS code talks to Firestore. Everything goes through mosDb(), so moving
 * MOS data to another database later (for example africa-south1) is a change here only.
 */
import { collection, doc, getDoc, getDocs, writeBatch } from "firebase/firestore";
import { db, auth } from "../../firebaseConfig";
import { MOS_ROOT, MOS_SECTIONS, mosSwitch } from "../models/store";
import { migrateGovernanceCalendar, MIGRATION_ID } from "../models/governanceMigration";

export const mosDb = () => db;

export const companyRef = (companyId) => doc(mosDb(), MOS_ROOT, companyId);
export const sectionRef = (companyId, section) => collection(mosDb(), MOS_ROOT, companyId, section);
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
 * Copies governanceCalendar/{companyId} into the MOS tree. Runs once per company: if the
 * migration record exists it stops, so edits made in the MOS are never overwritten.
 * The source document is not changed.
 */
export async function runGovernanceMigration(companyId) {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in before running the migration.");
  const done = await getDoc(recordRef(companyId, MOS_SECTIONS.MIGRATIONS, MIGRATION_ID));
  if (done.exists()) return { alreadyRun: true, summary: done.data() };

  const source = await getDoc(doc(mosDb(), "governanceCalendar", companyId));
  const out = migrateGovernanceCalendar(source.exists() ? source.data() : null, { companyId, migratedBy: user.uid });

  const writes = [
    ...out.meetings.map((r) => [MOS_SECTIONS.MEETINGS, r]),
    ...out.instances.map((r) => [MOS_SECTIONS.MEETING_INSTANCES, r]),
    ...out.actions.map((r) => [MOS_SECTIONS.ACTIONS, r]),
  ];
  for (let i = 0; i < writes.length; i += WRITE_LIMIT) {
    const batch = writeBatch(mosDb());
    writes.slice(i, i + WRITE_LIMIT).forEach(([section, { id, ...data }]) => batch.set(recordRef(companyId, section, id), data));
    await batch.commit();
  }
  // Written last: if a batch above fails, the migration can simply be run again.
  const finish = writeBatch(mosDb());
  finish.set(recordRef(companyId, MOS_SECTIONS.MIGRATIONS, MIGRATION_ID), { ...out.summary, updatedBy: user.uid });
  finish.set(doc(sectionRef(companyId, MOS_SECTIONS.AUDIT_LOG)), {
    companyId, actor: user.uid, at: out.summary.at, event: "migration", detail: { migrationId: MIGRATION_ID, counts: out.summary.counts },
  });
  await finish.commit();
  return { alreadyRun: false, summary: out.summary };
}

/** The migration record, or null if the company hasn't brought its RAPs in yet. */
export async function getGovernanceMigration(companyId) {
  if (!companyId) return null;
  const snap = await getDoc(recordRef(companyId, MOS_SECTIONS.MIGRATIONS, MIGRATION_ID));
  return snap.exists() ? snap.data() : null;
}

/**
 * mos/models/governanceMigration.js
 *
 * Copies a company's current Growth Suite RAP data (governanceCalendar/{uid}, one document
 * with a meetings array) into MOS records. Pure: it returns the records to write and never
 * touches Firestore. The source document is left unchanged, so the current screens keep
 * working until a company is switched over.
 *
 * IDs are built from the source IDs, so running it twice gives the same records.
 */

import { ACTION_STATUS } from "./actionRegister";
import { safeId } from "./store";

export const MIGRATION_ID = "governanceCalendar_v1";

const LEGACY_STATUS = Object.freeze({
  "Not Done": ACTION_STATUS.OPEN,
  "In Progress": ACTION_STATUS.IN_PROGRESS,
  Done: ACTION_STATUS.DONE,
});

const day = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
};

/** Splits "one item per line" text into a list. */
const lines = (text) => String(text || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

export function migrateAction(action, meetingId, { companyId, migratedBy, at }) {
  const status = LEGACY_STATUS[action.status] || ACTION_STATUS.OPEN;
  // Every MOS action needs a due date. Old actions without one get the day they were raised.
  const original = day(action.originalDueDate !== undefined && action.originalDueDate !== null ? action.originalDueDate : action.dueDate)
    || day(action.createdAt) || day(at);
  const current = day(action.dueDate);
  const history = [{ at: action.createdAt || at, event: "raised" }];
  (action.dueDateChanges || []).forEach((c) => history.push({ at: c.changedOn, event: "date_revised", from: day(c.from), to: day(c.to), reason: "Moved in the Growth Suite (no reason recorded)" }));
  history.push({ at, event: "migrated", by: migratedBy });
  return {
    id: safeId("gc", meetingId, action.id),
    companyId,
    action: String(action.title || "").trim() || "(no description)",
    description: action.description || "",
    // The Growth Suite stored a name, not a user. Planners link it to a person after migration.
    byWhom: null,
    byWhomName: action.assignedTo || "",
    category: action.category || null,
    byWhen: original,
    dueDateAssumed: !day(action.originalDueDate) && !day(action.dueDate),
    revisedDate: current && current !== original ? current : null,
    slips: Math.max((action.dueDateChanges || []).length, current && current !== original ? 1 : 0),
    status,
    evidence: [],
    checkedBy: null,
    // Actions marked Done before the MOS had no evidence. Kept as done, flagged so reports can tell.
    legacyClosedWithoutEvidence: status === ACTION_STATUS.DONE,
    archived: action.archived === true,
    meetingId: safeId("gc", meetingId),
    link: { kind: "meeting_item", id: safeId("gc", meetingId) },
    history,
    source: { collection: "governanceCalendar", meetingId, actionId: action.id || null },
    createdAt: action.createdAt || at,
    updatedAt: at,
    updatedBy: migratedBy,
  };
}

export function migrateMeeting(meeting, { companyId, migratedBy, at }) {
  const id = safeId("gc", meeting.id);
  return {
    id,
    companyId,
    title: meeting.title || "(untitled meeting)",
    category: meeting.category || meeting.department || null,
    departments: meeting.departments || [],
    // 7Ps as captured today; Participants, Process and Pay-off get their own fields in the MOS screens.
    purpose: meeting.purpose || "",
    agenda: meeting.agenda || "",
    preparation: meeting.preparations || "",
    participants: meeting.participants || [],
    recurrence: meeting.isRecurring ? meeting.recurrencePattern || "custom" : "none",
    recurrenceCustom: meeting.recurrenceCustom || null,
    tier: null,
    lookingBack: { highlights: lines(meeting.highlights), lowlights: lines(meeting.lowlights) },
    lookingForward: { opportunities: lines(meeting.opportunities), priorities: lines(meeting.priorities) },
    source: { collection: "governanceCalendar", meetingId: meeting.id },
    createdAt: meeting.createdAt || at,
    updatedAt: at,
    updatedBy: migratedBy,
  };
}

export function migrateInstance(instance, meetingId, { companyId, migratedBy, at }) {
  return {
    id: safeId("gc", meetingId, instance.instanceId || instance.date),
    companyId,
    meetingId: safeId("gc", meetingId),
    date: instance.date || null,
    time: instance.time || null,
    status: instance.status || "scheduled",
    updatedAt: at,
    updatedBy: migratedBy,
  };
}

/**
 * Builds every record for one company.
 * Returns { meetings, instances, actions, summary } where each item has an id.
 */
export function migrateGovernanceCalendar(sourceDoc, { companyId, migratedBy, at = new Date().toISOString() }) {
  if (!companyId) throw new Error("companyId is required.");
  if (!migratedBy) throw new Error("migratedBy is required.");
  const ctx = { companyId, migratedBy, at };
  const meetings = [];
  const instances = [];
  const actions = [];
  const skipped = [];
  (sourceDoc?.meetings || []).forEach((m) => {
    if (!m || !m.id) { skipped.push({ reason: "meeting without an id", title: m?.title }); return; }
    meetings.push(migrateMeeting(m, ctx));
    (m.instances || []).forEach((i) => instances.push(migrateInstance(i, m.id, ctx)));
    (m.actions || []).forEach((a) => {
      if (!a || !a.id) { skipped.push({ reason: "action without an id", meetingId: m.id }); return; }
      actions.push(migrateAction(a, m.id, ctx));
    });
  });
  return {
    meetings,
    instances,
    actions,
    summary: {
      migrationId: MIGRATION_ID,
      companyId,
      migratedBy,
      at,
      counts: { meetings: meetings.length, instances: instances.length, actions: actions.length },
      legacyDoneWithoutEvidence: actions.filter((a) => a.legacyClosedWithoutEvidence).length,
      unlinkedOwners: actions.filter((a) => !a.byWhom).length,
      skipped,
    },
  };
}

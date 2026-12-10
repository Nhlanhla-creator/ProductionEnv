/**
 * mos/models/actionRegister.js
 *
 * One action register for every RAP and meeting (Review column; BIG Academy ME01).
 * Six core fields: action, by whom, by when, revised date, status, evidence.
 * An action closes only when its evidence has been checked.
 *
 * Pure functions: they return new objects and never write to Firestore.
 */

export const ACTION_STATUS = Object.freeze({
  OPEN: "open",
  IN_PROGRESS: "in_progress",
  AT_RISK: "at_risk",
  DONE: "done",
  CANCELLED: "cancelled",
});

export const LINK_KINDS = Object.freeze(["kpi", "lowlight", "issue", "risk", "priority", "improvement", "meeting_item"]);

/** Verbs that can be answered yes or no, and verbs that can't (RAP reviewer pack). */
export const EFFECTIVE_VERBS = Object.freeze([
  "complete", "submit", "implement", "confirm", "deliver", "inspect", "revise", "increase", "decrease",
  "replace", "install", "repair", "order", "issue", "train", "appoint", "approve", "publish", "close",
  "agree", "update", "send", "book", "schedule", "remove", "fit", "service", "test", "sign",
]);
export const INEFFECTIVE_VERBS = Object.freeze([
  "discuss", "investigate", "assess", "debate", "consider", "progress", "review", "look", "talk", "follow", "explore", "check on",
]);

const DAY = 86400000;
const toDate = (d) => (d instanceof Date ? d : new Date(d));
const isoDay = (d) => toDate(d).toISOString().slice(0, 10);

/** Checks that an action starts with a verb that can be checked. */
export function checkActionWording(text) {
  const words = String(text || "").trim().toLowerCase().replace(/[^a-z\s-]/g, " ").split(/\s+/).filter(Boolean);
  if (!words.length) return { ok: false, verb: null, issue: "Write the action." };
  const first = words[0];
  const firstTwo = words.slice(0, 2).join(" ");
  if (INEFFECTIVE_VERBS.includes(first) || INEFFECTIVE_VERBS.includes(firstTwo)) {
    return { ok: false, verb: first, issue: `"${first}" can't be answered yes or no. Start with a verb such as complete, confirm or deliver.` };
  }
  if (!EFFECTIVE_VERBS.includes(first)) {
    return { ok: true, verb: first, issue: null, note: "Verb not in the effective list; check the action can be answered yes or no." };
  }
  return { ok: true, verb: first, issue: null };
}

export function createAction({ text, ownerUid, ownerRole = null, dueDate, link = null, rapId = null, tier = null, expectedEffect = null, raisedAt = new Date() }) {
  if (!text || !String(text).trim()) throw new Error("An action needs a description.");
  if (!ownerUid) throw new Error("An action needs an owner (by whom).");
  if (!dueDate || Number.isNaN(toDate(dueDate).getTime())) throw new Error("An action needs a due date (by when).");
  if (link && !LINK_KINDS.includes(link.kind)) throw new Error(`Unknown link kind "${link.kind}".`);
  return {
    action: String(text).trim(),
    byWhom: ownerUid,
    ownerRole,
    byWhen: isoDay(dueDate),
    revisedDate: null,
    status: ACTION_STATUS.OPEN,
    evidence: [],
    link,
    rapId,
    tier,
    expectedEffect,
    slips: 0,
    history: [{ at: toDate(raisedAt).toISOString(), event: "raised" }],
    wording: checkActionWording(text),
  };
}

/** The date the action is currently due: the revised date if there is one. */
export const currentDue = (a) => a.revisedDate || a.byWhen;

/** Moves the due date. The original date is kept and each move counts as a slip. */
export function reviseDate(action, newDate, reason, at = new Date()) {
  if (!reason || !String(reason).trim()) throw new Error("Give a reason for moving the date.");
  return {
    ...action,
    revisedDate: isoDay(newDate),
    slips: action.slips + 1,
    history: [...action.history, { at: toDate(at).toISOString(), event: "date_revised", from: currentDue(action), to: isoDay(newDate), reason }],
  };
}

/** Closes an action. Requires at least one piece of evidence and the person who checked it. */
export function closeAction(action, { evidence, checkedBy, at = new Date() }) {
  const items = [...action.evidence, ...(evidence || [])];
  if (!items.length) throw new Error("Add evidence before closing the action.");
  if (!checkedBy) throw new Error("The evidence must be checked before the action closes.");
  return {
    ...action,
    evidence: items,
    status: ACTION_STATUS.DONE,
    closedAt: toDate(at).toISOString(),
    checkedBy,
    history: [...action.history, { at: toDate(at).toISOString(), event: "closed", checkedBy }],
  };
}

export function isOverdue(action, today = new Date()) {
  if ([ACTION_STATUS.DONE, ACTION_STATUS.CANCELLED].includes(action.status)) return false;
  return isoDay(today) > currentDue(action);
}

/** True when closed on or before its original due date. */
export function closedOnTime(action) {
  return action.status === ACTION_STATUS.DONE && action.closedAt && action.closedAt.slice(0, 10) <= action.byWhen;
}

/**
 * Reasons to escalate an action to the tier above (Review column):
 *  - it needs authority or money the owner doesn't have
 *  - it has been missed twice (two or more slips, or overdue after one slip)
 *  - the KPI it serves has been red for three periods or more
 */
export function escalationReasons(action, { today = new Date(), needsAuthority = false, kpiRedPeriods = 0 } = {}) {
  const reasons = [];
  if (needsAuthority) reasons.push("needs_authority");
  if (action.slips >= 2 || (action.slips >= 1 && isOverdue(action, today))) reasons.push("missed_twice");
  if (kpiRedPeriods >= 3) reasons.push("persistent_red");
  return reasons;
}

/** Days until (positive) or since (negative) the current due date. */
export function daysToDue(action, today = new Date()) {
  return Math.round((Date.parse(currentDue(action)) - Date.parse(isoDay(today))) / DAY);
}

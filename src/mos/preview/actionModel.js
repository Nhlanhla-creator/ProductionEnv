/**
 * The one action register. An action raised in the Growth Suite is saved in actions:register; an action raised in a
 * company meeting stays in that meeting. Both show in the same register, and a change goes back to where the action
 * lives, so there is never a second copy.
 */
import { dueDateEditFields } from "../../smses/MyGrowthTools/shared/actionDueDates";
import { functionOf, tierOf } from "./meetingList";

export const dayLabel = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-ZA", { day: "numeric", month: "short" }) : "No date");
const isoOf = (v) => { const m = /^\d{4}-\d{2}-\d{2}/.exec(String(v || "")); return m ? m[0] : ""; };

/** Next free number, so two actions never share one. */
export const nextId = (list) => `A-${Math.max(119, ...list.map((a) => Number((/^A-(\d+)$/.exec(a.id) || [])[1]) || 0)) + 1}`;

export function fromMeetingAction(a, m) {
  const due = isoOf(a.dueDate), original = isoOf(a.originalDueDate) || due;
  return {
    id: `M-${String(a.id).replace(/[^a-zA-Z0-9]/g, "").slice(-5).toUpperCase()}`, home: { meetingId: m.id, actionId: a.id },
    text: a.title || "(no description)", owner: a.assignedTo || "Unassigned", ownerUid: a.ownerUid || null,
    module: functionOf(m), tier: tierOf(m), source: m.title || "Company meeting",
    due: dayLabel(due), dueISO: due, original: dayLabel(original), originalISO: original,
    slips: (a.dueDateChanges || []).length, status: ["Done", "completed"].includes(a.status) ? "done" : "open", evidence: !!a.evidenceNote, evidenceNote: a.evidenceNote || "",
  };
}
export const meetingActions = (meetings) => meetings.flatMap((m) => (m.actions || []).filter((a) => a && a.id && !a.archived).map((a) => fromMeetingAction(a, m)));

/** Show an owner who has an account by the name on that account, so a changed name or a saved email address corrects itself. */
export const named = (actions, team = []) => actions.map((a) => { const t = a.ownerUid && team.find((x) => x.uid === a.ownerUid); return t && t.name && t.name !== a.owner ? { ...a, owner: t.name } : a; });

/** `patch`: { owner, ownerUid, dueISO, reason, close: "evidence text", reopen } */
export function changeOwn(a, patch, at = new Date().toISOString()) {
  const out = { ...a }, log = [...(a.history || [])];
  if (patch.owner && patch.owner !== a.owner) { log.push({ at, event: "owner", from: a.owner, to: patch.owner }); Object.assign(out, { owner: patch.owner, ownerUid: patch.ownerUid || null }); }
  if (patch.dueISO && patch.dueISO !== a.dueISO) {
    log.push({ at, event: "date", from: a.dueISO || a.due, to: patch.dueISO, reason: patch.reason || "" });
    Object.assign(out, { dueISO: patch.dueISO, due: dayLabel(patch.dueISO), slips: (a.slips || 0) + 1 });
  }
  if (patch.close) { log.push({ at, event: "closed", evidence: patch.close }); Object.assign(out, { status: "done", evidence: true, evidenceNote: patch.close }); }
  if (patch.reopen) { log.push({ at, event: "reopened" }); Object.assign(out, { status: "open", evidence: false, evidenceNote: "" }); }
  return { ...out, history: log };
}

/** The same change on an action that lives in a company meeting, in that record's own fields. */
export function changeInMeetings(meetings, home, patch, at = new Date().toISOString()) {
  let found = false;
  const next = meetings.map((m) => (m.id !== home.meetingId ? m : { ...m, actions: (m.actions || []).map((a) => {
    if (a.id !== home.actionId) return a;
    found = true;
    const out = { ...a, updatedAt: at };
    if (patch.owner) Object.assign(out, { assignedTo: patch.owner, ownerUid: patch.ownerUid || null });
    if (patch.dueISO && patch.dueISO !== isoOf(a.dueDate)) Object.assign(out, { dueDate: patch.dueISO, ...dueDateEditFields(a, patch.dueISO), dateReason: patch.reason || "" });
    if (patch.close) Object.assign(out, { status: "Done", evidenceNote: patch.close });
    if (patch.reopen) Object.assign(out, { status: "In Progress", evidenceNote: "" });
    return out;
  }) }));
  if (!found) throw new Error("This action is no longer in its meeting.");
  return next;
}

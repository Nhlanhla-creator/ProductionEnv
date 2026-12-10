/**
 * mos/models/maintenance.js
 *
 * Maintenance MOS rules for release 1:
 *  - work order lifecycle and what each step requires
 *  - backlog in crew-weeks, split ready and waiting
 *  - next service due from meters
 *  - planned work ratio
 */

export const WORK_ORDER_STATUS = Object.freeze({
  REQUESTED: "requested",
  APPROVED: "approved",
  PLANNED: "planned",
  READY: "ready",
  SCHEDULED: "scheduled",
  IN_PROGRESS: "in_progress",
  COMPLETED: "completed",
  CLOSED: "closed",
  CANCELLED: "cancelled",
});

const W = WORK_ORDER_STATUS;

const NEXT = Object.freeze({
  [W.REQUESTED]: [W.APPROVED, W.CANCELLED],
  [W.APPROVED]: [W.PLANNED, W.CANCELLED],
  [W.PLANNED]: [W.READY, W.CANCELLED],
  [W.READY]: [W.SCHEDULED, W.CANCELLED],
  [W.SCHEDULED]: [W.IN_PROGRESS, W.READY, W.CANCELLED],
  [W.IN_PROGRESS]: [W.COMPLETED],
  [W.COMPLETED]: [W.CLOSED, W.IN_PROGRESS],
  [W.CLOSED]: [],
  [W.CANCELLED]: [],
});

/** Breakdowns skip straight to in progress: reactive work can't wait for planning. */
export function canTransition(workOrder, to) {
  const from = workOrder.status;
  if (workOrder.planned === false && workOrder.breakdown && from === W.REQUESTED && to === W.IN_PROGRESS) return true;
  return (NEXT[from] || []).includes(to);
}

/** What is missing before a work order can move to `to`. Empty array means it can move. */
export function missingFor(workOrder, to) {
  const missing = [];
  if (to === W.APPROVED && !workOrder.priority) missing.push("priority");
  if (to === W.PLANNED) {
    if (!(workOrder.estimatedHours > 0)) missing.push("estimatedHours");
    if (!workOrder.tasks?.length && !workOrder.standardJobId) missing.push("tasks or standardJobId");
  }
  if (to === W.READY && workOrder.partsRequired && !workOrder.partsKitted) missing.push("partsKitted");
  if (to === W.SCHEDULED && !workOrder.scheduledFor) missing.push("scheduledFor");
  if (to === W.COMPLETED) {
    if (!(workOrder.actualHours > 0)) missing.push("actualHours");
    if (!workOrder.componentCode) missing.push("componentCode");
    if (workOrder.planned === false) {
      if (!workOrder.failureMode) missing.push("failureMode");
      if (!workOrder.cause) missing.push("cause");
    }
  }
  if (to === W.CLOSED) {
    if (!workOrder.evidence?.length) missing.push("evidence");
    if (!workOrder.checkedBy) missing.push("checkedBy");
  }
  return missing;
}

export function transition(workOrder, to, { by, at = new Date() } = {}) {
  if (!canTransition(workOrder, to)) throw new Error(`A work order can't move from ${workOrder.status} to ${to}.`);
  const missing = missingFor(workOrder, to);
  if (missing.length) throw new Error(`Before moving to ${to}, add: ${missing.join(", ")}.`);
  return {
    ...workOrder,
    status: to,
    history: [...(workOrder.history || []), { at: new Date(at).toISOString(), from: workOrder.status, to, by: by || null }],
  };
}

const BACKLOG_STATES = [W.APPROVED, W.PLANNED, W.READY, W.SCHEDULED];

/**
 * Backlog in crew-weeks: estimated labour hours of approved work not yet
 * started, divided by weekly crew capacity. Ready = ready or scheduled.
 */
export function backlogCrewWeeks(workOrders, weeklyCrewHours) {
  if (!(weeklyCrewHours > 0)) throw new Error("Weekly crew capacity must be more than zero.");
  let ready = 0;
  let waiting = 0;
  for (const wo of workOrders) {
    if (!BACKLOG_STATES.includes(wo.status)) continue;
    const h = Number(wo.estimatedHours) || 0;
    if (wo.status === W.READY || wo.status === W.SCHEDULED) ready += h;
    else waiting += h;
  }
  const round = (x) => Math.round(x * 100) / 100;
  return {
    total: round((ready + waiting) / weeklyCrewHours),
    ready: round(ready / weeklyCrewHours),
    waiting: round(waiting / weeklyCrewHours),
  };
}

/** Is the backlog inside the healthy range (illustrative default 2 to 4 crew-weeks)? */
export function backlogStatus(weeks, range = { min: 2, max: 4 }) {
  if (weeks < range.min) return "too_low";
  if (weeks > range.max) return "too_high";
  return "healthy";
}

/**
 * Next service due from meters.
 * lastDoneMeter: meter at last service; intervalHours: service interval;
 * currentMeter: latest reading; hoursPerDay: planned hours a day from the production plan.
 */
export function nextServiceDue({ lastDoneMeter, intervalHours, currentMeter, hoursPerDay = null, alertWithinHours = 50 }) {
  const dueMeter = lastDoneMeter + intervalHours;
  const hoursRemaining = dueMeter - currentMeter;
  return {
    dueMeter,
    hoursRemaining,
    overdue: hoursRemaining < 0,
    alert: hoursRemaining <= alertWithinHours,
    daysRemaining: hoursPerDay > 0 ? Math.floor(hoursRemaining / hoursPerDay) : null,
  };
}

/** Planned maintenance hours divided by all maintenance hours, from completed or closed work orders. */
export function plannedWorkRatio(workOrders) {
  let planned = 0;
  let total = 0;
  for (const wo of workOrders) {
    if (![W.COMPLETED, W.CLOSED].includes(wo.status)) continue;
    const h = Number(wo.actualHours) || 0;
    total += h;
    if (wo.planned) planned += h;
  }
  return { numerator: planned, denominator: total, value: total ? Math.round((planned / total) * 10000) / 100 : null };
}

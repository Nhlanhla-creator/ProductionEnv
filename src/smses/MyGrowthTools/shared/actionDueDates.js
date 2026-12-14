/**
 * Keeps an action's due-date history when its due date changes.
 *
 * Before this, editing a due date overwrote it, so the original promise was lost
 * and slippage couldn't be counted. Now:
 *   - originalDueDate: the first due date the action ever had (never changes)
 *   - dueDateChanges:  every change, oldest first: { from, to, changedOn }
 *   - revisedDate:     unchanged meaning, the day of the latest change
 *
 * Used by RapsActions, RapsOverview and GovernanceCalendar so all three behave
 * the same way.
 */

const isoDay = (d = new Date()) => new Date(d).toISOString().split("T")[0];

/** Fields to set on a new action. */
export function newActionDueFields(dueDate) {
  return { originalDueDate: dueDate || null, dueDateChanges: [], revisedDate: null };
}

/**
 * Fields to merge into an edited action. If the due date is unchanged, the
 * existing history is kept exactly as it was.
 */
export function dueDateEditFields(action, newDueDate, today = new Date()) {
  const from = action.dueDate || null;
  const to = newDueDate || null;
  const originalDueDate = action.originalDueDate !== undefined ? action.originalDueDate : from;
  if (from === to) {
    return {
      originalDueDate,
      dueDateChanges: action.dueDateChanges || [],
      revisedDate: action.revisedDate || null,
    };
  }
  const changedOn = isoDay(today);
  return {
    originalDueDate,
    dueDateChanges: [...(action.dueDateChanges || []), { from, to, changedOn }],
    revisedDate: changedOn,
  };
}

/** How many times the due date has moved. */
export const dueDateSlips = (action) => (action.dueDateChanges || []).length;

/** True when the current due date differs from the original promise. */
export const dueDateMoved = (action) =>
  Boolean(action.originalDueDate && action.dueDate && action.originalDueDate !== action.dueDate);

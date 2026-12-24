// The goals window at sign-up, for every role: one main goal, always one of the goals picked.

/** Picks or drops a goal. A single goal is the main one; dropping the main goal asks again unless one is left. */
export function toggleGoal({ selected = [], primary = "" }, id) {
  const next = selected.includes(id) ? selected.filter((g) => g !== id) : [...selected, id]
  return { selected: next, primary: next.length === 1 ? next[0] : next.includes(primary) ? primary : "" }
}

/** What still has to be done before the window can close with Done, or "". */
export const goalsProblem = ({ selected = [], primary = "" }) =>
  !selected.length ? "Pick at least one goal" : !primary ? "Star your main goal" : ""

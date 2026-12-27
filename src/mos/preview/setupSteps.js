/**
 * The setup checklist: seven steps, each made of the pages that finish it (agreed 24 and 27 Dec 2026).
 * Goals, KPIs, budget and meetings stay on their own pages; the checklist only opens them. A new member starts with the
 * four steps marked `first`; the rest can wait.
 * `later` pages belong to a step but don't hold it up.
 */
export const SETUP_STEPS = [
  { id: "org", first: true, title: "Your organisation", detail: "Your sector, sites and structure", owner: "Managing director", parts: [
    { path: "/mos/setup/sector-pack", label: "Sector pack", minutes: 10, sample: "done" },
    { path: "/mos/setup/company", label: "Company and structure", minutes: 20, sample: "done" }] },
  { id: "work", title: "Contracts and equipment", detail: "What you've promised customers, and the machines and crews that deliver it", owner: "Contract manager", parts: [
    { path: "/mos/setup/contracts", label: "Contracts", minutes: 30, sample: "done" },
    { path: "/mos/setup/assets", label: "Assets and OEM data", minutes: 45, sample: "progress" },
    { path: "/mos/setup/teams", label: "Teams and shifts", minutes: 20, sample: "progress" }] },
  { id: "people", first: true, title: "Your people", detail: "Who does what", owner: "HR officer", parts: [
    { path: "/mos/setup/people", label: "People and roles", minutes: 30 },
    { path: "/mos/setup/access", label: "Access and roles", later: true }] },
  { id: "goals", title: "Your goals", detail: "Where you're going, and the few goals that matter most", owner: "Managing director", parts: [
    { path: "/mos/strategy", label: "Vision and goals", minutes: 30, elsewhere: true }] },
  { id: "kpis", first: true, title: "What to measure", detail: "A few KPIs for the whole organisation, then each function's own", owner: "Managing director", parts: [
    { path: "/mos/kpis", label: "KPIs and targets", minutes: 30 }] },
  { id: "data", title: "Budget and history", detail: "This year's budget, and the figures you already have", owner: "Financial manager", parts: [
    { path: "/mos/forecast", module: "finance", label: "Budget", minutes: 20, elsewhere: true },
    { path: "/mos/setup/data-sources", label: "Data and history", minutes: 30 },
    { path: "/mos/setup/import", label: "Import and mapping review", later: true },
    { path: "/mos/setup/capture-fields", label: "Capture fields", later: true }] },
  { id: "meetings", first: true, title: "One weekly meeting", detail: "Add more when you need them", owner: "Managing director", parts: [
    { path: "/mos/meetings", label: "Meeting setup", minutes: 10, elsewhere: true }] },
];

/** Each step with its status, worked out from its pages. `marks` is what people set; `found` is what we can see is done. */
export function stepsWithStatus(marks, sample, found = {}) {
  return SETUP_STEPS.map((s) => {
    const parts = s.parts.map((p) => ({ ...p, status: found[p.path] && marks[p.path] !== "todo" ? "done" : marks[p.path] || (sample && p.sample) || "todo" }));
    const counted = parts.filter((p) => !p.later);
    const status = counted.every((p) => p.status === "done") ? "done" : counted.some((p) => p.status !== "todo") ? "progress" : "todo";
    return { ...s, parts, status, minutes: counted.reduce((n, p) => n + (p.status === "done" ? 0 : p.minutes), 0) };
  });
}
export const stepOf = (steps, path) => steps.find((s) => s.parts.some((p) => p.path === path));
/** What to open next, taking `path` as finished: the four first steps before the others. Null when all is done. */
export function nextPart(steps, path) {
  const open = (list) => list.flatMap((s) => s.parts).find((p) => !p.later && p.path !== path && p.status !== "done");
  return open(steps.filter((s) => s.first)) || open(steps) || null;
}

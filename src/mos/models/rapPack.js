/**
 * mos/models/rapPack.js
 *
 * RAP pack checks (Review column; KMR RPM pack quality checklist):
 *  - packQualityChecks: run before the meeting so the owner can fix gaps
 *  - balanceCheck: the KPI set is balanced across focus areas and between
 *    input (leading) and output (lagging) KPIs
 */

import { ACTION_STATUS, checkActionWording, currentDue } from "./actionRegister";
import { isRed } from "./status";
import { mosClassOf } from "./mosKpis";

/**
 * pack = {
 *   meetingDate: "2026-12-14",
 *   overview: { highlights: [], lowlights: [{id}], issues: [{id}], risks: [{id}], priorities: [{id}] },
 *   lastActions: [action],
 *   kpis: [{ kpiId, status, trend: { flagged }, actionIds: [], improvementId }],
 *   nextActions: [action with link { kind, ref }],
 * }
 */
export function packQualityChecks(pack) {
  const o = pack.overview || {};
  const next = pack.nextActions || [];
  const last = pack.lastActions || [];
  const kpis = pack.kpis || [];
  const linked = (kind, id) => next.some((a) => a.link?.kind === kind && a.link?.ref === id);

  const unlinked = [
    ...(o.lowlights || []).filter((x) => !linked("lowlight", x.id)).map((x) => `lowlight ${x.id}`),
    ...(o.issues || []).filter((x) => !linked("issue", x.id)).map((x) => `issue ${x.id}`),
    ...(o.risks || []).filter((x) => !linked("risk", x.id)).map((x) => `risk ${x.id}`),
    ...(o.priorities || []).filter((x) => !linked("priority", x.id)).map((x) => `priority ${x.id}`),
  ];
  const noStatus = last.filter((a) => !a.status);
  // Not done and already past due on the meeting day: needs a new, future date.
  const meetingDay = new Date(pack.meetingDate || Date.now()).toISOString().slice(0, 10);
  const notDoneNoDate = last.filter((a) => a.status !== ACTION_STATUS.DONE && a.status !== ACTION_STATUS.CANCELLED && currentDue(a) <= meetingDay);
  const reds = kpis.filter((k) => isRed(k.status));
  const shortReds = reds.filter((k) => !k.trend?.flagged && !(k.actionIds || []).length && !linked("kpi", k.kpiId));
  const longReds = reds.filter((k) => k.trend?.flagged && !k.improvementId);
  const weakWording = next.filter((a) => !checkActionWording(a.action).ok);

  const checks = [
    { id: "highlight", label: "At least one highlight on the overview", pass: (o.highlights || []).length > 0, details: [] },
    { id: "overview_linked", label: "Lowlights, issues, risks and priorities linked to next period's actions", pass: unlinked.length === 0, details: unlinked },
    { id: "last_status", label: "Every last-period action has a status", pass: noStatus.length === 0, details: noStatus.map((a) => a.action) },
    { id: "revised_dates", label: "Every overdue action has a new date after the meeting", pass: notDoneNoDate.length === 0, details: notDoneNoDate.map((a) => a.action) },
    { id: "short_reds", label: "Once-off reds linked to next period's actions", pass: shortReds.length === 0, details: shortReds.map((k) => k.kpiId) },
    { id: "long_reds", label: "Trending reds linked to an improvement problem", pass: longReds.length === 0, details: longReds.map((k) => k.kpiId) },
    { id: "wording", label: "Next period's actions use verbs that can be checked", pass: weakWording.length === 0, details: weakWording.map((a) => a.action) },
  ];
  const passed = checks.filter((c) => c.pass).length;
  return { checks, passed, total: checks.length, score: Math.round((passed / checks.length) * 100) };
}

export const FOCUS_AREAS = Object.freeze(["safety", "production", "equipment", "cost", "people", "client"]);

/**
 * kpiIds: the KPIs in a pack. tier: 0..4. excluded: { focusArea: reason } for
 * areas deliberately left out. Returns { ok, issues, counts }.
 */
export function balanceCheck(kpiIds, { tier = 2, excluded = {} } = {}) {
  const issues = [];
  const classes = kpiIds.map((id) => ({ id, c: mosClassOf(id) }));
  const unknown = classes.filter((x) => !x.c).map((x) => x.id);
  if (unknown.length) issues.push({ code: "unclassified", message: `Not classified as input or output: ${unknown.join(", ")}.` });

  const known = classes.filter((x) => x.c);
  const inputs = known.filter((x) => x.c.kind === "input");
  const outputs = known.filter((x) => x.c.kind === "output");

  if (kpiIds.length < 5 || kpiIds.length > 8) {
    issues.push({ code: "count", message: `A pack works best with five to eight KPIs; this one has ${kpiIds.length}.` });
  }
  if (tier >= 2) {
    const present = new Set(known.map((x) => x.c.focusArea));
    const missing = FOCUS_AREAS.filter((a) => !present.has(a) && !excluded[a]);
    if (missing.length) issues.push({ code: "focus_missing", message: `Missing focus areas: ${missing.join(", ")}. Add a KPI or record why it is left out.` });
  }
  if (outputs.length > 2 * Math.max(inputs.length, 0) && outputs.length > 0) {
    issues.push({ code: "too_few_inputs", message: "Output KPIs outnumber input KPIs by more than two to one, so the meeting can only look back." });
  }
  const orphanOutputs = outputs.filter((x) => !(x.c.drivenBy || []).length).map((x) => x.id);
  if (orphanOutputs.length) {
    issues.push({ code: "output_without_driver", message: `No input KPI linked in the driver tree for: ${orphanOutputs.join(", ")}.` });
  }
  return { ok: issues.length === 0, issues, counts: { inputs: inputs.length, outputs: outputs.length } };
}

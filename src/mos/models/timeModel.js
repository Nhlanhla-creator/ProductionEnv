/**
 * mos/models/timeModel.js
 *
 * MOS time model on top of the digital twin's downtime taxonomy.
 *
 * Every hour of an asset's shift lands in exactly one bucket:
 *   shift hours = not required + engineering delay + operational delay
 *                 + standby + idle + productive
 *
 * The twin's level-1 downtime codes (enums.DOWNTIME_LEVEL_1) map to a bucket
 * and a default owner. A contract can override the owner of any code, which is
 * what lets client-caused hours be excluded from availability SLAs and claimed
 * as standby.
 *
 * Pure functions only: no Firestore, no React.
 */

import {
  DOWNTIME_LEVEL_1 as L1,
  DOWNTIME_RESPONSIBILITY as OWNER,
} from "../../digitalTwin/models/enums";

export const TIME_BUCKETS = Object.freeze({
  NOT_REQUIRED: "not_required",
  ENGINEERING_DELAY: "engineering_delay",
  OPERATIONAL_DELAY: "operational_delay",
  STANDBY: "standby",
  IDLE: "idle",
  PRODUCTIVE: "productive",
});

const B = TIME_BUCKETS;

/** Default bucket, planned flag and owner for each twin level-1 downtime code. */
export const LEVEL1_BUCKET = Object.freeze({
  [L1.PLANNED_MAINTENANCE]: { bucket: B.ENGINEERING_DELAY, planned: true, owner: OWNER.INTERNAL },
  [L1.UNPLANNED_MECHANICAL]: { bucket: B.ENGINEERING_DELAY, planned: false, owner: OWNER.INTERNAL },
  [L1.UNPLANNED_ELECTRICAL]: { bucket: B.ENGINEERING_DELAY, planned: false, owner: OWNER.INTERNAL },
  [L1.OPERATIONAL_DELAY]: { bucket: B.OPERATIONAL_DELAY, planned: false, owner: OWNER.INTERNAL },
  [L1.PROCESS_DEPENDENCY]: { bucket: B.OPERATIONAL_DELAY, planned: false, owner: OWNER.INTERNAL },
  [L1.SUPPLY_DEPENDENCY]: { bucket: B.OPERATIONAL_DELAY, planned: false, owner: OWNER.SUPPLIER },
  [L1.SAFETY_REGULATORY]: { bucket: B.OPERATIONAL_DELAY, planned: false, owner: OWNER.REGULATORY },
  [L1.EXTERNAL_DELAY]: { bucket: B.STANDBY, planned: false, owner: OWNER.CLIENT },
  [L1.WEATHER_ENVIRONMENT]: { bucket: B.STANDBY, planned: false, owner: OWNER.WEATHER },
  [L1.COMMERCIAL_STANDBY]: { bucket: B.NOT_REQUIRED, planned: true, owner: OWNER.CLIENT },
});

const MS_PER_HOUR = 3600000;
const toMs = (t) => (typeof t === "number" ? t : Date.parse(t));

/** Bucket of a time-state record: explicit `bucket`, else from its level-1 code. */
export function bucketOf(state) {
  if (state.bucket) {
    if (!Object.values(B).includes(state.bucket)) {
      throw new Error(`Unknown time bucket "${state.bucket}".`);
    }
    return state.bucket;
  }
  const mapped = LEVEL1_BUCKET[state.level1Code];
  if (!mapped) throw new Error(`Time state has no bucket and an unknown level-1 code "${state.level1Code}".`);
  return mapped.bucket;
}

/**
 * Owner of a lost-time state. Contract overrides win: first by level-2 code,
 * then by level-1 code; otherwise the default for the level-1 code.
 */
export function ownerOf(state, contractOverrides = {}) {
  const byL2 = contractOverrides.level2 || {};
  const byL1 = contractOverrides.level1 || {};
  if (state.level2Code && byL2[state.level2Code]) return byL2[state.level2Code];
  if (state.level1Code && byL1[state.level1Code]) return byL1[state.level1Code];
  if (state.owner) return state.owner;
  return LEVEL1_BUCKET[state.level1Code]?.owner || null;
}

/**
 * Checks that time states tile the shift exactly: no gaps, no overlaps,
 * starting at shift start and ending at shift end.
 * Tolerance defaults to one minute.
 */
export function tileShift(states, shiftStart, shiftEnd, toleranceMs = 60000) {
  const start = toMs(shiftStart);
  const end = toMs(shiftEnd);
  const gaps = [];
  const overlaps = [];
  const sorted = [...states]
    .map((s) => ({ ...s, _s: toMs(s.start), _e: toMs(s.end) }))
    .sort((a, b) => a._s - b._s);

  for (const s of sorted) {
    if (!(s._e > s._s)) throw new Error("Each time state must end after it starts.");
  }

  let cursor = start;
  for (const s of sorted) {
    if (s._s - cursor > toleranceMs) gaps.push({ from: cursor, to: s._s });
    if (cursor - s._s > toleranceMs) overlaps.push({ from: s._s, to: Math.min(cursor, s._e) });
    cursor = Math.max(cursor, s._e);
  }
  if (end - cursor > toleranceMs) gaps.push({ from: cursor, to: end });
  if (cursor - end > toleranceMs) overlaps.push({ from: end, to: cursor });

  return { ok: gaps.length === 0 && overlaps.length === 0, gaps, overlaps };
}

/** Sums hours per bucket; also returns planned engineering hours and hours by owner. */
export function bucketHours(states, contractOverrides = {}) {
  const hours = Object.fromEntries(Object.values(B).map((b) => [b, 0]));
  let plannedEngineering = 0;
  const byOwner = {};
  for (const s of states) {
    const h = (toMs(s.end) - toMs(s.start)) / MS_PER_HOUR;
    const bucket = bucketOf(s);
    hours[bucket] += h;
    if (bucket === B.ENGINEERING_DELAY) {
      const planned = s.planned ?? LEVEL1_BUCKET[s.level1Code]?.planned ?? false;
      if (planned) plannedEngineering += h;
    }
    if (bucket !== B.PRODUCTIVE && bucket !== B.IDLE) {
      const owner = ownerOf(s, contractOverrides) || "unassigned";
      byOwner[owner] = (byOwner[owner] || 0) + h;
    }
  }
  return { hours, plannedEngineering, byOwner };
}

/**
 * Converts bucket hours into the twin's shift components
 * (models/shiftCapture.SHIFT_COMPONENTS) so the existing KPI engine can use them.
 *
 * NOTE for the team: the twin's kpi.utilisation v2 says "standby is not deducted",
 * so its operating_time includes standby. The MOS design deducts standby.
 * `standbyCountsAsOperating` defaults to true to match the existing v2 definition
 * until the team decides; see docs/mos-erp/README.md, "Decisions needed".
 */
export function toShiftComponents({ hours, plannedEngineering }, { standbyCountsAsOperating = true } = {}) {
  const total = Object.values(hours).reduce((a, b) => a + b, 0);
  const scheduled = total - hours[B.NOT_REQUIRED];
  const available = scheduled - hours[B.ENGINEERING_DELAY];
  const operatingStrict = hours[B.PRODUCTIVE] + hours[B.IDLE];
  return {
    scheduled_time: round(scheduled),
    available_time: round(available),
    operating_time: round(standbyCountsAsOperating ? operatingStrict + hours[B.STANDBY] : operatingStrict),
    planned_downtime: round(plannedEngineering),
    standby_time: round(hours[B.STANDBY]),
    productive_time: round(hours[B.PRODUCTIVE]),
  };
}

const round = (x) => Math.round(x * 1e6) / 1e6;

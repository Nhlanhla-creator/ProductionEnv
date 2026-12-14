/**
 * mos/models/status.js
 *
 * Red / amber / green status and the trend flag used by RAP packs.
 * Uses the twin's VARIANCE_STATUS codes (on_target, warning, critical, no_target)
 * and the KPI thresholds shape from kpiSchema: { target, warning, critical, direction }.
 *
 * Rules (build spec, section 5):
 *  - Higher is better: at or above target = on target; above critical = warning;
 *    at or below critical = critical. Lower is better mirrors this.
 *  - If no critical threshold is set, warning covers a default 5% relative band
 *    around the target and anything beyond it is critical.
 *  - Within range: on target inside [min, max], critical outside.
 *  - Trend flag: worse for three periods in a row, or critical for three in a row.
 */

import { KPI_DIRECTION, VARIANCE_STATUS as S } from "../../digitalTwin/models/enums";

export const DEFAULT_TOLERANCE = 0.05;

export function kpiStatus(value, thresholds = {}, direction = thresholds.direction || KPI_DIRECTION.HIGHER_IS_BETTER) {
  if (value == null || !Number.isFinite(Number(value))) return S.NO_TARGET;
  const v = Number(value);

  if (direction === KPI_DIRECTION.WITHIN_RANGE) {
    const range = thresholds.range;
    if (!range || range.min == null || range.max == null) return S.NO_TARGET;
    return v >= range.min && v <= range.max ? S.ON_TARGET : S.CRITICAL;
  }
  if (direction === KPI_DIRECTION.INFORMATIONAL) return S.NO_TARGET;

  const { target } = thresholds;
  if (target == null) return S.NO_TARGET;
  const higher = direction !== KPI_DIRECTION.LOWER_IS_BETTER;
  const critical = thresholds.critical != null
    ? thresholds.critical
    : higher ? target * (1 - DEFAULT_TOLERANCE) : target * (1 + DEFAULT_TOLERANCE);

  if (higher) {
    if (v >= target) return S.ON_TARGET;
    return v > critical ? S.WARNING : S.CRITICAL;
  }
  if (v <= target) return S.ON_TARGET;
  return v < critical ? S.WARNING : S.CRITICAL;
}

/**
 * Trend flag over a series of periods, oldest first: [{ value, status }].
 * Returns { flagged, reason } where reason is "worsening" or "persistent_red".
 */
export function trendFlag(series, direction = KPI_DIRECTION.HIGHER_IS_BETTER, periods = 3) {
  if (!Array.isArray(series) || series.length < periods) return { flagged: false, reason: null };
  const last = series.slice(-periods);
  if (last.every((p) => p.status === S.CRITICAL)) return { flagged: true, reason: "persistent_red" };

  const values = series.slice(-(periods + 1)).map((p) => Number(p.value));
  if (values.length < periods + 1 || values.some((x) => !Number.isFinite(x))) return { flagged: false, reason: null };
  const worse = (a, b) => (direction === KPI_DIRECTION.LOWER_IS_BETTER ? b > a : b < a);
  const worsening = values.slice(1).every((x, i) => worse(values[i], x));
  return worsening ? { flagged: true, reason: "worsening" } : { flagged: false, reason: null };
}

/** True when a status counts as red for RAP rules. */
export const isRed = (status) => status === S.CRITICAL;

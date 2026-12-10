/**
 * mos/models/healthScore.js
 *
 * Company health scoring (Company health tab):
 *   indicator (0-100) -> area -> category -> company, by weighted average.
 *   Bands: Healthy 75-100, Watch 50-74, Risk below 50.
 *   Coverage and confidence are reported with every score, never hidden.
 */

export const HEALTH_BANDS = Object.freeze({ HEALTHY: "healthy", WATCH: "watch", RISK: "risk", UNSCORED: "unscored" });
export const CONFIDENCE = Object.freeze({ LIVE: "live", MIXED: "mixed", SELF: "self_assessed" });

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/**
 * Score one indicator from 0 to 100.
 * 100 at or better than target; 0 at the floor; straight line between.
 * Floor defaults to 30% worse than target (floorPct), or an explicit `floor`.
 */
export function indicatorScore({ value, target, direction = "higher", floorPct = 0.3, floor = null }) {
  if (value == null || target == null || !Number.isFinite(Number(value)) || !Number.isFinite(Number(target))) return null;
  const v = Number(value);
  const t = Number(target);
  if (direction === "lower") {
    const f = floor != null ? floor : t * (1 + floorPct);
    if (v <= t) return 100;
    if (v >= f) return 0;
    return round(((f - v) / (f - t)) * 100);
  }
  const f = floor != null ? floor : t * (1 - floorPct);
  if (v >= t) return 100;
  if (v <= f) return 0;
  return round(((v - f) / (t - f)) * 100);
}

/** Self-assessed maturity 1-5 mapped to 0, 25, 50, 75, 100. */
export function selfAssessedScore(level) {
  const l = Number(level);
  if (!Number.isInteger(l) || l < 1 || l > 5) throw new Error("Self-assessment levels run from 1 to 5.");
  return (l - 1) * 25;
}

/**
 * Weighted roll-up. children: [{ score: number|null, weight, confidence }].
 * Unscored children are left out of the score but count against coverage.
 * Returns { score, coverage, liveShare, confidence }.
 */
export function aggregate(children) {
  const totalWeight = children.reduce((s, c) => s + (c.weight ?? 1), 0);
  const scored = children.filter((c) => c.score != null);
  const scoredWeight = scored.reduce((s, c) => s + (c.weight ?? 1), 0);
  if (!totalWeight) return { score: null, coverage: 0, liveShare: 0, confidence: null };
  if (!scoredWeight) return { score: null, coverage: 0, liveShare: 0, confidence: null };

  const score = scored.reduce((s, c) => s + c.score * (c.weight ?? 1), 0) / scoredWeight;
  const liveWeight = scored.reduce((s, c) => s + (c.confidence === CONFIDENCE.LIVE ? (c.weight ?? 1) : c.confidence === CONFIDENCE.MIXED ? (c.weight ?? 1) * (c.liveShare ?? 0.5) : 0), 0);
  const liveShare = liveWeight / scoredWeight;
  const confidence = liveShare >= 0.999 ? CONFIDENCE.LIVE : liveShare <= 0.001 ? CONFIDENCE.SELF : CONFIDENCE.MIXED;
  return { score: round(score), coverage: round(scoredWeight / totalWeight), liveShare: round(liveShare), confidence };
}

export function band(score) {
  if (score == null) return HEALTH_BANDS.UNSCORED;
  if (score >= 75) return HEALTH_BANDS.HEALTHY;
  if (score >= 50) return HEALTH_BANDS.WATCH;
  return HEALTH_BANDS.RISK;
}

/**
 * Company score: category scores weighted by strategic priority weights.
 * categories: [{ id, score, confidence, liveShare }], weights: { [id]: number }.
 */
export function companyScore(categories, weights = {}) {
  const children = categories.map((c) => ({ ...c, weight: weights[c.id] ?? 1 }));
  const result = aggregate(children);
  return {
    ...result,
    band: band(result.score),
    scoredCount: categories.filter((c) => c.score != null).length,
    categoryCount: categories.length,
  };
}

/** Change since the locked baseline, reported and like-for-like. */
export function changeSinceBaseline({ baselineScore, currentScore, currentLikeForLikeScore = null }) {
  if (baselineScore == null || currentScore == null) return null;
  return {
    reported: round(currentScore - baselineScore),
    likeForLike: currentLikeForLikeScore == null ? null : round(currentLikeForLikeScore - baselineScore),
  };
}

const round = (x) => Math.round(x * 100) / 100;

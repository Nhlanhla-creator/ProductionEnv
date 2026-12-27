/**
 * Association plans: a starting point agreed by the product owner on 27 Dec 2026. VAT included; a year costs 10 months.
 * Every plan opens the same tools; the price follows the number of members on BIG.
 */
export const ASSOCIATION_TRIAL_DAYS = 30
export const ASSOCIATION_PLANS = [
  { key: "start", label: "Start", upTo: 25, monthly: 0 },
  { key: "association", label: "Association", upTo: 100, monthly: 950 },
  { key: "growth", label: "Association Growth", upTo: 500, monthly: 2450 },
  { key: "federation", label: "Federation", upTo: 2000, monthly: 5500 },
]
export const yearly = (plan) => plan.monthly * 10
/** The smallest plan that covers this many members; null means a quote. */
export const planFor = (members) => ASSOCIATION_PLANS.find((p) => members <= p.upTo) || null

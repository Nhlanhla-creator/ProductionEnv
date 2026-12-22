/**
 * Revenue figures for scoring and matching. The profile's income statement is what members fill in (incomeTurnover*,
 * incomeNetProfit*). annualRevenue, generatesRevenue, profitabilityStatus and revenueTrend are older answers that the
 * profile no longer asks, so they are worked out here and used only when the income statement is blank.
 */

/** A money entry as a number: "R 60 000 000", "R -5,000" and "(5 000)" all read correctly. null when blank. */
export const moneyNumber = (value) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  const text = String(value ?? "").trim()
  if (!/\d/.test(text)) return null
  const negative = /^[^\d]*[-−(]/.test(text)
  // A last group of one or two digits is cents; every other separator is thousands.
  const [, whole, cents = ""] = text.replace(/[^\d.,]/g, "").match(/^(.*?)(?:[.,](\d{1,2}))?$/)
  const n = Number(`${whole.replace(/\D/g, "") || 0}.${cents || 0}`)
  return negative ? -n : n
}

/** What the money boxes show and save. Profit and equity may be negative; turnover and costs may not. */
export const formatMoney = (value, { allowNegative = false } = {}) => {
  const n = moneyNumber(value)
  if (n === null) return ""
  const amount = Math.round(Math.abs(n)).toLocaleString()
  return allowNegative && n < 0 ? `R -${amount}` : `R ${amount}`
}
export const canBeNegative = (field) => /^(incomeGrossProfit|incomeOperatingProfit|incomeNetProfit|balanceEquity)/.test(field)

const STEADY = 0.05 // turnover within 5% of last year counts as stable

export function revenueFigures(financialOverview) {
  const f = financialOverview || {}
  const turnover = moneyNumber(f.incomeTurnoverCurrent)
  const previous = moneyNumber(f.incomeTurnoverPrevious)
  const profit = moneyNumber(f.incomeNetProfitCurrent)
  const out = { ...f }
  if (turnover !== null) {
    out.annualRevenue = turnover > 0 ? f.incomeTurnoverCurrent : ""
    out.generatesRevenue = turnover > 0 ? "yes" : "no"
  } else if (!f.generatesRevenue && moneyNumber(f.annualRevenue) > 0) out.generatesRevenue = "yes"
  if (profit !== null) out.profitabilityStatus = profit > 0 ? "profitable" : profit < 0 ? "loss" : "breakeven"
  if (turnover !== null && previous > 0) {
    const change = (turnover - previous) / previous
    out.revenueTrend = change > STEADY ? "growing" : change < -STEADY ? "declining" : "stable"
  }
  return out
}

/** Yearly turnover in rand, for comparing with rand amounts. 0 when unknown or entered in another currency. */
export function annualRevenueRand(profile) {
  const f = profile?.financialOverview
  if (f?.incomeCurrency && f.incomeCurrency !== "ZAR") return 0
  return Math.max(0, moneyNumber(revenueFigures(f).annualRevenue) || 0)
}

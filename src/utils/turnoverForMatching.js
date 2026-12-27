import { annualRevenueRand, formatMoney } from "./revenueFigures"

/** Yearly turnover in rand for comparing with a budget. Other companies show only a band, so its middle stands in. 0 when unknown. */
export function turnoverForMatching(company) {
  const band = company?.financialOverview?.turnoverBand
  if (!band) return annualRevenueRand(company)
  return band.max ? (band.min + band.max) / 2 : band.min
}

/** What a screen shows: the band, or the figure when this person may see it. "" when unknown. */
export const turnoverText = (company) => company?.financialOverview?.turnoverBand?.label || (annualRevenueRand(company) ? formatMoney(annualRevenueRand(company)) : "")

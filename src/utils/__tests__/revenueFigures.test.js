jest.mock("../../firebaseConfig", () => ({ auth: {}, db: {}, storage: {} }))
import { annualRevenueRand, canBeNegative, formatMoney, moneyNumber, revenueFigures } from "../revenueFigures"
import { scoreCompany } from "../../smses/SMSEDashboard/score-engine"
import { sectionCompletion } from "../../smses/UniversalProfile/profileCompletion"
import { getLoanProfile } from "../../smses/FundingApplication/loanApplication"

test("reads money however it was typed", () => {
  expect(moneyNumber("R 60 000 000")).toBe(60000000)
  expect(moneyNumber("R\u00a060\u00a0000")).toBe(60000)
  expect(moneyNumber("R 500,000.50")).toBe(500000.5)
  expect(moneyNumber("1.500.000")).toBe(1500000)
  expect(moneyNumber("(5 000)")).toBe(-5000)
  expect(moneyNumber("R -5,000")).toBe(-5000)
  expect([moneyNumber(""), moneyNumber(null), moneyNumber("R"), moneyNumber("n/a")]).toEqual([null, null, null, null])
})
test("a loss stays a loss, cents don't multiply, and turnover can't be negative", () => {
  const f = "incomeNetProfitCurrent"
  const saved = formatMoney("-5000000", { allowNegative: canBeNegative(f) })
  expect(moneyNumber(saved)).toBe(-5000000)
  expect(moneyNumber(formatMoney(saved, { allowNegative: true }))).toBe(-5000000)
  expect(moneyNumber(formatMoney("500000.50"))).toBe(500001)
  expect(canBeNegative("incomeTurnoverCurrent")).toBe(false)
  expect(moneyNumber(formatMoney("-100"))).toBe(100)
  expect(getLoanProfile({ financialOverview: { incomeCurrency: "ZAR", [f]: saved } }).annualNetProfit).toBe(-5000000)
})
test("works out revenue, profit and trend from the income statement", () => {
  const f = (o) => revenueFigures({ incomeTurnoverCurrent: "R 100", ...o })
  expect(f({ incomeNetProfitCurrent: "R 10", incomeTurnoverPrevious: "R 80" })).toMatchObject({ annualRevenue: "R 100", generatesRevenue: "yes", profitabilityStatus: "profitable", revenueTrend: "growing" })
  expect(f({ incomeNetProfitCurrent: "R -10", incomeTurnoverPrevious: "R 130" })).toMatchObject({ profitabilityStatus: "loss", revenueTrend: "declining" })
  expect(f({ incomeNetProfitCurrent: "R 0", incomeTurnoverPrevious: "R 102" })).toMatchObject({ profitabilityStatus: "breakeven", revenueTrend: "stable" })
  expect(revenueFigures({ incomeTurnoverCurrent: "R 0", annualRevenue: "R 9" })).toMatchObject({ annualRevenue: "", generatesRevenue: "no" })
})
test("older answers are used only when the income statement is blank", () => {
  expect(revenueFigures({ annualRevenue: "R 9", profitabilityStatus: "profitable" })).toMatchObject({ annualRevenue: "R 9", generatesRevenue: "yes", profitabilityStatus: "profitable" })
  expect(revenueFigures({ annualRevenue: "R 9", incomeTurnoverCurrent: "R 50" }).annualRevenue).toBe("R 50")
  expect(revenueFigures(undefined)).toEqual({})
})
test("other currencies are never compared with rand", () => {
  expect(annualRevenueRand({ financialOverview: { incomeTurnoverCurrent: "R 5,000,000", incomeCurrency: "USD" } })).toBe(0)
  expect(annualRevenueRand({ financialOverview: { incomeTurnoverCurrent: "R 5,000,000" } })).toBe(5000000)
  expect(annualRevenueRand(null)).toBe(0)
})
test("turnover typed in the profile raises the score, and a loss scores below a profit", () => {
  const run = (financialOverview) => scoreCompany({ profile: { entityOverview: { operationStage: "Mature" }, financialOverview } }).scores
  const blank = run({})
  const profit = run({ incomeTurnoverCurrent: "R 60,000,000", incomeNetProfitCurrent: "R 5,000,000" })
  const loss = run({ incomeTurnoverCurrent: "R 60,000,000", incomeNetProfitCurrent: "R -5,000,000" })
  expect(profit.legitimacy).toBeGreaterThan(blank.legitimacy)
  expect(profit.fundability).toBeGreaterThan(blank.fundability)
  expect(profit.fundability).toBeGreaterThanOrEqual(loss.fundability)
})
test("the checklist asks only for things the form has", () => {
  const c = sectionCompletion("financialOverview", { financialOverview: { incomeTurnoverCurrent: "R 1", hasFinancialStatements: "yes", hasManagementAccounts: "yes", hasAccountingSoftware: "yes" } })
  expect(c.missing).toEqual([])
})

/** The Growth Suite's starting KPIs, by function. Which of them a company uses is kept in kpiRegister.js. */
// category: [[KPI, unit, actual, target, better, last six months]]
export const REPORT_KPIS = {
  finance: {
    "Profitability and margins": [["Revenue", "R m", 40.8, 42.0, "up", [37.9, 38.6, 39.4, 40.1, 39.8, 40.8]], ["Gross profit margin", "%", 21.5, 24, "up", [19.0, 19.8, 20.4, 21.0, 21.2, 21.5]], ["EBITDA margin", "%", 17.9, 20, "up", [15.6, 16.0, 16.8, 17.2, 17.5, 17.9]], ["Net profit margin", "%", 9.1, 11, "up", [7.0, 7.4, 8.1, 8.6, 8.8, 9.1]]],
    "Cash and liquidity": [["Cash cover", "weeks", 5.5, 6, "up", [4.6, 4.9, 5.0, 5.3, 5.4, 5.5]], ["Current ratio", "x", 1.4, 1.5, "up", [1.2, 1.3, 1.3, 1.3, 1.4, 1.4]], ["Debtors days", "days", 45, 30, "down", [58, 55, 52, 49, 47, 45]], ["Quick ratio", "x", 1.1, 1.0, "up", [0.9, 0.9, 1.0, 1.0, 1.1, 1.1]]],
    "Cost structure": [["Cost per tonne", "R/t", 38.9, 37.5, "down", [40.1, 39.8, 39.6, 39.2, 39.0, 38.9]], ["Fixed costs share", "%", 58, 55, "down", [60, 60, 59, 59, 58, 58]], ["Operating expenses", "R m", 2.9, 2.8, "down", [3.1, 3.0, 3.0, 2.9, 2.9, 2.9]]],
    "Financial strength": [["Debt to equity", "x", 1.3, 1.2, "down", [1.5, 1.5, 1.4, 1.4, 1.3, 1.3]], ["Interest cover", "x", 3.8, 3.5, "up", [3.1, 3.2, 3.4, 3.5, 3.7, 3.8]], ["Debt service cover", "x", 1.6, 1.4, "up", [1.3, 1.4, 1.4, 1.5, 1.5, 1.6]]],
    "Cash, cost and returns": [["Daily cash collected", "R k", 1350, 1400, "up", [1120, 1190, 1240, 1280, 1310, 1350]], ["Cost of sales", "R m", 32.0, 31.9, "down", [30.7, 31.0, 31.4, 31.7, 31.3, 32.0]], ["Investor IRR, to date", "%", 14, 18, "up", [9, 10, 11, 12, 13, 14]]],
  },
  commercial: {
    "Contract delivery": [["SLAs met", "of 10", 9, 10, "up", [7, 8, 8, 9, 9, 9]], ["Customer scorecard", "of 5", 4.1, 4.5, "up", [3.6, 3.7, 3.8, 3.9, 4.0, 4.1]], ["Claims raised within 7 days", "%", 100, 100, "up", [40, 55, 70, 85, 100, 100]]],
    "Pipeline": [["Open pipeline, a year", "R m", 180, 250, "up", [90, 110, 130, 150, 165, 180]], ["Weighted pipeline, a year", "R m", 76, 90, "up", [30, 38, 45, 52, 64, 76]], ["Bid win rate", "%", 33, 40, "up", [25, 25, 30, 30, 33, 33]], ["Bids in progress", "", 2, 4, "up", [1, 1, 2, 2, 2, 2]]],
    "Revenue concentration": [["Top customer share of revenue", "%", 97, 70, "down", [100, 100, 100, 100, 97, 97]], ["Order book", "months", 38, 36, "up", [43, 42, 41, 40, 39, 38]]],
    "Customers and marketing": [["Repeat customer rate", "%", 82, 85, "up", [76, 78, 79, 80, 81, 82]], ["Net revenue retention", "%", 104, 105, "up", [98, 100, 101, 102, 103, 104]], ["Sales velocity, days lead to award", "days", 96, 75, "down", [128, 120, 112, 106, 100, 96]], ["Marketing spend", "R k", 85, 90, "down", [60, 72, 80, 95, 88, 85]]],
  },
  production: {
    "Delivery": [["Tonnes vs plan", "%", 93, 100, "up", [91, 95, 97, 83, 96, 93]], ["Production volume, month", "kt", 741, 784, "up", [702, 745, 760, 648, 752, 741]], ["Blasts on schedule", "%", 92, 100, "up", [85, 88, 90, 90, 92, 92]]],
    "Productivity": [["Loads per hour", "", 5.4, 6.0, "up", [5.0, 5.2, 5.3, 5.5, 5.5, 5.4]], ["Net utilisation", "%", 71.5, 75, "up", [68, 69, 70, 71, 72, 71.5]], ["Hot-seat change time", "min", 11, 8, "down", [14, 13, 13, 12, 11, 11]]],
    "Downtime and quality": [["Operational delay hours", "h", 112, 90, "down", [140, 132, 125, 120, 115, 112]], ["Rehandle (double handling)", "%", 4.2, 3, "down", [5.5, 5.2, 4.9, 4.6, 4.4, 4.2]]],
    "Quality": [["Rework rate", "%", 2.4, 2.0, "down", [3.6, 3.3, 3.0, 2.8, 2.6, 2.4]]],
  },
  engineering: {
    "Availability and reliability": [["Physical availability", "%", 86.2, 88, "up", [82, 83, 84, 85, 86, 86.2]], ["MTBF, haul trucks", "h", 142, 160, "up", [168, 160, 155, 150, 146, 142]], ["MTTR", "h", 6.1, 5, "down", [7.2, 7.0, 6.8, 6.5, 6.3, 6.1]]],
    "Maintenance": [["PM adherence", "%", 92, 95, "up", [81, 85, 88, 90, 91, 92]], ["Breakdown downtime", "h", 377, 300, "down", [460, 440, 420, 400, 390, 377]], ["Backlog", "crew-weeks", 3.1, 3, "down", [4.2, 3.9, 3.6, 3.4, 3.2, 3.1]]],
    "Cost and fuel": [["Fuel burn, haul trucks", "L/h", 52, 48, "down", [57, 49, 55, 54, 53, 52]], ["Maintenance cost per hour", "R", 1840, 1700, "down", [1990, 1960, 1920, 1890, 1860, 1840]]],
  },
  supply: {
    "Stock and service": [["Stock-outs", "", 3, 0, "down", [6, 5, 5, 4, 3, 3]], ["Stock cover, critical spares", "days", 9, 21, "up", [5, 6, 7, 8, 8, 9]], ["Supplier on-time delivery", "%", 87, 95, "up", [80, 82, 84, 85, 86, 87]]],
    "Spend and savings": [["Spend on fuel, tyres and parts, month", "R m", 2.1, 2.0, "down", [2.0, 2.2, 2.0, 1.9, 2.1, 2.1]], ["Procurement savings, year to date", "R m", 0.7, 0.9, "up", [0.1, 0.2, 0.3, 0.45, 0.6, 0.7]], ["Lead time variance", "days", 4.5, 2, "down", [7, 6.5, 6, 5.5, 5, 4.5]]],
    "Supplier risk": [["Top 3 supplier share of spend", "%", 68, 55, "down", [73, 72, 71, 70, 69, 68]], ["Single-source critical items", "", 7, 3, "down", [11, 10, 9, 8, 8, 7]], ["B-BBEE procurement spend, % of total measured procurement spend", "%", 72, 70, "up", [65, 66, 68, 70, 71, 72]]],
    "Supply risk": [["Supply disruption risk index", "of 100", 38, 30, "down", [52, 49, 46, 43, 40, 38]]],
  },
  safety: {
    "Lagging": [["LTIs", "", 0, 0, "down", [0, 0, 0, 0, 0, 0]], ["Total recordable injury rate", "", 0.8, 1.0, "down", [1.4, 1.2, 1.1, 1.0, 0.9, 0.8]]],
    "Leading": [["Task observations a week", "", 18, 20, "up", [12, 14, 15, 16, 17, 18]], ["Near misses reported", "", 6, 5, "up", [2, 3, 4, 5, 6, 6]], ["Open safety actions", "", 4, 2, "down", [9, 8, 7, 6, 5, 4]]],
  },
  people: {
    "Execution capacity": [["Operator coverage per shift", "%", 93, 100, "up", [89, 90, 92, 91, 94, 93]], ["Head count", "", 186, 192, "up", [178, 180, 182, 184, 185, 186]], ["Open vacancies", "", 6, 2, "down", [9, 8, 8, 7, 6, 6]], ["Contractor dependence", "%", 12, 10, "down", [16, 15, 14, 13, 12, 12]]],
    "Productivity and efficiency": [["Revenue per employee", "R k", 219, 230, "up", [205, 208, 212, 214, 217, 219]], ["Labour cost, % of revenue", "%", 28, 27, "down", [30, 30, 29, 29, 28, 28]], ["Overtime hours", "h", 1240, 900, "down", [1500, 1450, 1390, 1320, 1280, 1240]]],
    "Capability and training": [["Training compliance", "%", 91, 95, "up", [82, 84, 86, 88, 90, 91]], ["Training spend, % of payroll", "%", 2.1, 3, "up", [1.4, 1.5, 1.7, 1.8, 2.0, 2.1]], ["Operators certified", "%", 91, 100, "up", [84, 86, 87, 89, 90, 91]]],
    "Stability and continuity": [["Staff turnover, rolling 12 months", "%", 11, 8, "down", [14, 13.5, 13, 12, 11.5, 11]], ["Absenteeism", "%", 4.8, 3, "down", [5.6, 5.4, 5.2, 5.0, 4.9, 4.8]], ["Critical-role turnover", "%", 6, 0, "down", [10, 9, 8, 7, 6, 6]]],
    "Structure and development": [["Span of control", "people per supervisor", 14, 12, "down", [17, 16, 16, 15, 15, 14]]],
  },
  esg: {
    "Environment": [["Diesel emissions per tonne", "kg CO2e", 2.3, 2.1, "down", [2.6, 2.5, 2.5, 2.4, 2.4, 2.3]], ["Water for dust per tonne", "L", 41, 45, "down", [48, 46, 44, 43, 42, 41]]],
    "Community and ESD": [["CSI spend, % of revenue", "%", 1.1, 1.0, "up", [0.8, 0.9, 0.9, 1.0, 1.0, 1.1]], ["Jobs for local people", "%", 78, 80, "up", [72, 73, 75, 76, 77, 78]], ["Community grievances open", "", 3, 0, "down", [6, 5, 5, 4, 3, 3]]],
    "Ownership and inclusion": [["B-BBEE procurement spend, % of total measured procurement spend", "%", 72, 70, "up", [66, 67, 69, 70, 71, 72]], ["Spend with suppliers at least 51% black-owned, % of measured procurement", "%", 34, 40, "up", [28, 29, 30, 32, 33, 34]], ["Spend with suppliers at least 30% black women-owned, % of measured procurement", "%", 9, 12, "up", [6, 7, 7, 8, 8, 9]], ["Women in senior and top management", "%", 17, 30, "up", [17, 17, 17, 17, 17, 17]], ["Women on the board", "%", 20, 40, "up", [20, 20, 20, 20, 20, 20]]],
  },
  legal: {
    "Regulatory compliance": [["Compliance obligations met", "%", 94, 100, "up", [86, 88, 90, 92, 93, 94]], ["Required submissions on time", "%", 96, 100, "up", [90, 92, 93, 94, 95, 96]], ["Overdue compliance obligations", "", 2, 0, "down", [6, 5, 4, 3, 2, 2]], ["Audit findings open", "", 5, 2, "down", [9, 8, 7, 6, 6, 5]]],
    "Governance": [["Policies approved and current", "%", 88, 100, "up", [75, 78, 80, 84, 86, 88]], ["Conflict-of-interest declarations current", "%", 100, 100, "up", [80, 90, 95, 100, 100, 100]], ["Oversight meetings held as planned", "%", 92, 100, "up", [83, 83, 92, 92, 92, 92]], ["Management reports on time", "%", 90, 100, "up", [75, 80, 85, 85, 90, 90]]],
    "Contracts and matters": [["Contracts and permits expiring in 90 days", "", 4, 0, "down", [2, 3, 3, 4, 4, 4]], ["Open legal matters", "", 3, 2, "down", [4, 4, 3, 3, 3, 3]]],
  },
  it: {
    "Systems": [["Core system uptime", "%", 98.9, 99.5, "up", [97.8, 98.1, 98.4, 98.6, 98.8, 98.9]], ["Shift data captured by 08:00", "%", 91, 98, "up", [80, 83, 86, 88, 90, 91]]],
    "Security and data": [["Staff with security training", "%", 64, 100, "up", [20, 30, 40, 50, 58, 64]], ["Patching on time", "%", 85, 95, "up", [70, 74, 78, 80, 83, 85]], ["Data-protection requests closed in time", "%", 100, 100, "up", [100, 100, 100, 100, 100, 100]]],
  },
};
// The few KPIs each function forecasts and plans, and the levels they cascade through.
// Everything else is reported, not forecast, so planning stays focused.
export const PLAN_KPIS = {
  finance: [["Revenue", ["5 years", "Year", "Month"], "Sets the budget and the bank's view of us"], ["Cost per tonne", ["Year", "Month", "Week"], "The margin lever we control"], ["Cash cover", ["Month", "Week"], "Keeps us able to pay wages and suppliers"]],
  commercial: [["Order book", ["5 years", "Year", "Quarter"], "How much work is secured"], ["Open pipeline, a year", ["Year", "Quarter", "Month"], "Where the next contract comes from"]],
  production: [["Production volume, month", ["Life of mine", "Year", "Month", "Week", "Day", "Shift"], "The volume every other function plans against"], ["Loads per hour", ["Week", "Shift", "Hour"], "The hourly rate that delivers the shift plan"]],
  engineering: [["Physical availability", ["Year", "Month", "Week", "Shift"], "Machine hours available to Production"], ["PM adherence", ["Month", "Week"], "Planned work that protects availability"]],
  supply: [["Spend on fuel, tyres and parts, month", ["Year", "Month"], "The biggest variable cost after labour"], ["Stock cover, critical spares", ["Month", "Week"], "Parts on hand for planned work"]],
  safety: [["Task observations a week", ["Month", "Week", "Shift"], "Leading safety work planned into every shift"], ["Total recordable injury rate", ["Year", "Month"], "The result the plan protects"]],
  people: [["Head count", ["5 years", "Year", "Month"], "People needed for the volume plan"], ["Operators certified", ["Year", "Quarter", "Month"], "Skills to run the planned fleet"]],
  esg: [["Diesel emissions per tonne", ["5 years", "Year", "Quarter"], "Follows the volume and fuel plan"], ["CSI spend, % of revenue", ["Year", "Quarter"], "Commitments in the social and labour plan"]],
  legal: [["Compliance obligations met", ["Year", "Month"], "Renewals and filings due, planned in advance"], ["Contracts and permits expiring in 90 days", ["Quarter", "Month"], "Nothing expires unplanned"]],
  it: [["Core system uptime", ["Year", "Month"], "Systems the plan depends on"], ["Shift data captured by 08:00", ["Month", "Day"], "Data on time for the morning RAP"]],
};

/**
 * Sample data for the MOS preview. Ocean Blue Mine: a contract miner running drill-and-blast
 * and load-and-haul on one client site, two 12-hour shifts. Numbers are made up but realistic.
 * Nothing here is read from or written to Firestore.
 */

export const COMPANY = {
  name: "Ocean Blue Mine",
  sector: "Mining (contract miner)",
  site: "Pit 2, Mpumalanga coalfield",
  client: "Sample client: Inyanga Coal (Pty) Ltd",
  shifts: ["Day 06:00–18:00", "Night 18:00–06:00"],
  week: "Week 50 (7–13 Dec 2026)",
};

// The MOS cascade: each column and the screens it holds.
export const CASCADE = [
  {
    id: "forecast", title: "Forecast", route: "/mos/plan", tone: "#6D4C41",
    question: "What will we deliver this year?",
    items: ["Contract baseline", "Annual budget and targets", "Capacity check"],
  },
  {
    id: "plan", title: "Plan", route: "/mos/plan", tone: "#8D6E63",
    question: "What exactly will we do this month, week and shift?",
    items: ["Monthly and weekly plan", "Daily line-up: people and machines", "Planned maintenance windows"],
  },
  {
    id: "implement", title: "Implement", route: "/mos/implement", tone: "#5B7F4A",
    question: "What actually happened on each shift?",
    items: ["Shift capture: tonnes, hours, loads", "Downtime by code and owner", "Machine status board"],
  },
  {
    id: "review", title: "Review", route: "/mos/review", tone: "#B26A00",
    question: "Where are we off plan, and who fixes it by when?",
    items: ["Tiered RAPs: shift to board", "RAP pack with balanced KPIs", "Action register with evidence"],
  },
  {
    id: "report", title: "Report", route: "/mos/report", tone: "#1E5A8A",
    question: "What do the client, the board and funders need to see?",
    items: ["KPI dashboard", "Downtime Pareto", "Contract margin and SLA report"],
  },
];

// Sections that run alongside the cascade.
export const SUPPORT = [
  { id: "maintenance", title: "Maintenance", route: "/mos/maintenance", text: "Work orders, backlog in crew-weeks, services due, planned work ratio." },
  { id: "health", title: "Company health and risk", route: "/mos/health", text: "Health score by area, coverage and confidence, risk heat map." },
  { id: "improvement", title: "Continuous improvement", route: "/mos/improvement", text: "Ideas to savings across opex, capex, growth and management processes." },
  { id: "academy", title: "Academy and people", route: "/mos/academy", text: "Training by role, input KPIs that change behaviour, individual development plans." },
];

// Today's snapshot (yesterday's two shifts, week to date).
export const KPIS = [
  { id: "tonnes", label: "Tonnes moved (WTD)", actual: 182400, plan: 196000, unit: "t", kind: "output", higherIsBetter: true },
  { id: "availability", label: "Physical availability", actual: 86.2, plan: 88, unit: "%", kind: "output", higherIsBetter: true },
  { id: "net_util", label: "Net utilisation", actual: 71.5, plan: 75, unit: "%", kind: "output", higherIsBetter: true },
  { id: "cost_t", label: "Cost per tonne", actual: 38.9, plan: 37.5, unit: "R/t", kind: "output", higherIsBetter: false },
  { id: "pm_adherence", label: "PM adherence", actual: 92, plan: 95, unit: "%", kind: "input", higherIsBetter: true },
  { id: "preshift", label: "Pre-shift checks done", actual: 98, plan: 100, unit: "%", kind: "input", higherIsBetter: true },
  { id: "ltifr", label: "LTIs this month", actual: 0, plan: 0, unit: "", kind: "output", higherIsBetter: false },
  { id: "actions_overdue", label: "Actions overdue", actual: 4, plan: 0, unit: "", kind: "input", higherIsBetter: false },
];

// Tiered RAPs and when each next meets.
export const TIERS = [
  { tier: 0, name: "Shift start and handover", cadence: "Every shift, 15 min", chair: "Shift supervisor", next: "Today 18:00", open: 3 },
  { tier: 1, name: "Daily production RAP", cadence: "Daily 07:30, 30 min", chair: "Mine overseer", next: "Tomorrow 07:30", open: 7 },
  { tier: 2, name: "Weekly contract RAP", cadence: "Monday 10:00, 60 min", chair: "Contract manager", next: "Mon 14 Dec 10:00", open: 9 },
  { tier: 3, name: "Monthly executive RAP", cadence: "First Tuesday, 2 h", chair: "Managing director", next: "Tue 5 Jan 09:00", open: 5 },
  { tier: 4, name: "Quarterly board and strategy", cadence: "Quarterly, half day", chair: "Board chair", next: "Thu 21 Jan 09:00", open: 2 },
];

export const ALERTS = [
  { level: "red", text: "Haul truck HT-07 down 14 h: hydraulic pump. Second time in 3 weeks.", where: "Implement" },
  { level: "red", text: "Tonnes 7% behind plan week to date. Recovery plan due at Monday's weekly RAP.", where: "Review" },
  { level: "amber", text: "Drill DR-02 service due in 38 engine hours; no window booked in the line-up.", where: "Maintenance" },
  { level: "amber", text: "4 actions overdue, 2 of them slipped twice: escalate to tier 2.", where: "Review" },
];

// ─── Functional views ─────────────────────────────────────────────────────────
// The same MOS seen by each function. "integrated" is the whole company.
// kpis, tiers and alerts list what that function owns; handoffs show how it connects.
export const FUNCTIONS = [
  {
    id: "integrated", label: "Whole company", lead: "Managing director",
    focus: "How the whole contract is performing, and where each function needs help from the others.",
  },
  {
    id: "production", label: "Production", lead: "Mine overseer",
    focus: "Move the planned tonnes safely each shift with the machines and people available.",
    cascade: {
      forecast: ["Annual volume by pit and activity"],
      plan: ["Weekly mining plan", "Daily line-up: operators to machines", "Blast schedule"],
      implement: ["Shift capture: loads, tonnes, hours", "Delays by code with owner", "Handover notes"],
      review: ["T0 shift start", "T1 daily production RAP", "Production actions"],
      report: ["Tonnes vs plan", "Loads per hour by operator", "Delay Pareto"],
    },
    kpis: ["tonnes", "net_util", "loads_hr", "preshift"],
    tiers: [0, 1, 2],
    receives: [["Engineering", "Machines available per shift and services booked"], ["Safety", "Area clearances and blast exclusion times"], ["People", "Operators rostered and trained per machine"]],
    gives: [["Engineering", "Breakdown reports and operator defect cards"], ["Finance", "Tonnes and hours for client invoicing"], ["Commercial", "Delays caused by the client, for claims"]],
  },
  {
    id: "engineering", label: "Engineering", lead: "Engineering manager",
    focus: "Keep machines available and reliable at the lowest cost per operating hour.",
    cascade: {
      forecast: ["Fleet hours and component replacement forecast"],
      plan: ["Weekly maintenance schedule", "Service windows booked into the line-up", "Parts and labour plan"],
      implement: ["Work orders opened and closed", "Breakdown capture with cause", "Machine status board"],
      review: ["Daily maintenance planning meeting", "T2 weekly contract RAP (availability)", "Repeat failure actions"],
      report: ["Availability and MTBF/MTTR", "Backlog in crew-weeks", "Cost per operating hour"],
    },
    kpis: ["availability", "pm_adherence", "backlog", "mtbf"],
    tiers: [1, 2],
    receives: [["Production", "Breakdown reports and defect cards"], ["Finance", "Maintenance budget and spend to date"]],
    gives: [["Production", "Machines available and services booked"], ["Finance", "Parts and contractor spend"], ["Safety", "Lock-out records and equipment safety checks"]],
  },
  {
    id: "safety", label: "Safety (SHEQ)", lead: "SHEQ officer",
    focus: "Nobody gets hurt: leading safety work done every shift, incidents investigated and closed.",
    cascade: {
      forecast: ["Annual safety plan and legal compliance calendar"],
      plan: ["Planned task observations", "Inspections and audits schedule"],
      implement: ["Pre-shift risk assessments", "Incident and near-miss capture", "Area clearances"],
      review: ["T0 safety share at shift start", "Weekly safety committee", "Incident actions with evidence"],
      report: ["LTIs and TRIFR", "Leading indicators completed", "Legal compliance status"],
    },
    kpis: ["ltifr", "preshift", "pto", "nearmiss"],
    tiers: [0, 2, 3],
    receives: [["Production", "Shift attendance and areas worked"], ["Engineering", "Lock-out records"]],
    gives: [["Production", "Area clearances and blast exclusion times"], ["People", "Training gaps found in observations"], ["Commercial", "Safety stats for the client report"]],
  },
  {
    id: "people", label: "People", lead: "HR officer",
    focus: "The right people, trained and present, with development plans that link to RAP performance.",
    cascade: {
      forecast: ["Headcount and skills plan"],
      plan: ["Shift rosters", "Training calendar"],
      implement: ["Attendance and overtime", "Training completed", "Licences and medicals"],
      review: ["Monthly people review (T3 input)", "Absenteeism and overtime actions"],
      report: ["Absenteeism", "Overtime %", "Training compliance", "IDPs in place"],
    },
    kpis: ["absent", "overtime", "training", "actions_overdue"],
    tiers: [3],
    receives: [["Production", "Roster needs per machine"], ["Safety", "Training gaps from observations"]],
    gives: [["Production", "Operators rostered and trained"], ["Finance", "Payroll hours and overtime"]],
  },
  {
    id: "finance", label: "Finance", lead: "Financial manager",
    focus: "Every tonne invoiced, costs controlled, and the contract margin understood.",
    cascade: {
      forecast: ["Annual budget and cash flow"],
      plan: ["Monthly cost budget by cost centre"],
      implement: ["Invoicing from measured tonnes", "Spend against budget"],
      review: ["Monthly finance close (T3)", "Cost actions"],
      report: ["Cost per tonne", "Contract margin bridge", "Debtors days"],
    },
    kpis: ["cost_t", "margin", "debtors", "tonnes"],
    tiers: [3, 4],
    receives: [["Production", "Tonnes and hours"], ["Engineering", "Parts and contractor spend"], ["People", "Payroll hours and overtime"]],
    gives: [["Commercial", "Margin by activity for rate reviews"], ["Integrated", "Monthly management accounts"]],
  },
  {
    id: "commercial", label: "Commercial", lead: "Contract manager",
    focus: "Deliver what the contract promises, claim what the client owes, and grow the relationship.",
    cascade: {
      forecast: ["Contract baseline: scope, rates, SLAs"],
      plan: ["Monthly client volume forecast"],
      implement: ["Client instructions and variations", "Claims for client delays"],
      review: ["T2 weekly contract RAP", "Monthly client meeting"],
      report: ["SLA scorecard", "Claims raised and paid", "Client satisfaction"],
    },
    kpis: ["sla", "claims", "margin", "tonnes"],
    tiers: [2, 3],
    receives: [["Production", "Client-caused delays"], ["Finance", "Margin by activity"], ["Safety", "Safety stats"]],
    gives: [["Production", "Client priorities and variations"], ["Finance", "Rate changes and approved claims"]],
  },
  {
    id: "supply", label: "Supply", lead: "Procurement and stores officer",
    focus: "The right parts, fuel and consumables on site when needed, bought at the right price.",
    cascade: {
      forecast: ["Annual spend plan and key suppliers"],
      plan: ["Fuel and explosives orders", "Parts for planned services"],
      implement: ["Purchase orders and receipts", "Stock issues to work orders", "Fuel issued per machine"],
      review: ["Weekly stores and fuel review (T2 input)", "Stock-out actions"],
      report: ["Stock-outs", "Fuel litres per tonne", "Supplier on-time delivery"],
    },
    kpis: ["stockouts", "fuel_t", "otd", "cost_t"],
    tiers: [2],
    receives: [["Engineering", "Parts needed for planned services"], ["Production", "Fuel and explosives needs from the plan"]],
    gives: [["Engineering", "Parts on site for each work order"], ["Finance", "Purchases and stock value"]],
  },
];

// More KPIs used by the functional views.
export const MORE_KPIS = [
  { id: "loads_hr", label: "Loads per hour", actual: 5.4, plan: 6, unit: "", kind: "output", higherIsBetter: true },
  { id: "backlog", label: "Backlog (crew-weeks)", actual: 3.1, plan: 3, unit: "", kind: "input", higherIsBetter: false },
  { id: "mtbf", label: "MTBF (hours)", actual: 142, plan: 160, unit: "", kind: "output", higherIsBetter: true },
  { id: "pto", label: "Task observations done", actual: 18, plan: 20, unit: "", kind: "input", higherIsBetter: true },
  { id: "nearmiss", label: "Near misses reported", actual: 6, plan: 5, unit: "", kind: "input", higherIsBetter: true },
  { id: "absent", label: "Absenteeism", actual: 4.8, plan: 3, unit: "%", kind: "output", higherIsBetter: false },
  { id: "overtime", label: "Overtime", actual: 11, plan: 8, unit: "%", kind: "output", higherIsBetter: false },
  { id: "training", label: "Training compliance", actual: 91, plan: 95, unit: "%", kind: "input", higherIsBetter: true },
  { id: "margin", label: "Contract margin (MTD)", actual: 14.2, plan: 16, unit: "%", kind: "output", higherIsBetter: true },
  { id: "debtors", label: "Debtors days", actual: 41, plan: 30, unit: "", kind: "output", higherIsBetter: false },
  { id: "sla", label: "SLAs met", actual: 9, plan: 10, unit: "of 10", kind: "output", higherIsBetter: true },
  { id: "stockouts", label: "Stock-outs this week", actual: 3, plan: 0, unit: "", kind: "input", higherIsBetter: false },
  { id: "fuel_t", label: "Fuel per tonne", actual: 0.52, plan: 0.5, unit: "L/t", kind: "output", higherIsBetter: false },
  { id: "otd", label: "Supplier on-time delivery", actual: 87, plan: 95, unit: "%", kind: "output", higherIsBetter: true },
  { id: "claims", label: "Delay claims raised (MTD)", actual: 2, plan: 2, unit: "", kind: "input", higherIsBetter: true },
];

// Function meetings that sit inside the tiers.
export const FUNCTION_MEETINGS = {
  engineering: [{ tier: 1, name: "Daily maintenance planning", cadence: "Daily 07:00, 20 min", chair: "Engineering foreman", next: "Tomorrow 07:00", open: 6 }],
  safety: [{ tier: 2, name: "Weekly safety committee", cadence: "Wednesday 14:00, 60 min", chair: "SHEQ officer", next: "Wed 16 Dec 14:00", open: 4 }],
  people: [{ tier: 3, name: "Monthly people review", cadence: "Last Thursday, 60 min", chair: "HR officer", next: "Thu 31 Dec 10:00", open: 3 }],
  finance: [{ tier: 3, name: "Monthly finance close", cadence: "Working day 3, 90 min", chair: "Financial manager", next: "Tue 5 Jan 14:00", open: 2 }],
  supply: [{ tier: 2, name: "Weekly stores and fuel review", cadence: "Friday 09:00, 45 min", chair: "Stores officer", next: "Fri 11 Dec 09:00", open: 3 }],
  commercial: [{ tier: 3, name: "Monthly client meeting", cadence: "Second Thursday, 90 min", chair: "Contract manager", next: "Thu 14 Jan 10:00", open: 3 }],
};

// Which functions each alert belongs to.
export const ALERT_FUNCTIONS = [["engineering", "production"], ["production", "commercial"], ["engineering", "production"], ["integrated", "people"]];

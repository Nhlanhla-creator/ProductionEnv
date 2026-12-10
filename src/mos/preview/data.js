/**
 * Sample data for the MOS ERP preview. Ocean Blue Mine: a contract miner doing drill-and-blast
 * and load-and-haul for one coal client, two 12-hour shifts. Made up but realistic.
 * Nothing here is read from or written to Firestore.
 */

export const COMPANY = {
  name: "Ocean Blue Mine",
  site: "Pit 2, Mpumalanga coalfield",
  client: "Inyanga Coal (sample client)",
  contract: "Load-and-haul and drill-and-blast, 5 years, year 2",
  week: "Week 50, 7 to 13 December 2026",
  shifts: "Day 06:00 to 18:00, night 18:00 to 06:00",
};

// ─── Modules (who) ────────────────────────────────────────────────────────────
export const MODULES = [
  { id: "production", label: "Production", lead: "Mine overseer", color: "#C98A00", icon: "truck",
    focus: "Move the planned tonnes safely each shift with the machines and people available." },
  { id: "engineering", label: "Engineering", lead: "Engineering manager", color: "#3D6B8C", icon: "wrench",
    focus: "Keep machines available and reliable at the lowest cost per operating hour." },
  { id: "safety", label: "Safety", lead: "SHEQ officer", color: "#2E7D5B", icon: "shield",
    focus: "Nobody gets hurt: leading safety work done every shift, incidents closed with evidence." },
  { id: "people", label: "People", lead: "HR officer", color: "#8E5BA8", icon: "users",
    focus: "The right people, trained and present, with development plans linked to RAP performance." },
  { id: "finance", label: "Finance", lead: "Financial manager", color: "#5D4037", icon: "coins",
    focus: "Every tonne invoiced, costs controlled, and the contract margin understood." },
  { id: "commercial", label: "Commercial", lead: "Contract manager", color: "#B5473A", icon: "handshake",
    focus: "Deliver what the contract promises, claim what the client owes, grow the relationship." },
  { id: "supply", label: "Supply", lead: "Procurement and stores officer", color: "#6B7A2E", icon: "package",
    focus: "Parts, fuel and explosives on site when needed, bought at the right price." },
];
export const moduleById = (id) => MODULES.find((m) => m.id === id) || null;

// ─── Buckets (what) and their pages ───────────────────────────────────────────
export const BUCKETS = [
  { id: "strategy", label: "Strategy", question: "Where are we going, and how are we set up to get there?", icon: "compass",
    pages: [
      { path: "/mos/strategy", label: "Strategy" },
      { path: "/mos/operating-model", label: "Operating model" },
      { path: "/mos/strategy-execution", label: "Strategy to execution" },
    ] },
  { id: "health", label: "Health and risk", question: "How healthy are we, and what could knock us off course?", icon: "heart",
    pages: [
      { path: "/mos/health", label: "Company health" },
      { path: "/mos/risk", label: "Risk" },
    ] },
  { id: "mos", label: "MOS", question: "Are we delivering, week by week and shift by shift?", icon: "gauge",
    pages: [
      { path: "/mos/forecast", label: "Forecast" },
      { path: "/mos/plan", label: "Plan" },
      { path: "/mos/execute", label: "Execute" },
      { path: "/mos/review", label: "Review" },
      { path: "/mos/report", label: "Report" },
    ] },
  { id: "improvement", label: "Continuous improvement", question: "How do we keep getting better?", icon: "trending",
    pages: [{ path: "/mos/improvement", label: "Continuous improvement" }] },
  { id: "academy", label: "Academy", question: "Do our people have the skills to run all of this?", icon: "cap",
    pages: [{ path: "/mos/academy", label: "Academy" }] },
];
export const bucketOfPath = (path) => BUCKETS.find((b) => b.pages.some((p) => p.path === path)) || null;

// ─── Strategy ─────────────────────────────────────────────────────────────────
export const VISION = "Be the contract miner clients renew first: safe, on plan and fair on price.";
export const GOALS = [
  { id: "g1", title: "Zero harm", measure: "LTIs this year", target: "0", actual: "0", progress: 100, perspective: "People" },
  { id: "g2", title: "Deliver the contract plan", measure: "Tonnes vs plan, year to date", target: "100%", actual: "96%", progress: 96, perspective: "Client" },
  { id: "g3", title: "Earn a healthy margin", measure: "Contract margin", target: "16%", actual: "14.2%", progress: 89, perspective: "Financial" },
  { id: "g4", title: "Win the contract renewal", measure: "Client scorecard", target: "4.5 of 5", actual: "4.1", progress: 91, perspective: "Client" },
  { id: "g5", title: "Reliable fleet", measure: "Physical availability", target: "88%", actual: "86.2%", progress: 98, perspective: "Process" },
];
export const STRATEGY_MAP = [
  { row: "Financial", items: ["Grow margin to 16%", "Cut cost per tonne by 5%", "Collect within 30 days"] },
  { row: "Client", items: ["Hit the monthly plan", "Meet all 10 SLAs", "Renew the contract in 2028"] },
  { row: "Process", items: ["Fleet availability 88%", "Plan every shift the day before", "Close actions with evidence"] },
  { row: "People", items: ["Zero harm", "Every operator certified", "Supervisors run effective RAPs"] },
];
export const CASCADE_ROWS = [
  { goal: "Deliver the contract plan", objective: "Hit weekly tonnes", kpi: "Tonnes vs plan", module: "production", target: "196 000 t/week", status: "red" },
  { goal: "Deliver the contract plan", objective: "Load trucks faster", kpi: "Loads per hour", module: "production", target: "6.0", status: "amber" },
  { goal: "Reliable fleet", objective: "Do planned maintenance on time", kpi: "PM adherence", module: "engineering", target: "95%", status: "amber" },
  { goal: "Reliable fleet", objective: "Fewer breakdowns", kpi: "MTBF", module: "engineering", target: "160 h", status: "amber" },
  { goal: "Zero harm", objective: "Leading safety work every shift", kpi: "Task observations", module: "safety", target: "20/week", status: "amber" },
  { goal: "Earn a healthy margin", objective: "Control cost", kpi: "Cost per tonne", module: "finance", target: "R37.50", status: "red" },
  { goal: "Earn a healthy margin", objective: "Claim client delays", kpi: "Claims raised", module: "commercial", target: "All within 7 days", status: "green" },
  { goal: "Reliable fleet", objective: "Parts on site", kpi: "Stock-outs", module: "supply", target: "0", status: "red" },
  { goal: "Zero harm", objective: "Trained operators", kpi: "Training compliance", module: "people", target: "95%", status: "amber" },
];

// ─── Operating model ──────────────────────────────────────────────────────────
export const FLEET = [
  { group: "Excavators", icon: "excavator", count: 4, owned: 3, leased: 1 },
  { group: "Haul trucks", icon: "truck", count: 14, owned: 10, leased: 4 },
  { group: "Drill rigs", icon: "drill", count: 3, owned: 2, leased: 1 },
  { group: "Dozers and graders", icon: "dozer", count: 5, owned: 5, leased: 0 },
  { group: "Water bowsers and LDVs", icon: "ldv", count: 9, owned: 4, leased: 5 },
];
export const VALUE_CHAIN = ["Client contract", "Mine plan", "Drill and blast", "Load and haul", "Measure and invoice"];
export const PEOPLE_BY_MODULE = [
  { module: "production", count: 96 }, { module: "engineering", count: 38 }, { module: "safety", count: 6 },
  { module: "people", count: 3 }, { module: "finance", count: 5 }, { module: "commercial", count: 2 }, { module: "supply", count: 4 },
];
export const SYSTEMS = [
  { area: "Machine hours and loads", system: "Fleet telematics (Cat VisionLink)", mode: "Automatic" },
  { area: "Shift tonnes", system: "Weighbridge export", mode: "Automatic" },
  { area: "Downtime codes", system: "None: tablet capture in MOS", mode: "Manual" },
  { area: "Work orders", system: "None: MOS maintenance", mode: "Manual" },
  { area: "Payroll and leave", system: "Sage Payroll", mode: "Import" },
  { area: "Accounts", system: "Sage Business Cloud", mode: "Import" },
];

// ─── Health and risk ──────────────────────────────────────────────────────────
export const HEALTH = {
  score: 72, baseline: 61, band: "Watch", coverage: 78, confidence: "Medium",
  areas: [
    { area: "Safety", score: 88 }, { area: "Production", score: 68 }, { area: "Fleet", score: 64 },
    { area: "Finance", score: 70 }, { area: "People", score: 74 }, { area: "Client", score: 79 }, { area: "Governance", score: 66 },
  ],
  trend: [{ m: "Jul", s: 61 }, { m: "Aug", s: 63 }, { m: "Sep", s: 66 }, { m: "Oct", s: 69 }, { m: "Nov", s: 70 }, { m: "Dec", s: 72 }],
};
export const RISKS = [
  { id: "R1", title: "Key haul trucks fail repeatedly", likelihood: 4, impact: 4, module: "engineering", owner: "Engineering manager", trend: "up" },
  { id: "R2", title: "Client cuts volumes in 2027", likelihood: 2, impact: 5, module: "commercial", owner: "Contract manager", trend: "flat" },
  { id: "R3", title: "Fuel price increase not recovered in rates", likelihood: 3, impact: 4, module: "finance", owner: "Financial manager", trend: "up" },
  { id: "R4", title: "Serious injury on haul road at night", likelihood: 2, impact: 5, module: "safety", owner: "SHEQ officer", trend: "down" },
  { id: "R5", title: "Shortage of certified operators", likelihood: 3, impact: 3, module: "people", owner: "HR officer", trend: "up" },
  { id: "R6", title: "Explosives delivery delays", likelihood: 2, impact: 3, module: "supply", owner: "Stores officer", trend: "flat" },
  { id: "R7", title: "Rain season stops pit for days", likelihood: 4, impact: 3, module: "production", owner: "Mine overseer", trend: "up" },
];

// ─── MOS: forecast, plan, execute, review, report ─────────────────────────────
export const FORECAST = [
  { m: "Jan", contract: 820, forecast: 790 }, { m: "Feb", contract: 760, forecast: 700 }, { m: "Mar", contract: 840, forecast: 820 },
  { m: "Apr", contract: 820, forecast: 830 }, { m: "May", contract: 860, forecast: 870 }, { m: "Jun", contract: 840, forecast: 850 },
  { m: "Jul", contract: 860, forecast: 865 }, { m: "Aug", contract: 860, forecast: 860 }, { m: "Sep", contract: 840, forecast: 845 },
  { m: "Oct", contract: 860, forecast: 850 }, { m: "Nov", contract: 820, forecast: 800 }, { m: "Dec", contract: 700, forecast: 690 },
];
export const CAPACITY = [
  { group: "Excavators", required: 2650, available: 2780 },
  { group: "Haul trucks", required: 9400, available: 9050 },
  { group: "Drill rigs", required: 1700, available: 1950 },
];
export const WEEK_PLAN = [
  { day: "Mon", coal: 16, waste: 12.5, blasts: 1 }, { day: "Tue", coal: 16, waste: 12.5, blasts: 0 }, { day: "Wed", coal: 16, waste: 13, blasts: 1 },
  { day: "Thu", coal: 15, waste: 12, blasts: 0 }, { day: "Fri", coal: 16, waste: 13, blasts: 1 }, { day: "Sat", coal: 14, waste: 11, blasts: 0 },
  { day: "Sun", coal: 10, waste: 8, blasts: 0 },
];
export const LINEUP = [
  { machine: "EX-01", type: "Excavator", day: "T. Mokoena", night: "S. Dlamini", status: "running" },
  { machine: "EX-02", type: "Excavator", day: "P. Nkosi", night: "M. Khumalo", status: "running" },
  { machine: "HT-03", type: "Haul truck", day: "L. Sithole", night: "J. Mahlangu", status: "running" },
  { machine: "HT-07", type: "Haul truck", day: "Workshop", night: "Workshop", status: "down" },
  { machine: "HT-09", type: "Haul truck", day: "N. Zulu", night: "No operator", status: "gap" },
  { machine: "DR-02", type: "Drill rig", day: "K. Ndlovu", night: "Service 22:00", status: "service" },
];
export const TIME_MODEL = [
  { machine: "EX-01", productive: 9.1, operational: 1.2, engineering: 0.4, standby: 1.3 },
  { machine: "EX-02", productive: 8.4, operational: 1.6, engineering: 0.8, standby: 1.2 },
  { machine: "HT-03", productive: 9.6, operational: 1.1, engineering: 0.2, standby: 1.1 },
  { machine: "HT-07", productive: 0, operational: 0, engineering: 12, standby: 0 },
  { machine: "HT-09", productive: 7.2, operational: 0.9, engineering: 0.3, standby: 3.6 },
  { machine: "DR-02", productive: 8.0, operational: 1.5, engineering: 1.0, standby: 1.5 },
];
export const TIERS = [
  { tier: 0, name: "Shift start and handover", cadence: "Every shift, 15 min", chair: "Shift supervisor", next: "Today 18:00", open: 3, module: "production" },
  { tier: 1, name: "Daily production RAP", cadence: "Daily 07:30, 30 min", chair: "Mine overseer", next: "Tomorrow 07:30", open: 7, module: "production" },
  { tier: 1, name: "Daily maintenance planning", cadence: "Daily 07:00, 20 min", chair: "Engineering foreman", next: "Tomorrow 07:00", open: 6, module: "engineering" },
  { tier: 2, name: "Weekly contract RAP", cadence: "Monday 10:00, 60 min", chair: "Contract manager", next: "Mon 14 Dec", open: 9, module: "commercial" },
  { tier: 2, name: "Weekly safety committee", cadence: "Wednesday 14:00, 60 min", chair: "SHEQ officer", next: "Wed 16 Dec", open: 4, module: "safety" },
  { tier: 3, name: "Monthly executive RAP", cadence: "First Tuesday, 2 h", chair: "Managing director", next: "Tue 5 Jan", open: 5, module: null },
  { tier: 4, name: "Quarterly board and strategy", cadence: "Quarterly, half day", chair: "Board chair", next: "Thu 21 Jan", open: 2, module: null },
];
export const ACTIONS = [
  { id: "A-112", text: "Replace HT-07 hydraulic pump and send the failed pump for analysis", owner: "B. Mthembu", module: "engineering", due: "11 Dec", original: "9 Dec", slips: 1, status: "at_risk", evidence: false, tier: 1 },
  { id: "A-108", text: "Book DR-02 250-hour service into Friday night line-up", owner: "K. Ndlovu", module: "engineering", due: "11 Dec", original: "11 Dec", slips: 0, status: "open", evidence: false, tier: 1 },
  { id: "A-104", text: "Submit tonnes recovery plan for week 51", owner: "T. Mokoena", module: "production", due: "14 Dec", original: "14 Dec", slips: 0, status: "open", evidence: false, tier: 2 },
  { id: "A-097", text: "Train two night-shift relief operators on haul trucks", owner: "L. Botha", module: "people", due: "18 Dec", original: "4 Dec", slips: 2, status: "overdue", evidence: false, tier: 2 },
  { id: "A-095", text: "Raise claim for 6 h client weighbridge outage on 2 Dec", owner: "R. Pillay", module: "commercial", due: "9 Dec", original: "9 Dec", slips: 0, status: "done", evidence: true, tier: 2 },
  { id: "A-091", text: "Install berm on haul road bend at ramp 3", owner: "S. Dlamini", module: "safety", due: "8 Dec", original: "8 Dec", slips: 0, status: "done", evidence: true, tier: 0 },
  { id: "A-088", text: "Agree emergency stock levels for HT hydraulic pumps", owner: "N. Mabaso", module: "supply", due: "7 Dec", original: "30 Nov", slips: 2, status: "overdue", evidence: false, tier: 2 },
];
export const KPIS = [
  { id: "tonnes", label: "Tonnes moved, week to date", actual: 182400, plan: 196000, unit: "t", kind: "output", better: "up", module: "production", spark: [27, 28, 26, 29, 25, 24, 23] },
  { id: "availability", label: "Physical availability", actual: 86.2, plan: 88, unit: "%", kind: "output", better: "up", module: "engineering", spark: [89, 88, 87, 88, 86, 85, 86] },
  { id: "net_util", label: "Net utilisation", actual: 71.5, plan: 75, unit: "%", kind: "output", better: "up", module: "production", spark: [74, 75, 73, 72, 71, 70, 72] },
  { id: "cost_t", label: "Cost per tonne", actual: 38.9, plan: 37.5, unit: "R/t", kind: "output", better: "down", module: "finance", spark: [37, 37.4, 37.8, 38, 38.6, 39.1, 38.9] },
  { id: "pm", label: "PM adherence", actual: 92, plan: 95, unit: "%", kind: "input", better: "up", module: "engineering", spark: [96, 95, 94, 93, 92, 92, 92] },
  { id: "preshift", label: "Pre-shift checks done", actual: 98, plan: 100, unit: "%", kind: "input", better: "up", module: "safety", spark: [100, 99, 100, 98, 97, 99, 98] },
  { id: "ltis", label: "LTIs this month", actual: 0, plan: 0, unit: "", kind: "output", better: "down", module: "safety", spark: [0, 0, 0, 0, 0, 0, 0] },
  { id: "overdue", label: "Actions overdue", actual: 4, plan: 0, unit: "", kind: "input", better: "down", module: null, spark: [1, 2, 2, 3, 3, 4, 4] },
  { id: "loads_hr", label: "Loads per hour", actual: 5.4, plan: 6, unit: "", kind: "output", better: "up", module: "production", spark: [5.9, 5.8, 5.6, 5.7, 5.5, 5.4, 5.4] },
  { id: "backlog", label: "Backlog, crew-weeks", actual: 3.1, plan: 3, unit: "", kind: "input", better: "down", module: "engineering", spark: [2.4, 2.6, 2.7, 2.9, 3, 3.1, 3.1] },
  { id: "pto", label: "Task observations", actual: 18, plan: 20, unit: "", kind: "input", better: "up", module: "safety", spark: [3, 6, 9, 12, 14, 16, 18] },
  { id: "absent", label: "Absenteeism", actual: 4.8, plan: 3, unit: "%", kind: "output", better: "down", module: "people", spark: [3.2, 3.5, 4, 4.4, 4.6, 4.9, 4.8] },
  { id: "training", label: "Training compliance", actual: 91, plan: 95, unit: "%", kind: "input", better: "up", module: "people", spark: [88, 89, 89, 90, 90, 91, 91] },
  { id: "margin", label: "Contract margin, month to date", actual: 14.2, plan: 16, unit: "%", kind: "output", better: "up", module: "finance", spark: [15.8, 15.5, 15.1, 14.9, 14.6, 14.4, 14.2] },
  { id: "sla", label: "SLAs met", actual: 9, plan: 10, unit: "of 10", kind: "output", better: "up", module: "commercial", spark: [10, 10, 9, 9, 9, 9, 9] },
  { id: "stockouts", label: "Stock-outs this week", actual: 3, plan: 0, unit: "", kind: "input", better: "down", module: "supply", spark: [0, 0, 1, 1, 2, 3, 3] },
];
export const COMPANY_KPI_IDS = ["tonnes", "availability", "net_util", "cost_t", "pm", "preshift", "ltis", "overdue"];
export const WEEKLY_TONNES = [
  { w: "W43", plan: 192, actual: 195 }, { w: "W44", plan: 196, actual: 191 }, { w: "W45", plan: 196, actual: 198 }, { w: "W46", plan: 190, actual: 186 },
  { w: "W47", plan: 196, actual: 193 }, { w: "W48", plan: 196, actual: 184 }, { w: "W49", plan: 196, actual: 189 }, { w: "W50", plan: 196, actual: 182 },
];
export const DOWNTIME_PARETO = [
  { code: "Hydraulics", hours: 46, owner: "Contractor" }, { code: "No operator", hours: 31, owner: "Contractor" },
  { code: "Waiting on blast", hours: 22, owner: "Contractor" }, { code: "Rain", hours: 18, owner: "Force majeure" },
  { code: "Client weighbridge", hours: 12, owner: "Client" }, { code: "Tyres", hours: 9, owner: "Contractor" }, { code: "Refuelling", hours: 7, owner: "Contractor" },
];
export const MARGIN_BRIDGE = [
  { step: "Planned margin", value: 16.0, kind: "total" }, { step: "Lower tonnes", value: -1.1 }, { step: "Fuel price", value: -0.6 },
  { step: "Hydraulic repairs", value: -0.5 }, { step: "Claims recovered", value: 0.4 }, { step: "Actual margin", value: 14.2, kind: "total" },
];
export const ALERTS = [
  { level: "red", text: "Haul truck HT-07 down 14 hours: hydraulic pump, second failure in 3 weeks.", modules: ["engineering", "production"], go: "/mos/execute" },
  { level: "red", text: "Tonnes 7% behind plan this week. Recovery plan due at Monday's contract RAP.", modules: ["production", "commercial"], go: "/mos/review" },
  { level: "amber", text: "HT-09 has no night operator tonight.", modules: ["people", "production"], go: "/mos/plan" },
  { level: "amber", text: "2 actions have slipped twice: escalate to the weekly RAP.", modules: ["people", "supply"], go: "/mos/review" },
];
export const HANDOFFS = [
  { from: "engineering", to: "production", what: "Machines available per shift, services booked", status: "late" },
  { from: "production", to: "engineering", what: "Breakdown reports and defect cards", status: "ok" },
  { from: "people", to: "production", what: "Operators rostered and trained per machine", status: "late" },
  { from: "safety", to: "production", what: "Area clearances and blast exclusion times", status: "ok" },
  { from: "production", to: "finance", what: "Measured tonnes and hours for invoicing", status: "ok" },
  { from: "production", to: "commercial", what: "Client-caused delays for claims", status: "ok" },
  { from: "supply", to: "engineering", what: "Parts on site for each work order", status: "late" },
  { from: "finance", to: "commercial", what: "Margin by activity for rate reviews", status: "ok" },
];

// ─── Continuous improvement ───────────────────────────────────────────────────
export const IDEA_STAGES = ["Raised", "Assessed", "In trial", "Proven"];
export const IDEAS = [
  { id: "I-31", title: "Hot-seat changes at the pit instead of the workshop", stage: "Proven", track: "Opex", value: 410000, module: "production" },
  { id: "I-34", title: "Hydraulic hose inspection added to pre-shift check", stage: "In trial", track: "Opex", value: 260000, module: "engineering" },
  { id: "I-36", title: "Lease two extra trucks for rain-season recovery", stage: "Assessed", track: "Capex", value: 900000, module: "commercial" },
  { id: "I-38", title: "Bid for the client's new east pit overburden", stage: "Assessed", track: "Growth", value: 6200000, module: "commercial" },
  { id: "I-40", title: "Shorter daily RAP with one-page pack", stage: "In trial", track: "Management processes", value: 0, module: null },
  { id: "I-41", title: "Fuel bowser at ramp 3 to cut queueing", stage: "Raised", track: "Opex", value: 180000, module: "supply" },
  { id: "I-42", title: "Night-shift relief operator pool", stage: "Raised", track: "Management processes", value: 120000, module: "people" },
];

// ─── Academy ──────────────────────────────────────────────────────────────────
export const COURSES = ["Running a RAP", "Writing a good action", "Shift capture", "Downtime codes", "Pre-shift risk assessment"];
export const TRAINING = [
  { name: "T. Mokoena", role: "Mine overseer", module: "production", status: ["done", "done", "done", "done", "done"] },
  { name: "B. Mthembu", role: "Engineering foreman", module: "engineering", status: ["done", "progress", "done", "done", "done"] },
  { name: "S. Dlamini", role: "Shift supervisor", module: "production", status: ["progress", "done", "done", "done", "done"] },
  { name: "K. Ndlovu", role: "Drill operator", module: "production", status: ["none", "none", "done", "progress", "done"] },
  { name: "R. Pillay", role: "Contract manager", module: "commercial", status: ["done", "done", "none", "none", "none"] },
  { name: "N. Mabaso", role: "Stores officer", module: "supply", status: ["none", "progress", "none", "none", "done"] },
];
export const IDPS = [
  { name: "S. Dlamini", role: "Shift supervisor", goal: "Ready for mine overseer in 18 months", progress: 45, rapScore: 82 },
  { name: "B. Mthembu", role: "Engineering foreman", goal: "Lead the reliability programme", progress: 60, rapScore: 76 },
  { name: "N. Mabaso", role: "Stores officer", goal: "Run stock planning for all sites", progress: 25, rapScore: 58 },
];

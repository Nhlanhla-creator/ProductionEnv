/**
 * Sample data for the MOS ERP preview. Ocean Blue Mine: a contract miner doing drill-and-blast
 * and load-and-haul for one coal client, two 12-hour shifts. Made up but realistic.
 * Nothing here is read from or written to Firestore.
 */

export const COMPANY = {
  name: "Ocean Blue Mine",
  site: "Pit 2, Mpumalanga coalfield",
  client: "Inyanga Coal (sample customer)",
  contract: "Load-and-haul and drill-and-blast, 5 years, year 2",
  week: "Week 50, 7 to 13 December 2026",
  shifts: "Day 06:00 to 18:00, night 18:00 to 06:00",
};

// ─── Modules (who) ────────────────────────────────────────────────────────────
export const MODULES = [
  { id: "finance", label: "Finance", lead: "Financial manager", color: "#7D3C52", icon: "coins",
    focus: "Every tonne invoiced, costs controlled, cash collected and the margin understood." },
  { id: "commercial", label: "Sales and commercial", short: "Commercial", lead: "Contract manager", color: "#B0683A", icon: "handshake",
    focus: "Win and keep the right work: deliver what the contract promises, claim what the customer owes, grow the order book." },
  { id: "production", label: "Production", lead: "Mine overseer", color: "#8C4A2F", icon: "truck",
    focus: "Move the planned tonnes safely each shift with the machines and people available." },
  { id: "engineering", label: "Engineering", lead: "Engineering manager", color: "#2F7A8C", icon: "wrench",
    focus: "Keep machines available and reliable at the lowest cost per operating hour." },
  { id: "supply", label: "Supply", lead: "Procurement and stores officer", color: "#5E7D45", icon: "package",
    focus: "Parts, fuel and explosives on site when needed, bought at the right price." },
  { id: "safety", label: "Safety", lead: "SHEQ officer", color: "#2A8077", icon: "shield",
    focus: "Nobody gets hurt: leading safety work done every shift, incidents closed with evidence." },
  { id: "people", label: "People", lead: "HR manager", color: "#7E4F7A", icon: "users",
    focus: "The right people, skilled, present and growing: administration, labour relations, development and workforce planning." },
  { id: "esg", label: "Sustainability (ESG) and corporate affairs", short: "ESG", lead: "Corporate affairs and ESG lead", color: "#5F8A64", icon: "leaf",
    focus: "Run environmental and social performance, report ESG in full (governance measures come from Governance, legal and compliance), and manage community, regulator and stakeholder relations." },
  { id: "legal", label: "Governance, legal and compliance", short: "Governance", lead: "Company secretary and compliance officer", color: "#5E5A8C", icon: "scale",
    focus: "Run the board, delegations and policies; keep every licence, permit, contract and obligation current; and manage legal matters before they become costly. The G in ESG." },
  { id: "it", label: "IT and data", short: "IT", lead: "IT and data lead", color: "#546E7A", icon: "server",
    focus: "Keep systems running and data flowing on time, and protect the company's information." },
];
export const moduleById = (id) => MODULES.find((m) => m.id === id) || null;

// ─── Buckets (what) and their pages ───────────────────────────────────────────
export const BUCKETS = [
  { id: "overview", label: "Overview", question: "Where do we stand against our baseline, our strategy and our risks?", icon: "grid",
    pages: [
      { path: "/mos", label: "At a glance" },
      { path: "/mos/diagnostic", label: "Diagnostic" },
      { path: "/mos/fundability", label: "Fundability" },
      { path: "/mos/passport", label: "Supplier passport" },
      { path: "/mos/risk", label: "Risk" },
    ] },
  { id: "strategy", label: "Strategy", question: "Where are we going, and how are we set up to get there?", icon: "compass",
    pages: [
      { path: "/mos/strategy", label: "Vision and goals" },
      { path: "/mos/operating-model", label: "Business model" },
      { path: "/mos/strategy-execution", label: "Strategy execution" },
    ] },
  { id: "mos", label: "Run my business", question: "Are we delivering, week by week and shift by shift?", icon: "gauge",
    pages: [
      { path: "/mos/forecast", label: "Forecast" },
      { path: "/mos/plan", label: "Plan" },
      { path: "/mos/execute", label: "Execute" },
      { path: "/mos/report", label: "Report" },
      { path: "/mos/review", label: "Review" },
    ] },
  { id: "improvement", label: "Continuous improvement", question: "How do we keep getting better?", icon: "trending",
    pages: [{ path: "/mos/improvement", label: "Continuous improvement" }] },
  { id: "academy", label: "Academy", question: "Do our people have the skills to run all of this?", icon: "cap",
    pages: [{ path: "/mos/start", label: "Start here" }, { path: "/mos/academy", label: "Academy" }] },
];
// Old addresses that now live inside another page. bucketOfPath also finds Setup (defined further down).
export const PAGE_ALIAS = { "/mos/baseline": "/mos/diagnostic", "/mos/health": "/mos", "/mos/actions": "/mos/review", "/mos/meetings": "/mos/review", "/mos/setup/kpis": "/mos/kpis", "/mos/setup/meetings": "/mos/review", "/mos/setup/benchmarks": "/mos/kpis" };
export const bucketOfPath = (path) => { const p = PAGE_ALIAS[path] || path; return [...BUCKETS, SETUP].find((b) => b.pages.some((x) => x.path === p)) || null; };

// ─── Strategy ─────────────────────────────────────────────────────────────────
export const VISION = "Be the contract miner customers renew first: safe, on plan and fair on price.";
export const MISSION = "We move ore and waste for mining customers safely, on plan and at a fair price, with skilled local people and a fleet we keep reliable.";
export const VALUES = [
  { name: "Safety first", means: "We stop the job when it is not safe, and nobody is blamed for stopping it." },
  { name: "Own it", means: "We do what we said by the date we said, and close actions with evidence." },
  { name: "Straight talk", means: "We say what the numbers show, good or bad, early." },
  { name: "Better every shift", means: "We look for one thing to improve every shift and share it." },
  { name: "Grow our people", means: "We train, coach and promote from within, and hire locally first." },
];
// Default goal headings: recognisable balanced-scorecard style categories. Every company can rename, add or remove them.
export const GOAL_CATEGORIES = [
  { id: "financial", label: "Financial", question: "How do we create value for owners and funders?" },
  { id: "customer", label: "Customers and growth", question: "How do we keep customers and win new work?" },
  { id: "delivery", label: "Operations and delivery", question: "What must we do brilliantly every day?" },
  { id: "people", label: "People and capability", question: "What skills and culture do we need?" },
  { id: "sustainability", label: "Safety and sustainability", question: "How do we keep people safe and keep our licence to operate?" },
  { id: "governance", label: "Governance and compliance", question: "How do we stay in control and compliant?" },
];
export const GOALS = [
  { id: "g8", title: "Earn a healthy margin", measure: "Contract margin", target: "16%", actual: "14.2%", progress: 89, category: "financial", module: "finance" },
  { id: "g11", title: "A strong cash position", measure: "Debtors days · cash cover", target: "30 days · 6 weeks", actual: "45 days · 5.5 weeks", progress: 72, category: "financial", module: "finance" },
  { id: "g1", title: "Grow the organisation", measure: "Revenue, R million a year", target: "500", actual: "412", progress: 82, category: "customer", module: "commercial" },
  { id: "g2", title: "Win the contract renewal", measure: "Customer scorecard", target: "4.5 of 5", actual: "4.1", progress: 91, category: "customer", module: "commercial" },
  { id: "g3", title: "Deliver the contract plan", measure: "Tonnes vs plan, year to date", target: "100%", actual: "96%", progress: 96, category: "delivery", module: "production" },
  { id: "g4", title: "Reliable fleet", measure: "Physical availability", target: "88%", actual: "86.2%", progress: 98, category: "delivery", module: "engineering" },
  { id: "g5", title: "Secure supply at lower cost", measure: "Procurement savings this year", target: "R1.2m", actual: "R0.7m", progress: 58, category: "delivery", module: "supply" },
  { id: "g7", title: "A skilled, stable workforce", measure: "Operators certified · staff turnover", target: "100% · under 8%", actual: "91% · 11%", progress: 80, category: "people", module: "people" },
  { id: "g6", title: "Zero harm", measure: "LTIs this year (zero harm is our objective, tracked through LTIs and critical controls)", target: "0", actual: "0", progress: 100, category: "sustainability", module: "safety" },
  { id: "g9", title: "Licence to operate", measure: "ESG score · B-BBEE level", target: "75 · Level 2", actual: "68 · Level 3", progress: 85, category: "sustainability", module: "esg" },
  { id: "g10", title: "Compliant and secure", measure: "Obligations met · system uptime", target: "100% · 99.5%", actual: "94% · 98.9%", progress: 94, category: "governance", module: "legal" },
];
// Each function's ultimate goal, the company goal it serves, and its three priorities with KPI and milestones.
export const FUNCTION_STRATEGY = [
  { module: "commercial", goal: "Keep our customer and win the next one", serves: ["g2", "g1"], priorities: [
    { title: "Meet every SLA, every month", kpi: "SLAs met", target: "10 of 10", status: "amber", milestones: [["Q1 2027", "SLA review with customer", "done"], ["Q3 2027", "Renewal proposal submitted", "planned"]] },
    { title: "Submit four quality bids a year", kpi: "Bids submitted", target: "4 a year", status: "amber", milestones: [["Q1 2027", "Bid team and templates in place", "on_track"], ["Q4 2027", "Two bids submitted", "planned"]] },
    { title: "Claim every customer delay within 7 days", kpi: "Claims raised within 7 days", target: "100%", status: "green", milestones: [["Q1 2027", "Delay log live in the MOS", "done"]] },
  ] },
  { module: "production", goal: "Deliver the plan safely, every shift", serves: ["g3"], priorities: [
    { title: "Hit weekly tonnes", kpi: "Tonnes vs plan", target: "196 kt a week", status: "red", milestones: [["Q1 2027", "Weekly plan locked every Friday", "late"], ["Q2 2027", "Four weeks in a row on plan", "planned"]] },
    { title: "Load trucks faster", kpi: "Loads per hour", target: "6.0", status: "amber", milestones: [["Q1 2027", "Bench and ramp standards agreed", "on_track"]] },
    { title: "Cut hot-seat change time", kpi: "Hot-seat change", target: "8 min", status: "red", milestones: [["Q2 2027", "Hot-seat bays at both pits", "planned"]] },
  ] },
  { module: "engineering", goal: "Keep machines available and reliable", serves: ["g4"], priorities: [
    { title: "Fleet availability at 88%", kpi: "Physical availability", target: "88%", status: "amber", milestones: [["Q1 2027", "HT-07 pump root cause closed", "on_track"], ["Q2 2027", "88% for a full month", "planned"]] },
    { title: "Planned maintenance on time", kpi: "PM adherence", target: "95%", status: "amber", milestones: [["Q1 2027", "Services booked in every line-up", "on_track"]] },
    { title: "Stop repeat failures", kpi: "MTBF, haul trucks", target: "160 h", status: "amber", milestones: [["Q2 2027", "Top-5 failure modes fixed", "planned"]] },
  ] },
  { module: "supply", goal: "Right part, right place, lowest total cost", serves: ["g5"], priorities: [
    { title: "No stock-outs on critical spares", kpi: "Stock-outs", target: "0", status: "red", milestones: [["Q1 2027", "Critical spares list agreed with Engineering", "late"]] },
    { title: "Save R1.2m on tyres and fuel", kpi: "Procurement savings", target: "R1.2m", status: "amber", milestones: [["Q2 2027", "Tyre contract renegotiated", "planned"]] },
    { title: "Buy local and from B-BBEE suppliers", kpi: "B-BBEE procurement spend, % of total measured procurement spend", target: "70%", status: "green", milestones: [["Q1 2027", "Local supplier day", "done"]] },
  ] },
  { module: "safety", goal: "Everyone home unharmed, every day", serves: ["g6"], priorities: [
    { title: "Leading safety work every shift", kpi: "Task observations", target: "20 a week", status: "amber", milestones: [["Q1 2027", "Observation app on every supervisor's phone", "on_track"]] },
    { title: "Close every near miss within 7 days", kpi: "Near misses closed in 7 days", target: "100%", status: "amber", milestones: [["Q1 2027", "Near-miss review in daily RAP", "done"]] },
    { title: "Critical controls checked", kpi: "Critical-control checks", target: "100%", status: "green", milestones: [["Q2 2027", "Fatal-risk protocols audited", "planned"]] },
  ] },
  { module: "people", goal: "The right skilled people, and they stay", serves: ["g7"], priorities: [
    { title: "Certify every operator", kpi: "Operators certified", target: "100%", status: "amber", milestones: [["Q1 2027", "Night-shift relief pool trained", "late"]] },
    { title: "Keep good people", kpi: "Staff turnover", target: "Under 8%", status: "red", milestones: [["Q2 2027", "Stay interviews for all supervisors", "planned"]] },
    { title: "Successors for critical roles", kpi: "Critical roles with a successor", target: "80%", status: "amber", milestones: [["Q3 2027", "Succession plan approved", "planned"]] },
  ] },
  { module: "esg", goal: "Keep our licence to operate", serves: ["g9"], priorities: [
    { title: "Cut diesel emissions per tonne", kpi: "kg CO2e per tonne", target: "2.1", status: "amber", milestones: [["Q2 2027", "Idle-time limits on all trucks", "planned"]] },
    { title: "Keep community commitments", kpi: "SLP projects on schedule", target: "4 of 4", status: "amber", milestones: [["Q1 2027", "Community forum held", "done"]] },
    { title: "Reach B-BBEE Level 2", kpi: "B-BBEE level", target: "Level 2", status: "amber", milestones: [["Q4 2027", "Verification audit", "planned"]] },
  ] },
  { module: "legal", goal: "Always compliant, no surprises", serves: ["g10"], priorities: [
    { title: "Every licence and permit current", kpi: "Compliance obligations met", target: "100%", status: "amber", milestones: [["Q1 2027", "Water use licence renewal lodged", "on_track"]] },
    { title: "No contract expires unnoticed", kpi: "Expiring in 90 days, unplanned", target: "0", status: "amber", milestones: [["Q1 2027", "Contract register with alerts", "done"]] },
    { title: "Close legal matters within 90 days", kpi: "Open legal matters", target: "2 or fewer", status: "red", milestones: [["Q2 2027", "Two oldest matters settled", "planned"]] },
  ] },
  { module: "it", goal: "Reliable data and secure systems", serves: ["g10"], priorities: [
    { title: "Shift data in by 08:00", kpi: "Data captured by 08:00", target: "98%", status: "amber", milestones: [["Q1 2027", "Tablet capture at both pits", "on_track"]] },
    { title: "Core systems always up", kpi: "Core system uptime", target: "99.5%", status: "amber", milestones: [["Q2 2027", "Backup link to site office", "planned"]] },
    { title: "Everyone security-trained", kpi: "Staff with security training", target: "100%", status: "red", milestones: [["Q1 2027", "Phishing training for all office staff", "late"]] },
  ] },
  { module: "finance", goal: "Healthy margin and strong cash", serves: ["g8", "g11"], priorities: [
    { title: "Cost per tonne at R37.50", kpi: "Cost per tonne", target: "R37.50", status: "red", milestones: [["Q1 2027", "Cost per tonne by pit, weekly", "on_track"]] },
    { title: "Get paid in 30 days", kpi: "Debtors days", target: "30", status: "red", milestones: [["Q1 2027", "Payment-terms plan agreed with customer", "late"]] },
    { title: "Six weeks of cash cover", kpi: "Cash cover", target: "6 weeks", status: "amber", milestones: [["Q3 2027", "Overdraft facility renewed", "planned"]] },
  ] },
];
// Functions whose strategy has already been pushed into their own MOS in the sample.
export const PUSHED_DEFAULT = ["production", "engineering", "safety"];

export const STRATEGY_MAP = [
  { row: "Financial", items: ["Grow revenue to R500m", "Margin back to 16%", "Collect within 30 days"] },
  { row: "Growth and customer", items: ["Renew the contract in 2028", "Win a second customer", "Enter construction by 2030"] },
  { row: "Process", items: ["Fleet availability 88%", "Hit the monthly plan", "Cut procurement cost by 5%"] },
  { row: "People and society", items: ["Zero harm", "Every operator certified", "Turnover under 8%", "B-BBEE Level 2 and community trust"] },
];
export const CASCADE_ROWS = [
  { goal: "Grow the organisation", objective: "Win a second mining customer", kpi: "Bids submitted", module: "commercial", target: "4 this year", status: "amber" },
  { goal: "Grow the organisation", objective: "Enter construction earthworks", kpi: "Construction revenue", module: "commercial", target: "R40m by 2030", status: "green" },
  { goal: "Grow the organisation", objective: "Assess one acquisition", kpi: "Targets screened", module: "finance", target: "3 by June", status: "amber" },
  { goal: "Win the contract renewal", objective: "Meet every SLA", kpi: "SLAs met", module: "commercial", target: "10 of 10", status: "amber" },
  { goal: "Deliver the contract plan", objective: "Hit weekly tonnes", kpi: "Tonnes vs plan", module: "production", target: "196 000 t/week", status: "red" },
  { goal: "Deliver the contract plan", objective: "Load trucks faster", kpi: "Loads per hour", module: "production", target: "6.0", status: "amber" },
  { goal: "Reliable fleet", objective: "Do planned maintenance on time", kpi: "PM adherence", module: "engineering", target: "95%", status: "amber" },
  { goal: "Reliable fleet", objective: "Fewer breakdowns", kpi: "MTBF", module: "engineering", target: "160 h", status: "amber" },
  { goal: "Secure supply at lower cost", objective: "Renegotiate tyres and fuel", kpi: "Procurement savings", module: "supply", target: "R1.2m", status: "amber" },
  { goal: "Secure supply at lower cost", objective: "Critical spares on site", kpi: "Stock-outs", module: "supply", target: "0", status: "red" },
  { goal: "Zero harm", objective: "Leading safety work every shift", kpi: "Task observations", module: "safety", target: "20/week", status: "amber" },
  { goal: "A skilled, stable workforce", objective: "Certify every operator", kpi: "Operators certified", module: "people", target: "100%", status: "amber" },
  { goal: "A skilled, stable workforce", objective: "Keep good people", kpi: "Staff turnover", module: "people", target: "Under 8%", status: "red" },
  { goal: "A skilled, stable workforce", objective: "Plan the workforce for growth", kpi: "Critical roles with a successor", module: "people", target: "80%", status: "amber" },
  { goal: "Licence to operate", objective: "Cut diesel emissions per tonne", kpi: "kg CO2e per tonne", module: "esg", target: "2.1", status: "amber" },
  { goal: "Licence to operate", objective: "Spend locally and with B-BBEE suppliers", kpi: "B-BBEE procurement spend, % of total measured procurement spend", module: "supply", target: "70% of spend", status: "green" },
  { goal: "Licence to operate", objective: "Keep community commitments", kpi: "SLP projects on schedule", module: "esg", target: "4 of 4", status: "amber" },
  { goal: "Compliant and secure", objective: "Keep every licence and permit current", kpi: "Compliance obligations met", module: "legal", target: "100%", status: "amber" },
  { goal: "Compliant and secure", objective: "Shift data in on time, every day", kpi: "Data captured by 08:00", module: "it", target: "98%", status: "amber" },
  { goal: "Compliant and secure", objective: "Protect systems and data", kpi: "Staff with security training", module: "it", target: "100%", status: "red" },
  { goal: "Earn a healthy margin", objective: "Control cost", kpi: "Cost per tonne", module: "finance", target: "R37.50", status: "red" },
  { goal: "Earn a healthy margin", objective: "Claim customer delays", kpi: "Claims raised within 7 days", module: "commercial", target: "100%", status: "green" },
];

// ─── Operating model ──────────────────────────────────────────────────────────
export const FLEET = [
  { group: "Excavators", icon: "excavator", count: 4, owned: 3, leased: 1 },
  { group: "Haul trucks", icon: "truck", count: 14, owned: 10, leased: 4 },
  { group: "Drill rigs", icon: "drill", count: 3, owned: 2, leased: 1 },
  { group: "Dozers and graders", icon: "dozer", count: 5, owned: 5, leased: 0 },
  { group: "Water bowsers and LDVs", icon: "ldv", count: 9, owned: 4, leased: 5 },
];
export const VALUE_CHAIN = ["Customer contract", "Mine plan", "Drill and blast", "Load and haul", "Measure and invoice"];
export const PEOPLE_BY_MODULE = [
  { module: "production", count: 96 }, { module: "engineering", count: 38 }, { module: "safety", count: 6 },
  { module: "people", count: 4 }, { module: "finance", count: 5 }, { module: "commercial", count: 2 }, { module: "supply", count: 4 }, { module: "esg", count: 2 }, { module: "legal", count: 1 }, { module: "it", count: 2 },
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
// Health by area, each owned by a function. "data": live (connected), partly (some manual), pending (not connected yet).
export const HEALTH_CATS = [
  { area: "Finance", module: "finance", base: 63, now: 70, data: "live", risk: "Medium",
    sections: [["Profit and costs", 68], ["Cash and liquidity", 62], ["Balance sheet", 78], ["Debt service", 74]],
    why: "Margin is up 2.4 points since July, but debtors at 45 days hold cash back.", how: "Margin, cost per tonne, debtors days, cash cover and loan covenants from the ledger." },
  { area: "Customer", module: "commercial", base: 74, now: 79, data: "live", risk: "Medium",
    sections: [["SLA delivery", 80], ["Revenue concentration", 45], ["Order book", 88], ["Claims recovered", 85]],
    why: "SLAs and claims improved; one customer (Inyanga, two contracts) still brings 97% of revenue.", how: "SLA scorecard, order book months, claims raised and share of revenue from the biggest customer." },
  { area: "Production", module: "production", base: 60, now: 68, data: "live", risk: "High",
    sections: [["Tonnes vs plan", 64], ["Loads per hour", 70], ["Shift handover", 72]],
    why: "Tonnes are still 7% short, mostly on night shift.", how: "Weighbridge tonnes against plan, truck cycles and shift reports." },
  { area: "Fleet", module: "engineering", base: 55, now: 64, data: "live", risk: "High",
    sections: [["Availability", 72], ["Reliability (MTBF)", 58], ["PM adherence", 80], ["Fuel efficiency", 55]],
    why: "Availability is up 4 points, but HT-07 keeps failing and fuel burn is high.", how: "Telematics hours, downtime codes, work orders and fuel issues." },
  { area: "Supply", module: "supply", base: 57, now: 62, data: "partly", risk: "Medium",
    sections: [["Critical spares", 48], ["Supplier delivery", 70], ["Savings", 66]],
    why: "Stock-outs of critical spares are the main drag; stores counts are still manual.", how: "Stores register (manual count weekly), purchase orders and supplier deliveries." },
  { area: "Safety", module: "safety", base: 84, now: 88, data: "live", risk: "Low",
    sections: [["Lagging (LTIs)", 100], ["Leading work", 82], ["Near-miss close-out", 80]],
    why: "No LTIs, and leading safety work is mostly done.", how: "Incident register, task observations and near-miss close-out." },
  { area: "People", module: "people", base: 70, now: 74, data: "live", risk: "Medium",
    sections: [["Capacity", 70], ["Capability and training", 78], ["Stability", 66], ["Productivity", 80]],
    why: "Training is up, but turnover at 11% and six vacancies stretch night shift.", how: "Payroll, training records, absenteeism and vacancies." },
  { area: "ESG", module: "esg", base: 61, now: 66, data: "partly", risk: "Medium",
    sections: [["Environment", 64], ["Social", 70], ["B-BBEE", 62]],
    why: "Community commitments are on track; emissions per tonne still above target.", how: "Fuel-based emissions, water use, SLP projects and the B-BBEE scorecard (entered quarterly)." },
  { area: "Governance", module: "legal", base: 58, now: 66, data: "live", risk: "Medium",
    sections: [["Compliance obligations", 74], ["Action discipline", 58], ["Board and RAP rhythm", 70]],
    why: "RAPs run on time, but actions slip and four permits expire within 90 days.", how: "Obligations register, action closure with evidence and meeting attendance." },
  { area: "IT and data", module: "it", base: null, now: null, data: "pending", risk: "Not assessed",
    sections: [["Data on time", null], ["Uptime", null], ["Security", null]],
    why: "Not scored yet: connect the system monitoring feed to start.", how: "System uptime, data capture times and security training, once connected." },
];
export const HEALTH = {
  score: 72, baseline: 61, band: "Watch", coverage: 78, confidence: "Medium",
  areas: HEALTH_CATS.filter((c) => c.now != null).map((c) => ({ area: c.area, score: c.now })),
  trend: [{ m: "Jul", s: 61 }, { m: "Aug", s: 63 }, { m: "Sep", s: 66 }, { m: "Oct", s: 69 }, { m: "Nov", s: 70 }, { m: "Dec", s: 72 }],
  // Monthly score by area since the baseline, for the heat map.
  history: {
    Finance: [63, 64, 66, 67, 69, 70], Customer: [74, 75, 76, 77, 78, 79], Production: [60, 61, 64, 66, 66, 68], Fleet: [55, 57, 58, 61, 62, 64],
    Supply: [57, 56, 58, 60, 61, 62], Safety: [84, 85, 86, 86, 87, 88], People: [70, 70, 71, 72, 73, 74], ESG: [61, 62, 63, 64, 65, 66], Governance: [58, 60, 61, 63, 64, 66],
  },
};
export const RISK_AREAS = [
  { id: "business", label: "Business (external)", color: "#3E2723" },
  { id: "commercial", label: "Sales and commercial", color: "#B5473A" },
  { id: "production", label: "Production", color: "#A9764A" },
  { id: "engineering", label: "Engineering", color: "#3D6B8C" },
  { id: "supply", label: "Supply", color: "#6B7A2E" },
  { id: "safety", label: "Safety", color: "#2E7D5B" },
  { id: "people", label: "People", color: "#8E5BA8" },
  { id: "esg", label: "Sustainability (ESG) and corporate affairs", color: "#4F7A6A" },
  { id: "legal", label: "Governance, legal and compliance", color: "#7B5E57" },
  { id: "it", label: "IT and data", color: "#455A64" },
  { id: "finance", label: "Finance", color: "#5D4037" },
];
export const RISKS = [
  { id: "B1", title: "Coal demand falls as export markets shift to renewables", likelihood: 3, impact: 5, area: "business", module: null, owner: "Managing director", trend: "up" },
  { id: "B2", title: "Interest rates and the rand raise equipment finance costs", likelihood: 4, impact: 3, area: "business", module: null, owner: "Financial manager", trend: "flat" },
  { id: "B3", title: "Mining Charter or licence changes affect the customer", likelihood: 2, impact: 4, area: "business", module: null, owner: "Managing director", trend: "flat" },
  { id: "B4", title: "Load-shedding and Transnet rail limits cut customer volumes", likelihood: 3, impact: 4, area: "business", module: null, owner: "Contract manager", trend: "down" },
  { id: "B5", title: "Community unrest blocks access to site", likelihood: 2, impact: 4, area: "business", module: null, owner: "Managing director", trend: "up" },
  { id: "R1", title: "Key haul trucks fail repeatedly", likelihood: 4, impact: 4, area: "engineering", module: "engineering", owner: "Engineering manager", trend: "up" },
  { id: "R2", title: "Customer cuts volumes in 2027", likelihood: 2, impact: 5, area: "commercial", module: "commercial", owner: "Contract manager", trend: "flat" },
  { id: "R3", title: "Fuel price increase not recovered in rates", likelihood: 3, impact: 4, area: "finance", module: "finance", owner: "Financial manager", trend: "up" },
  { id: "R4", title: "Serious injury on haul road at night", likelihood: 2, impact: 5, area: "safety", module: "safety", owner: "SHEQ officer", trend: "down" },
  { id: "R5", title: "Shortage of certified operators", likelihood: 3, impact: 3, area: "people", module: "people", owner: "HR manager", trend: "up" },
  { id: "R6", title: "Explosives delivery delays", likelihood: 2, impact: 3, area: "supply", module: "supply", owner: "Stores officer", trend: "flat" },
  { id: "R7", title: "Rain season stops pit for days", likelihood: 4, impact: 3, area: "production", module: "production", owner: "Mine overseer", trend: "up" },
  { id: "R9", title: "Water use licence lapses before renewal", likelihood: 2, impact: 4, area: "legal", module: "legal", owner: "Compliance officer", trend: "up" },
  { id: "R10", title: "Ransomware stops shift capture and invoicing", likelihood: 3, impact: 4, area: "it", module: "it", owner: "IT and data lead", trend: "up" },
  { id: "R11", title: "Personal information breach under POPIA", likelihood: 2, impact: 3, area: "legal", module: "legal", owner: "Compliance officer", trend: "flat" },
  { id: "R12", title: "Founder dependency: only the managing director can release payroll and sign customer contracts", likelihood: 3, impact: 4, area: "people", module: "people", owner: "Managing director", trend: "flat" },
  { id: "R13", title: "Founder capacity: approvals queue behind the managing director (11 waiting over 3 days)", likelihood: 3, impact: 3, area: "people", module: "people", owner: "Managing director", trend: "up" },
  { id: "R8", title: "Wage negotiations lead to a strike", likelihood: 2, impact: 4, area: "people", module: "people", owner: "HR manager", trend: "up" },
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
  { machine: "DR-02", type: "Drill rig", day: "K. Ndlovu", night: "Service on hold: stopped 23:30, cause unknown", status: "down" },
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
  { tier: 2, name: "Weekly contract RAP", cadence: "Monday 10:00, 60 min", chair: "Contract manager", next: "Mon 14 Dec", open: 2, module: "commercial" },
  { tier: 2, name: "Weekly safety committee", cadence: "Wednesday 14:00, 60 min", chair: "SHEQ officer", next: "Wed 16 Dec", open: 4, module: "safety" },
  { tier: 3, name: "Monthly executive RAP", cadence: "First Tuesday, 2 h", chair: "Managing director", next: "Tue 5 Jan", open: 5, module: null },
  { tier: 3, name: "Quarterly ESG and stakeholder review", cadence: "Quarterly, 90 min", chair: "Corporate affairs and ESG lead", next: "Thu 28 Jan", open: 3, module: "esg" },
  { tier: 3, name: "Monthly compliance and IT review", cadence: "Third Wednesday, 60 min", chair: "Company secretary", next: "Wed 20 Jan", open: 4, module: "legal", alsoFor: ["it"] },
  { tier: 4, name: "Quarterly board and strategy", cadence: "Quarterly, half day", chair: "Board chair", next: "Thu 21 Jan", open: 2, module: null },
];
export const ACTIONS = [
  { id: "A-112", text: "Replace HT-07 hydraulic pump and send the failed pump for analysis", owner: "B. Mthembu", module: "engineering", due: "11 Dec", original: "9 Dec", slips: 1, status: "at_risk", evidence: false, tier: 1 },
  { id: "A-108", text: "Book DR-02 250-hour service into Friday night line-up", owner: "K. Ndlovu", module: "engineering", due: "11 Dec", original: "11 Dec", slips: 0, status: "open", evidence: false, tier: 1 },
  { id: "A-104", text: "Submit tonnes recovery plan for week 51", owner: "T. Mokoena", module: "production", due: "14 Dec", original: "14 Dec", slips: 0, status: "open", evidence: false, tier: 2 },
  { id: "A-097", text: "Train two night-shift relief operators on haul trucks", owner: "L. Botha", module: "people", due: "18 Dec", original: "4 Dec", slips: 2, status: "overdue", evidence: false, tier: 2 },
  { id: "A-114", text: "Get the bank rating letter for the Pit 6 extension bid", owner: "R. Pillay", module: "commercial", due: "16 Dec", original: "16 Dec", slips: 0, status: "open", evidence: false, tier: 2 },
  { id: "A-110", text: "Send written drill and blast renewal terms: escalation and a minimum", owner: "Thabo M.", module: "commercial", due: "22 Dec", original: "22 Dec", slips: 0, status: "open", evidence: false, tier: 2 },
  { id: "A-095", text: "Raise claim for 6 h waiting on the customer's blast on 2 Dec", owner: "R. Pillay", module: "commercial", due: "9 Dec", original: "9 Dec", slips: 0, status: "done", evidence: true, tier: 2 },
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
  { id: "orderbook", label: "Order book", actual: 38, plan: 36, unit: "months", kind: "output", better: "up", module: "commercial", spark: [42, 41, 40, 40, 39, 38, 38] },
  { id: "bids", label: "Bids in progress", actual: 2, plan: 4, unit: "", kind: "input", better: "up", module: "commercial", spark: [1, 1, 2, 2, 2, 2, 2] },
  { id: "claims_rand", label: "Claims raised, month to date", actual: 0.4, plan: 0.4, unit: "Rm", kind: "input", better: "up", module: "commercial", spark: [0.1, 0.1, 0.2, 0.2, 0.3, 0.4, 0.4] },
  { id: "hotseat", label: "Hot-seat change time", actual: 11, plan: 8, unit: "min", kind: "input", better: "down", module: "production", spark: [9, 10, 10, 11, 12, 11, 11] },
  { id: "mtbf", label: "MTBF, haul trucks", actual: 142, plan: 160, unit: "h", kind: "output", better: "up", module: "engineering", spark: [168, 160, 155, 150, 146, 142, 142] },
  { id: "fuel_lph", label: "Fuel burn, haul trucks", actual: 52, plan: 48, unit: "L/h", kind: "input", better: "down", module: "engineering", spark: [57, 56, 55, 54, 53, 53, 52] },
  { id: "savings", label: "Procurement savings, year to date", actual: 0.7, plan: 0.9, unit: "Rm", kind: "output", better: "up", module: "supply", spark: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7] },
  { id: "otd", label: "Supplier on-time delivery", actual: 87, plan: 95, unit: "%", kind: "input", better: "up", module: "supply", spark: [93, 92, 90, 89, 88, 87, 87] },
  { id: "nearmiss", label: "Near misses reported", actual: 6, plan: 5, unit: "", kind: "input", better: "up", module: "safety", spark: [1, 2, 3, 4, 5, 6, 6] },
  { id: "turnover", label: "Staff turnover, rolling 12 months", actual: 11, plan: 8, unit: "%", kind: "output", better: "down", module: "people", spark: [9, 9.5, 10, 10, 10.5, 11, 11] },
  { id: "vacancies", label: "Open vacancies", actual: 6, plan: 2, unit: "", kind: "input", better: "down", module: "people", spark: [3, 3, 4, 5, 5, 6, 6] },
  { id: "debtors", label: "Debtors days", actual: 45, plan: 30, unit: "days", kind: "output", better: "down", module: "finance", spark: [38, 40, 41, 43, 44, 45, 45] },
  { id: "cash_weeks", label: "Cash cover", actual: 5.5, plan: 6, unit: "weeks", kind: "output", better: "up", module: "finance", spark: [7, 6.8, 6.5, 6.2, 5.9, 5.6, 5.5] },
  { id: "co2", label: "Diesel emissions per tonne", actual: 2.3, plan: 2.1, unit: "kg CO2e", kind: "output", better: "down", module: "esg", spark: [2.1, 2.1, 2.2, 2.2, 2.3, 2.3, 2.3] },
  { id: "water", label: "Water for dust suppression per tonne", actual: 41, plan: 45, unit: "L", kind: "output", better: "down", module: "esg", spark: [48, 46, 45, 44, 42, 41, 41] },
  { id: "local_spend", label: "Spend with local and B-BBEE suppliers", actual: 72, plan: 70, unit: "%", kind: "input", better: "up", module: "esg", spark: [64, 66, 67, 69, 70, 71, 72] },
  { id: "grievances", label: "Community grievances open", actual: 3, plan: 0, unit: "", kind: "input", better: "down", module: "esg", spark: [1, 1, 2, 2, 3, 3, 3] },
  { id: "pref_proc", label: "B-BBEE procurement spend, % of total measured procurement spend", actual: 72, plan: 70, unit: "%", kind: "output", better: "up", module: "supply", spark: [64, 66, 67, 69, 70, 71, 72] },
  { id: "obligations", label: "Compliance obligations met", actual: 94, plan: 100, unit: "%", kind: "output", better: "up", module: "legal", spark: [97, 97, 96, 95, 95, 94, 94] },
  { id: "expiring", label: "Contracts and permits expiring in 90 days", actual: 4, plan: 0, unit: "", kind: "input", better: "down", module: "legal", spark: [1, 2, 2, 3, 3, 4, 4] },
  { id: "matters", label: "Open legal matters", actual: 3, plan: 2, unit: "", kind: "output", better: "down", module: "legal", spark: [2, 2, 3, 3, 3, 3, 3] },
  { id: "uptime", label: "Core system uptime", actual: 98.9, plan: 99.5, unit: "%", kind: "output", better: "up", module: "it", spark: [99.6, 99.5, 99.4, 99.2, 99, 98.8, 98.9] },
  { id: "data_on_time", label: "Shift data captured by 08:00", actual: 91, plan: 98, unit: "%", kind: "input", better: "up", module: "it", spark: [95, 94, 93, 92, 92, 91, 91] },
  { id: "security_training", label: "Staff with security training", actual: 64, plan: 100, unit: "%", kind: "input", better: "up", module: "it", spark: [40, 45, 50, 55, 60, 62, 64] }
];
export const COMPANY_KPI_IDS = ["tonnes", "availability", "net_util", "cost_t", "pm", "preshift", "ltis", "overdue"];
export const WEEKLY_TONNES = [
  { w: "W43", plan: 192, actual: 195 }, { w: "W44", plan: 196, actual: 191 }, { w: "W45", plan: 196, actual: 198 }, { w: "W46", plan: 190, actual: 186 },
  { w: "W47", plan: 196, actual: 193 }, { w: "W48", plan: 196, actual: 184 }, { w: "W49", plan: 196, actual: 189 }, { w: "W50", plan: 196, actual: 182 },
];
export const DOWNTIME_PARETO = [
  { code: "Hydraulics", hours: 46, owner: "Contractor" }, { code: "No operator", hours: 31, owner: "Contractor" },
  { code: "Waiting on blast", hours: 22, owner: "Contractor" }, { code: "Rain", hours: 18, owner: "Force majeure" },
  { code: "Customer weighbridge", hours: 12, owner: "Customer" }, { code: "Tyres", hours: 9, owner: "Contractor" }, { code: "Refuelling", hours: 7, owner: "Contractor" },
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
  { from: "production", to: "commercial", what: "Customer-caused delays for claims", status: "ok" },
  { from: "supply", to: "engineering", what: "Parts on site for each work order", status: "late" },
  { from: "finance", to: "commercial", what: "Margin by activity for rate reviews", status: "ok" },
  { from: "supply", to: "esg", what: "Spend by supplier B-BBEE level and location", status: "ok" },
  { from: "esg", to: "commercial", what: "ESG and community report for the customer", status: "ok" },
  { from: "legal", to: "commercial", what: "Contract reviews and claim letters", status: "ok" },
  { from: "legal", to: "esg", what: "Permit and licence conditions to report on", status: "ok" },
  { from: "it", to: "production", what: "Telematics and shift capture working every shift", status: "late" },
  { from: "it", to: "finance", what: "Weighbridge and accounting data synced daily", status: "ok" },
];

// ─── Continuous improvement ───────────────────────────────────────────────────
export const IDEA_STAGES = ["Raised", "Assessed", "In trial", "Proven"];
export const IDEAS = [
  { id: "I-31", title: "Hot-seat changes at the pit instead of the workshop", stage: "Proven", track: "Opex", value: 410000, module: "production" },
  { id: "I-34", title: "Hydraulic hose inspection added to pre-shift check", stage: "In trial", track: "Opex", value: 260000, module: "engineering" },
  { id: "I-36", title: "Lease two extra trucks for rain-season recovery", stage: "Assessed", track: "Capex", value: 900000, module: "commercial" },
  { id: "I-38", title: "Bid for the customer's new east pit overburden", stage: "Assessed", track: "Growth", value: 6200000, module: "commercial" },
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

// ─── Setup ────────────────────────────────────────────────────────────────────
// Not a step in the rhythm: done once at the start, then changed now and again.
export const SETUP = {
  id: "setup", label: "Setup", question: "Start here: describe the organisation as it is today. Everything else in Growth Suite runs off this.", icon: "settings",
  pages: [
    { path: "/mos/setup", label: "Checklist" },
    { path: "/mos/setup/sector-pack", label: "1. Sector pack" },
    { path: "/mos/setup/company", label: "Company and structure" },
    { path: "/mos/setup/contracts", label: "Contracts" },
    { path: "/mos/setup/assets", label: "Assets and OEM data" },
    { path: "/mos/setup/teams", label: "Teams and shifts" },
    { path: "/mos/setup/people", label: "People and roles" },
    { path: "/mos/kpis", label: "KPIs and targets" },
    { path: "/mos/setup/data-sources", label: "Data and history" },
    { path: "/mos/setup/import", label: "Import and mapping review" },
    { path: "/mos/setup/capture-fields", label: "Capture fields" },
    { path: "/mos/setup/access", label: "Access and roles" },
  ],
};

export const SETUP_STEPS = [
  { path: "/mos/setup/sector-pack", title: "Choose your sector pack first", detail: "It sets the words, drop-downs, equipment groups, downtime codes and default KPIs for every other step", status: "done", owner: "Managing director", minutes: 10 },
  { path: "/mos/setup/company", title: "Company and structure", detail: "Single site, multi-site or group with divisions, using your sector's level names", status: "done", owner: "Managing director", minutes: 20 },
  { path: "/mos/setup/contracts", title: "Contracts", detail: "Scope, rates, volumes, SLAs and who owns each kind of delay", status: "done", owner: "Contract manager", minutes: 30 },
  { path: "/mos/setup/assets", title: "Assets and OEM data", detail: "Fleet register, plus each model's capacity, fill factor, fuel burn and other OEM figures", status: "progress", owner: "Engineering manager", minutes: 45 },
  { path: "/mos/setup/teams", title: "Teams and shifts", detail: "Shift pattern, crews and rosters", status: "progress", owner: "Mine overseer", minutes: 20 },
  { path: "/mos/setup/people", title: "People and roles", detail: "Who's who: functions, reporting lines and access", status: "todo", owner: "HR officer", minutes: 30 },
  { path: "/mos/kpis", title: "KPIs and targets", detail: "Choose what the whole organisation measures, then open each function and set its own KPIs", status: "todo", owner: "Managing director", minutes: 30 },
  { path: "/mos/setup/data-sources", title: "Data and history", detail: "Connect each feed and load 12 months of history for the baseline and your bests", status: "todo", owner: "Engineering manager", minutes: 30 },
];

// ─── Sector packs: each drives the drop-downs used everywhere in setup ─────────
export const SECTOR_PACKS = {
  mining: { name: "Mining and minerals", levels: ["Mine or operation", "Value-chain stage", "Pit or shaft", "Processing plant", "Bench or section", "Contract"], unitOfWork: "Tonnes and bcm",
    groups: ["Haul trucks", "Excavators", "Drill rigs", "Dozers and graders", "Water bowsers", "Support vehicles"], downtime: ["Breakdown", "Planned maintenance", "Waiting for loader", "Blast delay", "Weather", "Customer delay"],
    kpis: ["Tonnes vs plan", "Physical availability", "Utilisation", "Loads per hour", "Cost per tonne", "Fuel burn"] },
  agriculture: { name: "Agriculture", levels: ["Farm", "Block or orchard", "Field or row", "Packhouse"], unitOfWork: "Hectares, tonnes and cartons",
    groups: ["Tractors", "Harvesters", "Sprayers", "Irrigation pumps", "Bakkies"], downtime: ["Breakdown", "Rain", "Waiting for labour", "Water shortage", "Load shedding"],
    kpis: ["Yield per hectare", "Pack-out rate", "Cost per carton", "Water per hectare", "Labour productivity"] },
  construction: { name: "Construction", levels: ["Project", "Site", "Section or chainage", "Work package"], unitOfWork: "m³, m² and metres",
    groups: ["Excavators", "ADTs", "Rollers", "Graders", "Cranes", "Concrete plant"], downtime: ["Breakdown", "Weather", "Design change", "Waiting for materials", "Community stoppage"],
    kpis: ["Progress vs programme", "Earned value", "Cost to complete", "Rework", "Plant utilisation"] },
  energy: { name: "Energy and fuel services", levels: ["Region", "Customer site", "Fuel farm or installation", "Contract"], unitOfWork: "Litres and kilowatt-hours",
    groups: ["Fuel bowsers", "Fuel tanks", "Dispensing units", "Lube trucks", "Generators"], downtime: ["Pump or meter breakdown", "Waiting for supply", "Calibration", "Customer stoppage", "Power outage"],
    kpis: ["Litres dispensed", "Fuel loss", "Stock cover", "Deliveries on time", "Margin per litre"] },
  manufacturing: { name: "Manufacturing", levels: ["Plant", "Line", "Cell or machine", "Product family"], unitOfWork: "Units and kilograms",
    groups: ["Production lines", "Presses", "CNC machines", "Packing machines", "Forklifts"], downtime: ["Breakdown", "Changeover", "Waiting for material", "Quality hold", "Power outage"],
    kpis: ["OEE", "Units vs plan", "Scrap rate", "Changeover time", "Cost per unit"] },
};

// ─── Structure templates ──────────────────────────────────────────────────────
// One tree with levels the company chooses. A level with a single member folds away in views and drill-downs.
export const STRUCTURES = [
  { id: "single", name: "Single operation", detail: "One site, no separate head office. Everything is one.", levels: ["Company", "Contract", "Equipment group", "Asset"],
    tree: [{ name: "Mapula Earthworks", type: "Company", children: [{ name: "Municipal dam contract", type: "Contract", children: [{ name: "ADTs", type: "Equipment group" }, { name: "Excavators", type: "Equipment group" }] }] }] },
  { id: "multi", name: "Multi-site", detail: "A company with several sites; head office is a site with no production.", levels: ["Company", "Site", "Contract", "Equipment group", "Asset"],
    tree: [{ name: "Ocean Blue Mine", type: "Company", children: [
      { name: "Head office, Witbank", type: "Site (no production)" },
      { name: "Pit 2, Mpumalanga", type: "Site", children: [{ name: "Inyanga Coal: load and haul", type: "Contract" }, { name: "Inyanga Coal: drill and blast", type: "Contract" }] },
      { name: "Pit 5, Limpopo", type: "Site", children: [{ name: "Sable Coal: overburden trial", type: "Contract" }] },
    ] }] },
  { id: "integrated", name: "Mine with the full value chain", detail: "One mine runs everything from pit to port; contractors run parts and feed in their own MOS.", levels: ["Mine", "Value-chain stage", "Area or plant", "Equipment group", "Asset"],
    tree: [{ name: "Example Colliery", type: "Mine", children: [
      { name: "Mining", type: "Stage", children: [{ name: "Drill and blast", type: "Area · contractor MOS" }, { name: "Load and haul", type: "Area · contractor MOS" }] },
      { name: "Processing plant", type: "Stage", children: [{ name: "Crushing and screening", type: "Plant" }, { name: "Wash plant", type: "Plant" }] },
      { name: "Stockpiles and logistics", type: "Stage", children: [{ name: "Product stockpiles", type: "Area" }, { name: "Rail siding", type: "Area" }] },
      { name: "Sales and shipping", type: "Stage", children: [{ name: "Port allocation", type: "Area" }] },
      { name: "Mine services", type: "Stage (support)", children: [{ name: "Engineering workshop", type: "Area" }, { name: "Water and power", type: "Area" }] },
    ] }] },
  { id: "group", name: "Group with divisions", detail: "A group whose divisions run different SMEs/NGOs, each with its own sites and sector pack.", levels: ["Group", "Division", "Site", "Contract", "Service", "Equipment group", "Asset"],
    tree: [{ name: "Example Group", type: "Group", children: [
      { name: "Mining services", type: "Division · mining pack", children: [{ name: "Pit 2", type: "Site" }, { name: "Pit 5", type: "Site" }] },
      { name: "Plant hire", type: "Division · plant hire pack", children: [{ name: "Witbank yard", type: "Site" }, { name: "Rustenburg yard", type: "Site" }] },
      { name: "Construction", type: "Division · construction pack", children: [{ name: "N4 road upgrade", type: "Site" }] },
      { name: "Group office", type: "Head office (no production)" },
    ] }] },
];
// Places the "where" selector offers for Ocean Blue (multi-site).
// Each site or contract has its own colour so it is obvious when you are not looking at the whole company.
export const SCOPES = [
  { id: "all", label: "Ocean Blue: all sites", path: [], color: "#5D4037" },
  { id: "pit2", label: "Pit 2, Mpumalanga", path: ["Pit 2, Mpumalanga"], color: "#2A8077" },
  { id: "pit2-lh", label: "Pit 2: Inyanga load and haul", path: ["Pit 2, Mpumalanga", "Inyanga Coal: load and haul"], color: "#1D5F8A" },
  { id: "pit2-db", label: "Pit 2: Inyanga drill and blast", path: ["Pit 2, Mpumalanga", "Inyanga Coal: drill and blast"], color: "#5F8A3A" },
  { id: "pit5", label: "Pit 5, Limpopo", path: ["Pit 5, Limpopo"], color: "#B0683A" },
];

// ─── Asset models: OEM data and benchmarks ────────────────────────────────────
// Per model, from the OEM handbook. Sample figures for the preview.
export const ASSET_MODELS = [
  { model: "Cat 777G", group: "Haul trucks", count: 4, capacity: "90 t payload", fill: "–", fuel: [38, 46, 58], avail: 90, rate: "Cycle 22 min at 3 km", service: "250 h", source: "Cat performance handbook" },
  { model: "Komatsu HD785", group: "Haul trucks", count: 2, capacity: "91 t payload", fill: "–", fuel: [36, 44, 55], avail: 90, rate: "Cycle 22 min at 3 km", service: "250 h", source: "Komatsu specification" },
  { model: "Bell B45E", group: "Haul trucks (ADT)", count: 2, capacity: "41 t payload", fill: "–", fuel: [18, 24, 31], avail: 88, rate: "Cycle 18 min at 2 km", service: "500 h", source: "Bell specification" },
  { model: "Komatsu PC2000", group: "Excavators", count: 2, capacity: "12 m³ bucket", fill: "0.90", fuel: [70, 90, 110], avail: 88, rate: "4 passes to load a 777G", service: "250 h", source: "Komatsu specification" },
  { model: "Liebherr R 9100", group: "Excavators", count: 1, capacity: "6.5 m³ bucket", fill: "0.85", fuel: [45, 58, 72], avail: 88, rate: "5 passes to load a B45E", service: "500 h", source: "Liebherr specification" },
  { model: "Epiroc SmartROC D65", group: "Drill rigs", count: 2, capacity: "115 to 203 mm holes", fill: "–", fuel: [28, 35, 42], avail: 85, rate: "35 to 45 m an hour", service: "250 h", source: "Epiroc specification" },
];
// "Your best", calculated from the history loaded for the baseline. Nothing to set up.
export const HISTORY_BESTS = [
  { kpi: "Tonnes hauled", unit: "kt", day: ["31.2", "14 Aug"], week: ["193", "W47"], month: ["812", "Aug"], year: ["8 960", "FY2026"] },
  { kpi: "Physical availability", unit: "%", day: ["94.1", "3 Sep"], week: ["90.2", "W36"], month: ["88.4", "Aug"], year: ["85.1", "FY2026"] },
  { kpi: "Fuel burn, haul trucks", unit: "L/h", day: ["44", "22 Aug"], week: ["47", "W34"], month: ["49", "Aug"], year: ["53", "FY2026"] },
  { kpi: "Loads per hour", unit: "", day: ["6.8", "9 Oct"], week: ["6.1", "W41"], month: ["5.8", "Oct"], year: ["5.4", "FY2026"] },
  { kpi: "Cost per tonne", unit: "R/t", day: ["33.90", "14 Aug"], week: ["36.10", "W47"], month: ["37.80", "Aug"], year: ["39.60", "FY2026"] },
  { kpi: "Contract margin", unit: "%", day: ["–", ""], week: ["–", ""], month: ["16.4", "Aug"], year: ["13.1", "FY2026"] },
];

export const SITES = [
  { name: "Pit 2", type: "Site", children: [
    { name: "Pit 2 North", type: "Pit", children: [{ name: "Coal benches", type: "Area" }, { name: "Overburden dump", type: "Area" }] },
    { name: "Pit 2 South", type: "Pit", children: [{ name: "Coal benches", type: "Area" }] },
    { name: "ROM stockpile and weighbridge", type: "Area" },
    { name: "Workshop and stores", type: "Area" },
  ] },
];

export const CONTRACT = {
  client: "Inyanga Coal (sample customer)", term: "1 Feb 2025 to 31 Jan 2030", value: "R 1.9 billion over 5 years",
  scope: [
    { line: "Load and haul coal", unit: "R/t", rate: 18.4, volume: "6.4 Mt a year" },
    { line: "Load and haul overburden", unit: "R/bcm", rate: 24.9, volume: "4.8 Mbcm a year" },
    { line: "Drill and blast", unit: "R/m drilled", rate: 86, volume: "210 km a year" },
    { line: "Standby (customer-caused)", unit: "R/h per machine", rate: 1450, volume: "As incurred" },
  ],
  slas: [
    ["Monthly volume delivered", "95% of plan"], ["Physical availability, haul fleet", "85% or more"], ["Zero lost-time injuries", "Every month"],
    ["Shift report to customer", "By 08:00 next day"], ["Claims submitted", "Within 7 days of the delay"],
  ],
};

// The twin's ten top-level downtime codes, with who owns them under this contract.
export const DOWNTIME_CODES = [
  { code: "Planned maintenance", bucket: "Engineering delay", owner: "Contractor", planned: true },
  { code: "Unplanned mechanical", bucket: "Engineering delay", owner: "Contractor" },
  { code: "Unplanned electrical or control", bucket: "Engineering delay", owner: "Contractor" },
  { code: "Operational delay", bucket: "Operational delay", owner: "Contractor" },
  { code: "Process dependency", bucket: "Operational delay", owner: "Contractor" },
  { code: "Supply dependency", bucket: "Operational delay", owner: "Contractor" },
  { code: "External or customer delay", bucket: "Standby", owner: "Customer" },
  { code: "Weather and environment", bucket: "Standby", owner: "Force majeure" },
  { code: "Safety or regulatory", bucket: "Operational delay", owner: "Contractor" },
  { code: "Commercial or strategic standby", bucket: "Standby", owner: "Customer" },
];
export const EQUIPMENT_GROUPS = ["Excavators", "Haul trucks", "Drill rigs", "Dozers", "Graders", "Water bowsers", "LDVs", "Fuel bowsers", "Lighting plants"];

export const ASSETS = [
  { id: "EX-01", group: "Excavators", model: "Komatsu PC2000", ownership: "Owned", hours: 18420, status: "Active" },
  { id: "EX-04", group: "Excavators", model: "Liebherr R 9100", ownership: "Leased", hours: 6210, status: "Active" },
  { id: "HT-03", group: "Haul trucks", model: "Cat 777G", ownership: "Owned", hours: 22105, status: "Active" },
  { id: "HT-07", group: "Haul trucks", model: "Cat 777G", ownership: "Owned", hours: 24980, status: "In workshop" },
  { id: "HT-12", group: "Haul trucks", model: "Komatsu HD785", ownership: "Leased", hours: 3120, status: "Active" },
  { id: "DR-02", group: "Drill rigs", model: "Epiroc SmartROC D65", ownership: "Owned", hours: 9340, status: "Active" },
  { id: "WB-01", group: "Water bowsers", model: "Bell B45E conversion", ownership: "Rented", hours: 1150, status: "Active" },
];

export const SHIFT_PATTERN = {
  name: "2 × 12-hour shifts, 4 crews", cycle: "4 days on, 4 days off",
  shifts: [{ name: "Day", time: "06:00 to 18:00" }, { name: "Night", time: "18:00 to 06:00" }],
  crews: [
    { crew: "A", supervisor: "S. Dlamini", size: 34, on: "Day" }, { crew: "B", supervisor: "J. Mahlangu", size: 33, on: "Night" },
    { crew: "C", supervisor: "P. Nkosi", size: 33, on: "Off" }, { crew: "D", supervisor: "M. Khumalo", size: 32, on: "Off" },
  ],
};

export const ROLES = [
  { role: "Managing director", module: null, rights: ["View all", "Approve targets", "Chair T3 and T4"] },
  { role: "Mine overseer", module: "production", rights: ["Plan line-up", "Chair T1", "Approve shift reports"] },
  { role: "Shift supervisor", module: "production", rights: ["Capture shifts", "Chair T0", "Raise actions"] },
  { role: "Operator", module: "production", rights: ["Pre-shift checks", "Defect cards"] },
  { role: "Engineering manager", module: "engineering", rights: ["Work orders", "Book services", "Chair maintenance meeting"] },
  { role: "SHEQ officer", module: "safety", rights: ["Incidents", "Observations", "Chair safety committee"] },
  { role: "Tally clerk", module: "production", rights: ["Capture loads and tonnes"] },
  { role: "Financial manager", module: "finance", rights: ["Budgets", "Margin reports"] },
  { role: "Investor or advisor (outside)", module: null, rights: ["View shared reports only"] },
];

export const KPI_SETUP = [
  { kpi: "Tonnes moved", module: "production", kind: "output", target: "196 000 t/week", amber: "within 5%", freq: "Shift" },
  { kpi: "Loads per hour", module: "production", kind: "output", target: "6.0", amber: "5.6 to 6.0", freq: "Shift" },
  { kpi: "Physical availability", module: "engineering", kind: "output", target: "88%", amber: "85% to 88%", freq: "Daily" },
  { kpi: "PM adherence", module: "engineering", kind: "input", target: "95%", amber: "90% to 95%", freq: "Weekly" },
  { kpi: "Pre-shift checks done", module: "safety", kind: "input", target: "100%", amber: "95% to 100%", freq: "Shift" },
  { kpi: "Task observations", module: "safety", kind: "input", target: "20 a week", amber: "15 to 20", freq: "Weekly" },
  { kpi: "Absenteeism", module: "people", kind: "output", target: "3% or less", amber: "3% to 5%", freq: "Weekly" },
  { kpi: "Cost per tonne", module: "finance", kind: "output", target: "R37.50", amber: "within 3%", freq: "Monthly" },
  { kpi: "SLAs met", module: "commercial", kind: "output", target: "10 of 10", amber: "9 of 10", freq: "Monthly" },
  { kpi: "Stock-outs", module: "supply", kind: "input", target: "0", amber: "1 to 2", freq: "Weekly" },
];

export const MEETING_SETUP = [
  { tier: 0, name: "Shift start and handover", ps: [true, true, true, true, true, true, true] },
  { tier: 1, name: "Daily production RAP", ps: [true, true, true, true, true, true, true] },
  { tier: 1, name: "Daily maintenance planning", ps: [true, true, true, false, true, true, false] },
  { tier: 2, name: "Weekly contract RAP", ps: [true, true, true, true, true, true, true] },
  { tier: 2, name: "Weekly safety committee", ps: [true, true, false, false, true, true, false] },
  { tier: 3, name: "Monthly executive RAP", ps: [true, true, true, true, true, true, true] },
  { tier: 3, name: "Quarterly ESG and stakeholder review", ps: [true, true, true, false, true, true, true] },
  { tier: 3, name: "Monthly compliance and IT review", ps: [true, true, true, true, true, false, true] },
  { tier: 4, name: "Quarterly board and strategy", ps: [true, false, false, false, true, true, false] },
];
export const SEVEN_PS = ["Purpose", "Participants", "Process", "Preparation", "Punctuality", "Place", "Pay-off"];

export const DATA_SOURCES = [
  { name: "Fleet telematics", vendor: "Cat VisionLink", feeds: "Machine hours, fuel, location", status: "connected", last: "Today 14:05" },
  { name: "Weighbridge", vendor: "Export file (CSV)", feeds: "Tonnes per load", status: "connected", last: "Today 13:50" },
  { name: "Accounting", vendor: "Sage Business Cloud", feeds: "Costs, invoices, debtors", status: "import", last: "Monthly import, 1 Dec" },
  { name: "Payroll", vendor: "Sage Payroll", feeds: "Hours, overtime, leave", status: "import", last: "Weekly import, 7 Dec" },
  { name: "Downtime", vendor: "No system", feeds: "Delays by code and owner", status: "manual", last: "Tablet capture in the MOS" },
  { name: "Work orders", vendor: "No system", feeds: "Maintenance jobs and parts", status: "manual", last: "MOS maintenance screens" },
];

// ─── Strategy horizon ─────────────────────────────────────────────────────────
export const HORIZONS = [3, 5, 10];
export const STRATEGY_START = 2026;
// Milestones by year from the start of the strategy; the roadmap shows those inside the horizon.
export const ROADMAP = [
  { year: 2026, items: ["MOS live on Pit 2", "Fleet availability 88%"] },
  { year: 2027, items: ["Margin back to 16%", "Every operator certified"] },
  { year: 2028, items: ["Contract renewed", "Second customer won"] },
  { year: 2029, items: ["Second site running the MOS"] },
  { year: 2030, items: ["R500m revenue", "Construction work started"] },
  { year: 2032, items: ["Three sectors, SADC presence"] },
  { year: 2035, items: ["Top-5 contract miner in SA"] },
];

// ─── KPI setup ────────────────────────────────────────────────────────────────
export const KPI_SOURCES = {
  strategy: { label: "From strategy", why: "Each strategic goal needs a KPI that shows progress" },
  vdt: { label: "From the value driver tree", why: "Breaks the results into the drivers that move them" },
  operating: { label: "From the operating model", why: "Comes with your assets, shifts and contracts" },
  industry: { label: "Industry history", why: "What contract miners like you usually track" },
  customerContracts: { label: "From customer contracts", why: "What you promised your customers, read from the signed contracts" },
  funderContracts: { label: "From funder agreements", why: "Covenants and reporting your lenders and investors require" },
  sectorPack: { label: "From your other sector packs", why: "KPIs for each division's sector and services, beyond mining" },
  supplierContracts: { label: "From supplier contracts", why: "What your suppliers agreed to deliver, so you can hold them to it" },
};
// Suggested, automatically calculated KPIs. People opt in or out.
export const SUGGESTED_KPIS = [
  { id: "s1", kpi: "Tonnes vs plan", source: "strategy", from: "Goal: deliver the contract plan", module: "production", kind: "output", target: "100%", on: true },
  { id: "s2", kpi: "Contract margin", source: "strategy", from: "Goal: earn a healthy margin", module: "finance", kind: "output", target: "16%", on: true },
  { id: "s3", kpi: "LTIs", source: "strategy", from: "Goal: zero harm", module: "safety", kind: "output", target: "0", on: true },
  { id: "s4", kpi: "Physical availability", source: "vdt", from: "Driver of trucks available", module: "engineering", kind: "output", target: "88%", on: true },
  { id: "s5", kpi: "PM adherence", source: "vdt", from: "Driver of availability", module: "engineering", kind: "input", target: "95%", on: true },
  { id: "s6", kpi: "Operator coverage per shift", source: "vdt", from: "Driver of hours worked", module: "people", kind: "input", target: "100%", on: true },
  { id: "s7", kpi: "Loads per hour", source: "vdt", from: "Driver of tonnes", module: "production", kind: "output", target: "6.0", on: true },
  { id: "s8", kpi: "Fuel litres per tonne", source: "vdt", from: "Driver of cost", module: "supply", kind: "output", target: "0.50", on: false },
  { id: "s9", kpi: "Net utilisation", source: "operating", from: "Shift time model", module: "production", kind: "output", target: "75%", on: true },
  { id: "s10", kpi: "Services done on time", source: "operating", from: "Asset register: service intervals", module: "engineering", kind: "input", target: "95%", on: true },
  { id: "s11", kpi: "Pre-shift checks done", source: "industry", from: "Contract miners: leading safety measure", module: "safety", kind: "input", target: "100%", on: true },
  { id: "s12", kpi: "Payload vs rated", source: "industry", from: "Load-and-haul benchmark", module: "production", kind: "input", target: "95%", on: false },
  { id: "s13", kpi: "Tyre life (hours)", source: "industry", from: "Load-and-haul benchmark", module: "engineering", kind: "output", target: "4 500 h", on: false },
  { id: "c1", kpi: "Tonnes delivered against the contract plan", source: "customerContracts", from: "Inyanga Coal load and haul, clause 6.2", module: "production", kind: "output", target: "784 kt a month", on: true },
  { id: "c2", kpi: "Fleet availability guaranteed to the customer", source: "customerContracts", from: "Inyanga Coal, schedule 3", module: "engineering", kind: "output", target: "85% or more", on: true },
  { id: "c3", kpi: "Daily production report by 08:00", source: "customerContracts", from: "Inyanga Coal, clause 9.1", module: "commercial", kind: "input", target: "Every day", on: true },
  { id: "c4", kpi: "Delay claims notified within 7 days", source: "customerContracts", from: "Inyanga Coal, clause 14.3", module: "commercial", kind: "input", target: "100%", on: true },
  { id: "c5", kpi: "Lost-time injuries on the customer's site", source: "customerContracts", from: "Inyanga Coal, safety schedule", module: "safety", kind: "output", target: "0", on: true },
  { id: "c6", kpi: "Pit 5 trial: tonnes per day", source: "customerContracts", from: "Sable Coal trial letter", module: "production", kind: "output", target: "2 000 t a day", on: true },
  { id: "f1", kpi: "Debt service cover", source: "funderContracts", from: "Bank term loan, covenant 2", module: "finance", kind: "output", target: "1.3x or more", on: true },
  { id: "f2", kpi: "Debt to equity", source: "funderContracts", from: "Bank term loan, covenant 3", module: "finance", kind: "output", target: "1.5x or less", on: true },
  { id: "f3", kpi: "Current ratio", source: "funderContracts", from: "Bank term loan, covenant 4", module: "finance", kind: "output", target: "1.2x or more", on: true },
  { id: "f4", kpi: "Management accounts to the bank", source: "funderContracts", from: "Cat Financial, reporting clause", module: "finance", kind: "input", target: "Within 30 days of month end", on: true },
  { id: "f5", kpi: "Fleet insurance current", source: "funderContracts", from: "Komatsu Finance, clause 11", module: "legal", kind: "input", target: "Always", on: true },
  { id: "p1", kpi: "Diesel delivered within 24 hours of order", source: "supplierContracts", from: "Bulk fuel contract, SLA 1", module: "supply", kind: "output", target: "98%", on: true },
  { id: "p2", kpi: "777G tyres held in Witbank stock", source: "supplierContracts", from: "Tyre Corp SA, clause 5", module: "supply", kind: "output", target: "6 tyres", on: true },
  { id: "p3", kpi: "Explosives delivered for the blast plan", source: "supplierContracts", from: "Explosives contract, SLA 2", module: "supply", kind: "output", target: "100% of blasts", on: true },
  { id: "p4", kpi: "OEM parts filled first time", source: "supplierContracts", from: "Cat dealer support agreement", module: "supply", kind: "output", target: "90%", on: true },
  { id: "x1", kpi: "Metres per rig shift", source: "sectorPack", from: "Exploration drilling pack", module: "production", kind: "output", target: "130 m", on: true, needs: "drilling" },
  { id: "x2", kpi: "Core recovery", source: "sectorPack", from: "Exploration drilling pack", module: "production", kind: "output", target: "95%", on: true, needs: "drilling" },
  { id: "x3", kpi: "Metres per bit", source: "sectorPack", from: "Exploration drilling pack", module: "supply", kind: "input", target: "300 m", on: true, needs: "drilling" },
  { id: "x4", kpi: "Progress against programme", source: "sectorPack", from: "Construction pack", module: "production", kind: "output", target: "100%", on: true, needs: "construction" },
  { id: "x5", kpi: "Earned value index", source: "sectorPack", from: "Construction pack", module: "commercial", kind: "output", target: "1.0", on: true, needs: "construction" },
  { id: "x6", kpi: "Rework as a share of work done", source: "sectorPack", from: "Construction pack", module: "production", kind: "input", target: "Below 2%", on: true, needs: "construction" },
  { id: "x7", kpi: "Loads delivered on time", source: "sectorPack", from: "Logistics pack", module: "production", kind: "output", target: "97%", on: true, needs: "logistics" },
  { id: "x8", kpi: "Empty kilometres", source: "sectorPack", from: "Logistics pack", module: "production", kind: "input", target: "Below 30%", on: true, needs: "logistics" },
  { id: "x9", kpi: "Drivers with fatigue checks", source: "sectorPack", from: "Logistics pack", module: "safety", kind: "input", target: "100%", on: true, needs: "logistics" },
  { id: "y1", kpi: "Machines washed per shift", source: "sectorPack", from: "Support services: wash bays", module: "production", kind: "output", target: "40", on: true, needs: "svc:Equipment wash bays" },
  { id: "y2", kpi: "Wash turnaround per machine", source: "sectorPack", from: "Support services: wash bays", module: "production", kind: "input", target: "35 min", on: true, needs: "svc:Equipment wash bays" },
  { id: "y3", kpi: "Water recycled", source: "sectorPack", from: "Support services: wash bays", module: "esg", kind: "output", target: "80%", on: true, needs: "svc:Equipment wash bays" },
  { id: "y4", kpi: "Shutdown finished on schedule", source: "sectorPack", from: "Support services: shutdowns", module: "production", kind: "output", target: "100%", on: true, needs: "svc:Shutdowns and planned maintenance" },
  { id: "y5", kpi: "Scope growth during the shutdown", source: "sectorPack", from: "Support services: shutdowns", module: "commercial", kind: "output", target: "Below 10%", on: true, needs: "svc:Shutdowns and planned maintenance" },
  { id: "y6", kpi: "Crew mobilised on the planned day", source: "sectorPack", from: "Support services: shutdowns", module: "people", kind: "input", target: "100%", on: true, needs: "svc:Shutdowns and planned maintenance" },
  { id: "y7", kpi: "Litres dispensed", source: "sectorPack", from: "Support services: fuel", module: "production", kind: "output", target: "Per customer plan", on: true, needs: "svc:Fuel supply and management" },
  { id: "y8", kpi: "Fuel loss and stock variance", source: "sectorPack", from: "Support services: fuel", module: "finance", kind: "output", target: "Below 0.3%", on: true, needs: "svc:Fuel supply and management" },
  { id: "y9", kpi: "Customer run-outs", source: "sectorPack", from: "Support services: fuel", module: "supply", kind: "output", target: "0", on: true, needs: "svc:Fuel supply and management" },
  { id: "z1", kpi: "Haul road condition score", source: "sectorPack", from: "Technical support: roads", module: "production", kind: "output", target: "4 of 5", on: true, needs: "svc:Haul road construction and maintenance" },
  { id: "z2", kpi: "Dust exceedances", source: "sectorPack", from: "Technical support: dust suppression", module: "esg", kind: "output", target: "0", on: true, needs: "svc:Dust suppression" },
  { id: "z3", kpi: "Project milestones on time", source: "sectorPack", from: "Technical support: project management", module: "production", kind: "output", target: "95%", on: true, needs: "svc:Project management" },
  { id: "z4", kpi: "Medicals done before expiry", source: "sectorPack", from: "Non-technical support: clinic", module: "people", kind: "output", target: "100%", on: true, needs: "svc:Clinic and occupational health" },
  { id: "z5", kpi: "Security incidents", source: "sectorPack", from: "Non-technical support: security", module: "safety", kind: "output", target: "0", on: true, needs: "svc:Security" },
  { id: "z6", kpi: "Food safety audit score", source: "sectorPack", from: "Non-technical support: catering", module: "safety", kind: "output", target: "95%", on: true, needs: "svc:Catering and canteens" },
  { id: "z7", kpi: "Customer satisfaction score", source: "sectorPack", from: "Non-technical support: consulting", module: "commercial", kind: "output", target: "4.5 of 5", on: true, needs: "svc:Business consulting (HR, finance, legal, B-BBEE)" },
  { id: "z8", kpi: "Stock count accuracy", source: "sectorPack", from: "Technical support: warehouse and stores", module: "supply", kind: "output", target: "98%", on: true, needs: "svc:Warehouse and stores management" },
  { id: "z9", kpi: "Parts issued within 2 hours of a request", source: "sectorPack", from: "Technical support: warehouse and stores", module: "supply", kind: "input", target: "95%", on: true, needs: "svc:Warehouse and stores management" },
  { id: "p5", kpi: "Guards on post per shift", source: "supplierContracts", from: "Guarding contract, schedule A", module: "supply", kind: "output", target: "6 every shift", on: false },
];

// Categories for the KPIs people add themselves, each with the question that helps them think.
export const KPI_CATEGORIES = [
  { id: "customer", title: "Customers and service levels", icon: "handshake",
    question: "Who is your customer, inside or outside the company, and what have you promised them?",
    examples: ["Machines handed to Production by 06:00", "Shift report to the customer by 08:00", "Parts issued within 2 hours of a request"] },
  { id: "process", title: "Process efficiency", icon: "gauge",
    question: "Which steps in your work waste time, and how will you know they are getting faster?",
    examples: ["Hot-seat change time", "Work orders closed within 24 hours", "Queue time at the excavator"] },
  { id: "improvement", title: "Continuous improvement and savings", icon: "trending",
    question: "What will you improve or save this year, and by how much?",
    examples: ["Procurement savings vs last year's prices", "Ideas raised per crew per month", "Value of proven ideas"] },
  { id: "cost", title: "Cost and cash", icon: "coins",
    question: "Which costs do you control, and what is your target for each?",
    examples: ["Overtime hours", "Maintenance cost per operating hour", "Debtors days"] },
  { id: "people", title: "People and behaviour", icon: "users",
    question: "Which behaviours, if done every day, would move your results?",
    examples: ["RAP attendance and punctuality", "Actions closed on time with evidence", "Coaching sessions held"] },
  { id: "safety", title: "Safety and compliance", icon: "shield",
    question: "What must happen every shift so nobody gets hurt and you stay compliant?",
    examples: ["Planned task observations", "Licences and medicals up to date", "Inspections done on schedule"] },
  { id: "supplier", title: "Suppliers and their service levels", icon: "package",
    question: "Which suppliers do you depend on, and what did they agree to deliver?",
    examples: ["Diesel delivered within 24 hours", "Parts filled first time", "Invoices that match the order"] },
];

export const OWN_KPIS = [
  { id: "m1", kpi: "Machines handed to Production by 06:00", category: "customer", customer: "Production (internal)", module: "engineering", kind: "input", target: "100% of shifts", freq: "Shift" },
  { id: "m2", kpi: "Shift report to the customer by 08:00", category: "customer", customer: "Inyanga Coal (external)", module: "commercial", kind: "input", target: "Every day", freq: "Daily" },
  { id: "m3", kpi: "Procurement savings vs last year", category: "improvement", customer: "Finance (internal)", module: "supply", kind: "output", target: "R1.2m this year", freq: "Monthly" },
  { id: "m4", kpi: "Hot-seat change time", category: "process", customer: "Production (internal)", module: "production", kind: "input", target: "8 minutes", freq: "Shift" },
  { id: "m5", kpi: "Actions closed on time with evidence", category: "people", customer: "Managing director (internal)", module: null, kind: "input", target: "90%", freq: "Weekly" },
];

// Value driver tree: how input KPIs drive the margin.
export const VDT_NODES = [
  { id: "v0", parent: null, label: "Contract margin", sub: "14.2% · plan 16%", kind: "kpiOut", badge: "Finance" },
  { id: "v1", parent: "v0", label: "Revenue", sub: "R41.2m this month", kind: "kpiOut", badge: "Finance" },
  { id: "v2", parent: "v0", label: "Cost", sub: "R35.3m this month", kind: "kpiOut", badge: "Finance" },
  { id: "v3", parent: "v1", label: "Tonnes moved", sub: "182 400 t WTD", kind: "kpiOut", badge: "Production" },
  { id: "v4", parent: "v1", label: "Claims recovered", sub: "R0.4m", kind: "kpiIn", badge: "Commercial" },
  { id: "v5", parent: "v3", label: "Trucks available", sub: "11 of 14", kind: "kpiOut", badge: "Engineering" },
  { id: "v6", parent: "v3", label: "Loads per hour", sub: "5.4 · plan 6", kind: "kpiOut", badge: "Production" },
  { id: "v7", parent: "v3", label: "Operator coverage", sub: "93% of seats", kind: "kpiIn", badge: "People" },
  { id: "v8", parent: "v5", label: "PM adherence", sub: "92%", kind: "kpiIn", badge: "Engineering" },
  { id: "v9", parent: "v6", label: "Payload vs rated", sub: "91%", kind: "kpiIn", badge: "Production" },
  { id: "v10", parent: "v2", label: "Fuel per tonne", sub: "0.52 L/t", kind: "kpiOut", badge: "Supply" },
  { id: "v11", parent: "v2", label: "Overtime", sub: "11% of hours", kind: "kpiIn", badge: "People" },
  { id: "v12", parent: "v10", label: "Idle time", sub: "1.3 h per shift", kind: "kpiIn", badge: "Production" },
];

// RAP attendance and punctuality by function over the last four weeks.
export const ATTENDANCE = [
  { module: "commercial", attended: 92, onTime: 88, packOnTime: 100 },
  { module: "production", attended: 97, onTime: 90, packOnTime: 95 },
  { module: "engineering", attended: 89, onTime: 72, packOnTime: 80 },
  { module: "supply", attended: 68, onTime: 61, packOnTime: 60 },
  { module: "safety", attended: 100, onTime: 96, packOnTime: 100 },
  { module: "people", attended: 81, onTime: 79, packOnTime: 75 },
  { module: "esg", attended: 83, onTime: 80, packOnTime: 85 },
  { module: "legal", attended: 75, onTime: 88, packOnTime: 100 },
  { module: "it", attended: 79, onTime: 74, packOnTime: 70 },
  { module: "finance", attended: 71, onTime: 70, packOnTime: 90 },
];
export const MONTHLY_MARGIN = [
  { x: "Jul", plan: 16, actual: 16.4, ly: 15.1 }, { x: "Aug", plan: 16, actual: 15.8, ly: 15.4 }, { x: "Sep", plan: 16, actual: 15.2, ly: 15.9 },
  { x: "Oct", plan: 16, actual: 14.9, ly: 16.2 }, { x: "Nov", plan: 16, actual: 14.6, ly: 15.6 }, { x: "Dec", plan: 16, actual: 14.2, ly: 14.8 },
  { x: "Jan", plan: 16, forecast: 14.8 }, { x: "Feb", plan: 16, forecast: 15.3 }, { x: "Mar", plan: 16, forecast: 15.9 },
];

// ─── Benchmarks ───────────────────────────────────────────────────────────────
// Every benchmark carries its type, source and date. Preview values are samples, not published figures.
// "Your best" always says which period it is: best shift, day, week, month or year.
export const benchName = (b) => (b.type === "best" ? `Best ${b.period || "month"}${b.date ? ` (${b.date})` : ""}` : BENCHMARK_TYPES[b.type].label);
export const BENCHMARK_TYPES = {
  oem: { label: "OEM", color: "#2A8077", dash: "2 3", detail: "Equipment maker's rated figure for the model and duty" },
  market: { label: "Market", color: "#5E5A8C", dash: "8 4", detail: "Median of anonymised peers on BIG Marketplace" },
  best: { label: "Your best", color: "#7E4F7A", dash: "1 4", detail: "Your own best shift, day, week, month or year, named on every chart" },
  industry: { label: "Industry", color: "#B0683A", dash: "6 3", detail: "Published industry or association figure" },
};
export const BENCHMARKS = {
  fuel_lph: [
    { type: "oem", value: 46, source: "Asset register: Cat 777G, medium load factor", date: "2026" },
    { type: "market", value: 51, source: "11 contract miners with 90 to 100 t rigid haulers", date: "Nov 2026" },
    { type: "best", period: "month", value: 49, source: "Fleet average, from history", date: "Aug 2026" },
  ],
  availability: [
    { type: "oem", value: 90, source: "Asset register: haul truck OEM availability", date: "2026" },
    { type: "market", value: 85, source: "14 contract miners on BIG Marketplace", date: "Nov 2026" },
  ],
  mtbf: [{ type: "market", value: 155, source: "14 contract miners on BIG Marketplace", date: "Nov 2026" }],
  margin: [
    { type: "market", value: 12.5, source: "Contract miners on BIG Marketplace, median", date: "Q3 2026" },
    { type: "industry", value: 13, source: "Listed contract miners, annual reports", date: "FY2026" },
  ],
  cost_t: [{ type: "market", value: 39.5, source: "Coal load-and-haul contracts on BIG Marketplace", date: "Q3 2026" }],
  health: [{ type: "market", value: 64, source: "Median health score of 38 mining SMEs on BIG Marketplace", date: "Nov 2026" }],
  tonnes_week: [{ type: "best", period: "week", value: 193, source: "Week 47, from history", date: "Nov 2026" }],
  savings_month: [{ type: "best", period: "month", value: 160, source: "From history", date: "Oct 2026" }],
  turnover: [{ type: "market", value: 9, source: "Mining SMEs on BIG Marketplace", date: "Nov 2026" }],
  debtors: [{ type: "market", value: 52, source: "Mining service SMEs on BIG Marketplace", date: "Q3 2026" }],
};
export const HEALTH_PEERS = { Finance: 65, Customer: 72, Production: 66, Fleet: 67, Supply: 60, Safety: 80, People: 68, ESG: 62, Governance: 58 };
export const BENCHMARK_SOURCES = [
  { name: "Asset register (OEM data)", type: "oem", covers: "Fuel burn, availability, payload, bucket size, fill factor and cycle times, per model", refresh: "Set once per model in Setup, Assets and OEM data", status: "Sample" },
  { name: "BIG Marketplace peer group", type: "market", covers: "Anonymised medians from companies in the same sector and size band", refresh: "Monthly, once 5 or more peers report", status: "Sample" },
  { name: "Your own history", type: "best", covers: "Best day, week, month and year for each KPI, and when it was", refresh: "Calculated automatically from the history loaded for the baseline", status: "Calculated" },
  { name: "Industry reports", type: "industry", covers: "Annual reports, Minerals Council and association figures", refresh: "Yearly", status: "Sample" },
];

// ─── Diagnostic baseline (BIG Score + BIG Performance IQ) ─────────────────────
export const DIAGNOSTIC = {
  frozen: "10 Jul 2026", started: "1 Jul 2026", tier: "Standard", days: 7, channel: "Independent SME",
  consultants: [
    { role: "Finance and commercial", name: "BIG Consulting" },
    { role: "Operations and organisation", name: "BIG Consulting" },
    { role: "Business analyst", name: "BIG Consulting" },
  ],
  signedOff: "N. Dlamini, BIG Consulting",
  screening: [
    { dim: "Operating model", weight: 30, score: 3, detail: "Two pits, one contract, shared workshop" },
    { dim: "Data and systems", weight: 25, score: 3, detail: "Fleet system and spreadsheets; partial reconciliation" },
    { dim: "Financial and commercial", weight: 20, score: 3, detail: "One customer, rate-based contract with delay clauses" },
    { dim: "Organisation", weight: 15, score: 2, detail: "Three management layers, 186 people" },
    { dim: "Diagnostic depth", weight: 10, score: 3, detail: "12 interviews, no specialist studies" },
  ],
  bigScore: {
    score: 64,
    dims: [
      { dim: "Compliance", score: 71, level: "V2", note: "Tax, B-BBEE and mining permits current; water use licence renewal open" },
      { dim: "Legitimacy", score: 82, level: "V2", note: "Registration, ownership and banking confirmed at source" },
      { dim: "Leadership", score: 66, level: "V1", note: "Experienced team; succession for two key roles not documented" },
      { dim: "Governance", score: 52, level: "V1", note: "Board meets, but risk and action follow-up are informal" },
      { dim: "Capital appeal", score: 58, level: "V1", note: "Profitable, but one customer and high debtors days" },
    ],
    evidence: { V0: 9, V1: 14, V2: 11, V3: 0, V4: 0 },
  },
  piq: {
    score: 61,
    areas: [
      { area: "Finance", base: 63 }, { area: "Customer", base: 74 }, { area: "Production", base: 60 }, { area: "Fleet", base: 55 },
      { area: "Supply", base: 57 }, { area: "Safety", base: 84 }, { area: "People", base: 70 }, { area: "ESG", base: 61 }, { area: "Governance", base: 58 },
    ],
  },
  questions: [
    { n: 1, q: "What should be happening?", by: "BIG infrastructure", answer: "196 kt a week at R37.50 a tonne and a 16% margin, with 88% fleet availability.", confidence: "High" },
    { n: 2, q: "What is actually happening?", by: "BIG infrastructure", answer: "Over the last 12 months: 181 kt a week, R40.10 a tonne, 11.8% margin and 82% availability.", confidence: "High" },
    { n: 3, q: "Where are the gaps?", by: "BIG infrastructure", answer: "Tonnes 8% short, cost 7% over, margin 4.2 points short. Night shift loads 18% fewer trucks an hour than day shift.", confidence: "High" },
    { n: 4, q: "Why are the gaps occurring?", by: "Consultants", answer: "Haul trucks fail on the same components, night shift lacks relief operators, and customer delays are not claimed.", confidence: "Medium" },
    { n: 5, q: "How are problems connected?", by: "Consultants", answer: "Truck failures idle the excavators, which drives overtime and cost per tonne; unclaimed delays then cut margin.", confidence: "Medium" },
    { n: 6, q: "Which improvements matter most?", by: "Consultants", answer: "Five priorities worth about R9.6m a year, led by fleet reliability and delay claims.", confidence: "Medium" },
  ],
  kpis: [
    { id: "tonnes", label: "Tonnes a week", unit: "kt", base: 181, target: 196, now: 182.4, better: "up" },
    { id: "availability", label: "Physical availability", unit: "%", base: 82, target: 88, now: 86.2, better: "up" },
    { id: "cost_t", label: "Cost per tonne", unit: "R/t", base: 40.1, target: 37.5, now: 38.9, better: "down" },
    { id: "margin", label: "Contract margin", unit: "%", base: 11.8, target: 16, now: 14.2, better: "up" },
    { id: "fuel_lph", label: "Fuel burn, haul trucks", unit: "L/h", base: 57, target: 48, now: 52, better: "down" },
    { id: "pm", label: "PM adherence", unit: "%", base: 81, target: 95, now: 92, better: "up" },
    { id: "turnover", label: "Staff turnover", unit: "%", base: 14, target: 8, now: 11, better: "down" },
    { id: "debtors", label: "Debtors days", unit: "days", base: 58, target: 30, now: 45, better: "down" },
  ],
  causes: [
    { id: "c1", text: "Repeat failures on the same truck components", module: "engineering", leads: ["e1"] },
    { id: "c2", text: "Too few relief operators on night shift", module: "people", leads: ["e2", "e3"] },
    { id: "c3", text: "Customer delays not logged or claimed", module: "commercial", leads: ["e4"] },
    { id: "c4", text: "Parts ordered only when trucks break", module: "supply", leads: ["e1"] },
  ],
  effects: [
    { id: "e1", text: "Lower fleet availability", leads: ["r1", "r2"] },
    { id: "e2", text: "Excavators wait for trucks", leads: ["r1"] },
    { id: "e3", text: "Overtime to recover tonnes", leads: ["r2"] },
    { id: "e4", text: "Revenue lost on customer delays", leads: ["r3"] },
  ],
  results: [
    { id: "r1", text: "Tonnes 8% short of plan" },
    { id: "r2", text: "Cost per tonne 7% over" },
    { id: "r3", text: "Margin 4.2 points short" },
  ],
  roadmap: [
    { id: "p1", title: "Fix repeat truck failures with root-cause reviews", module: "engineering", value: 3.4, when: "0 to 3 months", status: "In progress" },
    { id: "p2", title: "Log every customer delay and claim within 7 days", module: "commercial", value: 2.6, when: "0 to 3 months", status: "Done" },
    { id: "p3", title: "Build a relief-operator pool for night shift", module: "people", value: 1.5, when: "3 to 6 months", status: "In progress" },
    { id: "p4", title: "Hold critical spares for the haul fleet", module: "supply", value: 1.2, when: "3 to 6 months", status: "Not started" },
    { id: "p5", title: "Run tiered RAPs and close actions with evidence", module: "finance", value: 0.9, when: "0 to 3 months", status: "Done" },
  ],
  timeline: [
    { phase: "Onboard", days: "Days 1 to 2", dates: "1 to 2 Jul", detail: "Scope, historical data and BIG Score" },
    { phase: "Analyse", days: "Days 3 to 4", dates: "3 to 6 Jul", detail: "Six-question diagnostic, gaps and drivers" },
    { phase: "Validate", days: "Days 5 to 6", dates: "7 to 8 Jul", detail: "Clarifications, evidence and interpretation" },
    { phase: "Report", days: "Day 7", dates: "9 to 10 Jul", detail: "Frozen baseline and improvement roadmap" },
  ],
};

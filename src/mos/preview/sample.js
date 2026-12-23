/**
 * Sample figures for the example companies other than Ocean Blue and Karoo Ridge, so every view follows the company in
 * Setup: a wash bay operator, a shutdown specialist, a fuel supplier, a site services company and an earthworks and
 * civils contractor (the first non-mining example) and a crushing and screening plant. Made-up numbers
 * that behave like the real thing (a wash bay's output is machines washed, a fuel supplier's is litres).
 * KPI format matches REPORT_KPIS: { category: [[KPI, unit, actual, target, "up" | "down", last six months]] }.
 */

const series = (end, step, up = true) => Array.from({ length: 6 }, (_, i) => +(end - (up ? 1 : -1) * step * (5 - i)).toFixed(2));
const k = (name, unit, now, target, dir, step) => [name, unit, now, target, dir, series(now, step, dir === "up" ? now <= target : now > target)];

// One function set shared by every sample company; each company changes the numbers and words that differ.
const common = (c) => ({
  finance: {
    "Profitability and margins": [k("Revenue", "R m", c.rev, c.revT, "up", c.rev * 0.012), k("Gross profit margin", "%", c.gp, c.gp + 3, "up", 0.4), k("EBITDA margin", "%", c.ebitda, c.ebitda + 2, "up", 0.3)],
    "Cash and liquidity": [k("Cash cover", "weeks", c.cash, 6, "up", 0.15), k("Debtors days", "days", c.debtors, 45, "down", 1.5)],
    "Cost structure": [k(c.unitCost[0], c.unitCost[1], c.unitCost[2], c.unitCost[3], "down", c.unitCost[2] * 0.01)],
  },
  commercial: {
    "Contract delivery": [k("SLAs met", "%", c.sla, 98, "up", 0.6), k("Customer complaints, a month", "", c.complaints, 1, "down", 0.3)],
    "Pipeline": [k("Pipeline value", "R m", c.pipe, c.pipe * 1.2, "up", c.pipe * 0.03), k("Bids won, year to date", "", c.won, c.won + 2, "up", 0.4)],
    "Revenue concentration": [k("Top customer share of revenue", "%", c.topClient, 40, "down", 0.8)],
  },
  production: c.production,
  engineering: c.engineering,
  supply: {
    "Spend and savings": [k(c.spendName, "R m", c.spend, c.spend * 0.96, "down", c.spend * 0.01), k("Spend on contracts", "%", 72, 85, "up", 1.5)],
    "Stock and service": [k("Stock-outs, a month", "", 3, 0, "down", 0.4), k("Supplier deliveries on time", "%", 88, 95, "up", 0.8)],
  },
  safety: {
    "Lagging": [k("LTIs, this year", "", c.lti, 0, "down", 0.2), k("Recordable injury rate", "", c.trifr, 1, "down", 0.05)],
    "Leading": [k("Task observations a week", "", c.obs, c.obs + 4, "up", 0.5), k("Critical control checks done", "%", 93, 100, "up", 0.7)],
  },
  people: {
    "Execution capacity": [k("Head count", "", c.hc, Math.round(c.hc * 1.04), "up", c.hc * 0.006), k("Vacancies open", "", Math.max(2, Math.round(c.hc / 40)), 1, "down", 0.4)],
    "Capability and training": [k("Training compliance", "%", 88, 95, "up", 1), k("Certifications current", "%", 91, 100, "up", 0.7)],
    "Stability and continuity": [k("Staff turnover, rolling 12 months", "%", c.turnover, 10, "down", 0.3), k("Absenteeism", "%", 4.2, 3.5, "down", 0.1)],
  },
  esg: {
    "Environment": [k(c.envKpi[0], c.envKpi[1], c.envKpi[2], c.envKpi[3], "down", c.envKpi[2] * 0.02)],
    "Community and ESD": [k("Local procurement share", "%", 58, 65, "up", 1), k("Local hires", "%", 71, 75, "up", 0.6)],
  },
  legal: {
    "Regulatory compliance": [k("Compliance obligations met", "%", 92, 100, "up", 1), k("Legal appointments filled", "%", c.appts, 100, "up", 2)],
    "Contracts and matters": [k("Contracts and permits expiring in 90 days", "", c.expiring, 0, "down", 0.3)],
  },
  it: {
    "Systems": [k("Core system uptime", "%", 99.0, 99.5, "up", 0.1), k("Daily data captured on time", "%", 86, 98, "up", 1.5)],
    "Security and data": [k("Staff with security training", "%", 62, 100, "up", 4)],
  },
});

export const SAMPLE_COS = {
  w1: {
    name: "Wash bay services", siteShare: { "Leeuwfontein Colliery": 1 }, svcShare: { "Equipment wash bays": 1 },
    out: { label: "Machines washed", unit: "", note: "Last 4 weeks, machines washed" },
    root: "Wash bay services", levels: ["Company", "Site", "Contract", "Equipment group", "Equipment type", "Asset"],
    rows: [
      ["Leeuwfontein Colliery", "Leeuwfontein wash bays", "Wash bays", "Drive-through bay", "WB-01", 412, 18, 95, 86],
      ["Leeuwfontein Colliery", "Leeuwfontein wash bays", "Wash bays", "Drive-through bay", "WB-02", 388, 26, 92, 91],
      ["Leeuwfontein Colliery", "Leeuwfontein wash bays", "Wash bays", "Heavy-equipment bay", "WB-03", 164, 44, 84, 118],
      ["Leeuwfontein Colliery", "Leeuwfontein wash bays", "High-pressure washers", "Kärcher HDS 13/20", "HP-01", null, 12, 96, 22],
      ["Leeuwfontein Colliery", "Leeuwfontein wash bays", "High-pressure washers", "Kärcher HDS 13/20", "HP-02", null, 31, 88, 29],
      ["Leeuwfontein Colliery", "Leeuwfontein wash bays", "Water recycling plant", "Clarifier and oil separator", "WR-01", null, 22, 91, 64],
    ],
    svcOf: { "Leeuwfontein wash bays": ["Equipment wash bays"] },
    mix: { finance: [["Revenue by service", [["Washing", 74], ["Degreasing before services", 19], ["Water and sludge handling", 7]]]], production: [["Washes by machine type", [["Haul trucks", 46], ["Light vehicles", 31], ["Loaders and dozers", 23]]]] },
    health: 2,
    kpis: common({
      rev: 2.1, revT: 2.3, gp: 31, ebitda: 22, cash: 5.1, debtors: 38, unitCost: ["Cost per wash", "R", 1840, 1700], sla: 94, complaints: 2, pipe: 12, won: 1, topClient: 100,
      spendName: "Spend on water, chemicals and parts, month", spend: 0.42, lti: 0, trifr: 1.4, obs: 8, hc: 28, turnover: 14, envKpi: ["Fresh water per wash", "kL", 1.9, 1.5], appts: 86, expiring: 1,
      production: {
        "Delivery": [k("Machines washed, a month", "", 964, 1050, "up", 12), k("Washes done in the booked slot", "%", 88, 95, "up", 0.8)],
        "Productivity": [k("Washes per bay a shift", "", 9.6, 11, "up", 0.15), k("Average wash time, haul truck", "min", 52, 45, "down", 0.8)],
        "Quality": [k("Machines sent back for a re-wash", "%", 3.1, 2, "down", 0.15)],
      },
      engineering: {
        "Availability and reliability": [k("Bay availability", "%", 90.3, 94, "up", 0.4), k("Washer pump failures, a month", "", 4, 1, "down", 0.4)],
        "Maintenance": [k("PM adherence", "%", 87, 95, "up", 1), k("Water recycling plant up", "%", 91, 97, "up", 0.6)],
      },
    }),
  },
  s1: {
    name: "Shutdown services", siteShare: { "Secunda smelter": 0.44, "Rustenburg concentrator": 0.33, "Kathu sinter plant": 0.23 }, svcShare: { "Shutdowns and planned maintenance": 0.86, "Plant and equipment hire": 0.14 },
    out: { label: "Work orders completed", unit: "", note: "Last 4 weeks, work orders closed" },
    root: "Shutdown services", levels: ["Company", "Site", "Contract", "Equipment group", "Equipment type", "Asset"],
    rows: [
      ["Secunda smelter", "Furnace 3 reline", "Cranes", "Liebherr LTM 1100", "CR-01", 46, 14, 93, 380],
      ["Secunda smelter", "Furnace 3 reline", "Welding plant", "Lincoln Vantage 500", "WP-04", 61, 9, 95, 64],
      ["Secunda smelter", "Kiln 2 shutdown", "Scaffolding", "System scaffold, 40 t", "SC-02", 38, 6, 97, 120],
      ["Rustenburg concentrator", "Mill shutdown", "Cranes", "Tadano GR-1000", "CR-03", 29, 22, 88, 290],
      ["Rustenburg concentrator", "Mill shutdown", "Specialised tooling", "Hydraulic torque wrenches", "TL-07", 33, 11, 92, 48],
      ["Rustenburg concentrator", "Standby call-out", "Welding plant", "Lincoln Vantage 500", "WP-06", 18, 4, 96, 21],
      ["Kathu sinter plant", "Annual sinter plant shutdown", "Hire fleet", "Telehandlers", "HF-12", 12, 19, 86, 140],
      ["Kathu sinter plant", "Annual sinter plant shutdown", "Scaffolding", "System scaffold, 25 t", "SC-05", 9, 3, 98, 75],
    ],
    svcOf: { "Furnace 3 reline": ["Shutdowns and planned maintenance"], "Kiln 2 shutdown": ["Shutdowns and planned maintenance"], "Mill shutdown": ["Shutdowns and planned maintenance"], "Standby call-out": ["Shutdowns and planned maintenance"], "Annual sinter plant shutdown": ["Shutdowns and planned maintenance", "Plant and equipment hire"] },
    mix: { finance: [["Revenue by customer", [["Customer E", 44], ["Customer F", 33], ["Customer G", 23]]]], production: [["Labour hours by trade", [["Boilermakers", 38], ["Riggers", 22], ["Fitters", 24], ["Scaffolders", 16]]]] },
    health: -1,
    kpis: common({
      rev: 6.4, revT: 7.5, gp: 24, ebitda: 15, cash: 3.9, debtors: 61, unitCost: ["Cost per labour hour", "R", 612, 560], sla: 91, complaints: 1, pipe: 48, won: 5, topClient: 44,
      spendName: "Spend on hire, consumables and spares, month", spend: 1.9, lti: 1, trifr: 2.1, obs: 22, hc: 140, turnover: 19, envKpi: ["Scrap and waste sent to landfill", "t", 14, 9], appts: 79, expiring: 3,
      production: {
        "Delivery": [k("Shutdowns finished on time", "%", 82, 95, "up", 2), k("Work orders completed vs plan", "%", 91, 100, "up", 1)],
        "Productivity": [k("Wrench time", "%", 54, 60, "up", 0.8), k("Overtime share of hours", "%", 21, 12, "down", 1.1)],
        "Quality": [k("Rework after handover", "%", 2.6, 1, "down", 0.2), k("Punch-list items open at handover", "", 14, 5, "down", 1.2)],
      },
      engineering: {
        "Availability and reliability": [k("Crane and plant availability", "%", 91.2, 94, "up", 0.4), k("Lifting equipment certified", "%", 97, 100, "up", 0.6)],
        "Maintenance": [k("Tool calibration current", "%", 89, 100, "up", 1.4)],
      },
    }),
  },
  f1: {
    name: "Fuel supply and management", siteShare: { Mogalakwena: 0.34, Sishen: 0.27, Kolwezi: 0.22, Jwaneng: 0.15, "Fuel depot, Polokwane": 0.02 }, svcShare: { "Fuel supply and management": 0.82, "Fuel farm build and operate": 0.1, "Lubricants management": 0.08 },
    out: { label: "Diesel dispensed", unit: "kL", note: "Last 4 weeks, thousand litres" },
    root: "Fuel supply and management", levels: ["Company", "Site", "Contract", "Equipment group", "Equipment type", "Asset"],
    rows: [
      ["Mogalakwena", "Mogalakwena fuel management", "Dispensing units", "High-flow dispenser", "DU-01", 2860, 6, 98, 210],
      ["Mogalakwena", "Mogalakwena fuel management", "Fuel bowsers", "Mercedes Actros bowser", "FB-03", 940, 21, 91, 160],
      ["Mogalakwena", "Mogalakwena fuel management", "Lube trucks", "Isuzu FVZ lube truck", "LT-01", null, 18, 90, 72],
      ["Sishen", "Sishen diesel supply", "Dispensing units", "High-flow dispenser", "DU-04", 3120, 9, 97, 190],
      ["Sishen", "Sishen diesel supply", "Fuel tanks", "Bulk tank, 400 kL", "FT-02", null, 4, 99, 44],
      ["Kolwezi", "Kolwezi fuel farm", "Fuel tanks", "Bulk tank, 1 ML", "FT-07", null, 12, 96, 96],
      ["Kolwezi", "Kolwezi fuel farm", "Dispensing units", "High-flow dispenser", "DU-09", 1980, 31, 86, 230],
      ["Jwaneng", "Jwaneng diesel and lubes", "Dispensing units", "High-flow dispenser", "DU-11", 1410, 8, 97, 120],
      ["Jwaneng", "Jwaneng diesel and lubes", "Lube trucks", "Isuzu FVZ lube truck", "LT-04", null, 26, 87, 58],
      ["Fuel depot, Polokwane", "Mogalakwena fuel management", "Fuel bowsers", "Bulk road tanker", "FB-08", 720, 15, 93, 140],
    ],
    svcOf: { "Mogalakwena fuel management": ["Fuel supply and management", "Lubricants management"], "Sishen diesel supply": ["Fuel supply and management"], "Kolwezi fuel farm": ["Fuel supply and management", "Fuel farm build and operate"], "Jwaneng diesel and lubes": ["Fuel supply and management", "Lubricants management"] },
    mix: { finance: [["Revenue by country", [["South Africa", 63], ["DR Congo", 22], ["Botswana", 15]]], ["Revenue by product", [["Diesel", 88], ["Lubricants", 8], ["Fuel farm services", 4]]]], production: [["Litres by site", [["Mogalakwena", 34], ["Sishen", 27], ["Kolwezi", 22], ["Jwaneng", 15], ["Depot", 2]]]] },
    health: 1,
    kpis: common({
      rev: 214, revT: 226, gp: 7.8, ebitda: 4.1, cash: 3.2, debtors: 34, unitCost: ["Cost per litre delivered", "c", 38, 34], sla: 96, complaints: 1, pipe: 620, won: 2, topClient: 34,
      spendName: "Fuel bought, month", spend: 196, lti: 0, trifr: 0.9, obs: 18, hc: 96, turnover: 9, envKpi: ["Fuel spills, a quarter", "", 2, 0], appts: 82, expiring: 2,
      production: {
        "Delivery": [k("Diesel dispensed, a month", "kL", 11030, 11600, "up", 120), k("Deliveries on time", "%", 95, 98, "up", 0.4)],
        "Stock and losses": [k("Fuel loss, dispensed vs received", "%", 0.42, 0.25, "down", 0.02), k("Stock cover at customer sites", "days", 4.6, 5, "up", 0.1)],
        "Quality": [k("Fuel samples passing tests", "%", 98.6, 100, "up", 0.2)],
      },
      engineering: {
        "Availability and reliability": [k("Dispenser availability", "%", 94.4, 97, "up", 0.3), k("Meters calibrated on time", "%", 92, 100, "up", 1)],
        "Maintenance": [k("Tank inspections on time", "%", 96, 100, "up", 0.5)],
      },
    }),
  },
  n1: {
    name: "Site services", siteShare: { "Leeuwfontein Colliery": 0.38, Mogalakwena: 0.47, Sishen: 0.15 }, svcShare: { "Clinic and occupational health": 0.2, Security: 0.18, "Catering and canteens": 0.34, "Cleaning and hygiene": 0.2, "Business consulting (HR, finance, legal, B-BBEE)": 0.08 },
    out: { label: "Service tasks done", unit: "", note: "Last 4 weeks, tasks closed (medicals, patrols, meals in thousands, cleans)" },
    root: "Site services", levels: ["Company", "Site", "Contract", "Equipment group", "Equipment type", "Asset"],
    rows: [
      ["Leeuwfontein Colliery", "Leeuwfontein clinic and security", "Clinic equipment", "Medical surveillance suite", "CL-01", 640, 6, 98, 54],
      ["Leeuwfontein Colliery", "Leeuwfontein clinic and security", "Ambulances", "Toyota Land Cruiser ambulance", "AM-01", 22, 14, 94, 38],
      ["Leeuwfontein Colliery", "Leeuwfontein clinic and security", "Patrol vehicles", "Toyota Hilux", "PV-02", 1180, 19, 92, 31],
      ["Mogalakwena", "Mogalakwena canteens and cleaning", "Kitchens", "Main canteen kitchen", "KT-01", 86, 11, 96, 410],
      ["Mogalakwena", "Mogalakwena canteens and cleaning", "Kitchens", "Satellite kitchen", "KT-02", 31, 23, 90, 160],
      ["Mogalakwena", "Mogalakwena canteens and cleaning", "Cleaning fleet", "Ride-on scrubber", "CF-04", 420, 17, 91, 26],
      ["Sishen", "Sishen HR and B-BBEE advisory", "Consulting", "Advisory team", "AD-01", 14, 0, 100, 12],
    ],
    svcOf: { "Leeuwfontein clinic and security": ["Clinic and occupational health", "Security"], "Mogalakwena canteens and cleaning": ["Catering and canteens", "Cleaning and hygiene"], "Sishen HR and B-BBEE advisory": ["Business consulting (HR, finance, legal, B-BBEE)"] },
    mix: { finance: [["Revenue by service", [["Canteens", 34], ["Clinic", 20], ["Cleaning", 20], ["Security", 18], ["Consulting", 8]]]], production: [["Tasks by service", [["Cleans", 28], ["Patrols", 41], ["Medicals", 22], ["Meals (thousands)", 9]]]] },
    health: 0,
    kpis: common({
      rev: 9.8, revT: 10.4, gp: 19, ebitda: 11, cash: 4.4, debtors: 47, unitCost: ["Cost per meal", "R", 46, 42], sla: 93, complaints: 4, pipe: 36, won: 3, topClient: 47,
      spendName: "Spend on food, chemicals and medical stock, month", spend: 4.1, lti: 0, trifr: 1.2, obs: 14, hc: 310, turnover: 16, envKpi: ["Food waste", "%", 9, 6], appts: 74, expiring: 2,
      production: {
        "Delivery": [k("Medicals done on time", "%", 93, 98, "up", 0.6), k("Meals served, a month", "k", 117, 120, "up", 1.2), k("Patrols completed", "%", 96, 100, "up", 0.4)],
        "Quality": [k("Hygiene audit score", "%", 88, 95, "up", 0.8), k("Clinic waiting time", "min", 34, 20, "down", 1.2)],
      },
      engineering: {
        "Availability and reliability": [k("Ambulance availability", "%", 94, 100, "up", 0.4), k("Kitchen equipment up", "%", 93, 97, "up", 0.4)],
        "Maintenance": [k("Equipment services on time", "%", 86, 95, "up", 1)],
      },
    }),
  },
};

// The first non-mining example: an earthworks and civil works contractor. Same model, different units:
// cubic metres accepted against the programme, paid by monthly certificate with retention.
SAMPLE_COS.e1 = {
  name: "Earthworks and civils", siteShare: { "District road upgrade, Emalahleni": 0.46, "Mine access road, Middelburg": 0.34, "Plant yard, Witbank": 0.2 }, svcShare: { Earthworks: 0.58, "Layer works": 0.27, Drainage: 0.15 },
  out: { label: "Cubic metres accepted", unit: "k m³", note: "Last 4 weeks, thousand cubic metres measured and accepted by the customer's engineer" },
  root: "Earthworks and civils", levels: ["Company", "Site", "Contract", "Equipment group", "Equipment type", "Asset"],
  rows: [
    ["District road upgrade, Emalahleni", "Road upgrade, phase 2", "Excavators", "Cat 336", "EX-01", 38, 14, 91, 120],
    ["District road upgrade, Emalahleni", "Road upgrade, phase 2", "ADTs", "Bell B40E", "AD-03", 31, 22, 87, 160],
    ["District road upgrade, Emalahleni", "Road upgrade, phase 2", "Graders", "Cat 140", "GR-02", 12, 9, 94, 60],
    ["District road upgrade, Emalahleni", "Road upgrade, phase 2", "Rollers", "Bomag BW 213", "RO-01", 10, 6, 96, 30],
    ["Mine access road, Middelburg", "Mine access road", "Excavators", "Komatsu PC300", "EX-04", 29, 18, 89, 110],
    ["Mine access road, Middelburg", "Mine access road", "ADTs", "Bell B30E", "AD-06", 24, 31, 83, 140],
    ["Mine access road, Middelburg", "Mine access road", "Water bowsers", "Water bowser 18 kL", "WB-02", null, 8, 95, 40],
    ["Plant yard, Witbank", "Plant yard terraces", "Dozers", "Cat D6", "DZ-01", 16, 12, 90, 70],
    ["Plant yard, Witbank", "Plant yard terraces", "TLBs", "JCB 3CX", "TL-02", 4, 5, 97, 18],
  ],
  svcOf: { "Road upgrade, phase 2": ["Earthworks", "Layer works"], "Mine access road": ["Earthworks", "Layer works", "Drainage"], "Plant yard terraces": ["Earthworks", "Drainage"] },
  mix: { finance: [["Revenue by customer", [["Municipality (road upgrade)", 46], ["Coal mine (access road)", 34], ["Plant owner (yard)", 20]]], ["Certified, paid and retained", [["Paid", 78], ["Certified, not yet paid", 14], ["Retention held by customers", 8]]]], production: [["Cubic metres by activity", [["Cut to fill", 48], ["Cut to spoil", 21], ["Layer works", 23], ["Drainage trenches", 8]]]] },
  health: 0,
  kpis: common({
    rev: 11.2, revT: 12.5, gp: 18, ebitda: 10, cash: 3.6, debtors: 58, unitCost: ["Cost per cubic metre", "R", 61, 55], sla: 90, complaints: 2, pipe: 140, won: 3, topClient: 46,
    spendName: "Spend on diesel, hire and materials, month", spend: 3.8, lti: 0, trifr: 1.6, obs: 12, hc: 118, turnover: 15, envKpi: ["Dust complaints, a month", "", 3, 0], appts: 81, expiring: 2,
    production: {
      "Delivery": [k("Cubic metres accepted, month", "k m³", 162, 180, "up", 3), k("Progress against programme", "%", 94, 100, "up", 0.6), k("Earned value index", "", 0.96, 1.0, "up", 0.01)],
      "Productivity": [k("Cubic metres per excavator hour", "m³", 118, 130, "up", 1.2), k("ADT cycle time", "min", 14, 12, "down", 0.2)],
      "Quality": [k("Layer works accepted first time", "%", 87, 95, "up", 0.8), k("Rework, cubic metres", "k m³", 4.1, 2, "down", 0.2)],
    },
    engineering: {
      "Availability and reliability": [k("Plant availability", "%", 89.6, 92, "up", 0.4), k("Hired plant on standby", "h", 64, 30, "down", 3)],
      "Maintenance": [k("Services done on time", "%", 88, 95, "up", 1)],
    },
  }),
};

// The plant example: crushing and screening. The same model covers a mine's processing plant, a quarry and,
// later, a factory line: output in tonnes an hour, one line stop that idles several machines at once.
SAMPLE_COS.p1 = {
  name: "Crushing and screening", siteShare: { "Mine processing plant, Limpopo": 0.62, "Aggregates quarry, Gauteng": 0.38 }, svcShare: { "Crushing and screening": 0.84, "Plant maintenance": 0.16 },
  out: { label: "Product tonnes", unit: "kt", note: "Last 4 weeks, thousand tonnes of product to stockpile, by belt scale" },
  root: "Crushing and screening", levels: ["Company", "Site", "Contract", "Equipment group", "Equipment type", "Asset"],
  rows: [
    ["Mine processing plant, Limpopo", "Ore crushing contract", "Crushers", "Primary jaw crusher", "JC-01", 182, 14, 92, 310],
    ["Mine processing plant, Limpopo", "Ore crushing contract", "Crushers", "Secondary cone crusher", "CC-01", 176, 22, 88, 280],
    ["Mine processing plant, Limpopo", "Ore crushing contract", "Screens", "Double-deck screen", "SC-01", 174, 9, 95, 60],
    ["Mine processing plant, Limpopo", "Ore crushing contract", "Conveyors", "Plant conveyors", "CV-03", null, 11, 94, 40],
    ["Aggregates quarry, Gauteng", "Quarry crushing contract", "Crushers", "Primary jaw crusher", "JC-02", 104, 18, 90, 190],
    ["Aggregates quarry, Gauteng", "Quarry crushing contract", "Crushers", "Vertical shaft impactor", "VS-01", 61, 26, 85, 150],
    ["Aggregates quarry, Gauteng", "Quarry crushing contract", "Screens", "Triple-deck screen", "SC-03", 98, 7, 96, 50],
    ["Aggregates quarry, Gauteng", "Quarry crushing contract", "Front-end loaders", "Cat 980", "FL-02", null, 12, 93, 90],
  ],
  svcOf: { "Ore crushing contract": ["Crushing and screening", "Plant maintenance"], "Quarry crushing contract": ["Crushing and screening"] },
  mix: { finance: [["Revenue by customer", [["Mine (ore crushing)", 62], ["Quarry owner (aggregates)", 38]]]], production: [["Product by size", [["Ore minus 12 mm", 58], ["Aggregate 19 mm", 17], ["Aggregate 13 mm", 12], ["Crusher dust", 13]]]] },
  health: 1,
  kpis: common({
    rev: 7.6, revT: 8.2, gp: 22, ebitda: 13, cash: 4.8, debtors: 41, unitCost: ["Cost per tonne crushed", "R", 38, 35], sla: 95, complaints: 1, pipe: 64, won: 2, topClient: 62,
    spendName: "Spend on liners, screens, belts and power, month", spend: 2.3, lti: 0, trifr: 1.1, obs: 14, hc: 74, turnover: 11, envKpi: ["Power per tonne", "kWh", 3.4, 3.0], appts: 84, expiring: 1,
    production: {
      "Delivery": [k("Product tonnes, month", "kt", 795, 840, "up", 8), k("Product in specification", "%", 96.4, 98, "up", 0.3)],
      "Productivity": [k("Plant throughput", "tph", 612, 650, "up", 4), k("Plant run time", "%", 81, 85, "up", 0.5)],
      "Quality": [k("Oversize in product", "%", 3.6, 2, "down", 0.2)],
    },
    engineering: {
      "Availability and reliability": [k("Plant availability", "%", 90.8, 93, "up", 0.3), k("Conveyor belt stops, a month", "", 9, 4, "down", 0.6)],
      "Maintenance": [k("Cone crusher liner life", "h", 610, 700, "up", 8), k("Services done on time", "%", 91, 95, "up", 0.6)],
    },
  }),
};

// The replay company: made-up data in the layout of a client's haulage tally workbook. Two own trucks on the tally,
// two subcontracted trucks only on the client's weighbridge statement. November 2026.
SAMPLE_COS.h1 = {
  name: "Haulage (made-up data)", siteShare: { "Mine to rail siding route": 1 }, svcShare: { "Bulk haulage": 1 },
  out: { label: "Loads delivered", unit: "", note: "Last 4 weeks, loads by the two own trucks on the tally" },
  root: "Haulage (made-up data)", levels: ["Company", "Site", "Contract", "Equipment group", "Equipment type", "Asset"],
  rows: [
    ["Mine to rail siding route", "Ore haulage contract", "Side tippers", "Interlink side tipper", "TR-01", 45, 6, 96, 140],
    ["Mine to rail siding route", "Ore haulage contract", "Side tippers", "Interlink side tipper", "TR-02", 38, 22, 86, 150],
  ],
  svcOf: { "Ore haulage contract": ["Bulk haulage"] },
  mix: { finance: [["Invoiced tonnes by truck, November", [["TR-01 (own)", 29], ["TR-02 (own)", 25], ["TR-03 (subcontractor)", 25], ["TR-04 (subcontractor)", 21]]]], production: [["Loads by truck, November", [["TR-01", 54], ["TR-02", 46]]]] },
  health: -1,
  kpis: common({
    rev: 0.97, revT: 1.1, gp: 18, ebitda: 11, cash: 3.1, debtors: 44, unitCost: ["Cost per tonne hauled", "R", 162, 150], sla: 88, complaints: 1, pipe: 6, won: 1, topClient: 100,
    spendName: "Spend on diesel, tyres and repairs, month", spend: 0.41, lti: 0, trifr: 0.8, obs: 4, hc: 9, turnover: 12, envKpi: ["Diesel per tonne", "L", 1.9, 1.7], appts: 70, expiring: 1,
    production: {
      "Delivery": [k("Loads a week, own trucks", "", 18, 20, "up", 0.4), k("Weighed tonnes, November, all trucks", "t", 4972, 5400, "up", 60)],
      "Productivity": [k("Average weighed payload", "t", 32.3, 33, "up", 0.1), k("Turnaround at the loading bay", "min", 52, 40, "down", 1.5)],
    },
    engineering: {
      "Availability and reliability": [k("Truck availability", "%", 86, 95, "up", 0.8)],
    },
  }),
};

/** Which sample company the Setup divisions are, if any. */
export const sampleKey = (divisions) => (divisions.length === 1 && SAMPLE_COS[divisions[0].id] ? divisions[0].id : null);

// Additive measures scale with the share of the business in view; rates and percentages do not.
const ADDITIVE = new Set(["R m", "kL", "k", "", "t", "k m³", "h", "kt"]);
const scale = (cats, f) => (f === 1 ? cats : Object.fromEntries(Object.entries(cats).map(([c, list]) => [c, list.map((x) => (ADDITIVE.has(x[1]) && x[2] > 3 ? [x[0], x[1], +(x[2] * f).toFixed(1), +(x[3] * f).toFixed(1), x[4], x[5].map((v) => +(v * f).toFixed(1))] : x))])));
/** The share of the company the header's Where scope covers. */
export function shareOf(key, sc) {
  const co = SAMPLE_COS[key];
  if (sc.service) return co.svcShare[sc.service] ?? 0.1;
  const sites = sc.sites || (sc.siteAcross ? [sc.siteAcross] : null);
  return sites ? sites.reduce((n, st) => n + (co.siteShare[st] || 0), 0) || 0.05 : 1;
}

export function sampleKpis(key, moduleId, sc, fallback) {
  const cats = SAMPLE_COS[key].kpis[moduleId];
  return cats ? scale(cats, shareOf(key, sc)) : fallback;
}

export function sampleMix(key, moduleId, sc) {
  const co = SAMPLE_COS[key];
  const sites = Object.entries(co.siteShare).filter(([st]) => !sc.sites || sc.sites.includes(st)).map(([st, v]) => [st, Math.round(v * 100)]);
  return co.mix[moduleId] || (sites.length > 1 ? [["By site", sites]] : [["By service", Object.entries(co.svcShare).map(([s, v]) => [s, Math.round(v * 100)])]]);
}

// [area, module, baseline, now]; each company moves these by its offset, and each site a little more.
const HEALTH_BASE = [["Finance", "finance", 58, 64], ["Customer", "commercial", 64, 70], ["Production", "production", 60, 66], ["Fleet", "engineering", 57, 63], ["Supply", "supply", 55, 60], ["Safety", "safety", 70, 77], ["People", "people", 60, 64], ["ESG", "esg", 54, 59], ["Governance", "legal", 56, 62]];
export function sampleHealth(key, sc, cats) {
  const co = SAMPLE_COS[key];
  const siteIdx = sc.sites && sc.sites.length === 1 ? Object.keys(co.siteShare).indexOf(sc.sites[0]) : -1;
  const off = co.health + (siteIdx >= 0 ? [2, -3, 1, -2, 3][siteIdx % 5] : 0);
  const list = HEALTH_BASE.map(([area, module, b, n], i) => {
    const tpl = cats.find((c) => c.area === area) || {};
    const now = n + off + ((i * 7 + co.health) % 5) - 2;
    return { ...tpl, area, module, base: b + co.health, now, why: `${area} at ${now} for ${sc.label || co.name}, ${now >= b + co.health ? "up" : "down"} ${Math.abs(now - b - co.health)} since the baseline.` };
  });
  const avg = (f) => Math.round(list.reduce((t, c) => t + c[f], 0) / list.length);
  return { cats: list, score: avg("now"), baseline: avg("base"), offset: avg("now") - 72 };
}

/** Asset registers for the drill-down charts, in the same shape as Ocean Blue's. */
export const SAMPLE_REGISTERS = Object.fromEntries(Object.entries(SAMPLE_COS).map(([id, co]) => [id, { root: co.root, levels: co.levels, rows: co.rows, out: co.out, svcOf: co.svcOf }]));

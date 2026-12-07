/**
 * AI-Powered Realistic KPI Data Generator Utilities
 *
 * For Test & Demo environments (localhost and .biz domains).
 * Uses SME profile context (industry, age, turnover, headcount) and chosen business scenario
 * to prompt OpenAI (gpt-4o-mini) and generate coherent, realistic KPI figures across modules.
 */

import { functions } from "../../../firebaseConfig";
import { httpsCallable } from "firebase/functions";

// ============================================================================
// 🔑 LOCAL TESTING API KEY (Paste your "sk-..." OpenAI key below to test locally)
// When set, AI generation runs directly in the browser without needing Cloud Function deploy.
// Clear back to "" before pushing to git so production uses the Cloud Function.
// ============================================================================
export const LOCAL_OPENAI_API_KEY = "";

export const FINANCIAL_SCENARIOS = [
  {
    id: "healthy",
    name: "Healthy & Steady Growth",
    badge: "Balanced",
    description: "Positive operating margins (~15–22%), sustainable 4–8% MoM revenue growth, actuals closely aligned with budgets.",
  },
  {
    id: "high_growth",
    name: "High-Growth Scaleup",
    badge: "Aggressive",
    description: "Fast 12–20% MoM revenue acceleration, higher opex/acquisition spend, tighter cash, occasional budget variances.",
  },
  {
    id: "seasonal",
    name: "Seasonal Business",
    badge: "Cyclical",
    description: "Pronounced high-demand cycle (peaks up to +60%) with quiet off-peak periods and proportional inventory/cost shifts.",
  },
  {
    id: "stressed",
    name: "Turnaround / Stressed",
    badge: "Recovery",
    description: "Challenging H1 with margin compression and missed budgets (-15%), followed by cost controls and H2 gradual recovery.",
  },
];

export const OPERATIONS_SCENARIOS = [
  {
    id: "healthy",
    name: "High Reliability & Lean",
    badge: "Balanced",
    description: "Strong 95–98% on-time delivery & availability, low defect/rework rates (<1.5%), stable supplier lead times & zero-harm safety.",
  },
  {
    id: "high_growth",
    name: "Rapid Output Scaling",
    badge: "Scaling",
    description: "Rising production volumes (+8–15%), 88–94% capacity utilization, slight lead-time stretch, proactive safety & quality checks.",
  },
  {
    id: "seasonal",
    name: "Seasonal Demand Swings",
    badge: "Cyclical",
    description: "Peak-season volume surges with tighter stock cover days and higher utilization, followed by off-peak maintenance & buffer rebuilds.",
  },
  {
    id: "stressed",
    name: "Supply & Quality Bottlenecks",
    badge: "Recovery",
    description: "Early supplier delays, elevated lead-time variance & rework, followed by corrective actions and H2 operational stabilization.",
  },
];

export const PEOPLE_SCENARIOS = [
  {
    id: "healthy",
    name: "High Retention & Capability",
    badge: "Balanced",
    description: "Low turnover (<12%), strong 2IC succession cover (>80%), steady revenue per employee, and consistent 3–4% payroll training investment.",
  },
  {
    id: "high_growth",
    name: "Rapid Hiring & Scaling",
    badge: "Scaling",
    description: "Positive net workforce movements, rising headcount & training spend, moderate overtime during onboarding, and improving output per head.",
  },
  {
    id: "seasonal",
    name: "Seasonal Workforce Cycle",
    badge: "Cyclical",
    description: "Peak-period contractor usage & overtime hours with positive seasonal hires, tapering cleanly in off-peak months.",
  },
  {
    id: "stressed",
    name: "Key-Person Risk & Turnover",
    badge: "Recovery",
    description: "Elevated early turnover, single-person dependency & overtime strain, followed by 2IC cross-training and H2 workforce stabilization.",
  },
];

export const ESG_SCENARIOS = [
  {
    id: "healthy",
    name: "Green Efficiency & Compliant",
    badge: "Balanced",
    description: "Steady improvements in energy/water intensity, rising renewable & recycling shares, 100% valid permits, and zero major incidents.",
  },
  {
    id: "high_growth",
    name: "Expanding Operations Footprint",
    badge: "Scaling",
    description: "Higher total electricity, fuel & water consumption from output growth, paired with improving per-unit intensity and active waste diversion.",
  },
  {
    id: "seasonal",
    name: "Seasonal Resource Cycle",
    badge: "Cyclical",
    description: "Pronounced peak-season spikes in energy, fuel, water & waste volumes, returning to low baseline consumption in off-peak periods.",
  },
  {
    id: "stressed",
    name: "Compliance & Waste Remediation",
    badge: "Recovery",
    description: "Early overdue obligations, elevated waste/emissions & minor incidents in H1, followed by corrective actions and H2 compliance recovery.",
  },
];

export const COMMERCIAL_SCENARIOS = [
  {
    id: "healthy",
    name: "Predictable Pipeline & High ROI",
    badge: "Balanced",
    description: "Strong 200–260% pipeline coverage, 28–36% lead conversion, efficient marketing ROI (>200%), and steady repeat customer retention.",
  },
  {
    id: "high_growth",
    name: "Aggressive Outbound & Lead Growth",
    badge: "Scaling",
    description: "Rapidly expanding new leads & total pipeline value (+10–18% MoM), higher marketing spend, faster sales velocity, and rising customer acquisition.",
  },
  {
    id: "seasonal",
    name: "Seasonal Demand Cycles",
    badge: "Cyclical",
    description: "Pronounced peak-quarter surges in leads, campaign ROI, and pipeline value, tapering to relationship-nurturing baselines in off-peak months.",
  },
  {
    id: "stressed",
    name: "Pipeline Contraction & Churn Recovery",
    badge: "Recovery",
    description: "Soft H1 lead flow, longer sales velocity days, and compressed marketing ROI, followed by targeted retention campaigns and H2 pipeline rebuild.",
  },
];

// Backward-compatible default export
export const SCENARIOS = FINANCIAL_SCENARIOS;

export const MODULE_CONFIGS = {
  financial: {
    moduleType: "financial",
    title: "AI Realistic KPI Data Generator",
    subtitle: "Automatically fills all KPIs (Monthly, Weekly & Daily) across your selected date range in one click.",
    allSectionsLabel: "All Core Sections (P&L, Cash Flow, Strength)",
    allSectionsShort: "All Sections (P&L • Cash • Strength)",
    allTabName: "All Financial Sections (Profit & Costs, Cash & Liquidity, Financial Strength)",
    allCategoryName: "All Financial Categories",
    anchorLabel: "Target Monthly Revenue (ZAR)",
    anchorPrefix: "R",
    anchorHint: "Auto-derived from profile turnover.",
    scenarios: FINANCIAL_SCENARIOS,
  },
  operations: {
    moduleType: "operations",
    title: "AI Operations KPI Data Generator",
    subtitle: "Automatically fills Supply Chain, Delivery & Safety KPIs across your selected date range in one click.",
    allSectionsLabel: "All Operations Sections (Supply Chain, Delivery, Safety)",
    allSectionsShort: "All Sections (Supply Chain • Delivery • Safety)",
    allTabName: "All Operations Performance Sections (Supply Chain, Delivery, Safety)",
    allCategoryName: "All Operational Sub-Categories",
    anchorLabel: "Monthly Revenue / Scale Anchor (ZAR)",
    anchorPrefix: "R",
    anchorHint: "Calibrates output volume & unit costs to SME scale.",
    scenarios: OPERATIONS_SCENARIOS,
  },
  people: {
    moduleType: "people",
    title: "AI People KPI Data Generator",
    subtitle: "Automatically fills Execution Capacity, Productivity, Training & Stability KPIs across your selected date range.",
    allSectionsLabel: "All People KPI Sections",
    allSectionsShort: "All People KPI Categories",
    allTabName: "People Performance Overview",
    allCategoryName: "All People Categories",
    anchorLabel: "Monthly Revenue / Scale Anchor (ZAR)",
    anchorPrefix: "R",
    anchorHint: "Calibrates revenue per employee & training spend to SME scale.",
    scenarios: PEOPLE_SCENARIOS,
  },
  esg: {
    moduleType: "esg",
    title: "AI ESG Environmental Data Generator",
    subtitle: "Automatically fills Energy, Water, Waste, Emissions & Environmental Compliance KPIs across your selected date range.",
    allSectionsLabel: "All Environmental Categories",
    allSectionsShort: "All Environmental Categories",
    allTabName: "ESG Environmental Impact",
    allCategoryName: "All Environmental Sub-Categories",
    anchorLabel: "Monthly Revenue / Scale Anchor (ZAR)",
    anchorPrefix: "R",
    anchorHint: "Calibrates energy, water, waste & emissions footprint to SME scale.",
    scenarios: ESG_SCENARIOS,
  },
  commercial: {
    moduleType: "commercial",
    title: "AI Commercial KPI Data Generator",
    subtitle: "Automatically fills Pipeline, Marketing Spend, ROI & Retention KPIs across your selected date range.",
    allSectionsLabel: "All Commercial KPI Sections",
    allSectionsShort: "All Commercial KPI Categories",
    allTabName: "Marketing & Sales Performance Summary",
    allCategoryName: "All Commercial Categories",
    anchorLabel: "Target Monthly Revenue (ZAR)",
    anchorPrefix: "R",
    anchorHint: "Calibrates pipeline value, marketing spend & ROI to SME scale.",
    scenarios: COMMERCIAL_SCENARIOS,
  },
};

export const getModuleConfig = (moduleType = "financial") =>
  MODULE_CONFIGS[moduleType] || MODULE_CONFIGS.financial;

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Resolve OpenAI API key ONLY on localhost when a valid "sk-..." key is set in LOCAL_OPENAI_API_KEY.
 */
export const resolveOpenAiKey = () => {
  const isLocalhost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
  const key = String(LOCAL_OPENAI_API_KEY || "").trim();
  return isLocalhost && key.startsWith("sk-") && key.length > 20 ? key : "";
};

/**
 * Smart rounding: preserves up to 2 decimal places for small rates/ratios/days,
 * and uses clean whole numbers for larger figures or counts.
 */
export const formatGeneratedNumber = (val, kpi = null) => {
  const n = Number(val);
  if (!Number.isFinite(n)) return null;

  // Option-coded KPIs (e.g. Training Focus: 1=Technical, 2=Leadership, 3=Compliance)
  if (Array.isArray(kpi?.options) && kpi.options.length > 0) {
    const validVals = kpi.options.map((o) => Number(o.value)).filter(Number.isFinite);
    if (validVals.length > 0) {
      const rounded = Math.round(n);
      if (validVals.includes(rounded)) return rounded;
      return validVals.reduce((prev, curr) =>
        Math.abs(curr - n) < Math.abs(prev - n) ? curr : prev
      );
    }
  }

  const units = String(kpi?.units || "").trim();
  const idLower = String(kpi?.id || "").toLowerCase();
  const nameLower = String(kpi?.name || "").toLowerCase();
  const allowNegativeCount =
    idLower.includes("movement") ||
    nameLower.includes("movement") ||
    nameLower.includes("net change");

  if (units === "#") {
    return allowNegativeCount ? Math.round(n) : Math.max(0, Math.round(n));
  }
  if (Math.abs(n) >= 100 || Number.isInteger(n)) return Math.round(n);
  return Math.round(n * 100) / 100;
};

/**
 * Parses "YYYY-MM-DD" into a local Date.
 */
const parseLocalDate = (str) => {
  if (!str) return null;
  const parts = String(str).split("-").map(Number);
  if (parts.length < 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) return null;
  return new Date(parts[0], parts[1] - 1, parts[2] || 1);
};

const startOfWeekMonday = (d) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = x.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  x.setDate(x.getDate() + diff);
  return x;
};

const addDays = (d, n) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + n);
  return x;
};

/**
 * Builds period keys & labels for a given { from, to } date range and frequency
 * ("quarterly" | "monthly" | "weekly" | "daily").
 * Includes touched quarters/months/weeks so partial date ranges never result in 0 periods.
 */
export const buildPeriodsForRange = (fromStr, toStr, frequency = "monthly") => {
  const fromDate = parseLocalDate(fromStr);
  const toDate = parseLocalDate(toStr);
  if (!fromDate || !toDate || fromDate > toDate) return [];

  const freq = String(frequency || "monthly").toLowerCase();

  if (freq === "quarterly") {
    const quarters = [];
    const startQMonth = Math.floor(fromDate.getMonth() / 3) * 3;
    const endQMonth = Math.floor(toDate.getMonth() / 3) * 3;
    let cursor = new Date(fromDate.getFullYear(), startQMonth, 1);
    const endQuarter = new Date(toDate.getFullYear(), endQMonth, 1);
    while (cursor <= endQuarter) {
      const y = cursor.getFullYear();
      const qIdx = Math.floor(cursor.getMonth() / 3) + 1;
      const m = String(cursor.getMonth() + 1).padStart(2, "0");
      quarters.push({
        key: `Q:${y}-${m}`,
        label: `Q${qIdx} ${y}`,
      });
      cursor = new Date(y, cursor.getMonth() + 3, 1);
    }
    return quarters;
  }

  if (freq === "daily") {
    const days = [];
    let cursor = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
    const end = new Date(toDate.getFullYear(), toDate.getMonth(), toDate.getDate());
    while (cursor <= end) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, "0");
      const d = String(cursor.getDate()).padStart(2, "0");
      days.push({
        key: `D:${y}-${m}-${d}`,
        label: `${d} ${MONTHS_SHORT[cursor.getMonth()]} ${String(y).slice(2)}`,
      });
      cursor = addDays(cursor, 1);
    }
    return days;
  }

  if (freq === "weekly") {
    const weeks = [];
    let cursor = startOfWeekMonday(fromDate);
    const end = new Date(toDate.getFullYear(), toDate.getMonth(), toDate.getDate());
    while (cursor <= end) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, "0");
      const d = String(cursor.getDate()).padStart(2, "0");
      weeks.push({
        key: `W:${y}-${m}-${d}`,
        label: `${d} ${MONTHS_SHORT[cursor.getMonth()]} ${String(y).slice(2)}`,
      });
      cursor = addDays(cursor, 7);
    }
    return weeks;
  }

  // Default: monthly (includes every calendar month touched by [fromDate, toDate])
  const months = [];
  let cursor = new Date(fromDate.getFullYear(), fromDate.getMonth(), 1);
  const endMonth = new Date(toDate.getFullYear(), toDate.getMonth(), 1);
  while (cursor <= endMonth) {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, "0");
    months.push({
      key: `M:${y}-${m}`,
      label: `${MONTHS_SHORT[cursor.getMonth()]} ${String(y).slice(2)}`,
    });
    cursor = new Date(y, cursor.getMonth() + 1, 1);
  }
  return months;
};

/**
 * Returns { quarterly, monthly, weekly, daily } period arrays for a { from, to } date range.
 */
export const buildPeriodsByFrequency = (fromStr, toStr) => ({
  quarterly: buildPeriodsForRange(fromStr, toStr, "quarterly"),
  monthly: buildPeriodsForRange(fromStr, toStr, "monthly"),
  weekly: buildPeriodsForRange(fromStr, toStr, "weekly"),
  daily: buildPeriodsForRange(fromStr, toStr, "daily"),
});

/**
 * Extract clean SME profile context for the AI prompt from the SME Universal Profile.
 */
export const extractProfileContext = (profileData) => {
  if (!profileData) {
    return {
      companyName: "Commercial SME",
      tradingName: null,
      industry: "Retail & Commercial Services",
      entitySize: "Small",
      turnoverRange: "R1M - R10M annual turnover",
      businessAge: "3-5 years",
      operationStage: "Growth",
      employeeCount: "5-20 team members",
      offerings: "",
      description: "",
      anchorMonthlyRevenue: 250000,
      recommendedScenario: "healthy",
      isDerivedFromProfile: false,
    };
  }

  const eo = profileData.entityOverview || {};
  const om = profileData.ownershipManagement || {};
  const ps = profileData.productsServices || {};

  const companyName =
    eo.registeredName ||
    eo.tradingName ||
    eo.registeredEntityName ||
    eo.organisationName ||
    profileData.companyName ||
    "Commercial SME";

  const tradingName =
    eo.tradingName && eo.tradingName.trim() !== companyName.trim()
      ? eo.tradingName.trim()
      : null;

  let industry = "";
  if (Array.isArray(eo.economicSectors) && eo.economicSectors.length > 0) {
    industry = eo.economicSectors.join(" • ");
  } else if (typeof eo.economicSectors === "string" && eo.economicSectors.trim()) {
    industry = eo.economicSectors.trim();
  } else if (eo.industry || profileData.industry) {
    industry = eo.industry || profileData.industry;
  } else if (eo.operatingSector) {
    industry = eo.operatingSector;
  } else {
    industry = "General Commercial";
  }

  const entitySize = eo.entitySize || profileData.entitySize || "Small";
  let turnoverRange = "Small (R1M - R10M annual turnover)";
  let anchorMonthlyRevenue = 290000;

  if (entitySize === "Micro" || entitySize.toLowerCase().includes("micro")) {
    turnoverRange = "Micro (< R1M annual turnover)";
    anchorMonthlyRevenue = 50000;
  } else if (entitySize === "Small" || entitySize.toLowerCase().includes("small")) {
    turnoverRange = "Small (R1M - R10M annual turnover)";
    anchorMonthlyRevenue = 300000;
  } else if (entitySize === "Medium" || entitySize.toLowerCase().includes("medium")) {
    turnoverRange = "Medium (R10M - R50M annual turnover)";
    anchorMonthlyRevenue = 1800000;
  } else if (entitySize === "Large" || entitySize.toLowerCase().includes("large")) {
    turnoverRange = "Large (> R50M annual turnover)";
    anchorMonthlyRevenue = 5000000;
  } else if (eo.turnoverRange || profileData.turnoverRange) {
    turnoverRange = eo.turnoverRange || profileData.turnoverRange;
    const numMatches = turnoverRange.replace(/,/g, "").match(/\d+/g);
    if (numMatches && numMatches.length > 0) {
      const parsedNums = numMatches.map(Number);
      const avgTurnover = parsedNums.reduce((a, b) => a + b, 0) / parsedNums.length;
      if (avgTurnover < 1000) {
        anchorMonthlyRevenue = Math.round((avgTurnover * 1000000) / 12);
      } else {
        anchorMonthlyRevenue = Math.round(avgTurnover / 12);
      }
    }
  }

  let businessAge = "3-5 years";
  if (eo.yearsInOperation !== undefined && eo.yearsInOperation !== "") {
    businessAge = `${eo.yearsInOperation} years in operation`;
  } else if (eo.registrationYear) {
    const years = Math.max(1, new Date().getFullYear() - Number(eo.registrationYear));
    businessAge = `${years} years (founded ${eo.registrationYear})`;
  }

  const operationStage = eo.operationStage || "Growth";

  let employeeCount = "5-20 team members";
  const perm = Number(om.permanentEmployees || 0);
  const cont = Number(om.contractEmployees || 0);
  if (perm > 0 || cont > 0) {
    employeeCount = `${perm + cont} staff (${perm} permanent${cont > 0 ? `, ${cont} contract` : ""})`;
  } else if (om.totalEmployees) {
    employeeCount = `${om.totalEmployees} employees`;
  } else if (eo.employeeCount || profileData.employeeCount) {
    employeeCount = eo.employeeCount || profileData.employeeCount;
  }

  let offerings = "";
  if (Array.isArray(ps.offerings) && ps.offerings.length > 0) {
    offerings = ps.offerings
      .map((o) => o?.name)
      .filter(Boolean)
      .slice(0, 3)
      .join(", ");
  } else if (ps.coreBusiness) {
    offerings = ps.coreBusiness;
  }

  const description = (eo.businessDescription || "").trim();

  let recommendedScenario = "healthy";
  const stageLower = operationStage.toLowerCase();
  const indLower = industry.toLowerCase();

  if (stageLower === "scaling" || stageLower === "startup") {
    recommendedScenario = "high_growth";
  } else if (stageLower === "turnaround") {
    recommendedScenario = "stressed";
  } else if (
    indLower.includes("agri") ||
    indLower.includes("touris") ||
    indLower.includes("hospitality") ||
    indLower.includes("retail")
  ) {
    recommendedScenario = "seasonal";
  }

  const isDerivedFromProfile = Boolean(
    eo.registeredName ||
      eo.tradingName ||
      (Array.isArray(eo.economicSectors) && eo.economicSectors.length > 0) ||
      eo.entitySize ||
      eo.businessDescription
  );

  return {
    companyName,
    tradingName,
    industry,
    entitySize,
    turnoverRange,
    businessAge,
    operationStage,
    employeeCount,
    offerings,
    description,
    anchorMonthlyRevenue: Math.max(20000, anchorMonthlyRevenue),
    recommendedScenario,
    isDerivedFromProfile,
  };
};

/**
 * Filters out calculated KPIs so the AI only generates primary input cells.
 * For non-financial modules (Operations, People, ESG, Commercial), all non-calculated KPIs are direct entries.
 */
export const getBaseEditableKpis = (kpiRows = [], moduleType = "financial") => {
  return kpiRows.filter(({ kpi }) => {
    if (!kpi || kpi.isPanel || kpi.panel) return false;
    if (kpi.calculated || kpi.isCalculated || kpi.computed) return false;

    if (moduleType === "people" || moduleType === "commercial") {
      return Boolean(kpi.field || kpi.custom);
    }

    if (moduleType === "financial") {
      const freq = kpi.frequency || "Monthly";
      if (!kpi.field && !kpi.custom && freq === "Monthly") return false;
      const name = (kpi.name || "").toLowerCase();
      const id = (kpi.id || "").toLowerCase();
      if (
        name.includes("gross profit") ||
        name.includes("ebitda") ||
        name.includes("operating profit") ||
        name.includes("net profit") ||
        name.includes("variance") ||
        id.includes("ebitda") ||
        id.includes("grossprofit")
      ) {
        return false;
      }
    }
    return true;
  });
};

/**
 * Builds the structured prompt for OpenAI (matches backend Cloud Function prompt).
 */
const buildLocalAiPrompt = ({
  moduleType = "financial",
  profileContext = {},
  tabName = "Profit & Costs",
  categoryName = "All Categories",
  activeSection = "monthly",
  kpiList = [],
  periodList = [],
  selectedScenario = { name: "Healthy & Steady Growth", description: "" },
  targetMonthlyRevenue = 250000,
}) => {
  const periodKeys = periodList.map((p) => p.key || p.label);
  const periodLabels = periodList.map((p) => `${p.key || p.label} (${p.label || p.key})`);

  const isOps = moduleType === "operations";
  const isPeople = moduleType === "people";
  const isEsg = moduleType === "esg";
  const isCommercial = moduleType === "commercial";

  const roleDesc = isOps
    ? "You are a senior COO and industrial operations analyst generating realistic operational KPI data (Supply Chain, Delivery, Safety) for an African SME."
    : isPeople
    ? "You are a senior Chief People Officer and HR analytics specialist generating realistic workforce, productivity, training, and retention KPI data for an African SME."
    : isEsg
    ? "You are a senior ESG and Environmental Sustainability specialist generating realistic environmental footprint and compliance KPI data for an African SME."
    : isCommercial
    ? "You are a senior Chief Revenue Officer (CRO) and B2B/B2C commercial growth strategist generating realistic sales pipeline, marketing ROI, and customer retention KPI data for an African SME."
    : "You are a senior financial analyst and management accountant generating realistic demo/test data for an African SME business.";

  const domainRules = isOps
    ? `OPERATIONS & COHERENCE RULES:
1. All figures must be contextually realistic for the company's industry, workforce size, and revenue scale.
2. Respect each KPI's "units" and "direction" ("higher" means higher actual vs budget is favourable; "lower" means lower actual vs budget is favourable, such as Defect Rate, Rework Rate, Lead Time Variance, Safety Incidents, Single Source Flags).
3. For percentage KPIs (units: "%"):
   - Availability, Utilization, On-time Delivery, Compliance Status, Certification Status should sit in realistic operational ranges (e.g. 75% to 100%).
   - Top 3 Supplier Spend typically sits between 35% and 85%.
   - Defect Rate and Rework Rate should be small realistic percentages (e.g. 0.2% to 4.5%).
4. For count KPIs (units: "#") such as Safety Incidents, Regulatory Gaps, Single Source Flags, Open Safety Actions, Audit Findings: return realistic non-negative whole integers (e.g. 0 to 8).
5. For "units" (Production Volume) and "R" (Unit Cost): calibrate Production Volume × Unit Cost so monthly output aligns plausibly with the company's Target Monthly Revenue Anchor.
6. "budget" values represent planned operational targets; "actual" values reflect operational reality following the chosen SCENARIO.
7. Return plain numbers only (up to 1-2 decimals for small rates like 0.8 or 2.3; whole integers for "#" counts and large numbers). No unit symbols or strings.
8. For every KPI in KPIS TO POPULATE, provide "budget" and "actual" arrays of exact length ${periodKeys.length} matching Period Keys.`
    : isPeople
    ? `PEOPLE & HR COHERENCE RULES:
1. Calibrate Head Count ("headCount") to the SME's Workforce / Headcount in the Business Profile (e.g. 8 to 35 employees for Small SMEs).
2. Calibrate "Revenue per Employee" (units: "R") to roughly (Target Monthly Revenue Anchor / Head Count) per month, and "Training Spend (R)" to ~1%–5% of monthly payroll.
3. For percentage KPIs (units: "%"):
   - "% Critical Functions Dependent on 1 Person": 5% to 45% (lower is better; benchmark ~20%).
   - "% Critical Roles with 2IC": 45% to 95% (higher is better; benchmark ~80%).
   - "Labour Cost % of Revenue": 20% to 48% (lower is better; benchmark ~35%).
   - "Training Spend (% of payroll)": 1% to 6% (higher is better; benchmark ~3%).
   - "Overall Turnover (% Annually)" and "Critical Role Turnover": 4% to 28% (lower is better).
   - "Contractor Dependence": 5% to 35% (lower is better).
4. If a KPI has "options" (such as "Training Focus" with allowed values 1=Technical, 2=Leadership, 3=Compliance), ONLY output valid numeric option codes (1, 2, or 3), rotating sensibly across months.
5. For "Workforce Movements" (net hires minus exits, units: "#"), return realistic small integers (e.g. -2 to +4).
6. Return plain numbers only (no %, R, or text labels). Provide "budget" and "actual" arrays of exact length ${periodKeys.length} matching Period Keys.`
    : isEsg
    ? `ESG & ENVIRONMENTAL COHERENCE RULES:
1. Scale energy, fuel, water, waste, and emissions figures realistically to the SME's sector (e.g. manufacturing/agri/logistics vs office/services) and Target Monthly Revenue Anchor:
   - "Electricity consumed" (kWh): e.g. 1,200 to 45,000 kWh/month depending on sector & scale.
   - "Fuel consumed" (Litres): e.g. 150 to 8,000 L/month.
   - "Water consumed" (m³): e.g. 25 to 1,500 m³/month.
   - "Total waste generated" (kg or tonnes): consistent unit scale (e.g. 120 to 4,500 kg/month) with "Hazardous waste generated" much smaller (e.g. 0 to 150 kg).
   - "Scope 1 emissions" & "Scope 2 emissions" (tCO₂e): realistic small-to-medium tonnage (e.g. 0.5 to 35 tCO₂e/month) coherent with fuel and electricity usage.
   - Intensity metrics ("Energy intensity", "Water intensity", "Emissions intensity"): realistic small numbers with up to 2 decimals (e.g. 0.15 to 12.5).
2. For percentage KPIs (units: "%"):
   - "Renewable electricity share", "Water reused or recycled", "Waste diverted from disposal": 5% to 75% (higher is better).
   - "Required permits valid", "Corrective actions completed on time": 80% to 100% (higher is better).
3. For count KPIs (units: "#") such as "Overdue environmental obligations", "Environmental non-compliances recorded", "Environmental incidents", "Overdue corrective actions": non-negative whole integers (e.g. 0 to 4; lower is better).
4. Return plain numbers only (no units or symbols). Provide "budget" and "actual" arrays of exact length ${periodKeys.length} matching Period Keys.`
    : isCommercial
    ? `COMMERCIAL, MARKETING & SALES COHERENCE RULES:
1. Calibrate currency KPIs (units: "R") to the SME's Target Monthly Revenue Anchor:
   - "Total Pipeline Value" ("totalPipelineValue"): typically 2.2x to 4.5x Target Monthly Revenue Anchor per month.
   - "Risk Adjusted Value" ("riskAdjustedValue"): MUST stay coherently lower than Total Pipeline Value (~40% to 68% of Total Pipeline Value).
   - "Total Marketing Spend" ("totalMarketingSpend", direction: "lower"): typically 4% to 14% of Target Monthly Revenue Anchor.
2. For percentage KPIs (units: "%") — pay close attention to KPIs that naturally exceed 100%:
   - "Pipeline Coverage" ("pipelineCoverage"): typically 130% to 320% (benchmark ~200%; higher is better).
   - "Overall Marketing ROI" ("overallROI") & "Campaign ROI" ("campaignROI"): typically 105% to 360% (benchmarks ~200% and ~150%; higher is better).
   - "Conversion Rate" ("conversionRate"): 12% to 45% (benchmark ~30%; higher is better).
   - "Repeat Customer Rate" ("repeatCustomerRate"): 25% to 68% (benchmark ~40%; higher is better).
   - "Net Retention" ("netRetention"): 15% to 55% (benchmark ~30%; higher is better).
3. For count & cycle-time KPIs:
   - "New Leads" ("newLeads", units: "#"): realistic positive whole integers (e.g. 15 to 180 leads/month depending on sector & scale).
   - "Sales Velocity" ("salesVelocity", units: "days", direction: "lower"): realistic sales cycle length in days (e.g. 14 to 75 days; lower is faster/better).
4. Return plain numbers only (no %, R, or text labels). Provide "budget" and "actual" arrays of exact length ${periodKeys.length} matching Period Keys.`
    : `ACCOUNTING & COHERENCE RULES:
1. All figures must be contextually realistic for the company's sector and scale.
2. Direct costs / Cost of Goods Sold (COGS) must remain reasonably lower than Sales/Revenue (e.g. standard 30% to 65% gross margins depending on industry).
3. Operating expenses (salaries, rent, utilities, marketing) must reflect reasonable operational proportions.
4. For percentage/ratio/days/headcount KPIs (check "units" and "name"), generate realistic values in those units (e.g. percentages between 0 and 100, days between 15 and 90, etc.), NOT currency figures.
5. "budget" values represent forward planned projections; "actual" values reflect operational reality (with realistic small variances of -15% to +10%).
6. Return plain numbers only (no currency symbols, no string formatting).
7. For every KPI in KPIS TO POPULATE, provide "budget" and "actual" arrays of length ${periodKeys.length} matching the exact order of Period Keys.`;

  return `
${roleDesc}

BUSINESS PROFILE (Derived from Universal Profile):
- Enterprise: ${profileContext.companyName || "Commercial SME"}${profileContext.tradingName ? ` (Trading as: "${profileContext.tradingName}")` : ""}
- Sector / Economic Industries: ${profileContext.industry || "General Commercial"}
- Entity Scale: ${profileContext.turnoverRange || "Small"} (Classification: ${profileContext.entitySize || "Small"})
- Operational Stage & Age: ${profileContext.operationStage || "Growth"} stage • ${profileContext.businessAge || "3-5 years"}
- Workforce / Headcount: ${profileContext.employeeCount || "5-20 team members"}
${profileContext.offerings ? `- Core Offerings & Services: ${profileContext.offerings}` : ""}
${profileContext.description ? `- Business Summary / Activity: ${profileContext.description}` : ""}
- Target Monthly Revenue Anchor: ZAR ${Number(targetMonthlyRevenue || 250000).toLocaleString()}

TARGET MODULE & SCOPE:
- Module Type: "${moduleType}"
- Section: "${tabName}"
- Category Scope: "${categoryName}"
- Frequency: ${activeSection}

SCENARIO: "${selectedScenario.name || "Healthy Growth"}"
${selectedScenario.description || ""}

KPIS TO POPULATE (${kpiList.length} KPIs — Do NOT omit any KPI):
${JSON.stringify(kpiList, null, 2)}

ORDERED TIME PERIODS (${periodKeys.length} periods in exact chronological order):
Period Keys: ${JSON.stringify(periodKeys)}
Period Labels: ${JSON.stringify(periodLabels)}

${domainRules}

RESPONSE FORMAT:
Return a valid JSON object matching this exact schema:
{
  "kpis": [
    {
      "kpiId": "exact_kpi_id_from_list",
      "budget": [${periodKeys.slice(0, 6).map((_, idx) => 95 + (idx % 3)).join(", ")}],
      "actual": [${periodKeys.slice(0, 6).map((_, idx) => 94 + (idx % 4)).join(", ")}]
    }
  ]
}
`.trim();
};

/**
 * Normalizes any JSON structure returned by OpenAI into flat { kpiId, which, periodKey, value } items.
 */
const normalizeAiResponseToUpdates = (parsed, periodList = []) => {
  const periodKeys = periodList.map((p) => p.key || p.label);
  const flatItems = [];
  if (!parsed) return flatItems;

  const pushEntry = (kpiId, which, periodKey, value) => {
    if (!kpiId || !periodKey || !which) return;
    const rawNum = Number(value);
    if (!Number.isFinite(rawNum)) return;
    const numVal = Math.abs(rawNum) >= 100 || Number.isInteger(rawNum) ? Math.round(rawNum) : Math.round(rawNum * 100) / 100;
    flatItems.push({
      kpiId: String(kpiId),
      which: String(which).toLowerCase() === "budget" ? "budget" : "actual",
      periodKey: String(periodKey),
      value: numVal,
    });
  };

  const expandSeries = (kpiId, which, series) => {
    if (Array.isArray(series)) {
      series.forEach((val, idx) => {
        const pk = periodKeys[idx];
        if (pk !== undefined) pushEntry(kpiId, which, pk, val);
      });
    } else if (series && typeof series === "object") {
      Object.entries(series).forEach(([pk, val]) => pushEntry(kpiId, which, pk, val));
    }
  };

  const processArray = (arr) => {
    arr.forEach((item) => {
      if (!item || typeof item !== "object") return;
      const kpiId = item.kpiId || item.id;
      if (!kpiId) return;
      if (item.periodKey !== undefined && item.which !== undefined && item.value !== undefined) {
        pushEntry(kpiId, item.which, item.periodKey, item.value);
        return;
      }
      if (item.budget !== undefined) expandSeries(kpiId, "budget", item.budget);
      if (item.actual !== undefined) expandSeries(kpiId, "actual", item.actual);
    });
  };

  if (Array.isArray(parsed)) {
    processArray(parsed);
    return flatItems;
  }

  if (typeof parsed === "object") {
    const candidateArray =
      parsed.kpis ||
      parsed.updates ||
      parsed.items ||
      parsed.data ||
      parsed.results ||
      Object.values(parsed).find((v) => Array.isArray(v));

    if (Array.isArray(candidateArray)) {
      processArray(candidateArray);
      return flatItems;
    }

    Object.entries(parsed).forEach(([kpiId, val]) => {
      if (val && typeof val === "object") {
        if (val.budget !== undefined) expandSeries(kpiId, "budget", val.budget);
        if (val.actual !== undefined) expandSeries(kpiId, "actual", val.actual);
      }
    });
  }

  return flatItems;
};

/**
 * Guarantees 100% of requested periods for every requested KPI have both budget and actual values.
 */
const ensureFullPeriodCoverage = (flatItems = [], kpiList = [], periodList = []) => {
  const periodKeys = periodList.map((p) => String(p.key || p.label)).filter(Boolean);
  if (!periodKeys.length || !kpiList.length) return flatItems;

  const byKpiAndWhich = new Map();
  flatItems.forEach((item) => {
    if (!item || !item.kpiId || !item.periodKey || !item.which) return;
    const w = String(item.which).toLowerCase() === "budget" ? "budget" : "actual";
    const mapKey = `${item.kpiId}|${w}`;
    if (!byKpiAndWhich.has(mapKey)) byKpiAndWhich.set(mapKey, new Map());
    const rawNum = Number(item.value) || 0;
    const cleanNum = Math.abs(rawNum) >= 100 || Number.isInteger(rawNum) ? Math.round(rawNum) : Math.round(rawNum * 100) / 100;
    byKpiAndWhich.get(mapKey).set(String(item.periodKey), cleanNum);
  });

  const completeItems = [];
  kpiList.forEach((kpi) => {
    const kpiId = String(kpi.id || kpi.kpiId || "");
    if (!kpiId) return;

    ["budget", "actual"].forEach((which) => {
      const seriesMap = byKpiAndWhich.get(`${kpiId}|${which}`) || new Map();
      const knownValues = Array.from(seriesMap.values()).filter((v) => Number.isFinite(v));
      const fallbackBase = knownValues.length > 0 ? knownValues[knownValues.length - 1] : 10;

      let lastVal = knownValues.length > 0 ? knownValues[0] : fallbackBase;
      periodKeys.forEach((pk, idx) => {
        if (seriesMap.has(pk)) {
          lastVal = seriesMap.get(pk);
          completeItems.push({ kpiId, which, periodKey: pk, value: lastVal });
        } else {
          const wave = 1 + (((idx % 7) - 3) * 0.015);
          const rawFilled = Math.max(0, lastVal * wave);
          const filledVal = formatGeneratedNumber(rawFilled, kpi) ?? 0;
          lastVal = filledVal;
          completeItems.push({ kpiId, which, periodKey: pk, value: filledVal });
        }
      });
    });
  });

  return completeItems;
};

/**
 * Local direct OpenAI call (used when LOCAL_OPENAI_API_KEY is set on localhost).
 */
const runLocalOpenAiBatch = async ({
  apiKey,
  moduleType,
  profileContext,
  tabName,
  categoryName,
  activeSection,
  kpiList,
  periodList,
  selectedScenario,
  targetMonthlyRevenue,
}) => {
  const prompt = buildLocalAiPrompt({
    moduleType,
    profileContext,
    tabName,
    categoryName,
    activeSection,
    kpiList,
    periodList,
    selectedScenario,
    targetMonthlyRevenue,
  });

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a strict SME KPI demo data generator. Return valid JSON only matching the requested schema. No markdown formatting, no commentary.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.4,
      max_tokens: 16000,
      response_format: { type: "json_object" },
    }),
  });

  if (!response.ok) {
    let errorMsg = `OpenAI API HTTP ${response.status}`;
    try {
      const errJson = await response.json();
      errorMsg = errJson?.error?.message || errorMsg;
    } catch (_) {}
    throw new Error(errorMsg);
  }

  const responseJson = await response.json();
  const rawText = responseJson?.choices?.[0]?.message?.content?.trim() || "";
  if (!rawText) throw new Error("Empty response received from OpenAI.");

  const cleanJsonText = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const parsed = JSON.parse(cleanJsonText);
  const normalized = normalizeAiResponseToUpdates(parsed, periodList);
  return ensureFullPeriodCoverage(normalized, kpiList, periodList);
};

/**
 * Executes a single-frequency batch via Local API Key (if configured) or Firebase Cloud Function.
 */
const runSingleFrequencyBatch = async ({
  moduleType,
  profileContext,
  tabName,
  categoryName,
  activeSection,
  kpiList,
  periodList,
  selectedScenario,
  targetMonthlyRevenue,
}) => {
  const localKey = resolveOpenAiKey();

  if (localKey) {
    return await runLocalOpenAiBatch({
      apiKey: localKey,
      moduleType,
      profileContext,
      tabName,
      categoryName,
      activeSection,
      kpiList,
      periodList,
      selectedScenario,
      targetMonthlyRevenue,
    });
  }

  const callGenerateAiData = httpsCallable(functions, "generateGrowthSuiteAiData");
  const callResult = await callGenerateAiData({
    moduleType,
    profileContext,
    tabName,
    categoryName,
    activeSection,
    kpiList,
    periodList,
    selectedScenario,
    targetMonthlyRevenue,
  });

  const responseData = callResult?.data || {};
  const rawUpdates = Array.isArray(responseData.updates) ? responseData.updates : [];
  return ensureFullPeriodCoverage(rawUpdates, kpiList, periodList);
};

/**
 * Main AI Data Generation Function.
 * Automatically groups KPIs by their capture frequency (Quarterly / Monthly / Weekly / Daily)
 * and populates all entries across the selected date range in a single click.
 */
export const generateRealisticKpiData = async ({
  moduleType = "financial",
  profileData,
  tabName = "Profit & Costs",
  categoryName = "All Categories",
  activeSection = "monthly",
  activeKpiRows = [],
  periods = [],
  dateRange = null, // { from: "YYYY-MM-DD", to: "YYYY-MM-DD" }
  scenarioId = "healthy",
  customMonthlyRevenue = null,
}) => {
  const baseRows = getBaseEditableKpis(activeKpiRows, moduleType);
  if (!baseRows.length) {
    throw new Error("No editable input KPIs found in this section to generate data for.");
  }

  const modConfig = getModuleConfig(moduleType);
  const scenarioList = modConfig.scenarios || SCENARIOS;
  const profileContext = extractProfileContext(profileData);
  const selectedScenario = scenarioList.find((s) => s.id === scenarioId) || scenarioList[0];
  const targetMonthlyRevenue = customMonthlyRevenue || profileContext.anchorMonthlyRevenue;

  // Group KPIs by their frequency ("quarterly", "monthly", "weekly", "daily")
  const rowsByFreq = { quarterly: [], monthly: [], weekly: [], daily: [] };
  baseRows.forEach((row) => {
    const freq = String(row.kpi.frequency || "Monthly").toLowerCase();
    if (freq === "quarterly") rowsByFreq.quarterly.push(row);
    else if (freq === "daily") rowsByFreq.daily.push(row);
    else if (freq === "weekly") rowsByFreq.weekly.push(row);
    else rowsByFreq.monthly.push(row);
  });

  const rangePeriodsByFreq =
    dateRange?.from && dateRange?.to
      ? buildPeriodsByFrequency(dateRange.from, dateRange.to)
      : null;

  const kpiMap = new Map();
  baseRows.forEach((row) => kpiMap.set(row.kpi.id, row.kpi));

  const batchPromises = Object.entries(rowsByFreq).map(async ([freqKey, groupRows]) => {
    if (!groupRows.length) return [];

    const freqPeriods =
      rangePeriodsByFreq && rangePeriodsByFreq[freqKey]?.length
        ? rangePeriodsByFreq[freqKey]
        : periods;

    if (!freqPeriods.length) return [];

    const kpiList = groupRows.map(({ kpi, category, subCategory }) => ({
      id: kpi.id,
      name: kpi.name,
      category: category || subCategory || "General",
      units: kpi.units || "currency",
      direction: kpi.direction || "higher",
      frequency: kpi.frequency || "Monthly",
      ...(kpi.benchmark !== undefined && kpi.benchmark !== null ? { benchmark: kpi.benchmark } : {}),
      ...(Array.isArray(kpi.options) && kpi.options.length
        ? { options: kpi.options.map((o) => `${o.value}=${o.label}`).join(", ") }
        : {}),
      ...(kpi.meaning ? { meaning: String(kpi.meaning).slice(0, 140) } : {}),
    }));

    const periodList = freqPeriods.map((p) => ({
      key: p.key || p.label,
      label: p.label || p.key,
    }));

    return await runSingleFrequencyBatch({
      moduleType,
      profileContext,
      tabName,
      categoryName,
      activeSection: freqKey,
      kpiList,
      periodList,
      selectedScenario,
      targetMonthlyRevenue,
    });
  });

  const batchResults = await Promise.all(batchPromises);
  const combinedRawUpdates = batchResults.flat();

  const validUpdates = [];
  combinedRawUpdates.forEach((item) => {
    if (!item || !item.kpiId || !item.periodKey || !item.which) return;
    const kpi = kpiMap.get(item.kpiId);
    if (!kpi) return;

    const which = String(item.which).toLowerCase() === "budget" ? "budget" : "actual";

    // Skip read-only benchmark budgets (e.g. KPIs that have kpi.field.a but no kpi.field.b)
    if (
      (moduleType === "people" || moduleType === "commercial") &&
      which === "budget" &&
      !kpi.custom &&
      kpi.field &&
      !kpi.field.b
    ) {
      return;
    }

    const numVal = formatGeneratedNumber(item.value, kpi);
    if (numVal === null || !Number.isFinite(numVal)) return;

    validUpdates.push({
      kpi,
      which,
      periodKey: item.periodKey,
      value: numVal,
      raw: String(numVal),
    });
  });

  return {
    success: true,
    scenario: selectedScenario,
    profileContext,
    targetMonthlyRevenue,
    updates: validUpdates,
    rawCount: combinedRawUpdates.length,
    validCount: validUpdates.length,
    usedLocalKey: Boolean(resolveOpenAiKey()),
  };
};

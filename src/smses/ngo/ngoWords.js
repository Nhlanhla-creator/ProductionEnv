/* ════════════════════════════════════════════════════════════════════════════
   NGO words for the Growth Suite's Commercial Performance (agreed 22 Dec 2026).
   For NGOs the area is about income and fundraising, not sales: funders instead of
   customers, income instead of revenue, a fundraising pipeline instead of a sales one.
   Display only: stored data, ids and formulas don't change. SMEs never pass through here.
   ════════════════════════════════════════════════════════════════════════ */

// Whole labels, matched exactly.
const PHRASES = {
  "Commercial Performance": "Income and Fundraising",
  "Marketing & Sales Performance Summary": "Income and Fundraising Summary",
  "Marketing & Sales Overview": "Income and Fundraising Overview",
  "Revenue Concentration": "Income Concentration",
  "Demand Sustainability": "Funding Sustainability",
  "Pipeline Visibility": "Fundraising Pipeline",
  "Pipeline Sufficiency": "Fundraising Pipeline",
  "Total Pipeline Value": "Total Funding Sought",
  "Risk Adjusted Value": "Likely Funding (weighted)",
  "Pipeline Coverage": "Funding Coverage",
  "New Leads": "New Funding Prospects",
  "Conversion Rate": "Success Rate",
  "Sales Velocity": "Days to a Funding Decision",
  "Total Marketing Spend": "Total Fundraising Spend",
  "Overall ROI": "Fundraising Return",
  "Repeat Customer Rate": "Repeat Funder Rate",
  "Net Retention": "Funder Retention",
  "Campaign ROI": "Campaign Return",
  "Top 3 Concentration": "Top 3 Income Sources",
  "Top 3 Channels": "Top 3 Income Channels",
  "Top 3 Customers": "Top 3 Funders",
  "Top 3 Segments": "Top 3 Funder Types",
  "Channel Performance": "Income Channel Performance",
  "Concentration Risk Analysis": "Income Concentration Risk",
  "Campaign Performance": "Fundraising Campaigns",
  "Tier Category": "Funder Tier",
  "Account Website": "Funder Website",
  "Rev potential": "Amount Sought",
  "Target Category": "Funder Category",
  "Next CTA": "Next Step",
  "Customer": "Funder",
  "Segment": "Funder type",
  "Channel": "Income channel",
  "Campaign": "Campaign",
  "Revenue": "Income",
  "Marketing Spend": "Fundraising Spend",
  "Spend": "Fundraising Spend",
  "Total Spend": "Total Fundraising Spend",
  "Net Profit": "Net Income",
  "% of Revenue": "% of Income",
  "Total Revenue": "Total Income",
  "ROI %": "Return %",
  "Avg ROI": "Avg Return",
}

/** The NGO word for a label; anything without one comes back unchanged. */
export function ngoWord(text) {
  if (typeof text !== "string") return text
  return Object.prototype.hasOwnProperty.call(PHRASES, text) ? PHRASES[text] : text
}

// What each measure means for an NGO, by the measure's id (the formula and data stay the same).
const MEANINGS = {
  totalPipelineValue: "The total value of the grants, donations and contracts you are pursuing.",
  riskAdjustedValue: "The funding you are pursuing, weighted by how likely each one is to say yes.",
  pipelineCoverage: "Likely funding compared with the income you need this year.",
  newLeads: "New funders or funding calls added to your pipeline in the period.",
  conversionRate: "The share of applications and asks that were funded.",
  salesVelocity: "The average number of days from first approach to a funding decision.",
  totalMarketingSpend: "What you spent on fundraising and donor communications across all channels.",
  overallROI: "The income raised for every rand spent on fundraising.",
  repeatCustomerRate: "The share of funders who funded you again.",
  netRetention: "Funders who stayed, less those who stopped funding you.",
  campaignROI: "The income a fundraising campaign raised for what it cost.",
}

/** A measure (KPI) in NGO words: its name and meaning change; id, units and formula don't. */
export function ngoKpi(kpi) {
  if (!kpi) return kpi
  return { ...kpi, name: ngoWord(kpi.name), meaning: MEANINGS[kpi.id] || kpi.meaning }
}

// Choices in the fundraising pipeline that make sense for an NGO.
export const NGO_FIELD_OPTIONS = {
  tier: ["Anchor funder", "Multi-year funder", "Project funder", "New prospect"],
  targetCategory: ["Foundation or trust", "Corporate CSI", "Government or SETA", "Development agency", "Individual donors"],
  channel: ["Grant application", "Corporate CSI", "Individual giving", "Events", "Earned income", "Government"],
}

/** A pipeline field in NGO words, with NGO choices where they differ. */
export function ngoField(field) {
  if (!field) return field
  return { ...field, label: ngoWord(field.label), options: NGO_FIELD_OPTIONS[field.id] || field.options }
}

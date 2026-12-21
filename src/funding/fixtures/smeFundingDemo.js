/**
 * Sample data for the Funding redesign prototype (SME side). Funder names are invented; none is a real
 * organisation. Used until the funding endpoints exist (see services/apiClient.js and the open items doc).
 */
const day = 24 * 60 * 60 * 1000
const inDays = (n) => new Date(Date.now() + n * day).toISOString().slice(0, 10)

/** OceanBlue Mine's pillar scores and stage, as the BIG Score page would show them (methodology keys). */
export const demoScores = {
  stage: "growth",
  gateCap: 100,
  scores: { compliance: 86, legitimacy: 82, governanceLeadership: 64, operational: 71, capitalAppeal: 58 },
}

/** Matches as the matching engine returns them. Fit and eligibility come from the engine, never from this page. */
export const demoMatches = [
  {
    opportunityId: "OPP-KTF-01", requestId: "FR-DEMO-001", funder: "Kestrel Trade Finance", opportunity: "Purchase order finance for mining suppliers",
    instrument: "po_finance", ticketMin: 250000, ticketMax: 5000000, deadline: null, rolling: true,
    fit: "high", fitScore: 88, fitReasons: ["Your request is purchase order finance", "R1.5m is inside their range", "They fund mining suppliers"],
    eligibility: "eligible", keyCriteria: "Signed PO from a creditworthy buyer", mandatoryTasks: 3,
    weights: { compliance: 45, legitimacy: 5, governanceLeadership: 5, operational: 15, capitalAppeal: 30 },
    rationale: "We lend against a confirmed order. We look first at whether the organisation is compliant and can carry the finance; leadership and track record matter less because the buyer's payment is the main security.",
  },
  {
    opportunityId: "OPP-IEF-02", requestId: "FR-DEMO-001", funder: "Ilanga Enterprise Fund", opportunity: "Enterprise development grant, 2027 intake",
    instrument: "grant_incentive", ticketMin: 100000, ticketMax: 1000000, deadline: inDays(26),
    fit: "medium", fitScore: 71, fitReasons: ["Mining sector is in scope", "Grant covers equipment"],
    eligibility: "provisional", keyCriteria: "At least 51% black-owned; under R50m turnover", mandatoryTasks: 2,
    weights: { compliance: 30, legitimacy: 30, governanceLeadership: 15, operational: 15, capitalAppeal: 10 },
    rationale: "Grant money must reach legitimate, compliant SMEs/NGOs. Repayment capacity matters less.",
  },
  {
    opportunityId: "OPP-KAF-03", requestId: "FR-DEMO-001", funder: "Karoo Asset Finance", opportunity: "Yellow fleet asset finance",
    instrument: "asset_lease_vendor", ticketMin: 500000, ticketMax: 30000000, deadline: null, rolling: true,
    fit: "medium", fitScore: 66, fitReasons: ["They finance yellow fleet", "Contract-backed deals preferred"],
    eligibility: "eligible", keyCriteria: "Two years trading; 10% deposit", mandatoryTasks: 4,
    weights: { compliance: 20, legitimacy: 10, governanceLeadership: 10, operational: 35, capitalAppeal: 25 },
    rationale: "The asset is our security, so we need to see that you run and maintain equipment well.",
  },
  {
    opportunityId: "OPP-UGE-04", requestId: "FR-DEMO-001", funder: "Umthombo Growth Equity", opportunity: "Growth equity for industrial SMEs",
    instrument: "equity_round", ticketMin: 2000000, ticketMax: 15000000, deadline: inDays(74),
    fit: "low", fitScore: 52, fitReasons: ["They invest in industrial services", "Your request is debt, not equity"],
    eligibility: "provisional", keyCriteria: "Founders willing to sell a minority stake", mandatoryTasks: 6,
    weights: { compliance: 10, legitimacy: 10, governanceLeadership: 35, operational: 15, capitalAppeal: 30 },
    rationale: "We back management teams. Leadership and the growth case carry most of our decision.",
  },
  {
    opportunityId: "OPP-SDF-05", requestId: "FR-DEMO-001", funder: "Sable Development Finance", opportunity: "Contractor working capital",
    instrument: "contract_project_finance", ticketMin: 300000, ticketMax: 8000000, deadline: inDays(9),
    fit: "high", fitScore: 81, fitReasons: ["Contract finance for mining contractors", "Amount in range"],
    eligibility: "eligible", keyCriteria: "Executed contract with payment milestones", mandatoryTasks: 3,
    weights: null, // uses BIG's weights
    rationale: "",
  },
  {
    opportunityId: "OPP-OLD-06", requestId: "FR-DEMO-001", funder: "Highveld SME Fund", opportunity: "Township enterprise grant 2026",
    instrument: "grant_incentive", ticketMin: 50000, ticketMax: 750000, deadline: inDays(-14),
    fit: "medium", fitScore: 60, fitReasons: [], eligibility: "provisional", keyCriteria: "", mandatoryTasks: 2, weights: null, rationale: "",
  },
]

/** Funding requests as the list shows them. */
export const demoRequests = [
  { requestId: "FR-DEMO-001", status: "submitted", purpose: "working_capital", instrumentId: "po_finance", requestedAmount: 1500000, currency: "ZAR", submittedAt: inDays(-6), updatedAt: inDays(-1), currentStep: 3, completedSteps: { need: true, route: true, readiness: true, review: true } },
  { requestId: "FR-DEMO-002", status: "draft", purpose: "asset_acquisition", instrumentId: "asset_lease_vendor", requestedAmount: 4200000, currency: "ZAR", submittedAt: null, updatedAt: inDays(-3), currentStep: 1, completedSteps: { need: true } },
]

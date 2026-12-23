/* ════════════════════════════════════════════════════════════════════════════
   Improve Your BIG Score for NGOs (QA NGO-03, 23 Dec 2026): what each donor-readiness gap needs.

   The gaps are the donor-readiness score's own next steps (ngoScore.js), so the page and the
   score never disagree. For each gap: the free official route, the BIG service that helps
   (catalogue items at their agreed prices, including the NGO-only services agreed 23 Dec 2026),
   and where the evidence goes.
   ════════════════════════════════════════════════════════════════════════ */

const DOCS = "/my-documents"
const section = (id) => `/profile?section=${id}`
const DSD = ["the DSD NPO portal", "https://www.npo.gov.za"]
const SARS = ["SARS eFiling", "https://www.sarsefiling.co.za"]
const ADVISOR = ["an advisor", "/requests/advisors"]

// Gap label (as in ngoScore.js) → { free route, BIG service SKU, what to do }.
export const NGO_GAP_ROUTES = {
  "NPO Registration Certificate": { diy: DSD, sku: "NGO-NPO", line: "Register with the Department of Social Development online. Registration is free." },
  "SARS PBO Approval Letter": { diy: SARS, sku: "NGO-PBO", line: "Apply to the SARS Tax Exemption Unit on form EI1. SARS charges nothing." },
  "SARS Section 18A Approval Letter": { diy: SARS, sku: "NGO-PBO", line: "Ask for section 18A approval on the same EI1 form, so donors can claim their gifts against tax." },
  "Annual NPO Report to DSD": { diy: DSD, sku: "NGO-DSD", line: "File your narrative and financial report with DSD within nine months of your year end." },
  "Tax Clearance Certificate": { diy: SARS, sku: "CMP-SARS", line: "Request your tax compliance status PIN for free on eFiling." },
  "Bank Details Confirmation Letter": { diy: ["your bank", null], line: "Ask your bank for a confirmation letter on its letterhead, then upload it." },
  "Governing body of 3 or more": { diy: ["your profile", section("ownershipManagement")], profile: true, line: "Name at least three trustees or board members in your profile." },
  "Constitution / MOI / Trust Deed": { diy: ["My Documents", DOCS], sku: "NGO-NPO", tier: "Standard", line: "Upload your signed founding document. BIG can draft one as part of NPO registration." },
  "Certified IDs of Trustees / Board Members": { diy: ["My Documents", DOCS], line: "Upload a certified ID for each trustee. Only you and BIG can open them." },
  "Board Minutes and Resolutions": { diy: ["My Documents", DOCS], sku: "GOV-BOARD-START", line: "Upload the minutes of your latest governing body meeting." },
  "Conflict of Interest Policy": { diy: ["My Documents", DOCS], sku: "GOV-POL-COI", line: "Adopt a conflict of interest policy at a board meeting, then upload it." },
  "Financial Management Policy": { diy: ["My Documents", DOCS], sku: "NGO-POL-FIN", line: "Adopt a policy on how money is approved, spent and recorded, then upload it." },
  "Beneficiary Safeguarding & Protection Policy": { diy: ["My Documents", DOCS], sku: "NGO-POL-SAFE", line: "Funders working with children or vulnerable people ask for this first." },
  "Financial Statements": { diy: ADVISOR, line: "Upload your latest annual financial statements. An accountant can prepare or review them." },
  "Annual Budget": { diy: ADVISOR, line: "Upload this year's budget, approved by your governing body." },
  "Management Accounts": { diy: ADVISOR, line: "Upload your latest monthly or quarterly income and spending report." },
  "Income from more than one source": { diy: ["your profile", section("financialOverview")], profile: true, line: "Record your income by source. Funders worry when one source pays for most of the work." },
  "Three months or more of reserves": { diy: ["your profile", section("financialOverview")], profile: true, line: "Add your unrestricted cash and monthly spend, so funders can see how long you can run." },
  "Annual / Impact Report": { diy: ["My Documents", DOCS], line: "Upload your latest annual or impact report." },
  "M&E Framework / Theory of Change": { diy: ["My Documents", DOCS], sku: "NGO-ME", tier: "Template", line: "Show how you measure results: what you track, and how it shows change." },
  "Programmes with their beneficiaries": { diy: ["your profile", section("productsServices")], profile: true, line: "List your programmes and who each one serves." },
  Website: { diy: ["your profile", section("contactDetails")], sku: "LEG-WEB", tier: "Template", profile: true, line: "Add your website address if you have one." },
  "Organisational Strategy / Funding Presentation": { diy: ["My Documents", DOCS], line: "Upload your strategy or the presentation you share with funders." },
  "Funder / Partner References": { diy: ["My Documents", DOCS], line: "Ask a current or past funder for a reference on their letterhead." },
  "Support Letters / Endorsements": { diy: ["My Documents", DOCS], line: "Ask a partner, municipality or community leader for a letter of support." },
  "Current or past funders listed": { diy: ["your profile", section("financialOverview")], profile: true, line: "List the funders who have supported you." },
}

// Catalogue services that fit an NGO, by tab. Prices come from catalogue.js unchanged.
export const NGO_SERVICE_TABS = [
  { id: "compliance", label: "Compliance", line: "NPO registration, PBO and 18A approval, the DSD annual report, tax clearance and data protection.", groups: [["NGO registration", ["NGO-NPO", "NGO-PBO", "NGO-DSD"]], ["Tax", ["CMP-SARS"]], ["Data", ["CMP-POPIA"]]], bundles: ["BND-NGO-REG"] },
  { id: "governance", label: "Governance", line: "Policies, board documents and how you measure results, as editable templates.", groups: [["Board", ["GOV-BOARD-ADV", "GOV-BOARD-START"]], ["Policies", ["GOV-POL-COI", "NGO-POL-FIN", "NGO-POL-SAFE", "GOV-POL-PRIV", "GOV-POL-CODE", "GOV-POL-EXP"]], ["Measuring results", ["NGO-ME"]]], bundles: ["BND-NGO-POL"] },
  { id: "legitimacy", label: "Legitimacy", line: "How easy you are to find and check: your domain, brand, website and profiles.", groups: [["Digital foundation", ["LEG-DOM", "LEG-HOST", "LEG-MAIL"]], ["Brand", ["LEG-LOGO", "LEG-BROCH"]], ["Website and social", ["LEG-WEB", "LEG-LI"]]], bundles: ["BND-DF"] },
]

export const NGO_DISCLAIMERS = [
  "Buying a service does not change your BIG Score. Your score moves when the evidence is in your profile and checked.",
  "BIG prepares documents and helps with filings. BIG files only after you approve the final application or report. BIG is not a law firm or an audit firm, unless a service says so.",
  "Templates and policies are best-practice starting points, not legal advice. Check them with your own attorney before you rely on them.",
  "No service guarantees a grant, a donation, NPO, PBO or 18A approval, a tax outcome or acceptance by any authority or funder.",
  "Government and third-party fees (SARS, DSD, printing, domain registries) are not part of BIG's price.",
  "Delivery times start once payment and all your documents and content are in. Delays at SARS, DSD or other third parties are outside BIG's control.",
]

/** The NGO's gaps, in the score's own order, with what to do for each. */
export function ngoGaps(result) {
  if (!result) return []
  return result.nextSteps.map((s) => ({ ...s, route: NGO_GAP_ROUTES[s.label] || { diy: ["My Documents", DOCS], line: s.hint || "" } }))
}

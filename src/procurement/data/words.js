/**
 * Plain words for BIG Prism (final QA, PRI-09). Records keep the values they were saved with, so nothing already
 * saved changes; screens show those values through `say`. Dates read "27 Dec 2026" everywhere, through `day`.
 */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/** "2026-12-27", a full timestamp or a Date as "27 Dec 2026". Anything that isn't a date comes back as `none`. */
export function day(value, none = "Not set") {
  // A date with no time is that day everywhere: reading it as a moment could show the day before
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? "").trim())
  if (plain) return MONTHS[+plain[2] - 1] ? `${+plain[3]} ${MONTHS[+plain[2] - 1]} ${plain[1]}` : none
  if (value === null || value === undefined || value === "") return none
  const d = typeof value.toDate === "function" ? value.toDate() : new Date(value)
  return Number.isNaN(d.getTime()) ? none : `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

/** As `day`, with the time: "27 Dec 2026, 14:05". */
export function dayAndTime(value, none = "Not set") {
  const date = day(value, "")
  if (!date) return none
  const d = typeof value.toDate === "function" ? value.toDate() : new Date(value)
  return `${date}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

const WORDS = {
  // How far a supplier is
  Matched: "Matched",
  Tendered: "Tender sent in",
  "Portal Submission": "Registering with us",
  "Buyer Registration": "Being added",
  Awarded: "Contract awarded",
  "No Progression": "Stopped",
  // Why it stopped
  "Failed Technical / Quality Gate": "Didn't meet our technical or quality needs",
  "Commercial / Pricing Disparity": "Price didn't work",
  "Insufficient Capacity for SLA": "Not enough capacity",
  "Statutory Compliance Invalidation": "A legal document was missing or expired",
  "Supplier Withdrew Interest": "Supplier pulled out",
  "Procurement Re-scoped or Cancelled": "We changed or cancelled the work",
  // What to work on
  "Capital (Cash flow, working capital, credit lines)": "Money (cash flow, funding, credit)",
  "Capacity (Equipment, facilities, staff shifts, scale)": "Capacity (equipment, premises, staff)",
  "Capability (Technical certifications, ISO, skills)": "Skills (certificates, ISO, training)",
  "Compliance (Licensing, Tax pin, COIDA, CIPC, B-BBEE)": "Documents (licences, tax, COIDA, CIPC, B-BBEE)",
  "Commercial (Pricing structure, contract delivery, SLA)": "Pricing and contracts",
  "Lack of accredited ISO 45001 / ISO 9001 certification": "No ISO 45001 or ISO 9001 certificate",
  "Working capital shortfall for Purchase Order fulfillment": "Not enough cash to deliver an order",
  "Machinery & tooling capacity bottleneck (turnaround > 10 days)": "Too little equipment (takes more than 10 days)",
  "Statutory environmental / waste transit licensing missing": "No environmental or waste licence",
  "SHEQ file non-compliant with mine safety gates": "Safety file doesn't meet site rules",
  "Financial management, audit readiness & cash flow forecasting": "Financial records and cash flow planning",
  "Cybersecurity standard non-compliance (ISO 27001 / SOC2)": "Doesn't meet cybersecurity standards",
  "Incubation Diagnostic & Gap Closure Plan": "First review and support plan",
  "Incubation & Diagnostic Audit": "First review",
  // How support is paid for
  "Enterprise Development (ED) Grant": "Enterprise development grant",
  "Supplier Development (SD) Contribution": "Supplier development contribution",
  "Revolving PO Working Capital Facility": "Loan to deliver orders",
  "Sponsor Subsidized Incubation Voucher": "Support paid for by a sponsor",
  "Shared Co-Investment": "Shared cost",
  "Zero-Cost Technical Mentorship": "Free mentoring",
  // Requests for information
  Open: "Waiting for a reply",
  Submitted: "Reply received",
  "Under Review": "Being checked",
  Resolved: "Done",
  "Document Clarification": "Question about a document",
  "Capacity & Shift Verification": "Capacity and staff",
  "Capacity Verification": "Capacity and staff",
  "B-BBEE Audit": "B-BBEE details",
  "Technical Scope Inquiry": "Technical question",
  "Pricing & Rate Card Confirmation": "Prices",
  "B-BBEE Scorecard Audit": "B-BBEE details",
  "Safety & SHEQ Site Clearance": "Health and safety",
  "Banking Details Verification": "Bank details",
  // Decisions
  Conditional: "Approved with conditions",
  Rejected: "Not approved",
  "Tender Readiness Gate (Commercial / SLA)": "Ready to tender",
  "SHEQ & Statutory Compliance Gate (COIDA / Safety / Tax)": "Safety and legal documents",
  "Technical Capability & Capacity Gate (Equipment / Staff)": "Skills, equipment and staff",
  "Vendor Master Onboarding Gate (Banking / ERP Approval)": "Adding them as a supplier (bank details)",
  "ESD Incubation Stage Gate (5C Development)": "Supplier development",
  "Failed Technical / Quality Minimum Standards": "Didn't meet our technical or quality needs",
  "Commercial / Pricing Structure Disparity": "Price didn't work",
  "Critical SHEQ / Safety File Non-compliance": "Safety file doesn't meet our rules",
  "Statutory Invalidation (SARS / COIDA / CIPC)": "A SARS, COIDA or CIPC document was missing or expired",
  "Capacity Bottleneck for Target SLA": "Not enough capacity",
  "Adverse Supplier Risk / Governance Finding": "Too much risk",
  // Registering on the corporate's own page
  "Invited to External Portal": "Invited to register",
  "Pending Supplier Submission": "Waiting for the supplier",
  "Submitted to External Portal": "Supplier has registered",
  "Under Buyer Vendor Master Review": "We're checking it",
  "Approved - Vendor Code Active": "Approved as our supplier",
  "Registration Rejected / On Hold": "Not approved or on hold",
  // Report types
  "Stage Gate Decision": "Decision",
  "RFI Clarification": "Request",
  "ERP Portal Handoff": "Registration",
  "ESD Development": "Supplier development",
  // Programme types
  ED: "Enterprise development",
  SD: "Supplier development",
  ESD: "Enterprise and supplier development",
}

/** The plain words for a saved value. People's own words come back as they typed them. */
export const say = (value) => (Object.prototype.hasOwnProperty.call(WORDS, value) ? WORDS[value] : value)

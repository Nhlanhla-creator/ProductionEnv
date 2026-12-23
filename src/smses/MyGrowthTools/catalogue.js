/* ════════════════════════════════════════════════════════════════════════════
   Improve Your BIG Score: service catalogue (v1.1 price lists, agreed 14 Dec 2026)

   Sources: BIG_pricing_catalogue_v1_1.csv and BIG_governance_catalogue_v1.1.csv.
   Prices are in rand EXCLUDING VAT. Shown with the VAT-inclusive price beside them.

   Every item has a stable SKU. Orders (and later the gap journey) carry the SKU,
   so never rename or reuse a SKU; add a new one instead.
   Third-party and government fees are never part of BIG's price.
   ════════════════════════════════════════════════════════════════════════ */

export const VAT_RATE = 0.15
export const withVat = (excl) => Math.round(excl * (1 + VAT_RATE) * 100) / 100
export const rands = (n) => {
  const v = Math.round(n * 100) / 100
  const [whole, cents] = v.toFixed(2).split(".")
  return `R${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${cents === "00" ? "" : `.${cents}`}`
}

const CIPC_FEE = "CIPC fee billed at cost (R100 to R3,000 by turnover and entity type; late fees higher)."
const SARS_FEE = "SARS penalties or interest, if any, are your cost."
const BEE_FEE = "Accredited-agency QSE verification (R5,000 to R20,000) is a separate third-party cost."
const LABOUR_FEE = "UIF and COIDA assessments are paid by you."
const PRINT = "Printing not included."
const NGO_FEE = "Government fees: none. DSD and SARS charge nothing for this."

// unit: once | year | userYear | from. "from" prices are confirmed after scoping.
const t = (tier, price, includes, extra = {}) => ({ tier, price, includes, ...extra })

export const ITEMS = [
  // ── Compliance ────────────────────────────────────────────────────────────
  { sku: "CMP-CIPC", toolkit: "compliance", group: "Company registration", name: "CIPC registration and annual returns", turnaround: "5 business days", fee: CIPC_FEE, gaps: ["companyReg", "annualReturns"],
    tiers: [t("Basic", 350, "1 annual return filed"), t("Standard", 750, "Up to 3 overdue returns"), t("Plus", 1500, "Deregistration or restoration support (scoped)", { scoped: true })] },
  { sku: "CMP-OWN", toolkit: "compliance", group: "Company registration", name: "Ownership and shareholding structure", turnaround: "5 business days", gaps: ["shareRegister"],
    tiers: [t("Basic", 450, "Share register and certificates"), t("Standard", 950, "Plus resolutions and beneficial ownership filing"), t("Plus", 1800, "Multiple shareholders or trusts")] },
  { sku: "CMP-DIR", toolkit: "compliance", group: "Company registration", name: "Director's register", turnaround: "5 business days", fee: "CIPC fees at cost.", gaps: ["directorIds"],
    tiers: [t("Basic", 250, "Register template and set-up"), t("Standard", 450, "Register plus CIPC director update filing")] },
  { sku: "CMP-SARS", toolkit: "compliance", group: "Tax", name: "SARS tax registrations and clearance", turnaround: "5 business days", fee: SARS_FEE, gaps: ["taxClearance", "vatRegistration"],
    tiers: [t("Basic", 350, "Tax compliance status (TCS) PIN assistance. SARS issues the PIN free."), t("Standard", 750, "Tax, VAT and PAYE registration plus PIN"), t("Plus", 1500, "Clearing outstanding returns (scoped)", { scoped: true })] },
  { sku: "CMP-LAB", toolkit: "compliance", group: "People and data", name: "Labour compliance", turnaround: "5 business days", fee: LABOUR_FEE, gaps: ["uif", "coida"],
    tiers: [t("Basic", 750, "UIF and COIDA guidance and checklist"), t("Standard", 1800, "Plus contract and policy templates"), t("Plus", 3500, "Full HR compliance pack")] },
  { sku: "CMP-POPIA", toolkit: "compliance", group: "People and data", name: "POPIA compliance documentation", turnaround: "5 business days", gaps: ["popia"],
    tiers: [t("Basic", 950, "Information officer registration"), t("Standard", 2500, "Policy pack"), t("Plus", 4900, "Customised pack, audit and certificate")] },
  { sku: "CMP-BEE", toolkit: "compliance", group: "B-BBEE", name: "B-BBEE certification", turnaround: "5 business days", fee: BEE_FEE, gaps: ["bbbee"],
    tiers: [t("Basic", 350, "EME sworn affidavit"), t("Standard", 650, "Plus ownership validation and CIPC EME certificate"), t("Plus", 1500, "QSE support", { from: true })] },

  // ── Legitimacy: First Impressions (Digital Foundation sits inside it) ─────
  { sku: "LEG-DOM", toolkit: "legitimacy", sub: "first", group: "Digital foundation", name: "Domain registration (1 year)", unit: "year", turnaround: "24 to 48 hours", fee: "Renews at the price then current.", gaps: ["website", "emailDomain"],
    tiers: [t("Standard", 250, ".co.za domain, registered in your name")] },
  { sku: "LEG-HOST", toolkit: "legitimacy", sub: "first", group: "Digital foundation", name: "1-year hosting", unit: "year", turnaround: "24 to 48 hours", gaps: ["website"],
    tiers: [t("Standard", 950, "Business website hosting")] },
  { sku: "LEG-MAIL", toolkit: "legitimacy", sub: "first", group: "Digital foundation", name: "Business email accounts (5)", unit: "year", turnaround: "24 to 48 hours", gaps: ["emailDomain"],
    tiers: [t("Standard", 1200, "Up to 5 mailboxes on your domain")] },
  { sku: "LEG-LOGO", toolkit: "legitimacy", sub: "first", group: "Brand", name: "Logo design", turnaround: "3 to 5 business days", gaps: ["logo"],
    tiers: [t("Basic", 1200, "1 concept, 1 revision round"), t("Standard", 2000, "2 concepts, 3 revision rounds"), t("Plus", 3500, "3 concepts, 3 rounds, mark variations")] },
  { sku: "LEG-BOARD", toolkit: "legitimacy", sub: "first", group: "Brand", name: "Brand board", turnaround: "3 to 5 business days", gaps: ["brandGuidelines"],
    tiers: [t("Standard", 1000, "Colours, fonts and style guide")] },
  { sku: "LEG-CARD", toolkit: "legitimacy", sub: "first", group: "Brand", name: "Business card template", turnaround: "3 to 5 business days", fee: PRINT,
    tiers: [t("Standard", 450, "Print-ready template")] },
  { sku: "LEG-SIG", toolkit: "legitimacy", sub: "first", group: "Brand", name: "Email signature template", turnaround: "3 to 5 business days",
    tiers: [t("Standard", 250, "For every mailbox")] },
  { sku: "LEG-BROCH", toolkit: "legitimacy", sub: "first", group: "Brand", name: "Company brochure or flyer", turnaround: "3 to 5 business days", fee: PRINT, gaps: ["companyProfile"],
    tiers: [t("Standard", 900, "Scoped by number of pages", { from: true })] },
  { sku: "LEG-LETTER", toolkit: "legitimacy", sub: "first", group: "Brand", name: "Letterhead design", turnaround: "3 to 5 business days", gaps: ["letterhead"],
    tiers: [t("Standard", 350, "Editable letterhead")] },
  { sku: "LEG-WEB", toolkit: "legitimacy", sub: "first", group: "Website and social", name: "Starter website (5 pages)", turnaround: "5 to 7 business days", fee: "Hosting and domain not included unless bundled.", gaps: ["website"],
    tiers: [t("Template", 5500, "5 pages, template-based, works on phones", { from: true }), t("Custom", 8500, "5 pages, custom design", { from: true }), t("Plus", 12500, "Custom design plus copywriting and basic SEO", { from: true })] },
  { sku: "LEG-LI", toolkit: "legitimacy", sub: "first", group: "Website and social", name: "LinkedIn company page", turnaround: "5 to 7 business days", gaps: ["linkedin"],
    tiers: [t("Standard", 1200, "Set-up and optimisation")] },
  { sku: "LEG-KIT", toolkit: "legitimacy", sub: "first", group: "Website and social", name: "Leadership social media kit", turnaround: "5 to 7 business days",
    tiers: [t("Standard", 1000, "Profile and banner templates for up to 3 leaders")] },

  // ── Legitimacy: Accelerator ───────────────────────────────────────────────
  { sku: "LEG-GBP", toolkit: "legitimacy", sub: "accelerator", name: "Google Business Profile set-up", turnaround: "7 to 10 business days", fee: "Optional monthly management (R399 to R699 a month) is separate.", gaps: ["googleProfile"],
    tiers: [t("Standard", 1200, "Includes search optimisation")] },
  { sku: "LEG-VIDEO", toolkit: "legitimacy", sub: "accelerator", name: "30-second explainer video", turnaround: "7 to 10 business days",
    tiers: [t("Template", 3500, "Template or stock motion graphics", { from: true }), t("Custom", 8000, "Custom motion graphics (estimate)", { from: true })] },
  { sku: "LEG-PRESS", toolkit: "legitimacy", sub: "accelerator", name: "Press release draft", turnaround: "7 to 10 business days",
    tiers: [t("Standard", 1000, "One release, ready to send")] },

  // ── Governance ────────────────────────────────────────────────────────────
  { sku: "GOV-EMP", toolkit: "governance", sub: "legal", name: "Employment contract", turnaround: "24 to 48 hours", template: true,
    tiers: [t("Basic", 350, "BCEA-aligned permanent contract, editable Word"), t("Standard", 650, "Permanent, fixed-term, casual and probation versions")] },
  { sku: "GOV-NDA", toolkit: "governance", sub: "legal", name: "Non-disclosure agreement (NDA)", turnaround: "24 to 48 hours", template: true, tiers: [t("Standard", 250, "Mutual and one-way versions")] },
  { sku: "GOV-MOU", toolkit: "governance", sub: "legal", name: "Memorandum of understanding (MOU)", turnaround: "24 to 48 hours", template: true, tiers: [t("Standard", 250, "Editable Word")] },
  ...[
    ["GOV-POL-CODE", "Employee code of conduct", 450],
    ["GOV-POL-LEAVE", "Leave policy", 450],
    ["GOV-POL-DISC", "Disciplinary and grievance policy", 600, "Includes procedure flowcharts and forms"],
    ["GOV-POL-HS", "Health and safety policy", 450],
    ["GOV-POL-PRIV", "Privacy and data protection policy", 600, "Included free if you also take POPIA Standard or Plus"],
    ["GOV-POL-REMOTE", "Remote work policy", 300],
    ["GOV-POL-COI", "Conflict of interest policy", 300],
    ["GOV-POL-IP", "Intellectual property protection policy", 450],
    ["GOV-POL-SOCIAL", "Social media use policy", 300],
    ["GOV-POL-EXP", "Expense reimbursement policy", 450],
    ["GOV-POL-OT", "Overtime and compensation policy", 450],
    ["GOV-POL-TERM", "Termination policy", 450],
    ["GOV-POL-PERF", "Performance review policy", 450],
  ].map(([sku, name, price, includes]) => ({ sku, toolkit: "governance", sub: "policy", name, turnaround: "24 to 48 hours", template: true, gaps: ["policies"], tiers: [t("Standard", price, includes || "Editable Word policy")] })),
  { sku: "GOV-BOARD-ADV", toolkit: "governance", sub: "board", name: "Advisory readiness pack", turnaround: "24 to 48 hours", template: true, recommended: "Public Interest Score under 100", gaps: ["board"],
    tiers: [t("Pack", 650, "External advisor agreement and advisory board charter")] },
  { sku: "GOV-BOARD-START", toolkit: "governance", sub: "board", name: "Board starter toolkit", turnaround: "24 to 48 hours", template: true, recommended: "Public Interest Score 100 to 349", gaps: ["board"],
    tiers: [t("Pack", 1250, "Board charter, appointment letter, agenda and minutes templates")] },
  { sku: "GOV-BOARD-POL", toolkit: "governance", sub: "board", name: "Governance policy pack", turnaround: "48 to 72 hours", template: true, recommended: "Public Interest Score 350 and above", gaps: ["board"],
    tiers: [t("Pack", 1950, "Audit, risk and remuneration committee terms of reference, plus a basic governance policy")] },
  { sku: "GOV-GUIDE", toolkit: "governance", sub: "board", name: "Governance guide (PDF)", turnaround: "Sent by email", free: true,
    tiers: [t("Free", 0, "How to build your board and strengthen oversight")] },

  // ── NGO only (agreed 23 Dec 2026). Shown on the NGO Improve page only; ngoOnly keeps them off SME pages and
  //    out of SME bundle suggestions. DSD and SARS charge nothing for registration, PBO, 18A or the annual report.
  { sku: "NGO-NPO", toolkit: "ngo", sub: "ngo-registration", ngoOnly: true, group: "NGO registration", name: "NPO registration with DSD", turnaround: "5 business days to submit; DSD takes about 2 months", fee: NGO_FEE, gaps: ["npoRegistration", "constitution"],
    tiers: [t("Basic", 950, "Application on the DSD NPO portal, using your existing constitution"), t("Standard", 1450, "Plus a constitution drafted to the NPO Act and SARS PBO rules")] },
  { sku: "NGO-PBO", toolkit: "ngo", sub: "ngo-registration", ngoOnly: true, group: "NGO registration", name: "PBO and Section 18A application", turnaround: "5 business days to submit; SARS decides", fee: NGO_FEE, gaps: ["pboApproval", "section18A"],
    tiers: [t("Standard", 2950, "One SARS application for both, a check of your founding document, and follow-up until SARS decides")] },
  { sku: "NGO-DSD", toolkit: "ngo", sub: "ngo-registration", ngoOnly: true, group: "NGO registration", name: "DSD annual report", turnaround: "5 business days", fee: `${NGO_FEE} Preparing your financial statements is not part of this service.`, gaps: ["dsdAnnualReport"],
    tiers: [t("Basic", 950, "Narrative report prepared and filed, with your financial statements attached"), t("Standard", 1750, "Up to two overdue years")] },
  { sku: "NGO-POL-FIN", toolkit: "ngo", sub: "ngo-policy", ngoOnly: true, group: "Policies", name: "Financial management policy", turnaround: "24 to 48 hours", template: true, gaps: ["financialManagementPolicy"],
    tiers: [t("Standard", 450, "Editable Word policy: approvals, spending and record-keeping")] },
  { sku: "NGO-POL-SAFE", toolkit: "ngo", sub: "ngo-policy", ngoOnly: true, group: "Policies", name: "Safeguarding policy", turnaround: "24 to 48 hours", template: true, gaps: ["safeguardingPolicy"],
    tiers: [t("Standard", 600, "Editable Word policy for work with children and vulnerable people")] },
  { sku: "NGO-ME", toolkit: "ngo", sub: "ngo-impact", ngoOnly: true, group: "Measuring results", name: "Measuring results (M&E) framework", turnaround: "5 business days", gaps: ["meFramework"],
    tiers: [t("Template", 650, "Template and guide for your theory of change and indicators"), t("Facilitated", 3500, "One facilitated workshop, scoped with you", { from: true })] },
]

export const itemBySku = Object.fromEntries(ITEMS.map((i) => [i.sku, i]))

/* eBusiness Cards: priced by plan and number of people. Standard comes with Matchmaking,
   Premium with Growth Suite (agreed 14 Dec 2026). */
export const CARD_PLANS = [
  { sku: "LEG-CARDS-START", name: "Starter", base: 299, included: 1, extra: 199, max: null, needsPlan: 0, line: "R299 a year for 1 person; R199 a year for each extra person" },
  { sku: "LEG-CARDS-STD", name: "Standard", base: 0, included: 2, extra: 150, max: null, needsPlan: 2, line: "2 people free with Matchmaking or Growth Suite; R150 a year for each extra person" },
  { sku: "LEG-CARDS-PREM", name: "Premium", base: 0, included: 5, extra: 100, max: 10, needsPlan: 3, line: "Up to 5 people free with Growth Suite; R100 a year for each extra person, up to 10" },
  { sku: "LEG-CARDS-ENT", name: "Enterprise", perUser: 110, min: 11, max: 25, needsPlan: 0, line: "R110 per person a year, 11 to 25 people; 26 or more on quotation" },
]
export function cardPrice(plan, people) {
  const n = Math.max(1, Math.floor(Number(people) || 1))
  if (plan.perUser) {
    if (n > plan.max) return { quote: true, price: null, people: n }
    return { price: plan.perUser * Math.max(n, plan.min), people: Math.max(n, plan.min) }
  }
  if (plan.max && n > plan.max) return { overMax: true, price: null, people: n }
  return { price: plan.base + Math.max(0, n - plan.included) * plan.extra, people: n }
}

/* Bundles. A bundle applies when every component is chosen at the stated tier.
   Bigger bundles are checked first, so nested bundles never stack and the best single discount wins. */
const parts = (...p) => p.map((x) => (Array.isArray(x) ? { sku: x[0], tier: x[1] } : { sku: x, tier: null }))
const POLICIES_ALL = ITEMS.filter((i) => i.sub === "policy").map((i) => i.sku)
export const BUNDLES = [
  { id: "BND-LEG-COMPLETE", toolkit: "legitimacy", sub: "booster", name: "Complete legitimacy bundle", price: 16600, turnaround: "7 to 14 business days",
    what: "Digital foundation, everything in First Impressions and the Legitimacy Accelerator. eBusiness Cards and Compliance are not included.",
    parts: parts("LEG-DOM", "LEG-HOST", "LEG-MAIL", ["LEG-LOGO", "Standard"], "LEG-BOARD", "LEG-CARD", "LEG-SIG", "LEG-BROCH", "LEG-LETTER", ["LEG-WEB", "Template"], "LEG-LI", "LEG-KIT", "LEG-GBP", ["LEG-VIDEO", "Template"], "LEG-PRESS") },
  { id: "BND-GOV-COMPLETE", toolkit: "governance", sub: "complete", name: "Complete governance bundle", price: 5250, turnaround: "3 to 5 business days",
    what: "The legal bundle, all 13 policies and the full Board Boost. The governance guide is included free.",
    parts: parts(["GOV-EMP", "Basic"], "GOV-NDA", "GOV-MOU", ...POLICIES_ALL, "GOV-BOARD-ADV", "GOV-BOARD-START", "GOV-BOARD-POL") },
  { id: "BND-FI-COMPLETE", toolkit: "legitimacy", sub: "first", name: "First Impressions complete", price: 10200, turnaround: "7 to 10 business days",
    what: "Brand starter plus website and social.",
    parts: parts(["LEG-LOGO", "Standard"], "LEG-BOARD", "LEG-CARD", "LEG-SIG", "LEG-BROCH", "LEG-LETTER", ["LEG-WEB", "Template"], "LEG-LI", "LEG-KIT") },
  { id: "BND-GOV-POLICY13", toolkit: "governance", sub: "policy", name: "Full policy pack (13)", price: 2950, turnaround: "48 hours", what: "All 13 policies.", parts: parts(...POLICIES_ALL) },
  { id: "BND-CMP-FULL", toolkit: "compliance", name: "Full compliance", price: 2750, turnaround: "5 to 7 business days", what: "All 7 compliance services at Basic.",
    parts: parts(["CMP-CIPC", "Basic"], ["CMP-OWN", "Basic"], ["CMP-DIR", "Basic"], ["CMP-SARS", "Basic"], ["CMP-LAB", "Basic"], ["CMP-POPIA", "Basic"], ["CMP-BEE", "Basic"]) },
  { id: "BND-FI-WEB", toolkit: "legitimacy", sub: "first", name: "Website and social", price: 6500, turnaround: "5 to 7 business days", what: "Template website, LinkedIn company page and leadership kit.",
    parts: parts(["LEG-WEB", "Template"], "LEG-LI", "LEG-KIT") },
  { id: "BND-FI-BRAND", toolkit: "legitimacy", sub: "first", name: "Brand starter", price: 3950, turnaround: "3 to 5 business days", what: "Logo (Standard), brand board, business card, email signature, brochure and letterhead.",
    parts: parts(["LEG-LOGO", "Standard"], "LEG-BOARD", "LEG-CARD", "LEG-SIG", "LEG-BROCH", "LEG-LETTER") },
  { id: "BND-CMP-ESS", toolkit: "compliance", name: "Compliance essentials", price: 1450, turnaround: "5 business days", what: "CIPC, director's register, ownership, SARS and B-BBEE, all at Basic.",
    parts: parts(["CMP-CIPC", "Basic"], ["CMP-DIR", "Basic"], ["CMP-OWN", "Basic"], ["CMP-SARS", "Basic"], ["CMP-BEE", "Basic"]) },
  { id: "BND-LEG-ACC", toolkit: "legitimacy", sub: "accelerator", name: "Legitimacy accelerator bundle", price: 4900, turnaround: "7 to 10 business days", what: "Google Business Profile, template explainer video and press release.",
    parts: parts("LEG-GBP", ["LEG-VIDEO", "Template"], "LEG-PRESS") },
  { id: "BND-GOV-BOARD", toolkit: "governance", sub: "board", name: "Full Board Boost", price: 2950, turnaround: "48 to 72 hours", what: "Advisory readiness, board starter and governance policy pack.",
    parts: parts("GOV-BOARD-ADV", "GOV-BOARD-START", "GOV-BOARD-POL") },
  { id: "BND-GOV-CORE5", toolkit: "governance", sub: "policy", name: "Core HR policy starter (5)", price: 1750, turnaround: "24 to 48 hours", what: "Code of conduct, leave, disciplinary and grievance, health and safety, privacy and data protection.",
    parts: parts("GOV-POL-CODE", "GOV-POL-LEAVE", "GOV-POL-DISC", "GOV-POL-HS", "GOV-POL-PRIV") },
  { id: "BND-DF", toolkit: "legitimacy", sub: "first", name: "Digital foundation bundle", price: 2000, turnaround: "24 to 48 hours", what: "Domain, hosting and 5 business email accounts.",
    parts: parts("LEG-DOM", "LEG-HOST", "LEG-MAIL") },
  { id: "BND-GOV-LEGAL", toolkit: "governance", sub: "legal", name: "Legal bundle", price: 690, turnaround: "24 to 48 hours", what: "Employment contract (Basic), NDA and MOU.",
    parts: parts(["GOV-EMP", "Basic"], "GOV-NDA", "GOV-MOU") },
  // NGO only (agreed 23 Dec 2026).
  { id: "BND-NGO-POL", toolkit: "ngo", ngoOnly: true, name: "Donor-ready policies", price: 1650, turnaround: "24 to 48 hours", what: "Conflict of interest, financial management, safeguarding, and privacy and data protection.",
    parts: parts("GOV-POL-COI", "NGO-POL-FIN", "NGO-POL-SAFE", "GOV-POL-PRIV") },
  { id: "BND-NGO-REG", toolkit: "ngo", ngoOnly: true, name: "Registration starter", price: 3950, turnaround: "5 business days to submit", what: "NPO registration with a new constitution, plus the PBO and Section 18A application.",
    parts: parts(["NGO-NPO", "Standard"], "NGO-PBO") },
]

export const tierOf = (item, tierName) => item.tiers.find((x) => x.tier === tierName) || item.tiers[0]
export const listPrice = (b) => b.parts.reduce((s, p) => { const it = itemBySku[p.sku]; return s + (p.tier ? tierOf(it, p.tier).price : it.tiers[0].price) }, 0)

/**
 * Price a selection. `picks` maps SKU → tier name. `cards` is { plan, people } or null.
 * Returns lines (bundles first), the subtotal, VAT, total, savings, fees and quote flags.
 */
export function priceCart(picks = {}, cards = null) {
  const chosen = new Map(Object.entries(picks).filter(([sku]) => itemBySku[sku]))
  const used = new Set()
  const lines = []
  let savings = 0
  BUNDLES.forEach((b) => {
    const ok = b.parts.every((p) => chosen.has(p.sku) && !used.has(p.sku) && (!p.tier || chosen.get(p.sku) === p.tier))
    if (!ok) return
    b.parts.forEach((p) => used.add(p.sku))
    const list = b.parts.reduce((s, p) => s + tierOf(itemBySku[p.sku], chosen.get(p.sku)).price, 0)
    savings += list - b.price
    lines.push({ kind: "bundle", id: b.id, name: b.name, price: b.price, list, skus: b.parts.map((p) => p.sku), from: false }) // bundle prices are fixed
  })
  chosen.forEach((tierName, sku) => {
    if (used.has(sku)) return
    const it = itemBySku[sku]
    const tr = tierOf(it, tierName)
    lines.push({ kind: "item", sku, name: it.name, tier: it.tiers.length > 1 ? tr.tier : null, price: tr.price, from: !!tr.from, scoped: !!tr.scoped, unit: it.unit || "once" })
  })
  // The privacy policy is part of POPIA Standard and Plus: never charge for it twice.
  const popia = chosen.get("CMP-POPIA")
  const priv = lines.find((l) => l.kind === "item" && l.sku === "GOV-POL-PRIV")
  if (priv && (popia === "Standard" || popia === "Plus")) {
    savings += priv.price
    priv.note = "Included in your POPIA policy pack"
    priv.price = 0
  }
  if (cards && cards.plan) {
    const r = cardPrice(cards.plan, cards.people)
    lines.push({ kind: "cards", sku: cards.plan.sku, name: `eBusiness Cards, ${cards.plan.name}`, tier: `${r.people} ${r.people === 1 ? "person" : "people"}`, price: r.price || 0, quote: !!r.quote, unit: "year" })
  }
  const subtotal = lines.reduce((s, l) => s + (l.price || 0), 0)
  const fees = [...new Set([...chosen.keys()].map((sku) => itemBySku[sku].fee).filter(Boolean))]
  return {
    lines, subtotal, vat: Math.round(subtotal * VAT_RATE * 100) / 100, total: withVat(subtotal), savings,
    hasFrom: lines.some((l) => l.from || l.scoped || l.quote), hasRecurring: lines.some((l) => l.unit === "year"),
    hasTemplates: [...chosen.keys()].some((sku) => itemBySku[sku].template), fees,
  }
}

/* What gets the bundle price: hints like "Add the letterhead to get the Brand starter price". */
export function nearBundles(picks = {}, { ngo = false } = {}) {
  const chosen = new Map(Object.entries(picks))
  return BUNDLES.filter((b) => ngo || !b.ngoOnly).map((b) => {
    const have = b.parts.filter((p) => chosen.has(p.sku) && (!p.tier || chosen.get(p.sku) === p.tier)).length
    const missing = b.parts.filter((p) => !(chosen.has(p.sku) && (!p.tier || chosen.get(p.sku) === p.tier)))
    return { b, have, missing }
  }).filter((x) => x.have > 0 && x.missing.length > 0 && x.missing.length <= 2)
}

export const DISCLAIMERS = [
  "Buying a service does not change your BIG Score. Your score moves when the evidence is in your profile and checked.",
  "BIG prepares documents and helps with filings. BIG is not a law firm, an audit firm or a SANAS-accredited verification agency, unless a service says so.",
  "Templates and policies are best-practice starting points, not legal advice. Check them with your own attorney before you rely on them, especially employment contracts, disciplinary procedures and committee charters.",
  "No service guarantees a tender award, funding, a B-BBEE level, a tax outcome or acceptance by any authority, funder or buyer.",
  "Government and third-party fees (CIPC, SARS, B-BBEE verification agencies, printing, domain registries) are not part of BIG's price.",
  "Delivery times start once payment and all your documents and content are in. Delays at CIPC, SARS or other third parties are outside BIG's control.",
]

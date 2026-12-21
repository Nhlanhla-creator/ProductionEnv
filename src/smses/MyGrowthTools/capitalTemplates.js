/* Capital appeal: free best-practice templates from BIG (agreed 14 Dec 2026).
   The files live in public/templates and are made by scripts/templates/make-capital-templates.js. */
export const CAPITAL_TEMPLATES = [
  {
    id: "business-plan",
    name: "Business plan template",
    what: "A funder-ready structure with guidance under every heading: the organisation, market, operations, team, financials, funding ask and risks.",
    format: "Word document, 12 sections",
    href: "/templates/BIG-Business-Plan-Template.docx",
  },
  {
    id: "pitch-deck",
    name: "Pitch deck template",
    what: "Twelve slides in the order investors expect, with prompts on each: problem, solution, market, traction, model, team, financials and the ask.",
    format: "PowerPoint, 12 slides",
    href: "/templates/BIG-Pitch-Deck-Template.pptx",
  },
]

export const CAPITAL_LINKS = [
  { name: "Financial overview in your profile", what: "Turnover, statements, management accounts and banking: the numbers funders read first.", cta: "Open Financial Overview", href: "/profile?section=financialOverview" },
  { name: "Funding matches", what: "Funders whose criteria fit your organisation, and what each one asks for.", cta: "See funding", href: "/opportunities/funding" },
  { name: "An accountant or advisor", what: "When your records need professional work: statements, a financial model or investment readiness.", cta: "Find an advisor", href: "/requests/advisors" },
]

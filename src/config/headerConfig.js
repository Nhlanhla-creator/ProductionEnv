export const roleRoutes = {
  // BIG admins switch to the admin area from the profile menu (24 Dec 2026). Not offered in "Add New Role".
  Admin: "/admin/dashboard",
  admin: "/admin/dashboard",
  Investor: "/investor-profile",
  SME: "/my-home",
  SMSE: "/my-home",
  SMEs: "/my-home",
  SMSEs: "/my-home",
  Business:"/my-home",
  "Small and Medium Social Enterprises": "/my-home",
  "SME/BUSINESS": "/my-home",
  NonProfit:"/my-home",
  Advisor: "/advisor-home",
  Advisors: "/advisor-home",
  Catalyst: "/support-profile",
  Catalysts: "/support-profile",
  Accelerators: "/support-profile",
  "Program Sponsor": "/program-sponsor-profile",
  ProgramSponsor: "/program-sponsor-profile",
  Intern: "/intern-home",
  Interns: "/intern-home",
  Associator: "/associator-profile",
  ASSOCIATOR: "/associator-profile",
  associators:"/associator-profile",
  associator: "/associator-profile",
  // Sign-up saves "BusinessAssociation"; older accounts hold "Associator". Both are the Association role.
  Association: "/associator-profile",
  BusinessAssociation: "/associator-profile",
  "Association Dashboard": "/associator-profile",
  "Capital and Market Facilitator": "/cmf-profile",
  "Capital and Market Facilitators": "/cmf-profile",
  "Capital Market Facilitator": "/cmf-profile",
  "Capital Market Facilitators": "/cmf-profile",
  "CapitalMarketFacilitator": "/cmf-profile",
  "CapitalMarketFacilitators": "/cmf-profile",
  CMF: "/cmf-profile",
  cmf: "/cmf-profile",
  "CMF Dashboard": "/cmf-profile",
  Facilitator: "/cmf-profile",
  Facilitators: "/cmf-profile",
  "Investor Portal": "/investor-profile",
  "Intern Dashboard": "/intern-home",
  "Advisor Portal": "/advisor-home",
  "Catalyst Dashboard": "/support-profile",
  "SMSE Dashboard": "/my-home",
  "My dashboard": "/my-home",
  "Associator Portal": "/associator-profile",
  "BIG Prism": "/procurement/home",
  Corporate: "/procurement/home",
  "Procurement Portal": "/procurement/home",
  Procurement: "/procurement/home",
  "Procurement Manager": "/procurement/home",
  Buyer: "/procurement/home",
}

// Available role options for each profile type
export const profileRoleOptions = {
  investor: ["Investor", "SMSEs", "Advisors", "Catalysts", "Intern", "Associator", "Capital and Market Facilitator"],
  intern: ["Investor", "SMSEs", "Advisors", "Catalysts", "Intern", "Associator", "Capital and Market Facilitator"],
  advisor: ["Investor", "SMSEs", "Advisors", "Catalysts", "Intern", "Associator", "Capital and Market Facilitator"],
  catalyst: ["Investor", "SMSEs", "Advisors", "Catalysts", "Intern", "Associator", "Capital and Market Facilitator"],
  sme: ["Investor", "SMSEs", "Advisors", "Catalysts", "Intern", "Associator", "Capital and Market Facilitator"],
  programSponsor: ["Investor", "SMSEs", "Advisors", "Catalysts", "Intern", "ProgramSponsor", "Associator", "Capital and Market Facilitator"],
  associator: ["Investor", "SMSEs", "Advisors", "Catalysts", "Intern", "ProgramSponsor", "Associator", "Capital and Market Facilitator"],
  capitalMarketFacilitator: ["Investor", "SMSEs", "Advisors", "Catalysts", "Intern", "Associator", "Capital and Market Facilitator"],
  procurement: ["Procurement", "SMSEs", "Advisors", "Catalysts", "Investor", "ProgramSponsor"],
}

// Profile-specific configurations
export const headerProfiles = {
  investor: {
    collection: "MyuniversalProfiles",
    nameField: "formData.contactDetails.primaryContactName",
    logoField: "formData.entityOverview.companyLogo",
    portalName: "Investor Portal",
    settingsRoute: "/investor-settings",
    fallbackName: "Company",
  },
  intern: {
    collection: "internProfiles",
    nameField: "formData.personalOverview.fullName",
    logoField: "formData.entityOverview.companyLogo",
    portalName: "Intern Dashboard",
    settingsRoute: "/intern-settings",
    fallbackName: "Intern",
  },
  advisor: {
    collection: "advisorProfiles",
    nameField: "formData.entityOverview.registeredName",
    logoField: "formData.entityOverview.companyLogo",
    portalName: "Advisor Portal",
    settingsRoute: "/advisor-settings",
    fallbackName: "Advisor",
  },
  catalyst: {
    collection: "catalystProfiles",
    nameField: "formData.entityOverview.registeredName",
    logoField: "formData.entityOverview.companyLogo",
    portalName: "Catalyst Dashboard",
    settingsRoute: "/support-settings",
    fallbackName: "Catalyst",
  },
  sme: {
    collection: "universalProfiles",
    nameField: "contactDetails.contactName",
    logoField: "entityOverview.companyLogo",
    portalName: "SMSE Dashboard",
    settingsRoute: "/settings",
    fallbackName: "Company",
  },
  programSponsor: {
    collection: "programSponsorProfiles",
    nameField: "formData.contactDetails.primaryContactName",
    logoField: "formData.entityOverview.companyLogo",
    portalName: "Program Sponsor",
    settingsRoute: "/program-sponsor-settings",
    fallbackName: "Program Sponsor",
  },
  associator: {
    // Associations save their profile in universalProfiles; associatorProfiles is closed by the live rules
    collection: "universalProfiles",
    nameField: "contactDetails.primaryContactName",
    logoField: "entityOverview.companyLogo",
    portalName: "Association Dashboard",
    settingsRoute: "/associator-settings",
    fallbackName: "Association",
  },
  capitalMarketFacilitator: {
    collection: "MyuniversalProfiles",
    nameField: "formData.entityOverview.registeredName",
    logoField: "formData.entityOverview.companyLogo",
    portalName: "CMF Dashboard",
    settingsRoute: "/cmf-settings",
    fallbackName: "Facilitator",
  },
  procurement: {
    collection: "universalProfiles",
    nameField: "contactDetails.contactName",
    logoField: "entityOverview.companyLogo",
    portalName: "BIG Prism",
    settingsRoute: "/procurement/settings",
    fallbackName: "your organisation",
  },
}

const normKey = (s) => String(s || "").toLowerCase().replace(/[^a-z]/g, "")
const routeByNormKey = Object.fromEntries(
  Object.entries(roleRoutes).map(([k, v]) => [normKey(k), v])
)

export const getRoleRoute = (role) =>
  roleRoutes[role] || routeByNormKey[normKey(role)] || null

const CANONICAL_ALIASES = {
  admin: "admin", administrator: "admin", superadmin: "admin",
  sme: "sme", smes: "sme", smse: "sme", smses: "sme", business: "sme", businesses: "sme", npo: "sme", npos: "sme", corporate: "procurement", corporates: "procurement", smsedashboard: "sme",
  investor: "investor", investors: "investor", funder: "investor", funders: "investor", investorportal: "investor",
  catalyst: "catalyst", catalysts: "catalyst", support: "catalyst", supportprogram: "catalyst", accelerator: "catalyst", accelerators: "catalyst", incubator: "catalyst", catalystdashboard: "catalyst",
  advisor: "advisor", advisors: "advisor", adviser: "advisor", advisers: "advisor", mentor: "advisor", mentors: "advisor", advisorportal: "advisor",
  intern: "intern", interns: "intern", graduate: "intern", interndashboard: "intern",
  programsponsor: "programsponsor", programsponsors: "programsponsor", sponsor: "programsponsor",
  associator: "associator", associators: "associator", association: "associator", associations: "associator", businessassociation: "associator", businessassociations: "associator", associatorportal: "associator", associationdashboard: "associator",
  cmf: "cmf", cmfs: "cmf", capitalmarketfacilitator: "cmf", capitalmarketfacilitators: "cmf", capitalandmarketfacilitator: "cmf", capitalandmarketfacilitators: "cmf", capitalmarketsfacilitator: "cmf", marketfacilitator: "cmf", facilitator: "cmf", facilitators: "cmf", cmfdashboard: "cmf",
  procurement: "procurement", buyer: "procurement", procurementportal: "procurement", bigprism: "procurement",
}

export const isSameRole = (a, b) => {
  if (!a || !b) return false
  if (a === b) return true
  const ra = getRoleRoute(a)
  const rb = getRoleRoute(b)
  if (ra && rb && ra === rb) return true
  const na = normKey(a)
  const nb = normKey(b)
  if (na === nb) return true
  const ca = CANONICAL_ALIASES[na]
  const cb = CANONICAL_ALIASES[nb]
  if (ca && cb && ca === cb) return true
  return false
}

export const hasRole = (list, role) => (list || []).some((r) => isSameRole(r, role))

/** Each dashboard's own Settings page, so the profile menu never drops a member into another dashboard. */
export const settingsFor = (portalName) =>
  Object.values(headerProfiles).find((p) => p.portalName === portalName)?.settingsRoute || "/settings"

// What people see for a role. The stored role names (such as "SMSEs") stay the same, because access depends on them.
const ROLE_LABELS = { SMSE: "SME/NGO", SMSEs: "SME/NGO", SME: "SME/NGO", SMEs: "SME/NGO", "SMSE Dashboard": "My dashboard", Corporate: "BIG Prism", Procurement: "BIG Prism", "Procurement Manager": "BIG Prism", Buyer: "BIG Prism", Associator: "Association", BusinessAssociation: "Association" }
export const roleLabel = (r) => ROLE_LABELS[r] || r

/**
 * The role whose dashboard is open. The dashboard itself decides, not the last saved role: the two differ when
 * someone signs in to another role or opens a link, and the menu then locked the role they wanted to switch to.
 */
export const roleInUse = (roles, portalName, savedRole) => {
  const list = roles || []
  const match = (name) => (name ? list.find((r) => isSameRole(r, name)) : undefined)
  return match(portalName) || (portalName && portalName !== "Portal" ? "" : match(savedRole) || savedRole || "")
}

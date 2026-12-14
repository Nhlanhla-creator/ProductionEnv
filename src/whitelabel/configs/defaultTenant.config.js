/**
 * defaultTenant.config.js
 *
 * Generic fallback configuration used by the White-Label Engine until the host
 * corporate portal injects its tenant configuration via postMessage.
 * Keeps client-specific branding and data out of the core BIG Marketplace repo.
 */

const defaultTenantConfig = {
  tenantId: "wl_default_tenant",
  environment: "testing",

  brand: {
    name: "Corporate Partner Portal",
    shortName: "Portal",
    tagline: "Supplier, Tender, ESD & Funding Portal",
    logo: "",
    hostOrigin: "",
    theme: {
      primary: "#1A2530",
      primaryDark: "#111921",
      accent: "#FFB92D",
      accentLight: "#FFF3D6",
      background: "#F4F6F8",
      surface: "#FFFFFF",
      border: "#D5DCE2",
      text: "#1A2530",
      textMuted: "#5A6B7C",
      fontFamily: "'Manrope', 'Inter', sans-serif",
      radius: "8px",
    },
  },

  prefill: {},

  core: {
    signup: true,
    universalProfile: true,
    requireProfileCompletion: 100,
  },

  objectives: [
    { id: "tender", label: "Responding to tender" },
    { id: "preferred_supplier", label: "Register as preferred supplier" },
    { id: "esd_programme", label: "Join ED/SD/ESD program" },
    { id: "capital_funding", label: "Capital funding" },
    { id: "csr_csi", label: "Seeking CSR/CSI support" },
  ],

  programmeTypes: [
    { id: "ED", label: "Enterprise Development" },
    { id: "SD", label: "Supplier Development" },
    { id: "ESD", label: "Enterprise & Supplier Development" },
  ],

  tenders: [],

  database: {
    mode: "dedicated",
  },

  ecosystem: {
    optIn: false,
    shareProfileWithBig: false,
  },

  telemetry: {
    enabled: true,
    collection: "whitelabel_telemetry",
  },

  modules: {
    preferredMatches: true,
    tenders: true,
    esdPipeline: true,
    funding: true,
    partnerOnboarding: false,
  },

  widgets: {
    rfiButton: true,
    inspectButton: true,
    bigScoreBreakdown: true,
    passportBreakdown: true,
    interventionTracker: true,
    portfolioTab: true,
  },

  storage: {
    rootCollection: "whitelabel_tenants",
    collections: ["profile", "esdCohorts", "tenders", "suppliers", "interactions", "members", "meta", "partner_invites"],
  },
}

export default defaultTenantConfig

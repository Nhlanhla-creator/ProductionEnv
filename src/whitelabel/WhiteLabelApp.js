"use client"

/**
 * WhiteLabelApp.js
 *
 * End-to-End White-Label Journey on localhost:3001:
 *   Stage 1 ("landing")   -> CompanyLandingPage (Host Company Website)
 *   Stage 2 ("auth")      -> CompanyAuthModal   (Host Company Sign In / Sign Up)
 *   Stage 3 ("wizard")    -> WhiteLabelWizard   (4 Steps: 1. User Type & Objective -> 2. Objective-Aligned Universal Profile -> 3. Visibility Choice -> 4. Feature Selection & Prep)
 *   Stage 4 ("dashboard") -> Host-Branded Dashboard (prioritizes SME objective modules: PRISM Tender, Preferred Supplier, or ED/SD/ESD Pipeline)
 */

import React, { useState, useEffect, useMemo } from "react"
import { BrowserRouter, useLocation, useNavigate } from "react-router-dom"
import {
  User,
  HeartHandshake,
  Users,
  Lock,
  Globe,
  ShieldCheck,
  Building2,
  Home,
  Sliders,
  FileText,
  Banknote,
  LayoutDashboard,
  LogOut,
  UserPlus,
  Settings,
  Calendar,
  MessageSquare,
  FolderOpen,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  UserCheck,
  Building,
  HelpCircle,
  BarChart,
  Package,
  Wrench,
  Activity,
  TrendingUp,
} from "lucide-react"

import defaultTenantConfig from "./configs/defaultTenant.config"
import { WhiteLabelProvider, useWhiteLabel } from "./WhiteLabelContext"
import WhiteLabelWizard from "./flow/WhiteLabelWizard"
import PrismTenderModule from "./flow/PrismTenderModule"
import SmeWhiteLabelAuth from "./flow/SmeWhiteLabelAuth"
import CorporateFundingModule from "./flow/CorporateFundingModule"
import CorporatePartnershipsModule from "./flow/CorporatePartnershipsModule"
import CorporateSettingsModule from "./flow/CorporateSettingsModule"
import SupervisorControlBar from "./SupervisorControlBar"

import { useBuyerProfile } from "../procurement/hooks/useBuyerProfile"
import BuyerUniversalProfile from "../procurement/UniversalProfile/BuyerUniversalProfile"
import MatchedSuppliersPage from "../procurement/MatchedSuppliers/MatchedSuppliersPage"
import ESDCohortWorkspace from "../procurement/ESDCohorts/ESDCohortWorkspace"
import SmeUniversalProfile from "../smses/UniversalProfile/UniversalProfile"
import { Dashboard as SmeDashboard } from "../smses/SMSEDashboard/Dashboard"
import SmeDocuments from "../smses/MyDocuments/myDocuments"
import ProductApplicationManager from "../smses/ProductApplication/ProductApplicationManager"
import FundingApplicationManager from "../smses/FundingApplication/FundingApplicationManager"
import AdvisorApplicationManager from "../smses/AdvisorApplication/AdvisorApplicationManager"
import CustomerMatchesPage from "../smses/MyCustomerMatches/customer-matches"
import SupplierMatchesPage from "../smses/MySupplierMatches/supplier-matches"
import FundingMatchesPage from "../smses/MyFunderMatches/funders-matches"
import SupportProgramMatchesPage from "../smses/MyAccelatorMatches/accelearator-matches"
import SMSEAdvisorMatchesPage from "../smses/MyAdvisorMatches/advisor-matches"
import GrowthSuiteLanding from "../smses/MyGrowthTools/Growthsuitelanding"
import OverallCompanyHealth from "../smses/MyGrowthTools/OverallCompanyHealth"
import FinancialPerformance from "../smses/MyGrowthTools/FinancialPerformance"
import OperationalStrength from "../smses/MyGrowthTools/OperationalStrength"
import Strategy from "../smses/MyGrowthTools/Strategy"
import ShopToolsPage from "../smses/MyGrowthTools/shop"
import SmeMessages from "../smses/Messages/Messages"
import SmeCalendar from "../smses/MyCalender/Calendar"
import SmeSettings from "../smses/Settings/Settings"

function WhiteLabelJourneyRouter() {
  const wl = useWhiteLabel()
  const location = useLocation()
  const navigate = useNavigate()
  const { profile, stateInfo } = useBuyerProfile()

  const stageKey = wl.localKey("journey_stage")
  const authKey = wl.localKey("company_auth_user")
  const provisionedKey = wl.localKey("portal_provisioned")
  const regMetaKey = wl.localKey("last_registration_meta")

  const isEmbedded =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("embed") === "true"

  const urlParams =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search)
      : new URLSearchParams()
  const pathway = urlParams.get("pathway") || (isEmbedded ? "sme" : "corporate")
  const authModeParam = urlParams.get("mode") || "signup"

  const smeSessionKey = wl.localKey("sme_session_user")
  const [smeSession, setSmeSession] = useState(() => {
    try {
      const saved = localStorage.getItem(smeSessionKey)
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [smeTab, setSmeTab] = useState("profile")
  const [openSubmenus, setOpenSubmenus] = useState({ matches: true })
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const smeProfileDoneKey = wl.localKey("sme_profile_complete")
  const [smeProfileComplete, setSmeProfileComplete] = useState(() => {
    try {
      return localStorage.getItem(smeProfileDoneKey) === "true"
    } catch {
      return false
    }
  })

  const [corpSignInEmail, setCorpSignInEmail] = useState(
    wl.config?.prefill?.contactEmail || "admin@bk-ax.com"
  )
  const [corpSignInPassword, setCorpSignInPassword] = useState("Portal@2026")

  const [stage, setStage] = useState(() => {
    if (pathway === "sme") return "sme_auth"
    if (authModeParam === "signin") return "corporate_signin"
    try {
      return localStorage.getItem(provisionedKey) === "true"
        ? "dashboard"
        : "wizard"
    } catch {
      return "wizard"
    }
  })

  const goBackToHostWebsite = () => {
    if (typeof window !== "undefined" && window.parent !== window) {
      window.parent.postMessage({ type: "BIG_WHITELABEL_BACK_TO_HOST" }, "*")
      return
    }
    if (wl.brand?.hostOrigin) {
      window.location.href = wl.brand.hostOrigin
    }
  }

  const [companyUser, setCompanyUser] = useState(() => {
    try {
      const saved = localStorage.getItem(authKey)
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })

  const [registrationMeta, setRegistrationMeta] = useState(() => {
    try {
      const saved = localStorage.getItem(regMetaKey)
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })

  const [isProvisioned, setIsProvisioned] = useState(() => {
    try {
      return localStorage.getItem(provisionedKey) === "true"
    } catch {
      return false
    }
  })

  const updateStage = (nextStage) => {
    setStage(nextStage)
    try {
      localStorage.setItem(stageKey, nextStage)
    } catch {}
  }

  const [, setTick] = useState(0)
  useEffect(() => {
    const bump = () => setTick((t) => t + 1)
    window.addEventListener("wl-profile-updated", bump)
    return () => window.removeEventListener("wl-profile-updated", bump)
  }, [])

  const liveCompletion = stateInfo?.completionPercentage || 0
  const requiredPct = wl.config?.core?.requireProfileCompletion ?? 100
  const isProfileUnlocked = liveCompletion >= requiredPct

  const [activeTab, setActiveTab] = useState(() => (isProfileUnlocked ? "matches" : "profile"))
  const effectiveCorpTab =
    !isProfileUnlocked && activeTab !== "profile" && activeTab !== "settings"
      ? "profile"
      : activeTab

  useEffect(() => {
    const p = location.pathname
    if (p.includes("/procurement/matches")) setActiveTab("matches")
    else if (p.includes("/procurement/cohorts")) setActiveTab("cohorts")
    else if (p.includes("/procurement/profile")) setActiveTab("profile")
  }, [location.pathname])

  // Enhanced BKX Corporate Dashboard — Exactly 4 Modules (+ Universal Profile)
  const navItems = useMemo(() => {
    const list = [
      {
        id: "profile",
        label: "Universal Profile",
        icon: <User size={17} />,
        mandatory: true,
        enabled: true,
      },
      {
        id: "matches",
        label: "Preferred Suppliers",
        icon: <HeartHandshake size={17} />,
        enabled: wl.isModuleEnabled("preferredMatches") !== false,
      },
      {
        id: "tenders",
        label: "Tenders",
        icon: <FileText size={17} />,
        enabled: wl.isModuleEnabled("tenders") !== false,
      },
      {
        id: "cohorts",
        label: "ESD",
        icon: <Users size={17} />,
        enabled: wl.isModuleEnabled("esdPipeline") !== false,
      },
      {
        id: "funding",
        label: "Funding",
        icon: <Banknote size={17} />,
        enabled: wl.isModuleEnabled("funding") !== false,
      },
      {
        id: "partner_onboarding",
        label: "Partner Onboarding",
        icon: <UserPlus size={17} />,
        enabled: wl.isModuleEnabled("partnerOnboarding") === true,
      },
      {
        id: "settings",
        label: "Settings",
        icon: <Settings size={17} />,
        mandatory: true,
        enabled: true,
      },
    ]
    return list.filter((i) => i.enabled)
  }, [wl])

  const handleResetToLanding = () => {
    setCompanyUser(null)
    setRegistrationMeta(null)
    setIsProvisioned(false)
    setSmeSession(null)
    updateStage(pathway === "sme" ? "sme_auth" : "wizard")
  }

  // ─── PATHWAY B: SME REGISTRATION & STANDARD SME DASHBOARD ───────────────
  if (pathway === "sme" && stage === "sme_auth") {
    return (
      <SmeWhiteLabelAuth
        initialMode={authModeParam}
        onBackToHost={goBackToHostWebsite}
        onAuthSuccess={(smeData) => {
          setSmeSession(smeData)
          try {
            localStorage.setItem(smeSessionKey, JSON.stringify(smeData))
          } catch {}
          // Only route to Dashboard if Universal Profile is complete; otherwise land on My Profile
          setSmeTab(smeProfileComplete && !smeData.isNewUser ? "dashboard" : "profile")
          setStage("sme_portal")
        }}
      />
    )
  }

  if (pathway === "sme" && stage === "sme_portal") {
    const shortName = wl.brand?.shortName || wl.brand?.name || "Portal"
    const isNgo = smeSession?.role === "NonProfit"
    const choseTender = smeSession?.objective === "tender"

    // Standard BIG Marketplace SME tabs (reusing BIG Marketplace's exact pages & submenus)
    const smeNav = [
      { id: "profile", label: "My Profile", icon: <User size={17} />, mandatory: true },
      { id: "documents", label: "My Documents", icon: <FolderOpen size={17} /> },
      { id: "dashboard", label: "My BIG Score", icon: <BarChart size={17} /> },
      {
        id: "applications",
        label: "My Applications",
        icon: <FileText size={17} />,
        subItems: [
          { id: "app-products", label: "Products & Services", icon: <Package size={15} /> },
          { id: "app-funding", label: "Funding & Support", icon: <Banknote size={15} /> },
          { id: "app-advisors", label: "Advisors & Board", icon: <UserCheck size={15} /> },
        ],
      },
      {
        id: "matches",
        label: "My Matches",
        icon: <HeartHandshake size={17} />,
        subItems: [
          { id: "matches-customers", label: "Customers", icon: <Users size={15} /> },
          { id: "matches-suppliers", label: "Suppliers", icon: <Building size={15} /> },
          { id: "matches-funders", label: "Funders", icon: <Banknote size={15} /> },
          { id: "matches-catalysts", label: "Catalysts", icon: <HelpCircle size={15} /> },
          { id: "matches-advisors", label: "Advisors", icon: <UserCheck size={15} /> },
        ],
      },
      {
        id: "growth",
        label: "My Growth Suite",
        icon: <Wrench size={17} />,
        subItems: [
          { id: "growth-overview", label: "Growth Suite Home", icon: <LayoutDashboard size={15} /> },
          { id: "growth-health", label: "Company Health", icon: <Activity size={15} /> },
          { id: "growth-financial", label: "Financial Performance", icon: <TrendingUp size={15} /> },
          { id: "growth-ops", label: "Operational Strength", icon: <Sliders size={15} /> },
          { id: "growth-strategy", label: "Strategy", icon: <ShieldCheck size={15} /> },
          { id: "growth-shop", label: "Growth Tools", icon: <Package size={15} /> },
        ],
      },
      ...(choseTender
        ? [{ id: "tenders", label: "Tenders", icon: <FileText size={17} /> }]
        : []),
      { id: "messages", label: "My Messages", icon: <MessageSquare size={17} /> },
      { id: "calendar", label: "My Calendar", icon: <Calendar size={17} /> },
      { id: "settings", label: "Settings", icon: <Settings size={17} />, mandatory: true },
    ]

    const activeSmeTab =
      !smeProfileComplete && smeTab !== "profile" && smeTab !== "settings"
        ? "profile"
        : smeTab

    return (
      <div className="wl-sme-portal" style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--wl-bg)" }}>
        <style>{`
          .wl-sme-portal {
            --primary-brown: var(--wl-primary);
            --dark-brown: var(--wl-primary-dark);
            --light-brown: var(--wl-text-muted);
            --accent-brown: var(--wl-accent);
          }
          .wl-sme-portal .primary-btn,
          .wl-sme-portal .btn-primary,
          .wl-sme-portal .save-btn,
          .wl-sme-portal .next-btn {
            background-color: var(--wl-primary) !important;
            border-color: var(--wl-primary) !important;
            color: #FFFFFF !important;
          }
          .wl-sme-portal .step-item.active,
          .wl-sme-portal .tab-active {
            border-color: var(--wl-primary) !important;
            color: var(--wl-primary) !important;
          }
        `}</style>

        {/* Corporate-Branded Standard SME Sidebar (Collapsible) */}
        <aside
          style={{
            width: sidebarCollapsed ? "72px" : "255px",
            height: "100vh",
            background: "var(--wl-primary-dark)",
            color: "#FFFFFF",
            display: "flex",
            flexDirection: "column",
            flexShrink: 0,
            boxShadow: "2px 0 12px rgba(0,0,0,0.12)",
            overflow: "hidden",
            transition: "width 0.2s ease",
          }}
        >
          <div
            style={{
              padding: sidebarCollapsed ? "16px 12px" : "16px 18px",
              borderBottom: "1px solid rgba(255,255,255,0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: sidebarCollapsed ? "center" : "space-between",
              gap: "8px",
              flexShrink: 0,
            }}
          >
            {!sidebarCollapsed && (
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", minWidth: 0 }}>
                {wl.brand?.logo ? (
                  <img
                    src={wl.brand.logo}
                    alt={shortName}
                    style={{ height: "28px", objectFit: "contain", alignSelf: "flex-start" }}
                  />
                ) : (
                  <div style={{ fontWeight: 800, fontSize: "1rem" }}>{shortName}</div>
                )}
                <div style={{ fontSize: "0.7rem", color: "var(--wl-accent)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  {isNgo ? "NGO Portal" : "SME Portal"}
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              style={{
                width: "30px",
                height: "30px",
                borderRadius: "6px",
                border: "1px solid rgba(255,255,255,0.2)",
                background: "rgba(255,255,255,0.06)",
                color: "#FFFFFF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              {sidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>
          </div>

          <nav className="wl-sidebar-nav" style={{ padding: "10px 10px", flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "3px" }}>
            {smeNav.map((item) => {
              const hasSub = Array.isArray(item.subItems) && item.subItems.length > 0
              const isSubActive = hasSub && item.subItems.some((sub) => sub.id === activeSmeTab)
              const isActive = activeSmeTab === item.id || isSubActive
              const locked = !item.mandatory && !smeProfileComplete
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    title={item.label}
                    onClick={() => {
                      if (locked) {
                        alert("Please complete your Universal Profile first to unlock this section.")
                        setSmeTab("profile")
                        return
                      }
                      if (hasSub) {
                        if (sidebarCollapsed) {
                          setSmeTab(item.subItems[0].id)
                        } else {
                          setOpenSubmenus((prev) => ({
                            ...prev,
                            [item.id]: !prev[item.id],
                          }))
                          if (!isSubActive) setSmeTab(item.subItems[0].id)
                        }
                        return
                      }
                      setSmeTab(item.id)
                    }}
                    style={{
                      width: "100%",
                      padding: sidebarCollapsed ? "11px 0" : "10px 14px",
                      borderRadius: "8px",
                      border: "none",
                      background: isActive && !hasSub ? "var(--wl-primary)" : "transparent",
                      color: locked ? "rgba(255,255,255,0.45)" : "#FFFFFF",
                      fontWeight: isActive ? 700 : 500,
                      fontSize: "0.84rem",
                      cursor: locked ? "not-allowed" : "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: sidebarCollapsed ? "center" : "space-between",
                      textAlign: "left",
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      {item.icon}
                      {!sidebarCollapsed && <span>{item.label}</span>}
                    </span>
                    {!sidebarCollapsed && locked && <Lock size={13} color="var(--wl-accent)" />}
                    {!sidebarCollapsed && !locked && hasSub && (
                      <ChevronDown
                        size={14}
                        style={{
                          transform: openSubmenus[item.id] ? "rotate(180deg)" : "none",
                          transition: "transform 0.15s ease",
                        }}
                      />
                    )}
                  </button>

                  {hasSub && !sidebarCollapsed && !locked && openSubmenus[item.id] && (
                    <div
                      style={{
                        marginLeft: "18px",
                        paddingLeft: "10px",
                        borderLeft: "1px solid rgba(255,255,255,0.14)",
                        display: "flex",
                        flexDirection: "column",
                        gap: "2px",
                        marginTop: "3px",
                        marginBottom: "4px",
                      }}
                    >
                      {item.subItems.map((sub) => {
                        const subActive = activeSmeTab === sub.id
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => setSmeTab(sub.id)}
                            style={{
                              width: "100%",
                              padding: "8px 12px",
                              borderRadius: "7px",
                              border: "none",
                              background: subActive ? "var(--wl-primary)" : "transparent",
                              color: subActive ? "#FFFFFF" : "rgba(255,255,255,0.78)",
                              fontWeight: subActive ? 700 : 500,
                              fontSize: "0.8rem",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: "9px",
                              textAlign: "left",
                            }}
                          >
                            {sub.icon}
                            <span>{sub.label}</span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </nav>

          <div style={{ padding: "10px", borderTop: "1px solid rgba(255,255,255,0.1)", display: "flex", flexDirection: "column", gap: "8px", flexShrink: 0 }}>
            {!smeProfileComplete && !sidebarCollapsed && (
              <button
                type="button"
                onClick={() => {
                  setSmeProfileComplete(true)
                  try {
                    localStorage.setItem(smeProfileDoneKey, "true")
                  } catch {}
                }}
                style={{
                  width: "100%",
                  padding: "8px 10px",
                  borderRadius: "8px",
                  border: "1px solid var(--wl-accent)",
                  background: "transparent",
                  color: "var(--wl-accent)",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Unlock All Tabs (Profile Done)
              </button>
            )}
            <button
              type="button"
              title="Sign Out"
              onClick={() => {
                setSmeSession(null)
                try {
                  localStorage.removeItem(smeSessionKey)
                } catch {}
                setStage("sme_auth")
              }}
              style={{
                width: "100%",
                padding: "9px 10px",
                borderRadius: "8px",
                border: "1px solid rgba(255,255,255,0.2)",
                background: "transparent",
                color: "#FFFFFF",
                fontSize: "0.8rem",
                fontWeight: 600,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
              }}
            >
              <LogOut size={14} /> {!sidebarCollapsed && "Sign Out"}
            </button>
          </div>
        </aside>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
          <header
            style={{
              height: "62px",
              background: "var(--wl-surface)",
              borderBottom: "1px solid var(--wl-border)",
              padding: "0 28px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div>
              <div style={{ fontSize: "0.94rem", fontWeight: 700, color: "var(--wl-text)" }}>
                Welcome, <span style={{ color: "var(--wl-primary)" }}>{smeSession?.user?.name || "Member"}</span>
              </div>
              {smeSession?.objectiveLabel && (
                <div style={{ fontSize: "0.72rem", color: "var(--wl-text-muted)" }}>
                  Objective: <strong>{smeSession.objectiveLabel}</strong>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={goBackToHostWebsite}
              style={{
                padding: "6px 12px",
                borderRadius: "6px",
                border: "1px solid var(--wl-border)",
                background: "#FFFFFF",
                color: "var(--wl-text)",
                fontSize: "0.75rem",
                fontWeight: 600,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "5px",
              }}
            >
              <Home size={13} /> {shortName} Website
            </button>
          </header>

          <main style={{ flex: 1, overflowY: "auto" }}>
            {activeSmeTab === "profile" && <SmeUniversalProfile />}
            {activeSmeTab === "documents" && <SmeDocuments />}
            {activeSmeTab === "dashboard" && <SmeDashboard />}
            {activeSmeTab === "app-products" && <ProductApplicationManager />}
            {activeSmeTab === "app-funding" && <FundingApplicationManager />}
            {activeSmeTab === "app-advisors" && <AdvisorApplicationManager />}
            {activeSmeTab === "matches-customers" && <CustomerMatchesPage />}
            {activeSmeTab === "matches-suppliers" && <SupplierMatchesPage />}
            {activeSmeTab === "matches-funders" && <FundingMatchesPage />}
            {activeSmeTab === "matches-catalysts" && <SupportProgramMatchesPage />}
            {activeSmeTab === "matches-advisors" && <SMSEAdvisorMatchesPage />}
            {activeSmeTab === "growth-overview" && <GrowthSuiteLanding />}
            {activeSmeTab === "growth-health" && <OverallCompanyHealth />}
            {activeSmeTab === "growth-financial" && <FinancialPerformance />}
            {activeSmeTab === "growth-ops" && <OperationalStrength />}
            {activeSmeTab === "growth-strategy" && <Strategy />}
            {activeSmeTab === "growth-shop" && <ShopToolsPage />}
            {activeSmeTab === "tenders" && choseTender && (
              <PrismTenderModule profile={profile} registrationMeta={smeSession} />
            )}
            {activeSmeTab === "messages" && <SmeMessages />}
            {activeSmeTab === "calendar" && <SmeCalendar />}
            {activeSmeTab === "settings" && <SmeSettings />}
          </main>
        </div>
      </div>
    )
  }

  // ─── PATHWAY A: CORPORATE ADMIN SIGN IN (Direct Access to Corporate Dashboard) ───
  if (pathway === "corporate" && stage === "corporate_signin") {
    const shortName = wl.brand?.shortName || wl.brand?.name || "Corporate"
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "var(--wl-bg)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "440px",
            background: "var(--wl-surface)",
            border: "1px solid var(--wl-border)",
            borderRadius: "16px",
            padding: "32px",
            boxShadow: "0 16px 40px rgba(0,0,0,0.08)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
            {wl.brand?.logo ? (
              <img
                src={wl.brand.logo}
                alt={shortName}
                style={{ height: "38px", objectFit: "contain" }}
              />
            ) : (
              <Building2 size={28} color="var(--wl-primary)" />
            )}
            <div>
              <div style={{ fontSize: "0.7rem", fontWeight: 800, textTransform: "uppercase", color: "var(--wl-primary)" }}>
                Internal Corporate Access
              </div>
              <h2 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 800, color: "var(--wl-text)" }}>
                {shortName} Corporate Sign In
              </h2>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              const userObj = {
                email: corpSignInEmail.trim(),
                name: wl.config?.prefill?.contactName || `${shortName} Corporate Admin`,
                role: "Procurement",
              }
              setCompanyUser(userObj)
              try {
                localStorage.setItem(authKey, JSON.stringify(userObj))
                localStorage.setItem(provisionedKey, "true")
              } catch {}
              setIsProvisioned(true)
              updateStage("dashboard")
            }}
            style={{ display: "flex", flexDirection: "column", gap: "14px" }}
          >
            <div>
              <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, marginBottom: "5px" }}>
                Corporate Work Email
              </label>
              <input
                type="email"
                required
                value={corpSignInEmail}
                onChange={(e) => setCorpSignInEmail(e.target.value)}
                style={{
                  width: "100%",
                  padding: "11px 14px",
                  borderRadius: "8px",
                  border: "1.5px solid var(--wl-border)",
                  fontSize: "0.9rem",
                  boxSizing: "border-box",
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, marginBottom: "5px" }}>
                Password
              </label>
              <input
                type="password"
                required
                value={corpSignInPassword}
                onChange={(e) => setCorpSignInPassword(e.target.value)}
                style={{
                  width: "100%",
                  padding: "11px 14px",
                  borderRadius: "8px",
                  border: "1.5px solid var(--wl-border)",
                  fontSize: "0.9rem",
                  boxSizing: "border-box",
                }}
              />
            </div>

            <button
              type="submit"
              style={{
                width: "100%",
                padding: "12px 16px",
                borderRadius: "8px",
                border: "none",
                background: "var(--wl-primary)",
                color: "#FFFFFF",
                fontWeight: 800,
                fontSize: "0.9rem",
                cursor: "pointer",
                marginTop: "4px",
              }}
            >
              Sign In to Corporate Dashboard
            </button>
          </form>

          <div
            style={{
              marginTop: "18px",
              paddingTop: "16px",
              borderTop: "1px solid var(--wl-border)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "0.78rem",
            }}
          >
            <button
              type="button"
              onClick={goBackToHostWebsite}
              style={{
                background: "none",
                border: "none",
                color: "var(--wl-text-muted)",
                cursor: "pointer",
                fontWeight: 600,
                padding: 0,
              }}
            >
              ← Back to {shortName}
            </button>
            <button
              type="button"
              onClick={() => updateStage("wizard")}
              style={{
                background: "none",
                border: "none",
                color: "var(--wl-primary)",
                cursor: "pointer",
                fontWeight: 700,
                textDecoration: "underline",
                padding: 0,
              }}
            >
              Set up corporate profile
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ─── STAGE 2: 4-STEP REGISTRATION & DASHBOARD PREP WIZARD ────────────────
  if (stage === "wizard") {
    return (
      <>
        <WhiteLabelWizard
          companyUser={companyUser}
          onBackToLanding={goBackToHostWebsite}
          onFinishProvisioning={(meta) => {
            if (meta) {
              setRegistrationMeta(meta)
              try {
                localStorage.setItem(regMetaKey, JSON.stringify(meta))
              } catch {}
            }
            setIsProvisioned(true)
            try {
              localStorage.setItem(provisionedKey, "true")
            } catch {}

            // Route directly to the component matching the selected objective (SME Priority)
            const obj = meta?.selectedObjective || profile?.objectives?.primaryObjective
            if (obj === "tender" && wl.isModuleEnabled("tenders") !== false) setActiveTab("tenders")
            else if (obj === "esd_programme" && wl.isModuleEnabled("esdPipeline") !== false) setActiveTab("cohorts")
            else if (obj === "capital_funding" && wl.isModuleEnabled("funding") !== false) setActiveTab("funding")
            else if (wl.isModuleEnabled("preferredMatches") !== false) setActiveTab("matches")
            else setActiveTab("profile")

            updateStage("dashboard")
          }}
        />
        <SupervisorControlBar onDataWiped={handleResetToLanding} />
      </>
    )
  }

  // ─── STAGE 3: HOST-BRANDED DASHBOARD (Zero "Welcome to BIG Marketplace" text) ───
  const shortName = wl.brand?.shortName || "Sibanye"
  const orgName =
    profile?.organisation?.tradingName ||
    profile?.organisation?.registeredName ||
    shortName

  const contactPerson =
    registrationMeta?.contactPerson ||
    profile?.organisation?.primaryContact?.name ||
    companyUser?.name ||
    "Portal Member"

  const activeUserRoleLabel = "Corporate Dashboard"

  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--wl-bg)" }}>
      <style>{`
        .wl-root button[style*="#4A352F"] {
          background-color: var(--wl-primary) !important;
        }
        .wl-root div[style*="background: rgb(74, 53, 47)"],
        .wl-root div[style*="background: #4A352F"] {
          background: var(--wl-primary) !important;
        }
      `}</style>

      {/* Host-Branded Sidebar (Collapsible) */}
      <aside
        style={{
          width: sidebarCollapsed ? "72px" : "265px",
          height: "100vh",
          background: "var(--wl-primary-dark)",
          color: "#FFFFFF",
          display: "flex",
          flexDirection: "column",
          flexShrink: 0,
          boxShadow: "2px 0 12px rgba(0,0,0,0.12)",
          overflow: "hidden",
          transition: "width 0.2s ease",
        }}
      >
        <div
          style={{
            padding: sidebarCollapsed ? "16px 12px" : "18px 16px",
            borderBottom: "1px solid rgba(255,255,255,0.1)",
            display: "flex",
            alignItems: "center",
            justifyContent: sidebarCollapsed ? "center" : "space-between",
            gap: "10px",
          }}
        >
          {!sidebarCollapsed && (
            <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "10px",
                  background: "var(--wl-accent)",
                  color: "var(--wl-primary-dark)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 800,
                  fontSize: "0.95rem",
                  flexShrink: 0,
                }}
              >
                {shortName.slice(0, 2).toUpperCase()}
              </div>
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: "0.88rem",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {orgName}
                </div>
                <div
                  style={{
                    fontSize: "0.66rem",
                    color: "var(--wl-accent)",
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    fontWeight: 700,
                  }}
                >
                  {shortName} {activeUserRoleLabel}
                </div>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            style={{
              width: "30px",
              height: "30px",
              borderRadius: "6px",
              border: "1px solid rgba(255,255,255,0.2)",
              background: "rgba(255,255,255,0.06)",
              color: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            {sidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        <nav
          className="wl-sidebar-nav"
          style={{
            padding: "12px 10px",
            flex: 1,
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: "4px",
          }}
        >
          {navItems.map((item) => {
            const locked = !item.mandatory && !isProfileUnlocked
            const isActive = effectiveCorpTab === item.id

            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                onClick={() => {
                  if (locked) {
                    alert(
                      `Complete your Universal Profile (${requiredPct}%) first to unlock ${item.label}.`
                    )
                    setActiveTab("profile")
                    return
                  }
                  setActiveTab(item.id)
                  navigate("/")
                }}
                style={{
                  width: "100%",
                  padding: sidebarCollapsed ? "11px 0" : "10px 14px",
                  borderRadius: "8px",
                  border: "none",
                  background: isActive ? "var(--wl-primary)" : "transparent",
                  color: locked ? "rgba(255,255,255,0.42)" : "#FFFFFF",
                  fontWeight: isActive ? 700 : 500,
                  fontSize: "0.84rem",
                  cursor: locked ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: sidebarCollapsed ? "center" : "space-between",
                  textAlign: "left",
                }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  {item.icon}
                  {!sidebarCollapsed && <span>{item.label}</span>}
                </span>
                {!sidebarCollapsed && locked && <Lock size={13} color="var(--wl-accent)" />}
                {!sidebarCollapsed && item.id === "profile" && (
                  <span
                    style={{
                      fontSize: "0.65rem",
                      padding: "2px 6px",
                      borderRadius: "10px",
                      background: isProfileUnlocked ? "#2E7D32" : "var(--wl-accent)",
                      color: isProfileUnlocked ? "#FFFFFF" : "var(--wl-primary-dark)",
                      fontWeight: 700,
                    }}
                  >
                    {liveCompletion}%
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        {/* Host Storage & Visibility Footer */}
        {!sidebarCollapsed && (
          <div
            style={{
              margin: "10px",
              padding: "10px 12px",
              borderRadius: "8px",
              background: "rgba(255,255,255,0.06)",
              fontSize: "0.72rem",
              flexShrink: 0,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700, marginBottom: "4px" }}>
              <Globe size={13} color={wl.isOptedIn ? "#81C784" : "var(--wl-accent)"} />
              <span>
                {wl.isOptedIn ? "Visibility: Ecosystem Opt-In" : `Visibility: Private to ${shortName}`}
              </span>
            </div>
            <div style={{ color: "rgba(255,255,255,0.68)", fontSize: "0.68rem" }}>
              DB Mode: <strong>{wl.databaseMode.toUpperCase()}</strong> • Env:{" "}
              <strong>{wl.environment.toUpperCase()}</strong>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        {/* 100% Host-Branded Header */}
        <header
          style={{
            height: "64px",
            background: "var(--wl-surface)",
            borderBottom: "1px solid var(--wl-border)",
            padding: "0 32px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <Building2 size={20} color="var(--wl-primary)" />
            <div>
              <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--wl-text)" }}>
                Welcome to {shortName}, <span style={{ color: "var(--wl-primary)" }}>{contactPerson}</span>
              </div>
              <div style={{ fontSize: "0.72rem", color: "var(--wl-text-muted)" }}>
                {wl.brand?.name} • {wl.brand?.tagline}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button
              type="button"
              onClick={goBackToHostWebsite}
              style={{
                padding: "6px 12px",
                borderRadius: "6px",
                border: "1px solid var(--wl-border)",
                background: "#FFFFFF",
                color: "var(--wl-text)",
                fontSize: "0.75rem",
                fontWeight: 600,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "5px",
              }}
            >
              <Home size={13} /> {shortName} Website
            </button>

            <button
              type="button"
              onClick={() => updateStage("wizard")}
              style={{
                padding: "6px 12px",
                borderRadius: "6px",
                border: "1px solid var(--wl-border)",
                background: "#FFFFFF",
                color: "var(--wl-text)",
                fontSize: "0.75rem",
                fontWeight: 600,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "5px",
              }}
            >
              <Sliders size={13} /> Registration Flow
            </button>

            <span
              style={{
                padding: "5px 10px",
                borderRadius: "20px",
                fontSize: "0.72rem",
                fontWeight: 700,
                background: wl.isOptedIn ? "#E8F5E9" : "var(--wl-accent-light)",
                color: wl.isOptedIn ? "#1B5E20" : "var(--wl-primary-dark)",
                display: "flex",
                alignItems: "center",
                gap: "5px",
              }}
            >
              <ShieldCheck size={13} />
              {wl.databaseMode === "dedicated" ? "Dedicated DB" : "Shared DB"} •{" "}
              {wl.isOptedIn ? "Opted-In" : "Private"}
            </span>
          </div>
        </header>

        <main style={{ flex: 1, overflowY: "auto" }}>
          {effectiveCorpTab === "profile" && <BuyerUniversalProfile />}
          {effectiveCorpTab === "matches" && <MatchedSuppliersPage />}
          {effectiveCorpTab === "tenders" && (
            <PrismTenderModule profile={profile} registrationMeta={registrationMeta} />
          )}
          {effectiveCorpTab === "cohorts" && <ESDCohortWorkspace />}
          {effectiveCorpTab === "funding" && <CorporateFundingModule />}
          {effectiveCorpTab === "partner_onboarding" && <CorporatePartnershipsModule />}
          {effectiveCorpTab === "settings" && <CorporateSettingsModule />}
        </main>
      </div>

      <SupervisorControlBar onDataWiped={handleResetToLanding} />
    </div>
  )
}

export default function WhiteLabelApp({ customConfig = null }) {
  const [externalConfig, setExternalConfig] = useState(() => {
    if (customConfig) return customConfig
    if (typeof window !== "undefined") {
      const tenantParam = new URLSearchParams(window.location.search).get("tenant")
      if (tenantParam) {
        return { ...defaultTenantConfig, tenantId: tenantParam }
      }
    }
    return defaultTenantConfig
  })

  useEffect(() => {
    if (typeof window === "undefined") return
    const onMessage = (event) => {
      const data = event.data
      if (data && data.type === "BIG_WHITELABEL_CONFIG" && data.config?.tenantId) {
        setExternalConfig(data.config)
      }
    }
    window.addEventListener("message", onMessage)
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: "BIG_WHITELABEL_READY" }, "*")
    }
    return () => window.removeEventListener("message", onMessage)
  }, [])

  return (
    <WhiteLabelProvider key={externalConfig.tenantId} config={externalConfig}>
      <BrowserRouter>
        <WhiteLabelJourneyRouter />
      </BrowserRouter>
    </WhiteLabelProvider>
  )
}

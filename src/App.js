"use client"
import { useState, useEffect } from "react"
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useParams, useNavigate } from "react-router-dom"
import "./App.css"
import styles from "./AdminLayout.module.css"
import HomeHeader from "./main_pages/SMEs/HomeHeader"
import { useAuth } from "./context/useAuth"
import ProtectedRoute from "./context/ProtectedRoute"
import EmailVerification from "./EmailVerification"
import CMFCalendar from "./cmf/CMFCalendar/CMFCalendar"

// Admin Components
import PortalMemory from "./components/PortalMemory"
import AdminSidebar from "./admin/layout/AdminSidebar"
import AdminHeader from "./admin/layout/AdminHeader"
import AdminDashboard from "./admin/pages/AdminDashboard"
import AllSMEs from "./admin/pages/AllSMEs"
import AllInvestors from "./admin/pages/AllInvestors"
import AllCatalysts from "./admin/pages/AllCatalysts"
import AllAdvisors from "./admin/pages/AllAdvisors"
import DocumentManagement from "./admin/pages/growth-tools-purchased"
import AdminSettings from "./admin/pages/AdminSettings"
import AcceptInvitation from "./smses/AcceptInvitation"
import AllInterns from "./admin/pages/AllInterns"
import AllSponsors from "./admin/pages/AllSponsors"
import Subscriptions from "./admin/pages/Subscriptions"
import QRCodes from "./admin/pages/QRCodes"
import CardLandingPage from "./admin/pages/CardLandingPage"
// Admin Settings Subcategory Components
import ArticleManagement from "./admin/pages/ArticleManagement"
import OpportunityConsole from "./opportunities/AdminConsole"
import AdvisorVerificationAdmin from "./advisors/AdvisorVerification/AdvisorVerificationAdmin"
import VenturesAdmin from "./ventures/VenturesAdmin";
import IdeasAdmin from "./ventures/IdeasAdmin";
import MarketingStudio from "./growthTools/MarketingStudio";
import MyWebsite from "./website/MyWebsite";
import { FundingRequestRoute as SmeFundingRequestRoute, FundingRequestMatches as SmeFundingRequestMatches, FundingApplyRoute as SmeFundingApplyRoute } from "./funding/sme/FundingPages";
import MarketPulse from "./growthTools/MarketPulse";
import { IdeasLanding, IdeaWizard, IdeaTeaser, MyIdeas, OpportunitiesPublic } from "./ventures/IdeasPages";
// Add these after the Solutions imports (around line 40-50)
import MatchingInfrastructure from "./main_pages/BIGInfrastructure/MatchingInfrastructure";
import GrowthSuite from "./main_pages/BIGInfrastructure/GrowthSuite";
import NotFound from "./main_pages/NotFound"
import "./main_pages/publicPhone.css"
import SupplyEngine from "./main_pages/BIGInfrastructure/SupplyEngine"
import SolutionsCapitalMarket from "./main_pages/Solutions/SolutionsCapitalMarket";
import HowItWorksCapitalMarket from "./main_pages/HowItWorksCapitalMarket";
import InfrastructurePage from "./main_pages/BIGInfrastructure/InfrastructurePage";

import AdminUsers from "./admin/pages/AdminUserManagement"
import ApprovalWorkflows from "./admin/pages/ApprovalWorkflows"
import PaymentGateway from "./admin/pages/PaymentGatewaySettings"
import EmailTemplates from "./admin/pages/EmailTemplates"
import SystemConfig from "./admin/pages/SystemConfigurations"
import BackupExport from "./admin/pages/BackupExportData"
import ProfilePrivacyMove from "./admin/pages/ProfilePrivacyMove"
import Delivery from "./admin/pages/Delivery"
import AdminGovernance from "./admin/pages/AdminGovernance"
import Growth from "./admin/pages/Growth"
import PartnersEcosystem from "./admin/pages/PartnersEcosystem"
import ProductPlatform from "./admin/pages/ProductPlatform"
import TechArchitecture from "./admin/pages/TechArchitecture"
import QATesting from "./admin/pages/qatesting"
import Team from "./admin/pages/Team"
import OperationsInternal from "./admin/pages/OperationsInternal"
import UsersMarketplace from "./admin/pages/UsersMarketplace"
import PilotsCaseStudies from "./admin/pages/PilotsCaseStudies"
import ReportingAnalytics from "./admin/pages/ReportingAnalytics"
import Archive from "./admin/pages/Archive"
import InvestorSettings from "./Investor/Settings/Setttings"
import CatalystSettings from "./catalyst/CatalystSettings/supportSettings"

// Solutions Pages
import SolutionsOverview from "./main_pages/Solutions/SolutionsOverview"
import SolutionsSMSEs from "./main_pages/Solutions/SolutionsSMSEs"
import SolutionsInvestors from "./main_pages/Solutions/SolutionsInvestors"
import SolutionsCorporates from "./main_pages/Solutions/SolutionsCorporates"
import SolutionsCatalysts from "./main_pages/Solutions/SolutionsCatalysts"
import SolutionsGraduates from "./main_pages/Solutions/SolutionsGraduates"
import SolutionsAdvisors from "./main_pages/Solutions/SolutionsAdvisors"
import SolutionsAssociations from "./main_pages/Solutions/SolutionsAssociations" 

// Billing and Payment Components
import MySubscriptions from "./smses/BillingInformation/subscriptions"
import PlansPage from "./billing/PlansPage"
import InvestorsSubscriptions from "./Investor/BillingAndPayments/subscriptions"
import BillingInfoInvestors from "./Investor/BillingAndPayments/billing-info"
import BillingHistoryInvestor from "./Investor/BillingAndPayments/billing-history"
import BillingHistorySMSE from "./smses/BillingInformation/billing-history"
import BillingInformationSMSE from "./smses/BillingInformation/billing-info"
import CatalystDocuments from "./catalyst/CatalystDocuments/support-documents"

// Layout Components
import SMESidebar from "./smses/Sidebar/Sidebar"
import InvestorSidebar from "./Investor/Sidebar/InvestorSidebar"
import SupportProgramSidebar from "./catalyst/CatalystSidebar/AcceleratorSidebar"
import SMSEHeader from "./smses/DashboardHeader/SMSEHeader"
import InvestorHeader from "./Investor/Header/InvestorHeader"
import SupportProgramHeader from "./catalyst/CatalystProgramHeader/CatalystHeader"
import AdvisorHeader from "./advisors/AdvisorHeader/advisorHeader"
import Documents from "./Investor/Documents"
import BetaSignupForm from "./BetaForm"
import AdvisorClients from "./advisors/AdvisorClients/AdvisorClients"

// Intern Components
import InternSidebar from "./Interns/sidebar/sidebar"
import InternDashboard from "./Interns/InternDashboard/intern-dashboard"
import InternHome from "./Interns/home/InternHome"
import InternHeader from "./Interns/Header/header"
import InternCalendar from "./Interns/calender/calendar"
import InternCalendarPage from "./Interns/calender/InternCalendarPage"
import InternDocuments from "./Interns/MyDocuments/intern-documents"
import InternMatches from "./Interns/MyMatches/matches"
import { InternDealflow } from "./Interns/MyMatches/intern-deal-flow-pipeline"
import { InternTable } from "./Interns/MyMatches/intern-table"
import Instructions from "./Interns/UniversalProfileIntern/Instructions"
// Intern Universal Profile Components
import InternUniversalProfile from "./Interns/UniversalProfileIntern/universalProfile"
import InternPersonalOverview from "./Interns/UniversalProfileIntern/PersonalOverview"
import InternAcademicOverview from "./Interns/UniversalProfileIntern/AcademicOverview"
import InternExperienceTrack from "./Interns/UniversalProfileIntern/Experience&TrackRecord"
import InternSkillsInterests from "./Interns/UniversalProfileIntern/Skills&Interests"
import InternProgramAffiliation from "./Interns/UniversalProfileIntern/ProgramAffiliation"
import InternRequiredDocuments from "./Interns/UniversalProfileIntern/RequiredDocuments"
import InternDeclarationConsent from "./Interns/UniversalProfileIntern/Declaration&Consent"
// Intern Application Components
import InternApplicationManager from "./smses/InternApplication/InternApplicationManager"
import InternJobOverview from "./smses/InternApplication/JobOverview"
import InternInternshipRequest from "./smses/InternApplication/InternshipRequest"
import InternMatchingAgreement from "./smses/InternApplication/MatchingAgreement"
// Intern Matches Components
import { InternDealflowPage } from "./smses/MyInternMatch/intern-deal-flow-pipeline"
import { InternInsightsPage } from "./smses/MyInternMatch/intern-insights"
import { InternTablePage } from "./smses/MyInternMatch/intern-table"

// Program Sponsor Components
import ProgramSponsorSidebar from "./program_sponsor/sidebar/ProgramSponsorSidebar"
import ProgramSponsorHeader from "./program_sponsor/header/ProgramSponsorHeader"
import ProgramSponsorCalendar from "./program_sponsor/Calender/calendar"
import ProgramSponsorMessages from "./program_sponsor/messages/message"
import ProgramSponsorSettings from "./program_sponsor/settings/settings"
import ProgramSponsorMatchesPage from "./program_sponsor/Matches/program-sponsor-matches"
import ProgramSponsorDocuments from "./program_sponsor/MyDocuments/program-sponsor-documents"
import { ProgramSponsorDealflow } from "./program_sponsor/Matches/program-sponsor-deal-flow-pipeline"
import { ProgramSponsorInsights } from "./program_sponsor/ProgramInsights/programInsights"
import { ProgramSponsorInternTable } from "./program_sponsor/Matches/program-sponsor-intern-table"
// Program Sponsor Universal Profile Components
import ProgramSponsorUniversalProfile from "./program_sponsor/UniversalProfile/universalProfile"
import ProgramSponsorInstructions from "./program_sponsor/UniversalProfile/Instructions"
import ProgramSponsorContactDetails from "./program_sponsor/UniversalProfile/ContactDetails"
import ProgramSponsorDeclarationConsent from "./program_sponsor/UniversalProfile/DeclarationConsent"
import ProgramSponsorEntityOverview from "./program_sponsor/UniversalProfile/EntityOverview"
import ProgramSponsorProgramDetails from "./program_sponsor/UniversalProfile/ProgramDetails"

// Advisor Profile Components
import AdvisorProfile from "./advisors/AdvisorProfile/advisor-profile"
import ProfileTracker from "./advisors/AdvisorProfile/advisorTracker"
import PersonalProfessionalOverview from "./advisors/AdvisorProfile/PersonalProfessional"
import ContactDetails from "./advisors/AdvisorProfile/Contacts"
import SelectionCriteria from "./advisors/AdvisorProfile/SelectionCriteria"
import ProfessionalCredentials from "./advisors/AdvisorProfile/ProfessionalCredentialss"
import RequiredDocuments from "./advisors/AdvisorProfile/RequiredDocuments"
import DeclarationConsent from "./advisors/AdvisorProfile/Consent"

// ─── Associator Components ────────────────────────────────────────────────────
import AssociateHeader from "./associator/AssociateHeader/header"
import AssociateSidebar from "./associator/AssociateSidebar/sidebar"
import AssociatorDashboard from "./associator/MyDashboard/dashboard"
import AssociatorMatches from "./associator/MyMatches/matches"
import AssociatorEcosystem from "./associator/MyMemberEcosystem/ecosystem"
import AssociatorMessages from "./associator/MyMessages/messages"
import AssociatorCalendar from "./associator/MyCalender/calender"
import AssociatorDocuments from "./associator/MyDocuments/documents"
import AssociatorBillings from "./associator/MyBillings/billings"
import AssociatorPortfolio from "./associator/MyPortfolios/portfolio"
import AssociatorInsights from "./associator/BigInsights/insights"
import AssociateSettings from "associator/Settings/settings"
// Associator Universal Profile Components
import AssociatorUniversalProfile from "./associator/UniversalProfile/AssociatorUniversalProfile"
import AssociatorInstructions from "./associator/UniversalProfile/Instructions"
import AssociatorEntityOverview from "./associator/UniversalProfile/EntityOverview"
import AssociatorContactDetails from "./associator/UniversalProfile/ContactDetails"
import AssociatorDeclarationConsent from "./associator/UniversalProfile/DeclarationConsent"
// Associator Ecosystem Pages
import SMSEEcosystem from "./associator/MyMemberEcosystem/SMSEEcosystem"
import InvestorEcosystem from "./associator/MyMemberEcosystem/InvestorEcosystem"
import AdvisorEcosystem from "./associator/MyMemberEcosystem/AdvisorEcosystem"
import CatalystEcosystem from "./associator/MyMemberEcosystem/CatalystEcosystem"
// Associator Admin Dashboard Sub-pages (New)
import AssociationSubscriptions from "./associator/MyDashboard/Subscriptions"
import AssociationAdminGovernance from "./associator/MyDashboard/AdminGovernance"
import AssociationUsersMarketplace from "./associator/MyDashboard/UsersMarketplace"
import AssociationPilotsCaseStudies from "./associator/MyDashboard/PilotsCaseStudies"
import AssociationSurveys from "./associator/MyDashboard/Surveys"
// ─────────────────────────────────────────────────────────────────────────────

// CMF Components
import CMFSidebar from "./cmf/CMFSidebar/CMFSidebar"
import CMFHeader from "./cmf/CMFHeader/CMFHeader"
import CMFUniversalProfile from "./cmf/CMFUniversalProfile/CMFUniversalProfile"
import CMFMatches from "./cmf/CMFMatches/CMFMatches"
import { CMFMatchesProvider } from "./cmf/CMFMatches/CMFMatchesContext"
import CMFCohorts from "./cmf/CMFCohorts/CMFCohorts"
import CMFDocuments from "./cmf/CMFDocuments/CMFDocuments"
import CMFOnboardProfile from "./cmf/CMFOnboardProfile/CMFOnboardProfile"
import CMFBillingInfo from "./cmf/CMFBillingAndPayments/billing-info"
import CMFSubscriptions from "./cmf/CMFBillingAndPayments/subscriptions"
import CMFBillingHistory from "./cmf/CMFBillingAndPayments/billing-history"

// Procurement Components
import ProcurementLayout from "./procurement/Layout/ProcurementLayout"
import PrismHome from "./procurement/Home/PrismHome"
import MatchedSuppliersPage from "./procurement/MatchedSuppliers/MatchedSuppliersPage"
import BuyerUniversalProfile from "./procurement/UniversalProfile/BuyerUniversalProfile"
import InteractionsPage from "./procurement/Interactions/InteractionsPage"
import ESDCohortWorkspace from "./procurement/ESDCohorts/ESDCohortWorkspace"
import AuditReportsPage from "./procurement/Reports/AuditReportsPage"
import ProcurementSettingsPage from "./procurement/Settings/ProcurementSettingsPage"
import ProcurementRequestsPage from "./procurement/ProcurementWorkflow/ProcurementRequestsPage"
import ProcurementMessages from "./procurement/Messages/ProcurementMessages"

// Public Pages
import LandingPage from "./main_pages/LandingPage"
import HowItWorks from "./main_pages/HowItWorks"
import BigScorePage from "./main_pages/BIGScorePage"
import HowItWorksSMSE from "./main_pages/HowItWorksSMSE"
import HowItWorksCatalysts from "./main_pages/HowItWorksCatalysts"
import HowItWorksCorporates from "./main_pages/HowItWorksCoporate"
import HowItWorksInvestors from "./main_pages/HowItWorksInvestor"
import HowItWorksAdvisors from "./main_pages/HowItWorksAdvisor"
import HowItWorksInterns from "main_pages/HowItWorksInterns"
import HomeContactFormPage from "./main_pages/SMEs/HomeContact"
import FAQPage from "./main_pages/FAQs"
import HowItWorksAssociations from "./main_pages/HowItWorksAssociations"

import HomePage from "./main_pages/SMEs/HomePage"
import ContactPage from "./main_pages/Contact"
import InsightsPage from "./main_pages/Insights"
import Article1 from "./main_pages/Articles/Article1"
import HomeBIGScorePage from "./main_pages/SMEs/HomeBIGscore"
import HomeHowItWorks from "./main_pages/SMEs/HomeHowItWorks"
import HomeInsightsPage from "./main_pages/SMEs/HomeInsights"
import HomeFAQPage from "./main_pages/SMEs/HomeFAQs"
import BIGScoreInvestor from "./main_pages/Investors/BIGScore"
import HomePageInvestor from "./main_pages/Investors/HomePage"
import ContactFormInvestor from "./main_pages/Investors/Contact"
import InsightsInvestor from "./main_pages/Investors/Insights"
import HowItWorksInvestor from "./main_pages/Investors/HowItWorks"
import FAQPageInvestor from "./main_pages/Investors/FAQInvestors"
import HeaderInvestor from "./main_pages/Investors/HeaderInvestors"
import FAQsAdvisor from "main_pages/Advisors/FAQsAdvisor"
import ContactAdvisor from "main_pages/Advisors/ContactAdvisor"
import InsightsAdvisor from "main_pages/Advisors/InsightsAdvisor"
import HowWorksAdvisors from "main_pages/Advisors/HowWorksAdvisor"
import BIGscoreAdvisor from "main_pages/Advisors/BIGscoreAdvisor"
import HeaderAdvisor from "main_pages/Advisors/HeaderAdvisor"
import HomePageInterns from "main_pages/Interns/HomePageInterns"
import FAQsInterns from "main_pages/Interns/FAQsInterns"
import ContactInterns from "main_pages/Interns/ContactInterns"
import InsightsInterns from "main_pages/Interns/InsightsInterns"
import HowWorksInterns from "main_pages/Interns/HowWorksInterns"
import BIGscoreInterns from "main_pages/Interns/BIGscoreInterns"
import HeaderInterns from "main_pages/Interns/HeaderInterns"
import HomePageCatalysts from "main_pages/Catalysts/HomePageCatalysts"
import FAQsCatalysts from "main_pages/Catalysts/FAQsCatalysts"
import ContactCatalysts from "main_pages/Catalysts/ContactCatalysts"
import InsightsCatalysts from "main_pages/Catalysts/InsightsCatalysts"
import HowWorksCatalysts from "main_pages/Catalysts/HowWorksCatalysts"
import BIGscoreCatalysts from "main_pages/Catalysts/BIGscoreCatalysts"
import HeaderCatalysts from "main_pages/Catalysts/HeaderCatalysts"
import HomePageProgram from "main_pages/ProgramSponsor/HomePageProgram"
import FAQsProgram from "main_pages/ProgramSponsor/FAQsProgram"
import ContactProgram from "main_pages/ProgramSponsor/ContactProgram"
import InsightsProgram from "main_pages/ProgramSponsor/InsightsProgram"
import HowWorksProgram from "main_pages/ProgramSponsor/HowWorksProgram"
import BIGscoreProgram from "main_pages/ProgramSponsor/BIGscoreProgram"
import HeaderProgram from "main_pages/ProgramSponsor/HeaderProgram"
import BookSession from "main_pages/BookSession"
import HomePageAdvisor from "main_pages/Advisors/HomePageAdvisor"
import CharmSchool from "main_pages/CSI"

// Auth Components
import AuthForm from "./smses/LoginRegister"
import LoginRegister from "./smses/LoginRegister"
import RetrieveAccount from "./smses/RetrieveAccount"
import { Dashboard as InvestorDashboard } from "./Investor/InvestorDashboard/InvestorDashboard"

// Protected Pages
import { Dashboard } from "./smses/SMSEDashboard/Dashboard"
import Profile from "./smses/UniversalProfile/UniversalProfile"
import FindMatches from "./smses/MyMatches/FindMatches"
import MyDocuments from "./smses/MyDocuments/myDocuments"
import DonorReadiness from "./smses/ngo/DonorReadiness"
import NgoGrowthSuiteGate from "./smses/ngo/NgoGrowthSuiteGate"
import ObjectiveRouteGate from "./smses/ObjectiveRouteGate"
import GrowthEnabler from "./smses/MyGrowthTools/shop"

import Messages from "./smses/Messages/Messages"
import Calendar from "./smses/MyCalender/Calendar"
import Settings from "./smses/Settings/Settings"

// SME Universal Profile Components
import SMEProfileTracker from "./smses/UniversalProfile/profile-tracker"
import SMEInstructions from "./smses/UniversalProfile/instructions"
import SMEEntityOverview from "./smses/UniversalProfile/entity-overview"
import SMEOwnershipManagement from "./smses/UniversalProfile/ownership-management"
import SMEContactDetails from "./smses/UniversalProfile/contact-details"
import SMELegalCompliance from "./smses/UniversalProfile/legal-compliance"
import SMEProductsServices from "./smses/UniversalProfile/products-services"
import SMEHowDidYouHear from "./smses/UniversalProfile/how-did-you-hear"
import SMEDeclarationConsent from "./smses/UniversalProfile/declaration-consent"
import RegistrationSummary from "./smses/UniversalProfile/registration-summary"
import ProfileSummary from "./smses/Documents"

// Investor Universal Profile Components
import InvestorUniversalProfile from "./Investor/InvestorUniversalProfile/InvestorUniversalProfile"
import InvestorProfileTracker from "./Investor/InvestorUniversalProfile/ProfileTracker"
import InvestorInstructions from "./Investor/InvestorUniversalProfile/Instructions"
import InvestorEntityOverview from "./Investor/InvestorUniversalProfile/FundManageOverview"
import InvestorOwnershipManagement from "./Investor/InvestorUniversalProfile/GeneralInvestmentPreference"
import InvestorContactDetails from "./Investor/InvestorUniversalProfile/ContactDetails"
import InvestorLegalCompliance from "./Investor/InvestorUniversalProfile/LegalCompliance"
import InvestorProductsServices from "./Investor/InvestorUniversalProfile/FundDetails"
import InvestorHowDidYouHear from "./Investor/InvestorUniversalProfile/ApplicationBrief"
import InvestorDeclarationConsent from "./Investor/InvestorUniversalProfile/DeclarationConsent"
import InvestorMessages from "./Investor/InvestorMessages/Messages"
import InvestorCalendar from "./Investor/Calender/InvestorCalendar"
import MyInvestments from "./Investor/MyInvestment/MyInvestments"

// Accelerator Programs Universal Profile Components
import CatalystUniversalProfile from "./catalyst/CatalystUniversalProfile/catalyst-universal-profile"
import CatalystInstructions from "./catalyst/CatalystUniversalProfile/catalyst-instructions"
import CatalystEntityOverview from "./catalyst/CatalystUniversalProfile/catalyst-entity-overview"
import CatalystContactDetails from "./catalyst/CatalystUniversalProfile/catalyst-contact-details"
import CatalystApplicationBrief from "./catalyst/CatalystUniversalProfile/catalyst-application-brief"
import CatalystMatchingPreference from "./catalyst/CatalystUniversalProfile/catalyst-matching-preference"
import CatalystDeclarationConsent from "./catalyst/CatalystUniversalProfile/catalyst-declaration-consent"
import CatalystCohorts from "./catalyst/MyCohorts/MyCohorts"
import CatalystInvestments from "./catalyst/MyInvestment/MyInvestments"

// Application Components
import FundingApplication from "./smses/FundingApplication/FundingApplication"
import FundingApplicationManager from "./smses/FundingApplication/FundingApplicationManager"
import ProductApplication from "./smses/ProductApplication/ProductApplication"
import ProductApplicationManager from "./smses/ProductApplication/ProductApplicationManager"
import AdvisoryApplication from "./smses/AdvisorApplication/AdvisorApplication"
import ArticleDetailPage from "./main_pages/ArticleDetailPage";
// Matches Components
import MatchesPage from "./Investor/MyMatches/investor-matches"
import { RequestFunding, RequestProductsServices, RequestAdvisors, RequestInterns, OpportunityCustomers, OpportunityTenders, OpportunityFunding, OpportunitySupport, OpportunityEvents, OpportunityVentures, MovedTo } from "./smses/Hub/RequestsOpportunities"

// Growth Tools Components
import GrowthSuiteLanding from "./smses/MyGrowthTools/Growthsuitelanding"
import OverallCompanyHealth from "./smses/MyGrowthTools/OverallCompanyHealth"
import ShopToolsPage from "./smses/MyGrowthTools/shop"
import MyToolsPage from "./smses/MyGrowthTools/my-tools"
import Strategy from "./smses/MyGrowthTools/Strategy"
import FinancialPerformance from "./smses/MyGrowthTools/FinancialPerformance"
import CapitalStructure from "./smses/MyGrowthTools/CapitalStructure"
import OperationalStrength from "./smses/MyGrowthTools/OperationalStrength"
import People from "./smses/MyGrowthTools/People"
import SocialImpact from "./smses/MyGrowthTools/SocialImpact"
import MarketingSales from "./smses/MyGrowthTools/MarketingSale"
import RiskManagement from "./smses/MyGrowthTools/RiskManagement"
import GovernanceCalendar from "smses/MyGrowthTools/GovernanceCalendar"
import MosPreview from "mos/preview/MosPreview"
import MosReturnBar from "mos/preview/MosReturnBar"
import RapsActions from "smses/MyGrowthTools/RapsActions"
import RapsOverview from "smses/MyGrowthTools/RapsOverview"

// ─── Digital Twin — Heavy Industry Module (Phases 1–6 + Option 1A) ──────────
import DigitalTwinHome from "./digitalTwin/components/DigitalTwinHome"
import DigitalTwinDashboard from "./digitalTwin/components/DigitalTwinDashboard"
// ─────────────────────────────────────────────────────────────────────────────

// ─── Funding Application Module (Phases 1–6) ────────────────────────────────
import FundingRequestWizard from "./funding/components/FundingRequestWizard"
import InvestorSetup from "./funding/components/investor/InvestorSetup"
import MatchingPage from "./funding/components/matching/MatchingPage"
import OpportunityDialog from "./funding/components/opportunity/OpportunityDialog"
import InvestorPipelineTable from "./funding/components/investor/InvestorPipelineTable"
import InvestorCaseView from "./funding/components/investor/InvestorCaseView"
import MySubmissionsList from "./funding/components/sme/MySubmissionsList"
// ─────────────────────────────────────────────────────────────────────────────

// Advisor Components
import AdvisorSettings from "./advisors/AdvisorSettings/advisor-settings"
import AdvisorPlan from "./advisors/AdvisorPlan/AdvisorPlan"
import AdvisorSidebar from "./advisors/AdvisorSidebar/advisorSidebar"
import AdvisorDashboardPage from "./advisors/AdvisorRequests/AdvisorRequests"
import SupportMatchesPage from "./catalyst/CatalystMatches/support-dashboard-page"
import AdvisorMessages from "./advisors/AdvisorMessages/Messages"

// Program Sponsor Billing Components
import ProgramSponsorBillingHistory from "./program_sponsor/BillingPayments/billing-history-program-sponsor"
import ProgramSponsorBillingInfo from "./program_sponsor/BillingPayments/billing-info-program-sponsor"
import ProgramSponsorSubscription from "./program_sponsor/BillingPayments/program-sponsor-subscription"

// Insights Components
import BigInsights from "./smses/BigInsights/BigInsights"
import AdvisorHome from "./advisors/AdvisorHome/AdvisorHome"
import InternInsights from "./Interns/InternInsights/MyInsights"
import { AcceleratorInsights as CatalystInsights } from "./catalyst/CatalystInsights/catalystInsights"
import { InvestorInsights } from "./Investor/InvestorInsights/investorInsights"
import MyCohorts from "./Investor/MyCohorts/MyCohorts"

import SkeletonLoader from "./shared/SkeletonLoader"
import CatalystMessages from "./catalyst/CatalystMessages/Messages"
import BillingInfoCatalyst from "catalyst/CatalystBillingAndPayments/billing-info-catalyst"
import CatalystSubscriptions from "catalyst/CatalystBillingAndPayments/catalyst-subscription"
import BillingHistoryCatalyst from "catalyst/CatalystBillingAndPayments/billing-history-catalyst"
import AdvisorApplicationManager from "smses/AdvisorApplication/AdvisorApplicationManager"

// The Governance Calendar now lives in My Calendar, under Company meetings and actions. Old links keep working.
function GovernanceToCalendar() {
  const { search } = useLocation()
  return <Navigate to={`/calendar${search}#company-meetings`} replace />
}


// Initial Data States
const initialFormData = {
  entityOverview: {},
  ownershipManagement: {
    shareholders: [
      {
        name: "",
        idRegNo: "",
        country: "",
        shareholding: "",
        race: "",
        gender: "",
        isYouth: false,
        isDisabled: false,
      },
    ],
    directors: [{ name: "", id: "", position: "", nationality: "", isExec: false }],
  },
  contactDetails: { sameAsPhysical: false },
  legalCompliance: {},
  productsServices: {
    entityType: "smse",
    productCategories: [],
    serviceCategories: [],
    keyClients: [],
    fundTypes: [],
    investmentInstruments: [],
    targetStages: [],
    sectorFocus: [],
    geographicFocus: [],
    supportOffered: [],
    programTypes: [],
    targetEnterpriseTypes: [],
    supportOfferings: [],
  },
  howDidYouHear: {},
  declarationConsent: { accuracy: false, dataProcessing: false, termsConditions: false },
  advisorProfile: {
    personalProfessionalOverview: {},
    contactDetails: {},
    selectionCriteria: {},
    professionalCredentials: {},
    requiredDocuments: {},
    declarationConsent: {},
  },
  internProfile: {
    personalOverview: {},
    academicOverview: {},
    experienceTrackRecord: {},
    skillsInterests: {},
    programAffiliation: {},
    requiredDocuments: {},
    declarationConsent: {},
  },
  programSponsorProfile: {
    entityOverview: {},
    contactDetails: {},
    programDetails: {},
    declarationConsent: {},
  },
  catalystProfile: {
    instructions: {},
    entityOverview: {},
    contactDetails: {},
    programmeDetails: {},
    applicationBrief: {},
    generalMatchingPreference: {},
    declarationConsent: {},
  },
  associatorProfile: {
    instructions: {},
    entityOverview: {},
    contactDetails: {},
    declarationConsent: {},
  },
}

// ─── Digital Twin route wrappers ────────────────────────────────────────────
function DigitalTwinSetupRoute()    { return <DigitalTwinHome initialActive="setup" /> }
function DigitalTwinAssetsRoute()   { return <DigitalTwinHome initialActive="assets" /> }
function DigitalTwinDowntimeRoute() { return <DigitalTwinHome initialActive="downtime" /> }
function DigitalTwinImportsRoute()  { return <DigitalTwinHome initialActive="import" /> }
function DigitalTwinPacksRoute() { return <DigitalTwinHome initialActive="packs" /> }
function DigitalTwinConvertRoute() { return <DigitalTwinHome initialActive="convert" /> }

// ─────────────────────────────────────────────────────────────────────────────

// ─── Funding request route wrappers ─────────────────────────────────────────
function FundingRequestOpenRoute() {
  const { requestId } = useParams()
  return (
    <FundingRequestWizard
      requestId={requestId}
      onBack={() => (window.location.href = "/funding-new")}
      onContinueToMatches={(id) => (window.location.href = `/funding-new/request/${id}/matches`)}
    />
  )
}
function FundingMatchesRoute() {
  const { requestId } = useParams()
  const navigate = useNavigate()
  return (
    <MatchingPage
      requestId={requestId}
      onBack={() => navigate(`/funding-new/request/${requestId}`)}
      onApply={(opportunityId) => navigate(`/funding-new/request/${requestId}/apply/${opportunityId}`)}
    />
  )
}
function FundingApplyRoute() {
  const { requestId, opportunityId } = useParams()
  const navigate = useNavigate()
  return (
    <OpportunityDialog
      requestId={requestId}
      opportunityId={opportunityId}
      onBack={() => navigate(`/funding-new/request/${requestId}/matches`)}
      onSubmitted={() => navigate(`/funding-new/request/${requestId}/matches`)}
    />
  )
}
function MySubmissionsRoute() {
  const navigate = useNavigate()
  return (
    <MySubmissionsList
      onOpenCase={(submissionId) => navigate(`/funding-new/submissions/${submissionId}`)}
    />
  )
}
function MySubmissionCaseRoute() {
  const { submissionId } = useParams()
  const navigate = useNavigate()
  return (
    <InvestorCaseView
      submissionId={submissionId}
      onBack={() => navigate("/funding-new/submissions")}
    />
  )
}
function InvestorPipelineRoute() {
  const navigate = useNavigate()
  return (
    <InvestorPipelineTable
      onOpenCase={(submissionId) => navigate(`/investor-submissions/${submissionId}`)}
    />
  )
}
function InvestorCaseRoute() {
  const { submissionId } = useParams()
  const navigate = useNavigate()
  return (
    <InvestorCaseView
      submissionId={submissionId}
      onBack={() => navigate("/investor-submissions")}
    />
  )
}
// ─────────────────────────────────────────────────────────────────────────────

function App() {
  const [profileImage, setProfileImage] = useState(null)
  const [formData, setFormData] = useState(initialFormData)
  const [showSummary, setShowSummary] = useState(false)
  const companyName = "Acme Inc"
  const { user, loading } = useAuth()

  const updateFormData = (section, data) => {
    setFormData((prev) => ({ ...prev, [section]: { ...prev[section], ...data } }))
  }

  const updateAdvisorData = (section, data) => {
    setFormData((prev) => ({ ...prev, advisorProfile: { ...prev.advisorProfile, [section]: data } }))
  }

  const updateInternData = (section, data) => {
    setFormData((prev) => ({ ...prev, internProfile: { ...prev.internProfile, [section]: data } }))
  }

  const updateProgramSponsorData = (section, data) => {
    setFormData((prev) => ({ ...prev, programSponsorProfile: { ...prev.programSponsorProfile, [section]: data } }))
  }

  const updateCatalystData = (section, data) => {
    setFormData((prev) => ({ ...prev, catalystProfile: { ...prev.catalystProfile, [section]: data } }))
  }

  const updateAssociatorData = (section, data) => {
    setFormData((prev) => ({ ...prev, associatorProfile: { ...prev.associatorProfile, [section]: data } }))
  }

  const handleFormSubmit = () => setShowSummary(true)

  const withProtection = (Component, props = {}, layoutFn = renderSMERoute) => (
    <ProtectedRoute>{layoutFn(Component, props)}</ProtectedRoute>
  )
  const withObjectiveProtection = (Component, props = {}) => (
    <ProtectedRoute>
      {renderSMERoute(ObjectiveRouteGate, { children: <Component {...props} /> })}
    </ProtectedRoute>
  )

  const withAdminProtection = (Component, props = {}) => (
    <ProtectedRoute allowedRoles={["Admin", "admin"]}>
      {renderAdminRoute(Component, props)}
    </ProtectedRoute>
  )

  // ─── Admin Layout ─────────────────────────────────────────────────────────────
  const AdminLayout = ({ children }) => {
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(true)
    useEffect(() => {
      const updateSidebarState = () => {
        try {
          if (typeof document !== "undefined" && document.body) {
            setIsSidebarCollapsed(document.body.classList.contains("admin-sidebar-collapsed"))
          } else {
            setIsSidebarCollapsed(localStorage.getItem("sidebarOpen") === "false")
          }
        } catch (e) {
          setIsSidebarCollapsed(false)
        }
      }
      updateSidebarState()
      let observer = null
      try {
        if (document && document.body && window.MutationObserver) {
          observer = new MutationObserver(() => updateSidebarState())
          observer.observe(document.body, { attributes: true, attributeFilter: ["class"] })
        }
      } catch (e) {
        console.error("MutationObserver not supported:", e)
      }
      window.addEventListener("sidebarToggle", updateSidebarState)
      window.addEventListener("storage", updateSidebarState)
      return () => {
        if (observer) observer.disconnect()
        window.removeEventListener("sidebarToggle", updateSidebarState)
        window.removeEventListener("storage", updateSidebarState)
      }
    }, [])
    return (
      <div className="app-layout">
        <AdminSidebar />
        <div className={`${styles.mainContent} ${isSidebarCollapsed ? styles.sidebarCollapsed : styles.sidebarExpanded}`}>
          <AdminHeader isSidebarCollapsed={isSidebarCollapsed} />
          <div>{children}</div>
        </div>
      </div>
    )
  }

  // ─── Universal Viewer Banner ────────────────────────────────────────────────
  const renderUniversalViewerBanner = (partnerType = "Dashboard") => {
    const isViewerMode =
      (sessionStorage.getItem("investorViewMode") === "true" || sessionStorage.getItem("viewOrigin") === "cmf") &&
      sessionStorage.getItem("viewingSMEId")
    if (!isViewerMode) return null

    const viewOrigin = sessionStorage.getItem("viewOrigin")
    const viewingSMEName = sessionStorage.getItem("viewingSMEName") || "Partner"
    const isCmf = viewOrigin === "cmf"
    const isCatalyst = viewOrigin === "catalyst"
    const label = isCmf ? "Facilitator View" : isCatalyst ? "Catalyst View" : "Investor View"
    const backUrl = isCmf ? "/cmf-cohorts" : isCatalyst ? "/catalyst/cohorts" : "/my-cohorts"

    return (
      <div
        style={{
          backgroundColor: "#e8f5e9",
          padding: "14px 24px",
          borderRadius: "10px",
          border: "1.5px solid #4caf50",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          margin: "16px 24px 12px 24px",
          boxShadow: "0 2px 8px rgba(46, 125, 50, 0.12)",
          position: "sticky",
          top: "85px",
          zIndex: 90,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span style={{ fontSize: "20px" }}>👁️</span>
          <span style={{ color: "#2e7d32", fontWeight: "600", fontSize: "15px" }}>
            {label}: Managing {viewingSMEName}'s {partnerType}
          </span>
        </div>
        <button
          onClick={() => {
            sessionStorage.removeItem("viewingSMEId")
            sessionStorage.removeItem("viewingSMEName")
            sessionStorage.removeItem("investorViewMode")
            sessionStorage.removeItem("viewOrigin")
            sessionStorage.removeItem("viewOnlyBigScore")
            window.location.href = backUrl
          }}
          style={{
            padding: "8px 18px",
            backgroundColor: "#2e7d32",
            color: "white",
            border: "none",
            borderRadius: "6px",
            cursor: "pointer",
            fontWeight: "600",
            fontSize: "14px",
            display: "flex",
            alignItems: "center",
            gap: "6px",
            boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
            transition: "background-color 0.2s ease",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#1b5e20")}
          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "#2e7d32")}
        >
          ← Back to My Cohorts
        </button>
      </div>
    )
  }

  // ─── SME Layout ───────────────────────────────────────────────────────────────
  const SMELayout = ({ children }) => {
    const location = useLocation()
    const [collapsed, setCollapsed] = useState(true)
    useEffect(() => {
      const check = () => setCollapsed(document.body.classList.contains("sidebar-collapsed"))
      check()
      const obs = new MutationObserver(check)
      obs.observe(document.body, { attributes: true, attributeFilter: ["class"] })
      return () => obs.disconnect()
    }, [])

    return (
      <div className="app-layout">
        <SMESidebar companyName={companyName} />
        <div className={`${styles.mainContent} ${collapsed ? styles.sidebarCollapsed : styles.sidebarExpanded}`}>
          <SMSEHeader companyName={companyName} profileImage={profileImage} setProfileImage={setProfileImage} />
          {renderUniversalViewerBanner("Dashboard")}
          <MosReturnBar />
          <div>{children}</div>
        </div>
        <RegistrationSummary data={formData} open={showSummary} onClose={() => setShowSummary(false)} />
      </div>
    )
  }

  // ─── Investor Layout ──────────────────────────────────────────────────────────
  const InvestorLayout = ({ children }) => {
    const location = useLocation()
    const [collapsed, setCollapsed] = useState(true)
    useEffect(() => {
      const check = () => setCollapsed(document.body.classList.contains("sidebar-collapsed"))
      check()
      const obs = new MutationObserver(check)
      obs.observe(document.body, { attributes: true, attributeFilter: ["class"] })
      return () => obs.disconnect()
    }, [])
    return (
      <div className="app-layout">
        <InvestorSidebar companyName={companyName} />
        <div className={`${styles.mainContent} ${collapsed ? styles.sidebarCollapsed : styles.sidebarExpanded}`}>
          <InvestorHeader companyName={companyName} profileImage={profileImage} setProfileImage={setProfileImage} />
          {renderUniversalViewerBanner("Funder Profile")}
          <div>{children}</div>
        </div>
      </div>
    )
  }

  // ─── Support Program Layout ───────────────────────────────────────────────────
  const SupportProgramLayout = ({ children }) => {
    const location = useLocation()
    const [collapsed, setCollapsed] = useState(true)
    useEffect(() => {
      const check = () => setCollapsed(document.body.classList.contains("sidebar-collapsed"))
      check()
      const obs = new MutationObserver(check)
      obs.observe(document.body, { attributes: true, attributeFilter: ["class"] })
      return () => obs.disconnect()
    }, [])
    return (
      <div className="app-layout">
        <SupportProgramSidebar companyName={companyName} />
        <div className={`${styles.mainContent} ${collapsed ? styles.sidebarCollapsed : styles.sidebarExpanded}`}>
          <SupportProgramHeader companyName={companyName} profileImage={profileImage} setProfileImage={setProfileImage} />
          {renderUniversalViewerBanner("Catalyst Profile")}
          <div>{children}</div>
        </div>
      </div>
    )
  }

  // ─── Advisor Layout ───────────────────────────────────────────────────────────
  const AdvisorLayout = ({ children }) => {
    const location = useLocation()
    const [collapsed, setCollapsed] = useState(true)
    useEffect(() => {
      const check = () => setCollapsed(document.body.classList.contains("sidebar-collapsed"))
      check()
      const obs = new MutationObserver(check)
      obs.observe(document.body, { attributes: true, attributeFilter: ["class"] })
      return () => obs.disconnect()
    }, [])
    return (
      <div className="app-layout">
        <AdvisorSidebar companyName={companyName} />
        <div className={`${styles.mainContent} ${collapsed ? styles.sidebarCollapsed : styles.sidebarExpanded}`}>
          <AdvisorHeader companyName={companyName} profileImage={profileImage} setProfileImage={setProfileImage} />
          <div>{children}</div>
        </div>
      </div>
    )
  }

  // ─── Intern Layout ────────────────────────────────────────────────────────────
  const InternLayout = ({ children }) => {
    const location = useLocation()
    const [collapsed, setCollapsed] = useState(true)
    useEffect(() => {
      const check = () => setCollapsed(document.body.classList.contains("sidebar-collapsed"))
      check()
      const obs = new MutationObserver(check)
      obs.observe(document.body, { attributes: true, attributeFilter: ["class"] })
      return () => obs.disconnect()
    }, [])
    return (
      <div className="app-layout">
        <InternSidebar companyName={companyName} />
        <div className={`${styles.mainContent} ${collapsed ? styles.sidebarCollapsed : styles.sidebarExpanded}`}>
          <InternHeader companyName={companyName} profileImage={profileImage} setProfileImage={setProfileImage} />
          <div>{children}</div>
        </div>
      </div>
    )
  }

  // ─── Program Sponsor Layout ───────────────────────────────────────────────────
  const ProgramSponsorLayout = ({ children }) => {
    const location = useLocation()
    const [collapsed, setCollapsed] = useState(true)
    useEffect(() => {
      const check = () => setCollapsed(document.body.classList.contains("sidebar-collapsed"))
      check()
      const obs = new MutationObserver(check)
      obs.observe(document.body, { attributes: true, attributeFilter: ["class"] })
      return () => obs.disconnect()
    }, [])
    return (
      <div className="app-layout">
        <ProgramSponsorSidebar companyName={companyName} />
        <div className={`${styles.mainContent} ${collapsed ? styles.sidebarCollapsed : styles.sidebarExpanded}`}>
          <ProgramSponsorHeader companyName={companyName} profileImage={profileImage} setProfileImage={setProfileImage} />
          <div>{children}</div>
        </div>
      </div>
    )
  }

  // ─── Associator Layout ────────────────────────────────────────────────────────
  const AssociatorLayout = ({ children }) => {
    const [collapsed, setCollapsed] = useState(true)
    useEffect(() => {
      const check = () => setCollapsed(document.body.classList.contains("sidebar-collapsed"))
      check()
      const obs = new MutationObserver(check)
      obs.observe(document.body, { attributes: true, attributeFilter: ["class"] })
      return () => obs.disconnect()
    }, [])
    return (
      <div className="app-layout">
        <AssociateSidebar companyName={companyName} />
        <div className={`${styles.mainContent} ${collapsed ? styles.sidebarCollapsed : styles.sidebarExpanded}`}>
          <AssociateHeader companyName={companyName} profileImage={profileImage} setProfileImage={setProfileImage} />
          <div>{children}</div>
        </div>
      </div>
    )
  }

  // ─── Capital Market Facilitator Layout ──────────────────────────────────────────
  const CMFLayout = ({ children }) => {
    const [collapsed, setCollapsed] = useState(true)
    useEffect(() => {
      const check = () => setCollapsed(document.body.classList.contains("sidebar-collapsed"))
      check()
      const obs = new MutationObserver(check)
      obs.observe(document.body, { attributes: true, attributeFilter: ["class"] })
      return () => obs.disconnect()
    }, [])
    return (
      <div className="app-layout">
        <CMFSidebar companyName={companyName} />
        <div className={`${styles.mainContent} ${collapsed ? styles.sidebarCollapsed : styles.sidebarExpanded}`}>
          <CMFHeader />
          <div>{children}</div>
        </div>
      </div>
    )
  }

  // ─── Render helpers ───────────────────────────────────────────────────────────
  const renderAdminRoute = (Component, props = {}) => (<AdminLayout><Component {...props} /></AdminLayout>)
  const renderSMERoute = (Component, props = {}) => (<SMELayout><Component {...props} /></SMELayout>)
  // Growth Suite pages: NGOs below Growth Suite (NGO) see what the plan includes instead (23 Dec 2026).
  const renderGrowthSuiteRoute = (Component, props = {}) => (<SMELayout><NgoGrowthSuiteGate><Component {...props} /></NgoGrowthSuiteGate></SMELayout>)
  const renderInvestorRoute = (Component, props = {}) => (<InvestorLayout><Component {...props} /></InvestorLayout>)
  const renderSupportProgramRoute = (Component, props = {}) => (<SupportProgramLayout><Component {...props} /></SupportProgramLayout>)
  const renderAdvisorRoute = (Component, props = {}) => (<AdvisorLayout><Component {...props} /></AdvisorLayout>)
  const renderInternRoute = (Component, props = {}) => (<InternLayout><Component {...props} /></InternLayout>)
  const renderProgramSponsorRoute = (Component, props = {}) => (<ProgramSponsorLayout><Component {...props} /></ProgramSponsorLayout>)
  const renderAssociatorRoute = (Component, props = {}) => (<AssociatorLayout><Component {...props} /></AssociatorLayout>)
  const renderCMFRoute = (Component, props = {}) => (<CMFLayout><CMFMatchesProvider><Component {...props} /></CMFMatchesProvider></CMFLayout>)
  const renderProcurementRoute = (Component, props = {}) => (<ProcurementLayout><Component {...props} /></ProcurementLayout>)

  // ─── Profile section renderers ────────────────────────────────────────────────
  const renderSMEProfileSection = (Component, section) => (
    <SMELayout>
      <h1 className="text-3xl font-bold text-brown-800 mb-8">My Universal Profile</h1>
      <SMEProfileTracker activeSection={section} />
      <div className="bg-white rounded-lg shadow-md p-6 mt-6">
        {formData[section] ? (
          <Component
            data={formData[section]}
            updateData={(data) => updateFormData(section, data)}
            onSubmit={section === "declarationConsent" ? handleFormSubmit : undefined}
          />
        ) : (<p>Loading data...</p>)}
      </div>
    </SMELayout>
  )

  const renderInvestorProfileSection = (Component, section) => (
    <InvestorLayout>
      <h1 className="text-3xl font-bold text-brown-800 mb-8">My Universal Profile</h1>
      <InvestorProfileTracker activeSection={section} />
      <div className="bg-white rounded-lg shadow-md p-6 mt-6">
        {formData[section] ? (
          <Component data={formData[section]} updateData={(data) => updateFormData(section, data)} />
        ) : (<p>Loading data...</p>)}
      </div>
    </InvestorLayout>
  )

  const renderSupportProfileSection = (Component, section) => (
    <SupportProgramLayout>
      <h1 className="text-3xl font-bold text-brown-800 mb-8">My Universal Profile</h1>
      <div className="bg-white rounded-lg shadow-md p-6 mt-6">
        {formData.catalystProfile[section] !== undefined ? (
          <Component
            data={formData.catalystProfile[section]}
            updateData={(data) => updateCatalystData(section, data)}
          />
        ) : (<p>Loading data...</p>)}
      </div>
    </SupportProgramLayout>
  )

  const renderAdvisorProfileSection = (Component, section) => (
    <AdvisorLayout>
      <h1 className="text-3xl font-bold text-brown-800 mb-8">Advisor Profile</h1>
      <ProfileTracker
        sections={[
          { id: "personal-professional-overview", title: "Personal & Professional Overview" },
          { id: "contact-details", title: "Contact Details" },
          { id: "selection-criteria", title: "Selection Criteria" },
          { id: "professional-credentials", title: "Professional Credentials" },
          { id: "required-documents", title: "Required Documents" },
          { id: "declaration-consent", title: "Declaration & Consent" },
        ]}
        currentSection={section}
        completedSections={new Set()}
        onSectionChange={() => {}}
      />
      <div className="bg-white rounded-lg shadow-md p-6 mt-6">
        {formData.advisorProfile[section] !== undefined ? (
          <Component data={formData.advisorProfile[section]} updateData={(data) => updateAdvisorData(section, data)} />
        ) : (<p>Loading data...</p>)}
      </div>
    </AdvisorLayout>
  )

  const renderInternProfileSection = (Component, section) => (
    <InternLayout>
      <h1 className="text-3xl font-bold text-brown-800 mb-8">Intern Profile</h1>
      <ProfileTracker
        sections={[
          { id: "instructions", title: "Instructions" },
          { id: "personal-overview", title: "Personal Overview" },
          { id: "academic-overview", title: "Academic Overview" },
          { id: "experience-track-record", title: "Experience & Track Record" },
          { id: "skills-interests", title: "Skills & Interests" },
          { id: "program-affiliation", title: "Program Affiliation" },
          { id: "required-documents", title: "Required Documents" },
          { id: "declaration-consent", title: "Declaration & Consent" },
        ]}
        currentSection={section}
        completedSections={new Set()}
        onSectionChange={() => {}}
      />
      <div className="bg-white rounded-lg shadow-md p-6 mt-6">
        {formData.internProfile[section] !== undefined ? (
          <Component data={formData.internProfile[section]} updateData={(data) => updateInternData(section, data)} />
        ) : (<p>Loading data...</p>)}
      </div>
    </InternLayout>
  )

  const renderProgramSponsorProfileSection = (Component, section) => (
    <ProgramSponsorLayout>
      <h1 className="text-3xl font-bold text-brown-800 mb-8">Program Sponsor Profile</h1>
      <ProfileTracker
        sections={[
          { id: "instructions", title: "Instructions" },
          { id: "entity-overview", title: "Entity Overview" },
          { id: "contact-details", title: "Contact Details" },
          { id: "program-details", title: "Program Details" },
          { id: "declaration-consent", title: "Declaration & Consent" },
        ]}
        currentSection={section}
        completedSections={new Set()}
        onSectionChange={() => {}}
      />
      <div className="bg-white rounded-lg shadow-md p-6 mt-6">
        {formData.programSponsorProfile[section] !== undefined ? (
          <Component
            data={formData.programSponsorProfile[section]}
            updateData={(data) => updateProgramSponsorData(section, data)}
          />
        ) : (<p>Loading data...</p>)}
      </div>
    </ProgramSponsorLayout>
  )

  const renderAssociatorProfileSection = (Component, section) => (
    <AssociatorLayout>
      <h1 className="text-3xl font-bold text-brown-800 mb-8">Associator Profile</h1>
      <ProfileTracker
        sections={[
          { id: "instructions", title: "Instructions" },
          { id: "entity-overview", title: "Entity Overview" },
          { id: "contact-details", title: "Contact Details" },
          { id: "declaration-consent", title: "Declaration & Consent" },
        ]}
        currentSection={section}
        completedSections={new Set()}
        onSectionChange={() => {}}
      />
      <div className="bg-white rounded-lg shadow-md p-6 mt-6">
        {formData.associatorProfile[section] !== undefined ? (
          <Component
            data={formData.associatorProfile[section]}
            updateData={(data) => updateAssociatorData(section, data)}
          />
        ) : (<p>Loading data...</p>)}
      </div>
    </AssociatorLayout>
  )

  return (
    <Router>
         <PortalMemory />
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/big-opportunities" element={<OpportunitiesPublic />} />
        <Route path="/ideas" element={<IdeasLanding />} />
        <Route path="/ideas/new" element={<IdeaWizard />} />
        <Route path="/ideas/i/:slug" element={<IdeaTeaser />} />
        <Route path="/me/ideas" element={<MyIdeas />} />
        <Route path="/auth" element={<AuthForm />} />
        <Route path="/HowItWorks" element={<HowItWorks />} />
        <Route path="/BigScorePage" element={<BigScorePage />} />
        <Route path="/HowItWorksSMSE" element={<HowItWorksSMSE />} />
        <Route path="/HowItWorksCatalysts" element={<HowItWorksCatalysts />} />
        <Route path="/HowItWorksCorporates" element={<HowItWorksCorporates />} />
        <Route path="/HowItWorksInvestors" element={<HowItWorksInvestors />} />
        <Route path="/HowItWorksAdvisors" element={<HowItWorksAdvisors />} />
        <Route path="/HowItWorksInterns" element={<HowItWorksInterns />} />
        <Route path="/LoginRegister" element={<LoginRegister />} />
        <Route path="/RetrieveAccount" element={<RetrieveAccount />} />
        <Route path="/FAQPage" element={<FAQPage />} />
        <Route path="/HomePage" element={<HomePage />} />
        <Route path="/ContactPage" element={<ContactPage />} />
        <Route path="/InsightsPage" element={<InsightsPage />} />
        <Route path="/Article1" element={<Article1 />} />
        <Route path="/HomeHowItWorks" element={<HomeHowItWorks />} />
        <Route path="/HomeBIGScorePage" element={<HomeBIGScorePage />} />
        <Route path="/HomeHeader" element={<HomeHeader />} />
        <Route path="/HomeInsightsPage" element={<HomeInsightsPage />} />
        <Route path="/HomeFAQPage" element={<HomeFAQPage />} />
        <Route path="/HomePageInvestor" element={<HomePageInvestor />} />
        <Route path="/HomeContactFormPage" element={<HomeContactFormPage />} />
        <Route path="/BetaForm" element={<BetaSignupForm />} />
        <Route path="/BIGScoreInvestor" element={<BIGScoreInvestor />} />
        <Route path="/ContactFormInvestor" element={<ContactFormInvestor />} />
        <Route path="/InsightsInvestor" element={<InsightsInvestor />} />
        <Route path="/FAQPageInvestor" element={<FAQPageInvestor />} />
        <Route path="/HeaderInvestor" element={<HeaderInvestor />} />
        <Route path="/BIGscoreAdvisor" element={<BIGscoreAdvisor />} />
        <Route path="/HowWorksAdvisors" element={<HowWorksAdvisors />} />
        <Route path="/InsightsAdvisor" element={<InsightsAdvisor />} />
        <Route path="/FAQsAdvisor" element={<FAQsAdvisor />} />
        <Route path="/ContactAdvisor" element={<ContactAdvisor />} />
        <Route path="/HeaderAdvisor" element={<HeaderAdvisor />} />
        <Route path="/HomePageInterns" element={<HomePageInterns />} />
        <Route path="/BIGscoreInterns" element={<BIGscoreInterns />} />
        <Route path="/InsightsInterns" element={<InsightsInterns />} />
        <Route path="/ContactInterns" element={<ContactInterns />} />
        <Route path="/FAQsInterns" element={<FAQsInterns />} />
        <Route path="/HowWorksInterns" element={<HowWorksInterns />} />
        <Route path="/HeaderInterns" element={<HeaderInterns />} />
        <Route path="/HomePageCatalysts" element={<HomePageCatalysts />} />
        <Route path="/BIGscoreCatalysts" element={<BIGscoreCatalysts />} />
        <Route path="/InsightsCatalysts" element={<InsightsCatalysts />} />
        <Route path="/ContactCatalysts" element={<ContactCatalysts />} />
        <Route path="/FAQsCatalysts" element={<FAQsCatalysts />} />
        <Route path="/HowWorksCatalysts" element={<HowWorksCatalysts />} />
        <Route path="/HeaderCatalysts" element={<HeaderCatalysts />} />
        <Route path="/HomePageProgram" element={<HomePageProgram />} />
        <Route path="/BIGscoreProgram" element={<BIGscoreProgram />} />
        <Route path="/InsightsProgram" element={<InsightsProgram />} />
        <Route path="/ContactProgram" element={<ContactProgram />} />
        <Route path="/FAQsProgram" element={<FAQsProgram />} />
        <Route path="/HowWorksProgram" element={<HowWorksProgram />} />
        <Route path="/HeaderProgram" element={<HeaderProgram />} />
        <Route path="/BookSession" element={<BookSession />} />
        <Route path="/HomePageAdvisor" element={<HomePageAdvisor />} />
        <Route path="/HowItWorksAssociations" element={<HowItWorksAssociations />} />
        <Route path="/CharmSchool" element={<CharmSchool />} />
        <Route path="/verify-email" element={<EmailVerification />} />
        <Route path="/card/:cardId" element={<CardLandingPage />} />
{/* Add these after the existing Solutions routes */}
<Route path="/matching-infrastructure" element={<MatchingInfrastructure />} />
<Route path="/growth-suite" element={<GrowthSuite />} />
<Route path="/market-intelligence" element={<Navigate to="/infrastructure" replace />} />
<Route path="/supply-engine" element={<SupplyEngine />} />
<Route path="/solutions/capital-market" element={<SolutionsCapitalMarket />} />
<Route path="/HowItWorksCapitalMarket" element={<HowItWorksCapitalMarket />} />
{/* Add this near the other routes, around line 700 */}
<Route path="/infrastructure" element={<InfrastructurePage />} />
        {/* Solutions Routes - Public */}
        <Route path="/solutions" element={<SolutionsOverview />} />
        <Route path="/solutions/smes" element={<SolutionsSMSEs />} />
        <Route path="/solutions/investors" element={<SolutionsInvestors />} />
        <Route path="/solutions/corporates" element={<SolutionsCorporates />} />
        <Route path="/solutions/catalysts" element={<SolutionsCatalysts />} />
        <Route path="/solutions/graduates" element={<SolutionsGraduates />} />
        <Route path="/solutions/advisors" element={<SolutionsAdvisors />} />
        <Route path="/solutions/associations" element={<SolutionsAssociations />} />
 <Route path="/InsightsPage/:id" element={<ArticleDetailPage />} />
        {/* Admin Notion Routes */}
        <Route path="/admin/articles" element={withAdminProtection(ArticleManagement)} />
        <Route path="/admin/opportunities" element={withAdminProtection(OpportunityConsole)} />
        <Route path="/admin/advisor-verification" element={withAdminProtection(AdvisorVerificationAdmin)} />
        <Route path="/admin/ventures" element={withAdminProtection(VenturesAdmin)} />
        <Route path="/admin/ideas" element={withAdminProtection(IdeasAdmin)} />
        <Route path="/admin/notion/delivery" element={withAdminProtection(Delivery)} />
        <Route path="/admin/notion/governance" element={withAdminProtection(AdminGovernance)} />
        <Route path="/admin/notion/growth" element={withAdminProtection(Growth)} />
        <Route path="/admin/notion/partners-ecosystem" element={withAdminProtection(PartnersEcosystem)} />
        <Route path="/admin/notion/product-platform" element={withAdminProtection(ProductPlatform)} />
        <Route path="/admin/notion/tech-architecture" element={<Navigate to="/admin/notion/product-platform" replace />} />
        <Route path="/admin/notion/qa-testing" element={<Navigate to="/admin/notion/product-platform" replace />} />
        <Route path="/admin/notion/operations-internal" element={withAdminProtection(OperationsInternal)} />
        <Route path="/admin/notion/users-marketplace" element={withAdminProtection(UsersMarketplace)} />
        <Route path="/admin/notion/pilots-case-studies" element={withAdminProtection(PilotsCaseStudies)} />
        <Route path="/admin/notion/reporting-analytics" element={withAdminProtection(ReportingAnalytics)} />
        <Route path="/admin/notion/archive" element={withAdminProtection(Archive)} />

        {/* Admin Dashboard Routes */}
        <Route path="/admin" element={<Navigate to="/Auth" replace />} />
        <Route path="/admin/dashboard" element={withAdminProtection(AdminDashboard)} />
        <Route path="/admin/team" element={withAdminProtection(Team)} />
        <Route path="/admin/smes" element={withAdminProtection(AllSMEs)} />
        <Route path="/admin/investors" element={withAdminProtection(AllInvestors)} />
        <Route path="/admin/catalysts" element={withAdminProtection(AllCatalysts)} />
        <Route path="/admin/advisors" element={withAdminProtection(AllAdvisors)} />
        <Route path="/admin/documents" element={withAdminProtection(DocumentManagement)} />
        <Route path="/admin/settings" element={withAdminProtection(AdminSettings)} />
        <Route path="/admin/interns" element={withAdminProtection(AllInterns)} />
        <Route path="/admin/sponsors" element={withAdminProtection(AllSponsors)} />
        <Route path="/admin/qr-codes" element={withAdminProtection(QRCodes)} />
        <Route path="/admin/subscriptions" element={withAdminProtection(Subscriptions)} />

        {/* Admin Settings Subcategory Routes */}
        <Route path="/admin/settings/admin-users" element={withAdminProtection(AdminUsers)} />
        <Route path="/admin/settings/approval-workflows" element={withAdminProtection(ApprovalWorkflows)} />
        <Route path="/admin/settings/payment-gateway" element={withAdminProtection(PaymentGateway)} />
        <Route path="/admin/settings/email-templates" element={withAdminProtection(EmailTemplates)} />
        <Route path="/admin/settings/system-config" element={withAdminProtection(SystemConfig)} />
        <Route path="/admin/settings/backup-export" element={withAdminProtection(BackupExport)} />
        <Route path="/admin/settings/profile-privacy" element={withAdminProtection(ProfilePrivacyMove)} />

        {/* Protected SME Dashboard Routes */}
        <Route path="/dashboard" element={withProtection(Dashboard, {}, renderSMERoute)} />
        <Route path="/donor-readiness" element={withProtection(DonorReadiness, {}, renderSMERoute)} />
        <Route path="/profile" element={withProtection(Profile, {}, renderSMERoute)} />
        <Route path="/find-matches" element={withProtection(FindMatches, {}, renderSMERoute)} />
        <Route path="/my-documents" element={withProtection(MyDocuments, {}, renderSMERoute)} />
        <Route path="/growth" element={withProtection(GrowthSuiteLanding, {}, renderGrowthSuiteRoute)} />
        <Route path="/messages" element={withProtection(Messages, {}, renderSMERoute)} />
        <Route path="/calendar" element={withProtection(Calendar, {}, renderSMERoute)} />
        <Route path="/settings" element={withProtection(Settings, {}, renderSMERoute)} />
        <Route path="/documents" element={withProtection(ProfileSummary, {}, renderSMERoute)} />
        <Route path="/billing/subscriptions" element={withProtection(PlansPage, {}, renderSMERoute)} />
        <Route path="/billing/info" element={withProtection(BillingInformationSMSE, {}, renderSMERoute)} />
        <Route path="/billing/growth-tools-orders" element={withProtection(BillingHistorySMSE, {}, renderSMERoute)} />
        <Route path="/billing" element={<Navigate to="/billing/subscriptions" replace />} />

        {/* Growth Tools Sub-Routes */}
        <Route path="/growth/my-tools" element={withProtection(MyToolsPage, {}, renderSMERoute)} />
        <Route path="/growth/shop" element={withProtection(ShopToolsPage, {}, renderSMERoute)} />
        <Route path="/growth/improve-big-score" element={withProtection(ShopToolsPage, {}, renderSMERoute)} />
        <Route path="/growth/marketing-studio" element={withProtection(MarketingStudio, {}, renderSMERoute)} />
        <Route path="/my-website" element={withProtection(MyWebsite, {}, renderSMERoute)} />
        <Route path="/growth/market-pulse" element={withProtection(MarketPulse, {}, renderSMERoute)} />

        {/* Growth Suite Routes */}
        <Route path="/growth-suite-landing" element={withProtection(GrowthSuiteLanding, {}, renderGrowthSuiteRoute)} />
        <Route path="/overall-company-health" element={withProtection(OverallCompanyHealth, {}, renderGrowthSuiteRoute)} />
        <Route path="/Strategy" element={withProtection(Strategy, {}, renderGrowthSuiteRoute)} />
        <Route path="/FinancialPerformance" element={withProtection(FinancialPerformance, {}, renderGrowthSuiteRoute)} />
        <Route path="/OperationalStrength" element={withProtection(OperationalStrength, {}, renderGrowthSuiteRoute)} />
        <Route path="/People" element={withProtection(People, {}, renderGrowthSuiteRoute)} />
        <Route path="/SocialImpact" element={withProtection(SocialImpact, {}, renderGrowthSuiteRoute)} />
        <Route path="/MarketingSales" element={withProtection(MarketingSales, {}, renderGrowthSuiteRoute)} />
        <Route path="/governance-calendar" element={<GovernanceToCalendar />} />
        <Route path="/mos/*" element={withProtection(MosPreview, {}, renderGrowthSuiteRoute)} />
        <Route path="/raps-actions" element={withProtection(RapsActions, {}, renderGrowthSuiteRoute)} />
        <Route path="/raps-overview" element={withProtection(RapsOverview, {}, renderGrowthSuiteRoute)} />

        {/* ─── Digital Twin — Heavy Industry Module (Phases 1–6 + Option 1A) ─── */}
        <Route path="/digital-twin" element={withProtection(DigitalTwinHome, {}, renderGrowthSuiteRoute)} />
        <Route path="/digital-twin/dashboard" element={withProtection(DigitalTwinDashboard, {}, renderGrowthSuiteRoute)} />
        <Route path="/digital-twin/convert" element={withProtection(DigitalTwinConvertRoute, {}, renderGrowthSuiteRoute)} />
        <Route path="/digital-twin/packs" element={withProtection(DigitalTwinPacksRoute, {}, renderGrowthSuiteRoute)} />

        <Route path="/digital-twin/setup/*" element={withProtection(DigitalTwinHome, {}, renderGrowthSuiteRoute)} />
        <Route path="/digital-twin/operations/*" element={withProtection(DigitalTwinHome, {}, renderGrowthSuiteRoute)} />

        {/* Deep-linkable sub-screens — the wizard and the sidebar entries */}
        <Route path="/digital-twin/setup"    element={withProtection(DigitalTwinSetupRoute, {}, renderGrowthSuiteRoute)} />
        <Route path="/digital-twin/assets"   element={withProtection(DigitalTwinAssetsRoute, {}, renderGrowthSuiteRoute)} />
        <Route path="/digital-twin/downtime" element={withProtection(DigitalTwinDowntimeRoute, {}, renderGrowthSuiteRoute)} />
        <Route path="/digital-twin/imports"  element={withProtection(DigitalTwinImportsRoute, {}, renderGrowthSuiteRoute)} />
        {/* ────────────────────────────────────────────────────────────────────── */}

        {/* ─── Funding Application Module (Phases 1–6) ─── */}
        <Route path="/funding-new" element={<Navigate to="/requests/funding" replace />} />
        <Route path="/funding-new/request" element={<Navigate to="/requests/funding/new" replace />} />
        <Route path="/funding-new/request/:requestId" element={withObjectiveProtection(FundingRequestOpenRoute)} />
        <Route path="/funding-new/request/:requestId/matches" element={withObjectiveProtection(FundingMatchesRoute)} />
        <Route path="/funding-new/request/:requestId/apply/:opportunityId" element={withObjectiveProtection(FundingApplyRoute)} />
        <Route path="/funding-new/submissions" element={withObjectiveProtection(MySubmissionsRoute)} />
        <Route path="/funding-new/submissions/:submissionId" element={withObjectiveProtection(MySubmissionCaseRoute)} />
        {/* ────────────────────────────────────────────────────────────────────── */}

        {/* Investor Billing and Payments Routes */}
        <Route path="/investor/billing/subscriptions" element={withProtection(InvestorsSubscriptions, {}, renderInvestorRoute)} />
        <Route path="/investor/billing/info" element={withProtection(BillingInfoInvestors, {}, renderInvestorRoute)} />
        <Route path="/investor/billing/history" element={withProtection(BillingHistoryInvestor, {}, renderInvestorRoute)} />

        {/* Protected Investor Dashboard Routes */}
        <Route path="/investor-documents" element={withProtection(Documents, {}, renderInvestorRoute)} />
        <Route path="/investor-dashboard" element={withProtection(InvestorDashboard, {}, renderInvestorRoute)} />
        <Route path="/investor-profile" element={withProtection(InvestorUniversalProfile, {}, renderInvestorRoute)} />
        <Route path="/investor-opportunities" element={withProtection(FindMatches, {}, renderInvestorRoute)} />
        <Route path="/investor-portfolio" element={<div>Coming Soon</div>} />
        <Route path="/investor-messages" element={withProtection(InvestorMessages, {}, renderInvestorRoute)} />
        <Route path="/investor-calendar" element={withProtection(Calendar, { role: "investor" }, renderInvestorRoute)} />
        <Route path="/investor-settings" element={withProtection(InvestorSettings, {}, renderInvestorRoute)} />
        <Route path="/my-investments" element={withProtection(MyInvestments, {}, renderInvestorRoute)} />
        <Route path="/my-cohorts" element={withProtection(MyCohorts, {}, renderInvestorRoute)} />

        {/* ─── Investor Setup + Submissions — Funding module (Phases 3 & 6) ─── */}
        <Route path="/investor-setup" element={withProtection(InvestorSetup, {}, renderInvestorRoute)} />
        <Route path="/investor-setup/:firmId" element={withProtection(InvestorSetup, {}, renderInvestorRoute)} />
        <Route path="/investor-setup/:firmId/:programmeId" element={withProtection(InvestorSetup, {}, renderInvestorRoute)} />
        <Route path="/investor-setup/:firmId/:programmeId/:opportunityId" element={withProtection(InvestorSetup, {}, renderInvestorRoute)} />
        <Route path="/investor-submissions" element={withProtection(InvestorPipelineRoute, {}, renderInvestorRoute)} />
        <Route path="/investor-submissions/:submissionId" element={withProtection(InvestorCaseRoute, {}, renderInvestorRoute)} />
        {/* ──────────────────────────────────────────────────────────────────── */}

        {/* Protected Intern Dashboard Routes */}
        <Route path="/intern-home" element={withProtection(InternHome, {}, renderInternRoute)} />
        <Route path="/intern-dashboard" element={withProtection(InternDashboard, {}, renderInternRoute)} />
        <Route path="/intern-profile" element={withProtection(InternUniversalProfile, {}, renderInternRoute)} />
        <Route path="/intern-matches" element={withProtection(InternMatches, {}, renderInternRoute)} />
        <Route path="/intern-dealflow" element={withProtection(InternDealflow, {}, renderInternRoute)} />
        <Route path="/intern-table" element={withProtection(InternTable, {}, renderInternRoute)} />
        <Route path="/intern-messages" element={withProtection(Messages, {}, renderInternRoute)} />
        <Route path="/intern-documents" element={withProtection(InternDocuments, {}, renderInternRoute)} />
          <Route path="/intern-calendar" element={withProtection(InternCalendarPage, {}, renderInternRoute)} />
        <Route path="/intern-settings" element={withProtection(Settings, {}, renderInternRoute)} />

        {/* Protected Program Sponsor Dashboard Routes */}
        <Route path="/program-sponsor-dashboard" element={withProtection(ProgramSponsorDealflow, {}, renderProgramSponsorRoute)} />
        <Route path="/program-sponsor-profile" element={withProtection(ProgramSponsorUniversalProfile, {}, renderProgramSponsorRoute)} />
        <Route path="/program-sponsor-matches" element={withProtection(ProgramSponsorMatchesPage, {}, renderProgramSponsorRoute)} />
        <Route path="/program-sponsor-insights" element={withProtection(ProgramSponsorInsights, {}, renderProgramSponsorRoute)} />
        <Route path="/program-sponsor-table" element={withProtection(ProgramSponsorInternTable, {}, renderProgramSponsorRoute)} />
        <Route path="/program-sponsor-documents" element={withProtection(ProgramSponsorDocuments, {}, renderProgramSponsorRoute)} />
        <Route path="/program-sponsor-messages" element={withProtection(ProgramSponsorMessages, {}, renderProgramSponsorRoute)} />
         <Route path="/program-sponsor-calendar" element={withProtection(Calendar, { role: "programSponsor" }, renderProgramSponsorRoute)} />
        <Route path="/program-sponsor-settings" element={withProtection(ProgramSponsorSettings, {}, renderProgramSponsorRoute)} />

        {/* Program Sponsor Billing Routes */}
        <Route path="/program-sponsor/billing/info" element={withProtection(ProgramSponsorBillingInfo, {}, renderProgramSponsorRoute)} />
        <Route path="/program-sponsor/billing/subscriptions" element={withProtection(ProgramSponsorSubscription, {}, renderProgramSponsorRoute)} />
        <Route path="/program-sponsor/billing/history" element={withProtection(ProgramSponsorBillingHistory, {}, renderProgramSponsorRoute)} />

        {/* Protected Procurement Dashboard Routes */}
        <Route path="/procurement" element={<Navigate to="/procurement/home" replace />} />
        <Route path="/procurement/home" element={withProtection(PrismHome, {}, renderProcurementRoute)} />
        <Route path="/procurement/matches" element={withProtection(MatchedSuppliersPage, {}, renderProcurementRoute)} />
        <Route path="/procurement/preview" element={renderProcurementRoute(MatchedSuppliersPage)} />
        <Route path="/procurement/requests" element={withProtection(ProcurementRequestsPage, {}, renderProcurementRoute)} />
        <Route path="/procurement/requests/preview" element={renderProcurementRoute(ProcurementRequestsPage)} />
        <Route path="/procurement/profile" element={withProtection(BuyerUniversalProfile, {}, renderProcurementRoute)} />
        <Route path="/procurement/profile/preview" element={renderProcurementRoute(BuyerUniversalProfile)} />
        <Route path="/procurement/interactions" element={withProtection(InteractionsPage, {}, renderProcurementRoute)} />
        <Route path="/procurement/interactions/preview" element={renderProcurementRoute(InteractionsPage)} />
        <Route path="/procurement/cohorts" element={withProtection(ESDCohortWorkspace, {}, renderProcurementRoute)} />
        <Route path="/procurement/cohorts/preview" element={renderProcurementRoute(ESDCohortWorkspace)} />
        <Route path="/procurement/calendar" element={withProtection(GovernanceCalendar, {}, renderProcurementRoute)} />
        <Route path="/procurement/actions" element={withProtection(RapsActions, {}, renderProcurementRoute)} />
        <Route path="/procurement/messages" element={withProtection(ProcurementMessages, {}, renderProcurementRoute)} />
        <Route path="/procurement/reports" element={withProtection(AuditReportsPage, {}, renderProcurementRoute)} />
        <Route path="/procurement/reports/preview" element={renderProcurementRoute(AuditReportsPage)} />
        <Route path="/procurement/settings" element={withProtection(ProcurementSettingsPage, {}, renderProcurementRoute)} />
        <Route path="/procurement/settings/preview" element={renderProcurementRoute(ProcurementSettingsPage)} />
        <Route path="/procurement-profile" element={<Navigate to="/procurement/profile" replace />} />
        <Route path="/procurement-cohorts" element={<Navigate to="/procurement/cohorts" replace />} />
        <Route path="/procurement-reports" element={<Navigate to="/procurement/reports" replace />} />
        <Route path="/procurement-settings" element={<Navigate to="/procurement/settings" replace />} />
        <Route path="/procurement-dashboard" element={<Navigate to="/procurement/matches" replace />} />

        {/* Protected Support Program Dashboard Routes */}
        <Route path="/support-profile" element={withProtection(CatalystUniversalProfile, {}, renderSupportProgramRoute)} />
        <Route path="/support-beneficiaries" element={withProtection(FindMatches, {}, renderSupportProgramRoute)} />
        <Route path="/support-matches" element={withProtection(SupportMatchesPage, {}, renderSupportProgramRoute)} />
        <Route path="/support-documents" element={withProtection(CatalystDocuments, {}, renderSupportProgramRoute)} />
        <Route path="/support-messages" element={withProtection(CatalystMessages, {}, renderSupportProgramRoute)} />
        <Route path="/support-calendar" element={withProtection(GovernanceCalendar, {}, renderSupportProgramRoute)} />
        <Route path="/support-actions" element={withProtection(RapsActions, {}, renderSupportProgramRoute)} />
        <Route path="/catalyst/actions" element={withProtection(RapsActions, {}, renderSupportProgramRoute)} />
        <Route path="/support-analytics" element={withProtection(GrowthEnabler, {}, renderSupportProgramRoute)} />
        <Route path="/support-settings" element={withProtection(CatalystSettings, {}, renderSupportProgramRoute)} />
        <Route path="/catalyst/cohorts" element={withProtection(CatalystCohorts, {}, renderSupportProgramRoute)} />
        <Route path="/catalyst/investments" element={withProtection(CatalystInvestments, {}, renderSupportProgramRoute)} />
        <Route path="support/billing/info" element={withProtection(BillingInfoCatalyst, {}, renderSupportProgramRoute)} />
        <Route path="support/billing/subscriptions" element={withProtection(CatalystSubscriptions, {}, renderSupportProgramRoute)} />
        <Route path="support/billing/history" element={withProtection(BillingHistoryCatalyst, {}, renderSupportProgramRoute)} />

        {/* Protected Advisor Routes */}
        <Route path="/advisor-home" element={withProtection(AdvisorHome, {}, renderAdvisorRoute)} />
        <Route path="/advisor-dashboard" element={withProtection(AdvisorDashboardPage, {}, renderAdvisorRoute)} />
        <Route path="/advisor-profile" element={withProtection(AdvisorProfile, {}, renderAdvisorRoute)} />
        <Route path="/advisor-documents" element={<Navigate to="/advisor-profile" replace />} />
        <Route path="/advisor-messages" element={withProtection(AdvisorMessages, {}, renderAdvisorRoute)} />
          <Route path="/advisor-calendar" element={withProtection(Calendar, { role: "advisor" }, renderAdvisorRoute)} />
        <Route path="/advisor-settings" element={withProtection(AdvisorSettings, {}, renderAdvisorRoute)} />
        <Route path="/advisor-plan" element={withProtection(AdvisorPlan, {}, renderAdvisorRoute)} />
<Route path="/advisor-cohorts" element={withProtection(AdvisorClients, {}, renderAdvisorRoute)} />


        {/* Advisor Billing Routes */}
        <Route path="/advisor/billing/info" element={<Navigate to="/advisor-plan" replace />} />
        <Route path="/advisor/billing/subscriptions" element={<Navigate to="/advisor-plan" replace />} />
        <Route path="/advisor/billing/history" element={<Navigate to="/advisor-plan" replace />} />

        {/* Advisor Profile Sub-Routes */}
        <Route path="/advisor-profile/personal-professional-overview" element={renderAdvisorProfileSection(PersonalProfessionalOverview, "personalProfessionalOverview")} />
        <Route path="/advisor-profile/contact-details" element={renderAdvisorProfileSection(ContactDetails, "contactDetails")} />
        <Route path="/advisor-profile/selection-criteria" element={renderAdvisorProfileSection(SelectionCriteria, "selectionCriteria")} />
        <Route path="/advisor-profile/professional-credentials" element={renderAdvisorProfileSection(ProfessionalCredentials, "professionalCredentials")} />
        <Route path="/advisor-profile/required-documents" element={renderAdvisorProfileSection(RequiredDocuments, "requiredDocuments")} />
        <Route path="/advisor-profile/declaration-consent" element={renderAdvisorProfileSection(DeclarationConsent, "declarationConsent")} />

        {/* Intern Profile Sub-Routes */}
        <Route path="/intern-profile/instructions" element={renderInternProfileSection(Instructions, "instructions")} />
        <Route path="/intern-profile/personal-overview" element={renderInternProfileSection(InternPersonalOverview, "personalOverview")} />
        <Route path="/intern-profile/academic-overview" element={renderInternProfileSection(InternAcademicOverview, "academicOverview")} />
        <Route path="/intern-profile/experience-track-record" element={renderInternProfileSection(InternExperienceTrack, "experienceTrackRecord")} />
        <Route path="/intern-profile/skills-interests" element={renderInternProfileSection(InternSkillsInterests, "skillsInterests")} />
        <Route path="/intern-profile/program-affiliation" element={renderInternProfileSection(InternProgramAffiliation, "programAffiliation")} />
        <Route path="/intern-profile/required-documents" element={renderInternProfileSection(InternRequiredDocuments, "requiredDocuments")} />
        <Route path="/intern-profile/declaration-consent" element={renderInternProfileSection(InternDeclarationConsent, "declarationConsent")} />

        {/* Program Sponsor Profile Sub-Routes */}
        <Route path="/program-sponsor-profile/instructions" element={renderProgramSponsorProfileSection(ProgramSponsorInstructions, "instructions")} />
        <Route path="/program-sponsor-profile/entity-overview" element={renderProgramSponsorProfileSection(ProgramSponsorEntityOverview, "entityOverview")} />
        <Route path="/program-sponsor-profile/contact-details" element={renderProgramSponsorProfileSection(ProgramSponsorContactDetails, "contactDetails")} />
        <Route path="/program-sponsor-profile/program-details" element={renderProgramSponsorProfileSection(ProgramSponsorProgramDetails, "programDetails")} />
        <Route path="/program-sponsor-profile/declaration-consent" element={renderProgramSponsorProfileSection(ProgramSponsorDeclarationConsent, "declarationConsent")} />

        {/* Application Routes */}
        <Route path="/applications" element={<Navigate to="/requests/products-services" replace />} />
        {/* My Requests and My Opportunities. Old links below redirect here, keeping their query and state. */}
        <Route path="/requests" element={<Navigate to="/requests/products-services" replace />} />
        <Route path="/requests/funding" element={withObjectiveProtection(RequestFunding)} />
        <Route path="/requests/funding/new" element={withObjectiveProtection(SmeFundingRequestRoute)} />
        <Route path="/requests/funding/:requestId" element={withObjectiveProtection(SmeFundingRequestRoute)} />
        <Route path="/requests/funding/:requestId/matches" element={withObjectiveProtection(SmeFundingRequestMatches)} />
        <Route path="/requests/funding/:requestId/apply/:opportunityId" element={withObjectiveProtection(SmeFundingApplyRoute)} />
        <Route path="/requests/products-services" element={withObjectiveProtection(RequestProductsServices)} />
        <Route path="/requests/advisors" element={withObjectiveProtection(RequestAdvisors)} />
        <Route path="/requests/interns" element={withObjectiveProtection(RequestInterns)} />
        <Route path="/opportunities" element={<Navigate to="/opportunities/customers" replace />} />
        <Route path="/opportunities/customers" element={withProtection(OpportunityCustomers, {}, renderSMERoute)} />
        <Route path="/opportunities/tenders" element={withProtection(OpportunityTenders, {}, renderSMERoute)} />
        <Route path="/opportunities/funding" element={withObjectiveProtection(OpportunityFunding)} />
        <Route path="/opportunities/support" element={withProtection(OpportunitySupport, {}, renderSMERoute)} />
        <Route path="/opportunities/events" element={withProtection(OpportunityEvents, {}, renderSMERoute)} />
        <Route path="/opportunities/ventures" element={withProtection(OpportunityVentures, {}, renderSMERoute)} />
        <Route path="/applications/funding" element={<MovedTo to="/requests/funding" tab="earlier" />} />
        <Route path="/applications/funding/:section" element={withObjectiveProtection(FundingApplicationManager)} />
        <Route path="/applications/product" element={<MovedTo to="/requests/products-services" />} />
        <Route path="/applications/products-services" element={<MovedTo to="/requests/products-services" />} />
        <Route path="/applications/product/:section" element={withObjectiveProtection(ProductApplicationManager)} />
        <Route path="/applications/product-application" element={<Navigate to="/applications/product" replace />} />
        <Route path="/applications/advisory" element={<MovedTo to="/requests/advisors" />} />
        <Route path="/applications/advisors" element={<MovedTo to="/requests/advisors" />} />
        <Route path="/applications/advisory/:section" element={withObjectiveProtection(AdvisorApplicationManager)} />

        {/* Intern Application Routes */}
        <Route path="/applications/intern" element={<MovedTo to="/requests/interns" />} />
        <Route path="/applications/interns" element={<MovedTo to="/requests/interns" />} />
        <Route path="/applications/intern/:section" element={withObjectiveProtection(InternApplicationManager)} />
        <Route path="/applications/intern/instructions" element={withObjectiveProtection(Instructions)} />
        <Route path="/applications/intern/job-overview" element={withObjectiveProtection(InternJobOverview)} />
        <Route path="/applications/intern/internship-request" element={withObjectiveProtection(InternInternshipRequest)} />
        <Route path="/applications/intern/matching-agreement" element={withObjectiveProtection(InternMatchingAgreement)} />

        {/* SME Universal Profile Sub-Routes */}
        <Route path="/profile/instructions" element={renderSMEProfileSection(SMEInstructions, "instructions")} />
        <Route path="/profile/entity-overview" element={renderSMEProfileSection(SMEEntityOverview, "entityOverview")} />
        <Route path="/profile/ownership-management" element={renderSMEProfileSection(SMEOwnershipManagement, "ownershipManagement")} />
        <Route path="/profile/contact-details" element={renderSMEProfileSection(SMEContactDetails, "contactDetails")} />
        <Route path="/profile/legal-compliance" element={renderSMEProfileSection(SMELegalCompliance, "legalCompliance")} />
        <Route path="/profile/products-services" element={renderSMEProfileSection(SMEProductsServices, "productsServices")} />
        <Route path="/profile/how-did-you-hear" element={renderSMEProfileSection(SMEHowDidYouHear, "howDidYouHear")} />
        <Route path="/profile/declaration-consent" element={renderSMEProfileSection(SMEDeclarationConsent, "declarationConsent")} />

        {/* Investor Universal Profile Sub-Routes */}
        <Route path="/investor-profile/instructions" element={renderInvestorProfileSection(InvestorInstructions, "instructions")} />
        <Route path="/investor-profile/entity-overview" element={renderInvestorProfileSection(InvestorEntityOverview, "entityOverview")} />
        <Route path="/investor-profile/ownership-management" element={renderInvestorProfileSection(InvestorOwnershipManagement, "ownershipManagement")} />
        <Route path="/investor-profile/contact-details" element={renderInvestorProfileSection(InvestorContactDetails, "contactDetails")} />
        <Route path="/investor-profile/legal-compliance" element={renderInvestorProfileSection(InvestorLegalCompliance, "legalCompliance")} />
        <Route path="/investor-profile/products-services" element={renderInvestorProfileSection(InvestorProductsServices, "productsServices")} />
        <Route path="/investor-profile/how-did-you-hear" element={renderInvestorProfileSection(InvestorHowDidYouHear, "howDidYouHear")} />
        <Route path="/investor-profile/declaration-consent" element={renderInvestorProfileSection(InvestorDeclarationConsent, "declarationConsent")} />

        {/* Support Program Universal Profile Sub-Routes */}
        <Route path="/support-profile/instructions" element={renderSupportProfileSection(CatalystInstructions, "instructions")} />
        <Route path="/support-profile/entity-overview" element={renderSupportProfileSection(CatalystEntityOverview, "entityOverview")} />
        <Route path="/support-profile/contact-details" element={renderSupportProfileSection(CatalystContactDetails, "contactDetails")} />
        {/* Programmes are set up in the Programme Setup Workspace inside /support-profile (23 Dec 2026); the old form is retired. */}
        <Route path="/support-profile/program-details" element={<Navigate to="/support-profile" replace />} />
        <Route path="/support-profile/application-brief" element={renderSupportProfileSection(CatalystApplicationBrief, "applicationBrief")} />
        <Route path="/support-profile/matching-preference" element={renderSupportProfileSection(CatalystMatchingPreference, "generalMatchingPreference")} />
        <Route path="/support-profile/declaration-consent" element={renderSupportProfileSection(CatalystDeclarationConsent, "declarationConsent")} />
        <Route path="/support-profile/summary" element={renderSupportProfileSection(CatalystUniversalProfile, "summary")} />
        <Route path="accept-invitation" element={<AcceptInvitation />} />

        {/* Matches Routes */}
        <Route path="/matches" element={<Navigate to="/opportunities/customers" replace />} />
        <Route path="/opportunity-matches" element={<MovedTo to="/opportunities/tenders" />} />
        <Route path="/customer-matches" element={<MovedTo to="/opportunities/customers" />} />
        <Route path="/funding-matches" element={<MovedTo to="/opportunities/funding" tab="matches" />} />
        <Route path="/supplier-matches" element={<MovedTo to="/requests/products-services" tab="suppliers" />} />
        <Route path="/support-program-matches" element={<MovedTo to="/opportunities/support" />} />
        <Route path="/find-advisors" element={<MovedTo to="/requests/advisors" tab="matches" />} />
        <Route path="/investor-matches" element={withProtection(MatchesPage, {}, renderInvestorRoute)} />

        {/* Intern Matches Routes */}
        <Route path="/intern-matches-page" element={<MovedTo to="/requests/interns" tab="matches" />} />
        <Route path="/intern-dealflow-page" element={withProtection(InternDealflowPage, {}, renderSMERoute)} />
        <Route path="/intern-insights-page" element={withProtection(InternInsightsPage, {}, renderSMERoute)} />
        <Route path="/intern-table-page" element={withProtection(InternTablePage, {}, renderSMERoute)} />

        {/* Insights Routes */}
        <Route path="/insights" element={withProtection(BigInsights, {}, renderSMERoute)} />
        <Route path="/investor-insights" element={withProtection(InvestorInsights, { isInvestorProfile: true }, renderInvestorRoute)} />
        {/* BIG Insights moved onto the advisor Home as real-number tiles (advisor round, 22 Dec 2026). */}
        <Route path="/advisor-insights" element={<Navigate to="/advisor-home" replace />} />
        <Route path="/intern-insights" element={withProtection(InternInsights, {}, renderInternRoute)} />
        <Route path="/program-sponsor-insights" element={withProtection(ProgramSponsorInsights, {}, renderProgramSponsorRoute)} />
        <Route path="/support-insights" element={withProtection(CatalystInsights, { isCatalystProfile: true }, renderSupportProgramRoute)} />

        {/* ─── Associator Dashboard Routes ──────────────────────────────────────── */}
        <Route path="/associator-dashboard" element={withProtection(AssociatorDashboard, {}, renderAssociatorRoute)} />
        <Route path="/associator-profile" element={withProtection(AssociatorUniversalProfile, {}, renderAssociatorRoute)} />
        <Route path="/associator-matches" element={withProtection(AssociatorMatches, {}, renderAssociatorRoute)} />
        <Route path="/associator-ecosystem" element={withProtection(AssociatorEcosystem, {}, renderAssociatorRoute)} />
        <Route path="/associator-messages" element={withProtection(AssociatorMessages, {}, renderAssociatorRoute)} />
        <Route path="/associator-calendar" element={withProtection(Calendar, { role: "associator" }, renderAssociatorRoute)} />
        <Route path="/associator-documents" element={withProtection(AssociatorDocuments, {}, renderAssociatorRoute)} />
        <Route path="/associator-billings" element={withProtection(AssociatorBillings, {}, renderAssociatorRoute)} />
        <Route path="/associator-portfolio" element={withProtection(AssociatorPortfolio, {}, renderAssociatorRoute)} />
        <Route path="/associator-insights" element={withProtection(AssociatorInsights, {}, renderAssociatorRoute)} />
        <Route path = "/associator-settings" element = {withProtection(AssociateSettings, {}, renderAssociatorRoute)} />

        {/* Associator Universal Profile Sub-Routes */}
        <Route path="/associator-profile/instructions" element={renderAssociatorProfileSection(AssociatorInstructions, "instructions")} />
        <Route path="/associator-profile/entity-overview" element={renderAssociatorProfileSection(AssociatorEntityOverview, "entityOverview")} />
        <Route path="/associator-profile/contact-details" element={renderAssociatorProfileSection(AssociatorContactDetails, "contactDetails")} />
        <Route path="/associator-profile/declaration-consent" element={renderAssociatorProfileSection(AssociatorDeclarationConsent, "declarationConsent")} />

        {/* Associator Billing Routes */}
        <Route path="/associator/billing/info" element={withProtection(BillingInformationSMSE, {}, renderAssociatorRoute)} />
        <Route path="/associator/billing/subscriptions" element={withProtection(MySubscriptions, {}, renderAssociatorRoute)} />
        <Route path="/associator/billing/history" element={withProtection(BillingHistorySMSE, {}, renderAssociatorRoute)} />

        {/* Associator Ecosystem Routes */}
        <Route path="/associator-ecosystem/smse" element={withProtection(SMSEEcosystem, {}, renderAssociatorRoute)} />
        <Route path="/associator-ecosystem/investor" element={withProtection(InvestorEcosystem, {}, renderAssociatorRoute)} />
        <Route path="/associator-ecosystem/advisor" element={withProtection(AdvisorEcosystem, {}, renderAssociatorRoute)} />
        <Route path="/associator-ecosystem/catalyst" element={withProtection(CatalystEcosystem, {}, renderAssociatorRoute)} />

        {/* ─── Associator Admin Dashboard Routes (New) ───────────────────────────── */}
        <Route path="/associator-dashboard/subscriptions" element={withProtection(AssociationSubscriptions, {}, renderAssociatorRoute)} />
        <Route path="/associator-dashboard/governance" element={withProtection(AssociationAdminGovernance, {}, renderAssociatorRoute)} />
        <Route path="/associator-dashboard/marketplace" element={withProtection(AssociationUsersMarketplace, {}, renderAssociatorRoute)} />
        <Route path="/associator-dashboard/pilot" element={withProtection(AssociationPilotsCaseStudies, {}, renderAssociatorRoute)} />
        <Route path="/associator-dashboard/surveys" element={withProtection(AssociationSurveys, {}, renderAssociatorRoute)} />
        {/* ──────────────────────────────────────────────────────────────────────── */}

        {/* Protected Capital Market Facilitator (CMF) Routes */}
        <Route path="/cmf-profile" element={withProtection(CMFUniversalProfile, {}, renderCMFRoute)} />
        <Route path="/cmf-matches" element={withProtection(CMFMatches, {}, renderCMFRoute)} />
        <Route path="/cmf-cohorts" element={withProtection(CMFCohorts, {}, renderCMFRoute)} />
        <Route path="/cmf-cohorts/new" element={withProtection(CMFOnboardProfile, {}, renderCMFRoute)} />
        <Route path="/cmf/investments" element={withProtection(CatalystInvestments, {}, renderCMFRoute)} />
        <Route path="/cmf-portfolio" element={withProtection(CatalystInvestments, {}, renderCMFRoute)} />
        <Route path="/cmf-documents" element={withProtection(CMFDocuments, {}, renderCMFRoute)} />
        <Route path="/cmf-insights" element={withProtection(CatalystInsights, { isCatalystProfile: true }, renderCMFRoute)} />
        <Route path="/cmf-messages" element={withProtection(CatalystMessages, {}, renderCMFRoute)} />
        <Route path="/cmf-calendar" element={withProtection(Calendar, { role: "cmf" }, renderCMFRoute)} />
        <Route path="/cmf-settings" element={withProtection(Settings, {}, renderCMFRoute)} />
        <Route path="/cmf/billing" element={<Navigate to="/cmf/billing/subscriptions" replace />} />
        <Route path="/cmf/billing/info" element={withProtection(CMFBillingInfo, {}, renderCMFRoute)} />
        <Route path="/cmf/billing/subscriptions" element={withProtection(CMFSubscriptions, {}, renderCMFRoute)} />
        <Route path="/cmf/billing/history" element={withProtection(CMFBillingHistory, {}, renderCMFRoute)} />

        {/* Redirects */}
        <Route path="/universal-profile" element={<Navigate to="/investor-profile" replace />} />
        <Route path="/investor-universal-profile" element={<Navigate to="/investor-profile/instructions" replace />} />
        <Route path="/support-universal-profile" element={<Navigate to="/support-profile/instructions" replace />} />
        <Route path="/applications/funding-application" element={<Navigate to="/applications/funding" replace />} />
        <Route path="/applications/product-application" element={<Navigate to="/applications/product" replace />} />
        <Route path="/applications/advisory-application" element={<Navigate to="/applications/advisory" replace />} />
        <Route path="/advisor" element={<Navigate to="/advisor-profile" replace />} />
        <Route path="/advisor-profile-main" element={<Navigate to="/advisor-profile/personal-professional-overview" replace />} />
        <Route path="/advisor-matches" element={<Navigate to="/find-advisors" replace />} />
        <Route path="/intern" element={<Navigate to="/intern-home" replace />} />
        <Route path="/intern-profile-main" element={<Navigate to="/intern-profile/instructions" replace />} />
        <Route path="/program-sponsor" element={<Navigate to="/program-sponsor-profile" replace />} />
        <Route path="/program-sponsor-profile-main" element={<Navigate to="/program-sponsor-profile/instructions" replace />} />
        <Route path="/applications/intern-application" element={<Navigate to="/applications/intern" replace />} />
        <Route path="/associator" element={<Navigate to="/associator-dashboard" replace />} />
        <Route path="/associator-universal-profile" element={<Navigate to="/associator-profile/instructions" replace />} />
        <Route path="/cmf-home" element={<Navigate to="/cmf-profile" replace />} />
        <Route path="/cmf" element={<Navigate to="/cmf-profile" replace />} />
     
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Router>
  )
}

export default App
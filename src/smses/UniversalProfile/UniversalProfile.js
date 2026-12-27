import { announceProfileSaved } from "../../website/companyWebsite"
import { askServerToSaveSummary } from "../../services/companySummary"
import { adoptIds, joinOwnership, loadRegisters, saveProfile, withoutPrivate } from "./privateRegisters"
import { useState, useEffect, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { Check, ChevronRight, ChevronLeft, Save, X, ArrowRight, Users } from "lucide-react"
import { doc, getDoc } from "firebase/firestore"
import { ref, uploadBytes, getDownloadURL } from "firebase/storage"
import { auth, db, storage } from "../../firebaseConfig"
import "./UniversalProfile.css"
import "./UniversalProfileForm.css"
import { VisStyle } from "../../opportunities/visuals"
import Workspace from "./Workspace"
import { sectionCompletion, sectionStatus, vaultDocuments } from "./profileCompletion"
import { VaultContext } from "./file-upload"
import { monthFromText } from "./fyEnd"
import { termsOk } from "./legal"
import EntityOverview from "./entity-overview"
import BrandAssets from "./brand-assets"
import OwnershipManagement from "./ownership-management"
import ContactDetails from "./contact-details"
import LegalCompliance from "./legal-compliance"
import Governance from "./governance"
import FinancialOverview from "./FinancialOverview"
import OperationsOverview from "./OperationsOverview"
import ProductsServices from "./products-services"
import Documents from "./Documents"
import DeclarationConsent from "./declaration-consent"
import ProfileView from "./ProfileView"
import { onAuthStateChanged } from "firebase/auth"
import { getFunctions, httpsCallable } from "firebase/functions";
import { ROLE_PERMISSIONS, resolveProfileContext } from "../../utils/profile-context";
import ProfileScopeSwitcher from "../../utils/ProfileScopeSwitcher";
import { checkIsNGO } from "./ngoTaxonomy";
import { useSmeObjectiveView } from "../../hooks/useSmeObjectiveView";
import {
  filterProfileSectionsForObjective,
  getObjectiveViewConfig,
} from "../../utils/smeObjectiveView";

export const getProfileSections = (isNGO = false) => [
  { id: "instructions", label: "Overview" },
  { id: "entityOverview", label: "Entity\nOverview" },
  { id: "brandAssets", label: isNGO ? "Organisation\nAssets" : "Brand\nAssets" },
  { id: "productsServices", label: isNGO ? "Programmes &\nServices" : "Products &\nServices" },
  { id: "ownershipManagement", label: isNGO ? "Leadership &\nGovernance" : "Ownership &\nManagement" },
  { id: "legalCompliance", label: "Legal &\nCompliance" },
  { id: "operationsOverview", label: "Operations\nOverview" },
  { id: "financialOverview", label: "Financial\nOverview" },
  { id: "governance", label: isNGO ? "ESG\nReadiness" : "ESG\nOverview" },
  { id: "contactDetails", label: "Contact\nDetails" },
  { id: "documents", label: "Supporting\nDocuments" },
  { id: "declarationConsent", label: "Review &\nSign-off" },
]

const sectionValidations = {
  instructions: () => true,
  entityOverview: (data) => {
    const isNgoData = data.entityType === "NGO" || data.entityType === "NGO / Non-profit organisation" || ["NPC", "Trust", "Voluntary association", "Foreign non-profit entity"].includes(data.legalStructure)
    if (isNgoData) {
      return Boolean(
        data.registeredName &&
        data.registrationNumber &&
        data.legalStructure &&
        data.entitySize &&
        data.mission
      )
    }
    return Boolean(
      data.registeredName &&
      data.registrationNumber &&
      data.entityType &&
      data.legalStructure &&
      data.entitySize &&
      data.financialYearEnd &&
      data.yearsInOperation >= 0 &&
      data.operationStage &&
      Array.isArray(data.economicSectors) && data.economicSectors.length > 0 &&
      Array.isArray(data.operatingCountries) && data.operatingCountries.length > 0 &&
      data.businessDescription
    )
  },
  brandAssets: () => true,
  ownershipManagement: () => true,
  contactDetails: (data) => {
    const requiredFields = [data.contactTitle, data.contactName, data.position, data.businessPhone, data.mobile, data.email, data.physicalAddress]
    const hasAllRequired = requiredFields.every((f) => typeof f === "string" && f.trim() !== "")
    const postalAddressValid = data.sameAsPhysical || (typeof data.postalAddress === "string" && data.postalAddress.trim() !== "")
    return hasAllRequired && postalAddressValid
  },
  legalCompliance: () => true,
  operationsOverview: (data) => (
    data.multipleSuppliers !== undefined && data.multipleSuppliers !== "" &&
    data.contingencyPlan !== undefined && data.contingencyPlan !== "" &&
    data.trackPerformanceMetrics !== undefined && data.trackPerformanceMetrics !== "" &&
    data.threeSuccessfulDeliveries !== undefined && data.threeSuccessfulDeliveries !== "" &&
    data.hasCapacityToIncrease !== undefined && data.hasCapacityToIncrease !== "" &&
    data.hasFormalProcedures !== undefined && data.hasFormalProcedures !== "" &&
    data.hasMajorIncidents !== undefined && data.hasMajorIncidents !== ""
  ),
  financialOverview: () => true,
  governance: () => true,
  productsServices: () => true,
  documents: () => true,
  declarationConsent: (data) => Boolean(data?.accuracy && data?.dataProcessing && termsOk(data)),
}

const validateAllSections = (
  formData,
  completedSections,
  isNGO = false,
  requiredSectionIds = null
) => {
  const sectionList = getProfileSections(isNGO).filter(
    (section) => !requiredSectionIds || requiredSectionIds.has(section.id)
  )
  const sectionStatus = {}
  let allValid = true
  sectionList.forEach((section) => {
    const sectionId = section.id
    const isValid = sectionValidations[sectionId](formData[sectionId] || {})
    sectionStatus[sectionId] = { valid: isValid, completed: completedSections[sectionId], name: section.label }
    if (!isValid || !completedSections[sectionId]) allValid = false
  })
  return { allValid, sectionStatus }
}

// ── Role helpers ─────────────────────────────────────────────────────────────
// The role coming back from profile-context (or stored on the user doc) is normalised here,
// so an unexpected value ("admin", "Owner", "facilitator", undefined) can never lock a user out.
const ALL_SECTION_IDS = getProfileSections(false).map((s) => s.id)
const FALLBACK_ROLE_PERMISSIONS = {
  owner: { canEditAll: true, sections: ALL_SECTION_IDS },
  companyadmin: { canEditAll: false, sections: ["entityOverview", "brandAssets", "contactDetails", "legalCompliance", "operationsOverview", "financialOverview", "governance", "productsServices", "documents"] },
  manager: { canEditAll: false, sections: ["contactDetails", "productsServices", "operationsOverview", "documents"] },
  employee: { canEditAll: false, sections: ["contactDetails", "documents"] },
  viewer: { canEditAll: false, sections: [] },
}
const ROLE_ALIASES = {
  owner: "owner", facilitator: "owner", cmf: "owner",
  companyadmin: "companyadmin", company_admin: "companyadmin", "company admin": "companyadmin", admin: "companyadmin",
  manager: "manager", employee: "employee", viewer: "viewer",
}
const normalizeRole = (role) => (typeof role === "string" ? ROLE_ALIASES[role.trim().toLowerCase()] || null : null)
const getRolePermissions = (role) => {
  const r = normalizeRole(role)
  if (!r) return null
  const imported = ROLE_PERMISSIONS && ROLE_PERMISSIONS[r]
  const usable = imported && (imported.canEditAll === true || Array.isArray(imported.sections))
  return usable ? imported : FALLBACK_ROLE_PERMISSIONS[r]
}

const readDeepLinkSection = () => {
  if (typeof window === "undefined") return null
  const requested = new URLSearchParams(window.location.search).get("section")
  return getProfileSections(false).some((s) => s.id === requested) ? requested : null
}

const STATUS_TONE = { Complete: "#2E7D5B", "Needs review": "#B86E00", "In progress": "#9E6E3C", "Not started": "#6B6B6B" }

const onboardingSteps = [
  { title: "Welcome to Universal Profile", content: "This profile will help us understand your organisation better and provide you with tailored services." },
  { title: "Step 1: Start from the overview", content: "The overview shows how complete your profile is, what is still to do and the company documents it produces." },
  { title: "Step 2: Fill in Your Details", content: "Complete each section with accurate information about your organisation entity, ownership, and operations." },
  { title: "Step 3: Upload Documents", content: "Upload your documents once. They are kept in My Documents and reused across BIG. We accept PDF, Word, Excel, and image files." },
  { title: "Step 4: Review & Submit", content: "Review and sign-off lists anything still missing. Submit when you are ready. You can always edit later." },
]

export default function UniversalProfile() {
  const [loading, setLoading] = useState(true)
  // Messages show as a toast, not a browser pop-up (visual pass, 13 Dec 2026).
  const [note, setNote] = useState(null)
  const say = (text, tone = "good") => { setNote({ text, tone }); setTimeout(() => setNote((n) => (n && n.text === text ? null : n)), 5000) }
  const [error, setError] = useState(null)
  const navigate = useNavigate()

  const [profileSubmitted, setProfileSubmitted] = useState(false)
  const [profileData, setProfileData] = useState(null)
  const [isCompanyMember, setIsCompanyMember] = useState(false)
  const [profileSectionGrants, setProfileSectionGrants] = useState(null)
  const [effectiveUserId, setEffectiveUserId] = useState(null)
  const [userRole, setUserRole] = useState(null)
  const [companyName, setCompanyName] = useState("")
  const [editPermissions, setEditPermissions] = useState({})
  const [editHistory, setEditHistory] = useState([])
  const {
    primaryObjective,
    showEverything,
    setShowEverything,
    loading: objectiveLoading,
  } = useSmeObjectiveView();
  const [showWelcomePopup, setShowWelcomePopup] = useState(false)
  const [showCongratulationsPopup, setShowCongratulationsPopup] = useState(false)
  const [currentOnboardingStep, setCurrentOnboardingStep] = useState(0)
  const [deepLinkSection] = useState(readDeepLinkSection)
  const [activeSection, setActiveSection] = useState(deepLinkSection || "instructions")
  const [showSummary, setShowSummary] = useState(false)
  const [isEditing, setIsEditing] = useState(!!deepLinkSection)
  const [authUser, setAuthUser] = useState(null)
  // "saved" | "unsaved" | "saving" — shown in the bottom bar of every section.
  const [saveState, setSaveState] = useState("saved")
  const unsavedSections = useRef(new Set())

  const isDevMode = typeof window !== "undefined" && (
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
  )

  useEffect(() => {
    // Trying out NGO mode without an NGO account: a developer's own computer only
    if (isDevMode) {
      if (window.location.search.includes("ngo=true")) {
        sessionStorage.setItem("ngoDevMode", "true")
        sessionStorage.setItem("devMode", "true")
      } else if (window.location.search.includes("ngo=false")) {
        sessionStorage.setItem("ngoDevMode", "false")
      }
    }
  }, [])

  const toggleNgoMode = () => {
    const nextNgo = !isNGO
    sessionStorage.setItem("ngoDevMode", nextNgo.toString())
    sessionStorage.setItem("devMode", "true")
    setFormData((prev) => ({
      ...prev,
      entityOverview: {
        ...prev.entityOverview,
        entityType: nextNgo ? "NGO" : "SME",
        legalStructure: nextNgo ? "NPC" : "(pty) Ltd",
      },
    }))
  }
  const canEditSection = (sectionId) => {
    if (normalizeRole(userRole) === "owner") return true
    const permissions = getRolePermissions(userRole)
    if (!permissions) return false
    return permissions.canEditAll === true || (Array.isArray(permissions.sections) && permissions.sections.includes(sectionId))
  }

  const [completedSections, setCompletedSections] = useState({
    instructions: true, entityOverview: false, brandAssets: false, ownershipManagement: false,
    contactDetails: false, legalCompliance: false, operationsOverview: false,
    financialOverview: false, governance: false, productsServices: false,
    documents: false, declarationConsent: false,
  })

  const [validationModal, setValidationModal] = useState({ open: false, title: "", messages: [] })

  const [formData, setFormData] = useState({
    instructions: {},
    entityOverview: {
      registeredName: "", tradingName: "", registrationNumber: "", entityType: "",
      legalStructure: "", entitySize: "", financialYearEnd: "", yearsInOperation: "",
      operationStage: "", economicSectors: [], businessDescription: "",
      operatingCountries: [], operatingProvinces: [],
      memberOfAssociation: "", industryAssociations: [], industryAssociationsOther: "",
    },
    brandAssets: {
      brandsOwned: "", brandsRepresented: "", holdsFranchises: "", holdsAgencies: "",
      companyLogo: "", companyLetterhead: "", orgStructure: "",
      mission: "", focusAreas: [], targetBeneficiaryGroups: [], targetBeneficiaryGroupsOther: "",
      operatingModel: "", geographicReach: "", communitiesServed: "",
      paidStaffCount: "", volunteerCount: "",
    },
    ownershipManagement: {
      shareholders: [{ name: "", country: "", shareholding: "", issuedShares: "", race: "", gender: "", isYouth: false, isDisabled: false, isAlsoDirector: false, doa: "", linkedin: "" }],
      directors: [{ name: "", roles: [], customRole: "", nationality: "", linkedin: "", execType: "", race: "", gender: "", isYouth: false, isDisabled: false, committeeMembership: [], customCommittee: "", doa: "", cv: null }],
      executives: [{ name: "", position: "", customPosition: "", department: "", nationality: "", linkedin: "", race: "", gender: "", isYouth: false, isDisabled: false, doa: "", cv: null }],
      employees: [{ name: "", qualification: "", role: "", customRole: "", isCertificationCompulsory: "no" }],
      totalAuthorisedShares: "", totalIssuedShares: "",
      permanentEmployees: "", contractEmployees: "", internshipEmployees: "", temporaryEmployees: "",
      activeInterests: [], previousInterests: [],
      businessLeadership: { ownerLed: "", primaryMotivation: "", growthAmbition: "", founderFullTime: "", opennessToAdvice: "", decisionGovernance: "" },
    },
    contactDetails: { contactTitle: "", contactName: "", position: "", businessPhone: "", mobile: "", email: "", physicalAddress: "", sameAsPhysical: false, postalAddress: "" },
    legalCompliance: {
      taxNumber: "", taxClearancePin: "", payeNumber: "", vatNumber: "",
      uifStatus: "", uifNumber: "", coidaNumber: "", bbbeeLevel: "",
      pendingLegalJudgments: "", pendingLegalJudgmentsDetails: "",
    },
    operationsOverview: {
      outsourcesValueChain: "", outsourcedServices: "", outsourcedValue: "", outsourcedCurrency: "ZAR",
      importExport: "none", importExportValue: "", importExportCurrency: "ZAR",
      operatesOnContract: "", totalContractValue: "", contractCurrency: "ZAR",
      multipleSuppliers: "", contingencyPlan: "", suppliers: [],
      premisesStatus: "", leaseExpiryDate: "", premisesType: "", premisesSize: "",
      hasBranches: "", numberOfBranches: "", branchLocations: "", branchStaff: "",
      industryAccreditations: [], industryAccreditationsOther: "",
      trackPerformanceMetrics: "", threeSuccessfulDeliveries: "", hasCapacityToIncrease: "",
      hasFormalProcedures: "", hasMajorIncidents: "", operationalChallenges: "",
    },
    financialOverview: {
      annualRevenue: "", currentValuation: "", existingDebt: "", incomeCurrency: "ZAR",
      incomeTurnoverCurrent: "", incomeCOGSCurrent: "", incomeGrossProfitCurrent: "",
      incomeOperatingProfitCurrent: "", incomeNetProfitCurrent: "",
      incomeTurnoverPrevious: "", incomeCOGSPrevious: "", incomeGrossProfitPrevious: "",
      incomeOperatingProfitPrevious: "", incomeNetProfitPrevious: "",
      balanceCurrentAssetsCurrent: "", balanceTotalAssetsCurrent: "",
      balanceCurrentLiabilitiesCurrent: "", balanceLongTermLiabilitiesCurrent: "",
      balanceEquityCurrent: "", balanceTotalLiabilitiesCurrent: "",
      balanceCurrentAssetsPrevious: "", balanceTotalAssetsPrevious: "",
      balanceCurrentLiabilitiesPrevious: "", balanceLongTermLiabilitiesPrevious: "",
      balanceEquityPrevious: "", balanceTotalLiabilitiesPrevious: "",
      hasAccountingSoftware: "", accountingSoftwareName: "",
      booksUpToDate: "", booksUpToDateDetails: "",
      hasManagementAccounts: "", latestManagementAccounts: "", managementAccountsDocs: [],
      isInsured: "", insuranceBrokerName: "", insuranceBrokerContact: "", insuranceContactPerson: "",
      hasFinancialStatements: "", financialStatementsYears: [], financialStatementsDocs: [],
      financialsAudited: "", auditedFinancialsDocs: [],
      salesTerms: "", hasOverdraft: "", overdraftValue: "", overdraftUtilised: "",
      directorsSurety: "", debtorsCeded: "", financialYearEnd: "", bonds: "",
      financialChallenges: [], financialChallengesElaboration: "",
      seekingFunding: "", fundraisingHistory: "", supportTypeNeeded: [],
    },
    governance: {
      governanceChecklist: {}, membersHaveMultipleBusinesses: "", conflictOfInterest: [],
      ethicsTrainingFrequency: "", lastEthicsTrainingDate: "",
      strategicClarity: {}, riskManagement: {}, transparencyReporting: {},
      adverseListings: "", adverseListingsDetails: "", courtNotices: "", courtNoticesDetails: "",
      exposureType: "", complianceRequired: "", permitsInPlace: "", incidents: "", controls: "",
      employmentPractices: "", healthSafety: "", fairTreatment: "", skillsDevelopment: "",
      supplyChain: "", socialIncidents: "", beneficiarySafeguarding: "",
      complaintsMechanism: "", volunteerConduct: "",
    },
    productsServices: {
      offeringType: "", offerings: [], targetMarket: "", keyClients: [], customerTypes: [],
    },
    howDidYouHear: {},
    documents: {
      registrationCertificate: [], certifiedIds: [], shareRegister: [],
      proofOfAddress: [], taxClearanceCert: [], vatCertificate: [],
      bbbeeCert: [], otherCerts: [], industryAccreditationDocs: [],
      companyProfile: [], clientReferences: [],
    },
    declarationConsent: { accuracy: false, dataProcessing: false, termsConditions: false, promotionalVisibility: false, authorisedSubmitter: false },
  })

  const isNGO = checkIsNGO(formData, authUser)
  const isExternalProfileView =
    sessionStorage.getItem("investorViewMode") === "true" ||
    (sessionStorage.getItem("viewOrigin") === "cmf" &&
      Boolean(sessionStorage.getItem("viewingSMEId")))
  const objectiveViewActive =
    !objectiveLoading &&
    !isExternalProfileView &&
    !isCompanyMember &&
    !showEverything &&
    Boolean(getObjectiveViewConfig(primaryObjective))
  const objectiveProfileSectionIds =
    getObjectiveViewConfig(primaryObjective)?.profileSections || null
  const permittedSections = getProfileSections(isNGO).filter((section) =>
    !isCompanyMember ||
    !Array.isArray(profileSectionGrants) ||
    profileSectionGrants.includes(section.id)
  )
  const objectiveSections = objectiveViewActive
    ? filterProfileSectionsForObjective(permittedSections, primaryObjective)
    : permittedSections
  const sections = objectiveViewActive && deepLinkSection === "brandAssets"
    ? permittedSections.filter((section) => section.id === deepLinkSection || objectiveSections.some(({ id }) => id === section.id))
    : objectiveSections
  const visibleProfileSectionIds = sections.map((section) => section.id)

  useEffect(() => {
    if (sections.length && !sections.some((section) => section.id === activeSection)) {
      setActiveSection(sections[0].id)
    }
  }, [sections, activeSection])

  // ── Auth + company membership ──────────────────────────────────────────────
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user)
      if (user) {
        try {
          const ctx = await resolveProfileContext({ force: true })
          const resolvedRole = normalizeRole(ctx.role) || (ctx.isMember && !ctx.isCmf ? "viewer" : "owner")
          setUserRole(resolvedRole)
          setIsCompanyMember(ctx.isMember)
          setProfileSectionGrants(
            Array.isArray(ctx.accessPermissions?.profileSections)
              ? ctx.accessPermissions.profileSections
              : null
          )
          setEffectiveUserId(ctx.profileId)
          setCompanyName(ctx.companyName || "")
          setEditPermissions(getRolePermissions(resolvedRole) || FALLBACK_ROLE_PERMISSIONS.viewer)
          if (!ctx.isCmf && !ctx.isMember) {
            const savedData = localStorage.getItem(getUserSpecificKey("universalProfileData"))
            const savedCompleted = localStorage.getItem(getUserSpecificKey("universalProfileCompletedSections"))
            const savedStatus = localStorage.getItem(getUserSpecificKey("profileSubmitted"))
            const hasSeenWelcome = localStorage.getItem(getUserSpecificKey("hasSeenWelcomePopup")) === "true"
            if (savedData) {
              const parsed = JSON.parse(savedData)
              setFormData((prev) => {
                const merged = { ...prev }
                Object.keys(parsed).forEach((k) => {
                  merged[k] = prev[k] && typeof prev[k] === "object" && !Array.isArray(prev[k]) ? { ...prev[k], ...parsed[k] } : parsed[k]
                })
                return merged
              })
            }
            if (savedCompleted) setCompletedSections((prev) => ({ ...prev, ...JSON.parse(savedCompleted), instructions: true }))
            if (savedStatus === "true") { setProfileSubmitted(true); if (!deepLinkSection) setShowSummary(true) }
            if (!hasSeenWelcome) { setShowWelcomePopup(true); localStorage.setItem(getUserSpecificKey("hasSeenWelcomePopup"), "true") }
          }
        } catch (error) {
          console.error("Error checking company membership:", error)
          setEffectiveUserId(user.uid); setUserRole("owner"); setEditPermissions(getRolePermissions("owner"))
        }
      } else {
        if (isDevMode) {
          setUserRole("owner")
          setEditPermissions(getRolePermissions("owner") || FALLBACK_ROLE_PERMISSIONS.owner)
          setEffectiveUserId("dev-mock-ngo-user")
        } else {
          navigate("/login")
        }
      }
      setLoading(false)
    })
    return () => unsubscribe()
  }, [])

  useEffect(() => {
    if (!deepLinkSection) return
    window.scrollTo(0, 0)
    window.history.replaceState({}, "", window.location.pathname)
  }, [deepLinkSection])

  const registersAllowed = useRef(null) // the company whose private record has been read; until then it can't be saved over

  const getUserSpecificKey = (baseKey) => {
    const userId = effectiveUserId || auth.currentUser?.uid
    return userId ? `${baseKey}_${userId}` : baseKey
  }

  useEffect(() => {
    const isCmfView = sessionStorage.getItem("viewOrigin") === "cmf" && sessionStorage.getItem("viewingSMEId")
    if (isCmfView) return
    if (isCompanyMember) return
    const userId = auth.currentUser?.uid; if (!userId) return
    localStorage.setItem(getUserSpecificKey("universalProfileData"), JSON.stringify(withoutPrivate(formData)))
    localStorage.setItem(getUserSpecificKey("universalProfileCompletedSections"), JSON.stringify(completedSections))
    localStorage.setItem(getUserSpecificKey("profileSubmitted"), profileSubmitted.toString())
  }, [formData, completedSections, profileSubmitted, isCompanyMember])

  const updateFormData = (section, data) => { setFormData((prev) => ({ ...prev, [section]: { ...prev[section], ...data } })) }

  const markSectionAsCompleted = (section) => {
    const updated = { ...completedSections, [section]: true }
    setCompletedSections(updated)
    const userId = effectiveUserId || auth.currentUser?.uid
    if (userId) {
      const isCmfView = sessionStorage.getItem("viewOrigin") === "cmf" && sessionStorage.getItem("viewingSMEId")
      if (!isCmfView) localStorage.setItem(getUserSpecificKey("universalProfileCompletedSections"), JSON.stringify(updated))
    }
    return updated
  }

  const navigateToNextSection = () => {
    const index = sections.findIndex((s) => s.id === activeSection)
    if (index < sections.length - 1) { setActiveSection(sections[index + 1].id); window.scrollTo(0, 0) }
  }

  const navigateToPreviousSection = () => {
    const index = sections.findIndex((s) => s.id === activeSection)
    if (index > 0) { setActiveSection(sections[index - 1].id); window.scrollTo(0, 0) }
  }

  const handleEditProfile = () => { setIsEditing(true); setShowSummary(false); setActiveSection("entityOverview"); window.scrollTo(0, 0) }

  const uploadFilesAndReplaceWithURLs = async (data, section) => {
    const uploadRecursive = async (item, pathPrefix) => {
      if (item instanceof File) {
        const fileRef = ref(storage, `universalProfile/${auth.currentUser?.uid}/${pathPrefix}`)
        await uploadBytes(fileRef, item)
        return await getDownloadURL(fileRef)
      } else if (Array.isArray(item)) {
        return await Promise.all(item.map((entry, idx) => uploadRecursive(entry, `${pathPrefix}/${idx}`)))
      } else if (typeof item === "object" && item !== null) {
        const updated = {}
        for (const key in item) updated[key] = await uploadRecursive(item[key], `${pathPrefix}/${key}`)
        return updated
      }
      return item
    }
    return await uploadRecursive(data, section)
  }

  const saveDataToFirebase = async (section = null, isFinalSubmit = false, completedSectionsToSave = completedSections) => {
    try {
      setSaveState("saving")
      await saveDataToFirebaseInner(section, isFinalSubmit, completedSectionsToSave)
      if (section) unsavedSections.current.delete(section); else unsavedSections.current.clear()
      setSaveState(unsavedSections.current.size ? "unsaved" : "saved")
    } catch (e) {
      setSaveState("unsaved")
      setLoading(false)
      say(!e?.code || e.code === "registers-not-allowed" ? e.message : "Your changes weren't saved. Check your connection and try again.", "bad")
      throw e
    }
  }

  const saveDataToFirebaseInner = async (section = null, isFinalSubmit = false, completedSectionsToSave = completedSections) => {
    setLoading(true)
    const userId = effectiveUserId || auth.currentUser?.uid
    const currentUser = auth.currentUser
    if (!userId) { setLoading(false); throw new Error("User not logged in.") }
    if (!section && isCompanyMember) {
      setLoading(false)
      throw new Error("Company members cannot submit the full company profile.")
    }
    if (section && !canEditSection(section)) {
      say(`You don't have permission to edit the ${sections.find((s) => s.id === section)?.label.replace(/\n/g, " ")} section.`, "bad")
      setLoading(false); return
    }
    const docRef = doc(db, "universalProfiles", userId)
    const sectionData = section ? formData[section] : formData
    const uploaded = section
      ? { ...(section !== "instructions" && { [section]: await uploadFilesAndReplaceWithURLs(sectionData, section) }) }
      : await uploadFilesAndReplaceWithURLs(sectionData, "full")
    const userDocRef = doc(db, "users", currentUser.uid)
    const userDocSnap = await getDoc(userDocRef)
    const userName = userDocSnap.exists() ? userDocSnap.data().username || userDocSnap.data().email || currentUser.email : currentUser.email
    const editLogEntry = {
      editedBy: currentUser.uid, editedByName: userName, editedByEmail: currentUser.email,
      role: userRole, section: section || "full_profile",
      sectionName: section ? sections.find((s) => s.id === section)?.label.replace(/\n/g, " ") : "Full Profile",
      timestamp: new Date().toISOString(), action: isFinalSubmit ? "submitted" : "updated",
    }
    const profileSnap = await getDoc(docRef)
    const existingHistory = profileSnap.exists() ? profileSnap.data().editHistory || [] : []
    const dataToSave = {
      ...uploaded,
      completedSections: isFinalSubmit ? { ...completedSectionsToSave, declarationConsent: true } : completedSectionsToSave,
      lastEditedBy: currentUser.uid, lastEditedByName: userName,
      lastEditedAt: new Date().toISOString(), lastEditedByRole: userRole,
      editHistory: [...existingHistory, editLogEntry],
    }

    const triggerPayload = {}
    if (section) {
      if (["contactDetails", "entityOverview", "productsServices"].includes(section)) triggerPayload.triggerLegitimacyEvaluation = true
      if (["financialOverview"].includes(section)) triggerPayload.triggerFundabilityEvaluation = true
      if (["operationsOverview", "entityOverview"].includes(section)) triggerPayload.triggerOperationalEvaluation = true
      if (["ownershipManagement"].includes(section)) triggerPayload.triggerLeadershipEvaluation = true
      if (["governance", "ownershipManagement"].includes(section)) triggerPayload.triggerGovernanceEvaluation = true
      if (section === "documents") { triggerPayload.triggerLegitimacyEvaluation = true; triggerPayload.triggerFundabilityEvaluation = true }
      if (section === "legalCompliance") { triggerPayload.triggerLegitimacyEvaluation = true; triggerPayload.triggerGovernanceEvaluation = true }
    }
    // ID numbers and addresses go to the private record, in the same write.
    const savedOwnership = await saveProfile(docRef, userId, { ...triggerPayload, ...dataToSave }, { allowed: registersAllowed.current === userId })
    if (savedOwnership) setFormData((prev) => ({ ...prev, ownershipManagement: adoptIds(prev.ownershipManagement, savedOwnership) }))
    announceProfileSaved() // My Website picks up a changed address straight away
    askServerToSaveSummary(userId) // what other members see; not waited for
    setProfileData((previous) => ({ ...previous, ...withoutPrivate(uploaded) }))
    setEditHistory([...existingHistory, editLogEntry])
    setLoading(false)
  }

  const handleSaveSection = async () => {
    await saveDataToFirebase(activeSection);
    // No email or message per section save: the browser can't send them, and one per save would be noise.
    say("Section saved")
  }

  const handleSaveAndContinue = async () => {
    const sectionData = formData[activeSection] || {}
    const isValid = sectionValidations[activeSection]?.(sectionData)
    if (!isValid) {
      const errors = []
      if (activeSection === "entityOverview") errors.push("Entity Overview is incomplete.")
      else if (activeSection === "contactDetails") errors.push("Contact Details is incomplete.")
      else if (activeSection === "operationsOverview") errors.push("Operations Overview is incomplete.")
      else errors.push(`${sections.find((s) => s.id === activeSection)?.label.replace(/\n/g, " ")} is incomplete.`)
      if (activeSection !== "instructions") setValidationModal({ open: true, title: "Please review:", messages: errors })
      return
    }
    const updated = markSectionAsCompleted(activeSection)
    await saveDataToFirebase(activeSection, false, updated)
    navigateToNextSection()
  }

  const sendConsentConfirmationEmail = async (userEmail, smeName) => {
    try {
      const functions = getFunctions()
      const sendConsentConfirmation = httpsCallable(functions, 'sendConsentConfirmation')
      await sendConsentConfirmation({ userId: auth.currentUser?.uid, email: userEmail, name: smeName })
    } catch (error) { console.error("Failed to send consent email:", error) }
  }

  const handleSubmitProfile = async () => {
    if (isCompanyMember) {
      say("Only the company owner can submit the full company profile.", "bad")
      return
    }
    const completedWithDeclaration = { ...completedSections, declarationConsent: true }
    const { allValid, sectionStatus } = validateAllSections(
      formData,
      completedWithDeclaration,
      isNGO,
      objectiveViewActive ? objectiveProfileSectionIds : null
    )
    if (!allValid) {
      const issues = Object.entries(sectionStatus).filter(([_, s]) => !s.valid || !s.completed).map(([_, s]) => `❌ ${s.name.replace(/\n/g, " ")} is incomplete or invalid.`)
      say(`Not ready to submit yet: ${issues.join("; ")}`, "bad")
      return
    }
    try {
      const updated = markSectionAsCompleted("declarationConsent")
      await saveDataToFirebase(null, true, updated)
      const userEmail = formData.contactDetails?.email
      const smeName = formData.entityOverview?.registeredName || "there"
      if (userEmail) await sendConsentConfirmationEmail(userEmail, smeName)
      // The "queued for vetting" notice is sent by the server (backend round), not from the browser.
      setProfileSubmitted(true)
      const hasSeenCongrats = localStorage.getItem(getUserSpecificKey("hasSeenCongratulationsPopup")) === "true"
      if (!hasSeenCongrats) { setShowCongratulationsPopup(true); localStorage.setItem(getUserSpecificKey("hasSeenCongratulationsPopup"), "true") }
      else setShowSummary(true)
      setIsEditing(false)
      window.scrollTo(0, 0)
    } catch (err) { console.error("Failed to submit profile:", err); say("We couldn't submit your profile. Nothing was lost. Try again.", "bad"); setProfileSubmitted(false) }
  }

  const handleRegistrationComplete = async () => { say("Your profile has been submitted"); setTimeout(() => navigate("/dashboard"), 1200) }
  const handleNextOnboardingStep = () => { if (currentOnboardingStep < onboardingSteps.length - 1) setCurrentOnboardingStep(currentOnboardingStep + 1); else setShowWelcomePopup(false) }
  const handleCloseWelcomePopup = () => setShowWelcomePopup(false)
  const handleCloseCongratulationsPopup = () => { setShowCongratulationsPopup(false); setShowSummary(true); window.scrollTo(0, 0) }
  const handleNavigateToFunding = () => navigate("/applications/funding")

  const openSection = async (id) => {
    if (id === "documents") {
      // My Documents is another page, so save every changed section first. If one can't be saved, stay here (QA SME-38).
      try { for (const changed of [...unsavedSections.current]) await saveDataToFirebase(changed) } catch { return }
      navigate("/my-documents")
      return
    }
    setActiveSection(id)
    window.scrollTo(0, 0)
  }
  const [outputBusy, setOutputBusy] = useState(null)
  const outputHandler = async (kind, print = false) => {
    if (outputBusy) return
    setOutputBusy(kind)
    try {
      const out = await import("./profileOutputs")
      const data = formData
      let done = "saved"
      if (kind === "companyProfile") done = await out.downloadCompanyProfile(data, { isNGO, print })
      else if (kind === "fullProfile") done = await out.downloadFullProfile(data, { sections: getProfileSections(isNGO), print })
      else if (kind === "registersPdf") done = await out.downloadRegistersPdf(data, { print })
      else if (kind === "registersXlsx") await out.downloadRegistersXlsx(data)
      say(done === "printing" ? "Your print window is opening." : done === "opened" ? "Your document is open in a new tab. Print it from there." : "Your document is downloading.")
    } catch (err) {
      console.error("Could not make the document:", err)
      say("We couldn't make that document. Nothing was lost. Try again.", "bad")
    } finally {
      setOutputBusy(null)
    }
  }
  const navStatus = (id) => {
    if (id === "instructions") return ""
    // Complete only when at least one document is on file, for SMEs and NGOs alike
    // (NGOs from 22 Dec; SMEs from 24 Dec 2026, QA SME-39). Same rule as the overview.
    if (id === "documents") {
      return vaultDocuments(formData, profileData || {}).length > 0 ? "Complete" : "Not started"
    }
    return sectionStatus(sectionCompletion(id, formData, isNGO), completedSections[id])
  }

  const renderActiveSection = () => {
    const sectionData = formData[activeSection] || {}
    const commonProps = {
      data: sectionData,
      updateData: (data) => updateFormData(activeSection, data),
      isNGO,
      allFormData: formData,
    }
    switch (activeSection) {
      case "instructions":
        return (
          <Workspace
            sections={sections}
            formData={formData}
            profileData={profileData || {}}
            isNGO={isNGO}
            completedSections={completedSections}
            companyName={companyName}
            canSeeFull={!isCompanyMember}
            onOpen={openSection}
            onOutput={outputHandler}
            busy={outputBusy}
          />
        )
      case "entityOverview":
        return <EntityOverview {...commonProps} />
      case "brandAssets":
        return <BrandAssets {...commonProps} isNGO={isNGO} />
      case "ownershipManagement":
        return <OwnershipManagement {...commonProps} />
      case "contactDetails":
        return <ContactDetails {...commonProps} />
      case "legalCompliance":
        return <LegalCompliance {...commonProps} />
      case "operationsOverview":
        return <OperationsOverview {...commonProps} economicSectors={formData.entityOverview?.economicSectors || []} />
      case "financialOverview": {
        const updateFinancial = (sectionOrPatch, maybePatch) => {
          if (typeof sectionOrPatch === "string") return updateFormData(sectionOrPatch, maybePatch)
          return updateFormData("financialOverview", sectionOrPatch)
        }
        return (
          <FinancialOverview
            data={formData.financialOverview || {}}
            updateData={updateFinancial}
            isNGO={isNGO}
            allFormData={formData}
          />
        )
      }
      case "governance":
        return (
          <Governance
            data={formData.governance || {}}
            updateData={(section, data) => updateFormData(section, data)}
            isNGO={isNGO}
            allFormData={formData}
          />
        )
      case "productsServices":
        return <ProductsServices {...commonProps} />
      case "documents":
        return <Documents {...commonProps} />
      case "declarationConsent":
        return (
          <DeclarationConsent
            {...commonProps}
            allFormData={formData}
            howDidYouHearData={formData.howDidYouHear || {}}
            onHowDidYouHearUpdate={(data) => updateFormData("howDidYouHear", data)}
            onComplete={handleRegistrationComplete}
            sections={sections}
            completedSections={completedSections}
            onOpen={openSection}
          />
        )
      default:
        return null
    }
  }

  useEffect(() => {
    const fetchProfileData = async () => {
      try {
        setLoading(true); if (!effectiveUserId) return
        if (effectiveUserId === "dev-mock-ngo-user") {
          setLoading(false)
          return
        }
        const docRef = doc(db, "universalProfiles", effectiveUserId)
        const [docSnap, registers] = await Promise.all([getDoc(docRef), loadRegisters(effectiveUserId)])
        registersAllowed.current = registers.allowed ? effectiveUserId : null
        if (docSnap.exists()) {
          const data = docSnap.data()
          if (data.ownershipManagement) data.ownershipManagement = joinOwnership(data.ownershipManagement, registers)
          setProfileData(data)
          if (data.completedSections) {
            setCompletedSections((prev) => ({ ...prev, instructions: true, ...data.completedSections }))
            localStorage.setItem(getUserSpecificKey("universalProfileCompletedSections"), JSON.stringify(data.completedSections))
          }
          setFormData((prev) => {
            const merged = { ...prev }
            Object.keys(data).forEach((key) => {
              if (merged[key] && typeof merged[key] === 'object' && !Array.isArray(merged[key])) {
                merged[key] = { ...merged[key], ...data[key] }
              } else {
                merged[key] = data[key]
              }
            })
            // Financial year end: one field in Entity Overview; convert an older free-text answer.
            if (!merged.entityOverview?.financialYearEnd && data.financialOverview?.financialYearEnd) {
              const month = monthFromText(data.financialOverview.financialYearEnd)
              if (month) merged.entityOverview = { ...merged.entityOverview, financialYearEnd: month }
            }
            // Consent: an older tick on the promotional box counted as terms acceptance and as
            // promotional consent (agreed 14 Dec 2026). Keep both, as two separate fields now.
            if (data.declarationConsent?.termsConditions === true && data.declarationConsent?.promotionalVisibility === undefined) {
              merged.declarationConsent = { ...merged.declarationConsent, promotionalVisibility: true }
            }
            if (data.entityOverview) {
              const brandAssetFields = [
                "brandsOwned", "brandsRepresented", "holdsFranchises", "holdsAgencies",
                "companyLogo", "companyLetterhead", "orgStructure",
              ]
              const currentBrandAssets = data.brandAssets || {}
              const legacyBrandAssets = {}
              brandAssetFields.forEach((field) => {
                if (
                  (!Object.prototype.hasOwnProperty.call(currentBrandAssets, field) ||
                    currentBrandAssets[field] === undefined ||
                    currentBrandAssets[field] === null) &&
                  data.entityOverview[field] !== undefined &&
                  data.entityOverview[field] !== null
                ) {
                  legacyBrandAssets[field] = data.entityOverview[field]
                }
              })
              if (Object.keys(legacyBrandAssets).length) {
                merged.brandAssets = { ...merged.brandAssets, ...legacyBrandAssets }
              }
            }
            return merged
          })
          const isComplete = data?.declarationConsent?.accuracy && data?.declarationConsent?.dataProcessing && termsOk(data?.declarationConsent)
          if (isComplete && !isEditing) { setProfileSubmitted(true); setShowSummary(true) }
        } else {
          if (isCompanyMember) setError("Company profile not found. Please contact the company owner.")
          else setError("No profile found. Please complete your Universal Profile first.")
        }
      } catch (err) { console.error("Error fetching profile data:", err); setError("Failed to load profile data.") }
      finally { setLoading(false) }
    }
    if (effectiveUserId) fetchProfileData()
  }, [isEditing, effectiveUserId])

  // The saved flag follows whether a document is on file; opening the section no longer marks it Complete.
  const hasDocuments = vaultDocuments(formData, profileData || {}).length > 0
  useEffect(() => {
    if (!!completedSections.documents !== hasDocuments) setCompletedSections((prev) => ({ ...prev, documents: hasDocuments }))
  }, [hasDocuments]) // eslint-disable-line react-hooks/exhaustive-deps

  const renderCmfBanner = () => {
    const isCmfView =
      typeof window !== "undefined" &&
      sessionStorage.getItem("viewOrigin") === "cmf" &&
      sessionStorage.getItem("viewingSMEId")
    if (!isCmfView) return null
    const viewingSMEName = sessionStorage.getItem("viewingSMEName") || "Partner"
    return (
      <div
        style={{
          backgroundColor: "#e8f5e9",
          padding: "16px 20px",
          borderRadius: "8px",
          border: "2px solid #4caf50",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "20px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span style={{ fontSize: "20px" }}>👁️</span>
          <span style={{ color: "#2e7d32", fontWeight: "600", fontSize: "15px" }}>
            Facilitator View: Managing {viewingSMEName}&apos;s Profile
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            sessionStorage.removeItem("viewOrigin")
            sessionStorage.removeItem("viewingSMEId")
            sessionStorage.removeItem("viewingSMEName")
            window.location.href = "/cmf/cohorts"
          }}
          style={{
            backgroundColor: "#2e7d32",
            color: "white",
            border: "none",
            padding: "8px 16px",
            borderRadius: "6px",
            cursor: "pointer",
            fontWeight: "600",
            fontSize: "13px",
          }}
        >
          Exit Facilitator View
        </button>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <div className="loading-message">Preparing next step...</div>
      </div>
    )
  }

  if (isCompanyMember && sections.length === 0) {
    return (
      <div className="unauthorized" role="alert">
        <h2>Profile access restricted</h2>
        <p>Your company owner has not granted access to any company profile sections.</p>
      </div>
    )
  }

  if (isCompanyMember && !sections.some((section) => section.id === activeSection)) {
    return <div role="alert" className="unauthorized">Your company owner has not granted access to this profile section.</div>
  }

  if (showSummary && !isEditing && (
    !isCompanyMember ||
    !Array.isArray(profileSectionGrants) ||
    sections.length === getProfileSections(isNGO).length
  )) {
    return (
      <div className="universal-profile-container">
        {renderCmfBanner()}
        {/* NGOs use the menu's "Show everything" only (QA NGO-08). */}
        {objectiveViewActive && !isNGO && (
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "12px" }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowEverything(true)}
            >
              Show everything
            </button>
          </div>
        )}
        <ProfileView
          data={formData}
          isNGO={isNGO}
          onEdit={sessionStorage.getItem("investorViewMode") === "true" ? null : handleEditProfile}
          visibleSections={visibleProfileSectionIds}
          owner={!isCompanyMember && !isExternalProfileView}
          external={isExternalProfileView}
          onOutput={outputHandler}
          busy={outputBusy}
          note={note}
        />
      </div>
    )
  }

  const sectionEditable = canEditSection(activeSection)
  return (
    <div className="universal-profile-container">
      <VisStyle />
      {note && <div role="status" style={{ position: "fixed", left: "50%", bottom: 24, transform: "translateX(-50%)", zIndex: 3000, maxWidth: "min(560px, calc(100% - 32px))", background: note.tone === "bad" ? "#FBE9E7" : "#1C1C1C", color: note.tone === "bad" ? "#8E241C" : "#FFFFFF", border: note.tone === "bad" ? "1px solid #F2C2BC" : "none", borderRadius: 12, padding: "12px 16px", fontSize: 14, fontWeight: 600, boxShadow: "0 10px 30px rgba(0,0,0,0.18)", display: "flex", gap: 12, alignItems: "center" }}>{note.text}<button type="button" onClick={() => setNote(null)} aria-label="Dismiss" style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", fontSize: 18, lineHeight: 1 }}>×</button></div>}
      {validationModal.open && (
        <div className="popup-overlay">
          <div className="validation-popup">
            <button className="close-popup" onClick={() => setValidationModal({ open: false, title: "", messages: [] })}><X size={24} /></button>
            <div className="popup-content">
              <h2 className="text-lg font-semibold">{validationModal.title}</h2>
              <ul className="list-disc pl-5 mt-2 text-sm text-red-600">{validationModal.messages.map((msg, idx) => <li key={idx}>{msg}</li>)}</ul>
              <div className="mt-4 flex justify-end"><button className="btn btn-primary" onClick={() => setValidationModal({ open: false, title: "", messages: [] })}>Got it</button></div>
            </div>
          </div>
        </div>
      )}

      {showWelcomePopup && (
        <div className="popup-overlay">
          <div className="welcome-popup">
            <button className="close-popup" onClick={handleCloseWelcomePopup}><X size={24} /></button>
            <div className="popup-content">
              <h2>{onboardingSteps[currentOnboardingStep].title}</h2>
              <p>{onboardingSteps[currentOnboardingStep].content}</p>
              <div className="popup-progress">{onboardingSteps.map((_, i) => <div key={i} className={`progress-dot ${i === currentOnboardingStep ? "active" : ""}`} />)}</div>
              <div className="popup-buttons">
                <button className="btn btn-secondary" onClick={handleCloseWelcomePopup}>Skip</button>
                <button className="btn btn-primary" onClick={handleNextOnboardingStep}>{currentOnboardingStep < onboardingSteps.length - 1 ? "Next" : "Get Started"}<ArrowRight size={16} /></button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showCongratulationsPopup && (
        <div className="popup-overlay">
          <div className="congratulations-popup">
            <button className="close-popup" onClick={handleCloseCongratulationsPopup}><X size={24} /></button>
            <div className="popup-content">
              <div className="confetti-animation"></div>
              <h2>Congratulations!</h2>
              <p>You've successfully completed your Universal Profile!</p>
              <div className="popup-buttons-group">
                <button className="btn btn-secondary" onClick={handleCloseCongratulationsPopup}>View Summary</button>
                {!objectiveViewActive && (
                  <button className="btn btn-primary" onClick={handleNavigateToFunding}>Go to Funding Application</button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: 12 }}>
        <ProfileScopeSwitcher />
        {objectiveViewActive && !isNGO && (
          <button type="button" className="btn btn-secondary" onClick={() => setShowEverything(true)}>Show everything</button>
        )}
        {isDevMode && (
          <button type="button" id="dev-ngo-toggle-btn" onClick={toggleNgoMode} className="btn btn-secondary">
            {isNGO ? "Mode: NGO (switch to SME)" : "Mode: SME (switch to NGO)"}
          </button>
        )}
      </div>

      {isCompanyMember && (
        <div role="note" style={{ background: "#FFFFFF", border: "1px solid #E4E4E4", borderLeft: `4px solid ${userRole === "viewer" ? "#B86E00" : "#2F7A8C"}`, borderRadius: 12, padding: "10px 14px", marginBottom: 12, display: "flex", gap: 8, alignItems: "center", fontSize: 14, fontWeight: 600 }}>
          <Users size={18} color={userRole === "viewer" ? "#B86E00" : "#2F7A8C"} aria-hidden="true" />
          Company member: {userRole === "viewer" ? "you can view this profile" : `role ${userRole}`}
        </div>
      )}

      <VaultContext.Provider value={vaultDocuments(formData, profileData || {})}>
      <div className="up-shell">
        {activeSection === "instructions" ? (
          renderActiveSection()
        ) : (
          <div className="up-layout">
            <nav className="up-nav" aria-label="Profile sections">
              {sections.map((section, i) => {
                const st = navStatus(section.id)
                const cls = st === "Complete" ? "is-done" : st === "Needs review" ? "is-review" : st === "In progress" ? "is-progress" : ""
                return (
                  <button key={section.id} type="button" className="up-nav-btn" onClick={() => openSection(section.id)}
                    aria-current={activeSection === section.id ? "step" : undefined} title={st}>
                    <span className={`up-nav-dot ${cls}`} aria-hidden="true">{st === "Complete" ? <Check size={13} /> : section.id === "instructions" ? "•" : i}</span>
                    <span>{(section.label || "").replace(/\n/g, " ")}</span>
                    <span className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>, {st}</span>
                  </button>
                )
              })}
            </nav>

            <div className="up-card">
              <div className="up-card-head">
                <div className="up-crumb"><button type="button" onClick={() => openSection("instructions")}>Profile overview</button> / {(sections.find((x) => x.id === activeSection)?.label || "").replace(/\n/g, " ")}</div>
                {navStatus(activeSection) && <span style={{ fontSize: 13, fontWeight: 600, color: STATUS_TONE[navStatus(activeSection)] || "#6B6B6B" }}>{navStatus(activeSection)}</span>}
              </div>
              {!sectionEditable && (
                <div role="note" style={{ background: "#FFF6E8", border: "1px solid #F0D2A4", color: "#7A4A00", borderRadius: 10, padding: "0.75rem 1rem", marginBottom: "1rem", fontSize: "0.875rem" }}>
                  View only: your role ({userRole}) can't edit this section.
                </div>
              )}
              <div className="up-form" onChange={() => { unsavedSections.current.add(activeSection); if (saveState !== "unsaved") setSaveState("unsaved") }}>
                {sectionEditable ? renderActiveSection() : (
                  <fieldset disabled style={{ border: 0, padding: 0, margin: 0, minWidth: 0, pointerEvents: "none", opacity: 0.85 }}>
                    {renderActiveSection()}
                  </fieldset>
                )}
              </div>
              <div className="up-bar">
                <span className="up-saved" role="status" aria-live="polite" style={{ color: saveState === "saved" ? "#2E7D5B" : saveState === "saving" ? "#6B6B6B" : "#B86E00" }}>
                  {saveState === "saved" ? <><Check size={15} aria-hidden="true" /> Saved</> : saveState === "saving" ? "Saving…" : "Unsaved changes"}
                </span>
                <button type="button" onClick={navigateToPreviousSection} className="btn btn-secondary"><ChevronLeft size={16} /> Back</button>
                {sectionEditable && activeSection !== "declarationConsent" && (<button type="button" onClick={handleSaveSection} className="btn btn-secondary"><Save size={16} /> Save</button>)}
                {activeSection !== "declarationConsent" ? (
                  sectionEditable
                    ? <button type="button" onClick={handleSaveAndContinue} className="btn btn-primary">Save and continue <ChevronRight size={16} /></button>
                    : <button type="button" onClick={navigateToNextSection} className="btn btn-primary">Next <ChevronRight size={16} /></button>
                ) : sectionEditable ? (
                  <button type="button" onClick={handleSubmitProfile}
                    disabled={!formData.declarationConsent?.accuracy || !formData.declarationConsent?.dataProcessing || !termsOk(formData.declarationConsent) || (isNGO && !formData.declarationConsent?.authorisedSubmitter)}
                    className="btn btn-primary">Submit profile</button>
                ) : null}
              </div>
            </div>
          </div>
        )}
      </div>
      </VaultContext.Provider>
    </div>
  )
}

import React, { useEffect, useState } from "react";
import { getAuth } from "firebase/auth";
import { getDoc, doc, updateDoc, serverTimestamp, onSnapshot,  deleteDoc, collection, getDocs } from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, auth } from "../../firebaseConfig";
import { FileText, ExternalLink, Upload, Filter, ChevronDown, ChevronUp, Trash2, Plus, Minus, Eye } from "lucide-react";
import { onAuthStateChanged } from "firebase/auth";
import { GoogleGenAI } from "@google/genai";
import {
 getDocumentId,
 UNIFIED_DOCUMENT_PATHS,
 getDocumentCategory,
 DOCUMENT_CATEGORIES
} from "../../utils/documentMapping";

import { useDocumentSync } from "../../components/useDocumentSync";
import {
 uploadDocumentWithSync,
 deleteDocumentWithSync,
 getDocumentUrlFromAnyLocation,
 getSyncConfig
} from "../../utils/documentSyncService";
import { getFunctions, httpsCallable } from "firebase/functions";
import { useVerificationNudges } from "../../hooks/useVerificationNudges";
import { useSmeObjectiveView } from "../../hooks/useSmeObjectiveView";
import { useSmeAccess } from "../SMEAccess";
import DocumentLayers from "./documentLayers";
import {
  getObjectiveDocumentCategories,
  getObjectiveDocumentLabels,
  getObjectiveViewConfig,
} from "../../utils/smeObjectiveView";

const BRAND_ASSET_DOCUMENTS = {
  "Company Logo": { id: "company_logo", field: "companyLogo" },
  "Company Letterhead": { id: "company_letterhead", field: "companyLetterhead" },
  "Org Structure": { id: "org_structure", field: "orgStructure" },
};

const getMyDocumentId = (label) => BRAND_ASSET_DOCUMENTS[label]?.id || getDocumentId(label);

function getMyDocumentUrl(label, profile) {
  const asset = BRAND_ASSET_DOCUMENTS[label];
  if (!asset) return getDocumentUrlFromAnyLocation(label, profile);
  const asUrl = (value) => {
    const url = typeof value === "string" ? value : value?.url;
    return typeof url === "string" && /^https?:\/\//i.test(url.trim()) ? url.trim() : "";
  };
  const brand = profile.brandAssets || {};
  const current = asUrl(brand[asset.field]);
  if (current || (brand[asset.field] === "" && brand[`${asset.field}UpdatedAt`] === null)) return current;

  return asUrl(profile.documents?.[asset.field]) ||
    asUrl(profile.documents?.[asset.id]) ||
    asUrl(getDocumentUrlFromAnyLocation(label, profile)) ||
    asUrl(profile.entityOverview?.[asset.field]);
}

const DOCUMENTS = [
 "5 Year Budget",
 "Bank Details Confirmation Letter",
 "B-BBEE Certificate",
 "Business Plan",
 "IDs of Directors & Shareholders",
 "Client References & Support Letters",
 "Company Profile / Brochure",
 "Company Registration Certificate",
 ...Object.keys(BRAND_ASSET_DOCUMENTS),
 "COIDA Letter of Good Standing",
 "CV",
 "Financial Statements",
 "Guarantee/Collateral",
 "Industry Accreditations",
 "Loan Agreements",
 "Pitch Deck",
 "Proof of Address",
 "Share Register",
 "Tax Clearance Certificate",
 // New documents
 "Employment Contract",
 "Non-Disclosure Agreement (NDA)",
 "Employee Code of Conduct",
 "Memorandum of Understanding (MOU)",
 "Supplier Contracts",
 "Ethics Policy",
 "Whistleblowing Policy",
 "Leave Policy",
 "Disciplinary & Grievance Policy",
 "Health & Safety Policy",
 "Privacy & Data Protection Policy",
 "Remote Work Policy",
 "Conflict of Interest Policy",
 "Intellectual Property Protection",
 "Social Media Use Policy",
 "Expense Reimbursement Policy",
 "Overtime & Compensation Policy",
 "Termination Policy",
 "Performance Review Policy"
].sort((a, b) => a.localeCompare(b));

const DOCUMENT_ID_TO_LABEL = {
  "business_profile": "Company Profile / Brochure",
  "company_registration": "Company Registration Certificate",
  "business_plan": "Business Plan",
  "proof_of_address": "Proof of Address",
  "tax_clearance": "Tax Clearance Certificate",
  "bbbee_certificate": "B-BBEE Certificate",
  "coida": "COIDA Letter of Good Standing",
  "client_references": "Client References & Support Letters",
  "financial_statements": "Financial Statements",
  "ids_directors": "IDs of Directors & Shareholders",
  "share_register": "Share Register",
  "bank_details": "Bank Details Confirmation Letter",
  "budget_5year": "5 Year Budget",
  "guarantee_collateral": "Guarantee/Collateral",
  "industry_accreditations": "Industry Accreditations",
  "loan_agreements": "Loan Agreements",
  "pitch_deck": "Pitch Deck",
  "cv": "CV",
  "company_letterhead": "Company Letterhead",
  "company_logo": "Company Logo",
  "org_structure": "Org Structure",
  "funder_contract": "Funder/Catalyst Contract",
  "compliance_certificates": "COIDA Letter of Good Standing",
  // New mappings
  "employment_contract": "Employment Contract",
  "nda": "Non-Disclosure Agreement (NDA)",
  "employee_code_of_conduct": "Employee Code of Conduct",
  "mou": "Memorandum of Understanding (MOU)",
  "supplier_contracts": "Supplier Contracts",
  "ethics_policy": "Ethics Policy",
  "whistleblowing_policy": "Whistleblowing Policy",
  "leave_policy": "Leave Policy",
  "disciplinary_grievance_policy": "Disciplinary & Grievance Policy",
  "health_safety_policy": "Health & Safety Policy",
  "privacy_data_protection_policy": "Privacy & Data Protection Policy",
  "remote_work_policy": "Remote Work Policy",
  "conflict_of_interest_policy": "Conflict of Interest Policy",
  "intellectual_property_protection": "Intellectual Property Protection",
  "social_media_use_policy": "Social Media Use Policy",
  "expense_reimbursement_policy": "Expense Reimbursement Policy",
  "overtime_compensation_policy": "Overtime & Compensation Policy",
  "termination_policy": "Termination Policy",
  "performance_review_policy": "Performance Review Policy"
};

// Multi-upload documents including CV
const MULTI_UPLOAD_DOCUMENTS = [
  "IDs of Directors & Shareholders",
  "Client References & Support Letters",
  "Guarantee/Collateral",
  "Industry Accreditations",
  "Loan Agreements",
  "Financial Statements",
  "Funder/Catalyst Contract",
  "CV"
];

// ─── Impersonation session flags ────────────────────────────────────────────
// Every screen that can be reached "as" another party writes the same four
// keys, and every exit path must clear all four. Leaving one behind is how a
// stale viewOnlyBigScore or viewOrigin ends up changing the behaviour of a
// completely unrelated page later in the same browser session.
const IMPERSONATION_KEYS = [
  "investorViewMode",
  "viewingSMEId",
  "viewingSMEName",
  "viewOrigin",
  "viewOnlyBigScore",
];

// Where "Exit View Mode" should return to, based on who entered the view.
// Mirrors OverallCompanyHealth's handleExitInvestorView exactly — that page
// already got this right; this one used to hardcode the catalyst destination,
// so an investor or facilitator was dumped into the catalyst cohorts list.
const COHORTS_ROUTE_BY_ORIGIN = {
  cmf: "/cmf-cohorts",
  catalyst: "/catalyst/cohorts",
  advisor: "/advisor-cohorts",
};
// Investors are the fallback because theirs is the /my-cohorts route. Any new
// viewer type must be added above, or its Back button silently sends people to
// the investor portfolio instead of their own list — which is exactly what an
// advisor saw before "advisor" was mapped here.
const DEFAULT_COHORTS_ROUTE = "/my-cohorts";

const VIEWER_LABEL = {
  catalyst: "Catalyst view — documents for:",
  cmf: "Facilitator view — documents for:",
  advisor: "Advisor view — documents for:",
  investor: "Investor view — documents for:",
};

const BACK_LABEL = {
  catalyst: "Back to Catalyst Cohorts",
  cmf: "Back to CMF Cohorts",
  advisor: "Back to Advisory Cohorts",
  investor: "Back to My Cohorts",
};

const MyDocuments = () => {
  const [profileData, setProfileData] = useState({});
  const [filter, setFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isOverlayVisible, setIsOverlayVisible] = useState(false);
  const [validationResults, setValidationResults] = useState({});
  const [rejectionReasons, setRejectionReasons] = useState({});
  const [submittedDocuments, setSubmittedDocuments] = useState([]);
  const [showStatusFilter, setShowStatusFilter] = useState(false);
  const [expandedIDs, setExpandedIDs] = useState(false);
  const [expandedCVs, setExpandedCVs] = useState(false);
  const [expandedClientReferences, setExpandedClientReferences] = useState(false);
  const [expandedGuarantees, setExpandedGuarantees] = useState(false);
  const [expandedAccreditations, setExpandedAccreditations] = useState(false);
  const [expandedLoanAgreements, setExpandedLoanAgreements] = useState(false);
  const [isInvestorView, setIsInvestorView] = useState(false);
 const [viewingSMEId, setViewingSMEId] = useState(null);
 const [viewingSMEName, setViewingSMEName] = useState("");
 // Read alongside the other flags so the banner and the exit button can tell
 // a catalyst from an investor from a facilitator.
 const [viewOrigin, setViewOrigin] = useState("investor");
  const [expandedFinancialStatements, setExpandedFinancialStatements] = useState(false);
  const [expandedFunderContracts, setExpandedFunderContracts] = useState(false);
  const [catalystCoreDocuments, setCatalystCoreDocuments] = useState([]);
  const [activeSection, setActiveSection] = useState('documents');
  const functions = getFunctions();
  const [loadingCoreDocs, setLoadingCoreDocs] = useState(false);
  // State for editing document names
  const [editingDoc, setEditingDoc] = useState({ docLabel: null, docIndex: null });
  const [editNameValue, setEditNameValue] = useState("");
  // State for guidelines expand/collapse
  const [showFullGuidelines, setShowFullGuidelines] = useState(false);
const [highlightedDoc, setHighlightedDoc] = useState(null);
  const { notifyDocumentExpiryWarning } = useVerificationNudges(auth.currentUser);
  const {
    primaryObjective,
    showEverything,
    setShowEverything,
    loading: objectiveLoading,
  } = useSmeObjectiveView();
  const {
    isCompanyMember,
    loading: accessLoading,
    error: accessError,
  } = useSmeAccess();
  const objectiveDocumentLabels = getObjectiveDocumentLabels(primaryObjective)
  const objectiveDocumentCategories =
    getObjectiveDocumentCategories(primaryObjective)
  const objectiveViewActive =
    !objectiveLoading &&
    !accessLoading &&
    !accessError &&
    !isCompanyMember &&
    !isInvestorView &&
    sessionStorage.getItem("investorViewMode") !== "true" &&
    !(sessionStorage.getItem("viewOrigin") === "cmf" &&
      sessionStorage.getItem("viewingSMEId")) &&
    !showEverything &&
    Boolean(getObjectiveViewConfig(primaryObjective));
  const documentFilterTypes = objectiveViewActive
    ? ["all", "Brand Assets", ...Object.keys(objectiveDocumentCategories || {}).filter((category) => category !== "Brand Assets")]
    : ["all", ...(!isInvestorView ? ["Brand Assets"] : []), "Compliance", "Capital Appeal", "Governance", "Legitimacy", "Leadership", "Operations"]

  // Expiry calculation for compliance documents (SP8.41)
  const getExpiringDocuments = () => {
    if (!profileData) return [];
    const expiring = [];

    DOCUMENTS.forEach((docLabel) => {
      const docId = getMyDocumentId(docLabel);
      const verification = profileData.verification?.[docId];
      const explicitExpiry = verification?.expiryDate || verification?.validUntil || profileData.documents?.[`${docId}_expiry`];
      const isStatusExpired = verification?.status === "expired";

      if (isStatusExpired) {
        expiring.push({
          docLabel,
          docId,
          expiryType: "expired",
          expiryDate: explicitExpiry || "Expired",
          daysLeft: 0,
        });
      } else if (explicitExpiry) {
        const expiryTime = new Date(explicitExpiry).getTime();
        if (!isNaN(expiryTime)) {
          const daysLeft = Math.ceil((expiryTime - Date.now()) / (1000 * 60 * 60 * 24));
          if (daysLeft <= 0) {
            expiring.push({ docLabel, docId, expiryType: "expired", expiryDate: explicitExpiry, daysLeft });
          } else if (daysLeft <= 7) {
            expiring.push({ docLabel, docId, expiryType: "7_days", expiryDate: explicitExpiry, daysLeft });
          } else if (daysLeft <= 30) {
            expiring.push({ docLabel, docId, expiryType: "30_days", expiryDate: explicitExpiry, daysLeft });
          }
        }
      }
    });

    return expiring;
  };

  useEffect(() => {
    if (!profileData || isInvestorView) return;
    const expiringDocs = getExpiringDocuments();
    if (expiringDocs.length === 0) return;

    expiringDocs.forEach((item) => {
      const sessionKey = `doc_expiry_notified_${item.docId}_${item.expiryType}`;
      if (!sessionStorage.getItem(sessionKey)) {
        sessionStorage.setItem(sessionKey, "true");
        notifyDocumentExpiryWarning({
          companyName: profileData.registeredName || profileData.formData?.entityOverview?.registeredName || "there",
          documentName: item.docLabel,
          expiryType: item.expiryType,
          expiryDate: item.expiryDate,
          updateUrl: window.location.href,
        }).catch((err) => console.error("Document expiry warning notification error:", err));
      }
    });
  }, [profileData, isInvestorView]);

 // Use the synchronization hook
 useDocumentSync(setSubmittedDocuments, setProfileData, null);

 const checkSubmittedDocs = (documents, data) => {
   return documents.filter(docLabel => {
     const url = getMyDocumentUrl(docLabel, data);
     return !!(url && url !== null && url !== '');
   });
 };

  const fetchCatalystCoreDocuments = async (catalystId) => {
    try {
      const catalystRef = doc(db, "catalystProfiles", catalystId);
      const catalystSnap = await getDoc(catalystRef);
      
      if (catalystSnap.exists()) {
        const catalystData = catalystSnap.data();
        const coreDocIds = catalystData?.formData?.applicationBrief?.coreDocuments || [];
        console.log("Fetched catalyst core document IDs:", coreDocIds);
        
        const coreDocLabels = coreDocIds
          .map(id => DOCUMENT_ID_TO_LABEL[id])
          .filter(label => label && DOCUMENTS.includes(label));
        
        console.log("Mapped to document labels:", coreDocLabels);
        return coreDocLabels;
      }
    } catch (error) {
      console.error("Error fetching catalyst core documents:", error);
    }
    return [];
  };

  // Function to handle updating document name
  const handleUpdateDocName = async (docLabel, docIndex, newName) => {
    const auth = getAuth();
    const user = auth.currentUser;
    if (!user) return;

    try {
      const documentId = getMyDocumentId(docLabel);
      const profileRef = doc(db, "universalProfiles", user.uid);
      
      const currentDocs = getMultipleDocumentData(docLabel, profileData);
      const updatedDocs = [...currentDocs];
      updatedDocs[docIndex] = {
        ...updatedDocs[docIndex],
        customName: newName
      };
      
      await updateDoc(profileRef, {
        [`documents.${documentId}_multiple`]: updatedDocs,
        [`documents.${documentId}_multiple_updated`]: serverTimestamp(),
        [`documents.${documentId}_count`]: updatedDocs.length
      });
      
      const updatedProfileSnap = await getDoc(profileRef);
      if (updatedProfileSnap.exists()) {
        setProfileData(updatedProfileSnap.data());
      }
      
      setEditingDoc({ docLabel: null, docIndex: null });
      setEditNameValue("");
      
    } catch (error) {
      console.error("Error updating document name:", error);
      alert("Failed to update document name");
    }
  };

  // Clears every impersonation flag and returns to whichever cohorts list the
  // viewer came from. Uses absolute paths — the old version used the relative
  // string 'catalyst/cohorts', which only resolved correctly by accident from
  // this particular route and would append rather than replace from a nested
  // one.
  const handleExitInvestorView = () => {
    const origin = sessionStorage.getItem("viewOrigin");
    IMPERSONATION_KEYS.forEach((key) => sessionStorage.removeItem(key));
    window.location.href = COHORTS_ROUTE_BY_ORIGIN[origin] || DEFAULT_COHORTS_ROUTE;
  };

  useEffect(() => {
    const investorViewMode = sessionStorage.getItem("investorViewMode") === "true";
    const smeId = sessionStorage.getItem("viewingSMEId");
    const smeName = sessionStorage.getItem("viewingSMEName");
    const origin = sessionStorage.getItem("viewOrigin");
    const catalystId = getAuth().currentUser?.uid;

    if (investorViewMode && smeId) {
      setIsInvestorView(true);
      setViewingSMEId(smeId);
      setViewingSMEName(smeName || "SME");
      setViewOrigin(origin || "investor");
      console.log("Investor view mode active, viewing SME:", smeId, "origin:", origin);
      
      if (catalystId) {
        setLoadingCoreDocs(true);
        fetchCatalystCoreDocuments(catalystId).then(coreDocs => {
          setCatalystCoreDocuments(coreDocs);
          setLoadingCoreDocs(false);
        });
      }
    }
  }, []);

  // Deep link from the score cards: /my-documents?doc=<id>&search=<label>
useEffect(() => {
  if (typeof window === "undefined") return;

  const params = new URLSearchParams(window.location.search);
  const docParam = params.get("doc");
  const searchParam = params.get("search");
  const filterParam = params.get("filter");
  const statusParam = params.get("status");

  if (filterParam) setFilter(filterParam);
  if (statusParam) setStatusFilter(statusParam);

  // Resolve whatever we were given to a real label in DOCUMENTS
  let label = null;
  if (docParam) {
    label =
      DOCUMENT_ID_TO_LABEL[docParam] ||
      (DOCUMENTS.includes(docParam) ? docParam : null);
  }
  if (!label && searchParam) {
    label =
      DOCUMENTS.find((d) => d.toLowerCase() === searchParam.toLowerCase()) ||
      null;
  }

  if (label) {
    // The category filter lists don't contain every scored document
    // (Share Register is under Governance, Industry Accreditations under
    // Operations), so search by label and leave the category on "all".
    if (!filterParam) setFilter("all");
    if (!statusParam) setStatusFilter("all");
    setSearchTerm(label);
    setHighlightedDoc(label);

    if (MULTI_UPLOAD_DOCUMENTS.includes(label)) {
      const expanders = {
        "IDs of Directors & Shareholders": setExpandedIDs,
        "Client References & Support Letters": setExpandedClientReferences,
        "Guarantee/Collateral": setExpandedGuarantees,
        "Industry Accreditations": setExpandedAccreditations,
        "Loan Agreements": setExpandedLoanAgreements,
        "Financial Statements": setExpandedFinancialStatements,
        "Funder/Catalyst Contract": setExpandedFunderContracts,
        CV: setExpandedCVs,
      };
      expanders[label]?.(true);
    }
  } else if (searchParam) {
    setSearchTerm(searchParam);
  }

  // Clear the params so a refresh doesn't re-trigger the jump
  if (docParam || searchParam || filterParam || statusParam) {
    window.history.replaceState({}, "", window.location.pathname);
  }
}, []);
 useEffect(() => {
  if (!highlightedDoc || loading) return;
  const id = getMyDocumentId(highlightedDoc);
  const el = document.getElementById(`doc-row-${id}`);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  const t = setTimeout(() => setHighlightedDoc(null), 6000);
  return () => clearTimeout(t);
}, [highlightedDoc, loading]);


  useEffect(() => {
    const auth = getAuth();
    let unsubscribeProfile;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribeProfile?.();
      setProfileData({});
      setSubmittedDocuments([]);
      if (!user) {
        setLoading(false);
        return;
      }

      setLoading(true);
      const profileId = isInvestorView && viewingSMEId ? viewingSMEId : user.uid;
      const profileRef = doc(db, "universalProfiles", profileId);
      unsubscribeProfile = onSnapshot(profileRef, (snapshot) => {
        const data = snapshot.data() || {};
        setProfileData(data);
        setSubmittedDocuments(checkSubmittedDocs(DOCUMENTS, data));
        setLoading(false);
      }, (error) => {
        console.error("Failed to load user documents:", error);
        setLoading(false);
      });
    });

    return () => {
      unsubscribe();
      unsubscribeProfile?.();
    };
  }, [isInvestorView, viewingSMEId]);

  useEffect(() => {
   const handleClickOutside = (event) => {
     if (showStatusFilter && !event.target.closest('th')) {
       setShowStatusFilter(false);
     }
   };

   document.addEventListener('mousedown', handleClickOutside);
   return () => document.removeEventListener('mousedown', handleClickOutside);
 }, [showStatusFilter]);

 const getRegisteredName = async () => {
   const user = auth.currentUser;

   if (!user) {
     console.log("❌ No user found");
     return null;
   }

   try {
     const profileRef = doc(db, "universalProfiles", user.uid);
     const profileSnap = await getDoc(profileRef);

     if (profileSnap.exists()) {
       const data = profileSnap.data();
       const registeredName = data.entityOverview?.registeredName;
       return registeredName || null;
     } else {
       return null;
     }
   } catch (error) {
     console.error("❌ Error fetching registeredName:", error);
     return null;
   }
 };
  
const validateDocumentWithAI = async (docLabel, file, registeredName, downloadUrl) => {
  try {
    const base64Data = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result.split(',')[1]);
    });

    const validateMyDocument = httpsCallable(functions, 'validateMyDocument');

    const result = await validateMyDocument({
      documentLabel: docLabel,
      base64File: base64Data,
      mimeType: file.type,
      registeredName: registeredName,
      documentUrl: downloadUrl,
    });

    return result.data.validationResult;

  } catch (error) {
    console.error("AI validation failed:", error);
    
    // For CVs, allow upload even if validation fails
    if (docLabel === "CV") {
      return {
        isValid: true,
        status: "verified",
        message: "CV uploaded successfully",
        warnings: ["AI validation unavailable, document saved without verification"]
      };
    }
    
    throw new Error("Network error - please check your connection and try again");
  }
};
 
 const getMultipleDocumentData = (docLabel, profileData) => {
  const documentId = getMyDocumentId(docLabel);
  
  // Use the same pattern for ALL multi-upload documents including CVs
  if (MULTI_UPLOAD_DOCUMENTS.includes(docLabel) || docLabel === "CV") {
    const multipleDocs = profileData.documents?.[`${documentId}_multiple`] || [];
    
    // If no documents in the multiple array, check for legacy single document
    if (multipleDocs.length === 0) {
      const singleUrl = getMyDocumentUrl(docLabel, profileData);
      if (singleUrl) {
        return [{
          url: singleUrl,
          status: "verified",
          message: "Document verified",
          uploadedAt: profileData.documents?.[`${documentId}UpdatedAt`]?.seconds ? 
            new Date(profileData.documents[`${documentId}UpdatedAt`].seconds * 1000).toISOString() : 
            new Date().toISOString(),
          customName: null
        }];
      }
    }
    
    return multipleDocs;
  }
  
  // For single documents
  const url = getMyDocumentUrl(docLabel, profileData);
  if (url) {
    return [{
      url: url,
      status: "verified",
      message: "Document verified",
      uploadedAt: profileData.documents?.[`${documentId}UpdatedAt`]?.seconds ? 
        new Date(profileData.documents[`${documentId}UpdatedAt`].seconds * 1000).toISOString() : 
        new Date().toISOString(),
      customName: null
    }];
  }
  
  return [];
};

const handleIndividualDocumentUpload = async (docLabel, file, docIndex) => {
  const auth = getAuth();
  const user = auth.currentUser;
  if (!user || !file) return;

  setIsUploading(true);
  setIsOverlayVisible(true);

  try {
    const registeredName = await getRegisteredName();
    const storage = getStorage();
    const documentId = getMyDocumentId(docLabel);
    const profileRef = doc(db, "universalProfiles", user.uid);

    // Upload to Firebase Storage first
    const fileExtension = file.name.toLowerCase().split('.').pop();
    const fileName = `${documentId}_${Date.now()}_${docIndex}.${fileExtension}`;
    const storageRef = ref(storage, `universalProfiles/documents/${user.uid}/${fileName}`);
    
    await uploadBytes(storageRef, file);
    const downloadURL = await getDownloadURL(storageRef);
    
    // Validate with AI (pass the download URL for CVs)
    const validationResult = await validateDocumentWithAI(docLabel, file, registeredName, downloadURL);

    setValidationResults(prev => ({
      ...prev,
      [docLabel]: validationResult
    }));

   const newDocData = {
      url: downloadURL,
      status: validationResult.status || "verified",
      message: validationResult.message || "Document uploaded successfully",
      analysis: validationResult.analysis || validationResult.message || "",
      identifiedDocumentType: validationResult.identifiedDocumentType || "",
      extractedCompanyName: validationResult.extractedCompanyName || "",
      missingLevel1Elements: validationResult.missingLevel1Elements || [],
      warnings: validationResult.warnings || [],
      uploadedAt: new Date().toISOString(),
      customName: null
    };

    const existingDocs = getMultipleDocumentData(docLabel, profileData);
    let updatedDocs;

    if (docIndex < existingDocs.length) {
      updatedDocs = existingDocs.map((doc, index) =>
        index === docIndex ? newDocData : doc
      );
    } else {
      updatedDocs = [...existingDocs, newDocData];
    }

    // USE THE SAME PATTERN FOR ALL DOCUMENTS INCLUDING CVs
    const updateData = {
      [`documents.${documentId}_multiple`]: updatedDocs,
      [`documents.${documentId}_multiple_updated`]: serverTimestamp(),
      [`documents.${documentId}_count`]: updatedDocs.length
    };

    await updateDoc(profileRef, updateData);

    const updatedProfileSnap = await getDoc(profileRef);
    if (updatedProfileSnap.exists()) {
      setProfileData(updatedProfileSnap.data());
      const submitted = checkSubmittedDocs(DOCUMENTS, updatedProfileSnap.data());
      setSubmittedDocuments(submitted);
    }

    setIsUploading(false);
    setTimeout(() => {
      setIsOverlayVisible(false);
    }, 300);
    
  } catch (error) {
    console.error("Individual document upload failed:", error);
    alert(error.message || "Network error - please try again");

    setIsUploading(false);
    setTimeout(() => {
      setIsOverlayVisible(false);
    }, 300);
  }
};


const handleDeleteIndividualDocument = async (docLabel, displayIndex) => {
  const auth = getAuth();
  const user = auth.currentUser;
  if (!user) return;

  const confirmDelete = window.confirm(`Are you sure you want to delete this ${docLabel}?`);
  if (!confirmDelete) return;

  try {
    const documentId = getMyDocumentId(docLabel);
    const profileRef = doc(db, "universalProfiles", user.uid);

    const currentDocs = getMultipleDocumentData(docLabel, profileData);
    const docToDelete = currentDocs[displayIndex];

    if (!docToDelete) {
      alert("Document not found!");
      return;
    }

    // For CVs - delete from userCVData subcollection if the document has a URL
    if (docLabel === "CV" && docToDelete.url) {
      try {
        const cvDataRef = collection(db, 'userCVData', user.uid, 'cvs');
        const querySnapshot = await getDocs(cvDataRef);
        
        // Find and delete the CV data entry that matches this document URL
        const deletePromises = [];
        querySnapshot.forEach((cvDoc) => {
          const cvData = cvDoc.data();
          if (cvData.documentUrl === docToDelete.url) {
            deletePromises.push(deleteDoc(doc(db, 'userCVData', user.uid, 'cvs', cvDoc.id)));
            console.log(`Found matching CV data for: ${cvDoc.id}`);
          }
        });
        
        if (deletePromises.length > 0) {
          await Promise.all(deletePromises);
          console.log(`Deleted ${deletePromises.length} CV data entries`);
        }
      } catch (cvError) {
        console.error("Error deleting CV data:", cvError);
        // Don't block the main delete if CV data deletion fails
      }
    }

    // Delete from the main documents array - USE SAME PATTERN FOR ALL DOCUMENTS
    const updatedDocs = currentDocs.filter((_, i) => i !== displayIndex);

    const updateData = {
      [`documents.${documentId}_multiple`]: updatedDocs,
      [`documents.${documentId}_multiple_updated`]: serverTimestamp(),
      [`documents.${documentId}_count`]: updatedDocs.length
    };

    await updateDoc(profileRef, updateData);

    const updatedProfileSnap = await getDoc(profileRef);
    if (updatedProfileSnap.exists()) {
      setProfileData(updatedProfileSnap.data());
      const submitted = checkSubmittedDocs(DOCUMENTS, updatedProfileSnap.data());
      setSubmittedDocuments(submitted);
    }

    alert(`${docLabel} deleted successfully`);

  } catch (error) {
    console.error("Error deleting individual document:", error);
    alert('Failed to delete document. Please try again.');
  }
};

 const handleAddNewDocument = async (docLabel) => {
   const auth = getAuth();
   const user = auth.currentUser;
   if (!user) return;

   try {
     const documentId = getMyDocumentId(docLabel);
     const profileRef = doc(db, "universalProfiles", user.uid);

     const currentDocs = getMultipleDocumentData(docLabel, profileData);
     const newDocData = {
       url: "",
       status: "pending",
       message: "No document uploaded",
       uploadedAt: new Date().toISOString(),
       customName: null
     };

     const updatedDocs = [...currentDocs, newDocData];

     const updateData = {
       [`documents.${documentId}_multiple`]: updatedDocs,
       [`documents.${documentId}_multiple_updated`]: serverTimestamp(),
       [`documents.${documentId}_count`]: updatedDocs.length
     };

     await updateDoc(profileRef, updateData);

     const updatedProfileSnap = await getDoc(profileRef);
     if (updatedProfileSnap.exists()) {
       setProfileData(updatedProfileSnap.data());
     }

   } catch (error) {
     console.error("Error adding new document slot:", error);
     alert('Failed to add new document slot. Please try again.');
   }
 };

 const renderDocumentLinkForIndividual = (doc) => {
   if (!doc.url || doc.url === "") {
     return (
       <span style={{
         color: "#8d6e63",
         fontSize: "12px",
         fontStyle: "italic"
       }}>
         No document uploaded
       </span>
     );
   }

   return (
     <a
       href={doc.url}
       target="_blank"
       rel="noopener noreferrer"
       style={{
         display: "inline-flex",
         alignItems: "center",
         gap: "6px",
         color: "#5d4037",
         textDecoration: "none",
         fontSize: "12px",
         fontWeight: "500",
         padding: "4px 0",
         borderBottom: "1px solid #5d4037",
         transition: "all 0.2s ease"
       }}
       onMouseEnter={(e) => {
         e.target.style.color = "#8d6e63";
         e.target.style.borderBottomColor = "#8d6e63";
       }}
       onMouseLeave={(e) => {
         e.target.style.color = "#5d4037";
         e.target.style.borderBottomColor = "#5d4037";
       }}
     >
       <FileText size={14} />
       <span>View Document</span>
       <ExternalLink size={12} />
     </a>
   );
 };

  const renderIndividualDocumentActions = (docLabel, docIndex, doc) => {
    // Regular actions for all multi-upload documents (including CVs)
    return (
      <div style={{ display: "flex", gap: "8px", justifyContent: "center" }}>
        <label style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          padding: "6px 12px",
          backgroundColor: "#a67c52",
          color: "white",
          borderRadius: "6px",
          fontSize: "11px",
          fontWeight: "600",
          cursor: "pointer",
          transition: "all 0.2s ease"
        }}
        onMouseEnter={(e) => {
          e.target.style.backgroundColor = "#8d6e63";
        }}
        onMouseLeave={(e) => {
          e.target.style.backgroundColor = "#a67c52";
        }}
        >
          <Upload size={12} />
          {doc.url ? "Update" : "Upload"}
          <input
            type="file"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files[0];
              if (file) {
                handleIndividualDocumentUpload(docLabel, file, docIndex);
              }
            }}
            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
          />
        </label>
        <button
          onClick={() => handleDeleteIndividualDocument(docLabel, docIndex)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            padding: "6px 12px",
            backgroundColor: "#d32f2f",
            color: "white",
            border: "none",
            borderRadius: "6px",
            fontSize: "11px",
            cursor: "pointer",
            fontWeight: "600",
            transition: "all 0.2s ease"
          }}
          onMouseEnter={(e) => {
            e.target.style.backgroundColor = "#b71c1c";
          }}
          onMouseLeave={(e) => {
            e.target.style.backgroundColor = "#d32f2f";
          }}
        >
          <Trash2 size={12} />
          Delete
        </button>
      </div>
    );
  };

  const renderDocumentLink = (label) => {
    if (MULTI_UPLOAD_DOCUMENTS.includes(label)) {
      const allDocs = getMultipleDocumentData(label, profileData);
      const hasDocuments = allDocs.some(doc => doc.url && doc.url !== "");
      
      if (!hasDocuments) {
        return (
          <span style={{
            color: "#8d6e63",
            fontSize: "12px",
            fontStyle: "italic"
          }}>
            No documents uploaded
          </span>
        );
      }

      const getExpandedState = () => {
        switch(label) {
          case "IDs of Directors & Shareholders":
            return { isExpanded: expandedIDs, setExpanded: setExpandedIDs };
          case "Client References & Support Letters":
            return { isExpanded: expandedClientReferences, setExpanded: setExpandedClientReferences };
          case "Guarantee/Collateral":
            return { isExpanded: expandedGuarantees, setExpanded: setExpandedGuarantees };
          case "Industry Accreditations":
            return { isExpanded: expandedAccreditations, setExpanded: setExpandedAccreditations };
          case "Loan Agreements":
            return { isExpanded: expandedLoanAgreements, setExpanded: setExpandedLoanAgreements };
          case "Financial Statements":
            return { isExpanded: expandedFinancialStatements, setExpanded: setExpandedFinancialStatements };
          case "Funder/Catalyst Contract":
            return { isExpanded: expandedFunderContracts, setExpanded: setExpandedFunderContracts };
          case "CV":
            return { isExpanded: expandedCVs, setExpanded: setExpandedCVs };
          default:
            return { isExpanded: false, setExpanded: () => {} };
        }
      };

     const { isExpanded, setExpanded } = getExpandedState();
     const documentName = label === "CV" ? "CV" : label.split('/')[0].trim();

     return (
       <div style={{ textAlign: "center" }}>
         <span style={{
           color: "#5d4037",
           fontSize: "12px",
           fontWeight: "500"
         }}>
           {allDocs.filter(doc => doc.url && doc.url !== "").length} {documentName}{allDocs.filter(doc => doc.url && doc.url !== "").length !== 1 ? 's' : ''} uploaded
         </span>
         <div style={{ marginTop: "4px" }}>
           <button
             onClick={() => setExpanded(!isExpanded)}
             style={{
               display: "inline-flex",
               alignItems: "center",
               gap: "4px",
               padding: "2px 8px",
               backgroundColor: "transparent",
               color: "#8d6e63",
               border: "1px solid #8d6e63",
               borderRadius: "4px",
               fontSize: "10px",
               cursor: "pointer",
               transition: "all 0.2s ease"
             }}
             onMouseEnter={(e) => {
               e.target.style.backgroundColor = "#8d6e63";
               e.target.style.color = "white";
             }}
             onMouseLeave={(e) => {
               e.target.style.backgroundColor = "transparent";
               e.target.style.color = "#8d6e63";
             }}
           >
             {isExpanded ? <Minus size={10} /> : <Plus size={10} />}
             {isExpanded ? "Hide" : "Show"} {documentName}s
           </button>
         </div>
       </div>
     );
   }

   const url = getMyDocumentUrl(label, profileData);

   if (!url) {
     return (
       <span style={{
         color: "#8d6e63",
         fontSize: "12px",
         fontStyle: "italic"
       }}>
         No document uploaded
       </span>
     );
   }

   return (
     <a
       href={url}
       target="_blank"
       rel="noopener noreferrer"
       style={{
         display: "inline-flex",
         alignItems: "center",
         gap: "6px",
         color: "#5d4037",
         textDecoration: "none",
         fontSize: "12px",
         fontWeight: "500",
         padding: "4px 0",
         borderBottom: "1px solid #5d4037",
         transition: "all 0.2s ease"
       }}
       onMouseEnter={(e) => {
         e.target.style.color = "#8d6e63";
         e.target.style.borderBottomColor = "#8d6e63";
       }}
       onMouseLeave={(e) => {
         e.target.style.color = "#5d4037";
         e.target.style.borderBottomColor = "#5d4037";
       }}
     >
       <FileText size={14} />
       <span>View Document</span>
       <ExternalLink size={12} />
     </a>
   );
 };

const handleFileUpload = async (docLabel, file) => {
  const auth = getAuth();
  const user = auth.currentUser;
  if (!user || !file) return;

  const allowedTypes = ['.pdf', '.jpg', '.jpeg', '.png'];
  const fileExtension = file.name.toLowerCase().split('.').pop();

  if (!allowedTypes.includes(`.${fileExtension}`)) {
    setValidationResults(prev => ({
      ...prev,
      [docLabel]: {
        isValid: false,
        status: "rejected",
        message: `Invalid file type. Please upload only PDF or Image files (.pdf, .jpg, .jpeg, .png)`,
        warnings: []
      }
    }));
    return;
  }

  const maxSize = 10 * 1024 * 1024;
  if (file.size > maxSize) {
    setValidationResults(prev => ({
      ...prev,
      [docLabel]: {
        isValid: false,
        status: "rejected",
        message: `File size exceeds 10MB limit. Please upload a smaller file.`,
        warnings: []
      }
    }));
    return;
  }

  setIsUploading(true);
  setIsOverlayVisible(true);

  try {
    const registeredName = await getRegisteredName();
    const storage = getStorage();
    const documentId = getMyDocumentId(docLabel);

    const fileName = `${documentId}.${fileExtension}`;
    const storageRef = ref(storage, `universalProfiles/documents/${user.uid}/${fileName}`);
    
console.info("Profile document upload", {
  projectId: storage.app.options.projectId,
  bucket: storageRef.bucket,
  path: storageRef.fullPath,
  uid: getAuth(storage.app).currentUser?.uid ?? null,
});

await uploadBytes(storageRef, file);
console.info("File uploaded successfully");

const downloadURL = await getDownloadURL(storageRef);
console.info("Download URL retrieved successfully");

    const validationResult = await validateDocumentWithAI(docLabel, file, registeredName, downloadURL);

    setValidationResults(prev => ({
      ...prev,
      [docLabel]: validationResult
    }));

    await uploadDocumentWithSync(docLabel, downloadURL, validationResult);

    const profileRef = doc(db, "universalProfiles", user.uid);
    if (docLabel === "Company Letterhead") {
      await updateDoc(profileRef, {
        "brandAssets.companyLetterhead": downloadURL,
        "brandAssets.companyLetterheadUpdatedAt": serverTimestamp(),
      });
    }

    setSubmittedDocuments((prev) => Array.from(new Set([...prev, docLabel])));

    const updatedProfileSnap = await getDoc(profileRef);
    if (updatedProfileSnap.exists()) {
      setProfileData(updatedProfileSnap.data());
    }

    setIsUploading(false);
    setTimeout(() => {
      setIsOverlayVisible(false);
    }, 300);

  } catch (error) {
    console.error("Upload failed:", error);
    setIsUploading(false);
    setTimeout(() => {
      setIsOverlayVisible(false);
      alert(error.message || "Network error - please try again");
    }, 300);
  }
};

 
  const getDocumentStatus = (docLabel) => {
    if (MULTI_UPLOAD_DOCUMENTS.includes(docLabel)) {
      const allDocs = getMultipleDocumentData(docLabel, profileData);
      const uploadedDocs = allDocs.filter(doc => doc.url && doc.url !== "");
      
      if (uploadedDocs.length === 0) {
        return "pending";
      }
      
      const hasRejected = uploadedDocs.some(doc => 
        doc.status === "wrong_type" || 
        doc.status === "name_mismatch" || 
        doc.status === "incomplete" || 
        doc.status === "rejected" ||
        doc.status === "expired"
      );
      
      if (hasRejected) {
        return "rejected";
      }
      
      if (uploadedDocs.every(doc => 
        doc.status === "verified" || doc.status === "verified:not_audited"
      )) {
        return "verified";
      }
      
      return "pending";
    }
    
    const documentId = getMyDocumentId(docLabel);
    const url = getMyDocumentUrl(docLabel, profileData);
    const verification = profileData.verification?.[documentId];
    
    if (!url) {
      return "pending";
    }
    
    if (!verification || (BRAND_ASSET_DOCUMENTS[docLabel] && ["ok", "warning"].includes(verification.status))) {
      return "pending";
    }
    
    if (verification.status === "verified" || verification.status === "verified:not_audited") {
      return "verified";
    } else {
      return "rejected";
    }
  };

  // Status for the layered view: not uploaded, uploaded and being checked, checked, or needs attention.
  const layerStatus = (docLabel) => {
    const st = getDocumentStatus(docLabel);
    if (st !== "pending") return st === "verified" ? "verified" : "rejected";
    const uploaded = MULTI_UPLOAD_DOCUMENTS.includes(docLabel)
      ? getMultipleDocumentData(docLabel, profileData).some((d) => d.url)
      : Boolean(getMyDocumentUrl(docLabel, profileData));
    return uploaded ? "checking" : "missing";
  };

  const hasDocumentMatchingStatusFilter = (docLabel, statusFilter) => {
    if (!MULTI_UPLOAD_DOCUMENTS.includes(docLabel)) {
      return getDocumentStatus(docLabel) === statusFilter;
    }
    
    const allDocs = getMultipleDocumentData(docLabel, profileData);
    
    if (statusFilter === "pending") {
      return allDocs.some(doc => !doc.url || doc.url === "");
    }
    
    if (statusFilter === "expired") {
      return allDocs.some(doc => doc.url && doc.url !== "" && doc.status === "expired");
    }
    
    if (statusFilter === "rejected") {
      return allDocs.some(doc => 
        doc.url && doc.url !== "" && (
          doc.status === "wrong_type" || 
          doc.status === "name_mismatch" || 
          doc.status === "incomplete" || 
          doc.status === "rejected"
        )
      );
    }
    
    if (statusFilter === "verified") {
      return allDocs.some(doc => 
        doc.url && doc.url !== "" && (
          doc.status === "verified" || doc.status === "verified:not_audited"
        )
      );
    }
    
    if (statusFilter === "uploaded") {
      return allDocs.some(doc => 
        doc.url && doc.url !== "" && !(
          doc.status === "verified" || 
          doc.status === "verified:not_audited" ||
          doc.status === "wrong_type" || 
          doc.status === "name_mismatch" || 
          doc.status === "incomplete" || 
          doc.status === "rejected" ||
          doc.status === "expired"
        )
      );
    }
    
    return true;
  };

  const getIndividualDocumentsMatchingFilter = (docLabel, statusFilter) => {
    if (!MULTI_UPLOAD_DOCUMENTS.includes(docLabel)) {
      return [];
    }
    
    const allDocs = getMultipleDocumentData(docLabel, profileData);
    
    return allDocs.filter(doc => {
      if (statusFilter === "pending") {
        return !doc.url || doc.url === "";
      }
      
      if (statusFilter === "expired") {
        return doc.url && doc.url !== "" && doc.status === "expired";
      }
      
      if (statusFilter === "rejected") {
        return doc.url && doc.url !== "" && (
          doc.status === "wrong_type" || 
          doc.status === "name_mismatch" || 
          doc.status === "incomplete" || 
          doc.status === "rejected"
        );
      }
      
      if (statusFilter === "verified") {
        return doc.url && doc.url !== "" && (
          doc.status === "verified" || doc.status === "verified:not_audited"
        );
      }
      
      if (statusFilter === "uploaded") {
        return doc.url && doc.url !== "" && !(
          doc.status === "verified" || 
          doc.status === "verified:not_audited" ||
          doc.status === "wrong_type" || 
          doc.status === "name_mismatch" || 
          doc.status === "incomplete" || 
          doc.status === "rejected" ||
          doc.status === "expired"
        );
      }
      
      return true;
    });
  };
  
  // A catalyst can pin a required set in their Application Brief, and when they
  // have, that's the list a viewer should review against. Everyone else —
  // investors, advisors, facilitators — has no such set to read (there is no
  // catalystProfiles doc for them at all), and a catalyst who never configured
  // one has nothing to narrow by either. Those cases used to resolve to an
  // empty array, which rendered "No required documents found for this program"
  // on a page that had loaded perfectly well. Falling back to the full list
  // shows what the business actually has on file instead of a blank table.
  const hasRequiredDocSet = catalystCoreDocuments.length > 0;
  const documentsToDisplay = isInvestorView
    ? (hasRequiredDocSet ? catalystCoreDocuments : DOCUMENTS.filter((label) => !BRAND_ASSET_DOCUMENTS[label] || label === "Company Letterhead"))
    : DOCUMENTS;
    
  const filteredDocuments = documentsToDisplay.filter((docLabel) => {
   const isBrandAsset = Boolean(BRAND_ASSET_DOCUMENTS[docLabel]);
   const isInObjectiveScope =
     !objectiveViewActive ||
     isBrandAsset ||
     objectiveDocumentLabels?.has(docLabel);
   if (!isInObjectiveScope) return false;

   const documentId = getMyDocumentId(docLabel);

   const fundingDocuments = [
     "5 Year Budget",
     "Bank Details Confirmation Letter",
     "Financial Statements",
     "Loan Agreements",
   ];

   const complianceDocuments = [
     "Company Registration Certificate",
     "Tax Clearance Certificate",
     "B-BBEE Certificate",
     "Bank Details Confirmation Letter",
     "COIDA Letter of Good Standing",
     "Proof of Address",
     "Company Profile / Brochure"
   ];

   const legitimacyDocuments = [
     "Client References & Support Letters",
     "Company Profile / Brochure",
   ];

   const leadershipDocuments = [
     "CV"
   ];

   const governanceDocuments = [
     "IDs of Directors & Shareholders",
     "Share Register",
       "Employment Contract",
    "Non-Disclosure Agreement (NDA)",
    "Employee Code of Conduct",
    "Memorandum of Understanding (MOU)",
    "Supplier Contracts",
    "Ethics Policy",
    "Whistleblowing Policy",
    "Leave Policy",
    "Disciplinary & Grievance Policy",
    "Health & Safety Policy",
    "Privacy & Data Protection Policy",
    "Remote Work Policy",
    "Conflict of Interest Policy",
    "Intellectual Property Protection",
    "Social Media Use Policy",
    "Expense Reimbursement Policy",
    "Overtime & Compensation Policy",
    "Termination Policy",
    "Performance Review Policy"
   ];

   const capitalAppealDocuments = [
     "Financial Statements",
     "5 Year Budget",
     "Business Plan",
     "Pitch Deck",
     "Loan Agreements",
     "Guarantee/Collateral"
   ];


    const operationsDocuments = [
     "Industry Accreditations",
    
   ];


   const matchFilter = filter === "all" || (filter === "Brand Assets" && isBrandAsset) || (
     objectiveViewActive
       ? Boolean(objectiveDocumentCategories?.[filter]?.has(docLabel))
       : (filter === "Funding" && fundingDocuments.includes(docLabel)) ||
         (filter === "Compliance" && complianceDocuments.includes(docLabel)) ||
         (filter === "Legitimacy" && legitimacyDocuments.includes(docLabel)) ||
         (filter === "Leadership" && leadershipDocuments.includes(docLabel)) ||
         (filter === "Governance" && governanceDocuments.includes(docLabel)) ||
         (filter === "Operations" && operationsDocuments.includes(docLabel)) ||
         (filter === "Capital Appeal" && capitalAppealDocuments.includes(docLabel))
   );

   const matchStatusFilter =
     statusFilter === "all" ||
     hasDocumentMatchingStatusFilter(docLabel, statusFilter);

   const search = searchTerm.trim().toLowerCase();
   const searchLabel = docLabel === "Org Structure" ? "org structure organisational structure organization chart organogram" : docLabel.toLowerCase();
   const matchSearch = searchLabel.includes(search);

   return matchFilter && matchStatusFilter && matchSearch;
 });

  useEffect(() => {
    if (objectiveViewActive && !documentFilterTypes.includes(filter)) {
      setFilter("all")
    }
  }, [objectiveViewActive, documentFilterTypes, filter])


 const handleDeleteDocument = async (docLabel) => {
   const auth = getAuth();
   const user = auth.currentUser;
   if (!user) return;

   const confirmDelete = window.confirm(`Are you sure you want to delete ${docLabel}?`);
   if (!confirmDelete) return;

   try {
     await deleteDocumentWithSync(docLabel);

     setSubmittedDocuments(prev => prev.filter(d => d !== docLabel));

     const profileRef = doc(db, "universalProfiles", user.uid);
     const updatedProfileSnap = await getDoc(profileRef);
     if (updatedProfileSnap.exists()) {
       setProfileData(updatedProfileSnap.data());
     }

   } catch (error) {
     console.error("Error deleting document:", error);
     alert('Failed to delete document. Please try again.');
   }
 };

  
 const getStatusBadge = (docLabel, individualDoc = null, docIndex = null) => {
  if (individualDoc && docIndex !== null) {
    let status = "pending";
    let displayStatus = "Pending";
    
    if (!individualDoc.url || individualDoc.url === "") {
      status = "pending";
      displayStatus = "Pending";
    } else if (
      individualDoc.status === "wrong_type" || 
      individualDoc.status === "name_mismatch" || 
      individualDoc.status === "incomplete" || 
      individualDoc.status === "rejected" ||
      individualDoc.status === "expired"
    ) {
      status = "rejected";
      displayStatus = "Rejected";
    } else if (individualDoc.status === "verified" || individualDoc.status === "verified:not_audited") {
      status = "verified";
      displayStatus = "Verified";
    }
    
    return <span style={badgeStyles(status)}>{displayStatus}</span>;
  }
  
  if (MULTI_UPLOAD_DOCUMENTS.includes(docLabel)) {
    const allDocs = getMultipleDocumentData(docLabel, profileData);
    const uploadedDocs = allDocs.filter(doc => doc.url && doc.url !== "");
    
    if (uploadedDocs.length === 0) {
      return <span style={badgeStyles("pending")}>Pending</span>;
    }

   const rejectedCount = uploadedDocs.filter(doc =>
     doc.status === "wrong_type" ||
     doc.status === "name_mismatch" ||
     doc.status === "incomplete" ||
     doc.status === "rejected" ||
     doc.status === "expired"
   ).length;

   if (rejectedCount > 0) {
     return <span style={badgeStyles("rejected")}>{rejectedCount}/{uploadedDocs.length} Rejected</span>;
   }

   const allVerified = uploadedDocs.every(doc =>
     doc.status === "verified" || doc.status === "verified:not_audited"
   );

   if (allVerified) {
     return <span style={badgeStyles("verified")}>{uploadedDocs.length} Verified</span>;
   }

   return <span style={badgeStyles("pending")}>Pending</span>;
 }

 const documentId = getMyDocumentId(docLabel);
 const url = getMyDocumentUrl(docLabel, profileData);
 const verification = profileData.verification?.[documentId];

 if (!url) {
   return <span style={badgeStyles("pending")}>Pending</span>;
 }

 let status = "pending";
 let displayStatus = BRAND_ASSET_DOCUMENTS[docLabel] ? "Uploaded" : "Pending";

 if (verification) {
   if (verification.status === "verified" || verification.status === "verified:not_audited") {
     status = "verified";
     displayStatus = "Verified";
   } else if (verification.status === "expired") {
      status = "expired";
      displayStatus = "Expired";
    } else if (!BRAND_ASSET_DOCUMENTS[docLabel] || !["ok", "warning"].includes(verification.status)) {
     status = "rejected";
     displayStatus = "Rejected";
   }
 }

 return <span style={badgeStyles(status)}>{displayStatus}</span>;
};

const badgeStyles = (status) => {
 const styles = {
   pending: {
     backgroundColor: "#fff3e0",
     color: "#ef6c00"
   },
   verified: {
     backgroundColor: "#e8f5e8",
     color: "#2e7d32"
   },
    expired: {
      backgroundColor: "#fff3e0",
      color: "#c62828"
    },
   rejected: {
     backgroundColor: "#ffebee",
     color: "#c62828"
   }
 };

 return {
   display: "inline-flex",
   alignItems: "center",
   padding: "4px 8px",
   borderRadius: "12px",
   fontSize: "11px",
   fontWeight: "600",
   ...styles[status]
 };
};

  const getContainerStyles = () => ({
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    width: "100%",
    minHeight: "100vh",
    maxWidth: "100vw",
    overflowX: "hidden",
    padding: "20px",
    margin: "0",
    boxSizing: "border-box",
    position: "relative",
    transition: "padding 0.3s ease",
    backgroundColor: "#faf8f6"
  });
  const renderExpandedRows = (docLabel, docs, isExpanded) => {
  if (!isExpanded) return null;

  const getExpandedState = () => {
    switch(docLabel) {
      case "IDs of Directors & Shareholders":
        return expandedIDs;
      case "Client References & Support Letters":
        return expandedClientReferences;
      case "Guarantee/Collateral":
        return expandedGuarantees;
      case "Industry Accreditations":
        return expandedAccreditations;
      case "Loan Agreements":
        return expandedLoanAgreements;
      case "Financial Statements":
        return expandedFinancialStatements;
      case "Funder/Catalyst Contract":
        return expandedFunderContracts;
      case "CV":
        return expandedCVs;
      default:
        return false;
    }
  };

  if (!getExpandedState()) return null;

  let filteredDocs = docs;
  if (statusFilter !== "all") {
    filteredDocs = getIndividualDocumentsMatchingFilter(docLabel, statusFilter);
  }

  if (filteredDocs.length === 0) {
    return (
      <React.Fragment>
        <tr style={{ backgroundColor: "#f5f2f0", borderBottom: "1px solid #e8d8cf" }}>
          <td colSpan="6" style={{ padding: "12px 20px", textAlign: "center", color: "#8d6e63", fontSize: "12px", fontWeight: "500" }}>
            Documents
          </td>
        </tr>
        <tr style={{ backgroundColor: "#faf8f6", borderBottom: "1px solid #e8d8cf" }}>
          <td colSpan="6" style={{ padding: "20px", textAlign: "center", color: "#6d4c41" }}>
            {!isInvestorView ? (
              <button
                onClick={() => handleAddNewDocument(docLabel)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  padding: "6px 16px",
                  color: "#5d4037",
                  backgroundColor: "transparent",
                  border: "1px solid #5d4037",
                  borderRadius: "4px",
                  fontSize: "12px",
                  cursor: "pointer",
                  fontWeight: "500",
                  transition: "all 0.2s ease"
                }}
                onMouseEnter={(e) => {
                  e.target.style.backgroundColor = "#5d4037";
                  e.target.style.color = "white";
                }}
                onMouseLeave={(e) => {
                  e.target.style.backgroundColor = "transparent";
                  e.target.style.color = "#5d4037";
                }}
              >
                <Plus size={14} />
                Add {docLabel === "CV" ? "CV" : docLabel.split('/')[0].trim()}
              </button>
            ) : (
              <span style={{ color: "#8d6e63", fontStyle: "italic" }}>No documents uploaded</span>
            )}
          </td>
        </tr>
      </React.Fragment>
    );
  }

  return (
    <React.Fragment>
      <tr style={{ backgroundColor: "#f5f2f0", borderBottom: "1px solid #e8d8cf" }}>
        <td colSpan="6" style={{ padding: "12px 20px", textAlign: "center", color: "#8d6e63", fontSize: "12px", fontWeight: "500" }}>
          Documents
        </td>
      </tr>
      {filteredDocs.map((doc, docIndex) => {
        let displayName = "";
        if (docLabel === "IDs of Directors & Shareholders") {
          displayName = doc.role && doc.personName ?
            `${doc.personName} (${doc.role} ${doc.directorIndex !== undefined ? doc.directorIndex + 1 : doc.executiveIndex + 1})` :
            `ID ${docIndex + 1}`;
        } else {
          const baseName = docLabel === "CV" ? "CV" : docLabel.split('/')[0].trim();
          displayName = doc.customName || `${baseName} ${docIndex + 1}`;
        }
        
        let statusDisplay = "Pending";
        let statusStyle = "pending";
        
        if (!doc.url || doc.url === "") {
          statusDisplay = "Pending";
          statusStyle = "pending";
        } else if (doc.status === "verified" || doc.status === "verified:not_audited") {
          statusDisplay = "Verified";
          statusStyle = "verified";
        } else if (doc.status === "expired") {
          statusDisplay = "Expired";
          statusStyle = "expired";
        } else if (
          doc.status === "wrong_type" || 
          doc.status === "name_mismatch" || 
          doc.status === "incomplete" || 
          doc.status === "rejected"
        ) {
          statusDisplay = "Rejected";
          statusStyle = "rejected";
        }
        
        return (
          <tr 
            key={`${docLabel}-${docIndex}`}
            style={{
              backgroundColor: docIndex % 2 === 0 ? "#f9f5f3" : "#f5f2f0",
              borderBottom: "1px solid #e8d8cf",
              transition: "background-color 0.2s ease"
            }}
          >
            <td style={{
              padding: "12px 20px 12px 40px",
              fontSize: "13px",
              color: "#6d4c41",
              fontWeight: "500",
              verticalAlign: "middle",
              borderLeft: "3px solid #8d6e63"
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ 
                  display: "inline-flex", 
                  alignItems: "center", 
                  justifyContent: "center",
                  width: "20px",
                  height: "20px",
                  backgroundColor: "#8d6e63",
                  color: "white",
                  borderRadius: "50%",
                  fontSize: "10px",
                  fontWeight: "600"
                }}>
                  {docIndex + 1}
                </span>
                
                {/* Editable Name Field */}
                {editingDoc.docLabel === docLabel && editingDoc.docIndex === docIndex ? (
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <input
                      type="text"
                      value={editNameValue}
                      onChange={(e) => setEditNameValue(e.target.value)}
                      style={{
                        padding: "4px 8px",
                        border: "1px solid #8d6e63",
                        borderRadius: "4px",
                        fontSize: "13px",
                        width: "200px",
                        outline: "none"
                      }}
                      autoFocus
                      onKeyPress={(e) => {
                        if (e.key === "Enter") {
                          handleUpdateDocName(docLabel, docIndex, editNameValue);
                        }
                      }}
                    />
                    <button
                      onClick={() => handleUpdateDocName(docLabel, docIndex, editNameValue)}
                      style={{
                        padding: "4px 8px",
                        backgroundColor: "#8d6e63",
                        color: "white",
                        border: "none",
                        borderRadius: "4px",
                        fontSize: "11px",
                        cursor: "pointer"
                      }}
                    >
                      Save
                    </button>
                    <button
                      onClick={() => {
                        setEditingDoc({ docLabel: null, docIndex: null });
                        setEditNameValue("");
                      }}
                      style={{
                        padding: "4px 8px",
                        backgroundColor: "#ccc",
                        color: "#666",
                        border: "none",
                        borderRadius: "4px",
                        fontSize: "11px",
                        cursor: "pointer"
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ cursor: !isInvestorView ? "pointer" : "default" }}>
                      {displayName}
                    </span>
                    {!isInvestorView && (
                      <button
                        onClick={() => {
                          setEditingDoc({ docLabel, docIndex });
                          setEditNameValue(displayName);
                        }}
                        style={{
                          background: "none",
                          border: "none",
                          cursor: "pointer",
                          color: "#8d6e63",
                          fontSize: "10px",
                          padding: "2px 4px",
                          borderRadius: "3px"
                        }}
                        onMouseEnter={(e) => e.target.style.backgroundColor = "#efebe9"}
                        onMouseLeave={(e) => e.target.style.backgroundColor = "transparent"}
                      >
                        ✎
                      </button>
                    )}
                  </div>
                )}
              </div>
            </td>
            <td style={{
              padding: "12px 20px",
              textAlign: "center",
              verticalAlign: "middle"
            }}>
              {renderDocumentLinkForIndividual(doc)}
            </td>
            <td style={{
              padding: "12px 20px",
              fontSize: "12px",
              color: "#6d4c41",
              textAlign: "center",
              verticalAlign: "middle"
            }}>
              {doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleDateString() : "-"}
            </td>
            <td style={{
              padding: "12px 20px",
              fontSize: "12px",
              color: "#6d4c41",
              textAlign: "center",
              verticalAlign: "middle"
            }}>
              {doc.message || (doc.url ? "Document uploaded" : "No document uploaded")}
            </td>
            <td style={{
              padding: "12px 20px",
              textAlign: "center",
              verticalAlign: "middle"
            }}>
              <span style={{
                display: "inline-flex",
                alignItems: "center",
                padding: "4px 8px",
                borderRadius: "12px",
                fontSize: "10px",
                fontWeight: "600",
                backgroundColor: statusStyle === "verified" ? "#e8f5e8" : 
                              statusStyle === "pending" ? "#fff3e0" : 
                              statusStyle === "expired" ? "#fff3e0" : "#ffebee",
                color: statusStyle === "verified" ? "#2e7d32" : 
                      statusStyle === "pending" ? "#ef6c00" :
                      statusStyle === "expired" ? "#c62828" : "#c62828"
              }}>
                {statusDisplay}
              </span>
            </td>
            <td style={{
              padding: "12px 20px",
              textAlign: "center",
              verticalAlign: "middle"
            }}>
              {renderIndividualDocumentActions(docLabel, docIndex, doc)}
            </td>
          </tr>
        );
      })}
      {!isInvestorView && (
        <tr style={{ backgroundColor: "#f5f2f0", borderBottom: "1px solid #e8d8cf" }}>
          <td colSpan="6" style={{ padding: "12px 20px", textAlign: "center" }}>
            <button
              onClick={() => handleAddNewDocument(docLabel)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                padding: "6px 16px",
                color: "#5d4037",
                backgroundColor: "transparent",
                border: "1px solid #5d4037",
                borderRadius: "4px",
                fontSize: "12px",
                cursor: "pointer",
                fontWeight: "500",
                transition: "all 0.2s ease"
              }}
              onMouseEnter={(e) => {
                e.target.style.backgroundColor = "#5d4037";
                e.target.style.color = "white";
              }}
              onMouseLeave={(e) => {
                e.target.style.backgroundColor = "transparent";
                e.target.style.color = "#5d4037";
              }}
            >
              <Plus size={14} />
              Add New {docLabel === "CV" ? "CV" : docLabel.split('/')[0].trim()}
            </button>
          </td>
        </tr>
      )}
    </React.Fragment>
  );
};
 if (!getAuth().currentUser && !loading) {
   return (
     <div style={getContainerStyles()}>
       <div style={{
         textAlign: "center",
         padding: "20px",
         backgroundColor: "#f5f2f0",
         borderRadius: "16px",
         border: "2px dashed #d7ccc8",
         color: "#6d4c41",
         fontSize: "1.125rem",
         fontWeight: "500"
       }}>
         Please sign in to view documents.
       </div>
     </div>
   );
 }

 return (
   <>
      <style jsx global>{`
       html {
         -webkit-text-size-adjust: 100%;
         text-size-adjust: 100%;
       }
       body {
         touch-action: manipulation;
         min-width: 100vw;
         overflow-x: hidden;
       }

       @media (max-width: 1024px) {
         .document-controls {
           flex-direction: column;
           gap: 16px;
           align-items: stretch;
         }

         .search-box {
           width: 100% !important;
         }
       }

       @media (max-width: 768px) {
         .documents-table-container {
           overflow-x: auto;
         }

         .documents-table {
           min-width: 700px;
         }
       }

       @media (max-width: 480px) {
         .my-documents-header {
           padding: 20px !important;
         }

         .my-documents-header h1 {
           font-size: 1.75rem !important;
         }

         .my-documents-header p {
           font-size: 1rem !important;
         }
       }
     `}</style>
     <div style={getContainerStyles()}>
       {!isInvestorView && (
         <div style={{
           display: "flex",
           alignItems: "center",
           gap: "8px",
           marginBottom: "20px",
           padding: "16px",
           backgroundColor: "#f5f2f0",
           borderRadius: "8px",
           border: "1px solid #d7ccc8"
         }}>
           <button
             onClick={() => window.location.href = "/profile"} 
             style={{
               display: "flex",
               alignItems: "center",
               gap: "6px",
               padding: "8px 16px",
               backgroundColor: "transparent",
               color: "#8d6e63",
               border: "1px solid #8d6e63",
               borderRadius: "6px",
               fontSize: "14px",
               fontWeight: "500",
               cursor: "pointer",
               transition: "all 0.2s ease"
             }}
             onMouseEnter={(e) => {
               e.target.style.backgroundColor = "#8d6e63";
               e.target.style.color = "white";
             }}
             onMouseLeave={(e) => {
               e.target.style.backgroundColor = "transparent";
               e.target.style.color = "#8d6e63";
             }}
           >
             ← Universal Profile
           </button>
           <span style={{ color: "#8d6e63" }}>→</span>
           <span style={{ color: "#5d4037", fontWeight: "600" }}>My Documents</span>
         </div>
       )}

       {isInvestorView && (
         <div style={{
           backgroundColor: '#8d6e63',
           color: 'white',
           padding: '12px 20px',
           borderRadius: '8px',
           marginBottom: '20px',
           display: 'flex',
           alignItems: 'center',
           justifyContent: 'space-between'
         }}>
           <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
             <Eye size={20} />
             <div>
               <strong>
                 {VIEWER_LABEL[viewOrigin] || VIEWER_LABEL.investor}
               </strong> {viewingSMEName}
             </div>
           </div>
           <button
             onClick={handleExitInvestorView}
             style={{
               background: 'rgba(255,255,255,0.2)',
               border: '1px solid white',
               color: 'white',
               padding: '6px 12px',
               borderRadius: '4px',
               cursor: 'pointer',
               fontSize: '12px',
               fontWeight: '500'
             }}
             onMouseEnter={(e) => e.target.style.background = 'rgba(255,255,255,0.3)'}
             onMouseLeave={(e) => e.target.style.background = 'rgba(255,255,255,0.2)'}
           >
             ← {BACK_LABEL[viewOrigin] || BACK_LABEL.investor}
           </button>
         </div>
       )}

       <div style={{
         width: "100%",
         maxWidth: "1400px",
         margin: "0 auto",
       }}>
         <div className="my-documents-header" style={{
           marginBottom: "32px",
           padding: "32px",
           background: "linear-gradient(135deg, #f5f2f0 0%, #faf8f6 100%)",
           borderRadius: "16px",
           boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)",
           border: "2px solid #d7ccc8"
         }}>
           <h1 style={{
             fontSize: "2.5rem",
             fontWeight: "700",
             color: "#5d4037",
             margin: "0 0 8px 0",
             letterSpacing: "-0.025em"
           }}>
             {isInvestorView
               ? `${viewingSMEName}'s ${hasRequiredDocSet ? "Required Documents" : "Documents"}`
               : "My Documents"}
           </h1>
           {objectiveViewActive && (
             <button
                type="button"
                onClick={() => setShowEverything(true)}
                style={{
                  marginTop: "12px",
                  padding: "8px 14px",
                  backgroundColor: "transparent",
                  color: "#8d6e63",
                  border: "1px solid #8d6e63",
                  borderRadius: "6px",
                  fontSize: "13px",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
             >
                Show everything
             </button>
           )}
           <p style={{
             fontSize: "1.125rem",
             color: "#6d4c41",
             margin: "0",
             fontWeight: "400"
           }}>
             {isInvestorView
               ? (hasRequiredDocSet
                 ? "Reviewing the documents required by your programme"
                 : "Reviewing everything this business has on file")
               : objectiveViewActive
                 ? `Showing documents related to your ${getObjectiveViewConfig(primaryObjective)?.title} objective. This view does not mean every item is required.`
                 : "Track all your submitted documents in one place"}
           </p>

           {/* Document Submission Guidelines */}
           <div style={{
             backgroundColor: "#f5f2f0",
             border: "2px solid #d7ccc8",
             borderRadius: "12px",
             padding: "24px",
             marginBottom: "30px"
           }}>
             <h3 style={{
               fontSize: "18px",
               fontWeight: "600",
               color: "#5d4037",
               marginBottom: "16px",
               display: "flex",
               alignItems: "center",
               justifyContent: "space-between",
               gap: "8px",
               flexWrap: "wrap"
             }}>
               <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                 📋 Document Submission Guidelines
               </div>
               <button
                 onClick={() => setShowFullGuidelines(!showFullGuidelines)}
                 style={{
                   display: "inline-flex",
                   alignItems: "center",
                   gap: "6px",
                   padding: "6px 12px",
                   backgroundColor: "transparent",
                   color: "#8d6e63",
                   border: "1px solid #8d6e63",
                   borderRadius: "6px",
                   fontSize: "12px",
                   fontWeight: "500",
                   cursor: "pointer",
                   transition: "all 0.2s ease"
                 }}
                 onMouseEnter={(e) => {
                   e.target.style.backgroundColor = "#8d6e63";
                   e.target.style.color = "white";
                 }}
                 onMouseLeave={(e) => {
                   e.target.style.backgroundColor = "transparent";
                   e.target.style.color = "#8d6e63";
                 }}
               >
                 {showFullGuidelines ? "See Less" : "See More"}
                 {showFullGuidelines ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
               </button>
             </h3>
             
             <p style={{
               color: "#6d4c41",
               lineHeight: "1.6",
               marginBottom: showFullGuidelines ? "20px" : "0"
             }}>
               To ensure smooth processing and consistent formatting across our systems, we only accept specific file types and sizes.
               {!showFullGuidelines && " Click 'See More' for detailed guidelines."}
             </p>

             {showFullGuidelines && (
               <div style={{
                 display: "grid",
                 gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                 gap: "20px",
                 marginTop: "20px",
                 animation: "fadeIn 0.3s ease"
               }}>
                 <div style={{
                   backgroundColor: "#efebe9",
                   padding: "16px",
                   borderRadius: "8px",
                   borderLeft: "4px solid #4caf50"
                 }}>
                   <h4 style={{ fontSize: "14px", fontWeight: "600", color: "#2e7d32", marginBottom: "12px" }}>✅ Accepted File Formats</h4>
                   <ul style={{ margin: "0", paddingLeft: "20px", color: "#5d4037", fontSize: "14px", lineHeight: "1.5" }}>
                     <li style={{ marginBottom: "4px" }}><strong>PDF</strong> (.pdf) – Preferred format for all official documents</li>
                     <li style={{ marginBottom: "4px" }}><strong>Excel Spreadsheets</strong> (.xls, .xlsx) – For financials or data tables</li>
                     <li style={{ marginBottom: "4px" }}><strong>Image Files</strong> (.jpg, .jpeg, .png) – For scanned IDs or proof of address</li>
                   </ul>
                 </div>

                 <div style={{
                   backgroundColor: "#efebe9",
                   padding: "16px",
                   borderRadius: "8px",
                   borderLeft: "4px solid #ff9800"
                 }}>
                   <h4 style={{ fontSize: "14px", fontWeight: "600", color: "#f57c00", marginBottom: "12px" }}>⚠️ File Size Limit</h4>
                   <ul style={{ margin: "0", paddingLeft: "20px", color: "#5d4037", fontSize: "14px", lineHeight: "1.5" }}>
                     <li>Maximum upload size: <strong>10 MB per file</strong></li>
                   </ul>
                 </div>

                 <div style={{
                   backgroundColor: "#efebe9",
                   padding: "16px",
                   borderRadius: "8px",
                   borderLeft: "4px solid #f44336"
                 }}>
                   <h4 style={{ fontSize: "14px", fontWeight: "600", color: "#c62828", marginBottom: "12px" }}>🚫 Unsupported Formats</h4>
                   <ul style={{ margin: "0", paddingLeft: "20px", color: "#5d4037", fontSize: "14px", lineHeight: "1.5" }}>
                     <li style={{ marginBottom: "4px" }}>No ZIP/RAR folders, executable files (.exe), or Google Docs/Drive links</li>
                     <li style={{ marginBottom: "4px" }}>Please download and upload original files directly (no screenshots or photos of screens)</li>
                   </ul>
                 </div>
               </div>
             )}
           </div>

           <style>{`
             @keyframes fadeIn {
               from { opacity: 0; transform: translateY(-10px); }
               to { opacity: 1; transform: translateY(0); }
             }
           `}</style>
         </div>

         {/* Document Expiry Warnings Banner (SP8.41) */}
         {!isInvestorView && getExpiringDocuments().length > 0 && (
           <div style={{
             marginBottom: "24px",
             padding: "18px 24px",
             backgroundColor: "#fff7ed",
             border: "1.5px solid #ea580c",
             borderRadius: "12px",
             boxShadow: "0 2px 6px rgba(234, 88, 12, 0.08)"
           }}>
             <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
               <span style={{ fontSize: "1.25rem" }}>⚠️</span>
               <strong style={{ color: "#9a3412", fontSize: "1rem" }}>
                 Document Expiry Action Required
               </strong>
             </div>
             <p style={{ margin: "0 0 12px 0", fontSize: "0.875rem", color: "#7c2d12" }}>
               The following compliance documents are expired or expiring soon. Upload updated certificates to maintain your BigMarketplace verification and platform trust rating:
             </p>
             <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
               {getExpiringDocuments().map((item, idx) => (
                 <div key={idx} style={{
                   display: "flex",
                   alignItems: "center",
                   justifyContent: "space-between",
                   padding: "10px 14px",
                   backgroundColor: item.expiryType === "expired" ? "#fee2e2" : "#fef3c7",
                   border: `1px solid ${item.expiryType === "expired" ? "#f87171" : "#fcd34d"}`,
                   borderRadius: "8px",
                   fontSize: "0.875rem"
                 }}>
                   <span style={{ fontWeight: "600", color: item.expiryType === "expired" ? "#991b1b" : "#92400e" }}>
                     {item.docLabel}
                   </span>
                   <span style={{ fontSize: "0.8rem", color: item.expiryType === "expired" ? "#b91c1c" : "#b45309", fontWeight: "600" }}>
                     {item.expiryType === "expired"
                       ? "🚨 Expired – Immediate upload required"
                       : `⏳ Expires in ${item.daysLeft} day${item.daysLeft === 1 ? "" : "s"} (${item.expiryDate})`}
                   </span>
                 </div>
               ))}
             </div>
           </div>
         )}

         {!isInvestorView && (
           <DocumentLayers
             statusOf={layerStatus}
             onUpload={handleFileUpload}
             uploading={isUploading}
             primaryObjective={primaryObjective}
           />
         )}

         <h2 style={{ fontSize: "20px", color: "#3E2723", margin: "0 0 12px 0" }}>{isInvestorView ? "Documents" : "All documents"}</h2>

         <div className="document-controls" style={{
           display: "flex",
           justifyContent: "space-between",
           alignItems: "center",
           marginBottom: "32px",
           padding: "20px 24px",
           backgroundColor: "#f5f2f0",
           borderRadius: "12px",
           boxShadow: "0 2px 4px rgba(0, 0, 0, 0.05)",
           border: "1px solid #d7ccc8",
           width: "100%",
           boxSizing: "border-box"
         }}>
           <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
             {documentFilterTypes.map((type) => (
               <button
                 key={type}
                 onClick={() => setFilter(type)}
                 style={{
                   padding: "10px 20px",
                   border: filter === type ? "2px solid #8d6e63" : "2px solid #d7ccc8",
                   backgroundColor: filter === type ? "#8d6e63" : "#faf8f6",
                   color: filter === type ? "white" : "#6d4c41",
                   borderRadius: "8px",
                   fontWeight: "500",
                   fontSize: "0.875rem",
                   cursor: "pointer",
                   transition: "all 0.2s ease",
                   textTransform: "uppercase",
                   letterSpacing: "0.5px",
                   minWidth: "100px"
                 }}
                 onMouseEnter={(e) => {
                   if (filter !== type) {
                     e.target.style.backgroundColor = "#efebe9";
                     e.target.style.borderColor = "#a67c52";
                   }
                 }}
                 onMouseLeave={(e) => {
                   if (filter !== type) {
                     e.target.style.backgroundColor = "#faf8f6";
                     e.target.style.borderColor = "#d7ccc8";
                   }
                 }}
               >
                 {type.charAt(0).toUpperCase() + type.slice(1)}
               </button>
             ))}
           </div>

           <input
             className="search-box"
             type="text"
             placeholder="Search documents..."
             value={searchTerm}
             onChange={(e) => setSearchTerm(e.target.value)}
             style={{
               padding: "12px 16px",
               border: "2px solid #d7ccc8",
               borderRadius: "8px",
               fontSize: "0.875rem",
               backgroundColor: "#faf8f6",
               color: "#5d4037",
               minWidth: "200px",
               width: "280px",
               outline: "none",
               boxSizing: "border-box"
             }}
             onFocus={(e) => {
               e.target.style.borderColor = "#8d6e63";
               e.target.style.boxShadow = "0 0 0 3px rgba(141, 110, 99, 0.1)";
             }}
             onBlur={(e) => {
               e.target.style.borderColor = "#d7ccc8";
               e.target.style.boxShadow = "none";
             }}
           />
         </div>

         {loading || (isInvestorView && loadingCoreDocs) ? (
           <div style={{
             textAlign: "center",
             padding: "80px 32px",
             backgroundColor: "#f5f2f0",
             borderRadius: "16px",
             border: "2px dashed #d7ccc8",
             color: "#6d4c41",
             fontSize: "1.125rem",
             fontWeight: "500",
             width: "100%"
           }}>Loading documents...</div>
         ) : filteredDocuments.length === 0 ? (
           <div style={{
             textAlign: "center",
             padding: "80px 32px",
             backgroundColor: "#f5f2f0",
             borderRadius: "16px",
             border: "2px dashed #d7ccc8",
             color: "#6d4c41",
             fontSize: "1.125rem",
             fontWeight: "500",
             width: "100%"
           }}>
             {isInvestorView
               ? (hasRequiredDocSet ? "No required documents match the current filters" : "This business hasn't uploaded any documents yet")
               : "No documents found"}
           </div>
         ) : (
           <div className="documents-table-container" style={{
             backgroundColor: "white",
             borderRadius: "12px",
             boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)",
             border: "1px solid #d7ccc8",
             width: "100%",
             overflowX: "auto",
             position: "relative"
           }}>
             <table className="documents-table" style={{
               width: "100%",
               borderCollapse: "collapse",
               minWidth: "800px"
             }}>
               <thead>
                 <tr style={{
                   backgroundColor: "#8d6e63",
                   color: "white",
                   height: "50px"
                 }}>
                   <th style={{ padding: "16px 20px", textAlign: "left", fontWeight: "600", fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.5px", borderBottom: "2px solid #6d4c41", width: "25%" }}>Document Name</th>
                   <th style={{ padding: "16px 20px", textAlign: "center", fontWeight: "600", fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.5px", borderBottom: "2px solid #6d4c41", width: "20%" }}>Uploaded Document</th>
                   <th style={{ padding: "16px 20px", textAlign: "center", fontWeight: "600", fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.5px", borderBottom: "2px solid #6d4c41", width: "15%" }}>Last Updated</th>
                   <th style={{ padding: "16px 20px", textAlign: "center", fontWeight: "600", fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.5px", borderBottom: "2px solid #6d4c41", width: "15%" }}>Notes</th>
                   <th style={{ padding: "16px 20px", textAlign: "center", fontWeight: "600", fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.5px", borderBottom: "2px solid #6d4c41", width: "15%", position: "relative" }}>
                     <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", cursor: "pointer", position: "relative" }} onClick={() => setShowStatusFilter(!showStatusFilter)}>
                       Status
                       <Filter size={14} />
                       {showStatusFilter && (
                         <div style={{
                           position: "absolute",
                           top: "100%",
                           left: "50%",
                           transform: "translateX(-50%)",
                           backgroundColor: "white",
                           border: "1px solid #d7ccc8",
                           borderRadius: "8px",
                           boxShadow: "0 4px 12px rgba(0, 0, 0, 0.15)",
                           zIndex: 9999,
                           minWidth: "200px",
                           marginTop: "8px",
                           overflow: "hidden"
                         }}>
                           <div style={{ padding: "8px 12px", backgroundColor: "#f5f2f0", borderBottom: "1px solid #d7ccc8", fontSize: "12px", fontWeight: "600", color: "#5d4037" }}>Filter by Status</div>
                           <div style={{ maxHeight: "300px", overflowY: "auto" }}>
                             {["all", "pending", "verified", "rejected", "expired"].map((status) => {
                               const statusLabels = { all: "All", pending: "Pending", verified: "Verified", rejected: "Rejected", expired: "Expired" };
                               return (
                                 <button
                                   key={status}
                                   onClick={(e) => { e.stopPropagation(); setStatusFilter(status); setShowStatusFilter(false); }}
                                   style={{
                                     display: "block",
                                     width: "100%",
                                     padding: "10px 16px",
                                     textAlign: "left",
                                     border: "none",
                                     backgroundColor: statusFilter === status ? "#efebe9" : "white",
                                     color: "#5d4037",
                                     fontSize: "13px",
                                     cursor: "pointer",
                                     transition: "all 0.2s ease",
                                     borderBottom: "1px solid #f5f2f0"
                                   }}
                                   onMouseEnter={(e) => { e.target.style.backgroundColor = statusFilter === status ? "#efebe9" : "#faf8f6"; }}
                                   onMouseLeave={(e) => { e.target.style.backgroundColor = statusFilter === status ? "#efebe9" : "white"; }}
                                 >
                                   <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                     <span>{statusLabels[status]}</span>
                                     {statusFilter === status && <span style={{ color: "#8d6e63", fontSize: "12px" }}>✓</span>}
                                   </div>
                                 </button>
                               );
                             })}
                           </div>
                         </div>
                       )}
                     </div>
                   </th>
                   <th style={{ padding: "16px 20px", textAlign: "center", fontWeight: "600", fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.5px", borderBottom: "2px solid #6d4c41", width: isInvestorView ? "15%" : "25%" }}>{isInvestorView ? "Access" : "Actions"}</th>
                 </tr>
               </thead>
               <tbody>
                 {filteredDocuments.map((docLabel, index) => {
                   const documentId = getMyDocumentId(docLabel);
                   const unifiedPath = UNIFIED_DOCUMENT_PATHS[documentId];
                   const brandAsset = BRAND_ASSET_DOCUMENTS[docLabel];
                      const isHighlighted = highlightedDoc === docLabel;
                   let updatedAt =
                     (brandAsset && profileData.brandAssets?.[`${brandAsset.field}UpdatedAt`]) ||
                     profileData?.documents?.[`${documentId}UpdatedAt`] || 
                     profileData?.documents?.[`${documentId}_multiple_updated`] ||
                     profileData?.[`${documentId}UpdatedAt`] ||
                     profileData?.[`${documentId}_multiple_updated`];

                   if (!updatedAt && unifiedPath) {
                     updatedAt = profileData?.documents?.[`${unifiedPath}UpdatedAt`] ||
                                 profileData?.[`${unifiedPath}UpdatedAt`];
                   }

                   const isMultiUpload = MULTI_UPLOAD_DOCUMENTS.includes(docLabel);
                   
                   const url = getMyDocumentUrl(docLabel, profileData);
                   const formattedDate = updatedAt && (!brandAsset || url) ?
                     (updatedAt.seconds ? new Date(updatedAt.seconds * 1000).toLocaleDateString() : new Date(updatedAt).toLocaleDateString()) :
                     brandAsset && url ? "—" : "Never";

                   const allDocs = isMultiUpload ? getMultipleDocumentData(docLabel, profileData) : [];
                   const validationResult = validationResults[docLabel];
                   const verification = profileData.verification?.[documentId];
                   
                   return (
                     <React.Fragment key={docLabel}>
                                              <tr
  id={`doc-row-${documentId}`}
  style={{
    backgroundColor: isHighlighted
      ? "#fff8e1"
      : index % 2 === 0
      ? "white"
      : "#faf8f6",
    boxShadow: isHighlighted ? "inset 4px 0 0 #a67c52" : "none",
    borderBottom: "1px solid #e8d8cf",
    transition: "background-color 0.2s ease, box-shadow 0.2s ease",
    height: "60px",
  }}
  onMouseEnter={(e) =>
    (e.target.closest("tr").style.backgroundColor = "#efebe9")
  }
  onMouseLeave={(e) =>
    (e.target.closest("tr").style.backgroundColor = isHighlighted
      ? "#fff8e1"
      : index % 2 === 0
      ? "white"
      : "#faf8f6")
  }
>
                         <td style={{ padding: "16px 20px", fontSize: "14px", color: "#5d4037", fontWeight: "600", verticalAlign: "middle" }}>
                           <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "4px" }}>
                             <div>{docLabel.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}</div>
                           </div>
                         </td>
                         <td style={{ padding: "16px 20px", textAlign: "center", verticalAlign: "middle", backgroundColor: "transparent" }}>
                           {renderDocumentLink(docLabel)}
                         </td>
                         <td style={{ padding: "16px 20px", fontSize: "13px", color: "#6d4c41", textAlign: "center", verticalAlign: "middle", backgroundColor: "transparent" }}>
                           {formattedDate}
                         </td>
                         <td style={{ padding: "16px 20px", fontSize: "12px", color: "#6d4c41", textAlign: "center", verticalAlign: "middle", backgroundColor: "transparent" }}>
                           {isMultiUpload ? (
                             (() => {
                               const uploadedCount = allDocs.filter(d => d.url && d.url !== "").length;
                               const verifiedCount = allDocs.filter(d => d.url && d.url !== "" && (d.status === "verified" || d.status === "verified:not_audited")).length;
                               if (uploadedCount === 0) return "No documents uploaded";
                               const baseName = docLabel === "CV" ? "CV" : docLabel.split('/')[0].trim();
                               return `${verifiedCount}/${uploadedCount} ${baseName}${uploadedCount !== 1 ? 's' : ''} verified`;
                             })()
                           ) : (
                             (() => {
                               if (!url) return "No document uploaded";
                               if (validationResult) return validationResult.message || "Document uploaded";
                               if (brandAsset && !verification) return "Available in Brand Assets";
                               if (!verification) return "Uploaded - Pending Verification";
                               return verification.message || "Document uploaded";
                             })()
                           )}
                         </td>
                         <td style={{ padding: "16px 20px", textAlign: "center", verticalAlign: "middle", backgroundColor: "transparent" }}>
                           {getStatusBadge(docLabel)}
                         </td>
                         <td style={{ padding: "16px 20px", textAlign: "center", verticalAlign: "middle", backgroundColor: "transparent" }}>
                           {isMultiUpload ? (
                             <div style={{ display: "flex", gap: "8px", justifyContent: "center", alignItems: "center" }}>
                               {isInvestorView ? (
                                 <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "4px 8px", backgroundColor: "#f5f2f0", color: "#8d6e63", borderRadius: "4px", fontSize: "10px", fontWeight: "500" }}>
                                   <Eye size={12} /> Read only
                                 </span>
                               ) : (
                                 <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "8px 16px", backgroundColor: "#a67c52", color: "white", borderRadius: "6px", fontSize: "11px", fontWeight: "600", cursor: "pointer", transition: "all 0.2s ease", textTransform: "uppercase", letterSpacing: "0.5px" }}
                                   onMouseEnter={(e) => { e.target.style.backgroundColor = "#8d6e63"; e.target.style.transform = "translateY(-1px)"; }}
                                   onMouseLeave={(e) => { e.target.style.backgroundColor = "#a67c52"; e.target.style.transform = "translateY(0)"; }}>
                                   <Upload size={12} /> Upload
                                   <input type="file" style={{ display: "none" }} onChange={(e) => { const files = e.target.files; if (files && files.length > 0) { handleIndividualDocumentUpload(docLabel, files[0], 0); } }} accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" />
                                 </label>
                               )}
                             </div>
                           ) : (
                             <div style={{ display: "flex", gap: "8px", justifyContent: "center", alignItems: "center" }}>
                               {isInvestorView ? (
                                 <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "4px 8px", backgroundColor: "#f5f2f0", color: "#8d6e63", borderRadius: "4px", fontSize: "10px", fontWeight: "500" }}>
                                   <Eye size={12} /> Read only
                                 </span>
                               ) : brandAsset && docLabel !== "Company Letterhead" ? (
                                 <a href="/profile?section=brandAssets" style={{ color: "#5d4037", fontSize: "12px", fontWeight: "600" }}>
                                   {url ? "Manage in Brand Assets" : "Upload in Brand Assets"}
                                 </a>
                               ) : (
                                 <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "8px 16px", backgroundColor: "#a67c52", color: "white", borderRadius: "6px", fontSize: "11px", fontWeight: "600", cursor: "pointer", transition: "all 0.2s ease", textTransform: "uppercase", letterSpacing: "0.5px" }}
                                   onMouseEnter={(e) => { e.target.style.backgroundColor = "#8d6e63"; e.target.style.transform = "translateY(-1px)"; }}
                                   onMouseLeave={(e) => { e.target.style.backgroundColor = "#a67c52"; e.target.style.transform = "translateY(0)"; }}>
                                   <Upload size={12} /> {getMyDocumentUrl(docLabel, profileData) ? "Update" : "Upload"}
                                   <input type="file" style={{ display: "none" }} onChange={(e) => handleFileUpload(docLabel, e.target.files[0])} accept=".pdf,.jpg,.jpeg,.png" />
                                 </label>
                               )}
                             </div>
                           )}
                         </td>
                       </tr>
                       {isMultiUpload && renderExpandedRows(docLabel, allDocs, true)}
                     </React.Fragment>
                   );
                 })}
               </tbody>
             </table>
           </div>
         )}
       </div>
     </div>

     {isOverlayVisible && (
       <div style={{
         position: 'fixed',
         top: 0,
         left: 0,
         width: '100%',
         height: '100%',
         backgroundColor: 'rgba(0, 0, 0, 0.7)',
         display: 'flex',
         justifyContent: 'center',
         alignItems: 'center',
         zIndex: 9999,
         backdropFilter: 'blur(4px)',
         opacity: isUploading ? 1 : 0,
         transition: 'opacity 0.3s ease-in-out',
         pointerEvents: isUploading ? 'auto' : 'none'
       }}>
         <div style={{
           backgroundColor: '#f5f5f5',
           padding: '40px 60px',
           borderRadius: '12px',
           textAlign: 'center',
           boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)',
           border: '1px solid #ddd',
           transform: isUploading ? 'scale(1)' : 'scale(0.9)',
           transition: 'all 0.3s ease-in-out',
           opacity: isUploading ? 1 : 0
         }}>
           <div style={{
             width: '50px',
             height: '50px',
             border: '4px solid #e0e0e0',
             borderTop: '4px solid #a67c52',
             borderRadius: '50%',
             animation: 'spin 1s linear infinite',
             margin: '0 auto 20px auto'
           }}></div>
           <p style={{ margin: 0, color: '#5d4037', fontSize: '16px', fontWeight: '600', fontFamily: 'Arial, sans-serif' }}>Uploading Document...</p>
           <p style={{ margin: '10px 0 0 0', color: '#8d6e63', fontSize: '12px', fontStyle: 'italic' }}>Please wait while we process your file</p>
         </div>
       </div>
     )}
   </>
 );
};

export default MyDocuments;
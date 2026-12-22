// Where each document's link is kept on a profile. No Firebase here, so the server can use it too.
import { getDocumentId } from './documentMapping';

export const DOCUMENT_SYNC_CONFIG = {
  "Company Letterhead": {
    sourceField: "companyLetterhead",
    sourceUpdatedAt: "companyLetterheadUpdatedAt",
    syncLocations: [
      { path: "documents.companyLetterhead", updatedAt: "documents.companyLetterheadUpdatedAt" },
      { path: "entityOverview.companyLetterhead", updatedAt: "entityOverview.companyLetterheadUpdatedAt" }
    ]
  },
  "Company Logo": {
    sourceField: "companyLogo", 
    sourceUpdatedAt: "companyLogoUpdatedAt",
    syncLocations: [
      { path: "documents.companyLogo", updatedAt: "documents.companyLogoUpdatedAt" },
      { path: "entityOverview.companyLogo", updatedAt: "entityOverview.companyLogoUpdatedAt" }
    ]
  },
  "Company Registration Certificate": {
    sourceField: "registrationCertificate",
    sourceUpdatedAt: "registrationCertificateUpdatedAt", 
    syncLocations: [
      { path: "documents.registrationCertificate", updatedAt: "documents.registrationCertificateUpdatedAt" },
      { path: "entityOverview.registrationCertificate", updatedAt: "entityOverview.registrationCertificateUpdatedAt" }
    ]
  },
  "Company Profile / Brochure": {
    sourceField: "companyProfile",
    sourceUpdatedAt: "companyProfileUpdatedAt",
    syncLocations: [
      { path: "documents.companyProfile", updatedAt: "documents.companyProfileUpdatedAt" },
      { path: "productsServices.companyProfile", updatedAt: "productsServices.companyProfileUpdatedAt" }
    ]
  },

  "5 Year Budget": {
    sourceField: "fiveYearBudget",
    sourceUpdatedAt: "fiveYearBudgetUpdatedAt",
    syncLocations: [
      { path: "documents.fiveYearBudget", updatedAt: "documents.fiveYearBudgetUpdatedAt" }
    ]
  },
  "Financial Statements": {
    sourceField: "financialStatements",
    sourceUpdatedAt: "financialStatementsUpdatedAt",
    syncLocations: [
      { path: "documents.financialStatements", updatedAt: "documents.financialStatementsUpdatedAt" }
    ]
  },

  "Tax Clearance Certificate": {
    sourceField: "taxClearanceCert", 
    sourceUpdatedAt: "taxClearanceCertUpdatedAt",
    syncLocations: [
      { path: "documents.taxClearanceCert", updatedAt: "documents.taxClearanceCertUpdatedAt" },
      { path: "legalCompliance.taxClearanceCert", updatedAt: "legalCompliance.taxClearanceCertUpdatedAt" }
    ]
  },
  "B-BBEE Certificate": {
    sourceField: "bbbeeCert",
    sourceUpdatedAt: "bbbeeCertUpdatedAt",
    syncLocations: [
      { path: "documents.bbbeeCert", updatedAt: "documents.bbbeeCertUpdatedAt" },
      { path: "legalCompliance.bbbeeCert", updatedAt: "legalCompliance.bbbeeCertUpdatedAt" }
    ]
  },
  "COIDA Letter of Good Standing": {
    sourceField: "coidaLetter",
    sourceUpdatedAt: "coidaLetterUpdatedAt",
    syncLocations: [
      { path: "documents.coidaLetter", updatedAt: "documents.coidaLetterUpdatedAt" },
      { path: "legalCompliance.coidaLetter", updatedAt: "legalCompliance.coidaLetterUpdatedAt" }
    ]
  },

  "IDs of Directors & Shareholders": {
    sourceField: "certifiedIds",
    sourceUpdatedAt: "certifiedIdsUpdatedAt",
    syncLocations: [
      { path: "documents.certifiedIds", updatedAt: "documents.certifiedIdsUpdatedAt" },
      { path: "ownershipManagement.certifiedIds", updatedAt: "ownershipManagement.certifiedIdsUpdatedAt" }
    ]
  },
  "Proof of Address": {
    sourceField: "proofOfAddress",
    sourceUpdatedAt: "proofOfAddressUpdatedAt", 
    syncLocations: [
      { path: "documents.proofOfAddress", updatedAt: "documents.proofOfAddressUpdatedAt" },
      { path: "contactDetails.proofOfAddress", updatedAt: "contactDetails.proofOfAddressUpdatedAt" }
    ]
  },

  "Business Plan": {
    sourceField: "businessPlan",
    sourceUpdatedAt: "businessPlanUpdatedAt",
    syncLocations: [
      { path: "documents.businessPlan", updatedAt: "documents.businessPlanUpdatedAt" }
    ]
  },
  "Pitch Deck": {
    sourceField: "pitchDeck",
    sourceUpdatedAt: "pitchDeckUpdatedAt",
    syncLocations: [
      { path: "documents.pitchDeck", updatedAt: "documents.pitchDeckUpdatedAt" }
    ]
  },

  "Client references / Support Letters": {
    sourceField: "clientReferences",
    sourceUpdatedAt: "clientReferencesUpdatedAt",
    syncLocations: [
      { path: "documents.clientReferences", updatedAt: "documents.clientReferencesUpdatedAt" },
      { path: "productsServices.clientReferences", updatedAt: "productsServices.clientReferencesUpdatedAt" }
    ]
  },
  "Industry Accreditations": {
    sourceField: "industryAccreditationDocs",
    sourceUpdatedAt: "industryAccreditationDocsUpdatedAt",
    syncLocations: [
      { path: "documents.industryAccreditationDocs", updatedAt: "documents.industryAccreditationDocsUpdatedAt" },
      { path: "legalCompliance.industryAccreditationDocs", updatedAt: "legalCompliance.industryAccreditationDocsUpdatedAt" }
    ]
  },

  "Bank Details Confirmation Letter": {
    sourceField: "bankConfirmationLetter",
    sourceUpdatedAt: "bankConfirmationLetterUpdatedAt",
    syncLocations: [
      { path: "documents.bankConfirmationLetter", updatedAt: "documents.bankConfirmationLetterUpdatedAt" }
    ]
  },
  "Loan Agreements": {
    sourceField: "loanAgreements",
    sourceUpdatedAt: "loanAgreementsUpdatedAt",
    syncLocations: [
      { path: "documents.loanAgreements", updatedAt: "documents.loanAgreementsUpdatedAt" }
    ]
  },
  "Guarantee/Contract": {
    sourceField: "guaranteeContract",
    sourceUpdatedAt: "guaranteeContractUpdatedAt",
    syncLocations: [
      { path: "documents.guaranteeContract", updatedAt: "documents.guaranteeContractUpdatedAt" }
    ]
  },
  "Share Register": {
    sourceField: "shareRegister",
    sourceUpdatedAt: "shareRegisterUpdatedAt",
    syncLocations: [
      { path: "documents.shareRegister", updatedAt: "documents.shareRegisterUpdatedAt" },
      { path: "ownershipManagement.shareRegister", updatedAt: "ownershipManagement.shareRegisterUpdatedAt" }
    ]
  },

  "CV": {
    sourceField: "cv",
    sourceUpdatedAt: "cvUpdatedAt",
    syncLocations: [
      { path: "documents.cv", updatedAt: "documents.cvUpdatedAt" },
      { path: "productsServices.cv", updatedAt: "productsServices.cvUpdatedAt" }
    ]
  },

  "_DEFAULT_": {
    syncLocations: [
      { path: "documents.[documentId]", updatedAt: "documents.[documentId]UpdatedAt" }
    ]
  }
};

/**
 * Get sync configuration for a specific document label
 */
export const getSyncConfig = (docLabel) => {
  const config = DOCUMENT_SYNC_CONFIG[docLabel];
  if (config) {
    return config;
  }
  
  // For unmapped documents, use default with dynamic documentId
  const documentId = getDocumentId(docLabel);
  return {
    sourceField: documentId,
    sourceUpdatedAt: `${documentId}UpdatedAt`,
    syncLocations: [
      { path: `documents.${documentId}`, updatedAt: `documents.${documentId}UpdatedAt` }
    ]
  };
};

/**
 * Helper function to get nested object values
 */
export const getNestedValue = (obj, path) => {
  return path.split('.').reduce((acc, part) => acc && acc[part], obj);
};

/**
 * Get document URL from any sync location
 */
export const getDocumentUrlFromAnyLocation = (docLabel, profileData) => {
  const syncConfig = getSyncConfig(docLabel);
  const documentId = getDocumentId(docLabel);
  
  // Check all sync locations for the document URL
  for (const location of syncConfig.syncLocations) {
    const path = location.path.replace('[documentId]', documentId);
    const url = getNestedValue(profileData, path);
    
    if (url && typeof url === 'string') {
      return url;
    }
  }
  
  return null;
};


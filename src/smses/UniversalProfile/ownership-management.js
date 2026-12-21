"use client";
import React, { useEffect, useState, useRef } from 'react';
import { Plus, Trash2 } from 'lucide-react'
import FormField from "./form-field"
import FileUpload from "./file-upload"
import './UniversalProfile.css';
import { db, auth, storage } from '../../firebaseConfig';
import { getProfileOwnerId } from "../../utils/profile-context"
import { doc, setDoc, updateDoc, serverTimestamp, collection, addDoc, deleteDoc, getDocs } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { validateCV } from '../../services/documentValidationService';

import {
  uploadDocumentWithSync,
  deleteDocumentWithSync,
  getSyncConfig
} from '../../utils/documentSyncService';
import { getFunctions, httpsCallable } from "firebase/functions";
import { checkIsNGO, NGO_GOVERNING_BODY_ROLES, NGO_EXECUTIVE_ROLES, GOVERNING_BODY_TYPES, governingBodyFor } from "./ngoTaxonomy";
import OwnershipRecords from "./ownership-records";

const raceOptions = [
  { value: "black", label: "Black African" },
  { value: "coloured", label: "Coloured" },
  { value: "indian", label: "Indian/Asian" },
  { value: "white", label: "White" },
  { value: "other", label: "Other" },
];

const directorRoleOptions = [
  "Chairman", "Vice-President", "Board of Directors", "Chief Executive Officer",
  "Chief Financial Officer", "Chief Operating Officer", "Managing Director",
  "Executive Director", "Non-Executive Director", "Independent Director",
  "General Manager", "Regional Manager", "Supervisor", "Office Manager",
  "Team Leader", "Other",
];

const ngoDirectorRoleOptions = NGO_GOVERNING_BODY_ROLES.map(r => r.label);

const executivePositions = [
  "Chief Executive Officer", "Chief Financial Officer", "Chief Operating Officer",
  "Chief Technology Officer", "Chief Marketing Officer", "Chief Human Resources Officer",
  "Chief Information Officer", "Chief Strategy Officer", "Managing Director",
  "General Manager", "Operations Manager", "Financial Manager", "HR Manager",
  "Marketing Manager", "IT Manager", "Sales Manager", "Other",
];

const ngoExecutivePositions = [
  "Executive Director / CEO",
  "Programme Manager / Director",
  "Finance / Operations Manager",
  "Fundraising & Partnerships Lead",
  "Monitoring & Evaluation (M&E) Lead",
  "Community / Field Coordinator",
  "Operations Manager",
  "Head of Communications",
  "Volunteer Coordinator",
  "Other",
];

const founderRoleOptions = [
  "Active Board Member / Trustee",
  "Executive Director / Management",
  "Advisory Board / Patron",
  "Honorary Member",
  "No Longer Active",
  "Other",
];

const DEFAULT_FOUNDER = {
  name: "",
  nationality: "South Africa",
  foundingYear: "",
  currentRole: "Active Board Member / Trustee",
  linkedin: "",
};

const genderOptions = [
  { value: "Male", label: "Male" },
  { value: "Female", label: "Female" },
  { value: "Other", label: "Other" },
  { value: "Prefer not to say", label: "Prefer not to say" },
];

const execOptions = [
  { value: "Executive", label: "Executive" },
  { value: "Non-Executive", label: "Non-Executive" },
];

const africanCountries = [
  { value: "Algeria", label: "Algeria" }, { value: "Angola", label: "Angola" },
  { value: "Benin", label: "Benin" }, { value: "Botswana", label: "Botswana" },
  { value: "Burkina Faso", label: "Burkina Faso" }, { value: "Burundi", label: "Burundi" },
  { value: "Cabo Verde", label: "Cabo Verde" }, { value: "Cameroon", label: "Cameroon" },
  { value: "Central African Republic", label: "Central African Republic" }, { value: "Chad", label: "Chad" },
  { value: "Comoros", label: "Comoros" }, { value: "Congo", label: "Congo" },
  { value: "Côte d'Ivoire", label: "Côte d'Ivoire" }, { value: "Djibouti", label: "Djibouti" },
  { value: "DR Congo", label: "DR Congo" }, { value: "Egypt", label: "Egypt" },
  { value: "Equatorial Guinea", label: "Equatorial Guinea" }, { value: "Eritrea", label: "Eritrea" },
  { value: "Eswatini", label: "Eswatini" }, { value: "Ethiopia", label: "Ethiopia" },
  { value: "Gabon", label: "Gabon" }, { value: "Gambia", label: "Gambia" },
  { value: "Ghana", label: "Ghana" }, { value: "Guinea", label: "Guinea" },
  { value: "Guinea-Bissau", label: "Guinea-Bissau" }, { value: "Kenya", label: "Kenya" },
  { value: "Lesotho", label: "Lesotho" }, { value: "Liberia", label: "Liberia" },
  { value: "Libya", label: "Libya" }, { value: "Madagascar", label: "Madagascar" },
  { value: "Malawi", label: "Malawi" }, { value: "Mali", label: "Mali" },
  { value: "Mauritania", label: "Mauritania" }, { value: "Mauritius", label: "Mauritius" },
  { value: "Morocco", label: "Morocco" }, { value: "Mozambique", label: "Mozambique" },
  { value: "Namibia", label: "Namibia" }, { value: "Niger", label: "Niger" },
  { value: "Nigeria", label: "Nigeria" }, { value: "Rwanda", label: "Rwanda" },
  { value: "São Tomé and Príncipe", label: "São Tomé and Príncipe" }, { value: "Senegal", label: "Senegal" },
  { value: "Seychelles", label: "Seychelles" }, { value: "Sierra Leone", label: "Sierra Leone" },
  { value: "Somalia", label: "Somalia" }, { value: "South Africa", label: "South Africa" },
  { value: "South Sudan", label: "South Sudan" }, { value: "Sudan", label: "Sudan" },
  { value: "Tanzania", label: "Tanzania" }, { value: "Togo", label: "Togo" },
  { value: "Tunisia", label: "Tunisia" }, { value: "Uganda", label: "Uganda" },
  { value: "Zambia", label: "Zambia" }, { value: "Zimbabwe", label: "Zimbabwe" },
];

const committeeMembershipOptions = [
  { value: "Audit Committee", label: "Audit Committee" },
  { value: "Risk Committee", label: "Risk Committee" },
  { value: "Audit & Risk Committee", label: "Audit & Risk Committee" },
  { value: "Remuneration Committee", label: "Remuneration Committee" },
  { value: "Nomination Committee", label: "Nomination Committee" },
  { value: "Remuneration & Nomination Committee", label: "Remuneration & Nomination Committee" },
  { value: "Social & Ethics Committee", label: "Social & Ethics Committee (SA-critical)" },
  { value: "Investment Committee", label: "Investment Committee" },
  { value: "Strategy Committee", label: "Strategy Committee" },
  { value: "Technology / IT Committee", label: "Technology / IT Committee" },
  { value: "ESG / Sustainability Committee", label: "ESG / Sustainability Committee" },
  { value: "Other", label: "Other (specify)" },
];

const qualificationRoleMap = {
  "BCom Accounting": ["Accountant", "Financial Manager", "CFO", "Finance Director", "Auditor"],
  "CA(SA)": ["CFO", "Financial Director", "Audit Partner", "Finance Manager", "Accountant"],
  "MBA": ["CEO", "Managing Director", "General Manager", "Strategy Manager", "Business Development"],
  "BSc Engineering": ["Engineer", "Project Manager", "Technical Director", "Operations Manager"],
  "LLB": ["Legal Advisor", "Company Secretary", "Compliance Officer", "Legal Manager"],
  "BCom Marketing": ["Marketing Manager", "Brand Manager", "Sales Manager", "Marketing Director"],
  "BSc Computer Science": ["IT Manager", "CTO", "Software Developer", "Systems Analyst"],
  "Human Resources": ["HR Manager", "HR Director", "Talent Manager", "Recruitment Manager"],
  "Supply Chain Management": ["Logistics Manager", "Supply Chain Manager", "Procurement Manager", "Operations Manager"],
  "Project Management": ["Project Manager", "Program Manager", "PMO Manager", "Operations Manager"],
  "Other": []
};

const qualificationOptions = Object.keys(qualificationRoleMap);

const leadershipOptions = {
  ownerLed: [
    { value: "founder_led", label: "Founder-led" },
    { value: "founder_plus_management", label: "Founder + management team" },
    { value: "professionally_managed", label: "Professionally managed (owner not active)" },
  ],
  primaryMotivation: [
    { value: "secure_income", label: "Secure income for myself and my family" },
    { value: "stable_long_term", label: "Build a stable long-term company" },
    { value: "scale_nationally", label: "Build an organisation that can scale nationally/internationally" },
    { value: "build_to_sell", label: "Build a valuable company to sell in future" },
    { value: "procurement_contracts", label: "Access procurement or contract opportunities" },
  ],
  growthAmbition: [
    { value: "maintain_current", label: "Maintain current scale" },
    { value: "moderate_growth", label: "Moderate growth" },
    { value: "significant_expansion", label: "Significant expansion" },
    { value: "build_to_sell_investors", label: "Build to sell or attract investors" },
  ],
  founderFullTime: [
    { value: "yes_full_time", label: "Yes, full-time" },
    { value: "yes_multiple_businesses", label: "Yes, but also runs other SMEs/NGOs" },
    { value: "no_not_daily", label: "No, founder is not involved in daily operations" },
  ],
  opennessToAdvice: [
    { value: "very_open", label: "Very open – actively seek expert advice" },
    { value: "open_evaluate", label: "Open but evaluate carefully" },
    { value: "sometimes_open", label: "Sometimes open" },
    { value: "prefer_own", label: "Prefer own approach" },
  ],
  decisionGovernance: [
    { value: "founder_all", label: "Founder makes all decisions" },
    { value: "founder_with_team", label: "Founder with management team" },
    { value: "management_founder_oversight", label: "Management team with founder oversight" },
    { value: "board_led", label: "Board-led governance" },
  ],
};

const DEFAULT_SHAREHOLDER = {
  name: "", country: "", shareholding: "", issuedShares: "", race: "",
  gender: "", isYouth: false, isDisabled: false, isAlsoDirector: false, directorId: null,
  idDocument: null, linkedin: "", doa: "", activeInterestsCount: 0, previousInterestsCount: 0,
};

const DEFAULT_INTEREST = {
  companyName: "", registrationNo: "", businessStatus: "", assignedTo: ""
};

const DEFAULT_DIRECTOR = {
  name: "", roles: [], customRole: "", nationality: "", linkedin: "",
  execType: "", race: "", gender: "", isYouth: false, isDisabled: false,
  linkedShareholderId: null, cv: null, committeeMembership: [], customCommittee: "",
  doa: "", activeInterestsCount: 0, previousInterestsCount: 0,
};

const DEFAULT_EXECUTIVE = {
  name: "", position: "", customPosition: "", department: "", nationality: "",
  linkedin: "", race: "", gender: "", isYouth: false, isDisabled: false, cv: null,
  doa: "", activeInterestsCount: 0, previousInterestsCount: 0,
};

const DEFAULT_BUSINESS_LEADERSHIP = {
  ownerLed: "",
  primaryMotivation: "",
  growthAmbition: "",
  founderFullTime: "",
  opennessToAdvice: "",
  decisionGovernance: "",
};

// Role Multi-Select with fixed positioning
const RoleMultiSelect = ({ selected = [], onChange, onCustomChange, customValue = "", options = directorRoleOptions }) => {
  const [isOpen, setIsOpen] = useState(false);
  const safeSelected = Array.isArray(selected) ? selected : [];
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleOption = (value) => {
    const newSelected = safeSelected.includes(value)
      ? safeSelected.filter((item) => item !== value)
      : [...safeSelected, value];
    onChange(newSelected);
  };

  return (
    <div ref={dropdownRef} style={{ position: 'relative', zIndex: isOpen ? 100 : 1 }}>
      <div
        onClick={() => setIsOpen(!isOpen)}
        style={{
          border: '1px solid #d6c4a8',
          borderRadius: '4px',
          padding: '4px 8px',
          cursor: 'pointer',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          minHeight: '32px',
          backgroundColor: 'white',
          fontSize: '12px',
        }}
      >
        {safeSelected.length > 0 ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px', flex: 1, overflow: 'hidden' }}>
            {safeSelected.slice(0, 3).map((val) => (
              <span key={val} style={{ backgroundColor: '#f0e8d8', padding: '1px 6px', borderRadius: '10px', fontSize: '10px', whiteSpace: 'nowrap' }}>
                {val === "Other" ? (customValue || "Other") : val}
              </span>
            ))}
            {safeSelected.length > 3 && <span style={{ fontSize: '10px', color: '#8B4513' }}>+{safeSelected.length - 3} more</span>}
          </div>
        ) : (
          <span style={{ color: '#999', fontSize: '12px' }}>Select roles</span>
        )}
        <span style={{ fontSize: '10px', marginLeft: '4px' }}>{isOpen ? '▲' : '▼'}</span>
      </div>
      {isOpen && (
        <div style={{
          position: 'fixed',
          top: dropdownRef.current?.getBoundingClientRect().bottom + 4 || 'auto',
          left: dropdownRef.current?.getBoundingClientRect().left || 'auto',
          width: dropdownRef.current?.offsetWidth || 250,
          backgroundColor: 'white',
          border: '1px solid #d6c4a8',
          borderRadius: '4px',
          zIndex: 9999,
          maxHeight: '250px',
          overflow: 'auto',
          boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
        }}>
          <div style={{ padding: '4px' }}>
            {(options || directorRoleOptions).map((role) => (
              <div
                key={role}
                onClick={() => toggleOption(role)}
                style={{
                  padding: '6px 8px', cursor: 'pointer', fontSize: '12px',
                  backgroundColor: safeSelected.includes(role) ? '#fdf6ed' : 'white',
                  display: 'flex', alignItems: 'center', gap: '6px',
                  borderBottom: '1px solid #f5f0e8',
                }}
              >
                <input type="checkbox" checked={safeSelected.includes(role)} onChange={() => { }} style={{ cursor: 'pointer' }} />
                <span>{role}</span>
              </div>
            ))}
          </div>
          {safeSelected.includes("Other") && (
            <div style={{ padding: '6px 8px', borderTop: '1px solid #d6c4a8' }}>
              <input
                type="text"
                placeholder="Specify role"
                value={customValue}
                onChange={(e) => onCustomChange(e.target.value)}
                style={{ width: '100%', padding: '6px 8px', border: '1px solid #d6c4a8', borderRadius: '4px', fontSize: '12px' }}
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const CommitteeMultiSelect = ({ selected = [], onChange, onCustomChange, customValue = "" }) => {
  const [isOpen, setIsOpen] = useState(false);
  const safeSelected = Array.isArray(selected) ? selected : [];
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleOption = (value) => {
    const newSelected = safeSelected.includes(value)
      ? safeSelected.filter((item) => item !== value)
      : [...safeSelected, value];
    onChange(newSelected);
  };

  return (
    <div ref={dropdownRef} style={{ position: 'relative', zIndex: isOpen ? 100 : 1 }}>
      <div
        onClick={() => setIsOpen(!isOpen)}
        style={{
          border: '1px solid #d6c4a8',
          borderRadius: '4px',
          padding: '4px 8px',
          cursor: 'pointer',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          minHeight: '32px',
          backgroundColor: 'white',
          fontSize: '12px',
        }}
      >
        {safeSelected.length > 0 ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px', flex: 1, overflow: 'hidden' }}>
            {safeSelected.slice(0, 3).map((val) => (
              <span key={val} style={{ backgroundColor: '#f0e8d8', padding: '1px 6px', borderRadius: '10px', fontSize: '10px', whiteSpace: 'nowrap' }}>
                {val === "Other" ? (customValue || "Other") : committeeMembershipOptions.find(o => o.value === val)?.label || val}
              </span>
            ))}
            {safeSelected.length > 3 && <span style={{ fontSize: '10px', color: '#8B4513' }}>+{safeSelected.length - 3} more</span>}
          </div>
        ) : (
          <span style={{ color: '#999', fontSize: '12px' }}>Select committees</span>
        )}
        <span style={{ fontSize: '10px', marginLeft: '4px' }}>{isOpen ? '▲' : '▼'}</span>
      </div>
      {isOpen && (
        <div style={{
          position: 'fixed',
          top: dropdownRef.current?.getBoundingClientRect().bottom + 4 || 'auto',
          left: dropdownRef.current?.getBoundingClientRect().left || 'auto',
          width: dropdownRef.current?.offsetWidth || 250,
          backgroundColor: 'white',
          border: '1px solid #d6c4a8',
          borderRadius: '4px',
          zIndex: 9999,
          maxHeight: '300px',
          overflow: 'auto',
          boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
        }}>
          <div style={{ padding: '4px' }}>
            {committeeMembershipOptions.map((option) => (
              <div
                key={option.value}
                onClick={() => toggleOption(option.value)}
                style={{
                  padding: '6px 8px', cursor: 'pointer', fontSize: '12px',
                  backgroundColor: safeSelected.includes(option.value) ? '#fdf6ed' : 'white',
                  display: 'flex', alignItems: 'center', gap: '6px',
                  borderBottom: '1px solid #f5f0e8',
                }}
              >
                <input type="checkbox" checked={safeSelected.includes(option.value)} onChange={() => { }} style={{ cursor: 'pointer' }} />
                <span>{option.label}</span>
              </div>
            ))}
          </div>
          {safeSelected.includes("Other") && (
            <div style={{ padding: '6px 8px', borderTop: '1px solid #d6c4a8' }}>
              <input
                type="text"
                placeholder="Specify committee"
                value={customValue}
                onChange={(e) => onCustomChange(e.target.value)}
                style={{ width: '100%', padding: '6px 8px', border: '1px solid #d6c4a8', borderRadius: '4px', fontSize: '12px' }}
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const sharedDirectorFields = {
  name: "name",
  country: "nationality",
  linkedin: "linkedin",
  race: "race",
  gender: "gender",
  isYouth: "isYouth",
  isDisabled: "isDisabled",
  // Register details are the same person's, so they follow a linked director too (14 Dec 2026).
  idNumber: "idNumber",
  address: "address",
};

function reindexLink(link, removedIndex) {
  if (link === null || link === removedIndex) return null;
  return link > removedIndex ? link - 1 : link;
}

function normalizeOwnership(data) {
  const shareholders = (data.shareholders || []).map((row) => ({
    ...DEFAULT_SHAREHOLDER, ...row, directorId: null, isAlsoDirector: false,
  }));
  const directors = (data.directors || data.governingBody || []).map((row) => ({
    ...DEFAULT_DIRECTOR, ...row, linkedShareholderId: null,
  }));
  const originalDirectors = data.directors || data.governingBody || [];
  const originalShareholders = data.shareholders || [];

  const nameKey = (name) => (name || "").trim().toLowerCase();
  const link = (shareholderIndex, directorIndex) => {
    directors[directorIndex].linkedShareholderId = shareholderIndex;
    shareholders[shareholderIndex].directorId = directorIndex;
    shareholders[shareholderIndex].isAlsoDirector = true;
  };

  originalShareholders.forEach((shareholder, shareholderIndex) => {
    if (!shareholder.isAlsoDirector) return;
    const directorIndex = shareholder.directorId;
    const director = originalDirectors[directorIndex];
    if (!Number.isInteger(directorIndex) || !director || directors[directorIndex].linkedShareholderId !== null) return;
    const namesMatch = nameKey(shareholder.name) === nameKey(director.name);
    const reverseLink = director.linkedShareholderId;
    if (namesMatch && (reverseLink === shareholderIndex || reverseLink === undefined)) {
      link(shareholderIndex, directorIndex);
    }
  });

  // Older deletions could leave stale indexes. Repair only unambiguous matches.
  originalShareholders.forEach((shareholder, shareholderIndex) => {
    if (!shareholder.isAlsoDirector || shareholders[shareholderIndex].isAlsoDirector) return;
    const name = nameKey(shareholder.name);
    if (!name || originalShareholders.filter((row) => nameKey(row.name) === name).length !== 1) return;
    const matches = directors.filter((row) => nameKey(row.name) === name);
    if (matches.length !== 1 || matches[0].linkedShareholderId !== null) return;
    link(shareholderIndex, directors.indexOf(matches[0]));
  });

  return {
    ...data,
    shareholders,
    directors,
    founders: data.founders || [],
    executives: data.executives || [],
    businessLeadership: data.businessLeadership || DEFAULT_BUSINESS_LEADERSHIP,
  };
}

export default function OwnershipManagement({ data = { shareholders: [], directors: [], executives: [] }, updateData, isNGO: isNGOProp, allFormData }) {
  const isNGO = typeof isNGOProp === "boolean" ? isNGOProp : checkIsNGO(allFormData || {}, auth.currentUser);
  const legalStructure = allFormData?.entityOverview?.legalStructure || "";
  const formData = normalizeOwnership(data);
  // NGOs say what their governing body is; not every NGO has a board (NGO mode, 22 Dec 2026).
  const bodyType = isNGO ? governingBodyFor(formData.governingBodyType, legalStructure) : null;
  const governingBodyTitle = isNGO ? bodyType.title : "Directors Table";
  const governingMemberLabel = isNGO ? bodyType.member : "Director";
  const [uploadingCVs, setUploadingCVs] = useState({ director: {}, executive: {} });
  const [isUploadOverlayVisible, setIsUploadOverlayVisible] = useState(false);
  const functions = getFunctions();
  const boardSync = useRef(Promise.resolve());

  const updateFormData = (newData) => {
    updateData(newData);
    if (newData.directors !== formData.directors) {
      boardSync.current = boardSync.current.then(() => syncToGrowthSuite(newData.directors));
    }
  };

  const syncToGrowthSuite = async (directors) => {
    try {
      const userId = await getProfileOwnerId();
      if (!userId) return;
      const boardMembers = directors.map(director => ({
        name: director.name || "",
        roles: director.roles || [],
        nationality: director.nationality || "",
        execType: director.execType || "",
        race: director.race || "",
        gender: director.gender || "",
        isYouth: Boolean(director.isYouth),
        isDisabled: Boolean(director.isDisabled),
        committeeMembership: director.committeeMembership || [],
        doa: director.doa || "",
      }));
      const growthSuiteRef = doc(db, "growthSuite", userId);
      await setDoc(growthSuiteRef, { boardOfDirectors: boardMembers, lastUpdated: new Date().toISOString() }, { merge: true });
    } catch (error) {
      console.error("Error syncing to Growth Suite:", error);
    }
  };

  // CV upload handlers
  const deleteExecutiveCV = async (executive) => {
    if (!executive?.cv?.path) return;
    try {
      setIsUploadOverlayVisible(true);
      const userId = await getProfileOwnerId();
      await deleteDocumentWithSync(storage, executive.cv.path, userId, 'executive', executive.name, 'Executive');
    } catch (error) {
      console.error("Error deleting CV:", error);
    } finally {
      setIsUploadOverlayVisible(false);
    }
  };

  const handleDirectorCVUpload = async (index, file) => {
    try {
      setIsUploadOverlayVisible(true);
      const director = formData.directors[index];
      const userId = await getProfileOwnerId();
      if (!userId) throw new Error("Profile not found.");
      const storagePath = `cv_documents/${userId}/directors/${director.name}_${Date.now()}_${file.name}`;
      const uploaded = await uploadDocumentWithSync(
        storage,
        file,
        userId,
        'director',
        director.name,
        'Board Member',
        storagePath
      );
      const newDirectors = [...formData.directors];
      newDirectors[index].cv = { name: file.name, url: uploaded.url, path: storagePath };
      updateFormData({ ...formData, directors: newDirectors });
    } catch (error) {
      console.error("Director CV upload failed:", error);
    } finally {
      setIsUploadOverlayVisible(false);
    }
  };

  const handleExecutiveCVUpload = async (index, file) => {
    try {
      setIsUploadOverlayVisible(true);
      const executive = formData.executives[index];
      const userId = await getProfileOwnerId();
      if (!userId) throw new Error("Profile not found.");
      const storagePath = `cv_documents/${userId}/executives/${executive.name}_${Date.now()}_${file.name}`;
      const uploaded = await uploadDocumentWithSync(
        storage,
        file,
        userId,
        'executive',
        executive.name,
        'Executive',
        storagePath
      );
      const newExecutives = [...formData.executives];
      newExecutives[index].cv = { name: file.name, url: uploaded.url, path: storagePath };
      updateFormData({ ...formData, executives: newExecutives });
    } catch (error) {
      console.error("Executive CV upload failed:", error);
    } finally {
      setIsUploadOverlayVisible(false);
    }
  };

  const addShareholder = () => updateFormData({ ...formData, shareholders: [...formData.shareholders, { ...DEFAULT_SHAREHOLDER }] });

  const updateShareholder = (index, field, value) => {
    const shareholders = [...formData.shareholders];
    const shareholder = shareholders[index];
    if (field === "isAlsoDirector") {
      if (value && shareholder.directorId === null) {
        const director = { ...DEFAULT_DIRECTOR, linkedShareholderId: index };
        Object.entries(sharedDirectorFields).forEach(([source, target]) => {
          director[target] = shareholder[source] ?? DEFAULT_DIRECTOR[target];
        });
        shareholders[index] = { ...shareholder, isAlsoDirector: true, directorId: formData.directors.length };
        updateFormData({ ...formData, shareholders, directors: [...formData.directors, director] });
      } else if (!value && shareholder.directorId !== null) {
        removeDirector(shareholder.directorId);
      }
      return;
    }

    shareholders[index] = { ...shareholder, [field]: value };
    const directorField = sharedDirectorFields[field];
    if (shareholder.directorId !== null && directorField) {
      const directors = [...formData.directors];
      directors[shareholder.directorId] = { ...directors[shareholder.directorId], [directorField]: value };
      updateFormData({ ...formData, shareholders, directors });
      return;
    }
    updateFormData({ ...formData, shareholders });
  };

  const removeShareholder = (index) => {
    const directors = formData.directors.map((director) => ({
      ...director,
      linkedShareholderId: reindexLink(director.linkedShareholderId, index),
    }));
    updateFormData({ ...formData, directors, shareholders: formData.shareholders.filter((_, i) => i !== index) });
  };

  // Founders (NGOs)
  const addFounder = () => updateFormData({ ...formData, founders: [...(formData.founders || []), { ...DEFAULT_FOUNDER }] });
  const updateFounder = (index, field, value) => {
    const newFounders = [...(formData.founders || [])];
    newFounders[index] = { ...newFounders[index], [field]: value };
    updateFormData({ ...formData, founders: newFounders });
  };
  const removeFounder = (index) => {
    const newFounders = (formData.founders || []).filter((_, i) => i !== index);
    updateFormData({ ...formData, founders: newFounders });
  };

  const addDirector = () => updateFormData({ ...formData, directors: [...formData.directors, DEFAULT_DIRECTOR] });

  const updateDirector = (index, field, value) => {
    const directors = [...formData.directors];
    directors[index] = { ...directors[index], [field]: value };
    if (field === "roles" && !value.includes("Other")) directors[index].customRole = "";
    updateFormData({ ...formData, directors });
  };

  const removeDirector = (index) => {
    const shareholders = formData.shareholders.map((shareholder) => {
      const directorId = reindexLink(shareholder.directorId, index);
      return { ...shareholder, directorId, isAlsoDirector: directorId !== null };
    });
    updateFormData({ ...formData, shareholders, directors: formData.directors.filter((_, i) => i !== index) });
  };

  const addExecutive = () => updateFormData({ ...formData, executives: [...(formData.executives || []), DEFAULT_EXECUTIVE] });

  const updateExecutive = (index, field, value) => {
    const newExecutives = [...(formData.executives || [])];
    newExecutives[index] = { ...newExecutives[index], [field]: value };
    if (field === "position" && value !== "Other") newExecutives[index].customPosition = "";
    updateFormData({ ...formData, executives: newExecutives });
  };

  const removeExecutive = (index) => {
    const executive = formData.executives[index];
    deleteExecutiveCV(executive);
    updateFormData({ ...formData, executives: (formData.executives || []).filter((_, i) => i !== index) });
  };

  const updateBusinessLeadership = (field, value) => {
    const updated = { ...formData, businessLeadership: { ...(formData.businessLeadership || DEFAULT_BUSINESS_LEADERSHIP), [field]: value } };
    updateFormData(updated);
  };

  const bl = formData.businessLeadership || DEFAULT_BUSINESS_LEADERSHIP;

  const leadershipQuestions = [
    { field: "ownerLed", question: "Is the business owner-led?", options: leadershipOptions.ownerLed },
    { field: "primaryMotivation", question: "Primary motivation for building this business", options: leadershipOptions.primaryMotivation },
    { field: "growthAmbition", question: "Growth ambition (next 5 years)", options: leadershipOptions.growthAmbition },
    { field: "founderFullTime", question: "Is the founder working in the organisation full-time?", options: leadershipOptions.founderFullTime },
    { field: "opennessToAdvice", question: "Openness to external advice", options: leadershipOptions.opennessToAdvice },
    { field: "decisionGovernance", question: "Decision governance and approval", options: leadershipOptions.decisionGovernance },
  ];

  const ngoLeadershipQuestions = [
    { field: "ownerLed", question: "Who leads day-to-day operations?", options: [
      { value: "founder_led", label: "Founder / Co-founder" },
      { value: "appointed_ceo", label: "Appointed Executive Director / CEO" },
      { value: "management_team", label: "Appointed Management Team" },
      { value: "volunteer_led", label: "Volunteer Leadership Committee" },
      { value: "other", label: "Other" },
    ]},
    { field: "primaryMotivation", question: "Is the organisation founder-led or led by appointed management?", options: [
      { value: "founder_led", label: "Founder-led with board oversight" },
      { value: "founder_plus_management", label: "Founder + appointed management team" },
      { value: "professionally_managed", label: "Professionally appointed management" },
      { value: "board_led", label: "Board / Committee-led governance" },
    ]},
    { field: "founderFullTime", question: "Is the lead executive full-time, part-time or voluntary?", options: [
      { value: "full_time_paid", label: "Full-time paid executive" },
      { value: "part_time_paid", label: "Part-time paid executive" },
      { value: "full_time_volunteer", label: "Full-time volunteer" },
      { value: "part_time_volunteer", label: "Part-time volunteer" },
      { value: "stipend_based", label: "Stipend / Honorarium basis" },
    ]},
    { field: "growthAmbition", question: "What is the organisation's ambition over the next three years?", options: [
      { value: "deepen_impact", label: "Deepen impact in current communities" },
      { value: "expand_geography", label: "Scale programmes to new geographic areas" },
      { value: "expand_beneficiaries", label: "Expand target beneficiary cohorts" },
      { value: "partner_replication", label: "Replicate model through delivery partners" },
      { value: "financial_resilience", label: "Strengthen operating reserves & diversify income" },
      { value: "steady_state", label: "Maintain steady quality delivery" },
    ]},
    { field: "opennessToAdvice", question: "How does leadership obtain external advice?", options: [
      { value: "advisory_board", label: "Active Advisory Board / Council" },
      { value: "donor_mentors", label: "Donor / Funder technical mentors" },
      { value: "pro_bono_consultants", label: "External consultants / Pro-bono advisors" },
      { value: "peer_networks", label: "Peer NGO networks & industry bodies" },
      { value: "informal_advice", label: "Informal mentors as needed" },
    ]},
    { field: "decisionGovernance", question: "How are major decisions approved?", options: [
      { value: "board_approval", label: "Governing Body / Board formal approval" },
      { value: "exec_board_consensus", label: "Executive Director & Board Chairperson" },
      { value: "committee_consensus", label: "Management Committee consensus" },
      { value: "director_discretion", label: "Executive Director operational discretion" },
    ]},
  ];

  const activeLeadershipQuestions = isNGO ? ngoLeadershipQuestions : leadershipQuestions;

  // Styles
  const thStyle = {
    padding: '10px 12px',
    textAlign: 'left',
    color: '#ffffff',
    fontWeight: '600',
    fontSize: '11px',
    borderBottom: '2px solid #3d2b1f',
    backgroundColor: '#5c3a1e',
    whiteSpace: 'nowrap'
  };



  return (
    <div>
      <h2 className="text-2xl font-bold text-brown-800 mb-6">{isNGO ? "Leadership & Governance" : "Ownership & Management"}</h2>

      {isNGO && (
        <div style={{ background: "#F6F5F2", border: "1px solid #E4E4E4", borderRadius: 8, padding: "14px 16px", marginBottom: 20, maxWidth: 560 }}>
          <label htmlFor="governingBodyType" style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#372C27", marginBottom: 6 }}>
            Who governs the organisation?
          </label>
          <select id="governingBodyType" value={formData.governingBodyType || bodyType.value || ""}
            onChange={(e) => updateFormData({ ...formData, governingBodyType: e.target.value })}
            className="w-full px-3 py-2 border border-brown-300 rounded-md text-sm bg-white">
            <option value="">Select</option>
            {GOVERNING_BODY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          <span style={{ display: "block", fontSize: 12.5, color: "#6B6B6B", marginTop: 6 }}>
            {bodyType.value === "none"
              ? "That's fine for a new organisation. Funders usually ask for one, so add members when you appoint them."
              : formData.governingBodyType ? "Add its members below." : bodyType.value ? "Suggested from your legal structure. Change it if it's different." : "NGOs are governed by trustees, a board or a committee. No shareholders."}
          </span>
        </div>
      )}

      <OwnershipRecords
        formData={formData}
        isNGO={isNGO}
        governingBodyTitle={governingBodyTitle}
        governingMemberLabel={governingMemberLabel}
        update={{ shareholders: updateShareholder, directors: updateDirector, executives: updateExecutive }}
        add={{ shareholders: addShareholder, directors: addDirector, executives: addExecutive }}
      />
      <h3 className="text-lg font-semibold text-brown-700" style={{ marginTop: 8 }}>All details</h3>
      <p style={{ fontSize: 13.5, color: "#6B6B6B", margin: "-6px 0 16px" }}>Roles, demographics, LinkedIn and CVs for everyone above.</p>

      {!isNGO ? (
        <div className="mb-8">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-brown-700">Shareholder Table</h3>
            <button
              type="button"
              onClick={addShareholder}
              className="flex items-center px-3 py-1 bg-brown-100 text-brown-700 rounded-md hover:bg-brown-200"
            >
              <Plus className="w-4 h-4 mr-1" /> Add Shareholder
            </button>
          </div>

          {/* Share totals positioned directly above the shareholder table */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '20px', marginBottom: '16px' }}>
            <FormField label="Total Authorised Shares" required>
              <input
                type="number"
                name="totalAuthorisedShares"
                value={formData.totalAuthorisedShares || formData.totalShares || ""}
                onChange={(e) => updateFormData({ ...formData, totalAuthorisedShares: e.target.value })}
                className="w-full px-3 py-2 border border-brown-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brown-500"
                required
              />
            </FormField>
            <FormField label="Total Issued Shares" required>
              <input
                type="number"
                name="totalIssuedShares"
                value={formData.totalIssuedShares || ""}
                onChange={(e) => updateFormData({ ...formData, totalIssuedShares: e.target.value })}
                className="w-full px-3 py-2 border border-brown-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brown-500"
                required
              />
            </FormField>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full bg-white border border-brown-200 rounded-lg">
              <thead>
                <tr>
                  <th style={thStyle}>Name</th>
                  <th style={thStyle}>Country</th>
                  <th style={thStyle}>% Shareholding</th>
                  <th style={thStyle}>Issued Shares</th>
                  <th style={thStyle}>Race</th>
                  <th style={thStyle}>Gender</th>
                  <th style={thStyle}>DOA</th>
                  <th style={thStyle}>LinkedIn</th>
                  <th style={thStyle}>Youth?</th>
                  <th style={thStyle}>Disabled?</th>
                  <th style={thStyle}>Also Director?</th>
                  <th style={thStyle}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {formData.shareholders?.map((shareholder, index) => (
                  <tr key={index} className={index % 2 === 0 ? "bg-white" : "bg-brown-50/30"}>
                    <td className="px-3 py-2 border-b"><input type="text" value={shareholder.name || ""} onChange={(e) => updateShareholder(index, "name", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500" /></td>
                    <td className="px-3 py-2 border-b"><select value={shareholder.country || ""} onChange={(e) => updateShareholder(index, "country", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500"><option value="">Select</option>{africanCountries.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></td>
                    <td className="px-3 py-2 border-b"><input type="number" value={shareholder.shareholding || ""} onChange={(e) => updateShareholder(index, "shareholding", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500" min="0" max="100" step="0.01" style={{ width: '70px' }} /></td>
                    <td className="px-3 py-2 border-b"><input type="number" value={shareholder.issuedShares || ""} onChange={(e) => updateShareholder(index, "issuedShares", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500" min="0" style={{ width: '70px' }} /></td>
                    <td className="px-3 py-2 border-b"><select value={shareholder.race || ""} onChange={(e) => updateShareholder(index, "race", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500"><option value="">Select</option>{raceOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></td>
                    <td className="px-3 py-2 border-b"><select value={shareholder.gender || ""} onChange={(e) => updateShareholder(index, "gender", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500"><option value="">Select</option>{genderOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></td>
                    <td className="px-3 py-2 border-b"><input type="date" value={shareholder.doa || ""} onChange={(e) => updateShareholder(index, "doa", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500" style={{ width: '110px' }} /></td>
                    <td className="px-3 py-2 border-b"><input type="text" value={shareholder.linkedin || ""} onChange={(e) => updateShareholder(index, "linkedin", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500" placeholder="URL" style={{ width: '120px' }} /></td>
                    <td className="px-3 py-2 border-b text-center"><input type="checkbox" checked={shareholder.isYouth || false} onChange={(e) => updateShareholder(index, "isYouth", e.target.checked)} className="h-4 w-4 text-brown-600 focus:ring-brown-500 border-brown-300 rounded" /></td>
                    <td className="px-3 py-2 border-b text-center"><input type="checkbox" checked={shareholder.isDisabled || false} onChange={(e) => updateShareholder(index, "isDisabled", e.target.checked)} className="h-4 w-4 text-brown-600 focus:ring-brown-500 border-brown-300 rounded" /></td>
                    <td className="px-3 py-2 border-b text-center"><div className="flex flex-col items-center"><input type="checkbox" checked={shareholder.isAlsoDirector || false} onChange={(e) => updateShareholder(index, "isAlsoDirector", e.target.checked)} className="h-4 w-4 text-brown-600 focus:ring-brown-500 border-brown-300 rounded" />{shareholder.isAlsoDirector && <span className="text-xs text-green-600 mt-1">✓ Linked</span>}</div></td>
                    <td className="px-3 py-2 border-b"><button type="button" onClick={() => removeShareholder(index)} className="text-red-500 hover:text-red-700" aria-label={`Remove ${shareholder.name || "shareholder"}`} disabled={isUploadOverlayVisible}><Trash2 className="w-4 h-4" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* NGO Mode: Founders / Founding Members */
        <div className="mb-8">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="text-lg font-semibold text-brown-700">Founders / Founding Members</h3>
              <p className="text-xs text-brown-500 mt-1">Optional record of founders who established the organisation (does not imply equity ownership or current control).</p>
            </div>
            <button type="button" onClick={addFounder} className="flex items-center px-3 py-1 bg-brown-100 text-brown-700 rounded-md hover:bg-brown-200">
              <Plus className="w-4 h-4 mr-1" /> Add Founder
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full bg-white border border-brown-200 rounded-lg">
              <thead>
                <tr>
                  <th style={thStyle}>Full Name</th>
                  <th style={thStyle}>Nationality / Country</th>
                  <th style={thStyle}>Founding Year</th>
                  <th style={thStyle}>Current Role in Organisation</th>
                  <th style={thStyle}>LinkedIn</th>
                  <th style={thStyle}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(formData.founders || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-xs text-gray-400 bg-white">
                      No founders recorded yet. Click "Add Founder" if you wish to document the original founders.
                    </td>
                  </tr>
                ) : (
                  (formData.founders || []).map((founder, index) => (
                    <tr key={index} className={index % 2 === 0 ? "bg-white" : "bg-brown-50/30"}>
                      <td className="px-3 py-2 border-b">
                        <input
                          type="text"
                          value={founder.name || ""}
                          onChange={(e) => updateFounder(index, "name", e.target.value)}
                          placeholder="Founder Name"
                          className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500"
                        />
                      </td>
                      <td className="px-3 py-2 border-b">
                        <select
                          value={founder.nationality || ""}
                          onChange={(e) => updateFounder(index, "nationality", e.target.value)}
                          className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500"
                        >
                          <option value="">Select</option>
                          {africanCountries.map((opt) => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2 border-b">
                        <input
                          type="number"
                          value={founder.foundingYear || ""}
                          onChange={(e) => updateFounder(index, "foundingYear", e.target.value)}
                          placeholder="YYYY"
                          min="1900"
                          max="2099"
                          className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500"
                          style={{ width: "90px" }}
                        />
                      </td>
                      <td className="px-3 py-2 border-b">
                        <select
                          value={founder.currentRole || ""}
                          onChange={(e) => updateFounder(index, "currentRole", e.target.value)}
                          className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500"
                        >
                          {founderRoleOptions.map((role) => (
                            <option key={role} value={role}>{role}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2 border-b">
                        <input
                          type="text"
                          value={founder.linkedin || ""}
                          onChange={(e) => updateFounder(index, "linkedin", e.target.value)}
                          placeholder="LinkedIn URL"
                          className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500"
                        />
                      </td>
                      <td className="px-3 py-2 border-b text-center">
                        <button type="button" onClick={() => removeFounder(index)} className="text-red-500 hover:text-red-700">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── Business / Organisational Leadership – Profile Assessment ─── */}
      <div className="mb-8">
        <div className="mb-4">
          <h3 className="text-lg font-semibold text-brown-700">
            {isNGO ? "Organisational Leadership – Profile Assessment" : "Business Leadership – Profile Assessment"}
          </h3>
          <p className="text-xs text-brown-500 mt-1">
            {isNGO
              ? "Help us understand how the non-profit organisation is led, governed, and guided."
              : "Help us understand how the organisation is led and where it is headed."}
          </p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
          {activeLeadershipQuestions.map((item) => (
            <div key={item.field} style={{ padding: '16px', backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #d6c4a8' }}>
              <label className="block text-sm font-semibold text-brown-700 mb-2" style={{ fontSize: '12px' }}>{item.question}</label>
              <select value={bl[item.field] || ""} onChange={(e) => updateBusinessLeadership(item.field, e.target.value)} className="w-full px-3 py-2 border border-brown-300 rounded-md text-xs text-brown-800 focus:outline-none focus:ring-2 focus:ring-brown-500 bg-white">
                <option value="">— Select —</option>
                {item.options.map((opt) => (<option key={opt.value} value={opt.value}>{opt.label}</option>))}
              </select>
            </div>
          ))}
        </div>
      </div>

      {/* Governing Body / Directors Table */}
      <div className="mb-8">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-lg font-semibold text-brown-700">{governingBodyTitle}</h3>
            <p className="text-xs text-brown-500 mt-1">
              {isNGO
                ? "Board members, trustees, and governing committee members who provide oversight and fiduciary governance."
                : 'Directors automatically sync to Growth Suite "Board of Directors"'}
            </p>
          </div>
          <button type="button" onClick={addDirector} className="flex items-center px-3 py-1 bg-brown-100 text-brown-700 rounded-md hover:bg-brown-200">
            <Plus className="w-4 h-4 mr-1" /> Add {isNGO ? `a ${governingMemberLabel.toLowerCase()}` : governingMemberLabel}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full bg-white border border-brown-200 rounded-lg">
            <thead>
              <tr>
                <th style={thStyle}>Name</th>
                <th style={thStyle}>Roles</th>
                <th style={thStyle}>Nationality</th>
                <th style={thStyle}>Appointment Date</th>
                {isNGO && <th style={thStyle}>Term End</th>}
                <th style={thStyle}>Committee Membership</th>
                <th style={thStyle}>Exec/Non-Exec</th>
                {isNGO && <th style={thStyle}>Office Bearer / Chair</th>}
                <th style={thStyle}>Race</th>
                <th style={thStyle}>Gender</th>
                <th style={thStyle}>LinkedIn & CV</th>
                <th style={thStyle}>Youth?</th>
                <th style={thStyle}>Disabled?</th>
                <th style={thStyle}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {formData.directors?.map((director, index) => (
                <tr key={index} className={`${index % 2 === 0 ? "bg-white" : "bg-brown-50/30"} ${director.linkedShareholderId !== null ? "border-l-4 border-l-blue-400" : ""}`}>
                  <td className="px-3 py-2 border-b"><div className="flex items-center space-x-2"><input type="text" value={director.name || ""} onChange={(e) => updateDirector(index, "name", e.target.value)} className="flex-1 px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500" disabled={director.linkedShareholderId !== null && !isNGO} />{director.linkedShareholderId !== null && !isNGO && <span className="text-xs text-blue-600" title="Linked to shareholder">🔗</span>}</div></td>
                  <td className="px-3 py-2 border-b" style={{ minWidth: '170px' }}><RoleMultiSelect selected={director.roles || []} onChange={(val) => updateDirector(index, "roles", val)} onCustomChange={(val) => updateDirector(index, "customRole", val)} customValue={director.customRole || ""} options={isNGO ? ngoDirectorRoleOptions : directorRoleOptions} /></td>
                  <td className="px-3 py-2 border-b"><select value={director.nationality || ""} onChange={(e) => updateDirector(index, "nationality", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500" disabled={director.linkedShareholderId !== null && !isNGO}><option value="">Select</option>{africanCountries.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></td>
                  <td className="px-3 py-2 border-b"><input type="date" value={director.doa || ""} onChange={(e) => updateDirector(index, "doa", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500" style={{ width: '110px' }} /></td>
                  {isNGO && (
                    <td className="px-3 py-2 border-b"><input type="date" value={director.termEndDate || ""} onChange={(e) => updateDirector(index, "termEndDate", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500" style={{ width: '110px' }} /></td>
                  )}
                  <td className="px-3 py-2 border-b" style={{ minWidth: '170px' }}><CommitteeMultiSelect selected={director.committeeMembership || []} onChange={(val) => updateDirector(index, "committeeMembership", val)} onCustomChange={(val) => updateDirector(index, "customCommittee", val)} customValue={director.customCommittee || ""} /></td>
                  <td className="px-3 py-2 border-b"><select value={director.execType || ""} onChange={(e) => updateDirector(index, "execType", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500"><option value="">Select</option>{execOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></td>
                  {isNGO && (
                    <td className="px-3 py-2 border-b text-center">
                      <label className="inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={director.isChairperson || false}
                          onChange={(e) => updateDirector(index, "isChairperson", e.target.checked)}
                          className="h-4 w-4 text-brown-600 focus:ring-brown-500 border-brown-300 rounded"
                        />
                        <span className="ml-1 text-[11px] text-brown-700">{director.isChairperson ? "Chair" : "Member"}</span>
                      </label>
                    </td>
                  )}
                  <td className="px-3 py-2 border-b"><select value={director.race || ""} onChange={(e) => updateDirector(index, "race", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500" disabled={director.linkedShareholderId !== null && !isNGO}><option value="">Select</option>{raceOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></td>
                  <td className="px-3 py-2 border-b"><select value={director.gender || ""} onChange={(e) => updateDirector(index, "gender", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500" disabled={director.linkedShareholderId !== null && !isNGO}><option value="">Select</option>{genderOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></td>
                  <td className="px-3 py-2 border-b"><div className="space-y-2"><input type="text" placeholder="LinkedIn URL" value={director.linkedin || ""} onChange={(e) => updateDirector(index, "linkedin", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500" disabled={director.linkedShareholderId !== null && !isNGO} /><div className="flex items-center space-x-2">{director.cv ? (<><a href={director.cv.url} target="_blank" rel="noopener noreferrer" className={`flex-1 text-brown-600 hover:text-brown-800 text-xs truncate ${uploadingCVs.director[index] ? 'opacity-50' : ''}`} title={`View ${director.cv.name}`}>CV: {director.cv.name}</a></>) : (<span className={`flex-1 text-xs ${uploadingCVs.director[index] ? 'text-brown-400' : 'text-gray-400'}`}>{uploadingCVs.director[index] ? 'Uploading...' : 'No CV'}</span>)}<label className={`cursor-pointer ${uploadingCVs.director[index] ? 'opacity-50 pointer-events-none' : ''}`}><input type="file" accept=".pdf,.doc,.docx" onChange={(e) => { const file = e.target.files[0]; if (file) handleDirectorCVUpload(index, file); }} className="hidden" disabled={uploadingCVs.director[index]} /><span className="text-xs text-brown-600 hover:text-brown-800 underline">{uploadingCVs.director[index] ? '...' : director.cv ? 'Replace' : 'Upload'}</span></label></div></div></td>
                  <td className="px-3 py-2 border-b text-center"><input type="checkbox" checked={director.isYouth || false} onChange={(e) => updateDirector(index, "isYouth", e.target.checked)} className="h-4 w-4 text-brown-600 focus:ring-brown-500 border-brown-300 rounded" disabled={director.linkedShareholderId !== null && !isNGO} /></td>
                  <td className="px-3 py-2 border-b text-center"><input type="checkbox" checked={director.isDisabled || false} onChange={(e) => updateDirector(index, "isDisabled", e.target.checked)} className="h-4 w-4 text-brown-600 focus:ring-brown-500 border-brown-300 rounded" disabled={director.linkedShareholderId !== null && !isNGO} /></td>
                  <td className="px-3 py-2 border-b"><button type="button" onClick={() => removeDirector(index)} className="text-red-500 hover:text-red-700" aria-label={`Remove ${director.name || governingMemberLabel}`} disabled={isUploadOverlayVisible}><Trash2 className="w-4 h-4" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Executive Leadership Table */}
      <div className="mb-8">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-lg font-semibold text-brown-700">
              {isNGO ? "Executive Leadership & Programme Leads" : "Executive Management Table"}
            </h3>
            <p className="text-xs text-brown-500 mt-1">
              {isNGO ? "Operational management team responsible for day-to-day programmes and community delivery." : "Track day-to-day management and operations team"}
            </p>
          </div>
          <button type="button" onClick={addExecutive} className="flex items-center px-3 py-1 bg-brown-100 text-brown-700 rounded-md hover:bg-brown-200"><Plus className="w-4 h-4 mr-1" /> Add Executive</button>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full bg-white border border-brown-200 rounded-lg">
            <thead>
              <tr>
                <th style={thStyle}>Name</th>
                <th style={thStyle}>Position</th>
                <th style={thStyle}>Nationality</th>
                <th style={thStyle}>Appointment Date</th>
                <th style={thStyle}>Race</th>
                <th style={thStyle}>Gender</th>
                <th style={thStyle}>LinkedIn & CV</th>
                <th style={thStyle}>Youth?</th>
                <th style={thStyle}>Disabled?</th>
                <th style={thStyle}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {(formData.executives || []).map((executive, index) => (
                <tr key={index} className={index % 2 === 0 ? "bg-white" : "bg-brown-50/30"}>
                  <td className="px-3 py-2 border-b"><input type="text" value={executive.name || ""} onChange={(e) => updateExecutive(index, "name", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500" placeholder="Full Name" /></td>
                  <td className="px-3 py-2 border-b"><div className="space-y-1"><select value={executive.position || ""} onChange={(e) => updateExecutive(index, "position", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500"><option value="">Select Position</option>{(isNGO ? ngoExecutivePositions : executivePositions).map((pos) => <option key={pos} value={pos}>{pos}</option>)}</select>{executive.position === "Other" && <input type="text" placeholder="Specify" value={executive.customPosition || ""} onChange={(e) => updateExecutive(index, "customPosition", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500" />}</div></td>
                  <td className="px-3 py-2 border-b"><select value={executive.nationality || ""} onChange={(e) => updateExecutive(index, "nationality", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500"><option value="">Select</option>{africanCountries.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></td>
                  <td className="px-3 py-2 border-b"><input type="date" value={executive.doa || ""} onChange={(e) => updateExecutive(index, "doa", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500" style={{ width: '110px' }} /></td>
                  <td className="px-3 py-2 border-b"><select value={executive.race || ""} onChange={(e) => updateExecutive(index, "race", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500"><option value="">Select</option>{raceOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></td>
                  <td className="px-3 py-2 border-b"><select value={executive.gender || ""} onChange={(e) => updateExecutive(index, "gender", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500"><option value="">Select</option>{genderOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></td>
                  <td className="px-3 py-2 border-b"><div className="space-y-2"><input type="text" placeholder="LinkedIn URL" value={executive.linkedin || ""} onChange={(e) => updateExecutive(index, "linkedin", e.target.value)} className="w-full px-2 py-1 border border-brown-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-brown-500" /><div className="flex items-center space-x-2">{executive.cv ? (<><a href={executive.cv.url} target="_blank" rel="noopener noreferrer" className={`flex-1 text-brown-600 hover:text-brown-800 text-xs truncate ${uploadingCVs.executive[index] ? 'opacity-50' : ''}`}>CV: {executive.cv.name}</a></>) : (<span className={`flex-1 text-xs ${uploadingCVs.executive[index] ? 'text-brown-400' : 'text-gray-400'}`}>{uploadingCVs.executive[index] ? 'Uploading...' : 'No CV'}</span>)}<label className={`cursor-pointer ${uploadingCVs.executive[index] ? 'opacity-50 pointer-events-none' : ''}`}><input type="file" accept=".pdf,.doc,.docx" onChange={(e) => { const file = e.target.files[0]; if (file) handleExecutiveCVUpload(index, file); }} className="hidden" disabled={uploadingCVs.executive[index]} /><span className="text-xs text-brown-600 hover:text-brown-800 underline">{uploadingCVs.executive[index] ? '...' : executive.cv ? 'Replace' : 'Upload'}</span></label></div></div></td>
                  <td className="px-3 py-2 border-b text-center"><input type="checkbox" checked={executive.isYouth || false} onChange={(e) => updateExecutive(index, "isYouth", e.target.checked)} className="h-4 w-4 text-brown-600 focus:ring-brown-500 border-brown-300 rounded" /></td>
                  <td className="px-3 py-2 border-b text-center"><input type="checkbox" checked={executive.isDisabled || false} onChange={(e) => updateExecutive(index, "isDisabled", e.target.checked)} className="h-4 w-4 text-brown-600 focus:ring-brown-500 border-brown-300 rounded" /></td>
                  <td className="px-3 py-2 border-b"><button type="button" onClick={() => removeExecutive(index)} className="text-red-500 hover:text-red-700"><Trash2 className="w-4 h-4" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Upload overlay */}
      {isUploadOverlayVisible && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-sm mx-4">
            <div className="flex flex-col items-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brown-600 mb-4"></div>
              <h3 className="text-lg font-semibold text-brown-800 mb-2">Processing CV</h3>
              <p className="text-brown-600 text-center">Uploading and validating your CV with AI...<br /><span className="text-sm text-brown-500">This may take a moment</span></p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
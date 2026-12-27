"use client"

import { useState, useEffect } from "react"
import { auth, db } from '../../firebaseConfig';
import { 
  doc, getDoc, updateDoc, deleteDoc, 
  collection, addDoc, query, where, 
  getDocs, onSnapshot, arrayUnion, arrayRemove, writeBatch, setDoc
} from "firebase/firestore"
import TwoFactorSetup from '../../TwoFactorSetup';
import SmeAccessEditor from "./SmeAccessEditor"
import {
  createDefaultSmeAccessPermissions,
  resolveSmeAccessPermissions,
} from "../../utils/sme-access"

import { updatePassword, deleteUser, onAuthStateChanged, EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth"
import { differenceInDays } from "date-fns"; 
import { useLocation } from "react-router-dom"
import DeleteRolesDialog from "../../components/account/DeleteRolesDialog"
export default function Settings() {
  const { pathname } = useLocation()
  const colors = {
    lightBrown: "#F2F0E6",
    mediumBrown: "#E4E4E4",
    accentBrown: "#BCAE9C",
    primaryBrown: "#9E6E3C",
    darkBrown: "#754A2D",
    textBrown: "#372C27",
    backgroundBrown: "#F6F5F2",
    paleBrown: "#f0e6d9",
  }

  const TEAM_MEMBERS_ENABLED = pathname === "/settings"
  const PERSONAL_ACCOUNT = /^\/intern(-|\/|$)/.test(pathname) // interns hold personal accounts, so there is no team
  const INVITE_ACCEPT_PATH = "/accept-invitation" // route that handles ?token=...
  const [deleteDialog, setDeleteDialog] = useState(null) // ADM-11: "roles" or "account"
  const [accountLoaded, setAccountLoaded] = useState(false)
  const [activeTab, setActiveTab] = useState("account")
  const [formData, setFormData] = useState({
    email: "",
    displayName: "",
    bio: "",
    notifications: false,
    sms: false,
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
    language: "en",
    timezone: "UTC",
    firstName: "",
    lastName: "",
  })
  const [invitations, setInvitations] = useState([]);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState("")
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [deleteMessage, setDeleteMessage] = useState("")
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showDeleteRoleConfirm, setShowDeleteRoleConfirm] = useState(false);
  const [showPopup, setShowPopup] = useState(false);
  const [showPasswordFields, setShowPasswordFields] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [userRoles, setUserRoles] = useState([]);
  const [roleListDeleted, setRoleListDeleted] = useState([]);
  const [deletedRoles, setDeletedRoles] = useState([])
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const [roleSelectionModal, setRoleSelectionModal] = useState({
    show: false,
    roles: [],
  });
  // Add these state variables with your other useState declarations
const [show2FASetup, setShow2FASetup] = useState(false);
const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
const [disabling2FA, setDisabling2FA] = useState(false);
// Add these with your existing state declarations
const [companyMembers, setCompanyMembers] = useState([]);
const [showAddMemberModal, setShowAddMemberModal] = useState(false);
const [inviteEmail, setInviteEmail] = useState("");
const [inviteRole, setInviteRole] = useState("employee");
const [inviteAccessPermissions, setInviteAccessPermissions] = useState(
  () => createDefaultSmeAccessPermissions("employee")
);
const [companyId, setCompanyId] = useState(null);
const [isCompanyOwner, setIsCompanyOwner] = useState(false);
const [inviteLoading, setInviteLoading] = useState(false);
const [inviteSuccess, setInviteSuccess] = useState("");
const [inviteError, setInviteError] = useState("");
const [companyName, setCompanyName] = useState("");
const [newCompanyName, setNewCompanyName] = useState("");
const [companyLoading, setCompanyLoading] = useState(false);
const [companyError, setCompanyError] = useState("");
const [teamLoading, setTeamLoading] = useState(false);

// Add this utility function
const validateEmail = (email) => {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
};

// Update email notification preference in Firestore
const updateEmailPreference = async (enabled) => {
  setLoading(true);
  try {
    const user = auth.currentUser;
    if (!user) return;
    
    await updateDoc(doc(db, "users", user.uid), {
      notifications: enabled
    });
    
    setMessage("Notification preference saved!");
    setTimeout(() => setMessage(""), 3000);
  } catch (error) {
    console.error("Error saving preference:", error);
    setMessage("Error saving preference");
  } finally {
    setLoading(false);
  }
};

// Add this useEffect to check 2FA status
useEffect(() => {
  const check2FAStatus = async () => {
    const user = auth.currentUser;
    if (user) {
      const docRef = doc(db, "users", user.uid);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        setTwoFactorEnabled(data?.twoFactorEnabled || false);
      }
    }
  };
  check2FAStatus();
}, []);

// Add handler for disabling 2FA
const handleDisable2FA = async () => {
  if (!window.confirm('Are you sure you want to disable two-factor authentication? This will make your account less secure.')) {
    return;
  }

  setDisabling2FA(true);
  try {
    const user = auth.currentUser;
    await updateDoc(doc(db, "users", user.uid), {
      twoFactorEnabled: false,
      twoFactorSecret: null,
      twoFactorSetupDate: null
    });
    setTwoFactorEnabled(false);
    alert('Two-factor authentication has been disabled.');
  } catch (error) {
    console.error('Error disabling 2FA:', error);
    alert('Failed to disable 2FA. Please try again.');
  } finally {
    setDisabling2FA(false);
  }
};

// Handler for successful 2FA setup
const handle2FASetupSuccess = () => {
  setTwoFactorEnabled(true);
  alert('Two-factor authentication has been enabled successfully!');
};

// Call this in your useEffect when companyId changes
useEffect(() => {
  if (!TEAM_MEMBERS_ENABLED || !companyId) {
    setInvitations([]);
    return undefined;
  }

  const invitationsQuery = query(
    collection(db, "invitations"),
    where("companyId", "==", companyId),
    where("status", "==", "pending")
  );
  const unsubscribe = onSnapshot(
    invitationsQuery,
    (snapshot) => {
      setInvitations(snapshot.docs.map((invitationDoc) => ({
        id: invitationDoc.id,
        ...invitationDoc.data(),
      })));
    },
    (error) => {
      console.error("Error loading invitations:", error);
    }
  );
  loadCompanyMembers(companyId);
  return unsubscribe;
}, [companyId, TEAM_MEMBERS_ENABLED]);

  const getContainerStyles = () => ({
    minHeight: "100vh",
    padding: "0 2rem",
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
    transition: "margin-left 0.3s ease",
    boxSizing: "border-box",
  })

  useEffect(() => {
    let cancelled = false
    let loadVersion = 0
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      const version = ++loadVersion
      setAccountLoaded(false)
      setFormData(prev => ({ ...prev, firstName: "", lastName: "", email: "" }))
      if (!user) return
      try {
        const [userSnap, profileSnap] = await Promise.all([
          getDoc(doc(db, "users", user.uid)),
          getDoc(doc(db, "universalProfiles", user.uid)),
        ])
        if (cancelled || version !== loadVersion) return
        const userData = userSnap.exists() ? userSnap.data() : {}
        const contact = profileSnap.exists() ? profileSnap.data().contactDetails || {} : {}
        // The profile's existing full-name field is the single source of truth.
        // Legacy settings names are a fallback only when contactName is absent.
        const fullName = typeof contact.contactName === "string"
          ? contact.contactName.trim()
          : [userData.firstName, userData.lastName].filter(Boolean).join(" ").trim()
        const [firstName = "", ...surnameParts] = fullName.split(/\s+/)
        setFormData(prev => ({
          ...prev,
          firstName,
          lastName: surnameParts.join(" "),
          email: userData.email || user.email || "",
          phone: userData.phone || "",
          notifications: userData.notifications ?? true,
          sms: false,
          marketingEmails: userData.marketingEmails ?? false,
          language: userData.language || "en",
          timezone: userData.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
          twoFactorAuth: userData.twoFactorAuth ?? false,
        }))
        setUserRoles(Array.isArray(userData.roleArray) ? userData.roleArray
          : typeof userData.role === "string" ? userData.role.split(",").map(r => r.trim()) : [])
        if (TEAM_MEMBERS_ENABLED && userData.companyId) {
          setCompanyId(userData.companyId)
          setIsCompanyOwner(userData.userRole === "owner" || userData.userRole === "companyadmin")
        }
        setAccountLoaded(true)
      } catch (error) {
        if (cancelled || version !== loadVersion) return
        console.error("Error loading settings:", error)
        setMessage("Could not load your contact details. Reload before saving.")
        setAccountLoaded(true)
      }
    })
    return () => { cancelled = true; unsubscribe() }
  }, [])

  const checkDeletedStatus = async (user) => {
    if (!user) return;

    const userRef = doc(db, "users", user.uid);
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      const data = snap.data();
      if (data.deletedAt) {
        const daysSinceDelete = differenceInDays(new Date(), new Date(data.deletedAt));

        if (daysSinceDelete < 30) {
          // Redirect to retrieve page
          window.location.href = "/retrieve-account";
        } else {
          // Hard delete after 30 days
          await deleteDoc(userRef);
          await deleteUser(user);
          alert("Your account has been permanently deleted.");
        }
      }
    }
  };

  const handleReset = () => {
    setFormData((prev) => ({
      ...prev,
      phone: "",
      notifications: true,
      marketingEmails: false,
      darkMode: false,
      language: "en",
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      twoFactorAuth: false,
    }))
  }

  const handleDeleteRole = async () => {
    try {
      const user = auth.currentUser
      if (!user) return

      const userDocRef = doc(db, "users", user.uid)
      const userDocSnap = await getDoc(userDocRef)

      if (userDocSnap.exists()) {
        const userData = userDocSnap.data()
        let roles = []

        if (userData.roleArray && Array.isArray(userData.roleArray)) {
          roles = userData.roleArray
        } else if (typeof userData.role === "string") {
          roles = userData.role.split(",").map((r) => r.trim())
        }

        setUserRoles(roles)
        setShowPopup(true)
      }
    } catch (error) {
      console.error("Error fetching user roles:", error)
      alert("Failed to fetch roles")
    }
  }

  const handleRoleClick = async (roleToDelete) => {
    try {
      const confirmDelete = window.confirm(
        `Are you sure you want to delete the role "${roleToDelete}"?`
      );
      if (!confirmDelete) return;
  
      const user = auth.currentUser;
      if (!user) return;
  
      const userDocRef = doc(db, "users", user.uid);
      const userDocSnap = await getDoc(userDocRef);
      if (!userDocSnap.exists()) {
        alert("User profile not found.");
        return;
      }
  
      const userData = userDocSnap.data();
  
      // 1️⃣ Remove role from roleArray (active roles)
      let updatedRoleArray = [];
      if (userData.roleArray && Array.isArray(userData.roleArray)) {
        updatedRoleArray = userData.roleArray.filter(r => r !== roleToDelete);
      }
  
      // 2️⃣ Remove role from role string if it exists
      let updatedRoleString = "";
      if (userData.role && typeof userData.role === "string") {
        const rolesSplit = userData.role.split(",").map(r => r.trim());
        const filteredRoles = rolesSplit.filter(r => r !== roleToDelete);
        updatedRoleString = filteredRoles.join(",");
      }
  
      // 3️⃣ Add role to deletedRoles map with timestamp
      const updatedRolesMap = { ...(userData.roles || {}) };
      updatedRolesMap[roleToDelete] = {
        deletedStatus: true,
        deletedAt: Date.now(),
      };
  
      // 4️⃣ Update Firestore
      await updateDoc(userDocRef, {
        roleArray: updatedRoleArray,
        role: updatedRoleString,
        roles: updatedRolesMap,
      });
  
      alert(
        `Role "${roleToDelete}" has been soft-deleted. You can retrieve it within 30 days.`
      );
  
      // 5️⃣ Update local state
      setUserRoles(prev => prev.filter(r => r !== roleToDelete));
      setDeletedRoles(prev => [...prev, roleToDelete]);
  
    } catch (err) {
      console.error("Error deleting role:", err);
      alert("Failed to delete role. Please try again.");
    }
  };

// Function to load company members
const loadCompanyMembers = async (companyId) => {
  if (!TEAM_MEMBERS_ENABLED) return;
  try {
    // Get company document
    const companyRef = doc(db, "companies", companyId);
    const companySnap = await getDoc(companyRef);
    
    if (companySnap.exists()) {
      const companyData = companySnap.data();
      setCompanyName(companyData.name || "");
      
      // Get all users in this company
      const usersQuery = query(
        collection(db, "users"),
        where("companyId", "==", companyId)
      );
      
      const usersSnapshot = await getDocs(usersQuery);
      const members = [];

      // Existing accounts often have no email/username on their users doc.
      // The accepted invitation always has the email, so use it as a fallback.
      const acceptedByUid = {};
      try {
        const accSnap = await getDocs(query(
          collection(db, "invitations"),
          where("companyId", "==", companyId),
          where("status", "==", "accepted")
        ));
        accSnap.forEach((d) => {
          const inv = d.data();
          if (inv.acceptedBy) acceptedByUid[inv.acceptedBy] = inv;
        });
      } catch (e) {
        console.warn("Could not load accepted invitations:", e);
      }

      usersSnapshot.forEach((doc) => {
        const userData = doc.data();
        const inv = acceptedByUid[doc.id];
        const email = userData.email || inv?.email || (doc.id === auth.currentUser?.uid ? auth.currentUser?.email : "") || "";
        members.push({
          id: doc.id,
          email,
          username: userData.username
            || [userData.firstName, userData.lastName].filter(Boolean).join(" ")
            || userData.displayName
            || (email ? email.split("@")[0] : ""),
          role: userData.userRole || 'employee',
          accessPermissions: userData.accessPermissions || null,
          joinedAt: userData.createdAt || new Date().toISOString()
        });
      });
      
      setCompanyMembers(members);
    }
  } catch (error) {
    console.error("Error loading company members:", error);
  }
};

// Create a company from Settings and make the current user its owner
const handleCreateCompany = async () => {
  const name = newCompanyName.trim();
  if (name.length < 2) {
    setCompanyError("Please enter a company name (at least 2 characters).");
    return;
  }
  const user = auth.currentUser;
  if (!user) {
    setCompanyError("You need to be logged in.");
    return;
  }
  if (companyLoading) return; // a second click or Enter while saving must not create a second company
  setCompanyLoading(true);
  setCompanyError("");
  try {
    /* Duplicate companies (open item D2): the form showed before the user's record had loaded, and nothing
       checked for a company this user already owns (for example one made by the migration). Link that one
       instead of creating another. */
    // If the rules don't allow this lookup, carry on and create as before.
    const owned = await Promise.all(["createdBy", "ownerId"].map((field) =>
      getDocs(query(collection(db, "companies"), where(field, "==", user.uid))).catch(() => ({ docs: [] }))));
    const existing = owned.flatMap((snap) => snap.docs)[0];
    if (existing) {
      await updateDoc(doc(db, "users", user.uid), { companyId: existing.id, userRole: "owner" });
      setCompanyName(existing.data().name || name);
      setNewCompanyName("");
      setIsCompanyOwner(true);
      setCompanyId(existing.id);
      setToast({ show: true, message: `Linked to your existing company, ${existing.data().name || name}.`, type: "success" });
      setTimeout(() => setToast({ show: false, message: "", type: "success" }), 4000);
      return;
    }
    const companyRef = doc(collection(db, "companies"));
    const batch = writeBatch(db);
    batch.set(companyRef, {
      name,
      createdBy: user.uid, // field the Universal Profile reads to find the company owner
      ownerId: user.uid,
      ownerEmail: user.email || "",
      members: [user.uid],
      createdAt: new Date().toISOString(),
    });
    batch.update(doc(db, "users", user.uid), {
      companyId: companyRef.id,
      userRole: "owner",
    });
    await batch.commit();
    setCompanyName(name);
    setNewCompanyName("");
    setIsCompanyOwner(true);
    setCompanyId(companyRef.id); // triggers member + invitation loading
    setToast({ show: true, message: "Company created!", type: "success" });
    setTimeout(() => setToast({ show: false, message: "", type: "success" }), 4000);
  } catch (error) {
    console.error("Error creating company:", error);
    setCompanyError(`Failed to create company: ${error.message}`);
  } finally {
    setCompanyLoading(false);
  }
};

const showToast = (message, type = "success") => {
  setToast({ show: true, message, type });
  setTimeout(() => setToast({ show: false, message: "", type: "success" }), 4000);
};

const handleUpdateMemberAccess = async (memberId, accessPermissions) => {
  if (!isCompanyOwner || memberId === auth.currentUser?.uid) return;
  try {
    await updateDoc(doc(db, "users", memberId), { accessPermissions });
    await loadCompanyMembers(companyId);
    showToast("Member access updated.");
  } catch (error) {
    console.error("Error updating member access:", error);
    showToast("Failed to update member access.", "error");
  }
};

const handleUpdateInvitationAccess = async (invitationId, accessPermissions) => {
  if (!isCompanyOwner) return;
  try {
    await updateDoc(doc(db, "invitations", invitationId), { accessPermissions });
    showToast("Invitation access updated.");
  } catch (error) {
    console.error("Error updating invitation access:", error);
    showToast("Failed to update invitation access.", "error");
  }
};

const makeToken = () => {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
};

// Cancel a pending invitation
const handleCancelInvitation = async (invitationId) => {
  if (!window.confirm("Cancel this invitation?")) return;
  try {
    await updateDoc(doc(db, "invitations", invitationId), { status: "cancelled" });
    showToast("Invitation cancelled.");
  } catch (error) {
    console.error("Error cancelling invitation:", error);
    showToast("Failed to cancel invitation.", "error");
  }
};

// Refresh the invitation expiry and signal the Cloud Function to resend its email.
const handleResendInvitation = async (invitationId) => {
  try {
    await updateDoc(doc(db, "invitations", invitationId), {
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      emailSent: false,
      emailSentAt: null,
      resentAt: new Date().toISOString(),
    });
    showToast("Invitation resent.");
  } catch (error) {
    console.error("Error resending invitation:", error);
    showToast("Failed to resend invitation.", "error");
  }
};

const handleCopyInviteLink = async (token) => {
  try {
    await navigator.clipboard.writeText(`${window.location.origin}${INVITE_ACCEPT_PATH}?token=${token}`);
    showToast("Invite link copied.");
  } catch {
    showToast("Could not copy link.", "error");
  }
};

const handleInviteMember = async () => {
  if (!TEAM_MEMBERS_ENABLED) return;
  const email = inviteEmail.trim().toLowerCase();
  if (!email || !validateEmail(email)) {
    setInviteError("Please enter a valid email address.");
    return;
  }

  setInviteLoading(true);
  setInviteError("");
  setInviteSuccess("");

  try {
    const user = auth.currentUser;
    if (!user || !companyId) {
      setInviteError("You need to be logged in and have a company.");
      return;
    }

    // Get company name
    const companyRef = doc(db, "companies", companyId);
    const companySnap = await getDoc(companyRef);
    if (!companySnap.exists()) {
      setInviteError("Company not found.");
      setInviteLoading(false);
      return;
    }
    const companyData = companySnap.data();

    // Check if user already exists with this email
    const usersQuery = query(
      collection(db, "users"),
      where("companyId", "==", companyId)
    );
    const userSnapshot = await getDocs(usersQuery);

    if (userSnapshot.docs.some((userDoc) => userDoc.data().email === email)) {
    setInviteError("This user is already a member of your company.");
    setInviteLoading(false);
    return;
    }

    // Block duplicate pending invitations
    const pendingQuery = query(
      collection(db, "invitations"),
      where("companyId", "==", companyId),
      where("email", "==", email),
      where("status", "==", "pending")
    );
    const pendingSnap = await getDocs(pendingQuery);
    if (!pendingSnap.empty) {
      setInviteError("An invitation is already pending for this email. You can resend it from the list.");
      return;
    }

    // Generate unique, unguessable invitation token
    const invitationToken = makeToken();

    // Create invitation - THIS WILL TRIGGER THE CLOUD FUNCTION
    const invitationData = {
      email: email,
      companyId: companyId,
      companyName: companyData.name || "Your Company",
      role: inviteRole,
      accessPermissions: inviteAccessPermissions,
      invitedBy: user.uid,
      invitedByEmail: user.email,
      invitedByName: [formData.firstName, formData.lastName].filter(Boolean).join(" ") || user.email,
      status: 'pending',
      token: invitationToken,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      emailSent: false, // Will be updated by Cloud Function
      emailSentAt: null
    };

    // The creation event sends the initial invitation email.
    await setDoc(doc(db, "invitations", invitationToken), invitationData);

    // Success message
    setInviteSuccess(`Invitation created for ${email}. Email delivery status will update here.`);
    setInviteEmail("");
    setInviteRole("employee");
    setInviteAccessPermissions(createDefaultSmeAccessPermissions("employee"));


  } catch (error) {
    console.error("Error inviting member:", error);
    setInviteError("Failed to create invitation. Please try again.");
  } finally {
    setInviteLoading(false);
  }
};

// Remove a team member
const handleRemoveMember = async (memberId) => {
  if (!TEAM_MEMBERS_ENABLED || !isCompanyOwner) return;
  if (!window.confirm("Are you sure you want to remove this team member?")) {
    return;
  }

  try {
    if (!companyId) return;

    // Update user's companyId to null
    await updateDoc(doc(db, "users", memberId), {
      companyId: null,
      userRole: null
    });

    // Remove from company members array
    await updateDoc(doc(db, "companies", companyId), {
      members: arrayRemove(memberId)
    });

    // Refresh members list
    await loadCompanyMembers(companyId);

  } catch (error) {
    console.error("Error removing member:", error);
    alert("Failed to remove team member.");
  }
};

// Update member role
const handleUpdateRole = async (memberId, newRole) => {
  if (!TEAM_MEMBERS_ENABLED || !isCompanyOwner) return;
  try {
    await updateDoc(doc(db, "users", memberId), {
      userRole: newRole
    });

    // Refresh members list
    await loadCompanyMembers(companyId);
    
  } catch (error) {
    console.error("Error updating role:", error);
    alert("Failed to update role.");
  }
};
  
 const handleDeleteAccount = async () => {
    const confirmAction = window.confirm(
      "⚠️ Account Deletion Request\n\n" +
      "Your account will be scheduled for deletion with a 30-day grace period.\n\n" +
      "During this time:\n" +
      "• Your data will be hidden from the platform\n" +
      "• You can recover your account anytime\n" +
      "• After 30 days, all data will be permanently deleted\n\n" +
      "Do you want to proceed?"
    );
    
    if (!confirmAction) return;

    setDeleteLoading(true);
    setDeleteMessage("");
    
    try {
      const user = auth.currentUser;
      if (!user) {
        setDeleteMessage("No user logged in.");
        return;
      }

      const userId = user.uid;
      const deletionTimestamp = Date.now();
      const hardDeleteDate = new Date(deletionTimestamp + 30 * 24 * 60 * 60 * 1000);

      // Collections that contain user data
      const collectionsToMark = [
        'advisorProfiles',
        'advisoryApplications',
        'aiAcademicEvaluation',
        'aiCaseStudyPrompts',
        'aiEvaluations',
        'aiFinancialEvaluations',
        'aiFundabilityEvaluations',
        'aiGovernanceEvaluation',
        'aiLeadershipEvaluation',
        'aiLegitimacyEvaluation',
        'aiPitchEvaluations',
        'aiPresentationEvaluation',
        'aiProfessionalSkillsEvaluation',
        'aiProfileEvaluations',
        'aiWorkExperienceEvaluation',
        'betaSignups',
        'bigEvaluations',
        'billingProfiles',
        'billingsAndPayments',
        'boardDirectors',
        'catalystApplications',
        'catalystNotifications',
        'catalystProfiles',
        'combinedEvaluations',
        'employeeComposition',
        'financialData',
        'fundabilityEvaluations',
        'governance',
        'growthToolsPurchases',
        'internApplications',
        'internCalendarEvents',
        'internEvaluations',
        'internProfiles',
        'internReviews',
        'internshipApplications',
        'internshipRatings',
        'investorApplications',
        'leadershipEvaluations',
        'messages',
        'milestones',
        'ndas',
        'notifications',
        'orders',
        'payments',
        'policies',
        'policyProcedures',
        'productApplications',
        'profileEvaluations',
        'programSponsorProfiles',
        'recoveryAreas',
        'riskData',
        'smeApplications',
        'smeCalendarEvents',
        'smeCatalystApplications',
        'smes',
        'subscriptions',
        'supplierApplications',
        'supplierCalendarEvents',
        'supplierReviews',
        'turnoverData',
        'universalProfiles',
        'userPreferences',
        'users'
      ];

      let markedCount = 0;
      let failedCount = 0;

      // Mark all user documents as deleted (soft delete)
      for (const collectionName of collectionsToMark) {
        try {
          const docRef = doc(db, collectionName, userId);
          const docSnap = await getDoc(docRef);
          
          if (docSnap.exists()) {
            await updateDoc(docRef, {
              deletedAt: deletionTimestamp,
              deletedStatus: true,
              hardDeleteDate: hardDeleteDate.toISOString(),
              deletionReason: 'user_requested',
              // Optionally anonymize PII immediately
              _originalEmail: docSnap.data().email || null,
              email: `deleted_${userId}@deleted.local`,
            });
            markedCount++;
            console.log(`✓ Soft-deleted from ${collectionName}`);
          }
        } catch (err) {
          console.error(`Failed to mark deletion in ${collectionName}:`, err);
          failedCount++;
        }
      }

      console.log(`Soft deletion complete: ${markedCount} documents marked, ${failedCount} failed`);

      // Sign out the user
      await auth.signOut();
      
      setDeleteMessage(
        `Account scheduled for deletion. ${markedCount} records marked for removal. ` +
        `You can recover your account within 30 days by logging back in.`
      );
      
      setTimeout(() => {
        window.location.href = "/";
      }, 3000);

    } catch (error) {
      console.error("Error scheduling account deletion:", error);
      
      if (error.code === 'auth/requires-recent-login') {
        setDeleteMessage("For security, please log out and log back in before deleting your account.");
      } else {
        setDeleteMessage(`Error scheduling deletion: ${error.message}`);
      }
    } finally {
      setDeleteLoading(false);
    }
  };

  const confirmDelete = async () => {
   const user = auth.currentUser;
   if (user) {
     try {
       const userRef = doc(db, "users", user.uid);
 
       // Mark as deleted with timestamp
       await updateDoc(userRef, {
         deletedAt: Date.now()
       });
 
       await auth.signOut(); // Sign them out
       alert("Your account has been scheduled for deletion. You can retrieve it within 30 days.");
       window.location.href = "/"; // Go to homepage
     } catch (err) {
       console.error("Deletion error:", err);
       alert("Please re-login to delete your account.");
     }
   }
 };

  const handlePasswordChange = async () => {
    setPasswordError("")
    if (newPassword !== confirmNewPassword) {
      setPasswordError("Passwords do not match.")
      return
    }
    if (newPassword.length < 6) {
      setPasswordError("Password must be at least 6 characters.")
      return
    }
    try {
      await updatePassword(auth.currentUser, newPassword)
      setPasswordSuccess(true)
      setNewPassword("")
      setConfirmNewPassword("")
      setShowPasswordFields(false)
      setTimeout(() => setPasswordSuccess(false), 3000)
    } catch (err) {
      console.error("Password change error:", err)
      setPasswordError(err.message)
    }
  }

  const handleSaveChanges = async () => {
    if (loading || !accountLoaded) return
    const user = auth.currentUser
    if (!user) { setMessage("Please sign in before saving."); return }
    const contactName = [formData.firstName.trim(), formData.lastName.trim()]
      .filter(Boolean).join(" ")
    if (!contactName) { setMessage("Please enter your contact name."); return }
    setLoading(true)
    setMessage("")
    try {
      const batch = writeBatch(db)
      // A field-specific merge preserves phone, addresses and all other contact fields.
      batch.set(doc(db, "universalProfiles", user.uid), {
        contactDetails: { contactName },
        triggerLegitimacyEvaluation: true,
      }, { mergeFields: ["contactDetails.contactName", "triggerLegitimacyEvaluation"] })
      batch.update(doc(db, "users", user.uid), { email: formData.email })
      await batch.commit()
      setMessage("Settings saved successfully!")
    } catch (error) {
      console.error("Save error:", error)
      setMessage(`Error saving settings: ${error.message}`)
    } finally { setLoading(false) }
  }

  const openDeletePopup = async () => {
    setShowPopup(true);
  
    const user = auth.currentUser;
    if (!user) return;
  
    const userDocRef = doc(db, "users", user.uid);
    const userDocSnap = await getDoc(userDocRef);
    if (!userDocSnap.exists()) return;
  
    const userData = userDocSnap.data();
    const activeRoles = [];
  
    // From roles object
    if (userData.roles && typeof userData.roles === "object") {
      Object.keys(userData.roles).forEach((r) => {
        if (!userData.roles[r].deletedStatus) activeRoles.push(r);
      });
    }
  
    // From roleArray
    if (Array.isArray(userData.roleArray)) {
      userData.roleArray.forEach((r) => {
        if (!activeRoles.includes(r)) activeRoles.push(r);
      });
    }
  
    // From role string
    if (typeof userData.role === "string") {
      userData.role.split(",").forEach((r) => {
        const trimmed = r.trim();
        if (!activeRoles.includes(trimmed)) activeRoles.push(trimmed);
      });
    }
  
    setUserRoles(activeRoles);
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target
    if (["sms", "darkMode", "language", "timezone"].includes(name)) return
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (loading) return
    const user = auth.currentUser
    if (!user?.email) { setMessage("Please sign in before changing your password."); return }
    if (!formData.currentPassword) { setMessage("Enter your current password."); return }
    if (formData.newPassword.length < 6) { setMessage("Password must be at least 6 characters."); return }
    if (formData.newPassword !== formData.confirmPassword) { setMessage("Passwords do not match."); return }
    setLoading(true)
    setMessage("")
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, formData.currentPassword))
      await updatePassword(user, formData.newPassword)
      setFormData(prev => ({ ...prev, currentPassword: "", newPassword: "", confirmPassword: "" }))
      setMessage("Password updated successfully!")
    } catch (error) {
      setMessage(`Error updating password: ${error.message}`)
    } finally { setLoading(false) }
  }

  return (
    <div style={getContainerStyles()}>
      <div style={{ marginBottom: "1rem" }}>
        <h1
          style={{
            fontSize: "2.5rem",
            fontWeight: "700",
            margin: 0,
            color: colors.textBrown,
            letterSpacing: "-0.025em",
          }}
        >
          Settings
        </h1>
      </div>

      <div
        style={{
          backgroundColor: "white",
          borderRadius: "16px",
          boxShadow: "0 1px 3px rgba(0, 0, 0, 0.1)",
          marginBottom: "2rem",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            padding: "0 2rem",
            borderBottom: `1px solid ${colors.lightBrown}`,
            overflowX: "auto",
          }}
        >
          {[
            { key: "account", label: "Account" },
            { key: "security", label: "Security" },
            { key: "appearance", label: "Appearance", disabled: true },
            { key: "notifications", label: "Notifications" },
            { key: "team", label: "Team Members", disabled: !TEAM_MEMBERS_ENABLED },
          ].filter((tab) => tab.key !== "team" || !PERSONAL_ACCOUNT).map((tab) => (
            <button
              key={tab.key}
              disabled={!!tab.disabled}
              title={tab.key === "team" && tab.disabled ? "Team Members is currently locked" : tab.disabled ? "Coming soon" : undefined}
              onClick={() => { if (!tab.disabled) setActiveTab(tab.key) }}
              style={{
                padding: "1.25rem 1.5rem",
                border: "none",
                backgroundColor: "transparent",
                color: activeTab === tab.key ? colors.textBrown : "#6B6B6B",
                fontWeight: activeTab === tab.key ? "600" : "500",
                fontSize: "0.95rem",
                cursor: tab.disabled ? "not-allowed" : "pointer",
                opacity: tab.disabled ? 0.45 : 1,
                transition: "all 0.2s ease",
                borderBottom: activeTab === tab.key ? `2px solid ${colors.primaryBrown}` : "2px solid transparent",
                whiteSpace: "nowrap",
              }}
            >
              {tab.label}{tab.key === "team" && tab.disabled ? " (Locked)" : tab.disabled ? " (Coming soon)" : ""}
            </button>
          ))}
        </div>

        <div style={{ padding: "3rem" }}>
          {activeTab === "account" && (
            <div>
              <div style={{ marginBottom: "2rem" }}>
                <h2
                  style={{
                    color: colors.textBrown,
                    fontSize: "1.5rem",
                    fontWeight: "600",
                    marginBottom: "0.5rem",
                  }}
                >
                  Account Information
                </h2>
                <p
                  style={{
                    color: "#6B6B6B",
                    fontSize: "0.95rem",
                    marginBottom: "2rem",
                  }}
                >
                  Update your account details and personal information.
                </p>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem", marginBottom: "2rem" }}>
                  <div>
                    <label
                      style={{
                        display: "block",
                        color: colors.textBrown,
                        fontWeight: "500",
                        marginBottom: "0.5rem",
                        fontSize: "0.95rem",
                      }}
                    >
                      First Name
                    </label>
                    <input
                      type="text"
                      disabled={!accountLoaded || loading}
                      name="firstName"
                      value={formData.firstName}
                      onChange={handleInputChange}
                      style={{
                        width: "100%",
                        padding: "0.875rem 1rem",
                        border: `1px solid ${colors.mediumBrown}`,
                        borderRadius: "8px",
                        fontSize: "1rem",
                        backgroundColor: "white",
                        color: colors.textBrown,
                        outline: "none",
                        transition: "all 0.2s ease",
                        boxSizing: "border-box",
                      }}
                      onFocus={(e) => {
                        e.target.style.borderColor = colors.primaryBrown
                        e.target.style.boxShadow = `0 0 0 3px ${colors.primaryBrown}15`
                      }}
                      onBlur={(e) => {
                        e.target.style.borderColor = colors.mediumBrown
                        e.target.style.boxShadow = "none"
                      }}
                    />
                  </div>

                  <div>
                    <label
                      style={{
                        display: "block",
                        color: colors.textBrown,
                        fontWeight: "500",
                        marginBottom: "0.5rem",
                        fontSize: "0.95rem",
                      }}
                    >
                      Last Name
                    </label>
                    <input
                      type="text"
                      disabled={!accountLoaded || loading}
                      name="lastName"
                      value={formData.lastName}
                      onChange={handleInputChange}
                      style={{
                        width: "100%",
                        padding: "0.875rem 1rem",
                        border: `1px solid ${colors.mediumBrown}`,
                        borderRadius: "8px",
                        fontSize: "1rem",
                        backgroundColor: "white",
                        color: colors.textBrown,
                        outline: "none",
                        transition: "all 0.2s ease",
                        boxSizing: "border-box",
                      }}
                      onFocus={(e) => {
                        e.target.style.borderColor = colors.primaryBrown
                        e.target.style.boxShadow = `0 0 0 3px ${colors.primaryBrown}15`
                      }}
                      onBlur={(e) => {
                        e.target.style.borderColor = colors.mediumBrown
                        e.target.style.boxShadow = "none"
                      }}
                    />
                  </div>
                </div>

                <div style={{ marginBottom: "2rem" }}>
                  <label
                    style={{
                      display: "block",
                      color: colors.textBrown,
                      fontWeight: "500",
                      marginBottom: "0.5rem",
                      fontSize: "0.95rem",
                    }}
                  >
                    Email Address
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    style={{
                      width: "100%",
                      padding: "0.875rem 1rem",
                      border: `1px solid ${colors.mediumBrown}`,
                      borderRadius: "8px",
                      fontSize: "1rem",
                      backgroundColor: "white",
                      color: colors.textBrown,
                      outline: "none",
                      transition: "all 0.2s ease",
                      boxSizing: "border-box",
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = colors.primaryBrown
                      e.target.style.boxShadow = `0 0 0 3px ${colors.primaryBrown}15`
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = colors.mediumBrown
                      e.target.style.boxShadow = "none"
                    }}
                  />
                </div>

                <div style={{ display: "flex", gap: "1rem", marginTop: "2.5rem" }}>
                  <button
                    type="button"
                    style={{
                      padding: "0.75rem 1.5rem",
                      backgroundColor: colors.primaryBrown,
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      fontSize: "0.95rem",
                      fontWeight: "500",
                      cursor: "pointer",
                      transition: "all 0.2s ease",
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.backgroundColor = colors.darkBrown
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.backgroundColor = colors.primaryBrown
                    }}
                    disabled={loading || !accountLoaded}
                    onClick={handleSaveChanges}
                  >
                    {loading ? "Saving..." : "Save Changes"}
                  </button>
                  <button
                    type="button"
                    style={{
                      padding: "0.75rem 1.5rem",
                      backgroundColor: "transparent",
                      color: "#6B6B6B",
                      border: `1px solid ${colors.mediumBrown}`,
                      borderRadius: "8px",
                      fontSize: "0.95rem",
                      fontWeight: "500",
                      cursor: "pointer",
                      transition: "all 0.2s ease",
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.backgroundColor = colors.lightBrown
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.backgroundColor = "transparent"
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}

          {false && activeTab === "appearance" && (
            <div>
              <div style={{ marginBottom: "2rem" }}>
                <h2
                  style={{
                    color: colors.textBrown,
                    fontSize: "1.5rem",
                    fontWeight: "600",
                    marginBottom: "0.5rem",
                  }}
                >
                  Appearance
                </h2>
                <p
                  style={{
                    color: "#6B6B6B",
                    fontSize: "0.95rem",
                    marginBottom: "2rem",
                  }}
                >
                  Change how your public dashboard looks and feels.
                </p>

                <h3
                  style={{
                    color: colors.textBrown,
                    fontSize: "1.1rem",
                    fontWeight: "600",
                    marginBottom: "0.5rem",
                  }}
                >
                  Language
                </h3>
                <p
                  style={{
                    color: "#6B6B6B",
                    fontSize: "0.95rem",
                    marginBottom: "1.5rem",
                  }}
                >
                  Default language for public dashboard.
                </p>
                <div
                  style={{
                    width: "100%",
                    padding: "0.875rem 1rem",
                    border: `1px solid ${colors.mediumBrown}`,
                    borderRadius: "8px",
                    fontSize: "1rem",
                    backgroundColor: colors.lightBrown,
                    color: colors.textBrown,
                    boxSizing: "border-box",
                  }}
                >
                  🇬🇧 English
                </div>
              </div>
            </div>
          )}

          {activeTab === "notifications" && (
            <div>
              <div style={{ marginBottom: "2rem" }}>
                <h2
                  style={{
                    color: colors.textBrown,
                    fontSize: "1.5rem",
                    fontWeight: "600",
                    marginBottom: "0.5rem",
                    letterSpacing: "-0.025em",
                  }}
                >
                  Notifications
                </h2>
                <p
                  style={{
                    color: "#6B6B6B",
                    fontSize: "1rem",
                    margin: 0,
                  }}
                >
                  Configure how you receive notifications.
                </p>
              </div>

              <div style={{ display: "grid", gap: "1.5rem", maxWidth: "600px" }}>
            <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "1.5rem",
                  backgroundColor: colors.backgroundBrown,
                  borderRadius: "8px",
                  border: `1px solid ${colors.lightBrown}`,
                }}
              >
                <input
                  type="checkbox"
                  id="notifications"
                  name="notifications"
                  checked={formData.notifications}
                  onChange={async (e) => {
                    const checked = e.target.checked;
                    
                    // Optimistic update - update UI immediately
                    setFormData(prev => ({ ...prev, notifications: checked }));
                    
                    try {
                      const user = auth.currentUser;
                      if (user) {
                        await updateDoc(doc(db, "users", user.uid), {
                          notifications: checked
                        });
                        
                        // Show toast notification
                        setToast({
                          show: true,
                          message: checked 
                             ? "Email notifications enabled. You'll now receive updates from BIG Marketplace."
                            : "Email notifications disabled. You won't receive any email updates.",
                          type: checked ? "success" : "error" 
                        });
                        setTimeout(() => setToast({ show: false, message: "", type: "success" }), 4000);
                      }
                    } catch (error) {
                      console.error("Error saving preference:", error);
                      // Revert on error
                      setFormData(prev => ({ ...prev, notifications: !checked }));
                      setToast({
                        show: true,
                        message: "Failed to save preference. Please try again.",
                        type: "error"
                      });
                      setTimeout(() => setToast({ show: false, message: "", type: "success" }), 4000);
                    }
                  }}
                  style={{
                    width: "18px",
                    height: "18px",
                    marginRight: "1rem",
                    accentColor: colors.primaryBrown,
                  }}
                />
                <label
                  htmlFor="notifications"
                  style={{
                    color: colors.textBrown,
                    fontWeight: "500",
                    cursor: "pointer",
                    fontSize: "1rem",
                  }}
                >
                  Enable Email Notifications
                </label>
              </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    padding: "1.5rem",
                    backgroundColor: colors.backgroundBrown,
                    borderRadius: "8px",
                    border: `1px solid ${colors.lightBrown}`,
                  }}
                >
                  <input
                    type="checkbox"
                    id="sms"
                    name="sms"
                    checked={false}
                    disabled
                    title="SMS notifications are coming soon"
                    style={{
                      width: "18px",
                      height: "18px",
                      marginRight: "1rem",
                      accentColor: colors.primaryBrown,
                    }}
                  />
                  <label
                    htmlFor="sms"
                    style={{
                      color: colors.textBrown,
                      fontWeight: "500",
                      cursor: "pointer",
                      fontSize: "1rem",
                    }}
                  >
                    Enable SMS Notifications (Coming soon)
                  </label>
                </div>
              </div>
            </div>
          )}

{TEAM_MEMBERS_ENABLED && activeTab === "team" && (
  <div>
    <div style={{ marginBottom: "2rem" }}>
      <h2 style={{
        color: colors.textBrown,
        fontSize: "1.5rem",
        fontWeight: "600",
        marginBottom: "0.5rem",
      }}>
        Team Management
      </h2>
      <p style={{
        color: "#6B6B6B",
        fontSize: "0.95rem",
        marginBottom: "2rem",
      }}>
        Manage your team members and their permissions.
      </p>
    </div>

    {!accountLoaded ? (
      <div style={{ padding: "2rem", color: "#6B6B6B" }}>Loading your company…</div>
    ) : !companyId ? (
      <div style={{
        padding: "2rem",
        backgroundColor: colors.lightBrown,
        borderRadius: "8px",
        maxWidth: "560px",
      }}>
        <h3 style={{ color: colors.textBrown, fontSize: "1.1rem", fontWeight: "600", margin: "0 0 0.5rem 0" }}>
          Create your company
        </h3>
        <p style={{ color: "#6B6B6B", fontSize: "0.95rem", margin: "0 0 1rem 0" }}>
          Set up a company to add team members and send invitations. You'll be the owner.
        </p>
        <input
          type="text"
          placeholder="Company name"
          value={newCompanyName}
          onChange={(e) => setNewCompanyName(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !companyLoading) handleCreateCompany() }}
          maxLength={80}
          style={{
            width: "100%",
            padding: "0.875rem 1rem",
            border: `1px solid ${colors.mediumBrown}`,
            borderRadius: "8px",
            fontSize: "1rem",
            backgroundColor: "white",
            color: colors.textBrown,
            outline: "none",
            boxSizing: "border-box",
            marginBottom: "1rem",
          }}
        />
        {companyError && (
          <div style={{
            padding: "0.75rem 1rem",
            backgroundColor: "#fef2f2",
            color: "#dc2626",
            borderRadius: "8px",
            marginBottom: "1rem",
            fontSize: "0.95rem",
          }}>
            {companyError}
          </div>
        )}
        <button
          onClick={handleCreateCompany}
          disabled={companyLoading}
          style={{
            padding: "0.75rem 1.5rem",
            backgroundColor: colors.primaryBrown,
            color: "white",
            border: "none",
            borderRadius: "8px",
            fontSize: "0.95rem",
            fontWeight: "500",
            cursor: companyLoading ? "not-allowed" : "pointer",
            opacity: companyLoading ? 0.7 : 1,
          }}
        >
          {companyLoading ? "Creating..." : "Create Company"}
        </button>
      </div>
    ) : (
      <>
        {companyName && (
          <p style={{ color: colors.textBrown, fontSize: "1.05rem", fontWeight: "600", margin: "0 0 1rem 0" }}>
            {companyName}
          </p>
        )}

        {/* Add Member Button */}
        {isCompanyOwner && (
          <div style={{ marginBottom: "2rem" }}>
            <button
              onClick={() => setShowAddMemberModal(true)}
              style={{
                padding: "0.75rem 1.5rem",
                backgroundColor: colors.primaryBrown,
                color: "white",
                border: "none",
                borderRadius: "8px",
                fontSize: "0.95rem",
                fontWeight: "500",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
              }}
            >
              <span>+</span> Add Team Member
            </button>
          </div>
        )}

        {/* Team Members List */}
        <div style={{
          backgroundColor: colors.backgroundBrown,
          borderRadius: "12px",
          padding: "1.5rem",
          marginBottom: "2rem",
        }}>
          <h3 style={{
            color: colors.textBrown,
            fontSize: "1.1rem",
            fontWeight: "600",
            marginBottom: "1rem",
          }}>
            Team Members ({companyMembers.length})
          </h3>

          {companyMembers.length === 0 ? (
            <p style={{ color: "#6B6B6B", textAlign: "center", padding: "2rem" }}>
              No team members yet. Invite someone to join!
            </p>
          ) : (
            <div style={{
              display: "grid",
              gap: "1rem",
            }}>
              {companyMembers.map((member) => (
                <div
                  key={member.id}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "1rem",
                    backgroundColor: "white",
                    borderRadius: "8px",
                    border: `1px solid ${colors.lightBrown}`,
                  }}
                >
                  <div style={{ flex: "1 1 320px" }}>
                    <div style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.75rem",
                    }}>
                      <div style={{
                        width: "40px",
                        height: "40px",
                        borderRadius: "50%",
                        backgroundColor: colors.primaryBrown + "20",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: colors.primaryBrown,
                        fontWeight: "600",
                      }}>
                        {(member.username?.[0] || member.email?.[0] || '?').toUpperCase()}
                      </div>
                      <div>
                        <p style={{
                          color: colors.textBrown,
                          fontWeight: "500",
                          margin: 0,
                        }}>
                          {member.username || member.email}
                        </p>
                        <p style={{
                          color: "#6B6B6B",
                          fontSize: "0.875rem",
                          margin: "0.25rem 0 0 0",
                        }}>
                          {member.email}
                        </p>
                      </div>
                    </div>
                    {isCompanyOwner && member.id !== auth.currentUser?.uid && (
                      <details style={{ width: "100%", marginTop: "0.75rem", padding: "0.75rem 1rem", backgroundColor: "white", border: `1px solid ${colors.lightBrown}`, borderRadius: "8px" }}>
                        <summary style={{ color: colors.primaryBrown, cursor: "pointer", fontWeight: 600 }}>
                          Manage section access
                        </summary>
                        <SmeAccessEditor
                          initialPermissions={resolveSmeAccessPermissions(member.role, member.accessPermissions)}
                          onSave={(permissions) => handleUpdateMemberAccess(member.id, permissions)}
                          saveLabel="Save member access"
                        />
                      </details>
                    )}
                  </div>

                  <div style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "1rem",
                  }}>
                    {/* Role Selector */}
                    <select
                      value={member.role}
                      onChange={(e) => handleUpdateRole(member.id, e.target.value)}
                      disabled={!isCompanyOwner || member.id === auth.currentUser?.uid}
                      style={{
                        padding: "0.5rem 1rem",
                        border: `1px solid ${colors.mediumBrown}`,
                        borderRadius: "6px",
                        backgroundColor: "white",
                        color: colors.textBrown,
                        fontSize: "0.875rem",
                        cursor: isCompanyOwner && member.id !== auth.currentUser?.uid ? "pointer" : "not-allowed",
                      }}
                    >
                      <option value="owner">Owner</option>
                      <option value="companyadmin">Admin</option>
                      <option value="manager">Manager</option>
                      <option value="employee">Employee</option>
                      <option value="viewer">Viewer</option>
                    </select>

                    {/* Remove Button (only for owner and not self) */}
                    {isCompanyOwner && member.id !== auth.currentUser?.uid && (
                      <button
                        onClick={() => handleRemoveMember(member.id)}
                        style={{
                          padding: "0.5rem 1rem",
                          backgroundColor: "#fee2e2",
                          color: "#dc2626",
                          border: "none",
                          borderRadius: "6px",
                          fontSize: "0.875rem",
                          fontWeight: "500",
                          cursor: "pointer",
                        }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Pending Invitations */}
        {isCompanyOwner && (
          <div style={{
            backgroundColor: colors.backgroundBrown,
            borderRadius: "12px",
            padding: "1.5rem",
            marginBottom: "2rem",
          }}>
            <h3 style={{ color: colors.textBrown, fontSize: "1.1rem", fontWeight: "600", marginBottom: "1rem" }}>
              Pending Invitations ({invitations.length})
            </h3>
            {invitations.length === 0 ? (
              <p style={{ color: "#6B6B6B", textAlign: "center", padding: "1rem" }}>
                No pending invitations.
              </p>
            ) : (
              <div style={{ display: "grid", gap: "0.75rem" }}>
                {invitations.map((inv) => (
                  <div key={inv.id} style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "0.75rem",
                    padding: "1rem",
                    backgroundColor: "white",
                    borderRadius: "8px",
                    border: `1px solid ${colors.lightBrown}`,
                  }}>
                    <div>
                      <p style={{ color: colors.textBrown, fontWeight: "500", margin: 0 }}>{inv.email}</p>
                      <p style={{ color: "#6B6B6B", fontSize: "0.85rem", margin: "0.25rem 0 0 0" }}>
                        {inv.role} · {inv.emailSent
                          ? "Email sent"
                          : inv.emailError
                            ? `Email failed: ${inv.emailError}`
                            : inv.resentAt
                              ? "Resending…"
                              : "Sending…"}
                        {inv.expiresAt ? ` · expires ${new Date(inv.expiresAt).toLocaleDateString()}` : ""}
                      </p>
                    </div>
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <button onClick={() => handleCopyInviteLink(inv.token)} style={{ padding: "0.5rem 0.9rem", backgroundColor: colors.lightBrown, color: colors.textBrown, border: "none", borderRadius: "6px", fontSize: "0.85rem", cursor: "pointer" }}>Copy link</button>
                      <button onClick={() => handleResendInvitation(inv.id)} style={{ padding: "0.5rem 0.9rem", backgroundColor: colors.lightBrown, color: colors.textBrown, border: "none", borderRadius: "6px", fontSize: "0.85rem", cursor: "pointer" }}>Resend</button>
                      <button onClick={() => handleCancelInvitation(inv.id)} style={{ padding: "0.5rem 0.9rem", backgroundColor: "#fee2e2", color: "#dc2626", border: "none", borderRadius: "6px", fontSize: "0.85rem", cursor: "pointer" }}>Cancel</button>
                    </div>
                    <details style={{ width: "100%", paddingTop: "0.5rem" }}>
                      <summary style={{ color: colors.primaryBrown, cursor: "pointer", fontWeight: 600 }}>
                        Manage invitation access
                      </summary>
                      <SmeAccessEditor
                        initialPermissions={resolveSmeAccessPermissions(inv.role, inv.accessPermissions)}
                        onSave={(permissions) => handleUpdateInvitationAccess(inv.id, permissions)}
                        saveLabel="Save invitation access"
                      />
                    </details>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Permissions Info */}
        <div style={{
          backgroundColor: "#f0f9ff",
          borderRadius: "12px",
          padding: "1.5rem",
          border: "1px solid #e0f2fe",
        }}>
          <h3 style={{
            color: "#0369a1",
            fontSize: "1.1rem",
            fontWeight: "600",
            marginBottom: "1rem",
          }}>
            Role Permissions
          </h3>
          
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "1rem",
          }}>
            {[
              { role: "Owner", desc: "Full access, can manage everything" },
              { role: "Companyadmin", desc: "Can manage users and settings" },
              { role: "Manager", desc: "Can manage content and teams" },
              { role: "Employee", desc: "Can create and edit content" },
              { role: "Viewer", desc: "Read-only access" },
            ].map((perm) => (
              <div key={perm.role} style={{
                backgroundColor: "white",
                padding: "1rem",
                borderRadius: "8px",
                border: `1px solid ${colors.lightBrown}`,
              }}>
                <p style={{
                  color: colors.textBrown,
                  fontWeight: "600",
                  margin: "0 0 0.25rem 0",
                  fontSize: "0.95rem",
                }}>
                  {perm.role}
                </p>
                <p style={{
                  color: "#6B6B6B",
                  fontSize: "0.875rem",
                  margin: 0,
                }}>
                  {perm.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </>
    )}
  </div>
)}


         
{activeTab === "security" && (
  <div>
    <div style={{ marginBottom: "2rem" }}>
      <h2
        style={{
          color: colors.textBrown,
          fontSize: "1.5rem",
          fontWeight: "600",
          marginBottom: "0.5rem",
          letterSpacing: "-0.025em",
        }}
      >
        Security
      </h2>
      <p
        style={{
          color: "#6B6B6B",
          fontSize: "1rem",
          margin: 0,
        }}
      >
        Manage your password and security settings.
      </p>
    </div>

    {/* Two-Factor Authentication Section */}
    <div style={{
      backgroundColor: colors.backgroundBrown,
      borderRadius: "12px",
      padding: "1.5rem",
      marginBottom: "2rem",
      border: `1px solid ${colors.lightBrown}`,
    }}>
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: "1rem",
      }}>
        <div>
          <h3 style={{
            color: colors.textBrown,
            fontSize: "1.1rem",
            fontWeight: "600",
            margin: "0 0 0.5rem 0",
          }}>
            Two-Factor Authentication
          </h3>
          <p style={{
            color: "#6B6B6B",
            fontSize: "0.95rem",
            margin: 0,
            lineHeight: 1.5,
          }}>
            Add an extra layer of security to your account by requiring a code from your authenticator app in addition to your password.
          </p>
        </div>
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "0.75rem",
        }}>
          <span style={{
            padding: "0.5rem 1rem",
            backgroundColor: twoFactorEnabled ? "#E6F3EC" : "#fee2e2",
            color: twoFactorEnabled ? "#065f46" : "#991b1b",
            borderRadius: "8px",
            fontSize: "0.875rem",
            fontWeight: "600",
          }}>
            {twoFactorEnabled ? "Enabled" : "Disabled"}
          </span>
        </div>
      </div>

      {twoFactorEnabled ? (
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "1rem",
          padding: "1rem",
          backgroundColor: "#E6F3EC",
          borderRadius: "8px",
          border: "1px solid #a7f3d0",
        }}>
          <div style={{ flex: 1 }}>
            <p style={{
              color: "#065f46",
              fontSize: "0.95rem",
              margin: 0,
              fontWeight: "500",
            }}>
              ✓ Two-factor authentication is active and protecting your account
            </p>
          </div>
          <button
            onClick={handleDisable2FA}
            disabled={disabling2FA}
            style={{
              padding: "0.75rem 1.5rem",
              backgroundColor: "#dc2626",
              color: "white",
              border: "none",
              borderRadius: "8px",
              fontSize: "0.9rem",
              fontWeight: "500",
              cursor: disabling2FA ? "not-allowed" : "pointer",
              opacity: disabling2FA ? 0.7 : 1,
            }}
          >
            {disabling2FA ? "Disabling..." : "Disable 2FA"}
          </button>
        </div>
      ) : (
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "1rem",
          padding: "1rem",
          backgroundColor: "#FFF1DC",
          borderRadius: "8px",
          border: "1px solid #F5D7A8",
        }}>
          <div style={{ flex: 1 }}>
            <p style={{
              color: "#92400e",
              fontSize: "0.95rem",
              margin: 0,
              fontWeight: "500",
            }}>
              ⚠ Your account is not protected by two-factor authentication
            </p>
          </div>
          <button
            onClick={() => setShow2FASetup(true)}
            style={{
              padding: "0.75rem 1.5rem",
              backgroundColor: colors.primaryBrown,
              color: "white",
              border: "none",
              borderRadius: "8px",
              fontSize: "0.9rem",
              fontWeight: "500",
              cursor: "pointer",
            }}
          >
            Enable 2FA
          </button>
        </div>
      )}
    </div>

    {/* Password Change Section */}
    <form onSubmit={handleSubmit}>
      <div style={{ display: "grid", gap: "2rem", maxWidth: "600px" }}>
        <div>
          <label
            style={{
              display: "block",
              color: colors.textBrown,
              fontWeight: "500",
              marginBottom: "0.75rem",
              fontSize: "0.95rem",
            }}
          >
            Current Password
          </label>
          <input
            type="password"
            name="currentPassword"
            value={formData.currentPassword}
            onChange={handleInputChange}
            style={{
              width: "100%",
              padding: "0.875rem 1rem",
              border: `1px solid ${colors.mediumBrown}`,
              borderRadius: "8px",
              fontSize: "1rem",
              backgroundColor: "white",
              color: colors.textBrown,
              outline: "none",
              transition: "all 0.2s ease",
              boxSizing: "border-box",
            }}
            onFocus={(e) => {
              e.target.style.borderColor = colors.primaryBrown
              e.target.style.boxShadow = `0 0 0 3px ${colors.primaryBrown}15`
            }}
            onBlur={(e) => {
              e.target.style.borderColor = colors.mediumBrown
              e.target.style.boxShadow = "none"
            }}
          />
        </div>

        <div>
          <label
            style={{
              display: "block",
              color: colors.textBrown,
              fontWeight: "500",
              marginBottom: "0.75rem",
              fontSize: "0.95rem",
            }}
          >
            New Password
          </label>
          <input
            type="password"
            name="newPassword"
            value={formData.newPassword}
            onChange={handleInputChange}
            style={{
              width: "100%",
              padding: "0.875rem 1rem",
              border: `1px solid ${colors.mediumBrown}`,
              borderRadius: "8px",
              fontSize: "1rem",
              backgroundColor: "white",
              color: colors.textBrown,
              outline: "none",
              transition: "all 0.2s ease",
              boxSizing: "border-box",
            }}
            onFocus={(e) => {
              e.target.style.borderColor = colors.primaryBrown
              e.target.style.boxShadow = `0 0 0 3px ${colors.primaryBrown}15`
            }}
            onBlur={(e) => {
              e.target.style.borderColor = colors.mediumBrown
              e.target.style.boxShadow = "none"
            }}
          />
        </div>

        <div>
          <label
            style={{
              display: "block",
              color: colors.textBrown,
              fontWeight: "500",
              marginBottom: "0.75rem",
              fontSize: "0.95rem",
            }}
          >
            Confirm New Password
          </label>
          <input
            type="password"
            name="confirmPassword"
            value={formData.confirmPassword}
            onChange={handleInputChange}
            style={{
              width: "100%",
              padding: "0.875rem 1rem",
              border: `1px solid ${colors.mediumBrown}`,
              borderRadius: "8px",
              fontSize: "1rem",
              backgroundColor: "white",
              color: colors.textBrown,
              outline: "none",
              transition: "all 0.2s ease",
              boxSizing: "border-box",
            }}
            onFocus={(e) => {
              e.target.style.borderColor = colors.primaryBrown
              e.target.style.boxShadow = `0 0 0 3px ${colors.primaryBrown}15`
            }}
            onBlur={(e) => {
              e.target.style.borderColor = colors.mediumBrown
              e.target.style.boxShadow = "none"
            }}
          />
        </div>
      </div>

      <div style={{ display: "flex", gap: "1rem", marginTop: "2.5rem" }}>
        <button
          type="button"
          style={{
            padding: "0.75rem 1.5rem",
            backgroundColor: "white",
            color: "#6B6B6B",
            border: `1px solid ${colors.mediumBrown}`,
            borderRadius: "8px",
            fontSize: "0.95rem",
            fontWeight: "500",
            cursor: "pointer",
            transition: "all 0.2s ease",
          }}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          style={{
            padding: "0.75rem 1.5rem",
            backgroundColor: colors.primaryBrown,
            color: "white",
            border: "none",
            borderRadius: "8px",
            fontSize: "0.95rem",
            fontWeight: "600",
            cursor: loading ? "not-allowed" : "pointer",
            transition: "all 0.2s ease",
            opacity: loading ? 0.7 : 1,
          }}
        >
          {loading ? "Saving..." : "Save changes"}
        </button>
      </div>
    </form>
  </div>
)}

          {(activeTab === "profile" || activeTab === "billing" || activeTab === "integrations") && (
            <div>
              <div style={{ marginBottom: "2rem" }}>
                <h2
                  style={{
                    color: colors.textBrown,
                    fontSize: "1.5rem",
                    fontWeight: "600",
                    marginBottom: "0.5rem",
                    letterSpacing: "-0.025em",
                  }}
                >
                  {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}
                </h2>
                <p
                  style={{
                    color: "#6B6B6B",
                    fontSize: "1rem",
                    margin: 0,
                  }}
                >
                  {activeTab === "profile" && "Manage your public profile information."}
                  {activeTab === "billing" && "Manage your billing and subscription settings."}
                  {activeTab === "integrations" && "Connect and manage third-party integrations."}
                </p>
              </div>
              <div
                style={{
                  padding: "3rem",
                  backgroundColor: colors.lightBrown,
                  borderRadius: "8px",
                  textAlign: "center",
                }}
              >
                <p style={{ color: colors.textBrown, fontSize: "1rem" }}>
                  {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} settings coming soon...
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div
        style={{
          backgroundColor: "white",
          borderRadius: "16px",
          boxShadow: "0 1px 3px rgba(0, 0, 0, 0.1)",
          overflow: "hidden",
          marginTop: "2rem",
        }}
      >
        <div
          style={{
            backgroundColor: "#fafafa",
            padding: "1.5rem 3rem",
            borderBottom: "1px solid #F1F1F1",
          }}
        >
          <h3
            style={{
              color: "#dc2626",
              fontSize: "1.25rem",
              fontWeight: "600",
              margin: 0,
              letterSpacing: "-0.025em",
            }}
          >
            Danger Zone
          </h3>
          <p
            style={{
              color: "#6B6B6B",
              fontSize: "0.95rem",
              margin: "0.5rem 0 0 0",
            }}
          >
            Deleting starts a 30-day countdown. For the first 7 days you can keep it with one click.
          </p>
        </div>

        <div style={{ padding: "3rem" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "1.5rem",
              padding: "1.5rem",
              backgroundColor: "#fef2f2",
              borderRadius: "8px",
              border: "1px solid #fecaca",
            }}
          >
            <div>
              <h4
                style={{
                  color: "#dc2626",
                  fontSize: "1rem",
                  fontWeight: "600",
                  margin: "0 0 0.25rem 0",
                }}
              >
                Delete Role
              </h4>
              <p
                style={{
                  color: "#6B6B6B",
                  fontSize: "0.9rem",
                  margin: 0,
                }}
              >
                Pick one or more roles to delete. Their details are removed after 30 days.
              </p>
            </div>
            <button
              onClick={() => setDeleteDialog("roles")}
              style={{
                padding: "0.75rem 1.5rem",
                backgroundColor: "#dc2626",
                color: "white",
                border: "none",
                borderRadius: "8px",
                fontSize: "0.9rem",
                fontWeight: "500",
                cursor: "pointer",
                transition: "background-color 0.2s ease",
              }}
            >
              Delete Role
            </button>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "1.5rem",
              backgroundColor: "#fef2f2",
              borderRadius: "8px",
              border: "1px solid #fecaca",
            }}
          >
            <div>
              <h4
                style={{
                  color: "#dc2626",
                  fontSize: "1rem",
                  fontWeight: "600",
                  margin: "0 0 0.25rem 0",
                }}
              >
                Delete Account
              </h4>
              <p
                style={{
                  color: "#6B6B6B",
                  fontSize: "0.9rem",
                  margin: 0,
                }}
              >
                Delete every role. Your personal details are removed after 30 days; anonymous figures stay in BIG’s insights.
              </p>
            </div>
            <button
              onClick={() => setDeleteDialog("account")}
              disabled={deleteLoading}
              style={{
                padding: "0.75rem 1.5rem",
                backgroundColor: "#dc2626",
                color: "white",
                border: "none",
                borderRadius: "8px",
                fontSize: "0.9rem",
                fontWeight: "500",
                cursor: deleteLoading ? "not-allowed" : "pointer",
                transition: "background-color 0.2s ease",
                opacity: deleteLoading ? 0.7 : 1,
              }}
            >
              {deleteLoading ? "Deleting..." : "Delete Account"}
            </button>
            <DeleteRolesDialog open={!!deleteDialog} preselectAll={deleteDialog === "account"} uid={auth.currentUser?.uid} onClose={() => setDeleteDialog(null)} />
          </div>

          {deleteMessage && (
            <div style={{ marginTop: "1rem" }}>
              <span
                style={{
                  color: deleteMessage.includes("Error") ? "#dc2626" : "#059669",
                  fontSize: "0.95rem",
                  fontWeight: "500",
                  padding: "0.75rem 1rem",
                  backgroundColor: deleteMessage.includes("Error") ? "#fef2f2" : "#f0fdf4",
                  borderRadius: "8px",
                  display: "inline-block",
                  border: `1px solid ${deleteMessage.includes("Error") ? "#fecaca" : "#bbf7d0"}`,
                }}
              >
                {deleteMessage}
              </span>
            </div>
          )}
        </div>
      </div>

      {showPopup && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            backdropFilter: "blur(4px)",
          }}
        >
          <div
            style={{
              backgroundColor: "white",
              padding: "2.5rem",
              borderRadius: "20px",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
              maxWidth: "450px",
              width: "90%",
            }}
          >
            <h3
              style={{
                color: colors.textBrown,
                fontSize: "1.5rem",
                fontWeight: "600",
                margin: "0 0 2rem 0",
                textAlign: "center",
                letterSpacing: "-0.025em",
              }}
            >
              Select a Role to Delete
            </h3>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "1rem",
                marginBottom: "2rem",
              }}
            >
              {userRoles.map((role) => (
                <button
                  key={role}
                  onClick={() => handleRoleClick(role)}
                  style={{
                    padding: "1rem 1.5rem",
                    backgroundColor: "#dc2626",
                    color: "white",
                    border: "none",
                    borderRadius: "12px",
                    fontWeight: "500",
                    cursor: "pointer",
                    transition: "all 0.2s ease",
                    fontSize: "1rem",
                  }}
                  onMouseOver={(e) => (e.target.style.backgroundColor = "#b91c1c")}
                  onMouseOut={(e) => (e.target.style.backgroundColor = "#dc2626")}
                >
                  {role}
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowPopup(false)}
              style={{
                width: "100%",
                padding: "1rem",
                backgroundColor: colors.lightBrown,
                color: colors.textBrown,
                border: "none",
                borderRadius: "12px",
                fontWeight: "500",
                cursor: "pointer",
                transition: "background-color 0.2s ease",
                fontSize: "1rem",
              }}
              onMouseOver={(e) => (e.target.style.backgroundColor = colors.mediumBrown)}
              onMouseOut={(e) => (e.target.style.backgroundColor = colors.lightBrown)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    
{TEAM_MEMBERS_ENABLED && showAddMemberModal && (
  <div style={{
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
    backdropFilter: "blur(4px)",
  }}>
    <div style={{
      backgroundColor: "white",
      padding: "2.5rem",
      borderRadius: "20px",
      boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
      maxWidth: "900px",
      width: "90%",
      maxHeight: "90vh",
      overflowY: "auto",
    }}>
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: "1.5rem",
      }}>
        <h3 style={{
          color: colors.textBrown,
          fontSize: "1.5rem",
          fontWeight: "600",
          margin: 0,
        }}>
          Invite Team Member
        </h3>
        <button
          onClick={() => {
            setShowAddMemberModal(false);
            setInviteEmail("");
            setInviteError("");
            setInviteSuccess("");
          }}
          style={{
            background: "none",
            border: "none",
            fontSize: "1.5rem",
            color: "#6B6B6B",
            cursor: "pointer",
            padding: "0.5rem",
          }}
        >
          ×
        </button>
      </div>

      <div style={{ marginBottom: "1.5rem" }}>
        <label style={{
          display: "block",
          color: colors.textBrown,
          fontWeight: "500",
          marginBottom: "0.5rem",
          fontSize: "0.95rem",
        }}>
          Email Address
        </label>
        <input
          type="email"
          placeholder="team.member@example.com"
          value={inviteEmail}
          onChange={(e) => setInviteEmail(e.target.value)}
          style={{
            width: "100%",
            padding: "0.875rem 1rem",
            border: `1px solid ${colors.mediumBrown}`,
            borderRadius: "8px",
            fontSize: "1rem",
            backgroundColor: "white",
            color: colors.textBrown,
            outline: "none",
            boxSizing: "border-box",
          }}
        />
      </div>

      <div style={{ marginBottom: "1.5rem" }}>
        <label style={{
          display: "block",
          color: colors.textBrown,
          fontWeight: "500",
          marginBottom: "0.5rem",
          fontSize: "0.95rem",
        }}>
          Role
        </label>
        <select
          value={inviteRole}
          onChange={(e) => {
            const role = e.target.value
            setInviteRole(role)
            setInviteAccessPermissions(createDefaultSmeAccessPermissions(role))
          }}
          style={{
            width: "100%",
            padding: "0.875rem 1rem",
            border: `1px solid ${colors.mediumBrown}`,
            borderRadius: "8px",
            fontSize: "1rem",
            backgroundColor: "white",
            color: colors.textBrown,
            outline: "none",
          }}
        >
          <option value="employee">Employee</option>
          <option value="manager">Manager</option>
          <option value="companyadmin">Admin</option>
          <option value="viewer">Viewer</option>
        </select>
      </div>

      <SmeAccessEditor
        value={inviteAccessPermissions}
        onChange={setInviteAccessPermissions}
      />

      {inviteError && (
        <div style={{
          padding: "0.75rem 1rem",
          backgroundColor: "#fef2f2",
          color: "#dc2626",
          borderRadius: "8px",
          marginBottom: "1rem",
          fontSize: "0.95rem",
        }}>
          {inviteError}
        </div>
      )}

      {inviteSuccess && (
        <div style={{
          padding: "0.75rem 1rem",
          backgroundColor: "#f0fdf4",
          color: "#059669",
          borderRadius: "8px",
          marginBottom: "1rem",
          fontSize: "0.95rem",
        }}>
          {inviteSuccess}
        </div>
      )}

      <div style={{ display: "flex", gap: "1rem", marginTop: "1.5rem" }}>
        <button
          onClick={() => {
            setShowAddMemberModal(false);
            setInviteEmail("");
            setInviteError("");
            setInviteSuccess("");
          }}
          style={{
            flex: 1,
            padding: "0.875rem",
            backgroundColor: colors.lightBrown,
            color: colors.textBrown,
            border: "none",
            borderRadius: "8px",
            fontSize: "0.95rem",
            fontWeight: "500",
            cursor: "pointer",
          }}
        >
          Cancel
        </button>
        <button
          onClick={handleInviteMember}
          disabled={inviteLoading}
          style={{
            flex: 2,
            padding: "0.875rem",
            backgroundColor: colors.primaryBrown,
            color: "white",
            border: "none",
            borderRadius: "8px",
            fontSize: "0.95rem",
            fontWeight: "500",
            cursor: inviteLoading ? "not-allowed" : "pointer",
            opacity: inviteLoading ? 0.7 : 1,
          }}
        >
          {inviteLoading ? "Sending..." : "Send Invitation"}
        </button>
      </div>
    </div>
  </div>
)}


{toast.show && (
  <div style={{
    position: "fixed",
    bottom: "20px",
    right: "20px",
    padding: "12px 20px",
    backgroundColor: toast.type === "success" ? "#2E7D5B" : "#ef4444",
    color: "white",
    borderRadius: "8px",
    fontSize: "14px",
    fontWeight: "500",
    boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
    zIndex: 1000,
    animation: "slideIn 0.3s ease-out"
  }}>
    {toast.message}
  </div>
)}


<style>{`
  @keyframes slideIn {
    from {
      transform: translateX(100%);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }
`}</style>

{show2FASetup && (
  <TwoFactorSetup
    isOpen={show2FASetup}
    onClose={() => setShow2FASetup(false)}
    onSuccess={handle2FASetupSuccess}
  />
)}
    </div>
    
  )
}
"use client";

import { useState, useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../../firebaseConfig";
import { getAuth } from "firebase/auth";
import { db } from "../../firebaseConfig";
import { collection, query, where, getDocs, doc, getDoc, addDoc, serverTimestamp } from "firebase/firestore";
import { SupplierFlowPipeline } from "./supplier-flow-pipeline";
import SupplierTabbedTables from "./supplier-tabbed-tables";
import styles from "./supplier.module.css";
import { X, ArrowRight } from 'lucide-react';
import { getFunctions, httpsCallable } from "firebase/functions";
import { resolveApplicationScope } from "../../utils/application-scope";

const onboardingSteps = [
  {
    title: "Welcome to Supplier Matching",
    content: "This page helps you discover and connect with reliable suppliers and service providers who can support your organisation's operations.",
    icon: "🔧",
  },
  {
    title: "Supplier Pipeline",
    content: "Track your supplier sourcing and procurement process from initial inquiry to contract signing and ongoing partnerships.",
    icon: "📊",
  },
  {
    title: "Supplier Insights",
    content: "Get valuable analytics about supplier performance, service quality, and successful procurement patterns to optimize your sourcing.",
    icon: "📈",
  },
  {
    title: "Find Your Suppliers",
    content: "Use filters to discover suppliers based on service type, location, ratings, and specific business requirements.",
    icon: "🤝",
  },
];

// Consistent header styles with underline
const headerStyle = {
  fontSize: 'clamp(1.2rem, 3vw, 1.5rem)',
  color: '#1C1C1C',
  fontWeight: '600',
  margin: '0 0 20px 0',
  fontFamily: 'inherit',
  paddingBottom: '8px',
}

export default function SupplierMatchesPage() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [showWelcomePopup, setShowWelcomePopup] = useState(false);
  const [contactedSuppliers, setContactedSuppliers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [filteredSuppliers, setFilteredSuppliers] = useState([]);
  const [currentOnboardingStep, setCurrentOnboardingStep] = useState(0);
  const [allSuppliers, setAllSuppliers] = useState([]);
  const [defaultActiveTab, setDefaultActiveTab] = useState("my-matches"); // Set default to my-matches

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setAuthChecked(true);
        return;
      }

      try {
        const scope = await resolveApplicationScope(firebaseUser);
        const targetUid = scope?.matchUserId || firebaseUser.uid;
        const isInvestorView = sessionStorage.getItem("investorViewMode") === "true";
        setUser(
          targetUid === firebaseUser.uid
            ? firebaseUser
            : { ...firebaseUser, uid: targetUid, ...(isInvestorView ? { isViewOnly: true } : {}) }
        );
      } catch (error) {
        console.error("Failed to resolve supplier match profile:", error);
        setUser(firebaseUser);
      }
      setAuthChecked(true);
    });
    return () => unsubscribe();
  }, []);

  const getUserSpecificKey = (baseKey) => {
    const userId = user?.uid || "guest";
    return `${baseKey}_${userId}`;
  };

  useEffect(() => {
    const fetchContactedSuppliers = async () => {
      const targetUid = user?.uid;
      if (!targetUid) return;

      const q = query(
        collection(db, "supplierApplications"),
        where("customerId", "==", targetUid)
      );
      const snapshot = await getDocs(q);
      const contacted = snapshot.docs.map(doc => doc.data().supplierId);
      setContactedSuppliers(contacted);
    };

    fetchContactedSuppliers();
  }, [user]);

  // Check for popup display
  useEffect(() => {
    if (!authChecked) return;

    const storageKey = getUserSpecificKey("hasSeenSupplierPopup");
    const seenPopup = localStorage.getItem(storageKey) === "true";

    if (!seenPopup) {
      setShowWelcomePopup(true);
      localStorage.setItem(storageKey, "true");
    }
  }, [authChecked, user]);

  const closePopup = () => {
    setShowWelcomePopup(false);
    setCurrentOnboardingStep(0);
  };

  const handleNextStep = () => {
    if (currentOnboardingStep < onboardingSteps.length - 1) {
      setCurrentOnboardingStep(currentOnboardingStep + 1);
    } else {
      closePopup();
    }
  };

  const handleSupplierContacted = async (supplier) => {
  const supplierId = supplier?.id;
  if (!supplierId) return;

  if (!contactedSuppliers.includes(supplierId)) {
    setContactedSuppliers(prev => [...prev, supplierId]);
  }

  try {
    const auth = getAuth();
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    // 1. Fetch SMSE (Customer) Profile
    let customerName = "Unknown Customer";
    let customerLocation = "Not specified";
    let customerType = "Not specified";
    let customerSector = "Not specified";
    let customerEmail = null;  // ✅ DECLARE OUTSIDE

    try {
      const cSnap = await getDoc(doc(db, "universalProfiles", currentUser.uid));
      if (cSnap.exists()) {
        const cData = cSnap.data() || {};
        const entityOverview = cData.entityOverview || {};
        const contactDetails = cData.contactDetails || {};
        customerName = entityOverview.tradingName || entityOverview.registeredName || customerName;
        customerLocation = entityOverview.location || customerLocation;
        customerType = entityOverview.entityType || customerType;
        customerSector = entityOverview.economicSectors?.[0] || customerSector;
        customerEmail = contactDetails.email || cData.email || currentUser.email;
      }
    } catch (err) {
      console.error("Failed to fetch customer profile:", err);
    }

    // 2. Prepare outreach document
    const supplierName = supplier.entityOverview?.tradingName || 
                         supplier.entityOverview?.registeredName || 
                         supplier.name || 
                         "Unnamed Supplier";
    
    // ✅ DECLARE supplierEmail OUTSIDE
    let supplierEmail = null;
    try {
      const sSnap = await getDoc(doc(db, "universalProfiles", supplierId));
      if (sSnap.exists()) {
        const sData = sSnap.data() || {};
        supplierEmail = sData.contactDetails?.email || sData.email;
      }
    } catch (err) {
      console.error("Failed to fetch supplier email:", err);
    }

    const payload = {
      applicationSource: "supplier-directory",
      status: "Pending",
      matchPercentage: supplier.matchPercentage || supplier.finalScore || 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      
      customerId: currentUser.uid,
      customerName: customerName,
      customerLocation: customerLocation,
      customerType: customerType,
      customerSector: customerSector,

      supplierId: supplierId,
      supplierName: supplierName,
      supplierLocation: supplier.entityOverview?.location || supplier.location || "Not specified",
      supplierType: supplier.entityOverview?.entityType || "Not specified",
      supplierSector: supplier.entityOverview?.economicSectors?.[0] || "Not specified",

      currentStage: "Contact Initiated",
      nextStage: "Proposal Sent",
      lastActivity: new Date().toISOString(),
    };

    // 3. Add document to supplierApplications
    await addDoc(collection(db, "supplierApplications"), payload);

    // ✅ 4. SEND IN-APP MESSAGE TO SUPPLIER
    try {
      const supplierMessageContent = `Dear ${supplierName},

We are pleased to inform you that ${customerName} has expressed interest in your services through the BIG Marketplace Africa.

📋 Application Details:
- Customer: ${customerName}
- Location: ${customerLocation || "Not specified"}
- Match Score: ${payload.matchPercentage}%

Please log into your BIG Marketplace Africa account to view the complete application details and respond to this opportunity.

Best regards,
BIG Marketplace Africa Team`;

   await addDoc(collection(db, "messages"), {
        to: supplierId,
        toName: supplierName,
        from: currentUser.uid,
        fromName: "BIG Marketplace", 
        subject: `📋 New Customer Interest from ${customerName}`,
        content: supplierMessageContent,
        date: new Date().toISOString(),
        read: false,
        type: "inbox",  
        applicationId: payload.id || `app_${Date.now()}`,
        linkTo: "/opportunities/customers",
      });
      
      
      console.log("✅ In-app message sent to supplier:", supplierName);
    } catch (messageError) {
      console.error("❌ Failed to send in-app message to supplier:", messageError);
    }

    // ✅ 5. SEND EMAIL TO SUPPLIER
    if (supplierEmail) {
      try {
        const functions = getFunctions();
        const sendSupplierInterestEmail = httpsCallable(functions, 'sendSupplierInterestEmail');

        await sendSupplierInterestEmail({
          to: supplierEmail,
          name: supplierName,
          customerName: customerName,
          customerLocation: customerLocation || "Not specified",
          customerSector: customerSector || "Not specified",
          matchPercentage: payload.matchPercentage || 0,
          applicationId: payload.id || `app_${Date.now()}`,
          linkTo: "https://www.bigmarketplace.africa/supplier/applications"
        });
        
        console.log("✅ Supplier interest email sent to:", supplierEmail);
      } catch (emailError) {
        console.error("❌ Failed to send supplier interest email:", emailError);
      }
    } else {
      console.warn("⚠️ No supplier email found, skipping email");
    }

      // ✅ 5. SEND CONFIRMATION IN-APP MESSAGE TO CUSTOMER
    try {
      const customerConfirmationContent = `Dear ${customerName},

Your interest in ${supplierName} has been sent successfully!

📋 Details:
- Supplier: ${supplierName}
- Location: ${supplier.entityOverview?.location || "Not specified"}
- Match Score: ${payload.matchPercentage}%

You will be notified when ${supplierName} responds to your interest.

Best regards,
BIG Marketplace Africa Team`;

      await addDoc(collection(db, "messages"), {
        to: currentUser.uid,
        toName: customerName,
        from: currentUser.uid,
        fromName: "BIG Marketplace",
        subject: `✅ Interest Sent to ${supplierName}`,
        content: customerConfirmationContent,
        date: new Date().toISOString(),
        read: false,
        type: "inbox",
        applicationId: payload.id || `app_${Date.now()}`,
        linkTo: "/requests/products-services",
      });
      
      console.log("✅ In-app confirmation sent to customer:", customerName);
    } catch (messageError) {
      console.error("❌ Failed to send in-app confirmation to customer:", messageError);
    }

    // ✅ 6. SEND CONFIRMATION EMAIL TO CUSTOMER
    if (customerEmail) {
      try {
        const functions = getFunctions();
        const sendCustomerConfirmationEmail = httpsCallable(functions, 'sendCustomerConfirmationEmail');

        await sendCustomerConfirmationEmail({
          to: customerEmail,
          name: customerName,
          supplierName: supplierName,
          matchPercentage: payload.matchPercentage || 0,
          applicationId: payload.id || `app_${Date.now()}`,
          linkTo: "https://www.bigmarketplace.africa/customer/applications"
        });
        
        console.log("✅ Customer confirmation email sent to:", customerEmail);
      } catch (emailError) {
        console.error("❌ Failed to send customer confirmation email:", emailError);
      }
    }

    // ✅ 7. Dispatch notification
    const notificationMessage = `Contact request to ${supplierName} sent successfully`;
    const event = new CustomEvent("newNotification", {
      detail: {
        message: notificationMessage,
        type: "success",
        timestamp: new Date().toISOString(),
      },
      bubbles: true,
      cancelable: true,
      composed: true,
    });
    window.dispatchEvent(event);

  } catch (err) {
    console.error("Failed to contact supplier:", err);
    setContactedSuppliers(prev => prev.filter(id => id !== supplierId));
    throw err;
  }
};
  // Function to update the suppliers list from child component
  const handleSuppliersUpdate = (allSuppliersList, filteredSuppliersList) => {
    setAllSuppliers(allSuppliersList);
    setFilteredSuppliers(filteredSuppliersList);
  };

  if (!authChecked) {
    return (
      <div
        style={{
          width: '100%',
          minHeight: '100vh',
          maxWidth: '100vw',
          overflowX: 'hidden',
          margin: '0',
          boxSizing: 'border-box',
          position: 'relative',
          backgroundImage: "url('../../assets/BiGBackround.png')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          backgroundAttachment: 'fixed'
        }}
        className={styles.loadingContainer}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            minHeight: '200px',
            fontSize: 'clamp(1rem, 2vw, 1.2rem)',
            color: '#666'
          }}
        >
          <p>Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div
      style={{
        width: '100%',
        minHeight: '100vh',
        maxWidth: '100vw',
        overflowX: 'hidden',
        boxSizing: 'border-box',
        position: 'relative',
        backgroundImage: "url('../../assets/BiGBackround.png')",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundAttachment: 'fixed'
      }}
      className={styles.pageContainer}
    >
      {/* Global styles for consistent headers and animations */}
      <style>{`
        :global(.${styles.sectionCard} h1),
        :global(.${styles.sectionCard} h2),
        :global(.${styles.sectionCard} h3),
        :global(.${styles.sectionCard} h4),
        :global(.${styles.sectionCard} h5),
        :global(.${styles.sectionCard} h6) {
          font-size: clamp(1.2rem, 3vw, 1.5rem) !important;
          color: #1C1C1C !important;
          font-weight: 600 !important;
          margin: 0 0 16px 0 !important;
        }

        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(30px) scale(0.95);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        
        @keyframes bounce {
          from { transform: translateY(0px); }
          to { transform: translateY(-5px); }
        }
        
        .popup-overlay {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background-color: rgba(0, 0, 0, 0.7);
          display: flex;
          justify-content: center;
          align-items: center;
          z-index: 1000;
          animation: fadeIn 0.3s ease-out;
          padding: 20px;
          box-sizing: border-box;
        }
        
        .popup-content {
          background-color: white;
          border-radius: 12px;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);
          width: 90%;
          max-width: 500px;
          position: relative;
          overflow: hidden;
          animation: slideUp 0.4s ease-out;
        }
        
        .close-button {
          position: absolute;
          top: 15px;
          right: 15px;
          background: none;
          border: none;
          cursor: pointer;
          color: #666;
          z-index: 10;
          transition: color 0.2s;
          padding: 5px;
        }
        
        .close-button:hover {
          color: #333;
        }
        
        .popup-inner {
          padding: clamp(20px, 5vw, 40px) clamp(15px, 4vw, 30px);
          text-align: center;
          background: linear-gradient(135deg, #F6F5F2 0%, #E4E4E4 100%);
        }
        
        .popup-icon {
          font-size: clamp(32px, 6vw, 48px);
          margin-bottom: 20px;
          animation: bounce 1s ease infinite alternate;
        }
        
        .progress-dots {
          display: flex;
          justify-content: center;
          margin: 30px 0;
          gap: 8px;
        }
        
        .progress-dot {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background-color: #e0e0e0;
          transition: background-color 0.3s, transform 0.3s;
        }
        
        .progress-dot.active {
          background-color: #6B6B6B;
          transform: scale(1.3);
        }
        
        .button-container {
          display: flex;
          justify-content: space-between;
          margin-top: 20px;
          gap: 10px;
          flex-wrap: wrap;
        }
        
        .btn {
          padding: 12px 24px;
          border-radius: 8px;
          cursor: pointer;
          font-size: clamp(0.8rem, 2vw, 0.9rem);
          fontWeight: 500;
          transition: all 0.2s;
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-width: 120px;
        }
        
        .btn-secondary {
          border: 2px solid #6B6B6B;
          background: transparent;
          color: #6B6B6B;
        }
        
        .btn-secondary:hover {
          background: #6B6B6B;
          color: white;
        }
        
        .btn-primary {
          border: none;
          background: #6B6B6B;
          color: white;
        }
        
        .btn-primary:hover {
          background: #4A3B34;
          transform: translateY(-1px);
        }

        @media (max-width: 480px) {
          .button-container {
            flex-direction: column;
          }
          
          .btn {
            flex: none;
            width: 100%;
          }
        }
      `}</style>

      {showWelcomePopup && (
        <div className="popup-overlay">
          <div className="popup-content">
            <button className="close-button" onClick={closePopup}>
              <X size={24} />
            </button>
            <div className="popup-inner">
              <div className="popup-icon">
                {onboardingSteps[currentOnboardingStep].icon}
              </div>
              <h2 style={{
                ...headerStyle,
                marginBottom: '15px'
              }}>
                {onboardingSteps[currentOnboardingStep].title}
              </h2>
              <p style={{
                marginBottom: '15px',
                color: '#1C1C1C',
                lineHeight: '1.6',
                margin: '0 0 15px 0',
                fontSize: 'clamp(0.9rem, 2vw, 1rem)'
              }}>
                {onboardingSteps[currentOnboardingStep].content}
              </p>
              <div className="progress-dots">
                {onboardingSteps.map((_, index) => (
                  <div
                    key={index}
                    className={`progress-dot ${index === currentOnboardingStep ? 'active' : ''}`}
                  />
                ))}
              </div>
              <div className="button-container">
                <button className="btn btn-secondary" onClick={closePopup}>
                  Skip
                </button>
                <button className="btn btn-primary" onClick={handleNextStep}>
                  {currentOnboardingStep < onboardingSteps.length - 1 ? "Next" : "Get Started"} <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div
        style={{
          width: '100%',
          maxWidth: '100%',
          padding: '0',
          margin: '0',
          boxSizing: 'border-box'
        }}
        className={styles.contentWrapper}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '100%',
            padding: '5px 20px 2px 20px',
            margin: '0 0 5px 0',
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            borderRadius: '8px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
            boxSizing: 'border-box',
            backdropFilter: 'blur(10px)'
          }}
          className={`${styles.sectionCard} ${styles.pipelineSection} ${styles.pipelineCard}`}
        >
          <div
            style={{
              width: '100%',
              overflow: 'hidden'
            }}
            className={styles.sectionContent}
          >
         
            <SupplierFlowPipeline
              suppliers={allSuppliers}
              filteredSuppliers={filteredSuppliers}
              contactedSuppliers={contactedSuppliers}
            />
          </div>
        </div>

        <div
          style={{
            width: '100%',
            maxWidth: '100%',
            padding: '20px',
            margin: '0 0 20px 0',
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            borderRadius: '8px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
            boxSizing: 'border-box',
            backdropFilter: 'blur(10px)'
          }}
          className={`${styles.sectionCard} ${styles.tableSection} ${styles.tableCard}`}
        >
          <SupplierTabbedTables
            onSupplierContacted={handleSupplierContacted}
            onSuppliersUpdate={handleSuppliersUpdate}
            defaultActiveTab="my-matches" 
            contactedSuppliers={contactedSuppliers}

          />
        </div>
      </div>
    </div>
  );
}
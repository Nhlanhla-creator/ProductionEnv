"use client"
import { useState, useEffect } from "react"
import { v4 as uuidv4 } from "uuid"
import { getAuth } from "firebase/auth"
import { collection, getFirestore, query, where, getDocs, doc, getDoc, setDoc, updateDoc, addDoc } from "firebase/firestore"
import { useNavigate } from "react-router-dom"
import { 
  Check, 
  X, 
  Ticket, 
  Award, 
  Users,
  Calendar,
  Clock,
  CheckCircle,
  AlertCircle 
} from "lucide-react"
import { colors } from "../../shared/theme"
import { 
  getPlanData, 
  getFeatureOrder, 
  getPlanOrder, 
  getCardBackgrounds,
  getDefaultUserData,
  getFreePlanKey,
  getPopularPlanKey,
  getAddOns
} from "../../config/subscriptionsConfig"

// Mock functions for testing without backend communication
const createMockSubscriptionCheckout = async (
  amount,
  currency,
  userId,
  planName,
  billingCycle,
  actionType = "subscription",
  userType = "investor"
) => {
  console.log("🔄 [MOCK] Creating subscription checkout:", { 
    amount, currency, userId, planName, billingCycle, actionType, userType 
  })

  await new Promise(resolve => setTimeout(resolve, 1000))

  return {
    success: true,
    checkoutId: `mock_checkout_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    message: "Mock subscription checkout created successfully",
    data: {
      amount,
      currency,
      planName,
      billingCycle,
      userType,
      isMock: true
    }
  }
}

const createMockOneTimeCheckout = async (
  amount,
  currency,
  userId,
  itemName,
  itemId,
  actionType = "addon",
  userType = "investor"
) => {
  console.log("💳 [MOCK] Creating one-time checkout for add-on:", { 
    amount, currency, userId, itemName, itemId, actionType, userType 
  })

  await new Promise(resolve => setTimeout(resolve, 800))

  return {
    success: true,
    checkoutId: `mock_addon_checkout_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    message: "Mock add-on checkout created successfully",
    data: {
      amount,
      itemName,
      itemId,
      userType,
      isMock: true
    }
  }
}

// Mock Firebase save function
const saveToFirebaseMock = async (record) => {
  console.log("💾 [MOCK] Saving to Firebase:", record)
  await new Promise(resolve => setTimeout(resolve, 500))
  return { success: true, id: uuidv4(), isMock: true }
}

// Mock update current plan function
const updateCurrentPlanMock = async (planName, cycle, additionalData = {}) => {
  console.log("🔄 [MOCK] Updating current plan:", { planName, cycle, additionalData })
  await new Promise(resolve => setTimeout(resolve, 500))
  return { success: true, isMock: true }
}

// Mock cancel subscription function
const cancelSubscriptionMock = async (subscriptionData) => {
  console.log("❌ [MOCK] Cancelling subscription:", subscriptionData)
  await new Promise(resolve => setTimeout(resolve, 800))
  return { success: true, message: "Mock subscription cancelled successfully", isMock: true }
}

const ReusableSubscriptionMock = ({ 
  userType = "investor",
  sidebarOpen = true, 
  sidebarWidth = 280, 
  onSidebarToggle,
  showAddOns = false,
  customTitle = null,
  customSubtitle = null
}) => {
  const auth = getAuth()
  const db = getFirestore()
  const user = auth.currentUser
  const navigate = useNavigate()

  // Enhanced state for subscription management
  const [currentSubscription, setCurrentSubscription] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isExistingUser, setIsExistingUser] = useState(false)
  const [upgradeDowngradeAction, setUpgradeDowngradeAction] = useState(null)
  const [showPlanChangeConfirm, setShowPlanChangeConfirm] = useState(false)
  const [showDowngradeOptions, setShowDowngradeOptions] = useState(false)
  const [showAddOnModal, setShowAddOnModal] = useState(false)
  const [selectedAddOn, setSelectedAddOn] = useState(null)
  const [hoveredPlan, setHoveredPlan] = useState(null)
  const [paymentProcessing, setPaymentProcessing] = useState(false)
  const [checkoutId, setCheckoutId] = useState(null)
  const [showCheckout, setShowCheckout] = useState(false)
  const [mockSuccess, setMockSuccess] = useState(false)

  // Voucher state
  const [showVoucherInput, setShowVoucherInput] = useState(false)
  const [voucherCode, setVoucherCode] = useState("")
  const [voucherMessage, setVoucherMessage] = useState("")
  const [voucherMessageType, setVoucherMessageType] = useState("") // "success" or "error"
  const [validatingVoucher, setValidatingVoucher] = useState(false)
  const [appliedVoucher, setAppliedVoucher] = useState(null)

  // Get configuration based on user type
  const plans = getPlanData(userType)
  const featureOrder = getFeatureOrder(userType)
  const planOrder = getPlanOrder(userType)
  const cardBackgrounds = getCardBackgrounds(userType)
  const defaultData = getDefaultUserData(userType)
  const freePlanKey = getFreePlanKey(userType)
  const popularPlanKey = getPopularPlanKey(userType)
  const addOns = showAddOns ? getAddOns(userType) : []

  const [selectedPlan, setSelectedPlan] = useState(freePlanKey)
  const [billingCycle, setBillingCycle] = useState("monthly")
  const [email, setEmail] = useState(defaultData.email)
  const [fullName, setFullName] = useState(defaultData.fullName)
  const [companyName, setCompanyName] = useState("")
  const [history, setHistory] = useState([])
  const [errors, setErrors] = useState({})

  // Internal sidebar state
  const [internalSidebarOpen, setInternalSidebarOpen] = useState(true)
  const [internalSidebarWidth, setInternalSidebarWidth] = useState(280)

  // Detect whether the global sidebar is collapsed (body class)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  useEffect(() => {
    const checkSidebarState = () => {
      setIsSidebarCollapsed(document.body.classList.contains("sidebar-collapsed"))
    }

    checkSidebarState()

    const observer = new MutationObserver(checkSidebarState)
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"] })

    return () => observer.disconnect()
  }, [])

  // Use props if provided, otherwise use internal state
  const currentSidebarOpen = sidebarOpen !== undefined ? sidebarOpen : internalSidebarOpen
  const currentSidebarWidth = sidebarWidth !== undefined ? sidebarWidth : internalSidebarWidth

  // Helper function to check if user is new (for trial eligibility)
  const isNewUser = () => {
    return !isExistingUser || !currentSubscription || 
           currentSubscription.plan === plans[freePlanKey].name
  }

  // Helper function to safely get plan name based on user type
  const getCurrentPlanKey = () => {
    if (!currentSubscription || !currentSubscription.plan) {
      return freePlanKey
    }

    const currentPlanName = currentSubscription.plan
    
    // Find matching plan key
    for (const [key, plan] of Object.entries(plans)) {
      if (plan.name === currentPlanName) {
        return key
      }
    }

    // Default to free plan for any invalid plan
    return freePlanKey
  }

  // Helper function to get the correct plan display name
  const getCurrentPlanDisplayName = () => {
    const planKey = getCurrentPlanKey()
    return plans[planKey]?.name || plans[freePlanKey].name
  }

  // Helper function to get the correct plan amount for display
  const getCurrentPlanAmount = () => {
    if (!currentSubscription) return 0

    const planKey = getCurrentPlanKey()
    const cycle = currentSubscription?.cycle || "monthly"

    if (!plans[planKey]) {
      console.warn(`Plan "${planKey}" not found, defaulting to ${freePlanKey}`)
      return 0
    }

    return plans[planKey]?.price?.[cycle] || 0
  }

  // MOCK: Load user subscription data from mock
  const loadUserSubscription = async (userId) => {
    console.log(`🔍 [MOCK] Loading ${userType} subscription for user:`, userId)
    setIsLoading(true)

    try {
      // First, check user document for current subscription
      const userRef = doc(db, "users", userId)
      const userDoc = await getDoc(userRef)

      if (userDoc.exists()) {
        const userData = userDoc.data()
        console.log("👤 User data:", userData)

        if (userData.currentSubscription && userData.currentSubscription.plan) {
          console.log("✅ Found current subscription in user doc:", userData.currentSubscription)

          // Check if subscription came from a voucher
          const source = userData.currentSubscription.source || "direct_payment"
          const voucherId = userData.currentSubscription.voucherId || null
          const voucherCode = userData.currentSubscription.voucherCode || null

          const subscriptionFromUser = {
            id: `user_${userId}`,
            plan: userData.currentSubscription.plan,
            status: userData.currentSubscription.status || "Success",
            amount: userData.currentSubscription.amount || 0,
            cycle: userData.currentSubscription.cycle || "monthly",
            createdAt: userData.currentSubscription.lastUpdated || userData.subscriptionUpdatedAt,
            userId: userId,
            transactionRef: userData.currentSubscription.transactionRef,
            autoRenew: userData.currentSubscription.autoRenew || false,
            isTrialPeriod: userData.currentSubscription.isTrialPeriod || false,
            originalAmount: userData.currentSubscription.originalAmount,
            trialStartDate: userData.currentSubscription.trialStartDate,
            trialEndDate: userData.currentSubscription.trialEndDate,
            source: source,
            voucherId: voucherId,
            voucherCode: voucherCode
          }

          setCurrentSubscription(subscriptionFromUser)
          setIsExistingUser(true)

          const planKey = getCurrentPlanKey()
          setSelectedPlan(planKey)
          console.log("✅ Set subscription from user document")
          setIsLoading(false)
          return
        }
      }

      // If no subscription found, create mock subscription data
      console.log("No subscription found, creating mock data")
      await new Promise(resolve => setTimeout(resolve, 800))

      const mockSubscription = {
        id: `mock_sub_${userId}`,
        plan: plans[freePlanKey].name,
        status: "Success",
        amount: 0,
        cycle: "monthly",
        createdAt: new Date().toISOString(),
        userId: userId,
        transactionRef: `mock_trans_${Date.now()}`,
        autoRenew: false,
        isTrialPeriod: false,
        isMock: true
      }

      setCurrentSubscription(mockSubscription)
      setIsExistingUser(true)
      setSelectedPlan(getCurrentPlanKey())

      const mockHistory = [
        {
          id: `mock_hist_${userId}_1`,
          plan: mockSubscription.plan,
          status: "Success",
          amount: mockSubscription.amount,
          cycle: mockSubscription.cycle,
          createdAt: mockSubscription.createdAt,
          userId: userId,
          action: "new_subscription",
          isMock: true
        }
      ]

      setHistory(mockHistory)
      
      console.log("✅ [MOCK] Loaded mock subscription:", mockSubscription)
    } catch (error) {
      console.error("❌ [MOCK] Error loading mock subscription:", error)
    } finally {
      setIsLoading(false)
    }
  }

  // ==================== VOUCHER REDEMPTION FUNCTIONS ====================

  // Validate voucher code
  const validateVoucher = async () => {
    if (!voucherCode.trim()) {
      setVoucherMessage("Please enter a voucher code")
      setVoucherMessageType("error")
      return
    }

    const auth = getAuth()
    const user = auth.currentUser

    if (!user) {
      setVoucherMessage("Please log in to redeem a voucher")
      setVoucherMessageType("error")
      return
    }

    setValidatingVoucher(true)
    setVoucherMessage("")
    setVoucherMessageType("")

    try {
      // Find voucher by code
      const vouchersRef = collection(db, "vouchers")
      const q = query(vouchersRef, where("voucherCodes", "array-contains", voucherCode.toUpperCase()))
      const querySnapshot = await getDocs(q)

      if (querySnapshot.empty) {
        setVoucherMessage("Invalid voucher code")
        setVoucherMessageType("error")
        setValidatingVoucher(false)
        return
      }

      const voucherDoc = querySnapshot.docs[0]
      const voucherData = { id: voucherDoc.id, ...voucherDoc.data() }

      // Check if voucher is expired
      if (voucherData.expiresAt && new Date(voucherData.expiresAt) < new Date()) {
        setVoucherMessage("This voucher has expired")
        setVoucherMessageType("error")
        setValidatingVoucher(false)
        return
      }

      // Check if voucher is still active
      if (voucherData.status !== "active") {
        setVoucherMessage("This voucher is no longer active")
        setVoucherMessageType("error")
        setValidatingVoucher(false)
        return
      }

      // Check if there are remaining seats
      if (voucherData.remainingSeats <= 0) {
        setVoucherMessage("All seats for this voucher have been redeemed")
        setVoucherMessageType("error")
        setValidatingVoucher(false)
        return
      }

      // Check if this user has already redeemed a seat from this voucher
      const alreadyRedeemed = voucherData.redeemedSeats?.some(
        seat => seat.userId === user.uid
      )

      if (alreadyRedeemed) {
        setVoucherMessage("You have already redeemed a seat from this voucher")
        setVoucherMessageType("error")
        setValidatingVoucher(false)
        return
      }

      // Check if this specific code has been used
      const codeRedeemed = voucherData.redeemedSeats?.some(
        seat => seat.code === voucherCode.toUpperCase()
      )

      if (codeRedeemed) {
        setVoucherMessage("This voucher code has already been used")
        setVoucherMessageType("error")
        setValidatingVoucher(false)
        return
      }

      // Get the plan name from voucher - should be "Premium", "Standard", etc.
      const planName = voucherData.planName || "Premium"
      
      // Verify that this plan exists in your plans configuration
      const planExists = Object.values(plans).some(p => p.name === planName)
      
      if (!planExists) {
        console.error("Plan not found:", planName)
        setVoucherMessage(`Invalid plan: ${planName}`)
        setVoucherMessageType("error")
        setValidatingVoucher(false)
        return
      }

      // Voucher is valid
      setVoucherMessage(`✅ Voucher valid! ${voucherData.remainingSeats} seat(s) remaining.`)
      setVoucherMessageType("success")
      setAppliedVoucher({
        id: voucherDoc.id,
        code: voucherCode.toUpperCase(),
        planName: planName,
        remainingSeats: voucherData.remainingSeats
      })

    } catch (error) {
      console.error('Voucher validation error:', error)
      setVoucherMessage("Error validating voucher. Please try again.")
      setVoucherMessageType("error")
    } finally {
      setValidatingVoucher(false)
    }
  }

  // Redeem voucher
  const redeemVoucher = async () => {
    if (!appliedVoucher) return

    const auth = getAuth()
    const user = auth.currentUser

    if (!user) {
      setVoucherMessage("Please log in to redeem voucher")
      setVoucherMessageType("error")
      return
    }

    setValidatingVoucher(true)

    try {
      const voucherRef = doc(db, "vouchers", appliedVoucher.id)
      const voucherDoc = await getDoc(voucherRef)
      
      if (!voucherDoc.exists()) {
        setVoucherMessage("Voucher not found")
        setVoucherMessageType("error")
        setAppliedVoucher(null)
        setValidatingVoucher(false)
        return
      }

      const voucherData = voucherDoc.data()

      // Double-check remaining seats
      if (voucherData.remainingSeats <= 0) {
        setVoucherMessage("No seats remaining for this voucher")
        setVoucherMessageType("error")
        setAppliedVoucher(null)
        setValidatingVoucher(false)
        return
      }

      console.log("🎫 Redeeming voucher for plan:", appliedVoucher.planName)

      // Record the redemption
      const redemptionData = {
        voucherId: appliedVoucher.id,
        voucherCode: appliedVoucher.code,
        userId: user.uid,
        userEmail: user.email,
        userName: user.displayName || 'Valued Customer',
        planName: appliedVoucher.planName,
        redeemedAt: new Date().toISOString()
      }

      await addDoc(collection(db, "voucherRedemptions"), redemptionData)

      // Update voucher document
      const updatedRedeemedSeats = [
        ...(voucherData.redeemedSeats || []),
        {
          userId: user.uid,
          userEmail: user.email,
          code: appliedVoucher.code,
          redeemedAt: new Date().toISOString()
        }
      ]

      await updateDoc(voucherRef, {
        remainingSeats: voucherData.remainingSeats - 1,
        redeemedSeats: updatedRedeemedSeats,
        updatedAt: new Date().toISOString()
      })

      // Update user's subscription status with the CORRECT plan name
      const userRef = doc(db, "users", user.uid)
      const userDoc = await getDoc(userRef)

      const subscriptionData = {
        currentSubscription: {
          plan: appliedVoucher.planName,
          status: "Success",
          amount: 0,
          cycle: "monthly",
          source: "voucher",
          voucherId: appliedVoucher.id,
          voucherCode: appliedVoucher.code,
          lastUpdated: new Date().toISOString(),
          isTrialPeriod: false,
          autoRenew: false
        }
      }

      console.log("💾 Updating user subscription to:", subscriptionData)

      if (userDoc.exists()) {
        await updateDoc(userRef, subscriptionData)
      } else {
        await setDoc(userRef, subscriptionData)
      }

      // Create subscription record
      const subscriptionRecord = {
        id: uuidv4(),
        userId: user.uid,
        userEmail: user.email,
        userName: user.displayName || 'Valued Customer',
        plan: appliedVoucher.planName,
        cycle: "monthly",
        amount: 0,
        status: "Success",
        source: "voucher",
        voucherId: appliedVoucher.id,
        voucherCode: appliedVoucher.code,
        createdAt: new Date().toISOString(),
        autoRenew: false
      }

      await addDoc(collection(db, "subscriptions"), subscriptionRecord)

      // Update local state
      const newSubscription = {
        id: `user_${user.uid}`,
        plan: appliedVoucher.planName,
        status: "Success",
        amount: 0,
        cycle: "monthly",
        createdAt: new Date().toISOString(),
        userId: user.uid,
        autoRenew: false,
        source: "voucher",
        voucherId: appliedVoucher.id,
        voucherCode: appliedVoucher.code
      }

      setCurrentSubscription(newSubscription)
      setIsExistingUser(true)

      // Show success message
      setVoucherMessage(`✅ Success! You are now subscribed to ${appliedVoucher.planName} plan via voucher.`)
      setVoucherMessageType("success")
      
      // Clear voucher input
      setAppliedVoucher(null)
      setVoucherCode("")
      
      // Close voucher section after 3 seconds
      setTimeout(() => {
        setShowVoucherInput(false)
        setVoucherMessage("")
      }, 3000)

      // Reload subscription data
      setTimeout(() => {
        loadUserSubscription(user.uid)
      }, 1000)

    } catch (error) {
      console.error('Voucher redemption error:', error)
      setVoucherMessage("Error redeeming voucher. Please try again.")
      setVoucherMessageType("error")
    } finally {
      setValidatingVoucher(false)
    }
  }

  // Clear voucher
  const clearVoucher = () => {
    setAppliedVoucher(null)
    setVoucherCode("")
    setVoucherMessage("")
    setVoucherMessageType("")
  }

  // MOCK: Billing cycle toggle component
  const BillingCycleToggle = () => (
    <div style={styles.billingToggleContainer}>
      <span style={{ color: colors.mediumBrown, fontWeight: 600, marginRight: "1rem" }}>Billing:</span>
      <div style={styles.billingToggle}>
        <div
          style={{
            ...styles.billingToggleOption,
            ...(billingCycle === "monthly" ? styles.billingToggleActive : {}),
          }}
          onClick={() => setBillingCycle("monthly")}
        >
          Monthly
        </div>
        <div
          style={{
            ...styles.billingToggleOption,
            ...(billingCycle === "annually" ? styles.billingToggleActive : {}),
          }}
          onClick={() => setBillingCycle("annually")}
        >
          Annual
          <span style={styles.savingsBadge}>
            Save up to R{(() => {
              let maxSavings = 0
              Object.values(plans).forEach(plan => {
                if (plan.price.annually > 0 && plan.price.monthly > 0) {
                  const savings = (plan.price.monthly * 12) - plan.price.annually
                  if (savings > maxSavings) maxSavings = savings
                }
              })
              return maxSavings.toLocaleString()
            })()}
          </span>
        </div>
      </div>
    </div>
  )

  // MOCK: Feature comparison table component
  const FeatureComparisonTable = () => {
    const planKeys = Object.keys(plans)
    
    return (
      <div style={styles.featureComparisonContainer}>
        <div style={styles.featureComparisonTitle}>
          <span>Plan Features Comparison</span>
          <div style={{
            background: colors.accentGold,
            color: colors.lightText,
            padding: "0.5rem 1rem",
            borderRadius: "20px",
            fontSize: "0.8rem",
            fontWeight: 700,
            marginTop: "0.5rem"
          }}>
            🔧 MOCK MODE - Testing Only
          </div>
        </div>
        <BillingCycleToggle />
        <div style={{ overflowX: "auto" }}>
          <table style={styles.featureComparisonTable}>
            <thead>
              <tr>
                <th style={styles.featureTh}>Feature</th>
                {planKeys.map((planKey) => (
                  <th key={planKey} style={styles.featureTh}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                      <div
                        style={{ 
                          width: "12px", 
                          height: "12px", 
                          background: colors.accentGold, 
                          borderRadius: "50%" 
                        }}
                      ></div>
                      {plans[planKey].name} {plans[planKey].price[billingCycle] === 0 ? "(Free)" : ""}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {featureOrder.map((feature, index) => (
                <tr key={feature} style={{ backgroundColor: index % 2 === 0 ? `${colors.cream}4D` : "transparent" }}>
                  <td style={{ ...styles.featureTd, ...styles.featureTdLeft }}>{feature}</td>
                  {planKeys.map((planKey) => (
                    <td key={planKey} style={styles.featureTd}>
                      {(() => {
                        const value = plans[planKey].features[feature]
                        if (value === true) {
                          return <span style={{ color: colors.featureCheck, fontWeight: "bold" }}>✓</span>
                        } else if (value === false) {
                          return <span style={{ color: colors.featureCross, fontWeight: "bold" }}>✗</span>
                        } else if (typeof value === "string") {
                          return <span style={{ color: colors.mediumBrown }}>{value}</span>
                        } else {
                          return value
                        }
                      })()}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {billingCycle === "annually" && (
          <div style={styles.annualDiscount}>
            <strong>Annual Discount Options:</strong>
            <div>
              {planKeys.map((planKey, index) => {
                const plan = plans[planKey]
                const monthly = plan.price.monthly
                const annual = plan.price.annually
                const savings = (monthly * 12) - annual
                
                return (
                  <span key={planKey}>
                    {plan.name}: {annual === 0 ? "N/A" : `R${annual}/year${savings > 0 ? ` (save R${savings})` : ''}`}
                    {index < planKeys.length - 1 ? " | " : ""}
                  </span>
                )
              })}
            </div>
          </div>
        )}
      </div>
    )
  }

  // Handle plan selection
  const handlePlanSelect = (planKey) => {
    console.log("Plan selected:", planKey)
    setSelectedPlan(planKey)
    setErrors({})

    if (isExistingUser && currentSubscription) {
      const currentPlanKey = getCurrentPlanKey()
      if (planKey !== currentPlanKey) {
        const action = planOrder[planKey] > planOrder[currentPlanKey] ? "upgrade" : "downgrade"
        setUpgradeDowngradeAction(action)
        setShowPlanChangeConfirm(true)
        setShowDowngradeOptions(false)
      }
    }
  }

  // Handle downgrade options
  const handleDowngradeClick = () => {
    setShowDowngradeOptions(true)
  }

  const handleDowngradeSelect = (targetPlan) => {
    setSelectedPlan(targetPlan)
    setUpgradeDowngradeAction("downgrade")
    setShowDowngradeOptions(false)
    setShowPlanChangeConfirm(true)
  }

  const cancelDowngradeOptions = () => {
    setShowDowngradeOptions(false)
  }

  // MOCK: Confirm plan change
  const confirmPlanChange = () => {
    console.log("=== [MOCK] CONFIRM PLAN CHANGE ===")
    console.log("upgradeDowngradeAction:", upgradeDowngradeAction)
    console.log("selectedPlan:", selectedPlan)
    console.log("currentSubscription:", currentSubscription)

    if (upgradeDowngradeAction === "downgrade" && selectedPlan === freePlanKey) {
      console.log("Calling handleDowngradeToFree...")
      handleDowngradeToFree()
    } else {
      console.log("Calling handlePay for upgrade/downgrade...")
      setShowPlanChangeConfirm(false)
      handlePay()
    }
  }

  const handleDowngradeToFree = async () => {
    console.log("[MOCK] Starting downgrade to free...")
    try {
      const newRecord = {
        id: uuidv4(),
        email,
        plan: plans[selectedPlan].name,
        cycle: billingCycle,
        amount: 0,
        fullName,
        companyName,
        createdAt: new Date().toISOString(),
        status: "Success",
        autoRenew: true,
        userId: user?.uid || 'mock_user',
        userType: userType,
        action: "downgrade",
        transactionRef: `mock_downgrade_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        isMock: true
      }

      await saveToFirebaseMock(newRecord)
      await updateCurrentPlanMock(plans[selectedPlan].name, billingCycle, { userType })
      setHistory([newRecord, ...history])
      setCurrentSubscription(newRecord)
      setIsExistingUser(true)
      setMockSuccess(true)
      
      setTimeout(() => {
        alert(`✅ [MOCK] Successfully downgraded to ${plans[selectedPlan].name} plan!\n\nThis is a mock transaction for testing.`)
        setMockSuccess(false)
      }, 500)
      
      setShowPlanChangeConfirm(false)
      setUpgradeDowngradeAction(null)

      setTimeout(() => {
        loadUserSubscription(user?.uid || 'mock_user')
      }, 1000)
    } catch (error) {
      console.error("[MOCK] Error in handleDowngradeToFree:", error)
      alert("An error occurred during downgrade. Please try again.")
    }
  }

  const cancelPlanChange = () => {
    setSelectedPlan(getCurrentPlanKey())
    setShowPlanChangeConfirm(false)
    setShowDowngradeOptions(false)
    setUpgradeDowngradeAction(null)
  }

  // MOCK: Handle subscription cancellation
  const handleCancelSubscription = async () => {
    if (!currentSubscription || !user) {
      alert("No active subscription found.")
      return
    }

    const confirmMessage = `Are you sure you want to cancel your ${currentSubscription.plan} subscription?\n\nThis will:\n• Stop automatic renewals\n• Downgrade you to ${plans[freePlanKey].name} plan\n• Remove premium features\n\nThis action cannot be undone.`

    if (!window.confirm(confirmMessage)) {
      return
    }

    try {
      await cancelSubscriptionMock({
        plan: currentSubscription.plan,
        cycle: currentSubscription.cycle,
        amount: currentSubscription.amount,
        email: email,
        fullName: fullName,
        companyName: companyName,
      })

      const newMockSubscription = {
        id: `mock_cancelled_${user.uid}`,
        plan: plans[freePlanKey].name,
        status: "cancelled",
        amount: 0,
        cycle: "monthly",
        createdAt: new Date().toISOString(),
        userId: user.uid,
        autoRenew: false,
        previousPlan: currentSubscription.plan,
        isMock: true
      }

      setCurrentSubscription(newMockSubscription)
      setSelectedPlan(freePlanKey)
      setMockSuccess(true)

      setTimeout(() => {
        alert(`✅ [MOCK] Subscription cancelled successfully!\n\nYou've been downgraded to the ${plans[freePlanKey].name} plan.\n\nThis is a mock transaction for testing.`)
        setMockSuccess(false)
      }, 500)

      setTimeout(() => {
        loadUserSubscription(user.uid)
      }, 1000)
      
    } catch (error) {
      console.error("[MOCK] Error cancelling subscription:", error)
      alert("Failed to cancel subscription. Please try again.")
    }
  }

  // MOCK: Handle payment with proper subscription vs one-time logic
  const handlePay = async () => {
    console.log("[MOCK] Starting payment process for plan:", selectedPlan)

    if (!user) {
      alert("Please log in to subscribe")
      return
    }

    const planPrice = plans[selectedPlan].price[billingCycle]

    // Handle free plan
    if (planPrice === 0) {
      try {
        const newRecord = {
          id: uuidv4(),
          email: email,
          plan: plans[selectedPlan].name,
          cycle: billingCycle,
          amount: 0,
          fullName: fullName,
          companyName: companyName,
          createdAt: new Date().toISOString(),
          status: "Success",
          autoRenew: true,
          userId: user.uid,
          userType: userType,
          action: isExistingUser ? upgradeDowngradeAction || "downgrade" : "new_subscription",
          isMock: true
        }

        setHistory([newRecord, ...history])
        await saveToFirebaseMock(newRecord)
        await updateCurrentPlanMock(plans[selectedPlan].name, billingCycle, { userType })
        setCurrentSubscription(newRecord)
        setIsExistingUser(true)
        setMockSuccess(true)
        
        setTimeout(() => {
          alert(`✅ [MOCK] ${plans[selectedPlan].name} plan activated successfully!\n\nThis is a mock transaction for testing.`)
          setMockSuccess(false)
        }, 500)

        setUpgradeDowngradeAction(null)
        setShowPlanChangeConfirm(false)

        return
      } catch (error) {
        console.error("[MOCK] Error activating free plan:", error)
        alert("Failed to activate plan. Please try again.")
        return
      }
    }

    // Validate for paid plans
    const validationResult = validate(email, fullName)
    if (!validationResult.isValid) {
      setErrors(validationResult.errors)
      return
    }

    console.log("[MOCK] Creating subscription checkout...")
    setPaymentProcessing(true)

    try {
      const checkoutData = await createMockSubscriptionCheckout(
        planPrice,
        "ZAR",
        user.uid,
        plans[selectedPlan].name,
        billingCycle,
        isExistingUser ? upgradeDowngradeAction || "upgrade" : "subscription",
        userType
      )

      console.log("[MOCK] Subscription checkout created:", checkoutData)

      if (checkoutData.success && checkoutData.checkoutId) {
        setCheckoutId(checkoutData.checkoutId)
        setShowCheckout(true)
      } else {
        throw new Error(checkoutData.error || "Failed to create subscription checkout")
      }
    } catch (error) {
      console.error("[MOCK] Subscription checkout creation error:", error)
      alert(`Failed to initialize subscription payment: ${error.message}. Please try again.`)
    } finally {
      setPaymentProcessing(false)
    }
  }

  // MOCK: Handle add-on purchase
  const handleAddOnClick = (addOn) => {
    setSelectedAddOn(addOn)
    setShowAddOnModal(true)
  }

  const handleAddOnPayment = async () => {
    if (!user || !selectedAddOn) {
      alert("Please log in to purchase add-ons")
      return
    }

    console.log("[MOCK] Creating add-on checkout...")
    setPaymentProcessing(true)

    try {
      const checkoutData = await createMockOneTimeCheckout(
        selectedAddOn.amount,
        "ZAR",
        user.uid,
        selectedAddOn.name,
        selectedAddOn.id,
        "addon",
        userType
      )

      if (checkoutData.success && checkoutData.checkoutId) {
        setCheckoutId(checkoutData.checkoutId)
        setShowCheckout(true)
        setShowAddOnModal(false)
      } else {
        throw new Error(checkoutData.error || "Failed to create add-on checkout")
      }
    } catch (error) {
      console.error("[MOCK] Add-on checkout creation error:", error)
      alert(`Failed to initialize add-on payment: ${error.message}. Please try again.`)
    } finally {
      setPaymentProcessing(false)
    }
  }

  // MOCK: Handle checkout completion
  const handleCheckoutCompleted = async (event) => {
    console.log("🎉 [MOCK] Payment completed:", event)
    setPaymentProcessing(true)

    try {
      await new Promise(resolve => setTimeout(resolve, 2000))

      // Handle add-on payment
      if (selectedAddOn) {
        const addOnRecord = {
          id: uuidv4(),
          email: email,
          type: "addon",
          addonName: selectedAddOn.name,
          addonId: selectedAddOn.id,
          amount: selectedAddOn.amount,
          fullName: fullName,
          companyName: companyName,
          createdAt: new Date().toISOString(),
          status: "Success",
          transactionRef: `mock_addon_${Date.now()}`,
          userId: user.uid,
          userType: userType,
          isMock: true
        }

        await saveToFirebaseMock(addOnRecord)
        setHistory([addOnRecord, ...history])
        setMockSuccess(true)
        
        setTimeout(() => {
          alert(`✅ [MOCK] Payment successful! ${selectedAddOn.name} has been added to your account.\n\nThis is a mock transaction for testing.`)
          setMockSuccess(false)
        }, 500)
        
        setShowCheckout(false)
        setSelectedAddOn(null)
        setPaymentProcessing(false)
        return
      }

      // Handle subscription/plan payment with trial period
      const isTrialEligible = isNewUser()
      const trialStartDate = new Date()
      const trialEndDate = new Date()
      trialEndDate.setMonth(trialEndDate.getMonth() + 3)

      const newRecord = {
        id: uuidv4(),
        email: email,
        plan: plans[selectedPlan].name,
        cycle: billingCycle,
        amount: 0,
        originalAmount: plans[selectedPlan].price[billingCycle],
        fullName: fullName,
        companyName,
        createdAt: new Date().toISOString(),
        status: "Success",
        autoRenew: true,
        transactionRef: `mock_sub_${Date.now()}`,
        userId: user.uid,
        userType: userType,
        subscriptionType: "recurring",
        isTrialPeriod: isTrialEligible,
        trialStartDate: isTrialEligible ? trialStartDate.toISOString() : null,
        trialEndDate: isTrialEligible ? trialEndDate.toISOString() : null,
        cardBrand: "MockCard",
        cardLast4: "1234",
        action: isExistingUser ? upgradeDowngradeAction || "upgrade" : "new_subscription",
        paymentCompleted: true,
        paymentDate: new Date().toISOString(),
        isMock: true
      }

      console.log("💾 [MOCK] Saving subscription record:", newRecord)

      await saveToFirebaseMock(newRecord)

      const additionalData = {
        amount: newRecord.amount,
        originalAmount: newRecord.originalAmount,
        isTrialPeriod: newRecord.isTrialPeriod,
        trialStartDate: newRecord.trialStartDate,
        trialEndDate: newRecord.trialEndDate,
        transactionRef: newRecord.transactionRef,
        userType: userType
      }

      await updateCurrentPlanMock(plans[selectedPlan].name, billingCycle, additionalData)

      setHistory([newRecord, ...history])
      setCurrentSubscription(newRecord)
      setIsExistingUser(true)
      setShowCheckout(false)
      setPaymentProcessing(false)
      setMockSuccess(true)

      setUpgradeDowngradeAction(null)
      setShowPlanChangeConfirm(false)

      const successMessage = isTrialEligible
        ? `🎉 [MOCK] Welcome to your ${plans[selectedPlan].name} plan!\n\n✨ You're getting 3 MONTHS FREE!\n• Trial period: ${trialStartDate.toLocaleDateString()} - ${trialEndDate.toLocaleDateString()}\n• Regular billing starts: ${trialEndDate.toLocaleDateString()}\n• Monthly rate after trial: R${plans[selectedPlan].price[billingCycle]}\n\nThis is a mock transaction for testing.\nEnjoy all premium features at no cost for the first 3 months!`
        : `🎉 [MOCK] Subscription activated successfully!\n\nYour ${plans[selectedPlan].name} plan is now active with automatic renewals.\n\nThis is a mock transaction for testing.\nYou can now access all premium features!`

      setTimeout(() => {
        alert(successMessage)
        setMockSuccess(false)
      }, 500)

      setTimeout(async () => {
        console.log("🔄 [MOCK] Reloading subscription data...")
        await loadUserSubscription(user.uid)
      }, 2000)
    } catch (error) {
      console.error("❌ [MOCK] Error processing completed payment:", error)
      setPaymentProcessing(false)
      alert(
        `❌ [MOCK] Payment Error\n\nYour payment was processed but there was an error saving your subscription:\n\n${error.message}\n\nThis is a mock transaction for testing.`,
      )
    }
  }

  const handleCheckoutCancelled = () => {
    console.log("[MOCK] Payment cancelled")
    setShowCheckout(false)
    alert("[MOCK] Payment cancelled - This is a mock transaction for testing.")
  }

  const handleCheckoutExpired = () => {
    console.log("[MOCK] Payment expired")
    setShowCheckout(false)
    alert("[MOCK] Payment session expired. Please try again.")
  }

  // Simple validation function
  const validate = (email, fullName) => {
    const errors = {}
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    if (!email) errors.email = "Email is required"
    else if (!emailRegex.test(email)) errors.email = "Enter a valid email"

    if (!fullName) errors.fullName = "Full name is required"

    return { isValid: Object.keys(errors).length === 0, errors }
  }

  // MOCK: Enhanced user data loading
  useEffect(() => {
    const loadUserData = async () => {
      if (user) {
        try {
          setEmail(user.email || defaultData.email)
          setFullName(user.displayName || defaultData.fullName)
          await loadUserSubscription(user.uid)
        } catch (error) {
          console.error("[MOCK] Error loading user data:", error)
          setEmail(user.email || defaultData.email)
          setFullName(user.displayName || defaultData.fullName)
          await loadUserSubscription(user.uid)
        }
      } else {
        // Mock user for testing
        setEmail(defaultData.email)
        setFullName(defaultData.fullName)
        await loadUserSubscription('mock_user_id')
      }
    }

    loadUserData()
  }, [user])

  // Styles
  const styles = {
    container: {
      minHeight: "100vh",
      padding: "1rem",
      fontFamily: "'Inter', 'Segoe UI', 'Roboto', sans-serif",
      boxSizing: "border-box",
      marginLeft: currentSidebarOpen ? `${currentSidebarWidth}px` : "0px",
      transition: "all 0.3s ease",
    },
    mainCard: {
      background: `linear-gradient(135deg, ${colors.offWhite} 0%, ${colors.cream} 100%)`,
      borderRadius: "24px",
      padding: "clamp(1rem, 3vw, 2rem)",
      boxShadow: `0 20px 60px ${colors.darkBrown}15, 0 8px 24px ${colors.darkBrown}0A`,
      border: `1px solid ${colors.lightTan}`,
      position: "relative",
      overflow: "hidden",
      maxWidth: "100%",
      margin: "0 auto",
    },
    decorativeElement: {
      position: "absolute",
      top: "-100px",
      right: "-100px",
      width: "300px",
      height: "300px",
      background: `radial-gradient(circle, ${colors.accentGold}14 0%, transparent 70%)`,
      borderRadius: "50%",
      pointerEvents: "none",
    },
    pageTitle: {
      fontSize: "clamp(2rem, 4vw, 2.75rem)",
      fontWeight: 800,
      background: `linear-gradient(135deg, ${colors.darkBrown} 0%, ${colors.mediumBrown} 100%)`,
      backgroundClip: "text",
      WebkitBackgroundClip: "text",
      color: "transparent",
      textAlign: "center",
      marginBottom: "1rem",
      letterSpacing: "-1.5px",
      lineHeight: "1.2",
    },
    subtitle: {
      fontSize: "clamp(1rem, 2vw, 1.125rem)",
      color: colors.mediumBrown,
      textAlign: "center",
      marginBottom: "3rem",
      fontWeight: 400,
      opacity: 0.9,
    },
    betaNotice: {
      background: `linear-gradient(135deg, ${colors.trialBrown}20 0%, ${colors.accentGold}20 100%)`,
      color: colors.darkBrown,
      border: `2px solid ${colors.trialBrown}`,
      borderRadius: "16px",
      padding: "1.5rem 2rem",
      margin: "0 auto 3rem auto",
      maxWidth: "800px",
      fontWeight: 600,
      fontSize: "clamp(1rem, 2vw, 1.125rem)",
      textAlign: "center",
      boxShadow: `0 8px 24px ${colors.trialBrown}1F`,
      position: "relative",
    },
    betaIcon: {
      display: "inline-block",
      marginRight: "0.5rem",
      fontSize: "1.25rem",
    },
    // Voucher Styles
    voucherToggle: {
      background: `linear-gradient(135deg, ${colors.cream} 0%, ${colors.lightTan} 100%)`,
      borderRadius: "12px",
      padding: "1rem 1.5rem",
      marginBottom: "2rem",
      border: `2px solid ${colors.accentGold}`,
      cursor: "pointer",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      transition: "all 0.3s ease",
    },
    voucherToggleLeft: {
      display: "flex",
      alignItems: "center",
      gap: "1rem",
    },
    voucherIcon: {
      width: "40px",
      height: "40px",
      borderRadius: "50%",
      background: colors.accentGold,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      color: colors.lightText,
    },
    voucherToggleText: {
      fontSize: "1rem",
      fontWeight: "600",
      color: colors.darkBrown,
    },
    voucherToggleArrow: {
      color: colors.accentGold,
      fontSize: "1.2rem",
      fontWeight: "600",
    },
    voucherContent: {
      marginTop: "1.5rem",
      padding: "1.5rem",
      background: colors.offWhite,
      borderRadius: "12px",
      border: `1px solid ${colors.lightTan}`,
    },
    voucherTitle: {
      fontSize: "1.2rem",
      fontWeight: "700",
      color: colors.darkBrown,
      marginBottom: "1rem",
      display: "flex",
      alignItems: "center",
      gap: "0.5rem",
    },
    voucherInputContainer: {
      display: "flex",
      gap: "1rem",
      marginBottom: "1rem",
    },
    voucherInput: {
      flex: 1,
      padding: "1rem",
      borderRadius: "8px",
      border: `2px solid ${colors.lightTan}`,
      fontSize: "1rem",
      fontFamily: "'Courier New', monospace",
      fontWeight: "600",
      letterSpacing: "1px",
      background: colors.cream,
      color: colors.darkBrown,
    },
    voucherButton: {
      padding: "1rem 2rem",
      background: `linear-gradient(135deg, ${colors.accentGold} 0%, ${colors.mediumBrown} 100%)`,
      color: colors.lightText,
      border: "none",
      borderRadius: "8px",
      fontWeight: "600",
      fontSize: "1rem",
      cursor: "pointer",
      transition: "all 0.3s ease",
      whiteSpace: "nowrap",
    },
    voucherButtonDisabled: {
      opacity: 0.6,
      cursor: "not-allowed",
    },
    voucherMessage: {
      padding: "1rem",
      borderRadius: "8px",
      marginBottom: "1rem",
      fontSize: "0.95rem",
    },
    voucherMessageSuccess: {
      background: `${colors.successGreen}20`,
      border: `1px solid ${colors.successGreen}`,
      color: colors.successGreen,
    },
    voucherMessageError: {
      background: `${colors.errorRed}20`,
      border: `1px solid ${colors.errorRed}`,
      color: colors.errorRed,
    },
    voucherAppliedCard: {
      background: `${colors.successGreen}10`,
      border: `2px solid ${colors.successGreen}`,
      borderRadius: "12px",
      padding: "1.5rem",
      marginTop: "1rem",
    },
    voucherAppliedTitle: {
      fontSize: "1.1rem",
      fontWeight: "700",
      color: colors.successGreen,
      marginBottom: "1rem",
      display: "flex",
      alignItems: "center",
      gap: "0.5rem",
    },
    voucherPlanBadge: {
      display: "inline-block",
      padding: "0.25rem 1rem",
      background: colors.accentGold,
      color: colors.lightText,
      borderRadius: "20px",
      fontSize: "0.8rem",
      fontWeight: "600",
      marginLeft: "0.5rem",
    },
    voucherRedeemButton: {
      width: "100%",
      padding: "1rem",
      background: colors.successGreen,
      color: "white",
      border: "none",
      borderRadius: "8px",
      fontWeight: "700",
      fontSize: "1rem",
      cursor: "pointer",
      marginTop: "1rem",
      transition: "all 0.3s ease",
    },
    voucherInfoText: {
      fontSize: "0.9rem",
      color: colors.mediumBrown,
      marginTop: "1rem",
      padding: "1rem",
      background: `${colors.accentGold}10`,
      borderRadius: "8px",
      border: `1px solid ${colors.accentGold}30`,
    },
    voucherInfoHighlight: {
      fontWeight: "700",
      color: colors.accentGold,
    },
    billingToggleContainer: {
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      margin: "2rem auto",
      gap: "1rem",
    },
    billingToggle: {
      display: "flex",
      background: colors.cream,
      borderRadius: "12px",
      padding: "4px",
      border: `1px solid ${colors.lightTan}`,
      boxShadow: `0 4px 12px ${colors.darkBrown}0A`,
    },
    billingToggleOption: {
      padding: "0.75rem 1.5rem",
      borderRadius: "8px",
      cursor: "pointer",
      fontWeight: 600,
      fontSize: "0.95rem",
      transition: "all 0.3s ease",
      color: colors.mediumBrown,
      position: "relative",
    },
    billingToggleActive: {
      background: colors.accentGold,
      color: colors.lightText,
      boxShadow: `0 2px 8px ${colors.accentGold}33`,
    },
    savingsBadge: {
      background: colors.mediumBrown,
      color: colors.lightText,
      fontSize: "0.75rem",
      padding: "0.25rem 0.5rem",
      borderRadius: "6px",
      fontWeight: 700,
      marginLeft: "0.5rem",
      textTransform: "uppercase",
      letterSpacing: "0.5px",
    },
    featureComparisonContainer: {
      margin: "3rem auto",
      maxWidth: "100%",
      background: `linear-gradient(135deg, ${colors.offWhite} 0%, ${colors.cream} 100%)`,
      borderRadius: "20px",
      padding: "1.5rem",
      boxShadow: `0 12px 40px ${colors.darkBrown}0A`,
      border: `1px solid ${colors.lightTan}`,
      overflow: "auto",
    },
    featureComparisonTitle: {
      fontSize: "clamp(1.25rem, 3vw, 1.75rem)",
      fontWeight: 700,
      color: colors.darkBrown,
      marginBottom: "2rem",
      textAlign: "center",
      position: "relative",
      display: "flex",
      flexDirection: "column",
      gap: "1rem",
      alignItems: "center",
    },
    featureComparisonTable: {
      width: "100%",
      borderCollapse: "separate",
      borderSpacing: "0",
      background: colors.offWhite,
      borderRadius: "12px",
      overflow: "hidden",
      boxShadow: `0 4px 12px ${colors.darkBrown}0A`,
      border: `1px solid ${colors.lightTan}`,
      fontSize: "clamp(0.8rem, 1.5vw, 0.95rem)",
    },
    featureTh: {
      background: `linear-gradient(135deg, ${colors.cream} 0%, ${colors.lightTan} 100%)`,
      fontWeight: 700,
      padding: "1rem",
      color: colors.darkBrown,
      fontSize: "clamp(0.9rem, 1.5vw, 1.05rem)",
      borderBottom: `2px solid ${colors.lightTan}`,
      position: "relative",
    },
    featureTd: {
      padding: "0.75rem",
      textAlign: "center",
      fontSize: "clamp(0.8rem, 1.5vw, 0.95rem)",
      color: colors.mediumBrown,
      borderBottom: `1px solid ${colors.lightTan}26`,
      transition: "background-color 0.2s ease",
    },
    featureTdLeft: {
      textAlign: "left",
      fontWeight: 600,
      color: colors.darkBrown,
    },
    annualDiscount: {
      marginTop: "1.5rem",
      padding: "1rem",
      background: colors.cream,
      border: `1px solid ${colors.lightTan}`,
      borderRadius: "8px",
      fontSize: "clamp(0.8rem, 1.5vw, 0.9rem)",
      color: colors.darkBrown,
    },
    planGrid: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
      gap: "1.5rem",
      margin: "3rem 0",
      justifyContent: "center",
      maxWidth: "100%",
    },
    planCard: {
      background: colors.offWhite,
      border: `1px solid ${colors.lightTan}`,
      borderRadius: "16px",
      padding: "2rem",
      textAlign: "center",
      transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
      cursor: "pointer",
      boxShadow: `0 8px 24px ${colors.darkBrown}14`,
      position: "relative",
      overflow: "hidden",
      display: "flex",
      flexDirection: "column",
      minHeight: "450px",
    },
    planCardPopular: {
      background: colors.engageCardBg,
      color: colors.lightText,
      transform: "scale(1.03)",
      zIndex: 2,
      boxShadow: `0 20px 60px ${colors.darkBrown}33`,
      border: `1px solid ${colors.accentGold}`,
    },
    planCardHover: {
      transform: "translateY(-8px)",
      boxShadow: `0 16px 40px ${colors.darkBrown}26`,
    },
    planCardSelected: {
      border: `2px solid ${colors.accentGold}`,
      boxShadow: `0 12px 30px ${colors.accentGold}33`,
    },
    popularBadge: {
      position: "absolute",
      top: "1.5rem",
      right: "1.5rem",
      background: colors.accentGold,
      color: colors.lightText,
      padding: "0.4rem 1rem",
      borderRadius: "20px",
      fontSize: "0.8rem",
      fontWeight: 700,
      textTransform: "uppercase",
      letterSpacing: "0.8px",
      boxShadow: `0 2px 8px ${colors.accentGold}4D`,
    },
    planName: {
      fontSize: "clamp(1.75rem, 3vw, 2.25rem)",
      fontWeight: 800,
      marginBottom: "0.75rem",
      letterSpacing: "-1px",
      color: colors.darkBrown,
    },
    planPrice: {
      fontSize: "clamp(2.5rem, 4vw, 3.5rem)",
      fontWeight: 900,
      marginBottom: "0.5rem",
      lineHeight: "1",
      color: colors.darkBrown,
    },
    planPriceFree: {
      color: colors.trialBrown,
      fontSize: "clamp(2.5rem, 4vw, 3.5rem)",
      fontWeight: 900,
    },
    planPricePeriod: {
      fontSize: "clamp(1rem, 1.5vw, 1.25rem)",
      fontWeight: 500,
      opacity: 0.8,
      color: colors.mediumBrown,
    },
    planDescriptionText: {
      fontSize: "clamp(0.9rem, 1.5vw, 1rem)",
      color: colors.mediumBrown,
      marginBottom: "2rem",
      lineHeight: "1.6",
    },
    freeMonthsBadge: {
      background: `linear-gradient(90deg, ${colors.trialBrown} 0%, ${colors.accentGold} 100%)`,
      color: colors.lightText,
      padding: "0.8rem 1.2rem",
      borderRadius: "12px",
      fontSize: "1rem",
      fontWeight: 700,
      marginBottom: "1rem",
      textAlign: "center",
      boxShadow: `0 4px 12px ${colors.trialBrown}4D`,
      display: "inline-block",
      border: `2px solid ${colors.trialBrown}`,
    },
    afterTrialPrice: {
      background: `linear-gradient(135deg, ${colors.cream} 0%, ${colors.lightTan} 100%)`,
      border: `1px solid ${colors.lightTan}`,
      borderRadius: "8px",
      padding: "0.8rem",
      marginBottom: "1.5rem",
      fontSize: "0.9rem",
      color: colors.mediumBrown,
      fontWeight: 600,
    },
    planFeaturesList: {
      listStyle: "none",
      padding: 0,
      margin: "0 0 2.5rem 0",
      flex: 1,
      textAlign: "left",
    },
    planFeatureItem: {
      padding: "0.6rem 0",
      fontSize: "clamp(0.9rem, 1.5vw, 1rem)",
      display: "flex",
      alignItems: "center",
      lineHeight: "1.5",
      color: colors.darkText,
    },
    featureIcon: {
      marginRight: "0.8rem",
      fontSize: "1.1rem",
      flexShrink: 0,
    },
    featureCheckIcon: {
      color: colors.featureCheck,
    },
    featureCrossIcon: {
      color: colors.featureCross,
    },
    currentPlanBadge: {
      display: "inline-block",
      background: colors.accentGold,
      color: colors.lightText,
      fontWeight: 600,
      borderRadius: "8px",
      padding: "0.5rem 1rem",
      fontSize: "0.875rem",
      letterSpacing: "0.5px",
    },
    selectedBadge: {
      display: "inline-block",
      background: colors.mediumBrown,
      color: colors.lightText,
      fontWeight: 600,
      borderRadius: "8px",
      padding: "0.5rem 1rem",
      fontSize: "0.875rem",
      letterSpacing: "0.5px",
    },
    selectButton: {
      width: "100%",
      padding: "1rem 2rem",
      background: `linear-gradient(135deg, ${colors.accentGold} 0%, ${colors.mediumBrown} 100%)`,
      color: colors.lightText,
      border: "none",
      borderRadius: "10px",
      fontWeight: 700,
      cursor: "pointer",
      fontSize: "clamp(1rem, 1.8vw, 1.1rem)",
      transition: "all 0.3s ease",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: "0.75rem",
      marginTop: "auto",
      boxShadow: `0 6px 18px ${colors.accentGold}4D`,
      textTransform: "uppercase",
      letterSpacing: "0.5px",
    },
    downgradeSection: {
      textAlign: "center",
      margin: "2.5rem 0",
      padding: "2rem",
      background: `linear-gradient(135deg, ${colors.cream} 0%, ${colors.lightTan} 100%)`,
      borderRadius: "16px",
      border: `1px solid ${colors.lightTan}`,
    },
    button: {
      padding: "1rem 2rem",
      background: `linear-gradient(135deg, ${colors.accentGold} 0%, ${colors.mediumBrown} 100%)`,
      color: colors.lightText,
      border: "none",
      borderRadius: "12px",
      fontWeight: 700,
      fontSize: "clamp(0.9rem, 1.5vw, 1rem)",
      cursor: "pointer",
      margin: "0.5rem",
      transition: "all 0.3s ease",
      boxShadow: `0 4px 12px ${colors.accentGold}4D`,
      letterSpacing: "0.5px",
      textTransform: "uppercase",
    },
    buttonSecondary: {
      background: `linear-gradient(135deg, ${colors.lightTan} 0%, ${colors.cream} 100%)`,
      color: colors.darkBrown,
      border: `2px solid ${colors.lightTan}`,
      fontWeight: 700,
      borderRadius: "12px",
      padding: "1rem 2rem",
      fontSize: "clamp(0.9rem, 1.5vw, 1rem)",
      cursor: "pointer",
      margin: "0.5rem",
      transition: "all 0.3s ease",
      boxShadow: `0 4px 12px ${colors.lightTan}33`,
      letterSpacing: "0.5px",
      textTransform: "uppercase",
    },
    planChangeModal: {
      position: "fixed",
      top: 0,
      left: 0,
      width: "100vw",
      height: "100vh",
      backgroundColor: `${colors.darkBrown}66`,
      backdropFilter: "blur(8px)",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      zIndex: 1000,
      animation: "fadeIn 0.3s ease",
      padding: "1rem",
      boxSizing: "border-box",
    },
    modalContent: {
      background: `linear-gradient(135deg, ${colors.offWhite} 0%, ${colors.cream} 100%)`,
      padding: "2rem",
      borderRadius: "24px",
      maxWidth: "500px",
      width: "100%",
      boxShadow: `0 24px 60px ${colors.darkBrown}33`,
      textAlign: "center",
      border: `1px solid ${colors.lightTan}`,
      position: "relative",
      maxHeight: "90vh",
      overflow: "auto",
    },
    modalTitle: {
      fontSize: "clamp(1.25rem, 3vw, 1.75rem)",
      fontWeight: 800,
      color: colors.darkBrown,
      marginBottom: "1rem",
      letterSpacing: "-0.5px",
    },
    modalText: {
      fontSize: "clamp(1rem, 2vw, 1.125rem)",
      color: colors.mediumBrown,
      marginBottom: "2rem",
      lineHeight: "1.6",
    },
    modalActions: {
      display: "flex",
      justifyContent: "center",
      gap: "1rem",
      marginTop: "2rem",
      flexWrap: "wrap",
    },
    paymentButton: {
      padding: "1rem 2rem",
      background: `linear-gradient(135deg, ${colors.accentGold} 0%, ${colors.mediumBrown} 100%)`,
      color: colors.lightText,
      border: "none",
      borderRadius: "12px",
      fontWeight: 700,
      fontSize: "1rem",
      cursor: "pointer",
      transition: "all 0.3s ease",
      boxShadow: `0 4px 12px ${colors.accentGold}4D`,
      letterSpacing: "0.5px",
      textTransform: "uppercase",
      minWidth: "200px",
      minHeight: "50px",
    },
    paymentButtonDisabled: {
      opacity: 0.6,
      cursor: "not-allowed",
      background: `linear-gradient(135deg, ${colors.lightTan} 0%, ${colors.cream} 100%)`,
      color: colors.mediumBrown,
      boxShadow: `0 2px 8px ${colors.lightTan}33`,
    },
    subscriptionInfo: {
      background: `linear-gradient(135deg, ${colors.cream} 0%, ${colors.lightTan} 100%)`,
      borderRadius: "16px",
      padding: "1.5rem",
      marginBottom: "2rem",
      border: `1px solid ${colors.lightTan}`,
    },
    subscriptionTitle: {
      fontSize: "1.25rem",
      fontWeight: 700,
      color: colors.darkBrown,
      marginBottom: "1rem",
    },
    subscriptionDetail: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      padding: "0.5rem 0",
      fontSize: "1rem",
      color: colors.darkText,
      borderBottom: `1px solid ${colors.lightTan}33`,
    },
    addOnsSection: {
      background: `linear-gradient(135deg, ${colors.cream} 0%, ${colors.lightTan} 100%)`,
      borderRadius: "16px",
      padding: "2rem",
      marginTop: "3rem",
      border: `1px solid ${colors.lightTan}`,
    },
    addOnsTitle: {
      color: colors.darkBrown,
      fontSize: "1.5rem",
      fontWeight: 700,
      marginBottom: "1.5rem",
      textAlign: "center",
    },
    addOnsGrid: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
      gap: "1rem",
    },
    addOnItem: {
      background: colors.offWhite,
      border: `1px solid ${colors.lightTan}`,
      borderRadius: "12px",
      padding: "1.5rem",
      cursor: "pointer",
      transition: "all 0.3s ease",
      textAlign: "center",
    },
    addOnName: {
      color: colors.darkBrown,
      fontSize: "1.125rem",
      fontWeight: 700,
      marginBottom: "0.5rem",
    },
    addOnDescription: {
      color: colors.mediumBrown,
      fontSize: "0.9rem",
      marginBottom: "1rem",
      lineHeight: "1.4",
    },
    addOnPrice: {
      color: colors.accentGold,
      fontSize: "1rem",
      fontWeight: 600,
    },
  }

  // Dynamic container style to respect sidebar collapse and header spacer
  const containerStyle = {
    ...styles.container,
    marginLeft: isSidebarCollapsed ? "80px" : (currentSidebarOpen ? `${currentSidebarWidth}px` : "0px"),
    paddingTop: "72px",
  }

  if (isLoading) {
    return (
      <div style={containerStyle}>
        <div style={styles.mainCard}>
          <div style={{ textAlign: "center", padding: "4rem 0" }}>
            <div
              style={{
                width: "60px",
                height: "60px",
                border: `4px solid ${colors.lightTan}`,
                borderTop: `4px solid ${colors.accentGold}`,
                borderRadius: "50%",
                animation: "spin 1s linear infinite",
                margin: "0 auto 2rem auto",
              }}
            ></div>
            <h2 style={{ color: colors.darkBrown, fontSize: "1.5rem", fontWeight: 600 }}>
              Loading your subscription details...
            </h2>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={containerStyle}>
      <div style={styles.mainCard}>
        <div style={styles.decorativeElement}></div>

        {/* Beta Notice with Trial Information */}
        <div style={styles.betaNotice}>
          <span style={styles.betaIcon}>🎉</span>
          <strong>Special Launch Offer:</strong> Get your first{" "}
          <span style={{ color: colors.trialBrown, fontWeight: 800 }}>3 MONTHS FREE</span> on any paid plan!
          <br />
          <small style={{ opacity: 0.8, marginTop: "0.5rem", display: "block" }}>
            Start your trial today - billing begins after 3 months at regular rates
          </small>
          <div style={{
            marginTop: "0.5rem",
            padding: "0.5rem",
            background: colors.accentGold,
            color: colors.lightText,
            borderRadius: "8px",
            fontSize: "0.9rem",
            fontWeight: 600
          }}>
            🔧 MOCK MODE: All transactions are simulated for testing
          </div>
        </div>

        {/* VOUCHER REDEMPTION SECTION */}
        <div 
          style={styles.voucherToggle}
          onClick={() => setShowVoucherInput(!showVoucherInput)}
        >
          <div style={styles.voucherToggleLeft}>
            <div style={styles.voucherIcon}>
              <Ticket size={20} />
            </div>
            <span style={styles.voucherToggleText}>
              Have a voucher code? Click here to redeem
            </span>
          </div>
          <span style={styles.voucherToggleArrow}>
            {showVoucherInput ? "▼" : "▶"}
          </span>
        </div>

        {showVoucherInput && (
          <div style={styles.voucherContent}>
            <h3 style={styles.voucherTitle}>
              <Award size={20} color={colors.accentGold} />
              Redeem Your Voucher Code
            </h3>

            {!appliedVoucher ? (
              <>
                <div style={styles.voucherInputContainer}>
                  <input
                    type="text"
                    style={styles.voucherInput}
                    placeholder="Enter voucher code (e.g., PR061ABCDE)"
                    value={voucherCode}
                    onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
                    disabled={validatingVoucher}
                  />
                  <button
                    style={{
                      ...styles.voucherButton,
                      ...(validatingVoucher || !voucherCode.trim() ? styles.voucherButtonDisabled : {})
                    }}
                    onClick={validateVoucher}
                    disabled={validatingVoucher || !voucherCode.trim()}
                  >
                    {validatingVoucher ? "Validating..." : "Apply"}
                  </button>
                </div>

                {voucherMessage && (
                  <div style={{
                    ...styles.voucherMessage,
                    ...(voucherMessageType === "success" ? styles.voucherMessageSuccess : {}),
                    ...(voucherMessageType === "error" ? styles.voucherMessageError : {})
                  }}>
                    {voucherMessageType === "success" ? <CheckCircle size={16} style={{ marginRight: "0.5rem" }} /> : null}
                    {voucherMessageType === "error" ? <AlertCircle size={16} style={{ marginRight: "0.5rem" }} /> : null}
                    {voucherMessage}
                  </div>
                )}
              </>
            ) : (
              <div style={styles.voucherAppliedCard}>
                <div style={styles.voucherAppliedTitle}>
                  <CheckCircle size={20} />
                  Valid Voucher Applied
                  <span style={styles.voucherPlanBadge}>{appliedVoucher.planName}</span>
                </div>
                
                <div style={{ marginBottom: "1.5rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                    <span style={{ color: colors.mediumBrown }}>Voucher Code:</span>
                    <span style={{ fontFamily: "'Courier New', monospace", fontWeight: "600", color: colors.darkBrown }}>
                      {appliedVoucher.code}
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: colors.mediumBrown }}>Plan:</span>
                    <span style={{ fontWeight: "600", color: colors.darkBrown }}>
                      {appliedVoucher.planName}
                    </span>
                  </div>
                </div>

                <button
                  style={styles.voucherRedeemButton}
                  onClick={redeemVoucher}
                  disabled={validatingVoucher}
                  onMouseEnter={(e) => {
                    e.target.style.transform = "translateY(-2px)"
                    e.target.style.boxShadow = `0 8px 20px ${colors.successGreen}66`
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.transform = "translateY(0)"
                    e.target.style.boxShadow = "none"
                  }}
                >
                  {validatingVoucher ? "Redeeming..." : `Redeem ${appliedVoucher.planName} Plan Now`}
                </button>

                <button
                  style={{
                    ...styles.voucherButton,
                    background: "transparent",
                    color: colors.mediumBrown,
                    border: `2px solid ${colors.lightTan}`,
                    marginTop: "0.5rem",
                  }}
                  onClick={clearVoucher}
                >
                  Cancel
                </button>
              </div>
            )}

            <div style={styles.voucherInfoText}>
              <span style={styles.voucherInfoHighlight}>📍 How to redeem:</span> Enter your voucher code above. 
              Each code provides premium access for one user. After redemption, your account will be upgraded to the 
              corresponding plan immediately.
            </div>
          </div>
        )}

        {isExistingUser && currentSubscription ? (
          <>
            <h1 style={styles.pageTitle}>
              {customTitle || "Manage Your Subscription"}
            </h1>
            <p style={styles.subtitle}>
              {customSubtitle || "Upgrade, downgrade, or manage your current plan with ease"}
            </p>

            {/* Current subscription info with trial details */}
            <div style={styles.subscriptionInfo}>
              <h3 style={styles.subscriptionTitle}>Current Subscription</h3>
              <div style={styles.subscriptionDetail}>
                <span>Plan:</span>
                <span style={{ fontWeight: 600 }}>
                  {getCurrentPlanDisplayName()}
                  {currentSubscription.source === "voucher" && (
                    <span style={{ 
                      marginLeft: "0.5rem", 
                      padding: "0.2rem 0.5rem", 
                      background: colors.accentGold,
                      color: colors.lightText,
                      borderRadius: "4px",
                      fontSize: "0.7rem",
                      fontWeight: "600"
                    }}>
                      VOUCHER
                    </span>
                  )}
                </span>
              </div>
              <div style={styles.subscriptionDetail}>
                <span>Billing Cycle:</span>
                <span style={{ fontWeight: 600 }}>{currentSubscription.cycle || "Monthly"}</span>
              </div>
              <div style={styles.subscriptionDetail}>
                <span>Current Amount:</span>
                <span
                  style={{
                    fontWeight: 600,
                    color: currentSubscription.isTrialPeriod ? colors.trialBrown : colors.darkText,
                  }}
                >
                  {currentSubscription.amount === 0 && currentSubscription.isTrialPeriod
                    ? "FREE (Trial)"
                    : currentSubscription.amount === 0
                      ? currentSubscription.source === "voucher" ? "FREE (Voucher)" : "Free"
                      : `R${getCurrentPlanAmount().toLocaleString()}`}
                </span>
              </div>
              {currentSubscription.originalAmount && currentSubscription.originalAmount > 0 && (
                <div style={styles.subscriptionDetail}>
                  <span>Regular Price:</span>
                  <span style={{ fontWeight: 600 }}>
                    R{currentSubscription.originalAmount}/
                    {currentSubscription.cycle?.slice(0, -2) || "month"}
                  </span>
                </div>
              )}
              {currentSubscription.isTrialPeriod && currentSubscription.trialEndDate && (
                <div style={styles.subscriptionDetail}>
                  <span>Trial Ends:</span>
                  <span style={{ fontWeight: 600, color: colors.trialBrown }}>
                    {new Date(currentSubscription.trialEndDate).toLocaleDateString()}
                  </span>
                </div>
              )}
              <div style={styles.subscriptionDetail}>
                <span>Status:</span>
                <span
                  style={{
                    fontWeight: 600,
                    color: currentSubscription.status === "Success" || currentSubscription.status === "active"
                      ? colors.featureCheck
                      : colors.featureCross,
                  }}
                >
                  {currentSubscription.status === "Success" ? "Active" : currentSubscription.status}
                </span>
              </div>
              {currentSubscription.autoRenew && (
                <div style={styles.subscriptionDetail}>
                  <span>Auto Renewal:</span>
                  <span style={{ fontWeight: 600, color: colors.featureCheck }}>Enabled</span>
                </div>
              )}
              {currentSubscription.source === "voucher" && currentSubscription.voucherCode && (
                <div style={styles.subscriptionDetail}>
                  <span>Voucher Code:</span>
                  <span style={{ fontFamily: "'Courier New', monospace", fontWeight: 600, color: colors.accentGold }}>
                    {currentSubscription.voucherCode}
                  </span>
                </div>
              )}
              {currentSubscription.isMock && (
                <div style={{
                  ...styles.subscriptionDetail,
                  borderTop: `2px solid ${colors.accentGold}`,
                  paddingTop: "1rem",
                  marginTop: "0.5rem"
                }}>
                  <span>Mode:</span>
                  <span style={{ fontWeight: 600, color: colors.accentGold }}>🔧 Mock Data</span>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <h1 style={styles.pageTitle}>
              {customTitle || "Choose Your Plan"}
            </h1>
            <p style={styles.subtitle}>
              {customSubtitle || "Select the plan that fits your organisation. Try a paid plan free first, no card needed."}
            </p>
          </>
        )}

        {/* Feature Comparison Table */}
        <FeatureComparisonTable />

        {/* Pricing Cards */}
        <div style={styles.planGrid}>
          {Object.entries(plans).map(([planKey, plan]) => {
            const isCurrentPlan = isExistingUser && getCurrentPlanKey() === planKey
            const isSelected = selectedPlan === planKey
            const isHovered = hoveredPlan === planKey
            const isPopular = planKey === popularPlanKey
            const showTrialOffer = plan.price[billingCycle] > 0 && isNewUser()

            const cardBackground = cardBackgrounds[planKey] || colors.offWhite

            return (
              <div
                key={planKey}
                style={{
                  ...styles.planCard,
                  background: cardBackground,
                  ...(isPopular ? styles.planCardPopular : {}),
                  ...(isSelected && !isPopular ? styles.planCardSelected : {}),
                  ...(isHovered && !isSelected && !isPopular ? styles.planCardHover : {}),
                }}
                onMouseEnter={() => setHoveredPlan(planKey)}
                onMouseLeave={() => setHoveredPlan(null)}
                onClick={() => handlePlanSelect(planKey)}
              >
                {isPopular && <div style={styles.popularBadge}>POPULAR</div>}
                <h3 style={styles.planName}>{plan.name}</h3>

                {plan.price[billingCycle] === 0 ? (
                  <div style={styles.planPrice}>Free</div>
                ) : (
                  <>
                    {showTrialOffer ? (
                      <div style={styles.planPriceFree}>FREE</div>
                    ) : (
                      <div style={styles.planPrice}>R{plan.price[billingCycle]}</div>
                    )}

                    {!showTrialOffer && (
                      <span style={styles.planPricePeriod}>
                        / {billingCycle === "monthly" ? "month" : "year"}
                      </span>
                    )}
                  </>
                )}

                <p style={styles.planDescriptionText}>{plan.description}</p>

                {showTrialOffer && <div style={styles.freeMonthsBadge}>🎉 First 3 Months FREE!</div>}

                {showTrialOffer && (
                  <div style={styles.afterTrialPrice}>
                    <strong>After 3-month trial:</strong>
                    <br />
                    R{plan.price[billingCycle]} / {billingCycle === "monthly" ? "month" : "year"}
                  </div>
                )}

                <ul style={styles.planFeaturesList}>
                  {plan.highlights.map((feature, index) => (
                    <li key={index} style={styles.planFeatureItem}>
                      <span style={{ ...styles.featureIcon, ...styles.featureCheckIcon }}>✓</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                {isCurrentPlan ? (
                  <div
                    style={{
                      ...styles.currentPlanBadge,
                      width: "100%",
                      textAlign: "center",
                      padding: "1rem 1.5rem",
                      borderRadius: "8px",
                    }}
                  >
                    Current Plan
                  </div>
                ) : isSelected ? (
                  <div
                    style={{
                      ...styles.selectedBadge,
                      width: "100%",
                      textAlign: "center",
                      padding: "1rem 1.5rem",
                      borderRadius: "8px",
                    }}
                  >
                    Selected Plan
                  </div>
                ) : (
                  <button
                    style={styles.selectButton}
                    onClick={(e) => {
                      e.stopPropagation()
                      handlePlanSelect(planKey)
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.background = colors.mediumBrown
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.background = `linear-gradient(135deg, ${colors.accentGold} 0%, ${colors.mediumBrown} 100%)`
                    }}
                  >
                    {isExistingUser ? (
                      plan.price[billingCycle] === 0 ? (
                        "Downgrade"
                      ) : showTrialOffer ? (
                        "Start Free Trial"
                      ) : (
                        "Upgrade"
                      )
                    ) : showTrialOffer ? (
                      "Start Free Trial"
                    ) : (
                      "Subscribe"
                    )}
                    <span>→</span>
                  </button>
                )}
              </div>
            )
          })}
        </div>

        {/* Enhanced Payment Button */}
        {(!isExistingUser || (isExistingUser && selectedPlan !== getCurrentPlanKey())) && !showPlanChangeConfirm && (
          <div style={{ textAlign: "center", marginTop: "2rem" }}>
            <button
              style={{
                ...styles.paymentButton,
                ...(paymentProcessing ? styles.paymentButtonDisabled : {}),
              }}
              onClick={handlePay}
              disabled={paymentProcessing}
            >
              {paymentProcessing ? (
                <>
                  <div
                    style={{
                      width: "20px",
                      height: "20px",
                      border: "2px solid transparent",
                      borderTop: "2px solid currentColor",
                      borderRadius: "50%",
                      animation: "spin 1s linear infinite",
                      marginRight: "0.5rem",
                    }}
                  ></div>
                  Processing...
                </>
              ) : (
                (() => {
                  if (plans[selectedPlan].price[billingCycle] === 0) {
                    return `Activate ${plans[selectedPlan].name} Plan`
                  } else if (isExistingUser) {
                    if (upgradeDowngradeAction === "upgrade") {
                      return isNewUser()
                        ? `Start ${plans[selectedPlan].name} Trial (FREE)`
                        : `Upgrade to ${plans[selectedPlan].name}`
                    } else {
                      return `Change to ${plans[selectedPlan].name}`
                    }
                  } else {
                    return isNewUser()
                      ? `Start ${plans[selectedPlan].name} Trial (FREE)`
                      : `Subscribe to ${plans[selectedPlan].name}`
                  }
                })()
              )}
            </button>

            {/* Enhanced Payment info for subscriptions with trial details */}
            {plans[selectedPlan].price[billingCycle] > 0 && (
              <div
                style={{
                  background: `linear-gradient(135deg, ${colors.offWhite} 0%, ${colors.cream} 100%)`,
                  borderRadius: "12px",
                  padding: "1.5rem",
                  marginTop: "1.5rem",
                  border: `1px solid ${colors.lightTan}`,
                  textAlign: "left",
                }}
              >
                <h4
                  style={{
                    color: colors.darkBrown,
                    marginBottom: "1rem",
                    fontSize: "1.1rem",
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                  }}
                >
                  🎉 {isNewUser() ? "Free Trial Setup" : "Secure Subscription Payment"}
                </h4>

                {isNewUser() && (
                  <div
                    style={{
                      background: `linear-gradient(135deg, ${colors.trialBrown}20 0%, ${colors.accentGold}20 100%)`,
                      borderRadius: "8px",
                      padding: "1rem",
                      marginBottom: "1rem",
                      border: `1px solid ${colors.trialBrown}`,
                    }}
                  >
                    <p
                      style={{
                        color: colors.darkBrown,
                        margin: 0,
                        fontSize: "0.95rem",
                        fontWeight: 600,
                        display: "flex",
                        alignItems: "center",
                        gap: "0.5rem",
                      }}
                    >
                      ✨ <strong>3-Month Free Trial:</strong> No charges for 3 months!
                    </p>
                    <p
                      style={{
                        color: colors.mediumBrown,
                        margin: "0.5rem 0 0 1.5rem",
                        fontSize: "0.85rem",
                        lineHeight: "1.4",
                      }}
                    >
                      Your card will be saved for automatic billing after the trial period ends. Cancel anytime during
                      the trial with no charges.
                    </p>
                  </div>
                )}

                <div
                  style={{
                    background: `linear-gradient(135deg, ${colors.accentGold}20 0%, ${colors.lightTan}40 100%)`,
                    borderRadius: "8px",
                    padding: "1rem",
                    marginBottom: "1rem",
                    border: `1px solid ${colors.accentGold}`,
                  }}
                >
                  <p
                    style={{
                      color: colors.darkBrown,
                      margin: 0,
                      fontSize: "0.95rem",
                      fontWeight: 600,
                      display: "flex",
                      alignItems: "center",
                      gap: "0.5rem",
                    }}
                  >
                    💳 <strong>Important:</strong> For automatic renewals, please pay with a{" "}
                    <strong>Credit or Debit Card</strong>
                  </p>
                  <p
                    style={{
                      color: colors.mediumBrown,
                      margin: "0.5rem 0 0 1.5rem",
                      fontSize: "0.85rem",
                      lineHeight: "1.4",
                    }}
                  >
                    Other payment methods (Scan to Pay, EFT) will complete this payment but won't enable automatic
                    subscription renewals.
                  </p>
                </div>

                <div
                  style={{
                    background: `linear-gradient(135deg, ${colors.accentGold}20 0%, ${colors.lightBrown}40 100%)`,
                    borderRadius: "8px",
                    padding: "1rem",
                    marginBottom: "1rem",
                    border: `1px solid ${colors.accentGold}`,
                  }}
                >
                  <p
                    style={{
                      color: colors.darkBrown,
                      margin: 0,
                      fontSize: "0.95rem",
                      fontWeight: 600,
                      display: "flex",
                      alignItems: "center",
                      gap: "0.5rem",
                    }}
                  >
                    🔧 <strong>Mock Mode:</strong> This is a testing environment
                  </p>
                  <p
                    style={{
                      color: colors.mediumBrown,
                      margin: "0.5rem 0 0 1.5rem",
                      fontSize: "0.85rem",
                      lineHeight: "1.4",
                    }}
                  >
                    All transactions are simulated. No real payments will be processed. Use this to test subscription features.
                  </p>
                </div>

                <ul
                  style={{
                    listStyle: "none",
                    padding: 0,
                    margin: 0,
                    color: colors.darkText,
                    fontSize: "0.95rem",
                    lineHeight: "1.6",
                  }}
                >
                  <li style={{ marginBottom: "0.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <span style={{ color: colors.featureCheck }}>✓</span>
                    {isNewUser() ? "Free for first 3 months" : "Immediate access to premium features"}
                  </li>
                  <li style={{ marginBottom: "0.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <span style={{ color: colors.featureCheck }}>✓</span>
                    Cards are securely saved for automatic {billingCycle} renewals
                  </li>
                  <li style={{ marginBottom: "0.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <span style={{ color: colors.featureCheck }}>✓</span>
                    {isNewUser()
                      ? `Billing starts at R${plans[selectedPlan].price[billingCycle]} per ${billingCycle.slice(0, -2)} after trial`
                      : `Automatic billing at R${plans[selectedPlan].price[billingCycle]} per ${billingCycle.slice(0, -2)}`}
                  </li>
                  <li style={{ marginBottom: "0.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <span style={{ color: colors.featureCheck }}>✓</span>
                    Cancel anytime from your account settings
                  </li>
                  <li style={{ marginBottom: "0.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <span style={{ color: colors.featureCheck }}>✓</span>
                    256-bit SSL encryption for all transactions
                  </li>
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Add-ons Section */}
        {showAddOns && addOns.length > 0 && (
          <div style={styles.addOnsSection}>
            <h3 style={styles.addOnsTitle}>Add-ons</h3>
            <div style={styles.addOnsGrid}>
              {addOns.map((addOn) => (
                <div
                  key={addOn.id}
                  style={styles.addOnItem}
                  onClick={() => handleAddOnClick(addOn)}
                  onMouseEnter={(e) => {
                    e.target.style.transform = "translateY(-4px)"
                    e.target.style.boxShadow = `0 8px 20px ${colors.darkBrown}26`
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.transform = "translateY(0)"
                    e.target.style.boxShadow = "none"
                  }}
                >
                  <div style={styles.addOnName}>{addOn.name}</div>
                  <div style={styles.addOnDescription}>{addOn.description}</div>
                  <div style={styles.addOnPrice}>{addOn.price}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Downgrade Section */}
        {isExistingUser && currentSubscription && getCurrentPlanKey() !== freePlanKey && (
          <div style={styles.downgradeSection}>
            <h3 style={{ color: colors.darkBrown, marginBottom: "1rem", fontSize: "1.25rem" }}>
              Need to change your plan?
            </h3>
            <p style={{ color: colors.mediumBrown, marginBottom: "1.5rem" }}>
              You can downgrade to a lower-tier plan anytime.
            </p>
            <button
              style={styles.button}
              onMouseEnter={(e) => {
                e.target.style.transform = "translateY(-2px)"
                e.target.style.boxShadow = `0 8px 20px ${colors.accentGold}66`
              }}
              onMouseLeave={(e) => {
                e.target.style.transform = "translateY(0)"
                e.target.style.boxShadow = `0 4px 12px ${colors.accentGold}4D`
              }}
              onClick={handleDowngradeClick}
            >
              Downgrade Plan
            </button>
          </div>
        )}

        {/* MOCK: Enhanced Checkout Modal with Loading States */}
        {showCheckout && checkoutId && (
          <div style={styles.planChangeModal}>
            <div
              style={{
                background: colors.offWhite,
                padding: "2rem",
                borderRadius: "24px",
                maxWidth: "600px",
                width: "100%",
                maxHeight: "90vh",
                overflow: "auto",
                boxShadow: `0 24px 60px ${colors.darkBrown}33`,
                border: `1px solid ${colors.lightTan}`,
                position: "relative",
              }}
            >
              <h2
                style={{
                  color: colors.darkBrown,
                  marginBottom: "0.5rem",
                  textAlign: "center",
                  fontSize: "1.5rem",
                  fontWeight: 700,
                }}
              >
                {selectedAddOn ? "Complete Your Purchase" : 
                 isNewUser() ? "Start Your Free Trial" : "Complete Your Subscription"}
              </h2>

              <div
                style={{
                  background: `linear-gradient(135deg, ${colors.cream} 0%, ${colors.lightTan} 100%)`,
                  borderRadius: "12px",
                  padding: "1rem",
                  marginBottom: "1.5rem",
                  border: `1px solid ${colors.lightTan}`,
                  textAlign: "center",
                }}
              >
                <p
                  style={{
                    color: colors.darkBrown,
                    margin: 0,
                    fontSize: "1rem",
                    fontWeight: 600,
                  }}
                >
                  {selectedAddOn ? (
                    <>🛒 Purchasing {selectedAddOn.name}</>
                  ) : isNewUser() ? (
                    <>🎉 Starting {plans[selectedPlan].name} Free Trial</>
                  ) : (
                    <>🔄 Setting up {plans[selectedPlan].name} Plan</>
                  )}
                </p>
                <p
                  style={{
                    color: colors.mediumBrown,
                    margin: "0.5rem 0 0 0",
                    fontSize: "0.9rem",
                  }}
                >
                  {selectedAddOn ? (
                    "One-time purchase - no recurring charges"
                  ) : isNewUser() ? (
                    "Free for 3 months, then automatic billing begins"
                  ) : (
                    `Your card will be saved for automatic ${billingCycle} renewals`
                  )}
                </p>
              </div>

              {/* MOCK: Simplified checkout interface */}
              <div
                style={{
                  background: colors.offWhite,
                  border: `2px dashed ${colors.lightTan}`,
                  borderRadius: "12px",
                  padding: "2rem",
                  marginBottom: "1.5rem",
                  textAlign: "center",
                }}
              >
                <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>🔧</div>
                <h3 style={{ color: colors.darkBrown, marginBottom: "0.5rem" }}>
                  Mock Payment Interface
                </h3>
                <p style={{ color: colors.mediumBrown, marginBottom: "1.5rem" }}>
                  This is a simulated payment interface for testing purposes.
                </p>
                
                <div
                  style={{
                    background: colors.cream,
                    borderRadius: "8px",
                    padding: "1rem",
                    marginBottom: "1rem",
                    border: `1px solid ${colors.lightTan}`,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                    <span style={{ color: colors.darkBrown }}>Item:</span>
                    <span style={{ fontWeight: 600, color: colors.darkBrown }}>
                      {selectedAddOn ? selectedAddOn.name : plans[selectedPlan].name}
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: colors.darkBrown }}>Amount:</span>
                    <span style={{ fontWeight: 600, color: colors.accentGold }}>
                      R{selectedAddOn ? selectedAddOn.amount : (isNewUser() ? "0 (Trial)" : plans[selectedPlan].price[billingCycle])}
                    </span>
                  </div>
                </div>

                <button
                  style={{
                    ...styles.button,
                    width: "100%",
                    fontSize: "1.1rem",
                    padding: "1.25rem",
                    margin: "1rem 0",
                  }}
                  onClick={handleCheckoutCompleted}
                  disabled={paymentProcessing}
                >
                  {paymentProcessing ? "Processing..." : "Complete Mock Payment"}
                </button>

                <button
                  style={{
                    ...styles.buttonSecondary,
                    width: "100%",
                    fontSize: "1rem",
                    padding: "1rem",
                  }}
                  onClick={handleCheckoutCancelled}
                  disabled={paymentProcessing}
                >
                  Cancel Mock Payment
                </button>
              </div>

              <div style={{ textAlign: "center", marginTop: "1rem" }}>
                <div
                  style={{
                    background: colors.cream,
                    borderRadius: "8px",
                    padding: "1rem",
                    marginBottom: "1rem",
                    border: `1px solid ${colors.lightTan}`,
                  }}
                >
                  <p style={{ color: colors.mediumBrown, fontSize: "0.9rem", margin: 0 }}>
                    <strong>Note:</strong> This is a mock payment interface. No real payment will be processed.
                  </p>
                </div>
              </div>

              {/* Processing Overlay */}
              {paymentProcessing && (
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    background: `${colors.offWhite}F5`,
                    backdropFilter: "blur(6px)",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    zIndex: 1001,
                    borderRadius: "24px",
                    boxShadow: `inset 0 0 20px ${colors.darkBrown}20`,
                  }}
                >
                  <div
                    style={{
                      width: "80px",
                      height: "80px",
                      border: `6px solid ${colors.lightTan}`,
                      borderTop: `6px solid ${colors.accentGold}`,
                      borderRadius: "50%",
                      animation: "spin 1s linear infinite",
                      marginBottom: "2rem",
                    }}
                  ></div>
                  <h3
                    style={{
                      color: colors.darkBrown,
                      fontSize: "1.75rem",
                      fontWeight: 800,
                      marginBottom: "1rem",
                      textAlign: "center",
                      textShadow: `0 2px 4px ${colors.darkBrown}20`,
                    }}
                  >
                    {selectedAddOn ? "Processing Add-on Purchase..." : 
                     isNewUser() ? "Setting up Your Free Trial..." : "Processing Subscription..."}
                  </h3>
                  <p
                    style={{
                      color: colors.mediumBrown,
                      fontSize: "1.1rem",
                      textAlign: "center",
                      lineHeight: "1.6",
                      maxWidth: "350px",
                      fontWeight: 500,
                      textShadow: `0 1px 2px ${colors.darkBrown}10`,
                    }}
                  >
                    🔒 {selectedAddOn ? "Securing your add-on purchase" : 
                     isNewUser() ? "Activating your 3-month free trial" : "Securing your subscription"}...
                    <br />
                    <strong>Please do not close this window.</strong>
                  </p>

                  {/* Progress indicator */}
                  <div
                    style={{
                      marginTop: "2rem",
                      width: "200px",
                      height: "4px",
                      background: colors.lightTan,
                      borderRadius: "2px",
                      overflow: "hidden",
                      position: "relative",
                    }}
                  >
                    <div
                      style={{
                        width: "50%",
                        height: "100%",
                        background: `linear-gradient(90deg, ${colors.accentGold} 0%, ${colors.mediumBrown} 100%)`,
                        borderRadius: "2px",
                        animation: "progressSlide 2s linear infinite",
                      }}
                    ></div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Plan Change Confirmation Modal */}
        {showPlanChangeConfirm && (
          <div style={styles.planChangeModal}>
            <div style={styles.modalContent}>
              <h3 style={styles.modalTitle}>Confirm Plan Change</h3>
              <p style={styles.modalText}>
                You are about to <strong style={{ color: colors.accentGold }}>{upgradeDowngradeAction}</strong> from{" "}
                <strong style={{ color: colors.darkBrown }}>{currentSubscription?.plan || plans[freePlanKey].name}</strong> to{" "}
                <strong style={{ color: colors.darkBrown }}>{plans[selectedPlan].name}</strong>.
              </p>
              <div
                style={{
                  margin: "2rem 0",
                  padding: "1.5rem",
                  background: `linear-gradient(135deg, ${colors.cream} 0%, ${colors.lightTan} 100%)`,
                  borderRadius: "12px",
                  border: `1px solid ${colors.lightTan}`,
                }}
              >
                <div style={{ marginBottom: "0.5rem", color: colors.mediumBrown }}>
                  <strong>Current:</strong> R{currentSubscription?.amount || 0}/
                  {currentSubscription?.cycle || "monthly"}
                </div>
                <div style={{ color: colors.mediumBrown }}>
                  <strong>New:</strong>{" "}
                  {plans[selectedPlan].price[billingCycle] === 0
                    ? "Free"
                    : isNewUser()
                      ? `FREE for 3 months, then R${plans[selectedPlan].price[billingCycle]}/${billingCycle === "monthly" ? "month" : "year"}`
                      : `R${plans[selectedPlan].price[billingCycle]}/${billingCycle === "monthly" ? "month" : "year"}`}
                </div>
              </div>
              <div style={styles.modalActions}>
                <button
                  style={styles.buttonSecondary}
                  onMouseEnter={(e) => {
                    e.target.style.transform = "translateY(-2px)"
                    e.target.style.boxShadow = `0 8px 20px ${colors.lightTan}4D`
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.transform = "translateY(0)"
                    e.target.style.boxShadow = `0 4px 12px ${colors.lightTan}33`
                  }}
                  onClick={cancelPlanChange}
                >
                  Cancel
                </button>
                <button
                  style={styles.button}
                  onMouseEnter={(e) => {
                    e.target.style.transform = "translateY(-2px)"
                    e.target.style.boxShadow = `0 8px 20px ${colors.accentGold}66`
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.transform = "translateY(0)"
                    e.target.style.boxShadow = `0 4px 12px ${colors.accentGold}4D`
                  }}
                  onClick={confirmPlanChange}
                >
                  {upgradeDowngradeAction === "downgrade" && selectedPlan === freePlanKey
                    ? "Confirm Downgrade"
                    : isNewUser()
                      ? `Start Free Trial`
                      : `Pay & ${upgradeDowngradeAction}`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Downgrade Options Modal */}
        {showDowngradeOptions && (
          <div style={styles.planChangeModal}>
            <div style={styles.modalContent}>
              <h3 style={styles.modalTitle}>Choose Downgrade Option</h3>
              <p style={styles.modalText}>Select which plan you'd like to downgrade to:</p>
              <div style={{ margin: "2rem 0" }}>
                {Object.entries(plans)
                  .filter(([planKey]) => 
                    planOrder[planKey] < planOrder[getCurrentPlanKey()] && 
                    planOrder[planKey] > 0
                  )
                  .map(([planKey, plan]) => (
                    <div
                      key={planKey}
                      style={{
                        cursor: "pointer",
                        padding: "1.5rem",
                        borderBottom: `1px solid ${colors.lightTan}`,
                        borderRadius: "12px 12px 0 0",
                        background: `linear-gradient(135deg, ${colors.cream} 0%, ${colors.lightTan} 100%)`,
                        marginBottom: "1rem",
                        transition: "all 0.3s ease",
                      }}
                      onMouseEnter={(e) => {
                        e.target.style.background = `linear-gradient(135deg, ${colors.lightTan} 0%, ${colors.lightBrown} 100%)`
                      }}
                      onMouseLeave={(e) => {
                        e.target.style.background = `linear-gradient(135deg, ${colors.cream} 0%, ${colors.lightTan} 100%)`
                      }}
                      onClick={() => handleDowngradeSelect(planKey)}
                    >
                      <div style={{ fontWeight: 700, color: colors.darkBrown, fontSize: "1.125rem" }}>
                        {plan.name} Plan
                      </div>
                      <div style={{ color: colors.mediumBrown, marginTop: "0.5rem" }}>
                        {plan.price[billingCycle] === 0 
                          ? "Free" 
                          : `R ${plan.price[billingCycle]}/${billingCycle === "monthly" ? "month" : "year"}`}
                      </div>
                      <p style={{ margin: "0.5rem 0 0 0", color: colors.accentGold, fontSize: "0.95rem" }}>
                        Save R{getCurrentPlanAmount() - plan.price[billingCycle]}/month
                      </p>
                    </div>
                  ))}
                
                <div
                  style={{
                    cursor: "pointer",
                    padding: "1.5rem",
                    borderRadius: "12px",
                    background: `linear-gradient(135deg, ${colors.cream} 0%, ${colors.lightTan} 100%)`,
                    transition: "all 0.3s ease",
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.background = `linear-gradient(135deg, ${colors.lightTan} 0%, ${colors.lightBrown} 100%)`
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.background = `linear-gradient(135deg, ${colors.cream} 0%, ${colors.lightTan} 100%)`
                  }}
                  onClick={() => handleDowngradeSelect(freePlanKey)}
                >
                  <div style={{ fontWeight: 700, color: colors.darkBrown, fontSize: "1.125rem" }}>
                    {plans[freePlanKey].name} Plan
                  </div>
                  <div style={{ color: colors.mediumBrown, marginTop: "0.5rem" }}>Free</div>
                  <p style={{ margin: "0.5rem 0 0 0", color: colors.accentGold, fontSize: "0.95rem" }}>
                    Basic features only, no monthly fee
                  </p>
                </div>
              </div>
              <div style={styles.modalActions}>
                <button
                  style={styles.buttonSecondary}
                  onMouseEnter={(e) => {
                    e.target.style.transform = "translateY(-2px)"
                    e.target.style.boxShadow = `0 8px 20px ${colors.lightTan}4D`
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.transform = "translateY(0)"
                    e.target.style.boxShadow = `0 4px 12px ${colors.lightTan}33`
                  }}
                  onClick={cancelDowngradeOptions}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Add-on Modal */}
        {showAddOnModal && selectedAddOn && (
          <div style={styles.planChangeModal}>
            <div style={styles.modalContent}>
              <h3 style={styles.modalTitle}>{selectedAddOn.name}</h3>
              <p style={styles.modalText}>{selectedAddOn.description}</p>
              <div
                style={{
                  margin: "2rem 0",
                  padding: "1.5rem",
                  background: `linear-gradient(135deg, ${colors.cream} 0%, ${colors.lightTan} 100%)`,
                  borderRadius: "12px",
                  border: `1px solid ${colors.lightTan}`,
                }}
              >
                <div style={{ fontSize: "1.75rem", fontWeight: 700, color: colors.accentGold, marginBottom: "0.5rem" }}>
                  {selectedAddOn.price}
                </div>
                <div style={{ color: colors.mediumBrown }}>
                  One-time payment to add this feature to your account.
                </div>
              </div>
              <div style={styles.modalActions}>
                <button
                  style={styles.buttonSecondary}
                  onClick={() => setShowAddOnModal(false)}
                >
                  Close
                </button>
                <button
                  style={styles.button}
                  onClick={handleAddOnPayment}
                  disabled={paymentProcessing}
                >
                  {paymentProcessing ? "Processing..." : `Purchase for ${selectedAddOn.price}`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Subscription management options for existing users */}
        {isExistingUser && currentSubscription && (
          <div
            style={{
              background: `linear-gradient(135deg, ${colors.cream} 0%, ${colors.lightTan} 100%)`,
              borderRadius: "16px",
              padding: "2rem",
              marginTop: "3rem",
              border: `1px solid ${colors.lightTan}`,
            }}
          >
            <h3
              style={{
                color: colors.darkBrown,
                marginBottom: "1.5rem",
                fontSize: "1.5rem",
                fontWeight: 700,
                textAlign: "center",
              }}
            >
              Subscription Management
            </h3>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: "1rem",
                marginTop: "1.5rem",
              }}
            >
              <button
                style={{
                  padding: "1rem 1.5rem",
                  background: `linear-gradient(135deg, ${colors.accentGold} 0%, ${colors.lightBrown} 100%)`,
                  color: colors.lightText,
                  border: "none",
                  borderRadius: "12px",
                  fontWeight: 600,
                  fontSize: "0.95rem",
                  cursor: "pointer",
                  transition: "all 0.3s ease",
                  textAlign: "center",
                }}
                onClick={() => {
                  alert("Update payment method feature coming soon!\n\nThis is a mock notification for testing.")
                }}
              >
                💳 Update Payment Method
              </button>

              <button
                style={{
                  padding: "1rem 1.5rem",
                  background: `linear-gradient(135deg, ${colors.featureCross} 0%, #B71C1C 100%)`,
                  color: colors.lightText,
                  border: "none",
                  borderRadius: "12px",
                  fontWeight: 600,
                  fontSize: "0.95rem",
                  cursor: "pointer",
                  transition: "all 0.3s ease",
                  textAlign: "center",
                }}
                onClick={handleCancelSubscription}
              >
                ❌ Cancel Subscription
              </button>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes progressSlide {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(300%); }
        }

        /* Sidebar responsive adjustments */
        @media (max-width: 1400px) {
          .subscription-container {
            margin-left: ${currentSidebarOpen ? "250px" : "0px"} !important;
            width: ${currentSidebarOpen ? "calc(100% - 250px)" : "100%"} !important;
          }
        }

        @media (max-width: 1200px) {
          .subscription-container {
            margin-left: ${currentSidebarOpen ? "220px" : "0px"} !important;
            width: ${currentSidebarOpen ? "calc(100% - 220px)" : "100%"} !important;
          }
        }

        @media (max-width: 1024px) {
          .subscription-container {
            margin-left: ${currentSidebarOpen ? "200px" : "0px"} !important;
            width: ${currentSidebarOpen ? "calc(100% - 200px)" : "100%"} !important;
          }
        }

        @media (max-width: 768px) {
          .subscription-container {
            margin-left: 0px !important;
            width: 100% !important;
            padding: 0.5rem !important;
          }
        }

        @media (max-width: 640px) {
          .subscription-container {
            padding: 0.25rem !important;
          }
          .subscription-main-card {
            padding: 1rem !important;
            border-radius: 16px !important;
          }
        }
      `}</style>
    </div>
  )
}

export default ReusableSubscriptionMock
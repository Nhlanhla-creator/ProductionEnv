import { useState, useRef, useEffect, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { Mail, Calendar, Settings, LogOut, User, Upload, X, ChevronRight } from "lucide-react"
import styles from "./Header.module.css"
import { auth, db, storage } from "../../../firebaseConfig"
import { collection, query, where, onSnapshot, getDoc, updateDoc, doc, orderBy, limit, getDocs, writeBatch } from "firebase/firestore"
import { roleRoutes } from "../../../config/headerConfig"
import { useHeaderProfile } from "../../../hooks/useHeaderProfile"
import { useRoles } from "../../../hooks/useRoles"
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage"
import Feedback from "../../../Feedback"
import BookSession from "../../../main_pages/BookSession"
import { getRoleRoute, hasRole, isSameRole } from "../../../config/headerConfig"
import { isNgoProfileData, organisationName } from "../../../smses/UniversalProfile/ngoTaxonomy"

// What people see for a role. The stored role names (such as "SMSEs") stay the same, because access depends on them.
const ROLE_LABELS = { SMSE: "SME/NGO", SMSEs: "SME/NGO", SME: "SME/NGO", SMEs: "SME/NGO", "SMSE Dashboard": "My dashboard", Corporate: "BIG Prism", Procurement: "BIG Prism", "Procurement Manager": "BIG Prism", Buyer: "BIG Prism", Associator: "Association", BusinessAssociation: "Association" }
const roleLabel = (r) => ROLE_LABELS[r] || r
/**
 * Reusable Header Component with Advanced Messages Feature
 * @param {Object} props
 * @param {string} props.userCollection - Firestore collection for user data
 * @param {string} props.userNameField - Path to username field
 * @param {string} props.logoField - Path to logo/image field
 * @param {string} props.portalName - Portal name (e.g., "Investor Portal")
 * @param {React.Component} props.NotificationComponent - Notification component to render
 * @param {Array} props.roleOptions - Available role options
 * @param {Function} props.onRoleSwitch - Custom role switch handler
 * @param {boolean} props.enableAdvancedMessages - Enable advanced messages dropdown
 * @param {string} props.messagesRoute - Custom route for messages page
 * @param {string} props.settingsRoute - Settings page for this dashboard
 * @param {string} props.messageSenderCollection - Collection to fetch sender names from
 */
function Header({
  user: propUser = null,
  userName: propUserName = null,
  profileLogo: propProfileLogo = null,
  profileData: propProfileData = null,
  userCollection = "universalProfiles",
  userNameField = "contactDetails.contactName",
  logoField = "entityOverview.companyLogo",
  portalName = "Portal",
  NotificationComponent,
  roleOptions = [],
  selectedRole: propSelectedRole = null,
  onRoleSwitch,
  enableAdvancedMessages = true,
  messagesRoute = "/support-messages",
  settingsRoute = "/settings",
  messageSenderCollection = "MyuniversalProfiles",
  customDocId = null,
  // Pages with their own greeting (advisors, 23 Dec 2026): show the logo only, without "Welcome back", the date,
  // Feedback and Book Session. Every other role leaves this off.
  plain = false,
}) {
  const navigate = useNavigate()
  const [date, setDate] = useState(new Date())
  const { user, userName, profileLogo, profileData, loading, error, refreshProfile } = useHeaderProfile(
    userCollection,
    userNameField,
    logoField,
    portalName === 'Portal' ? 'User' : portalName,
    customDocId
  )
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [showMessages, setShowMessages] = useState(false)
  const [showAddRole, setShowAddRole] = useState(false)
  const [unreadMessages, setUnreadMessages] = useState(0)
  const [recentMessages, setRecentMessages] = useState([])
  const [imageUploading, setImageUploading] = useState(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const roleFromLocalStorage = localStorage.getItem("selectedRole") || null
  const { availableRoles, selectedRole, addRole, switchRole, removeRole } = useRoles()
  const [newRoleInput, setNewRoleInput] = useState("")

  // Determine active role based on portalName, pathname, or explicit selectedRole
  const activeRole = useMemo(() => {
    // 1. Explicit prop passed to Header that matches user's available roles
    if (propSelectedRole && hasRole(availableRoles, propSelectedRole)) {
      return availableRoles.find((r) => isSameRole(r, propSelectedRole)) || propSelectedRole
    }
    // 2. Portal name passed to Header (e.g. "CMF Dashboard", "Investor Portal", etc.)
    if (portalName && portalName !== "Portal") {
      const matchByPortal = availableRoles.find((r) => isSameRole(r, portalName))
      if (matchByPortal) return matchByPortal
    }
    // 3. Current URL route pathname
    const currentPath = typeof window !== "undefined" ? window.location.pathname : ""
    if (currentPath && currentPath !== "/") {
      const matchByPath = availableRoles.find((r) => {
        const route = getRoleRoute(r)
        if (!route) return false
        const segment = route.split("/")[1]
        return segment && currentPath.includes(segment)
      })
      if (matchByPath) return matchByPath
    }
    // 4. Fallback to hook's selectedRole or localStorage
    return selectedRole || roleFromLocalStorage || ""
  }, [propSelectedRole, portalName, availableRoles, selectedRole, roleFromLocalStorage])

  // Keep localStorage selectedRole aligned with active portal role
  useEffect(() => {
    if (activeRole && activeRole !== roleFromLocalStorage) {
      try {
        localStorage.setItem("selectedRole", activeRole)
      } catch (e) {}
    }
  }, [activeRole, roleFromLocalStorage])

  
  const profileRef = useRef(null)
  const messagesRef = useRef(null)
  const modalRef = useRef(null)

  // Listen for sidebar state changes
  useEffect(() => {
    const handleSidebarStateChange = () => {
      const collapsed = document.body.classList.contains("sidebar-collapsed")
      setIsSidebarCollapsed(collapsed)
    }

    handleSidebarStateChange()
    const observer = new MutationObserver(handleSidebarStateChange)
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["class"],
    })

    return () => observer.disconnect()
  }, [])

  // Message display names are labels, never proof of sender identity.
  const resolveSenderName = async (uid, message = {}) => {
    if (uid === "system") return "BIG Marketplace Africa"
    if (message.fromName || message.sender) return message.fromName || message.sender
    if (!uid) return "Unknown sender"
    try {
      const publicDoc = await getDoc(doc(db, "publicProfiles", uid))
      if (publicDoc.exists()) {
        const data = publicDoc.data()
        return data.displayName || data.registeredName || data.name || "Marketplace member"
      }
    } catch (error) {
      console.warn("Sender display name unavailable:", error.code)
    }
    return "Marketplace member"
  }

  // Profile & roles managed by hooks (useHeaderProfile, useRoles)

  // Fetch unread messages and recent messages if enabled
  const effectiveUser = propUser || user
  useEffect(() => {
    if (!effectiveUser) return

    // Query for unread messages. `deleted` doesn't get cleared when a
    // message is trashed, so read==false alone still matches trashed
    // messages — filter those out client-side to match the count shown
    // in the Messages page inbox tab (!read && !deleted).
    const unreadQuery = query(
      collection(db, "messages"),
      where("to", "==", effectiveUser.uid),
      where("read", "==", false)
    )

    const unsubscribeUnread = onSnapshot(unreadQuery, (snapshot) => {
      const activeCount = snapshot.docs.filter((docSnap) => !docSnap.data().deleted).length
      setUnreadMessages(activeCount)
    }, (err) => {
      console.error("Error listening for unread messages:", err)
    })

    // If advanced messages is enabled, fetch recent messages with sender info
    if (enableAdvancedMessages) {
      const recentQuery = query(
        collection(db, "messages"),
        where("to", "==", effectiveUser.uid),
        where("read", "==", false),
        orderBy("date", "desc"),
        limit(10) // fetch a few extra since trashed ones get filtered out below
      )

      const unsubscribeRecent = onSnapshot(recentQuery, async (snapshot) => {
        const activeDocs = snapshot.docs.filter((docSnap) => !docSnap.data().deleted).slice(0, 5)

        const messagesWithSenders = await Promise.all(
          activeDocs.map(async (docSnap) => {
            const msg = docSnap.data()
            const senderName = await resolveSenderName(msg.from, msg)

            return {
              ...msg,
              id: docSnap.id,
              senderName,
              date: msg.date?.toDate?.() || new Date(msg.date)
            }
          })
        )

        setRecentMessages(messagesWithSenders)
      })

      return () => {
        unsubscribeUnread()
        unsubscribeRecent()
      }
    }

    return () => unsubscribeUnread()
  }, [effectiveUser, enableAdvancedMessages, messageSenderCollection])

  // Update date every minute
  useEffect(() => {
    const timer = setInterval(() => setDate(new Date()), 60000)
    return () => clearInterval(timer)
  }, [])

  // Click outside handlers
  useEffect(() => {
    function handleClickOutside(event) {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setShowProfileMenu(false)
      }
      if (messagesRef.current && !messagesRef.current.contains(event.target)) {
        setShowMessages(false)
      }
      if (modalRef.current && !modalRef.current.contains(event.target)) {
        setShowAddRole(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  // ESC key handler
  useEffect(() => {
    const handleEscKey = (event) => {
      if (event.key === "Escape") {
        if (showAddRole) setShowAddRole(false)
        if (showMessages) setShowMessages(false)
        if (showProfileMenu) setShowProfileMenu(false)
      }
    }

    document.addEventListener("keydown", handleEscKey)
    return () => document.removeEventListener("keydown", handleEscKey)
  }, [showAddRole, showMessages, showProfileMenu])

  const handleImageUpload = async (e) => {
    const file = e.target.files[0]
    if (!file) return

    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp"]
    if (!allowedTypes.includes(file.type)) {
      alert("Please select a valid image file (JPEG, PNG, GIF, or WebP)")
      return
    }

    const maxSize = 5 * 1024 * 1024
    if (file.size > maxSize) {
      alert("Image size must be less than 5MB")
      return
    }

    try {
      setImageUploading(true)
      const currentUser = auth.currentUser
      if (!currentUser) throw new Error("User not authenticated")

      const timestamp = Date.now()
      const fileName = `profile_images/${currentUser.uid}/${timestamp}_${file.name}`
      const storageRef = ref(storage, fileName)

      const uploadResult = await uploadBytes(storageRef, file)
      const downloadURL = await getDownloadURL(uploadResult.ref)

      const userDocRef = doc(db, userCollection, customDocId || currentUser.uid)
      const currentProfileDoc = await getDoc(userDocRef)
      const currentData = currentProfileDoc.exists() ? currentProfileDoc.data() : {}

      // Update nested field
      const updatePath = logoField.split('.')
      let updatedData = { ...currentData }
      let current = updatedData

      for (let i = 0; i < updatePath.length - 1; i++) {
        if (!current[updatePath[i]]) current[updatePath[i]] = {}
        current = current[updatePath[i]]
      }
      current[updatePath[updatePath.length - 1]] = downloadURL
      updatedData.updatedAt = new Date().toISOString()

      await updateDoc(userDocRef, updatedData)
      // Call refreshProfile to get latest profile data from hook
      if (typeof refreshProfile === "function") {
        await refreshProfile()
      }

      // Delete old image if exists
      const oldImagePath = logoField.split('.').reduce((obj, key) => obj?.[key], currentData)
      if (oldImagePath && oldImagePath !== downloadURL && oldImagePath.includes("firebase")) {
        try {
          const oldImageRef = ref(storage, oldImagePath)
          await deleteObject(oldImageRef)
        } catch (deleteError) {
          console.warn("Could not delete old image:", deleteError)
        }
      }
    } catch (error) {
      console.error("Error uploading image:", error)
      alert("Failed to upload image. Please try again.")
    } finally {
      setImageUploading(false)
    }
  }

const handleRoleSwitch = async (role) => {
  if (onRoleSwitch) {
    onRoleSwitch(role)
    return
  }
  const route = getRoleRoute(role)
  if (!route) {
    alert(`No page is configured for the role "${role}".`)
    return
  }
  try {
    await switchRole(role)
    navigate(route)
  } catch (err) {
    console.error("Failed to switch role", err)
    alert("Could not switch role. Please try again.")
  }
}

const addNewRole = async () => {
  if (!newRoleInput) return
  if (hasRole(availableRoles, newRoleInput)) {
    alert("Role already exists.")
    return
  }
  const route = getRoleRoute(newRoleInput)
  if (!route) {
    alert(`No page is configured for the role "${newRoleInput}".`)
    return
  }
  try {
    await addRole(newRoleInput) // also sets currentRole to the new role
    setShowAddRole(false)
    setNewRoleInput("")
    navigate(route)
  } catch (err) {
    console.error("Failed to add role:", err)
    alert("Error adding role")
  }
}


  const handleLogout = () => {
    auth.signOut().then(() => {
      sessionStorage.clear()
      navigate("/")
    }).catch((err) => {
      console.error("Sign out error:", err)
      sessionStorage.clear()
      navigate("/")
    })
  }

  // Mark all messages as read
  const markAllAsRead = async () => {
    try {
      const q = query(
        collection(db, "messages"),
        where("to", "==", effectiveUser.uid),
        where("read", "==", false)
      )
      
      const snapshot = await getDocs(q)
      const batch = writeBatch(db)
      
      snapshot.docs.forEach((docSnap) => {
        batch.update(docSnap.ref, { read: true })
      })
      
      await batch.commit()
      setUnreadMessages(0)
      setRecentMessages([])
    } catch (err) {
      console.error("Error marking messages as read:", err)
    }
  }

const getAvailableRoleOptions = () =>
  roleOptions.filter((role) => !hasRole(availableRoles, role))


  const effectiveProfileLogo = propProfileLogo || profileLogo
  const effectiveProfileData = propProfileData || profileData
  // NGOs are welcomed by their organisation's name, not the contact person or email (NGO mode, 22 Dec 2026).
  // Everyone else keeps the existing name.
  const ngoName = userCollection === "universalProfiles" && isNgoProfileData(effectiveProfileData) ? organisationName(effectiveProfileData) : ""
  const effectiveUserName = ngoName || propUserName || userName
  const nameReady = !loading && Boolean(effectiveUserName)
  const getProfileImage = () => {
    return effectiveProfileLogo || (logoField.split('.').reduce((obj, key) => obj?.[key], effectiveProfileData))
  }

  const formattedDate = date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  })

  if (error) {
    return <div className={styles.error}>{error}</div>
  }

  return (
    <header
      className={styles.header}
      data-sidebar-collapsed={isSidebarCollapsed}
    >
      <div className={styles.headerLeft}>
        <div className={`${styles.headerLogo} ${plain ? styles.headerLogoAlways : ""}`}>
          {/* The BIG logo goes to the BIG Marketplace website (the SME menu's Home is now My Website). */}
          <a href="/" aria-label="BIG Marketplace website" style={{ display: "inline-flex" }}>
            <img src="/MainLogo.png" alt="BIG Marketplace" className={styles.logoImage} />
          </a>
        </div>

        {!plain && <div className={styles.welcomeContainer}>
          <h1 className={styles.welcomeMessage}>
            {/* The name shows once the profile has loaded, never a stand-in such as "Company" (22 Dec 2026). */}
            Welcome back{nameReady ? <>, <span className={styles.userName}>{effectiveUserName}</span></> : null}
          </h1>
          <div className={styles.dateDisplay}>
            <Calendar size={14} className={styles.calendarIcon} />
            {formattedDate}
          </div>
        </div>}

        {!plain && <div className={styles.headerButtons}>
          <Feedback />
          <BookSession />
        </div>}
      </div>

      <div className={styles.headerRight}>
        <div className={styles.headerIcons}>
          {NotificationComponent && (
            <div className={styles.iconWrapper}>
              <NotificationComponent />
            </div>
          )}

          <div className={styles.iconWrapper} ref={messagesRef}>
            <button
              className={`${styles.iconButton} ${showMessages ? styles.active : ""}`}
              onClick={() => {
                setShowMessages(!showMessages)
                setShowProfileMenu(false)
              }}
              aria-label="Messages"
            >
              <div className={styles.messageIconContainer}>
                <Mail size={20} />
                {unreadMessages > 0 && (
                  <span className={styles.messageBadge}>
                    {unreadMessages > 9 ? "9+" : unreadMessages}
                  </span>
                )}
              </div>
            </button>

            {showMessages && enableAdvancedMessages && (
              <div className={`${styles.dropdownMenu} ${styles.messagesDropdown}`}>
                <div className={styles.dropdownHeader}>
                  <h3>Messages</h3>
                  {unreadMessages > 0 && (
                    <button 
                      className={styles.markReadButton}
                      onClick={markAllAsRead}
                    >
                      Mark all as read
                    </button>
                  )}
                </div>
                <div className={styles.dropdownDivider}></div>
                <div className={styles.messagesList}>
                  {recentMessages.length === 0 ? (
                    <div className={styles.messageItem}>
                      <div className={styles.noMessages}>
                        <Mail size={24} className={styles.noMessagesIcon} />
                        <p>No new messages</p>
                      </div>
                    </div>
                  ) : (
                    recentMessages.map((msg) => (
                      <div 
                        key={msg.id} 
                        className={`${styles.messageItem} ${styles.unread}`}
                        onClick={() => {
                          // Open this message, not just the inbox.
                          const fromBig = !msg.from || msg.from === user?.uid || msg.type === "billing" || msg.from === "system" || /^big ?marketplace\b/i.test(msg.from)
                          navigate(`${messagesRoute}?with=${encodeURIComponent(fromBig ? `big:${msg.id}` : msg.from)}`)
                          setShowMessages(false)
                        }}
                      >
                        <div className={styles.messageAvatar}>
                          <div className={styles.avatarPlaceholder}>
                            {msg.senderName?.charAt(0).toUpperCase() || "U"}
                          </div>
                        </div>
                        <div className={styles.messageContent}>
                          <p className={styles.messageSender}>
                            {msg.senderName || "Unknown Funder"}
                          </p>
                          <p className={styles.messageText}>
                            {msg.subject || "No subject"}
                          </p>
                          <p className={styles.messageTime}>
                            {msg.date.toLocaleString("en-US", {
                              hour: "2-digit",
                              minute: "2-digit",
                              day: "numeric",
                              month: "short"
                            })}
                          </p>
                        </div>
                        <ChevronRight size={16} className={styles.messageArrow} />
                      </div>
                    ))
                  )}
                </div>
                <div className={styles.dropdownFooter}>
                  <button 
                    className={styles.viewAllButton}
                    onClick={() => {
                      navigate(messagesRoute)
                      setShowMessages(false)
                    }}
                  >
                    View all messages
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className={styles.profileWrapper} ref={profileRef}>
          <button
            className={styles.profileButton}
            onClick={() => {
              setShowProfileMenu(!showProfileMenu)
              setShowMessages(false)
            }}
          >
            <div className={styles.profileImageContainer}>
              {getProfileImage() ? (
                <img
                  src={getProfileImage()}
                  alt="Profile"
                  className={styles.profileImage}
                />
              ) : (
                <div className={styles.profilePlaceholder}>
                  {nameReady ? effectiveUserName?.charAt(0).toUpperCase() : ""}
                </div>
              )}
            </div>
          </button>

          {showProfileMenu && (
            <div className={styles.dropdownMenu}>
              <div className={styles.dropdownHeader}>
                <div className={styles.profileInfoLarge}>
                  <div className={styles.profileImageLarge}>
                    {getProfileImage() ? (
                      <img src={getProfileImage()} alt="Profile" />
                    ) : (
                      <div className={styles.profilePlaceholderLarge}>
                        {nameReady ? effectiveUserName?.charAt(0).toUpperCase() : ""}
                      </div>
                    )}
                    <label
                      htmlFor="profile-upload"
                      className={`${styles.changeAvatarButton} ${
                        imageUploading ? styles.uploading : ""
                      }`}
                    >
                      {imageUploading ? (
                        <>
                          <Upload size={12} className={styles.spinning} />
                          Uploading...
                        </>
                      ) : (
                        "Change"
                      )}
                      <input
                        id="profile-upload"
                        type="file"
                        accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
                        onChange={handleImageUpload}
                        disabled={imageUploading}
                        style={{ display: "none" }}
                      />
                    </label>
                  </div>
                  <div>
                    <h3 className={styles.profileNameLarge}>{effectiveUserName}</h3>
                    <p className={styles.profileEmailLarge}>{user?.email}</p>
                    <p className={styles.profileRole}>{roleLabel(portalName)}</p>
                  </div>
                </div>
              </div>

              <div className={styles.dropdownDivider}></div>

              <div className={styles.dropdownMenuItems}>
                <button
                  className={styles.dropdownItem}
                  onClick={() => {
                    navigate(settingsRoute)
                    setShowProfileMenu(false)
                  }}
                >
                  <Settings size={16} />
                  <span>Settings</span>
                </button>

                <button
                  className={`${styles.dropdownItem} ${styles.addRoleTrigger}`}
                  onClick={() => {
                    setShowAddRole(true)
                    setShowProfileMenu(false)
                  }}
                >
                  <User size={16} />
                  <span>+ Add New Role</span>
                </button>
              </div>

              {availableRoles.length > 1 && (
                <>
                  <div className={styles.dropdownDivider}></div>
                  <div className={styles.dropdownSubheader}>Switch Profile</div>

                  {/* Scrollable roles list */}
                  <div className={styles.rolesList}>
                    {availableRoles.map((role, idx) => {
                      const isCurrent = isSameRole(activeRole, role)
                      return (
                        <div
                          key={idx}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            width: "100%",
                          }}
                        >
                          <button
                            className={`${styles.dropdownItem} ${isCurrent ? styles.activeRole : ""}`}
                            onClick={() => {
                              setShowProfileMenu(false)
                              if (!isCurrent) handleRoleSwitch(role)
                            }}
                            disabled={isCurrent}
                            aria-current={isCurrent ? "true" : undefined}
                            title={isCurrent ? "Currently selected" : undefined}
                            style={{ flex: 1 }}
                          >
                            <User size={16} />
                            <span>{roleLabel(role)}</span>
                          </button>
                          {!isCurrent && removeRole && (
                            <button
                              type="button"
                              onClick={async (e) => {
                                e.stopPropagation()
                                if (window.confirm(`Remove ${roleLabel(role)} profile from this account?`)) {
                                  try {
                                    await removeRole(role)
                                  } catch (err) {
                                    console.error("Could not remove role:", err)
                                  }
                                }
                              }}
                              title={`Remove ${roleLabel(role)} role`}
                              style={{
                                background: "none",
                                border: "none",
                                color: "#A1887F",
                                cursor: "pointer",
                                padding: "4px 8px",
                                fontSize: "14px",
                                lineHeight: 1,
                              }}
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </>
              )}

              <div className={styles.dropdownDivider}></div>
              <div className={styles.dropdownFooter}>
                <button className={styles.logoutButton} onClick={handleLogout}>
                  <LogOut size={16} />
                  <span>Log Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add Role Modal */}
      {showAddRole && (
        <div className={styles.modalOverlay}>
          <div className={styles.addRoleModal} ref={modalRef}>
            <div className={styles.modalHeader}>
              <h3>Add New Role</h3>
              <button
                className={styles.modalClose}
                onClick={() => setShowAddRole(false)}
              >
                <X size={20} />
              </button>
            </div>
            <div className={styles.modalContent}>
              <p className={styles.modalDescription}>
                Select a new role to add to your profile:
              </p>
              <div className={styles.roleSelector}>
                <label htmlFor="role-select">Available Roles:</label>
                <select
                  id="role-select"
                  value={newRoleInput}
                  onChange={(e) => setNewRoleInput(e.target.value)}
                  className={styles.roleSelect}
                >
                  <option value="">Select a role</option>
                  {getAvailableRoleOptions().map((role, idx) => (
                    <option key={idx} value={role}>
                      {roleLabel(role)}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.modalActions}>
                <button
                  className={styles.btnCancel}
                  onClick={() => setShowAddRole(false)}
                >
                  Cancel
                </button>
                <button
                  className={styles.btnAdd}
                  onClick={addNewRole}
                  disabled={!newRoleInput}
                >
                  <User size={16} />
                  Add Role
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}

export default Header
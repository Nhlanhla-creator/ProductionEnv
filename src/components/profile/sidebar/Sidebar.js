import {sidebarItemMatches} from "../../../utils/sidebar-route"
import { useState, useEffect, useCallback, useMemo } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import {
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Menu,
  X,
  LifeBuoy,
  LogOut,
  ExternalLink,
} from "lucide-react"
import styles from "./Sidebar.module.css"
import NeedHelp from "../../../NeedHelp2"
import { useHeaderProfile } from "../../../hooks/useHeaderProfile"
import { auth } from "../../../firebaseConfig"

/* Keyboard access (QA, open item from #64): menu rows are divs, so give each one a button role, a tab stop and
   Enter/Space. Only the focused row reacts, so a key on a submenu row doesn't also toggle its parent. */
const keyActivate = (fn, extra = {}) => ({
  role: "button",
  tabIndex: 0,
  ...extra,
  onKeyDown: (e) => {
    if (e.target !== e.currentTarget) return
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      fn(e)
    }
  },
})


const PHONE_MAX = 768

function Sidebar({ 
  menuItems, 
  userName: propUserName = null, 
  portalTitle = "Dashboard",
  userCollection = "universalProfiles",
  userNameField = "contactDetails.contactName",
  onLogout,
  storageKey = "sidebarCollapsed",
  autoExpandMenus = {},
  enableNested = false,  // ← NEW: enables nested submenus (3rd level)
  customDocId = null,
  objectiveViewControl = null,
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const [expandedMenus, setExpandedMenus] = useState(autoExpandMenus)
  // Phones (22 Dec 2026, every role): the menu starts closed and covers the page only while open.
  // The open/closed choice saved on a computer is kept for the computer and ignored on a phone.
  const isPhone = () => typeof window !== "undefined" && window.innerWidth <= PHONE_MAX
  const [isCollapsed, setIsCollapsed] = useState(() => isPhone())
  const [showHelpModal, setShowHelpModal] = useState(false)
  const { userName: hookUserName } = useHeaderProfile(
    userCollection,
    userNameField,
    "entityOverview.companyLogo",
    "User",
    customDocId
  )

  const effectiveUserName = (propUserName && propUserName !== "User") ? propUserName : (hookUserName || propUserName || "User")

  // Memoize menuItems to prevent unnecessary re-renders
  const memoizedMenuItems = useMemo(() => menuItems, [JSON.stringify(menuItems)])

  // Load collapse state from localStorage
  useEffect(() => {
    if (isPhone()) { setIsCollapsed(true); return }
    let savedState = null
    try { savedState = localStorage.getItem(storageKey) } catch { /* storage may be blocked */ }
    if (savedState !== null) {
      try { setIsCollapsed(JSON.parse(savedState)) } catch { /* ignore a damaged value */ }
    }
  }, [storageKey])

  // Turning a tablet or narrowing the window to phone size closes the menu.
  useEffect(() => {
    const onResize = () => { if (isPhone()) setIsCollapsed(true) }
    window.addEventListener("resize", onResize)
    return () => window.removeEventListener("resize", onResize)
  }, [])

  // Save collapse state and update body class
  useEffect(() => {
    if (!isPhone()) {
      try { localStorage.setItem(storageKey, JSON.stringify(isCollapsed)) } catch { /* storage may be blocked */ }
    }
    if (isCollapsed) {
      document.body.classList.add("sidebar-collapsed")
    } else {
      document.body.classList.remove("sidebar-collapsed")
    }
  }, [isCollapsed, storageKey])

  useEffect(() => {
    const desiredExpansions = {}

    // If nested submenus are enabled, check 3 levels deep
    if (enableNested) {
      const findParentIds = (items, parentId = null) => {
        for (const item of items) {
          const isActiveRoute = sidebarItemMatches(item, location, true)
          
          if (isActiveRoute) {
            if (parentId) desiredExpansions[parentId] = true
            desiredExpansions[item.id] = true
            return true
          }
          if (item.subItems) {
            const found = findParentIds(item.subItems, item.id)
            if (found) {
              if (parentId) desiredExpansions[parentId] = true
              desiredExpansions[item.id] = true
              return true
            }
          }
        }
        return false
      }

      memoizedMenuItems.forEach((item) => {
        if (item.subItems) {
          findParentIds(item.subItems, item.id)
        }
      })
    } else {
      // Original flat route matching (2 levels only)
      memoizedMenuItems.forEach((item) => {
        if (item.hasSubmenu && item.subItems) {
          const shouldExpand = item.subItems.some(
            (subItem) =>
              sidebarItemMatches(subItem, location, true)
          )
          if (shouldExpand) desiredExpansions[item.id] = true
        }
      })
    }

    setExpandedMenus((prev) => {
      const merged = { ...prev, ...desiredExpansions }
      if (JSON.stringify(prev) === JSON.stringify(merged)) return prev
      return merged
    })
  }, [location.pathname, location.search, memoizedMenuItems, enableNested])

  const handleItemClick = useCallback((item) => {
    // An item can act instead of navigating, e.g. My Website opens the company site in a new tab.
    if (typeof item.onSelect === "function") {
      item.onSelect()
      if (window.innerWidth <= 768) setIsCollapsed(true)
      return
    }
    if (item.hasSubmenu) {
      // Toggle submenu expansion (for ALL items with submenu)
      setExpandedMenus((prev) => ({
        ...prev,
        [item.id]: !prev[item.id],
      }))
      // ONLY navigate for "growth-tools" (My Growth Suite)
      if (item.id === 'growth-tools' && item.route) {
        navigate(item.route)
      }
    } else if (item.route) {
      // Regular items without submenu navigate normally
      navigate(item.route)
      // Close sidebar on mobile after navigation
      if (window.innerWidth <= 768) {
        setIsCollapsed(true)
      }
    }
  }, [navigate])

  const handleSubItemClick = useCallback((subItem, e) => {
    e.stopPropagation()
    // If nested submenus are enabled and this item has its own submenu, toggle it
    if (enableNested && subItem.hasSubmenu && subItem.subItems) {
      setExpandedMenus((prev) => ({
        ...prev,
        [subItem.id]: !prev[subItem.id],
      }))
      return
    }
    if (subItem.route && subItem.route !== "#") {
      navigate(subItem.route)
      // Close sidebar on mobile
      if (window.innerWidth <= 768) {
        setIsCollapsed(true)
      }
    }
  }, [navigate, enableNested])

  const toggleSidebar = useCallback(() => {
    setIsCollapsed(!isCollapsed)
  }, [isCollapsed])

  const handleLogout = useCallback(() => {
    if (onLogout) {
      onLogout()
    } else {
      auth.signOut().then(() => {
        sessionStorage.clear()
        navigate("/")
      }).catch((err) => {
        console.error("Sign out error:", err)
        sessionStorage.clear()
        navigate("/")
      })
    }
  }, [onLogout, navigate])

  const getInitials = useCallback((name) => {
    return name
      .split(" ")
      .map((word) => word.charAt(0))
      .slice(0, 2)
      .join("")
      .toUpperCase()
  }, [])

  const isMenuItemActive = useCallback((item) => {
    return sidebarItemMatches(item,location)
  }, [location.pathname, location.search])

  // NEW: Function to render third level items (sub-submenu)
  const renderSubSubItems = useCallback((subItems) => {
    return subItems.map((subItem) => (
      <div
        key={subItem.id}
        title={subItem.label}
        className={`${styles.subSubmenuItem} ${
          sidebarItemMatches(subItem,location) ? styles.active : ""
        }`}
        {...keyActivate((e) => e.currentTarget.click())}
        onClick={(e) => {
          e.stopPropagation()
          if (subItem.route && subItem.route !== "#") {
            navigate(subItem.route)
            if (window.innerWidth <= 768) {
              setIsCollapsed(true)
            }
          }
        }}
      >
        <div className={styles.subSubmenuIcon}>{subItem.icon}</div>
        <span className={styles.subSubmenuLabel}>{subItem.label}</span>
      </div>
    ))
  }, [location.pathname, location.search, navigate])

  // Memoize rendered menu items
  const renderedMenuItems = useMemo(() => (
    memoizedMenuItems.map((item, index) => (
      <div
        key={item.id}
        className={`${styles.menuItem} ${
          isMenuItemActive(item) ? styles.active : ""
        } ${item.hasSubmenu ? styles.hasSubmenu : ""} ${
          expandedMenus[item.id] ? styles.expanded : ""
        }`}
        style={{ "--index": index }}
        onClick={() => handleItemClick(item)}
      >
        <div className={styles.menuItemWrapper} {...keyActivate(() => handleItemClick(item), { "aria-label": item.label, ...(item.hasSubmenu ? { "aria-expanded": !!expandedMenus[item.id] } : {}) })}>
          <div className={styles.menuIconContainer} style={{color: isMenuItemActive(item) && 'white'}}>{item.icon}</div>
          {!isCollapsed && (
            <>
              <span className={styles.menuLabel}>{item.label}</span>
              {item.external && (
                <ExternalLink size={14} aria-label="opens in a new tab" style={{ marginLeft: 6, opacity: 0.75, flexShrink: 0 }} />
              )}
              {item.hasSubmenu && (
                <div className={styles.submenuToggle}>
                  <ChevronDown
                    size={16}
                    className={expandedMenus[item.id] ? styles.rotated : ""}
                  />
                </div>
              )}
            </>
          )}
        </div>

        {/* Tooltip for collapsed state */}
        {isCollapsed && (
          <div className={styles.sidebarTooltip}>{item.label}</div>
        )}

        {/* Submenu - Level 2 */}
        {item.hasSubmenu && expandedMenus[item.id] && !isCollapsed && (
          <div className={styles.submenu}>
            {item.subItems?.map((subItem) => {
              // Check if this sub-item has its own submenu (third level)
              const hasSubSubmenu = enableNested && subItem.hasSubmenu && subItem.subItems
              const isSubExpanded = expandedMenus[subItem.id] || false

              return (
                <div key={subItem.id}>
                  {/* Submenu item - Level 2 */}
                  <div
                    title={subItem.label}
                    className={`${styles.submenuItem} ${
                      sidebarItemMatches(subItem,location) ? styles.active : ""
                    } ${hasSubSubmenu ? styles.hasChildren : ""}`}
                    {...keyActivate((e) => e.currentTarget.click(), hasSubSubmenu ? { "aria-expanded": isSubExpanded } : {})}
                    onClick={(e) => {
                      e.stopPropagation()
                      if (hasSubSubmenu) {
                        // Toggle third level
                        setExpandedMenus((prev) => ({
                          ...prev,
                          [subItem.id]: !prev[subItem.id],
                        }))
                      } else if (subItem.route && subItem.route !== "#") {
                        navigate(subItem.route)
                        if (window.innerWidth <= 768) {
                          setIsCollapsed(true)
                        }
                      }
                    }}
                  >
                    <div className={styles.submenuIcon}>{subItem.icon}</div>
                    <span className={styles.submenuLabel}>{subItem.label}</span>
                    {hasSubSubmenu && (
                      <ChevronDown
                        size={14}
                        className={`${styles.submenuChevron} ${
                          isSubExpanded ? styles.rotated : ""
                        }`}
                      />
                    )}
                  </div>

                  {/* Sub-submenu - Level 3 (RAPs children) */}
                  {hasSubSubmenu && isSubExpanded && (
                    <div className={styles.subSubmenu}>
                      {renderSubSubItems(subItem.subItems)}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    ))
  ), [memoizedMenuItems, isCollapsed, expandedMenus, isMenuItemActive, handleItemClick, location.pathname, location.search, navigate, enableNested, renderSubSubItems])

  return (
    <>
      {/* Mobile Toggle */}
      <div className={`${styles.mobileToggle} ${isCollapsed ? styles.collapsed : ""}`}>
        <button onClick={toggleSidebar} className={styles.mobileToggleBtn} aria-label={isCollapsed ? "Open menu" : "Close menu"} aria-expanded={!isCollapsed}>
          {isCollapsed ? <Menu size={24} /> : <X size={24} />}
          <span className={styles.mobileToggleText}>Menu</span>
        </button>
      </div>

      {/* Phones: tapping the page beside the open menu closes it. */}
      {!isCollapsed && (
        <div className={styles.phoneBackdrop} onClick={() => setIsCollapsed(true)} aria-hidden="true" />
      )}

      {/* Sidebar */}
      <div className={`${styles.sidebar} ${isCollapsed ? styles.collapsed : ""}`}>
        {/* Collapse Toggle */}
        <button className={styles.sidebarToggle} onClick={toggleSidebar}>
          {isCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
        </button>

        {/* Header */}
        <div className={styles.companyHeader}>
          <div className={styles.logoCircle}>{getInitials(effectiveUserName)}</div>
          {!isCollapsed && (
            <div className={styles.companyInfo}>
              <div className={styles.companyName}>{effectiveUserName}</div>
              <div className={styles.dashboardTitle}>{portalTitle}</div>
            </div>
          )}
        </div>

        {/* Menu Items */}
        <div className={styles.menuContainer}>
          {objectiveViewControl && (
            <button
              type="button"
              className={styles.objectiveViewButton}
              onClick={objectiveViewControl.onClick}
              title={objectiveViewControl.label}
              aria-label={objectiveViewControl.label}
            >
              {isCollapsed ? "All" : objectiveViewControl.label}
            </button>
          )}
          <nav className={styles.menu} role="navigation">
            {renderedMenuItems}
          </nav>
        </div>

        {/* Help Section */}
        <div className={styles.helpSection} {...keyActivate(() => setShowHelpModal(true))} onClick={() => setShowHelpModal(true)}>
          <div className={styles.helpIcon}>
            <LifeBuoy size={18} />
          </div>
          {!isCollapsed && <span className={styles.helpLabel}>Need Help?</span>}
          {isCollapsed && <div className={styles.sidebarTooltip}>Need Help?</div>}
        </div>

        {/* Logout */}
        <div className={styles.logoutSection} {...keyActivate(handleLogout)} onClick={handleLogout}>
          <div className={styles.logoutIcon}>
            <LogOut size={18} />
          </div>
          {!isCollapsed && <span className={styles.logoutLabel}>Sign Out</span>}
          {isCollapsed && <div className={styles.sidebarTooltip}>Sign Out</div>}
        </div>
      </div>

      {/* Help Modal */}
      <NeedHelp open={showHelpModal} onClose={() => setShowHelpModal(false)} />
    </>
  )
}

export default Sidebar
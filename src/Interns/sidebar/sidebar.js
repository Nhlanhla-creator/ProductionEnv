import Sidebar from "../../components/profile/sidebar/Sidebar"
import { useUserProfile } from "../../hooks/useUserProfile"
import { internMenuItems } from "../../config/menuConfig"

const STORAGE_KEY = "internSidebarCollapsed"

// Phones (intern round, 22 Dec 2026). The shared sidebar and layout are frozen with the SME dashboard, so these
// rules sit here and only load on intern pages:
// - the sidebar starts closed on a phone, even if it was left open on a computer;
// - the Menu button stays above the open sidebar, so it can close it again;
// - the content uses the full width (no 80px gap for a sidebar that is hidden on phones);
// - the header leaves room for the Menu button, so it no longer covers the BIG logo.
if (typeof window !== "undefined" && window.innerWidth <= 768) {
  try { window.localStorage.setItem(STORAGE_KEY, "true") } catch { /* storage may be blocked */ }
}
const PHONE_CSS = `
@media (max-width: 768px) {
  .app-layout > [class*="mainContent"] { margin-left: 0 !important; min-width: 100% !important; width: 100% !important; }
  .app-layout [class*="mobileToggle"] { z-index: 1002 !important; top: 12px !important; left: 12px !important; }
  .app-layout > [class*="mainContent"] header { padding-left: 76px !important; }
}
`

function InternSidebar() {
  const { userName } = useUserProfile(
    "internProfiles",
    "formData.personalOverview.fullName",
    "Intern"
  )

  return (
    <>
      <style>{PHONE_CSS}</style>
      <Sidebar
        menuItems={internMenuItems}
        userName={userName}
        portalTitle="Intern Dashboard"
        storageKey={STORAGE_KEY}
      />
    </>
  )
}

export default InternSidebar

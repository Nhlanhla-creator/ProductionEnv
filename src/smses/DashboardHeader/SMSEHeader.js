import Header from "../../components/profile/header/Header"
import SupplierBell from "../../opportunities/SupplierBell"
import { useHeaderProfile } from "../../hooks/useHeaderProfile"
import { useMessages } from "../../hooks/useMessages"
import { useRoles } from "../../hooks/useRoles"
import { headerProfiles, profileRoleOptions } from "../../config/headerConfig"

function SMSEHeader({ sidebarCollapsed }) {
  const config = headerProfiles.sme

  const { user, userName, profileLogo, profileData } = useHeaderProfile(
    config.collection,
    config.nameField,
    config.logoField,
    config.fallbackName
  )

  const { unreadCount } = useMessages(user)
  const { availableRoles, selectedRole, addRole } = useRoles()

  // Custom CSS class for SMSE layout
  const smseClassName = sidebarCollapsed ? 'sidebar-collapsed' : ''

  return (
    <div className={smseClassName}>
      <Header
        user={user}
        userName={userName}
        profileLogo={profileLogo}
        profileData={profileData}
        unreadMessages={unreadCount}
        portalName={config.portalName}
        availableRoles={availableRoles}
        selectedRole={selectedRole}
        roleOptions={profileRoleOptions.sme}
        onAddRole={addRole}
        NotificationComponent={SupplierBell}
        userCollection={config.collection}
        logoField={config.logoField}
        enableAdvancedMessages={true}
        messagesRoute="/messages"
        messageSenderCollection="MyuniversalProfiles"
      />
    </div>
  )
}

export default SMSEHeader
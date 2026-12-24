import Header from "../../components/profile/header/Header"
import Notifications from "../../Notifications"
import { useHeaderProfile } from "../../hooks/useHeaderProfile"
import { useMessages } from "../../hooks/useMessages"
import { useRoles } from "../../hooks/useRoles"
import { headerProfiles, profileRoleOptions } from "../../config/headerConfig"
import useAdvisorName from "../useAdvisorName"

function AdvisorHeader() {
  const config = headerProfiles.advisor

  const { user, profileLogo, profileData } = useHeaderProfile(
    config.collection,
    config.nameField,
    config.logoField,
    config.fallbackName
  )

  // The advisor's own name (profile, then settings), never the email prefix or the company-name field
  // the shared header config reads.
  const advisorName = useAdvisorName(config.fallbackName)
  const { unreadCount } = useMessages(user)
  const { availableRoles, selectedRole, addRole } = useRoles()

  return (
    <Header
      plain
      user={user}
      userName={advisorName}
      profileLogo={profileLogo}
      profileData={profileData}
      unreadMessages={unreadCount}
      portalName={config.portalName}
      availableRoles={availableRoles}
      selectedRole={selectedRole}
      roleOptions={profileRoleOptions.advisor}
      onAddRole={addRole}
      NotificationComponent={Notifications}
      userCollection={config.collection}
      logoField={config.logoField}
    />
  )
}

export default AdvisorHeader
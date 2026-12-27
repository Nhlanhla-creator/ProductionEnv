import Header from "../../components/profile/header/Header"
import Notifications from "../../Notifications"
import { useHeaderProfile } from "../../hooks/useHeaderProfile"
import { headerProfiles, profileRoleOptions } from "../../config/headerConfig"

/** The shared header, as on every other dashboard: Switch Profile, Add New Role, Messages and the bell. */
function AssociateHeader() {
  const config = headerProfiles.associator
  const { user, userName, profileLogo, profileData } = useHeaderProfile(
    config.collection,
    config.nameField,
    config.logoField,
    config.fallbackName
  )

  return (
    <Header
      user={user}
      userName={userName}
      profileLogo={profileLogo}
      profileData={profileData}
      portalName={config.portalName}
      roleOptions={profileRoleOptions.associator}
      NotificationComponent={Notifications}
      userCollection={config.collection}
      logoField={config.logoField}
      messagesRoute="/associator-messages"
    />
  )
}

export default AssociateHeader

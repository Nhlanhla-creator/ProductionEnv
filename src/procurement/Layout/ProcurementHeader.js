import React from "react"
import Header from "../../components/profile/header/Header"
import { useHeaderProfile } from "../../hooks/useHeaderProfile"
import { useMessages } from "../../hooks/useMessages"
import { useRoles } from "../../hooks/useRoles"
import { useBuyerProfile } from "../hooks/useBuyerProfile"
import { useOurName } from "../hooks/useOurName"
import CorporateBell from "./CorporateBell"
import { useTenantScope } from "../../context/TenantScopeContext"
import { headerProfiles, profileRoleOptions } from "../../config/headerConfig"

function ProcurementHeader() {
  const wl = useTenantScope()
  const config = headerProfiles.procurement || {
    collection: "universalProfiles",
    nameField: "contactDetails.contactName",
    logoField: "entityOverview.companyLogo",
    portalName: "BIG Prism",
    fallbackName: "your organisation",
  }

  const { user, userName, profileLogo, profileData } = useHeaderProfile(
    config.collection,
    config.nameField,
    config.logoField,
    config.fallbackName
  )

  // The organisation's name, or the name chosen at sign-up until the profile has one
  const { profile } = useBuyerProfile()
  const name = useOurName(profile) || userName

  const { unreadCount } = useMessages(user)
  const { availableRoles, selectedRole, addRole, removeRole } = useRoles()

  return (
    <Header
      user={user}
      userName={name}
      profileLogo={profileLogo}
      profileData={profileData}
      unreadMessages={unreadCount}
      portalName={config.portalName}
      availableRoles={availableRoles}
      selectedRole={selectedRole}
      roleOptions={profileRoleOptions.procurement}
      onAddRole={addRole}
      NotificationComponent={wl?.isWhiteLabel ? undefined : CorporateBell}
      userCollection={config.collection}
      logoField={config.logoField}
      enableAdvancedMessages={false}
      messagesRoute="/procurement/interactions"
      messageSenderCollection="universalProfiles"
    />
  )
}

export default ProcurementHeader

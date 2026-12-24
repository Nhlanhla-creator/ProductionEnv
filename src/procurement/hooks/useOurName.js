import { useAuth } from "../../context/useAuth"

/** The organisation's name for the menu and header. Until it's given: the name chosen at sign-up, never "User". */
export const ourName = (profile, account) => {
  const o = profile?.organisation || {}
  return [o.tradingName, o.registeredName, o.legalName, account?.username].map((n) => String(n || "").trim()).find(Boolean) || null
}

export function useOurName(profile) {
  const { userData } = useAuth()
  return ourName(profile, userData)
}

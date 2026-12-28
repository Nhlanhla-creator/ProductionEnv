import { doc, getDoc } from "firebase/firestore"

/**
 * The name given at sign-up, for a catalyst that hasn't filled in its organisation name yet (28 Dec 2026).
 * Until then the menu said "Accelerator Program" and the header "Catalyst", whatever kind of catalyst it was.
 * Only catalysts for now: other dashboards keep their own fallbacks.
 */
export const SIGN_UP_NAME_COLLECTIONS = ["catalystProfiles"]

export const nameFromUserRecord = (u) =>
  [u?.companyName, u?.organisationName, u?.username, u?.displayName].find((v) => typeof v === "string" && v.trim())?.trim() || ""

/** Entity names saved on the profile record; when there is none, the sign-up name is used. */
export const hasEntityName = (data) => {
  const e = data?.formData?.entityOverview || data?.entityOverview || {}
  return Boolean((e.tradingName || "").trim() || (e.registeredName || "").trim())
}

export async function signUpName(db, collection, uid, profileData) {
  if (!SIGN_UP_NAME_COLLECTIONS.includes(collection) || !uid || hasEntityName(profileData)) return ""
  try {
    const snap = await getDoc(doc(db, "users", uid))
    return snap.exists() ? nameFromUserRecord(snap.data()) : ""
  } catch {
    return ""
  }
}

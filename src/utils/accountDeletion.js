/**
 * Account deletion for every role (ADM-11, agreed 24 Dec 2026). Plan: claude/account-deletion-plan.md.
 *
 * - The member (Settings) or a BIG admin picks one or more roles. Picking every role deletes the account.
 * - Days 0 to 7: the role is hidden from other members, but the member can still sign in. Every page
 *   shows a countdown with "Keep my account".
 * - Days 7 to 30: hidden, and the role can't be opened. A BIG admin can still restore it.
 * - Day 30: personal information is removed and an anonymous record is kept for BIG Insights and
 *   My Portfolio (see anonymise.js). The server's daily run does this on day 30 and deletes the sign-in account
 *   (B33, backend/deletion/); BIG admins can still press "Remove personal data". The steps live in deletionSteps.js.
 *
 * Saved on `users/{uid}`:
 *   roles[role] = { ...as before, deletedStatus: true, deletedAt, signInUntil, removeOn, deletedBy, deletedByUid }
 *   deletionPending: true while any role is waiting (BIG admins' Pending deletion list reads this)
 *   deletionRoles: [role, ...]
 * Each role's own profile record gets `deletionPending: true`, so lists can leave it out (PR B).
 *
 * BIG Prism and tenders (agreed 27 Dec 2026):
 * - A corporate's live tenders are paused while it counts down (suppliers can't see them; bids already sent are kept)
 *   and come back with Keep my account or a BIG admin's Restore.
 * - Day 30, corporate: an anonymous copy of each tender stays (removed for good); its BIG Prism working records,
 *   bigPrism/{uid}/..., and its invitations are deleted; bids sent to it lose its name.
 * - Day 30, SME/NGO: its bids keep the price and dates, and lose its name, message and files; its invitations go.
 */
import { doc, getDoc, setDoc, updateDoc, collection, query, where, getDocs, deleteDoc, deleteField, serverTimestamp } from "firebase/firestore"
import { auth, db, storage } from "../firebaseConfig"
import { normaliseRoles } from "./roleRoutes"
import { ROLE_RECORDS, sameRecords, isAssociation, SIGN_IN_DAYS, REMOVE_DAYS, listRoles, roleDeletion, isOneOf, hasAdminRole, pendingItem, removeRoles } from "./deletionSteps"

export { SIGN_IN_DAYS, REMOVE_DAYS, roleLabel, isOneOf, listRoles, roleDeletion, noticesDue, noticeText, formatDay } from "./deletionSteps"

const DAY = 24 * 60 * 60 * 1000
const canon = (r) => normaliseRoles([r])[0] || String(r || "").trim().toLowerCase()

/**
 * The account at a glance: which roles can be opened, which are counting down, which are closed.
 * `open` includes roles in their first 7 days (the member sees the countdown there).
 */
export function accountDeletionState(userData, now = Date.now()) {
  const roles = listRoles(userData)
  const map = (userData && userData.roles) || {}
  const open = []
  const countingDown = []
  const closed = []
  for (const role of roles) {
    const d = roleDeletion(map[role], now)
    if (!d) open.push(role)
    else if (d.stage === "signIn") { open.push(role); countingDown.push({ role, ...d }) }
    else if (d.stage !== "removed") closed.push({ role, ...d })
  }
  const anonymised = userData?.anonymised === true
  return {
    open, countingDown, closed, anonymised,
    nothingOpen: anonymised || (open.length === 0 && (closed.length > 0 || roles.length > 0)),
    soonest: countingDown.concat(closed).sort((a, b) => a.removeOn - b.removeOn)[0] || null,
  }
}

/**
 * What sign-in offers. Admin is never part of account deletion, so the lists above leave it out;
 * here it comes back first, or a BIG admin who is also a member could only open the member role.
 */
export function rolesToOpen(userData, now = Date.now()) {
  const isAdmin = hasAdminRole(userData || {})
  const { open, closed, nothingOpen, anonymised } = accountDeletionState(userData, now)
  return { active: isAdmin ? ["Admin", ...open] : open, closed, nothingOpen: anonymised || (nothingOpen && !isAdmin) }
}

async function markRecords(database, uid, roles, fields) {
  for (const name of sameRecords(roles)) {
    try {
      const ref = doc(database, name, uid)
      const snap = await getDoc(ref)
      if (snap.exists()) await updateDoc(ref, fields)
    } catch (error) {
      console.warn(`Couldn't mark ${name}/${uid}:`, error?.message || error)
    }
  }
}

/**
 * Companies find interns through their summary card (internSummaries), not their private profile. Hide the card when
 * deletion starts, and bring it back on restore only if it was showing before. The rules allow no extra field on the
 * card, so that is remembered on the intern's own profile record.
 */
const internIn = (roles) => roles.some((r) => canon(r) === "intern")
async function setInternCardHidden(database, uid, hidden) {
  const card = doc(database, "internSummaries", uid)
  const profile = doc(database, "internProfiles", uid)
  try {
    const saved = await getDoc(card)
    if (!saved.exists()) return
    if (hidden && saved.data().listed === true) {
      await updateDoc(card, { listed: false })
      await updateDoc(profile, { cardWasListed: true })
    } else if (!hidden && (await getDoc(profile)).data()?.cardWasListed === true) {
      await updateDoc(card, { listed: true })
      await updateDoc(profile, { cardWasListed: deleteField() })
    }
  } catch (error) { console.warn("Couldn't change the intern's summary card:", error?.message || error) }
}

const corporateIn = (roles) => roles.some((r) => canon(r) === "procurement")
const actingUid = (uid) => auth?.currentUser?.uid || uid

/**
 * Pause ("published" to "paused") or bring back ("paused" to "published") a corporate's tenders, as suppliers see them.
 * Only deletion pauses a tender, so every paused tender comes back. Returns how many changed.
 */
export async function setTendersPaused(uid, paused, database = db, by = actingUid(uid)) {
  const found = await getDocs(query(collection(database, "opportunities"), where("issuer_id", "==", uid), where("status", "==", paused ? "published" : "paused")))
  for (const d of found.docs) await updateDoc(d.ref, { status: paused ? "paused" : "published", updated_at: serverTimestamp(), saved_by: by })
  return found.docs.length
}

/** Start the countdown for one or more roles. `by` is "self" or "admin". */
export async function scheduleDeletion(uid, roles, { by = "self", byUid = null, now = Date.now() } = {}, database = db) {
  if (!uid || !roles?.length) throw new Error("Pick at least one role.")
  const ref = doc(database, "users", uid)
  const snap = await getDoc(ref)
  const data = snap.exists() ? snap.data() : {}
  const signInUntil = now + SIGN_IN_DAYS * DAY
  const removeOn = now + REMOVE_DAYS * DAY
  const changes = {}
  for (const role of roles) {
    const before = data.roles && typeof data.roles[role] === "object" ? data.roles[role] : {}
    changes[`roles.${role}`] = { ...before, deletedStatus: true, deletedAt: now, signInUntil, removeOn, deletedBy: by, deletedByUid: byUid || (by === "self" ? uid : null) }
  }
  const already = Array.isArray(data.deletionRoles) ? data.deletionRoles : []
  changes.deletionPending = true
  changes.deletionRoles = [...new Set([...already, ...roles])]
  await updateDoc(ref, changes)
  // Roles that keep the same record (SME and Corporate share universalProfiles) are only hidden once all of them go.
  // An association saves there too, but isn't shown to others, so keeping it doesn't keep the SME/NGO visible.
  const keeping = listRoles(data).filter((r) => !isOneOf(r, changes.deletionRoles))
  const keepRecords = new Set(sameRecords(keeping.filter((r) => !isAssociation(r))))
  const hide = roles.filter((r) => !(ROLE_RECORDS[normaliseRoles([r])[0]] || []).every((c) => keepRecords.has(c)))
  await markRecords(database, uid, hide, { deletionPending: true, deletionRemoveOn: removeOn })
  if (internIn(roles)) await setInternCardHidden(database, uid, true)
  let tendersPaused = 0
  if (corporateIn(roles)) {
    try { tendersPaused = await setTendersPaused(uid, true, database, byUid || actingUid(uid)) } catch (error) { console.warn("Couldn't pause the tenders:", error?.message || error) }
  }
  return { signInUntil, removeOn, tendersPaused }
}

/** "Keep my account" (the member, days 0 to 7) or Restore (a BIG admin, days 0 to 30). */
export async function restoreRoles(uid, roles, database = db) {
  const ref = doc(database, "users", uid)
  const snap = await getDoc(ref)
  const data = snap.exists() ? snap.data() : {}
  const changes = {}
  for (const role of roles) {
    const before = data.roles && typeof data.roles[role] === "object" ? data.roles[role] : {}
    const { deletedAt, signInUntil, removeOn, deletedBy, deletedByUid, ...rest } = before
    changes[`roles.${role}`] = { ...rest, deletedStatus: false, restoredAt: Date.now() }
  }
  const left = (Array.isArray(data.deletionRoles) ? data.deletionRoles : []).filter((r) => !isOneOf(r, roles))
  changes.deletionRoles = left
  changes.deletionPending = left.length > 0
  // The old Settings delete wrote a top-level deletedAt; restoring clears it too.
  if (data.deletedAt) changes.deletedAt = deleteField()
  await updateDoc(ref, changes)
  // Keeping only the association doesn't show an SME/NGO or corporate that is still being deleted on the same record.
  const stillHidden = new Set(sameRecords(left))
  const show = roles.filter((r) => !isAssociation(r) || !sameRecords([r]).some((c) => stillHidden.has(c)))
  await markRecords(database, uid, show, { deletionPending: deleteField(), deletionRemoveOn: deleteField() })
  if (internIn(roles)) await setInternCardHidden(database, uid, false)
  if (corporateIn(roles)) {
    try { await setTendersPaused(uid, false, database) } catch (error) { console.warn("Couldn't bring the tenders back:", error?.message || error) }
  }
}

/** The website's side of the store that deletionSteps.js uses. */
function webStore(database) {
  const one = (d) => ({ id: d.id, path: d.ref.path.split("/"), data: d.data() })
  return {
    get: async (path) => { const s = await getDoc(doc(database, ...path)); return { exists: s.exists(), data: s.exists() ? s.data() : null } },
    set: (path, data) => setDoc(doc(database, ...path), data),
    update: (path, changes) => updateDoc(doc(database, ...path), changes),
    remove: (path) => deleteDoc(doc(database, ...path)),
    find: async (path, filters = []) => {
      const ref = collection(database, ...path)
      const found = await getDocs(filters.length ? query(ref, ...filters.map(([f, v]) => where(f, "==", v))) : ref)
      return found.docs.map(one)
    },
    clearFolder: (prefix) => removeFolder(prefix),
  }
}

/** A file that can't be removed is an error, never a quiet zero: the caller reports it and the role stays due. */
async function removeFolder(path) {
  const listing = await storage.ref(path).listAll()
  for (const item of listing.items) await item.delete()
  let count = listing.items.length
  for (const sub of listing.prefixes) count += await removeFolder(sub.fullPath)
  return count
}

/**
 * Day 30: remove personal information for the given roles and keep the anonymous record.
 * BIG admins run it from Pending deletion; the server's daily run uses the same steps. Returns a short report.
 */
export const removePersonalData = (uid, roles, options = {}, database = db) => removeRoles(webStore(database), uid, roles, options)

/** Accounts waiting for deletion, for BIG admins. */
export async function loadPendingDeletions(database = db, now = Date.now()) {
  const found = await getDocs(query(collection(database, "users"), where("deletionPending", "==", true)))
  return found.docs.map((d) => pendingItem(d.id, d.data(), now))
    .sort((a, b) => Math.min(...a.roles.map((r) => r.removeOn || Infinity)) - Math.min(...b.roles.map((r) => r.removeOn || Infinity)))
}

export async function markNoticeSent(uid, role, kind, database = db) {
  await updateDoc(doc(database, "users", uid), { [`deletionNotices.${role}.${kind}`]: Date.now() })
}


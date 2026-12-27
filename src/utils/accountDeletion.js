/**
 * Account deletion for every role (ADM-11, agreed 24 Dec 2026). Plan: claude/account-deletion-plan.md.
 *
 * - The member (Settings) or a BIG admin picks one or more roles. Picking every role deletes the account.
 * - Days 0 to 7: the role is hidden from other members, but the member can still sign in. Every page
 *   shows a countdown with "Keep my account".
 * - Days 7 to 30: hidden, and the role can't be opened. A BIG admin can still restore it.
 * - Day 30: personal information is removed and an anonymous record is kept for BIG Insights and
 *   My Portfolio (see anonymise.js). Step 1 runs this from the admin page; step 2 (developer, after D1)
 *   runs it on the server on day 30 and deletes the sign-in account.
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
import { anonymousProfile, anonymousTender, bidFromFormerSupplier, bidToFormerCorporate, scrubLinkedRecord, LINK_FIELDS, FORMER_MEMBER } from "./anonymise"

export const SIGN_IN_DAYS = 7
export const REMOVE_DAYS = 30
const DAY = 24 * 60 * 60 * 1000

/** What each role is called on screen. */
const ROLE_LABELS = {
  sme: "SME / NGO", investor: "Funder", cmf: "Capital and market facilitator", catalyst: "Catalyst",
  programsponsor: "Programme sponsor", advisor: "Advisor", intern: "Intern", associator: "Association",
  procurement: "Corporate (BIG Prism)", admin: "BIG admin",
}
export const roleLabel = (role) => ROLE_LABELS[normaliseRoles([role])[0]] || String(role)

/** Each role's own records, saved under the member's id. */
const ROLE_RECORDS = {
  sme: ["universalProfiles"],
  procurement: ["universalProfiles"],
  investor: ["MyuniversalProfiles"],
  cmf: ["cmfProfiles", "MyuniversalProfiles"],
  catalyst: ["catalystProfiles"],
  programsponsor: ["programSponsorProfiles"],
  advisor: ["advisorProfiles"],
  intern: ["internProfiles"],
  associator: ["associatorProfiles"],
}
/** Records under the member's id that belong to the whole account, removed with the last role. */
const ACCOUNT_RECORDS = [
  "bigEvaluations", "aiEvaluations", "aiProfileEvaluations", "aiFundabilityEvaluations", "aiFinancialEvaluations", "aiGovernanceEvaluation",
  "aiLeadershipEvaluation", "aiLegitimacyEvaluation", "aiPitchEvaluations", "combinedEvaluations", "fundabilityEvaluations", "profileEvaluations",
  "leadershipEvaluations", "financialData", "turnoverData", "employeeComposition", "governance", "riskData", "milestones", "smes",
  "billingProfiles", "subscriptions", "userPreferences", "boardDirectors", "policies", "policyProcedures", "recoveryAreas",
]
/** Other members' records that point at this member (applications, deals, sessions). */
const LINKED_RECORDS = [
  "investorApplications", "smeApplications", "catalystApplications", "smeCatalystApplications", "supplierApplications",
  "advisoryApplications", "SmeAdvisorApplications", "AdvisorApplications", "AdvisoryMatches", "internshipApplications",
  "internApplications", "internshipRequest", "productApplications", "supplierReviews", "internshipRatings", "internReviews",
]
/** File folders saved under the member's id. */
const ROLE_FOLDERS = {
  sme: ["universalProfile", "universalProfiles", "company_logos", "logos", "company_letterhead", "org_structure", "privateDocuments", "fundingApplications", "productApplications", "specifications"],
  procurement: ["universalProfile", "universalProfiles", "specifications"],
  investor: ["MyuniversalProfile", "termsheets", "termSheets"],
  cmf: ["cmfProfiles", "cmfDraftFiles", "MyuniversalProfile"],
  catalyst: ["catalystProfiles", "support_termsheets"],
  programsponsor: ["programSponsorDocuments", "internship_termsheets"],
  advisor: ["advisorProfile", "advisorProfiles", "advisorDocs"],
  intern: ["internProfiles", "cv_documents"],
  associator: ["associatorProfiles"],
}
const ACCOUNT_FOLDERS = ["profile_images", "pictures", "signed_documents", "ndas", "messages", "documents", "users", "templates", "deliverables"]

/** BIG Prism working records, bigPrism/{uid}/{kind}/{id}, deleted with the corporate role. */
const PRISM_KINDS = ["tenders", "programmes", "requests", "decisions", "handoffs", "shortlist"]

const canon = (r) => normaliseRoles([r])[0] || String(r || "").trim().toLowerCase()
/** True when `role` is one of `roles`, whatever the spelling ("SME" and "SMSEs" are the same role). */
export const isOneOf = (role, roles) => roles.some((r) => canon(r) === canon(role))

const toMs = (v) => (v == null ? null : typeof v === "number" ? v : typeof v?.toMillis === "function" ? v.toMillis() : new Date(v).getTime())

/** Every role on the user record, as saved (the roles map, roleArray and the old role text). Admin is left out. */
export function listRoles(userData = {}) {
  // One entry per role, whatever the spelling: the roles map's spelling wins, because the deletion dates live there.
  const out = []
  const seen = new Set()
  const add = (r) => {
    const s = String(r || "").trim()
    const key = normaliseRoles([s])[0] || s.toLowerCase()
    if (!s || key === "admin" || seen.has(key)) return
    seen.add(key)
    out.push(s)
  }
  Object.keys(userData.roles && typeof userData.roles === "object" ? userData.roles : {}).forEach(add)
  ;(Array.isArray(userData.roleArray) ? userData.roleArray : []).forEach(add)
  ;(typeof userData.role === "string" ? userData.role.split(",") : []).forEach(add)
  return out
}

/**
 * Where one role is in the deletion: null when it isn't being deleted, otherwise
 * { stage: "signIn" | "hidden" | "due" | "removed", deletedAt, signInUntil, removeOn, daysToRemoval, daysToSignInEnd }.
 * Roles deleted before 24 Dec only have `deletedAt`; they follow the same days from that date.
 */
export function roleDeletion(roleRecord, now = Date.now()) {
  if (!roleRecord || typeof roleRecord !== "object") return null
  if (roleRecord.removedAt) return { stage: "removed", removedAt: toMs(roleRecord.removedAt) }
  if (roleRecord.deletedStatus !== true) return null
  const deletedAt = toMs(roleRecord.deletedAt) ?? now
  const signInUntil = toMs(roleRecord.signInUntil) ?? deletedAt + SIGN_IN_DAYS * DAY
  const removeOn = toMs(roleRecord.removeOn) ?? deletedAt + REMOVE_DAYS * DAY
  const stage = now < signInUntil ? "signIn" : now < removeOn ? "hidden" : "due"
  return {
    stage, deletedAt, signInUntil, removeOn,
    daysToRemoval: Math.max(0, Math.ceil((removeOn - now) / DAY)),
    daysToSignInEnd: Math.max(0, Math.ceil((signInUntil - now) / DAY)),
    deletedBy: roleRecord.deletedBy || "self",
  }
}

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
  const saved = [
    ...(Array.isArray(userData?.roleArray) ? userData.roleArray : []),
    ...(typeof userData?.role === "string" ? userData.role.split(",") : []),
    ...Object.keys(userData?.roles && typeof userData.roles === "object" ? userData.roles : {}),
  ]
  const isAdmin = saved.some((r) => normaliseRoles([String(r || "").trim()])[0] === "admin")
  const { open, closed, nothingOpen, anonymised } = accountDeletionState(userData, now)
  return { active: isAdmin ? ["Admin", ...open] : open, closed, nothingOpen: anonymised || (nothingOpen && !isAdmin) }
}

const sameRecords = (roles) => [...new Set(roles.flatMap((r) => ROLE_RECORDS[normaliseRoles([r])[0]] || []))]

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

const corporateIn = (roles) => roles.some((r) => canon(r) === "procurement")
const supplierIn = (roles) => roles.some((r) => canon(r) === "sme")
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
  const keeping = listRoles(data).filter((r) => !isOneOf(r, changes.deletionRoles))
  const keepRecords = new Set(sameRecords(keeping))
  const hide = roles.filter((r) => !(ROLE_RECORDS[normaliseRoles([r])[0]] || []).every((c) => keepRecords.has(c)))
  await markRecords(database, uid, hide, { deletionPending: true, deletionRemoveOn: removeOn })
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
  await markRecords(database, uid, roles, { deletionPending: deleteField(), deletionRemoveOn: deleteField() })
  if (corporateIn(roles)) {
    try { await setTendersPaused(uid, false, database) } catch (error) { console.warn("Couldn't bring the tenders back:", error?.message || error) }
  }
}

async function eachDoc(database, path, filters, fn, report, label) {
  try {
    const ref = collection(database, ...path)
    const found = await getDocs(filters.length ? query(ref, ...filters.map(([f, v]) => where(f, "==", v))) : ref)
    for (const d of found.docs) await fn(d)
  } catch (error) { report.problems.push(`${label}: ${error?.message || error}`) }
}

/** Day 30 for tenders: the corporate's side, the supplier's side, or both. */
async function removeTenderData(database, uid, { corporate, supplier, at }, report) {
  if (corporate) {
    await eachDoc(database, ["opportunities"], [["issuer_id", uid]], async (t) => {
      const bids = await getDocs(query(collection(database, "tenderBids"), where("tenderId", "==", t.id)))
      const invites = await getDocs(query(collection(database, "tenderInvites"), where("tenderId", "==", t.id)))
      await setDoc(t.ref, anonymousTender(t.data(), { bids: bids.size, invites: invites.size, at }))
      report.tenders++
    }, report, "opportunities")
    await eachDoc(database, ["tenderInvites"], [["issuerId", uid]], async (d) => { await deleteDoc(d.ref); report.tenders++ }, report, "tenderInvites")
    await eachDoc(database, ["tenderBids"], [["issuerId", uid]], async (d) => { await updateDoc(d.ref, bidToFormerCorporate()); report.linked++ }, report, "tenderBids")
    for (const kind of PRISM_KINDS) {
      await eachDoc(database, ["bigPrism", uid, kind], [], async (d) => { await deleteDoc(d.ref); report.records++ }, report, `bigPrism/${kind}`)
    }
  }
  if (supplier) {
    await eachDoc(database, ["tenderBids"], [["bidderId", uid]], async (d) => { await updateDoc(d.ref, bidFromFormerSupplier()); report.tenders++ }, report, "tenderBids")
    await eachDoc(database, ["tenderInvites"], [["supplierId", uid]], async (d) => { await deleteDoc(d.ref); report.tenders++ }, report, "tenderInvites")
  }
}

async function removeFolder(path) {
  let count = 0
  try {
    const listing = await storage.ref(path).listAll()
    for (const item of listing.items) { await item.delete(); count++ }
    for (const sub of listing.prefixes) count += await removeFolder(sub.fullPath)
  } catch (error) {
    console.warn(`Couldn't clear ${path}:`, error?.message || error)
  }
  return count
}

/**
 * Day 30: remove personal information for the given roles and keep the anonymous record.
 * BIG admins run it from Pending deletion. Returns a short report.
 */
export async function removePersonalData(uid, roles, { now = Date.now(), force = false } = {}, database = db) {
  const userRef = doc(database, "users", uid)
  const snap = await getDoc(userRef)
  if (!snap.exists()) throw new Error("No user record for this account.")
  const data = snap.data()
  for (const role of roles) {
    const d = roleDeletion(data.roles?.[role], now)
    if (!force && (!d || d.stage !== "due")) throw new Error(`${roleLabel(role)} isn't due for removal yet.`)
  }
  const at = new Date(now).toISOString()
  const remaining = listRoles(data).filter((r) => !isOneOf(r, roles) && roleDeletion(data.roles?.[r], now)?.stage !== "removed")
  const wholeAccount = remaining.length === 0
  const report = { records: 0, linked: 0, messages: 0, files: 0, tenders: 0, problems: [] }

  // 1. The member's own records: replaced by the anonymous copy, unless a remaining role still uses them.
  const keep = new Set(sameRecords(remaining))
  const own = sameRecords(roles).filter((c) => !keep.has(c)).concat(wholeAccount ? ACCOUNT_RECORDS : [])
  for (const name of own) {
    try {
      const ref = doc(database, name, uid)
      const s = await getDoc(ref)
      if (!s.exists()) continue
      await setDoc(ref, anonymousProfile(s.data(), { roles, at }))
      report.records++
    } catch (error) { report.problems.push(`${name}: ${error?.message || error}`) }
  }

  // 2. Other members' records: their deal stays, the member's name becomes "Former member".
  if (wholeAccount) {
    for (const name of LINKED_RECORDS) {
      for (const [field, side] of Object.entries(LINK_FIELDS)) {
        try {
          const found = await getDocs(query(collection(database, name), where(field, "==", uid)))
          for (const d of found.docs) {
            const changes = scrubLinkedRecord(d.data(), side)
            if (changes) { await updateDoc(d.ref, changes); report.linked++ }
          }
        } catch (error) {
          // Most collections don't have most link fields; only real failures are reported.
          if (!/index|not-found/i.test(String(error?.message))) report.problems.push(`${name}.${field}: ${error?.message || error}`)
        }
      }
    }

    // 3. Messages: their own inbox goes; their messages in other inboxes keep the date and lose name and text.
    try {
      const mine = await getDocs(query(collection(database, "messages"), where("to", "==", uid)))
      for (const d of mine.docs) {
        if (d.data().type === "sent") await updateDoc(d.ref, { fromName: FORMER_MEMBER, sender: FORMER_MEMBER, fromEmail: null, content: "Removed when this account was deleted." })
        else await deleteDoc(d.ref)
        report.messages++
      }
      const sent = await getDocs(query(collection(database, "messages"), where("from", "==", uid)))
      for (const d of sent.docs) {
        if (d.data().type === "sent") await deleteDoc(d.ref)
        else await updateDoc(d.ref, { fromName: FORMER_MEMBER, sender: FORMER_MEMBER, fromEmail: null, content: "Removed when the sender's account was deleted.", attachments: [], attachmentNames: [] })
        report.messages++
      }
    } catch (error) { report.problems.push(`messages: ${error?.message || error}`) }
  }

  // 3b. Tenders and BIG Prism records.
  if (corporateIn(roles) || supplierIn(roles)) await removeTenderData(database, uid, { corporate: corporateIn(roles), supplier: supplierIn(roles), at }, report)

  // 4. Files.
  const folders = [...new Set(roles.flatMap((r) => ROLE_FOLDERS[normaliseRoles([r])[0]] || []).concat(wholeAccount ? ACCOUNT_FOLDERS : []))]
  for (const folder of folders) report.files += await removeFolder(`${folder}/${uid}`)

  // 5. The user record.
  const roleChanges = {}
  for (const role of roles) roleChanges[role] = { removedAt: now, deletedStatus: true }
  if (wholeAccount) {
    await setDoc(userRef, {
      anonymised: true, anonymisedAt: at, displayName: FORMER_MEMBER, deletionPending: false, deletionRoles: [],
      formerRoles: listRoles(data), roles: { ...Object.fromEntries(listRoles(data).map((r) => [r, { removedAt: now, deletedStatus: true }])) },
      roleArray: [], role: "", createdAt: data.createdAt || null,
      // Step 2 (server, after D1) deletes the sign-in account, which still holds the email.
      signInAccountRemoved: false,
    })
  } else {
    const left = (Array.isArray(data.deletionRoles) ? data.deletionRoles : []).filter((r) => !isOneOf(r, roles))
    await updateDoc(userRef, {
      ...Object.fromEntries(Object.entries(roleChanges).map(([r, v]) => [`roles.${r}`, v])),
      roleArray: (Array.isArray(data.roleArray) ? data.roleArray : []).filter((r) => !isOneOf(r, roles)),
      role: (typeof data.role === "string" ? data.role.split(",").map((s) => s.trim()).filter((s) => s && !isOneOf(s, roles)) : []).join(","),
      deletionRoles: left, deletionPending: left.length > 0,
    })
  }
  return { ...report, wholeAccount }
}

/** Accounts waiting for deletion, for BIG admins. */
export async function loadPendingDeletions(database = db, now = Date.now()) {
  const found = await getDocs(query(collection(database, "users"), where("deletionPending", "==", true)))
  return found.docs.map((d) => {
    const data = d.data()
    const roles = (Array.isArray(data.deletionRoles) ? data.deletionRoles : []).map((role) => ({ role, ...(roleDeletion(data.roles?.[role], now) || {}) }))
    return {
      uid: d.id, email: data.email || "", name: data.companyName || data.displayName || data.fullName || data.username || data.email || d.id,
      roles, notices: data.deletionNotices || {},
    }
  }).sort((a, b) => Math.min(...a.roles.map((r) => r.removeOn || Infinity)) - Math.min(...b.roles.map((r) => r.removeOn || Infinity)))
}

/** The day 7 and day 30 notices still to send for one pending account. */
export function noticesDue(item) {
  const out = []
  for (const r of item.roles) {
    const sent = item.notices?.[r.role] || {}
    if (r.stage === "hidden" && !sent.day7) out.push({ role: r.role, kind: "day7", removeOn: r.removeOn })
    if (r.stage === "due" && !sent.day30) out.push({ role: r.role, kind: "day30", removeOn: r.removeOn })
  }
  return out
}

export async function markNoticeSent(uid, role, kind, database = db) {
  await updateDoc(doc(database, "users", uid), { [`deletionNotices.${role}.${kind}`]: Date.now() })
}

export const formatDay = (ms) => new Date(ms).toLocaleDateString("en-ZA", { day: "numeric", month: "long", year: "numeric" })

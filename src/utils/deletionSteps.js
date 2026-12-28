/**
 * The day-30 removal steps (ADM-11). BIG's server runs them (backend/deletion/, packed by scripts/build-deletion-steps.cjs):
 * every night, and when a BIG admin presses "Remove personal data". What happens to each kind of record is in memberRecords.js.
 *
 * Nothing here talks to Firebase directly. Every read and write goes through a small `store`:
 *   get(path)                 -> { exists, data }         path is a list, e.g. ["users", uid]
 *   set(path, data)           replaces the record
 *   update(path, changes)     changes may use dotted keys
 *   remove(path)
 *   find(path, filters)       -> [{ id, path, data }]     filters: [[field, value], ...], all "=="
 *   startingWith(name, text)  -> the records in a collection whose id starts with the text
 *   clearBelow(path)          deletes everything saved below a record -> how many went
 *   rewriteBelow(path, fn)    replaces everything saved below a record with fn(data) -> how many changed
 *   clearFolder(prefix)       -> how many files went
 * After changing this file, run:  node scripts/build-deletion-steps.cjs   (a test fails if it was forgotten)
 */
import { normaliseRoles } from "./roleRoutes"
import {
  anonymousProfile, anonymousTender, anonymousRecord, anonymousCapTable, anonymousLoans, anonymousUniversityLink, bidFromFormerSupplier, bidToFormerCorporate,
  identityOf, identityRemover, scrubLinkedRecord, withoutPersonal, LINK_FIELDS, FORMER_MEMBER,
} from "./anonymise"
import {
  ROLE_RECORDS, KEPT_WITH, ANONYMISED_WITH, DELETED_WITH, COMPANY_BELOW_USER, ANONYMISED_WITH_ACCOUNT, ANONYMISED_BY_FIELD,
  DELETED_WITH_ACCOUNT, DELETED_BY_FIELD, OWN_REQUESTS,
  BY_REQUEST, SHARED_RECORDS, CALENDARS, ROLE_FOLDERS, ACCOUNT_FOLDERS, profileIds,
} from "./memberRecords"

export { ROLE_RECORDS, profileIds }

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

/** BIG Prism working records, bigPrism/{uid}/{kind}/{id}, made anonymous with the corporate role. */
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

/** True when the user record names the BIG admin role anywhere. */
export function hasAdminRole(userData = {}) {
  const saved = [
    ...(Array.isArray(userData.roleArray) ? userData.roleArray : []),
    ...(typeof userData.role === "string" ? userData.role.split(",") : []),
    ...Object.keys(userData.roles && typeof userData.roles === "object" ? userData.roles : {}),
  ]
  return saved.some((r) => normaliseRoles([String(r || "").trim()])[0] === "admin")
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

/** One pending account as BIG admins see it. */
export function pendingItem(uid, data, now = Date.now()) {
  const roles = (Array.isArray(data.deletionRoles) ? data.deletionRoles : []).map((role) => ({ role, ...(roleDeletion(data.roles?.[role], now) || {}) }))
  return {
    uid, email: data.email || "", name: data.companyName || data.displayName || data.fullName || data.username || data.email || uid,
    roles, notices: data.deletionNotices || {},
  }
}

/** The roles of one pending account that have reached day 30. */
export const dueRoles = (item) => item.roles.filter((r) => r.stage === "due").map((r) => r.role)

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

export const formatDay = (ms) => new Date(ms).toLocaleDateString("en-ZA", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Johannesburg" })

/**
 * The words of a notice to BIG admins. `run` says what the server does on day 30:
 * "live" (it removed the data), "report" (report-only mode: it would have), or "manual" (an admin must press the button).
 */
export function noticeText(item, notice, { run = "manual", result = null } = {}) {
  const role = roleLabel(notice.role)
  if (notice.kind === "day7") {
    const how = run === "live" ? "The daily run removes personal details" : "Personal details are due for removal"
    return {
      subject: `Account deletion: ${item.name} is now closed`,
      text: `${item.name} (${role}) passed 7 days since deletion. They can't sign in to it any more. ${how} on ${formatDay(notice.removeOn)} unless you restore it in BIG admin, Pending deletion.`,
    }
  }
  if (run === "live") {
    const r = result || {}
    const done = r.problems?.length
      ? `Some steps failed (${r.problems.length}). Open BIG admin, Pending deletion, and press "Remove personal data" to try again.`
      : `Anonymous figures stay in BIG Insights.${r.signInRemoved ? " The sign-in account was deleted too." : ""}`
    return {
      subject: `Account deletion: ${item.name} was removed`,
      text: `${item.name} (${role}) reached 30 days, and the daily run removed its personal details: ${r.records || 0} records, ${r.linked || 0} linked records, ${r.messages || 0} messages, ${r.files || 0} files, ${r.tenders || 0} tender records. ${done}`,
    }
  }
  if (run === "report") {
    const r = result || {}
    return {
      subject: `Account deletion: ${item.name} is due for removal (report only)`,
      text: `${item.name} (${role}) reached 30 days. The daily run is in report-only mode, so nothing was removed. When it is switched on it would remove: ${r.records || 0} records, ${r.linked || 0} linked records, ${r.messages || 0} messages, ${r.files || 0} files, ${r.tenders || 0} tender records${r.wholeAccount ? ", and the sign-in account" : ""}. Until then, open BIG admin, Pending deletion, and press "Remove personal data".`,
    }
  }
  return {
    subject: `Account deletion: ${item.name} is due for removal`,
    text: `${item.name} (${role}) reached 30 days. Open BIG admin, Pending deletion, and press "Remove personal data". Anonymous figures stay in BIG Insights.`,
  }
}

export const sameRecords = (roles) => [...new Set(roles.flatMap((r) => ROLE_RECORDS[normaliseRoles([r])[0]] || []))]
/**
 * An association shares universalProfiles with SME/NGO and Corporate, but no member list shows it, so it never keeps
 * that record visible. When it is the only role left on the record, only the sections its own profile page saves stay.
 */
export const isAssociation = (role) => canon(role) === "associator"
const ASSOCIATION_FIELDS = ["entityOverview", "contactDetails", "declarationConsent"]
const associationPart = (data) => ({
  ...Object.fromEntries(ASSOCIATION_FIELDS.filter((f) => data[f] !== undefined).map((f) => [f, data[f]])),
  isAssociation: true, userType: "association",
})
const foldersOf = (roles, uid) => [...new Set(roles.flatMap((r) => ROLE_FOLDERS[canon(r)] || []))].map((f) => folderPath(f, uid))
const folderPath = (folder, uid) => (folder.includes("{uid}") ? folder.replace("{uid}", uid) : `${folder}/${uid}`)
const corporateIn = (roles) => roles.some((r) => canon(r) === "procurement")
const supplierIn = (roles) => roles.some((r) => canon(r) === "sme")

async function eachDoc(store, path, filters, fn, report, label) {
  try {
    for (const d of await store.find(path, filters)) await fn(d)
  } catch (error) { report.problems.push(`${label}: ${error?.message || error}`) }
}

/** Day 30 for tenders: the corporate's side, the supplier's side, or both. */
async function removeTenderData(store, uid, { corporate, supplier, at }, report) {
  if (corporate) {
    await eachDoc(store, ["opportunities"], [["issuer_id", uid]], async (t) => {
      const bids = await store.find(["tenderBids"], [["tenderId", t.id]])
      const invites = await store.find(["tenderInvites"], [["tenderId", t.id]])
      await store.set(t.path, anonymousTender(t.data, { bids: bids.length, invites: invites.length, at }))
      report.tenders++
    }, report, "opportunities")
    await eachDoc(store, ["tenderInvites"], [["issuerId", uid]], async (d) => { await store.remove(d.path); report.tenders++ }, report, "tenderInvites")
    await eachDoc(store, ["tenderBids"], [["issuerId", uid]], async (d) => { await store.update(d.path, bidToFormerCorporate()); report.linked++ }, report, "tenderBids")
    for (const kind of PRISM_KINDS) {
      await eachDoc(store, ["bigPrism", uid, kind], [], (d) => cleanRecord(store, d.path, d.data, at, report), report, `bigPrism/${kind}`)
    }
  }
  if (supplier) {
    await eachDoc(store, ["tenderBids"], [["bidderId", uid]], async (d) => { await store.update(d.path, bidFromFormerSupplier()); report.tenders++ }, report, "tenderBids")
    await eachDoc(store, ["tenderInvites"], [["supplierId", uid]], async (d) => { await store.remove(d.path); report.tenders++ }, report, "tenderInvites")
  }
}

/** Adds after the wait. `report.files += await ...` would read the old count first, and steps that run side by side would lose each other's. */
const add = (report, what, count) => { report[what] += count }

/** Runs `fn` for every item, twenty at a time, so an account with many kinds of record finishes within one request. */
async function each(items, fn) {
  const queue = [...items]
  await Promise.all(Array.from({ length: Math.min(20, queue.length) }, async () => { while (queue.length) await fn(queue.shift()) }))
}
const PROFILE_COPY = { "cap-table": anonymousCapTable, "loan-repayments": anonymousLoans, universityLinks: anonymousUniversityLink }

/**
 * Day 30: remove personal information for the given roles and keep the anonymous record.
 * Returns a short report; `wholeAccount` is true when no member role is left, so the sign-in account may go too.
 * `finished` is false when a step failed: the role then stays due, so the next run tries again. Every step can run twice.
 * A BIG admin keeps their admin role and sign-in, and their account records, even with every member role removed.
 */
export async function removeRoles(store, uid, roles, { now = Date.now(), force = false } = {}) {
  const userPath = ["users", uid]
  const snap = await store.get(userPath)
  if (!snap.exists) throw new Error("No user record for this account.")
  const data = snap.data
  for (const role of roles) {
    const d = roleDeletion(data.roles?.[role], now)
    if (!force && (!d || d.stage !== "due")) throw new Error(`${roleLabel(role)} isn't due for removal yet.`)
  }
  const at = new Date(now).toISOString()
  const remaining = listRoles(data).filter((r) => !isOneOf(r, roles) && roleDeletion(data.roles?.[r], now)?.stage !== "removed")
  const keepsAdmin = hasAdminRole(data)
  const wholeAccount = remaining.length === 0 && !keepsAdmin
  const report = { records: 0, linked: 0, messages: 0, files: 0, tenders: 0, problems: [] }
  const attempt = async (label, fn) => { try { await fn() } catch (error) { report.problems.push(`${label}: ${error?.message || error}`) } }

  // Which of the member's own profiles go. A profile that a remaining role uses stays, except its association part (see above).
  const keep = new Set(sameRecords(remaining))
  const shared = new Set(sameRecords(remaining.filter((r) => !isAssociation(r))))
  const own = sameRecords(roles).filter((c) => !shared.has(c))

  // 1. Other members' records first: the member's name is still needed to find it in them.
  if (wholeAccount) {
    const profiles = []
    const paths = [...new Set(Object.values(ROLE_RECORDS).flat())].flatMap((name) => profileIds(name, uid).map((id) => [name, id]))
    await each(paths, (path) => attempt(path[0], async () => { const p = await store.get(path); if (p.exists) profiles.push(p.data) }))
    const withoutName = identityRemover(identityOf([data, ...profiles]))
    await cleanShared(store, uid, withoutName, report, attempt)
    await cleanMessages(store, uid, withoutName, report, attempt)
    if (report.problems.length) return { ...report, wholeAccount, finished: false }
  }

  // 2. The member's own profiles: replaced by the anonymous copy.
  await each(own.flatMap((name) => profileIds(name, uid).map((id) => [name, id])), ([name, id]) => attempt(name, async () => {
    const s = await store.get([name, id])
    if (s.exists) {
      await store.set([name, id], { ...anonymousProfile(s.data, { roles, at }), ...(keep.has(name) ? associationPart(s.data) : {}) })
      report.records++
    }
    add(report, "records", await store.clearBelow([name, id]))
  }))
  // The association goes but SME/NGO or Corporate stays: take the association mark off, or the record is never listed as a supplier.
  if (roles.some(isAssociation) && shared.has("universalProfiles")) {
    await attempt("universalProfiles", async () => {
      const s = await store.get(["universalProfiles", uid])
      if (s.exists && s.data.isAssociation === true) { await store.update(["universalProfiles", uid], { isAssociation: false, userType: "" }); report.records++ }
    })
  }

  // 3. Records with a shape BIG Insights or My Portfolio counts on: kept in that shape, anonymous.
  await each(own.flatMap((name) => KEPT_WITH[name] || []), (name) => attempt(name, async () => {
    const copy = PROFILE_COPY[name] || ((d) => anonymousProfile(d, { roles, at }))
    const found = new Map()
    const s = await store.get([name, uid])
    if (s.exists) found.set(uid, { path: [name, uid], data: s.data })
    for (const field of ["smeId", "userId"]) (await store.find([name], [[field, uid]])).forEach((d) => found.set(d.id, d))
    for (const d of found.values()) { await store.set(d.path, copy(d.data, at)); report.records++ }
  }))

  // 3b. Every other record about the member: kept without anything personal. The few that are only personal details: deleted.
  const list = (table, account) => own.flatMap((name) => table[name] || []).concat(wholeAccount ? account : [])
  await each(list(ANONYMISED_WITH, ANONYMISED_WITH_ACCOUNT), (name) => attempt(name, () => forAllOf(store, name, uid, (path, data) => cleanRecord(store, path, data, at, report))))
  await each(list(DELETED_WITH, DELETED_WITH_ACCOUNT), (name) => attempt(name, () => forAllOf(store, name, uid, (path, data) => deleteRecord(store, path, data, report))))
  if (own.includes("universalProfiles")) await each(COMPANY_BELOW_USER, (kind) => attempt(`users/${kind}`, () => cleanFound(store, [["users", uid, kind], []], at, report)))
  if (wholeAccount) {
    const byField = (table) => Object.entries(table).flatMap(([name, fields]) => fields.map((f) => [name, f]))
    await each(byField(DELETED_BY_FIELD), ([name, field]) => attempt(name, () => deleteFound(store, [[name], [[field, uid]]], report)))
    await each(byField(ANONYMISED_BY_FIELD), ([name, field]) => attempt(name, async () => {
      const ids = await cleanFound(store, [[name], [[field, uid]]], at, report)
      // A funder's published opportunities are listed separately, by firm. They stop being on offer.
      if (name === "investorFirms") for (const id of ids) await cleanFound(store, [["fundingOpportunityIndex"], [["firmId", id]]], at, report, { status: "removed" })
    }))
    await each(OWN_REQUESTS, (name) => attempt(name, () => cleanRequests(store, name, uid, at, report)))
    await attempt("companies", () => leaveCompany(store, uid, data, at, report))
    await attempt("users", async () => { add(report, "records", await store.rewriteBelow(userPath, (d) => anonymousRecord(d, at))) })
  }

  // 4. Tenders and BIG Prism records.
  if (corporateIn(roles) || supplierIn(roles)) await removeTenderData(store, uid, { corporate: corporateIn(roles), supplier: supplierIn(roles), at }, report)

  // 5. Files, except folders that a remaining role still uses.
  const inUse = new Set(foldersOf(remaining, uid))
  const folders = foldersOf(roles, uid).concat(wholeAccount ? ACCOUNT_FOLDERS.map((f) => folderPath(f, uid)) : [])
  // What a CMF uploaded while onboarding this member.
  if (wholeAccount && data.onboardedBy) folders.push(...["business", "funder", "catalyst", "cmf"].map((kind) => `cmfOnboardedFiles/${data.onboardedBy}/cohorts/${kind}/${uid}`))
  const refused = []
  let why = ""
  await each(new Set(folders.filter((f) => !inUse.has(f))), async (path) => {
    try { add(report, "files", await store.clearFolder(path)) } catch (error) { refused.push(path.split("/")[0]); why = error?.message || String(error) }
  })
  if (refused.length) report.problems.push(`files in ${[...new Set(refused)].join(", ")}: ${why}`)

  // Something is left: keep the role due, so it is tried again and nobody is told it is done.
  if (report.problems.length) return { ...report, wholeAccount, finished: false }

  // 6. The user record.
  if (wholeAccount) {
    await store.set(userPath, {
      ...withoutPersonal(data), anonymised: true, anonymisedAt: at, displayName: FORMER_MEMBER, deletionPending: false, deletionRoles: [],
      formerRoles: listRoles(data), roles: { ...Object.fromEntries(listRoles(data).map((r) => [r, { removedAt: now, deletedStatus: true }])) },
      roleArray: [], role: "", createdAt: data.createdAt || null,
      // The server's daily run deletes the sign-in account, which still holds the email, and sets this to true.
      signInAccountRemoved: false,
    })
  } else {
    const left = (Array.isArray(data.deletionRoles) ? data.deletionRoles : []).filter((r) => !isOneOf(r, roles))
    await store.update(userPath, {
      ...Object.fromEntries(roles.map((r) => [`roles.${r}`, { removedAt: now, deletedStatus: true }])),
      roleArray: (Array.isArray(data.roleArray) ? data.roleArray : []).filter((r) => !isOneOf(r, roles)),
      role: (typeof data.role === "string" ? data.role.split(",").map((s) => s.trim()).filter((s) => s && !isOneOf(s, roles)) : []).join(","),
      deletionRoles: left, deletionPending: left.length > 0,
    })
  }
  return { ...report, wholeAccount, finished: true }
}

/** One record and everything below it, without anything personal. Below first: a record that is marked anonymous is finished. */
async function cleanRecord(store, path, data, at, report, extra = {}) {
  if (data?.anonymised === true) return
  add(report, "records", await store.rewriteBelow(path, (d) => anonymousRecord(d, at)))
  if (data) { await store.set(path, { ...anonymousRecord(data, at), ...extra }); report.records++ }
}
async function cleanFound(store, [path, filters], at, report, extra) {
  const found = await store.find(path, filters)
  for (const d of found) await cleanRecord(store, d.path, d.data, at, report, extra)
  return found.map((d) => d.id)
}
async function deleteRecord(store, path, data, report) {
  add(report, "records", await store.clearBelow(path))
  if (data) { await store.remove(path); report.records++ }
}

async function deleteFound(store, [path, filters], report) {
  const found = await store.find(path, filters)
  for (const d of found) { add(report, "records", 1 + await store.clearBelow(d.path)); await store.remove(d.path) }
  return found.map((d) => d.id)
}

/** Runs `fn` on `{name}/{uid}` (also when only something below it was saved), `{name}/{uid}_...` and every record whose userId is the member. */
async function forAllOf(store, name, uid, fn) {
  const found = new Map([[uid, { path: [name, uid], data: (await store.get([name, uid])).data }]])
  // Dividend history sits below a record that is never saved itself, so a search can't find it.
  if (name === "financialData") found.set(`${uid}_dividends`, { path: [name, `${uid}_dividends`], data: null })
  for (const d of await store.startingWith(name, `${uid}_`)) found.set(d.id, d)
  for (const d of await store.find([name], [["userId", uid]])) found.set(d.id, d)
  for (const d of found.values()) await fn(d.path, d.data)
}

/** The member's own requests, and the AI match lists made for them. */
async function cleanRequests(store, name, uid, at, report) {
  const found = new Map((await store.find([name], [["userId", uid]])).map((d) => [d.id, d]))
  const s = await store.get([name, uid])
  if (s.exists) found.set(uid, { id: uid, path: [name, uid], data: s.data })
  for (const d of found.values()) {
    for (const lists of BY_REQUEST) { const m = await store.get([lists, d.id]); if (m.exists) await cleanRecord(store, [lists, d.id], m.data, at, report) }
    await cleanRecord(store, d.path, d.data, at, report)
  }
}

/** The company team record: an owner's becomes anonymous and its invitations go; a team member is taken off it. */
async function leaveCompany(store, uid, data, at, report) {
  const email = String(data.email || "").trim()
  if (email) await deleteFound(store, [["invitations"], [["email", email]]], report)
  const id = data.companyId
  if (!id || typeof id !== "string") return
  const s = await store.get(["companies", id])
  if (!s.exists) return
  const others = (Array.isArray(s.data.members) ? s.data.members : []).filter((m) => (m?.userId || m) !== uid)
  if (s.data.createdBy === uid || s.data.ownerId === uid) {
    await store.set(["companies", id], { ...anonymousProfile(s.data, { at }), name: FORMER_MEMBER, createdBy: s.data.createdBy || uid, members: others })
    await deleteFound(store, [["invitations"], [["companyId", id]]], report)
  } else {
    if (Array.isArray(s.data.members)) await store.update(["companies", id], { members: others })
  }
  if ((await store.get(["companies", id, "members", uid])).exists) await store.remove(["companies", id, "members", uid])
  report.records++
}

/** Other members' records and calendars: theirs stay, without this member's name, email or phone. */
async function cleanShared(store, uid, withoutName, report, attempt) {
  const fields = [...Object.keys(LINK_FIELDS), "partnerId", "ownerId", "to", "from"]
  // Whoever saved the record isn't always the applicant in it: a funder can open a deal with an SME/NGO.
  const isSaver = (field) => ["userId", "submittedBy", "requesterId", "createdBy"].includes(field)
  const sideOf = (field, d) => {
    const applicants = [d.smeId, d.applicantId, d.internId].filter(Boolean)
    return isSaver(field) && applicants.length && !applicants.includes(uid) ? null : LINK_FIELDS[field]
  }
  const jobs = [...SHARED_RECORDS, ...CALENDARS].flatMap((name) => fields.map((field) => [name, field]))
  const seen = new Map() // one record can name the member in more than one field; its changes are put together before saving
  await each(jobs, ([name, field]) => attempt(`${name}.${field}`, async () => {
    for (const d of await store.find([name], [[field, uid]])) {
      const key = d.path.join("/")
      const before = seen.get(key) || { name, d, changes: withoutName(d.data) }
      seen.set(key, { ...before, changes: { ...before.changes, ...(sideOf(field, d.data) ? scrubLinkedRecord(d.data, sideOf(field, d.data)) : null) } })
    }
  }))
  await each(CALENDARS, (name) => attempt(name, async () => {
    for (const d of await store.find([name], [["participants", uid, "array-contains"]])) {
      const key = d.path.join("/")
      if (!seen.has(key)) seen.set(key, { name, d, changes: withoutName(d.data) })
    }
  }))
  await each(seen.values(), ({ name, d, changes }) => attempt(name, async () => {
    const people = [...fields.map((f) => d.data[f]), d.data.counterpartId, d.data.recipientId, ...(Array.isArray(d.data.participants) ? d.data.participants : [])]
    if (CALENDARS.includes(name) && !people.some((p) => typeof p === "string" && p && p !== uid)) {
      await cleanRecord(store, d.path, d.data, new Date().toISOString(), report)
    } else if (Object.keys(changes).length) { await store.update(d.path, changes); report.linked++ }
  }))
}

/** Messages: their own inbox goes; their messages in other inboxes keep the date and lose the name and the text. */
async function cleanMessages(store, uid, withoutName, report, attempt) {
  const subject = (d) => { const { subject: s } = withoutName({ subject: d.data.subject }); return s === undefined ? {} : { subject: s } }
  const former = { fromName: FORMER_MEMBER, sender: FORMER_MEMBER, fromEmail: null }
  await attempt("messages", async () => {
    for (const d of await store.find(["messages"], [["to", uid]])) {
      if (d.data.type === "sent") await store.update(d.path, { ...former, ...subject(d), toName: FORMER_MEMBER, content: "Removed when this account was deleted." })
      else await store.remove(d.path)
      report.messages++
    }
    for (const d of await store.find(["messages"], [["from", uid]])) {
      if (d.data.type === "sent") await store.remove(d.path)
      else await store.update(d.path, { ...former, ...subject(d), content: "Removed when the sender's account was deleted.", attachments: [], attachmentNames: [] })
      report.messages++
    }
  })
}

/**
 * A store that reads for real and only counts what it would change: report-only mode.
 * `countFiles(prefix)` and `countBelow(path)` come from the real store.
 */
export function reportOnly(store) {
  const would = { writes: 0 }
  return {
    would,
    get: (path) => store.get(path),
    find: (path, filters) => store.find(path, filters),
    startingWith: (name, text) => store.startingWith(name, text),
    clearBelow: (path) => store.countBelow(path),
    rewriteBelow: (path) => store.countBelow(path),
    set: async () => { would.writes++ },
    update: async () => { would.writes++ },
    remove: async () => { would.writes++ },
    clearFolder: (prefix) => store.countFiles(prefix),
  }
}

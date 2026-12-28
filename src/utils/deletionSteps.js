/**
 * The day-30 removal steps (ADM-11), written once and used in two places (B33, 27 Dec 2026):
 * - the browser, when a BIG admin presses "Remove personal data" (accountDeletion.js passes the website's database);
 * - the server's daily run, /api/deletion/daily (backend/deletion/, packed by scripts/build-deletion-steps.cjs).
 *
 * Nothing here talks to Firebase directly. Every read and write goes through a small `store`:
 *   get(path)                 -> { exists, data }         path is a list, e.g. ["users", uid]
 *   set(path, data)           replaces the record
 *   update(path, changes)     changes may use dotted keys
 *   remove(path)
 *   find(path, filters)       -> [{ id, path, data }]     filters: [[field, value], ...], all "=="
 *   clearFolder(prefix)       -> how many files went
 * After changing this file, run:  node scripts/build-deletion-steps.cjs   (a test fails if it was forgotten)
 */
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
export const ROLE_RECORDS = {
  sme: ["universalProfiles"],
  procurement: ["universalProfiles"],
  investor: ["MyuniversalProfiles"],
  cmf: ["cmfProfiles", "MyuniversalProfiles"],
  catalyst: ["catalystProfiles"],
  programsponsor: ["programSponsorProfiles"],
  advisor: ["advisorProfiles"],
  intern: ["internProfiles"],
  associator: ["universalProfiles"], // the same record as SME/NGO and Corporate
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
/**
 * Records saved below a member's record. Clearing the record above doesn't clear these, so they are deleted by name.
 * A new one must be added here, or it stays behind after day 30.
 */
const PRIVATE_BELOW = {
  // ID numbers and home addresses of directors and shareholders; what was read from the directors' CVs.
  universalProfiles: [["universalProfiles", "private"], ["userCVData", "cvs"]],
  // Contact details, verification and client notes.
  advisorProfiles: [["advisorProfiles", "private"]],
}
/** Working records under users/{uid}, removed with the last role. */
const ACCOUNT_BELOW = [
  "aiAnalyses", "aiInsights", "appState", "cachedAnalyses", "companyHealth", "companyHealthAnalyses", "companyState", "costAgilityAnalyses",
  "esgAnalyses", "financialData", "liquidityAnalyses", "marketStructureAnalyses", "metricAnalyses", "peopleAnalyses", "performanceAnalyses",
  "pipelineDeals", "pipelineRecords", "riskAnalyses", "savedAnalyses", "savedCompanyHealthAnalyses", "savedESGAnalyses", "savedPeopleAnalyses",
  "savedRiskAnalyses", "solvencyScores", "summary", "userCompanies",
]
/** File folders. "name" means name/{uid}; a folder that several roles share is written out with {uid} in it. */
const ROLE_FOLDERS = {
  sme: ["universalProfile", "universalProfiles", "universalProfiles/documents", "company_logos", "logos", "company_letterhead", "org_structure", "cv_documents", "privateDocuments/{uid}/trusteeIds", "fundingApplications", "productApplications", "specifications"],
  procurement: ["universalProfile", "universalProfiles", "universalProfiles/documents", "specifications"],
  investor: ["MyuniversalProfile", "MyuniversalProfiles/documents", "termsheets", "termSheets"],
  cmf: ["cmfProfiles", "cmfDraftFiles", "MyuniversalProfile", "MyuniversalProfiles/documents"],
  catalyst: ["catalystProfiles", "support_termsheets"],
  programsponsor: ["programSponsorDocuments", "internship_termsheets"],
  advisor: ["advisorProfile", "advisorProfiles", "advisorDocs", "privateDocuments/{uid}/advisorDocs"],
  intern: ["internProfiles"],
  associator: ["associatorProfiles"],
}
const ACCOUNT_FOLDERS = ["privateDocuments", "cv_documents", "profile_images", "pictures", "signed_documents", "ndas", "messages", "documents", "users", "templates", "deliverables"]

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
      await eachDoc(store, ["bigPrism", uid, kind], [], async (d) => { await store.remove(d.path); report.records++ }, report, `bigPrism/${kind}`)
    }
  }
  if (supplier) {
    await eachDoc(store, ["tenderBids"], [["bidderId", uid]], async (d) => { await store.update(d.path, bidFromFormerSupplier()); report.tenders++ }, report, "tenderBids")
    await eachDoc(store, ["tenderInvites"], [["supplierId", uid]], async (d) => { await store.remove(d.path); report.tenders++ }, report, "tenderInvites")
  }
}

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

  // 1. The member's own records: replaced by the anonymous copy, unless a remaining role still uses them.
  const keep = new Set(sameRecords(remaining))
  const shared = new Set(sameRecords(remaining.filter((r) => !isAssociation(r))))
  const own = sameRecords(roles).filter((c) => !shared.has(c)).concat(wholeAccount ? ACCOUNT_RECORDS : [])
  for (const name of own) {
    try {
      const s = await store.get([name, uid])
      if (!s.exists) continue
      await store.set([name, uid], { ...anonymousProfile(s.data, { roles, at }), ...(keep.has(name) ? associationPart(s.data) : {}) })
      report.records++
    } catch (error) { report.problems.push(`${name}: ${error?.message || error}`) }
  }

  // 1a. The private records below them, and everything below users/{uid} when the whole account goes.
  const below = own.flatMap((name) => (PRIVATE_BELOW[name] || []).map(([top, kind]) => [top, uid, kind]))
    .concat(wholeAccount ? ACCOUNT_BELOW.map((kind) => ["users", uid, kind]) : [])
  for (const path of below) {
    await eachDoc(store, path, [], async (d) => { await store.remove(d.path); report.records++ }, report, `${path[0]}/${path[2]}`)
  }

  // 1b. The association goes but SME/NGO or Corporate stays: take the association mark off, or the record is never listed as a supplier.
  if (roles.some(isAssociation) && shared.has("universalProfiles")) {
    try {
      const s = await store.get(["universalProfiles", uid])
      if (s.exists && s.data.isAssociation === true) { await store.update(["universalProfiles", uid], { isAssociation: false, userType: "" }); report.records++ }
    } catch (error) { report.problems.push(`universalProfiles: ${error?.message || error}`) }
  }

  // 1c. The intern's summary card, which companies read. It holds only personal details, so it goes altogether.
  if (roles.some((r) => canon(r) === "intern")) {
    try {
      if ((await store.get(["internSummaries", uid])).exists) { await store.remove(["internSummaries", uid]); report.records++ }
    } catch (error) { report.problems.push(`internSummaries: ${error?.message || error}`) }
  }

  // 1d. The intern's university choice (catalyst round step 3). Sharing stops and nothing personal stays:
  // only which university it was is kept, anonymously, for BIG Insights and portfolio figures.
  if (roles.some((r) => canon(r) === "intern")) {
    try {
      const link = await store.get(["universityLinks", uid])
      if (link.exists) {
        const d = link.data || {}
        await store.set(["universityLinks", uid], {
          universityId: d.universityId || null, universityName: d.universityName || null, otherName: d.otherName || null,
          share: false, anonymised: true, anonymisedAt: new Date(now).toISOString(),
        })
        report.records++
      }
    } catch (error) { report.problems.push(`universityLinks: ${error?.message || error}`) }
  }

  // 2. Other members' records: their deal stays, the member's name becomes "Former member".
  if (wholeAccount) {
    for (const name of LINKED_RECORDS) {
      for (const [field, side] of Object.entries(LINK_FIELDS)) {
        try {
          for (const d of await store.find([name], [[field, uid]])) {
            const changes = scrubLinkedRecord(d.data, side)
            if (changes) { await store.update(d.path, changes); report.linked++ }
          }
        } catch (error) {
          // Most collections don't have most link fields; only real failures are reported.
          if (!/index|not-found|NOT_FOUND/i.test(String(error?.message))) report.problems.push(`${name}.${field}: ${error?.message || error}`)
        }
      }
    }

    // 3. Messages: their own inbox goes; their messages in other inboxes keep the date and lose name and text.
    try {
      for (const d of await store.find(["messages"], [["to", uid]])) {
        if (d.data.type === "sent") await store.update(d.path, { fromName: FORMER_MEMBER, sender: FORMER_MEMBER, fromEmail: null, content: "Removed when this account was deleted." })
        else await store.remove(d.path)
        report.messages++
      }
      for (const d of await store.find(["messages"], [["from", uid]])) {
        if (d.data.type === "sent") await store.remove(d.path)
        else await store.update(d.path, { fromName: FORMER_MEMBER, sender: FORMER_MEMBER, fromEmail: null, content: "Removed when the sender's account was deleted.", attachments: [], attachmentNames: [] })
        report.messages++
      }
    } catch (error) { report.problems.push(`messages: ${error?.message || error}`) }
  }

  // 3b. Tenders and BIG Prism records.
  if (corporateIn(roles) || supplierIn(roles)) await removeTenderData(store, uid, { corporate: corporateIn(roles), supplier: supplierIn(roles), at }, report)

  // 4. Files, except folders that a remaining role still uses.
  const inUse = new Set(foldersOf(remaining, uid))
  const folders = foldersOf(roles, uid).concat(wholeAccount ? ACCOUNT_FOLDERS.map((f) => folderPath(f, uid)) : [])
  const refused = []
  let why = ""
  for (const path of new Set(folders.filter((f) => !inUse.has(f)))) {
    try { report.files += await store.clearFolder(path) } catch (error) { refused.push(path.split("/")[0]); why = error?.message || String(error) }
  }
  if (refused.length) report.problems.push(`files in ${[...new Set(refused)].join(", ")}: ${why}`)

  // Something is left: keep the role due, so it is tried again and nobody is told it is done.
  if (report.problems.length) return { ...report, wholeAccount, finished: false }

  // 5. The user record.
  if (wholeAccount) {
    await store.set(userPath, {
      anonymised: true, anonymisedAt: at, displayName: FORMER_MEMBER, deletionPending: false, deletionRoles: [],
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

/**
 * A store that reads for real and only counts what it would change: report-only mode.
 * `countFiles(prefix)` comes from the real store.
 */
export function reportOnly(store) {
  const would = { writes: 0 }
  return {
    would,
    get: (path) => store.get(path),
    find: (path, filters) => store.find(path, filters),
    set: async () => { would.writes++ },
    update: async () => { would.writes++ },
    remove: async () => { would.writes++ },
    clearFolder: (prefix) => store.countFiles(prefix),
  }
}

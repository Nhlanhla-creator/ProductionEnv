/** Reading and writing messages. The shapes match the security rules for `messages`, so don't add fields here alone. */
import { collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, query, updateDoc, where, writeBatch } from "firebase/firestore"
import { getDownloadURL, getStorage, ref, uploadBytes } from "firebase/storage"
import { auth, db } from "../firebaseConfig"
import { updateMeetingStatus } from "../shared/calendar/calendarService"
import { stageLabel, stageOf } from "../Interns/internModel"
import { answerInterview, answerMessage, INTERVIEWS, watchInterviews } from "../Interns/interviews"
import { resolveOwner } from "../calendar/calendarStore"
import { loadTeam } from "../mos/services/companyMeetings"
import { isGenericName } from "./model"
import { shownToOthers } from "../utils/listable"

const messages = () => collection(db, "messages")
export const MAX_FILE = 10 * 1024 * 1024

/** Whose mailbox: an investor or CMF looking at an SME sees that SME's, read only. */
export function mailbox() {
  const user = auth.currentUser
  const viewing = sessionStorage.getItem("investorViewMode") === "true" && sessionStorage.getItem("viewingSMEId")
  return { uid: viewing || user?.uid || null, readOnly: !!viewing && viewing !== user?.uid }
}

export function watchMessages(uid, onChange, onError) {
  const parts = { in: null, out: null }
  const push = () => { if (parts.in && parts.out) onChange([...parts.in, ...parts.out]) }
  const rows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }))
  const stopIn = onSnapshot(query(messages(), where("to", "==", uid)), (s) => { parts.in = rows(s).filter((m) => m.type !== "sent").map((m) => ({ ...m, type: m.type || "inbox" })); push() }, onError)
  const stopOut = onSnapshot(query(messages(), where("from", "==", uid), where("type", "==", "sent")), (s) => { parts.out = rows(s).filter((m) => m.to !== uid); push() }, onError)
  return () => { stopIn(); stopOut() }
}

export function watchInvites(uid, onChange) {
  const parts = { meetings: [], interviews: [] }
  const push = (key) => (list) => { parts[key] = list; onChange([...parts.meetings, ...parts.interviews]) }
  const meetings = push("meetings")
  const stops = [
    onSnapshot(query(collection(db, "smeCalendarEvents"), where("smeId", "==", uid)),
      (s) => meetings(s.docs.map((d) => ({ ...d.data(), docId: d.id, collection: "smeCalendarEvents" }))),
      () => meetings([])), // the calendar not loading must not stop messages
    watchInterviews(uid, push("interviews")), // interviews a host proposed to an intern
  ]
  return () => stops.forEach((stop) => stop())
}

/** People with their own sign-in on this company account, without the person asking. */
export const teammates = async (me) => (await loadTeam(resolveOwner)).filter((t) => t.uid && t.uid !== me)

const clean = (v) => (typeof v === "string" ? v.trim() : "")
/** A name for someone whose messages don't carry one. Only sources any signed-in user may read. */
export async function lookUpName(uid) {
  const tries = [
    ["catalystProfiles", (d) => [d.catalystName, d.name]],
    ["cmfProfiles", (d) => [d.cmfName, d.name]],
    ["advisorProfiles", (d) => [d.formData?.personalProfessionalOverview?.fullName, d.name]],
    ["MyuniversalProfiles", (d) => [d.formData?.entityOverview?.tradingName, d.formData?.entityOverview?.registeredName, d.company, d.name]],
    ["universalProfiles", (d) => [d.entityOverview?.tradingName, d.entityOverview?.registeredName, d.smeName]],
  ]
  for (const [name, pick] of tries) {
    try {
      const snap = await getDoc(doc(db, name, uid))
      const found = snap.exists() && pick(snap.data()).map(clean).find((n) => !isGenericName(n))
      if (found) return found
    } catch { /* not allowed to read it: try the next */ }
  }
  return ""
}

// ADM-11 PR B (27 Dec 2026): someone being deleted, or already anonymised, keeps their old conversations
// (marked "Being deleted") but is no longer offered as a new contact.
const PROFILE_KINDS = ["universalProfiles", "catalystProfiles", "cmfProfiles", "advisorProfiles", "investorProfiles", "internProfiles"]
export async function isLeaving(uid) {
  const found = await Promise.all(PROFILE_KINDS.map(async (name) => {
    try { const snap = await getDoc(doc(db, name, uid)); return snap.exists() && !shownToOthers(snap) } catch { return false }
  }))
  return found.some(Boolean)
}

export async function myName(uid) {
  try {
    const snap = await getDoc(doc(db, "universalProfiles", uid))
    const e = snap.data()?.entityOverview
    const found = clean(e?.tradingName) || clean(e?.registeredName)
    if (found) return found
  } catch { /* fall through */ }
  const user = auth.currentUser
  return clean(user?.displayName) || clean(user?.email?.split("@")[0]) || "BIG member"
}

async function upload(folder, file) {
  if (file.size > MAX_FILE) throw Object.assign(new Error("too large"), { code: "too-large" })
  const at = ref(getStorage(), `${folder}/${Date.now()}_${file.name}`)
  await uploadBytes(at, file)
  return getDownloadURL(at)
}
export const uploadSigned = (uid, messageId, file) => upload(`signed_documents/${uid}/${messageId}`, file)

/** The simulator passes its own `database` and `fromEmail`. Both copies are written together, so a message is never in one mailbox and missing from the other. */
export async function sendMessage({ me, name, to, toName, subject, text, files = [], applicationId, extra = {}, fromEmail = auth.currentUser?.email || null }, database = db) {
  const attachments = []
  for (const f of files) attachments.push(await upload(`messages/${me}`, f))
  const message = {
    from: me, fromName: name, fromEmail, to, toName: toName || "",
    subject, content: text, attachments, attachmentNames: files.map((f) => f.name), date: new Date().toISOString(),
    ...(applicationId ? { applicationId } : {}), ...extra,
  }
  const batch = writeBatch(database)
  const box = collection(database, "messages")
  batch.set(doc(box), { ...message, type: "inbox", read: false, sender: name })
  batch.set(doc(box), { ...message, type: "sent", read: true, sender: "You" })
  await batch.commit()
}

export async function markRead(list) {
  if (!list.length) return
  const batch = writeBatch(db)
  list.slice(0, 400).forEach((m) => batch.update(doc(db, "messages", m.id), { read: true }))
  await batch.commit()
}
const withCopies = (list) => list.flatMap((m) => [m, ...(m.copies || [])]) // the same update stored twice
export async function setDeleted(list, deleted) {
  const own = withCopies(list).filter((m) => m.type === "inbox" || m.type === "sent").slice(0, 400)
  const batch = writeBatch(db)
  own.forEach((m) => batch.update(doc(db, "messages", m.id), { deleted, deletedAt: deleted ? new Date().toISOString() : null }))
  await batch.commit()
  return own.length
}
export const deleteForever = (m) => Promise.all(withCopies([m]).map((x) => deleteDoc(doc(db, "messages", x.id))))

export const isInterview = (invite) => invite?.collection === INTERVIEWS
/** An intern accepts or declines a host's interview, and the host gets a message with the answer. */
export async function answerInvite({ invite, slot = null, reason = "", me, name, fromEmail }, database = db) {
  const answered = await answerInterview({ id: invite.docId, slot, reason }, database)
  const { subject, text } = answerMessage(answered)
  try {
    await sendMessage({ me, name: answered.internName || name, to: answered.createdBy, toName: answered.requesterName, subject, text, applicationId: answered.applicationId, extra: { linkTo: "/requests/interns" }, fromEmail }, database)
    return { told: true }
  } catch (error) { console.error("The answer is saved, but the message to the host failed:", error); return { told: false } }
}
export const confirmTime = ({ invite, slot, me, name }) => isInterview(invite)
  ? answerInvite({ invite, slot, me, name })
  : updateMeetingStatus({ meeting: invite, currentUid: me, action: "scheduled", selectedSlot: slot, senderName: name })

const WORDS = { accepted: "accepted", accepted_with_conditions: "accepted with conditions", declined: "declined" }
/** Answers a term sheet or support agreement: on the message, on the application records, and to the sender. */
export async function answerTermSheet({ message, status, feedback = null, signedUrl = null, me, name, toName }) {
  const at = new Date().toISOString()
  const response = { status, feedback, signedDocumentUrl: signedUrl, respondedAt: at, respondedBy: me }
  await updateDoc(doc(db, "messages", message.id), { termsheetResponse: response })

  const term = { termsheetStatus: status, termsheetFeedback: feedback, termsheetSignedDocument: signedUrl, termsheetRespondedAt: at }
  const support = { supportAgreementStatus: status, supportAgreementFeedback: feedback, supportAgreementSignedDocument: signedUrl, supportAgreementRespondedAt: at }
  const copies = async (name_, other, fields) => {
    const snap = await getDocs(query(collection(db, name_), where("smeId", "==", me)))
    const mine = snap.docs.filter((d) => d.data()[other] === message.from)
    const exact = mine.filter((d) => d.id === message.applicationId || d.data().applicationId === message.applicationId)
    await Promise.all((exact.length ? exact : mine.slice(0, 1)).map((d) => updateDoc(d.ref, fields)))
  }
  const jobs = [copies("smeApplications", "funderId", term), copies("smeCatalystApplications", "catalystId", support)]
  if (message.applicationId) {
    jobs.push(updateDoc(doc(db, "investorApplications", message.applicationId), term), updateDoc(doc(db, "catalystApplications", message.applicationId), support))
  }
  // Only the records that apply to this deal exist, so some of these are expected to fail.
  await Promise.allSettled(jobs)

  const thing = /Support/.test(message.subject || "") ? "Support agreement" : "Term sheet"
  await sendMessage({
    me, name, to: message.from, toName, applicationId: message.applicationId,
    subject: `${thing} ${WORDS[status]}`,
    text: `${name} ${WORDS[status]} the ${thing.toLowerCase()}.${feedback ? `\n\n${feedback}` : ""}${signedUrl ? "\n\nThe signed copy is with this message." : ""}`,
    extra: { termsheetResponse: response, ...(signedUrl ? { attachments: [signedUrl], attachmentNames: ["Signed copy"] } : {}) },
  })
}

/** The stored stages are shared with the SME side; an intern reads them as on My Matches ("Offer", not "Term Sheet Sign"). */
const internStage = (s) => (s ? stageLabel(stageOf(s)) : "")
/** The people this SME already deals with: who they are to you, and the page that deal lives on. */
const LINKS = [
  ["supplierApplications", "supplierId", "customerId", "customerName", "Customer", "/opportunities/customers", "Open customer requests"],
  ["supplierApplications", "customerId", "supplierId", "supplierName", "Supplier", "/requests/products-services", "Open products and services"],
  ["SmeAdvisorApplications", "smeId", "advisorId", "advisorName", "Advisor", "/requests/advisors", "Open advisor requests"],
  ["smeApplications", "smeId", "funderId", "fundName", "Funder", "/opportunities/funding", "Open funding"],
  ["catalystApplications", "smeId", "catalystId", "catalystName", "Support programme", "/opportunities/support", "Open support programmes"],
  ["internshipApplications", "sponsorId", "applicantId", "internName", "Intern", "/requests/interns", "Open intern requests"],
  ["internshipApplications", "applicantId", "sponsorId", "sponsorName", "Internship host", "/intern-matches", "Open my matches", internStage],
  // Advisor round (23 Dec 2026): an advisor's SMEs/NGOs, from the advisor's own view of each match.
  ["AdvisorApplications", "advisorId", "smeId", "smeName", "SME/NGO", "/advisor-dashboard", "Open My Requests"],
]
export async function loadPeople(uid) {
  const people = {}
  const results = await Promise.allSettled(LINKS.map(([name, mine]) => getDocs(query(collection(db, name), where(mine, "==", uid)))))
  results.forEach((r, i) => {
    if (r.status !== "fulfilled") return
    const [, , other, label, role, path, action, words = (s) => s] = LINKS[i]
    r.value.docs.forEach((d) => {
      const x = d.data()
      const id = x[other]
      if (!id || id === uid || people[id]?.name) return
      const found = clean(x[label]) || clean(x.acceleratorName)
      people[id] = { name: isGenericName(found) ? "" : found, role, about: { path, action }, stage: words(clean(x.pipelineStage) || clean(x.currentStatus) || clean(x.status)) }
    })
  })
  await Promise.all(Object.entries(people).filter(([, p]) => !p.name).map(async ([id, p]) => { p.name = await lookUpName(id) }))
  return people
}

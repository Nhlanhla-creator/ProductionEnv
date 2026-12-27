/** Reads what Home shows. Each record loads on its own, so one that can't be read never blanks the page. */
import { useEffect, useMemo, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { doc, getDoc } from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"
import { hasModule, longDate, MODULES, readAccount } from "../../billing/billingLogic"
import { useSharedCalendar } from "../../calendar/calendarStore"
import * as mail from "../../messages/service"
import { buildConversations } from "../../messages/model"
import { getMosSwitch } from "../../mos/services/mosStore"
import { getScopedApplicationDocuments, resolveApplicationScope } from "../../utils/application-scope"
import { DOCUMENT_MAPPING } from "../../utils/documentMapping"
import { newestScores, readLatestScore } from "../../utils/latestScore"
import { resolveProfileContext } from "../../utils/profile-context"
import { canAccessSmeSection, SME_PROFILE_SECTIONS } from "../../utils/sme-access"
import { requestState } from "../Hub/requestState"
import { useSmeAccess } from "../SMEAccess"
import { isNgoAccount, ngoGoals } from "../ngo/ngoMenu"
import { NGO_NEW_DOCUMENT_IDS, NGO_VALIDITY_MONTHS, ngoExpiryDate, uploadedAtOf } from "../ngo/ngoDocuments"
import { isNgoProfileData } from "../UniversalProfile/ngoTaxonomy"
import { profileCompletion, sectionStatus, vaultDocuments } from "../UniversalProfile/profileCompletion"
import { comingUp, DAY, documentIssues, nextVisit } from "./homeModel"

const visitKey = (uid) => `big:home-visit:${uid}`
function readVisit(uid) {
  try {
    const next = nextVisit(JSON.parse(localStorage.getItem(visitKey(uid)) || "null"))
    localStorage.setItem(visitKey(uid), JSON.stringify(next))
    return next.previous
  } catch { return null }
}
const settle = (p) => Promise.resolve(p).catch(() => null)
const read = async (name, id) => { const s = await settle(getDoc(doc(db, name, id))); return s?.exists() ? s.data() : null }

/** Every document with an expiry date: the one read from the document, or for NGOs the document's normal life. */
export function expiryRows(profile = {}, ngo = false) {
  const ids = { ...Object.fromEntries(Object.entries(DOCUMENT_MAPPING).map(([label, d]) => [d.id, label])), ...Object.fromEntries(Object.entries(NGO_NEW_DOCUMENT_IDS).map(([label, id]) => [id, label])) }
  const found = {}
  Object.entries(profile.verification || {}).forEach(([id, v]) => { if (v?.expiryDate || v?.validUntil) found[id] = v.expiryDate || v.validUntil })
  Object.entries(profile.documents || {}).forEach(([key, v]) => { const id = key.replace(/_expiry$/, ""); if (id !== key && v && !found[id]) found[id] = v })
  if (ngo) Object.keys(NGO_VALIDITY_MONTHS).forEach((label) => {
    const id = NGO_NEW_DOCUMENT_IDS[label] || DOCUMENT_MAPPING[label]?.id || label
    const at = uploadedAtOf(profile.documents, id)
    const until = !found[id] && at && ngoExpiryDate(label, at, profile.entityOverview?.financialYearEnd)
    if (until) found[id] = until
  })
  return Object.entries(found).filter(([id]) => ids[id]).map(([id, date]) => ({ label: ids[id], date }))
}

function profileProgress(profile, ngo) {
  const c = profileCompletion(SME_PROFILE_SECTIONS.map((s) => s.id), profile || {}, ngo)
  const open = SME_PROFILE_SECTIONS.find((s) => c.bySection[s.id] && sectionStatus(c.bySection[s.id]) !== "Complete")
  return { pct: Math.min(c.pct, open ? 99 : 100), next: open?.label || "" }
}

export function useHome() {
  const [me, setMe] = useState(undefined)
  const [org, setOrg] = useState(null)
  const [notes, setNotes] = useState({})
  const [messages, setMessages] = useState(null)
  const [mailFailed, setMailFailed] = useState(false)
  const [invites, setInvites] = useState([])
  const [people, setPeople] = useState({})
  const [names, setNames] = useState({})
  const access = useSmeAccess()
  const cal = useSharedCalendar()

  useEffect(() => onAuthStateChanged(auth, (u) => setMe(u || null)), [])

  useEffect(() => {
    if (!me) return undefined
    let live = true
    const previous = readVisit(me.uid)
    ;(async () => {
      const ctx = await settle(resolveProfileContext())
      const profileId = ctx?.profileId || me.uid
      const ownerId = ctx?.isMember ? profileId : me.uid
      const [person, owner, profile, evaluation, mos] = await Promise.all([
        read("users", me.uid), read("users", ownerId), read("universalProfiles", profileId), read("bigEvaluations", profileId), settle(getMosSwitch(ownerId)),
      ])
      if (!live) return
      const ngo = isNgoAccount(owner || {}, isNgoProfileData(profile || {}))
      const acc = owner ? readAccount(owner) : null
      const score = Number(newestScores(profileId === me.uid ? readLatestScore(me.uid) : null, evaluation).scores?.bigScore)
      const history = (Array.isArray(evaluation?.scoreHistory) ? evaluation.scoreHistory : []).map((h) => ({ score: Number(h?.score), at: Date.parse(h?.timestamp) || 0 }))
      setOrg({
        previous, ngo,
        name: person?.fullName || person?.name || person?.displayName || me.displayName || "",
        // A team member who can't read the owner's account sees no plan, rather than a wrong one.
        plan: acc && { label: acc.plan.label, idx: acc.idx, modules: new Set(MODULES.filter((m) => hasModule(acc, m.id)).map((m) => m.id)), added: MODULES.filter((m) => acc.modules.includes(m.id) && acc.idx < m.inclFrom).map((m) => m.name), goals: ngoGoals(owner), ngo, mos: !!mos?.enabled, sponsor: acc.sponsor?.name || "", until: acc.trialEnd ? longDate(acc.trialEnd) : "" },
        trial: acc?.trialEnd ? { days: Math.ceil((new Date(acc.trialEnd) - Date.now()) / DAY) } : acc?.trialEnded && Date.now() - new Date(acc.trialEnded) < 30 * DAY ? { ended: true, plan: acc.plan.label } : null,
        score: Number.isFinite(score) ? Math.round(score) : null, history,
        profile: profileProgress(profile, ngo),
        docs: documentIssues(expiryRows(profile || {}, ngo)),
        filed: vaultDocuments({}, profile || {}).length,
      })
    })()
    const stops = [mail.watchMessages(me.uid, setMessages, () => setMailFailed(true)), mail.watchInvites(me.uid, setInvites)]
    mail.loadPeople(me.uid).then((p) => live && setPeople(p)).catch(() => {})
    ;(async () => {
      const scope = await settle(resolveApplicationScope(me))
      if (!scope) return
      const word = async (name) => {
        const rows = await settle(getScopedApplicationDocuments(name, scope))
        const s = rows && requestState(rows.map((d) => d.data()))
        return s && s.kind !== "none" ? s.word : ""
      }
      const [products, advisors, interns] = await Promise.all([word("productApplications"), word("advisoryApplicationsV2"), word("internApplicationsV2")])
      if (live) setNotes({ products, advisors, interns })
    })()
    return () => { live = false; stops.forEach((stop) => stop()) }
  }, [me])

  const conversations = useMemo(() => (me ? buildConversations({ messages: messages || [], me: me.uid, people, names, invites }).people : []), [me, messages, people, names, invites])
  const unnamed = conversations.filter((c) => c.name === "Someone on BIG").map((c) => c.id).join()
  useEffect(() => {
    let live = true
    unnamed.split(",").filter(Boolean).slice(0, 10).forEach((id) => mail.lookUpName(id).then((n) => live && n && setNames((s) => ({ ...s, [id]: n }))).catch(() => {}))
    return () => { live = false }
  }, [unnamed])

  const coming = useMemo(() => comingUp([...cal.external, ...cal.events, ...cal.governance]), [cal.external, cal.events, cal.governance])
  const sees = (section) => !access.isCompanyMember || canAccessSmeSection(access.permissions, section)
  return {
    uid: me?.uid || "", signedOut: me === null, loading: !org || access.loading || (messages === null && !mailFailed),
    org, notes, mailFailed, conversations, coming, sees,
  }
}

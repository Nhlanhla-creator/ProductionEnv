/**
 * Anonymise a record for market intelligence (ADM-11, agreed 24 Dec 2026).
 *
 * When a member's account is removed (day 30), their records keep what BIG Insights and
 * My Portfolio need (sector, province, size, stage, scores, amounts, dates, outcomes) and
 * lose everything that names or reaches a person or an organisation. POPIA covers
 * organisations as well as people, so company names go too.
 *
 * It works by allow-list: a key is kept only if its name says it is market data, and a
 * string is kept only if it is short and doesn't look like an email, phone number, link
 * or ID number. Exact money figures are rounded to one significant figure and head counts
 * to the nearest 5, so a record can't be traced back to one organisation from its numbers.
 * Plan: claude/account-deletion-plan.md.
 */

export const FORMER_MEMBER = "Former member"

// A key is dropped if it names or reaches someone, whatever else it matches.
// Whole words or word ends, so "capacity" doesn't match "city" and "ownershipPercent" stays.
const PERSONAL_KEY = /(name|email|e-?mail|phone|mobile|^cell|cellphone|^tel$|telephone|fax|whatsapp|address|street|suburb|(^|_)city|^town|postal|postcode|zip|location|gps|latitude|longitude|^lat$|^lng$|^lon$|idnumber|^id$|passport|identity|birth|^dob$|gender|^race$|ethnic|disab|nationality|citizen|signature|password|token|website|url$|links?$|social|linkedin|facebook|twitter|instagram|logo|photo|picture|image|avatar|files?$|^file|documents?$|attachment|^cv|resume|letterhead|bank|iban|swift|vatnumber|vatno|taxnumber|taxpin|taxref|tax_ref|paye|^uif|coida|regnumber|registrationnumber|cipc|directors?$|shareholders?$|owners?$|executives?$|trustees?$|contact|persons?$|references?$|referee|notes?$|comments?$|description|message|content|^bio$|about|story|mission|vision|reason|feedback|salary|uid$|userid|smeid|funderid|investorid|advisorid|catalystid|sponsorid|applicantid|customerid|createdby|submittedby|requesterid)/i

// A key is kept only if it says it is market data.
const MARKET_KEY = /(sector|industry|province|region|country|size|stage|level|bbbee|b-bbee|legalstructure|entitytype|type|category|status|score|rating|pillar|grade|band|tier|plan|amount|revenue|turnover|income|profit|assets|liabilities|equity|funding|investment|ticket|value|budget|price|fee|employees|headcount|staffcount|jobs|years|founded|established|createdat|updatedat|submittedat|date|month|year|quarter|duration|term|outcome|result|decision|matched|match|percent|ratio|count|total|programme|program|support|instrument|objective|goal)/i

const MONEY_KEY = /(amount|revenue|turnover|income|profit|assets|liabilities|equity|funding|investment|ticket|value|budget|price|fee)/i
const HEADCOUNT_KEY = /(employees|headcount|staffcount|jobs)/i

// A date isn't a phone number, though it has as many digits.
const isDate = (s) => /^\d{4}-\d{2}(-\d{2})?([T ][\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/.test(s)
const looksPersonal = (s) => !isDate(s) && (
  /@/.test(s) || // email
  /https?:|www\.|\.(com|co\.za|org|net|africa|biz)\b/i.test(s) || // link
  /\d[\d\s-]{5,}\d/.test(s)) // phone, ID or registration number

/** One significant figure: 3 456 789 becomes 3 000 000. Keeps the sign and zero. */
export const roundMoney = (n) => {
  if (!Number.isFinite(n) || n === 0) return n
  const sign = n < 0 ? -1 : 1
  const abs = Math.abs(n)
  const step = 10 ** Math.floor(Math.log10(abs))
  return sign * Math.round(abs / step) * step
}
export const roundHeadcount = (n) => (Number.isFinite(n) ? Math.round(n / 5) * 5 : n)

function keepValue(key, value) {
  if (value === null || value === undefined) return undefined
  if (typeof value === "boolean") return value
  if (typeof value === "number") {
    if (MONEY_KEY.test(key)) return roundMoney(value)
    if (HEADCOUNT_KEY.test(key)) return roundHeadcount(value)
    return value
  }
  if (typeof value === "string") {
    const s = value.trim()
    if (!s || s.length > 60 || looksPersonal(s)) return undefined
    // A number saved as text is treated like a number.
    const asNumber = Number(s.replace(/[\sR,]/g, ""))
    if (/^[R\s\d,.-]+$/.test(s) && Number.isFinite(asNumber) && MONEY_KEY.test(key)) return String(roundMoney(asNumber))
    return s
  }
  if (value instanceof Date) return value
  if (typeof value?.toDate === "function") return value // Firestore Timestamp
  return undefined
}

/**
 * The anonymous copy of one record. `inMarketBranch` is true under a key that is itself
 * market data (for example `scores: { governance: 4 }`), so its plain children are kept.
 */
export function anonymise(record, { inMarketBranch = false } = {}) {
  if (Array.isArray(record)) {
    const out = record
      .map((item) => (item && typeof item === "object" && typeof item.toDate !== "function" ? anonymise(item, { inMarketBranch }) : inMarketBranch ? keepValue("", item) : undefined))
      .filter((v) => v !== undefined && !(v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 0))
    return out
  }
  const out = {}
  for (const [key, value] of Object.entries(record || {})) {
    if (PERSONAL_KEY.test(key)) continue
    const market = MARKET_KEY.test(key)
    if (value && typeof value === "object" && !(value instanceof Date) && typeof value.toDate !== "function") {
      const inner = anonymise(value, { inMarketBranch: inMarketBranch || market })
      const empty = Array.isArray(inner) ? inner.length === 0 : Object.keys(inner).length === 0
      if (!empty) out[key] = inner
      continue
    }
    if (!market && !inMarketBranch) continue
    // Under a market branch, plain children keep their own rounding rules where their key says so.
    const kept = keepValue(market ? key : "", value)
    if (kept !== undefined) out[key] = kept
  }
  return out
}

const isPlain = (v) => Array.isArray(v) || (!!v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype)

// Fields that say who did, holds or attends something, or name another organisation. Figures below them stay, text goes.
const PEOPLE_KEY = /(responsib|assign|manager|supervisor|operator|technician|foreman|holder|lead$|head$|attend|participant|people$|staff|employee|reviewer|approv|author|driver|chair|secretary|member|spouse|guardian|customer|client|supplier|vendor|company|organi[sz]ation|lender|bank|buyer|competitor|partner|host|user$|who$|by$|with$|from$|to$|title$|label$|text$|summary|detail|purpose|remark|motivation|answer|quote)/i
const ID_KEY = /(Id|Ids|ID|IDs|Uid|_id)$|^(id|uid)$/
const NOT_A_LINK = /(national|identity|passport|tax|bank|account|card|employee|staff|payroll)/i
// A coded value such as "in_progress", "high", "ZAR" or "Q3". A capitalised word could be somebody's name, so it isn't one.
// Neither is a PIN, a reference or a registration number, which can be looked up.
const NUMBER_KEY = /(pin|ref|reference|number|no|nr|clearance|certificate|licen[cs]e|plate|serial|vin|secret|key|hash|code)$/i
const isCode = (s) => !/\d{5,}/.test(s) && s.length <= 40 && /^[\w.%/+-]+$/.test(s) && (/^[a-z0-9_.%/+-]+$/.test(s) || /^[A-Z0-9_.%/+-]+$/.test(s))
const isLink = (key, v) => ID_KEY.test(key) && !NOT_A_LINK.test(key) && typeof v === "string" && /^[\w-]+$/.test(v) && !/^\d+$/.test(v)
const longNumber = (n) => Number.isInteger(n) && Math.abs(n) >= 1e8 && !(n > 9e11 && n < 5e12) // a phone or ID number; a time in milliseconds isn't

/**
 * Everything in a record that isn't personal (product owner, 28 Dec 2026: keep it all until BIG Insights and My Portfolio are
 * final). Figures, yes/no answers, dates, coded values, market facts and the links between records stay. Names, contact
 * details, ID numbers and free text go: nobody can tell whether a sentence names someone. Money and head counts are rounded.
 */
export function withoutPersonal(record, { market = false, people = false } = {}) {
  const one = (key, value, inMarket, inPeople) => {
    if (value === null || value === undefined) return undefined
    if (typeof value === "boolean" || value instanceof Date || typeof value?.toDate === "function") return value
    if (typeof value === "number") return !MONEY_KEY.test(key) && longNumber(value) ? undefined : keepValue(key, value)
    if (typeof value === "string") {
      const s = value.trim()
      if (isDate(s) || isLink(key, s)) return s
      if (inPeople) return undefined
      if (inMarket) return keepValue(MARKET_KEY.test(key) ? key : "", s)
      return isCode(s) && !looksPersonal(s) && !NUMBER_KEY.test(key) ? s : undefined
    }
    if (!isPlain(value)) return undefined
    const inner = withoutPersonal(value, { market: inMarket, people: inPeople })
    return (Array.isArray(inner) ? inner.length : Object.keys(inner).length) ? inner : undefined
  }
  if (Array.isArray(record)) return record.map((v) => one("", v, market, people)).filter((v) => v !== undefined)
  const out = {}
  Object.entries(isPlain(record) ? record : {}).forEach(([key, value], i) => {
    if (/reason/i.test(key) && typeof value === "string" && isCode(value.trim())) { out[key] = value.trim(); return } // "mechanical", not an explanation
    if (PERSONAL_KEY.test(key) && !isLink(key, value)) return
    const inPeople = people || PEOPLE_KEY.test(key)
    const kept = one(key, value, market || MARKET_KEY.test(key), inPeople)
    // A list saved by name ("Thabo Example": {...}) keeps its figures under a number instead.
    if (kept !== undefined) out[/[\s@]|\d{7,}/.test(key) ? `entry_${i + 1}` : key] = kept
  })
  return out
}
/** A working record at day 30. */
export const anonymousRecord = (record, at = new Date().toISOString()) => ({ ...withoutPersonal(record), anonymised: true, anonymisedAt: at })

/** The record that replaces a member's own profile at day 30. */
export function anonymousProfile(record, { roles = [], at = new Date().toISOString() } = {}) {
  const kept = withoutPersonal(record)
  const out = { ...kept, anonymised: true, anonymisedAt: at, formerRoles: roles, displayName: FORMER_MEMBER }
  // Lists that show a name show "Former member".
  if (record?.entityOverview) out.entityOverview = { ...(kept.entityOverview || {}), registeredName: FORMER_MEMBER }
  return out
}

// Tender fields kept at day 30: what was bought, where, when and roughly for how much (BIG Insights).
const TENDER_KEEP = ["type", "source_channel", "entity_type", "issuer_id", "tender_type", "category_name", "industries", "country", "province",
  "returnables", "closing_datetime", "briefing_required", "currency", "submission_method", "audience", "published_at", "bids_opened_at"]

/**
 * A corporate's published tender at day 30 (agreed 27 Dec 2026). The name, number, title, description and contact
 * details go; the value is rounded; it is taken down for good. `bids` and `invites` are counts, kept instead of the records.
 */
export function anonymousTender(record = {}, { bids = 0, invites = 0, at = new Date().toISOString() } = {}) {
  const out = Object.fromEntries(TENDER_KEEP.filter((k) => record[k] !== undefined).map((k) => [k, record[k]]))
  const value = Number(record.estimated_value_max)
  return {
    ...out, title: "Tender by a former member", issuer_name: FORMER_MEMBER, status: "removed",
    estimated_value_max: Number.isFinite(value) && value > 0 ? roundMoney(value) : null,
    bid_count: bids, invite_count: invites, anonymised: true, anonymised_at: at,
  }
}

/** A bid on a removed corporate's tender: the supplier's bid stays, the corporate's name goes. */
export const bidToFormerCorporate = () => ({ issuerName: FORMER_MEMBER, tenderTitle: "Tender by a former member" })
/** A removed supplier's bid: the price and dates stay so the corporate's record still adds up; who sent it, the message and files go. */
export const bidFromFormerSupplier = () => ({ bidderName: FORMER_MEMBER, message: "", documents: [], anonymised: true })

// Name and contact keys in other members' records, by which side the removed member was on.
const SIDE_KEYS = {
  applicant: ["smeName", "companyName", "businessName", "registeredName", "tradingName", "applicantName", "applicantEmail", "applicantPhone", "contactName", "contactPerson", "contactEmail", "contactPhone", "smeEmail", "smePhone", "email", "phone", "fullName", "internName", "requesterName"],
  funder: ["funderName", "investorName", "funderEmail", "investorEmail", "funderContact"],
  catalyst: ["catalystName", "catalystEmail", "catalystContact"],
  advisor: ["advisorName", "advisorEmail", "advisorPhone", "Employer"],
  sponsor: ["sponsorName", "sponsorEmail", "hostName"],
  customer: ["customerName", "customerEmail", "buyerName"],
  supplier: ["supplierName", "supplierEmail", "supplierPhone", "supplierContact"],
  cmf: ["facilitatorName", "facilitatorEmail", "cmfName", "cmfEmail"],
}
const SIDE_SNAPSHOTS = {
  applicant: ["smeProfile", "applicantProfile", "smeDetails", "companyDetails", "applicant", "sme", "intern", "internProfile"],
  funder: ["funderProfile", "investorProfile", "funder", "investor"],
  catalyst: ["catalystProfile", "catalyst"],
  advisor: ["advisorProfile", "advisor"],
  sponsor: ["sponsorProfile", "sponsor", "host"],
  customer: ["customerProfile", "customer", "buyer"],
  supplier: ["supplierProfile", "supplier"],
  cmf: ["facilitator", "cmfProfile", "cmf"],
}

/** Which side a link field puts the removed member on. */
export const LINK_FIELDS = {
  smeId: "applicant", submittedBy: "applicant", applicantId: "applicant", userId: "applicant", requesterId: "applicant", createdBy: "applicant", internId: "applicant",
  funderId: "funder", investorId: "funder",
  catalystId: "catalyst",
  advisorId: "advisor",
  sponsorId: "sponsor",
  customerId: "customer", buyerId: "customer",
  supplierId: "supplier",
  facilitatorId: "cmf", cmfId: "cmf",
}

/**
 * The changes that remove the member from someone else's record (an application, a deal),
 * keeping its amounts, dates and outcome. Returns null when nothing in it names them.
 */
export function scrubLinkedRecord(record, side) {
  const changes = {}
  for (const key of SIDE_KEYS[side] || []) {
    if (record?.[key] === undefined) continue
    changes[key] = /email|phone|contact/i.test(key) ? null : FORMER_MEMBER
  }
  for (const key of SIDE_SNAPSHOTS[side] || []) {
    const v = record?.[key]
    if (v && typeof v === "object") changes[key] = anonymousProfile(v)
  }
  if (!Object.keys(changes).length) return null
  return { ...changes, formerMember: side }
}

const NAME_FIELD = /^(registeredName|tradingName|companyName|organi[sz]ationName|businessName|displayName|fullName|name|contactName|primaryContactName)$/i
const REACH_FIELD = /^(email|e-?mailAddress|businessEmail|contactEmail|primaryContactEmail|phone|phoneNumber|mobile|cell|cellphone|contactPhone|businessPhone|primaryContactMobile)$/i
const OWN_SECTIONS = ["formData", "entityOverview", "contactDetails", "personalOverview", "personalDetails"]

/**
 * The member's own names, emails and phone numbers, from their user record and profiles, so they can be taken out of
 * records other members keep. Only the member's own sections are read: a profile also names customers and partners.
 */
export function identityOf(records = []) {
  const names = new Set()
  const reach = new Set()
  const read = (r, depth) => {
    for (const [key, v] of Object.entries(isPlain(r) ? r : {})) {
      if (typeof v === "string") {
        const s = v.trim()
        if (s.length < 5 || s === FORMER_MEMBER) continue
        if (REACH_FIELD.test(key)) reach.add(s)
        else if (NAME_FIELD.test(key)) (s.includes("@") ? reach : names).add(s)
      } else if (depth < 2 && OWN_SECTIONS.includes(key)) read(v, depth + 1)
    }
  }
  records.forEach((r) => read(r, 0))
  const longestFirst = (set) => [...set].sort((a, b) => b.length - a.length)
  return { names: longestFirst(names), reach: longestFirst(reach) }
}

const whole = (s) => new RegExp(`(?<![\\p{L}\\p{N}])${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "giu")
/** A function that takes the member's names, emails and phone numbers out of any text, however deep it sits in a record. */
export function identityRemover({ names, reach }) {
  const rules = [...reach.map((s) => [whole(s), "removed"]), ...names.map((s) => [whole(s), FORMER_MEMBER])]
  const clean = (v) => {
    if (typeof v === "string") return rules.reduce((t, [find, put]) => t.replace(find, put), v)
    if (Array.isArray(v)) return v.map(clean)
    if (isPlain(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)]))
    return v
  }
  /** Only the top-level fields that changed, ready to save. */
  return (record) => Object.fromEntries(Object.entries(record || {}).map(([k, v]) => [k, v, clean(v)])
    .filter(([, before, after]) => JSON.stringify(before) !== JSON.stringify(after)).map(([k, , after]) => [k, after]))
}

/** An ownership table: how many holders and their figures, never who. My Portfolio counts the holders. */
export const anonymousCapTable = (record = {}, at = new Date().toISOString()) => ({
  ...withoutPersonal(record), ...(record.smeId ? { smeId: record.smeId } : {}),
  investors: (Array.isArray(record.investors) ? record.investors : []).map((i) => ({ ...(isPlain(i) ? withoutPersonal(i) : {}), name: "Shareholder" })),
  anonymised: true, anonymisedAt: at,
})

/** An intern's university choice: only which university it was, and sharing stops. */
export const anonymousUniversityLink = (record = {}, at = new Date().toISOString()) => ({
  universityId: record.universityId || null, universityName: record.universityName || null, otherName: record.otherName || null,
  share: false, anonymised: true, anonymisedAt: at,
})

/** Loan repayments: My Portfolio reads the status and the warning flags. */
export const anonymousLoans = (record = {}, at = new Date().toISOString()) => ({
  ...withoutPersonal(record), ...(Array.isArray(record.flags) ? { flags: record.flags.filter((f) => typeof f === "string" && f.length <= 60 && !looksPersonal(f)) } : {}),
  anonymised: true, anonymisedAt: at,
})

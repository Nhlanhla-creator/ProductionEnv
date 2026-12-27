/**
 * What My Profile shows, worked out from the saved profile (design approved 27 Dec 2026).
 *
 * `sharedProfile` is the version for customers and partners. The page, the PDF and Print all use it, so they always
 * match. It never holds money, ID numbers, tax numbers, race, gender or shareholdings, and it names a client only
 * when the owner recorded that BIG users may contact them.
 */
import { formatMoney, moneyNumber } from "../../utils/revenueFigures"
import { getDocumentUrlFromAnyLocation } from "../../utils/documentLocations"
import { expiryRows } from "../MyDocuments/expiryRows"
import { NGO_FOCUS_AREAS, NGO_TARGET_BENEFICIARIES } from "./ngoTaxonomy"

export const clean = (v) => (v === null || v === undefined || typeof v === "object" ? "" : String(v).trim())
const words = (v) => clean(v).replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())
const items = (v) => (Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : x?.label || x?.name || x?.value || "")).map((x) => x.trim()).filter(Boolean) : clean(v) ? [clean(v)] : [])
const labels = (v, options) => items(v).map((x) => options.find((o) => o.value === x)?.label || words(x))
const place = (v) => words(v).replace(/(^|[\s-])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\b(And|Of|The)\b/g, (x) => x.toLowerCase())
const short = (list, max = 2) => (list.length > max ? `${list.slice(0, max).join(", ")} and ${list.length - max} more` : list.join(", "))
const named = (list) => (Array.isArray(list) ? list.filter((x) => x && clean(x.name)) : [])
const roleOf = (p) => (p.position === "Other" ? clean(p.customPosition) : clean(p.position)) || items(p.roles).map((r) => (r === "Other" ? clean(p.customRole) : r)).filter(Boolean).join(", ")

const COMPLIANCE = ["Company Registration Certificate", "B-BBEE Certificate", "Tax Clearance Certificate", "VAT Certificate", "UIF/PAYE/COIDA Certificates", "Industry Accreditations", "CIDB Grading Certificate", "Licences and Permits", "ISO Certificates", "Public Liability Insurance"]
const NGO_COMPLIANCE = ["NPO Registration Certificate", "SARS PBO Approval Letter", "SARS Section 18A Approval Letter", "Constitution / MOI / Trust Deed", "Tax Clearance Certificate", "Annual / Impact Report", "Sector Accreditations / Permits", "Beneficiary Safeguarding & Protection Policy"]
const day = (d) => d.toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" })
const onFile = (label, data) => { try { const u = getDocumentUrlFromAnyLocation(label, data); return !!u && /^https?:/i.test(typeof u === "string" ? u : u?.url || "") } catch { return false } }

/** The compliance documents on file, with how long each is valid. */
export function complianceRows(data, isNGO, now = Date.now()) {
  const until = Object.fromEntries(expiryRows(data, isNGO).map((r) => [r.label, r.date?.toDate ? r.date.toDate() : new Date(r.date)]))
  return (isNGO ? NGO_COMPLIANCE : COMPLIANCE).filter((label) => onFile(label, data)).map((label) => {
    const d = until[label]
    if (!d || Number.isNaN(d.getTime())) return { label, state: "file", text: "On file" }
    const days = Math.ceil((d - now) / 864e5)
    return days <= 0 ? { label, state: "expired", text: `Expired ${day(d)}` } : days <= 30 ? { label, state: "soon", text: `Expires ${day(d)}` } : { label, state: "valid", text: `Valid to ${day(d)}` }
  })
}

/** Directors and executives, one line each with every role they hold. */
function leadership(om) {
  const people = new Map()
  const add = (p, role) => {
    const name = clean(p.name), roles = people.get(name.toLowerCase())?.roles || []
    if (role && !roles.includes(role)) roles.push(role)
    people.set(name.toLowerCase(), { name, roles })
  }
  named(om.executives).forEach((p) => add(p, roleOf(p)))
  named(om.directors?.length ? om.directors : om.governingBody).filter((p) => !clean(p.resignationDate)).forEach((p) => add(p, roleOf(p) || "Director"))
  return [...people.values()].map((p) => ({ name: p.name, role: p.roles.join(", ") }))
}

function clients(ps) {
  return named(ps.keyClients).map((c) => ({ name: clean(c.name), shared: c.referencePermission === "May contact" }))
}

export function sharedProfile(data = {}, isNGO = false, now = Date.now()) {
  const eo = data.entityOverview || {}, ps = data.productsServices || {}, lc = data.legalCompliance || {}, cd = data.contactDetails || {}, ba = data.brandAssets || {}
  const name = clean(eo.tradingName) || clean(eo.registeredName) || "Your organisation"
  const years = Number(eo.yearsInOperation)
  const places = items(eo.operatingProvinces).length ? items(eo.operatingProvinces) : items(eo.operatingCountries)
  const facts = [
    [isNGO ? "Focus" : "Sector", short(isNGO ? labels(items(eo.focusAreas).length ? eo.focusAreas : eo.economicSectors, NGO_FOCUS_AREAS) : items(eo.economicSectors).map(words))],
    ["Works in", short(places.map(place))],
    ["Size", clean(eo.entitySize)],
    ["Operating for", years > 0 ? `${years} ${years === 1 ? "year" : "years"}` : ""],
    isNGO ? ["NPO number", clean(lc.npoNumber) || clean(lc.dsdRegistrationNumber)] : ["B-BBEE", clean(lc.bbbeeLevel)],
  ].filter(([, v]) => v).map(([label, value]) => ({ label, value }))
  const programmes = isNGO ? named(ps.programmes).map((p) => ({ name: clean(p.name), text: clean(p.objective), main: false })) : []
  const offerings = named(ps.offerings).map((o) => ({ name: clean(o.name), text: clean(o.description), main: !!o.isPrimary })).sort((a, b) => b.main - a.main)
  const audience = items(ps.customerTypes).length ? (isNGO ? labels(ps.customerTypes, NGO_TARGET_BENEFICIARIES) : items(ps.customerTypes)) : isNGO ? labels(ps.targetBeneficiaryGroups || eo.targetBeneficiaryGroups, NGO_TARGET_BENEFICIARIES) : []
  return {
    name, registeredName: clean(eo.registeredName) !== name ? clean(eo.registeredName) : "", registrationNumber: clean(eo.registrationNumber),
    about: (isNGO && clean(eo.mission)) || clean(eo.businessDescription) || clean(eo.mission),
    logo: typeof (ba.companyLogo || eo.companyLogo) === "string" ? ba.companyLogo || eo.companyLogo : "",
    facts, offerings: [...programmes, ...offerings],
    clients: clients(ps).filter((c) => c.shared).map((c) => c.name),
    audience: [audience.join(", "), clean(ps.targetMarket)].filter(Boolean).join(". "),
    people: leadership(data.ownershipManagement || {}),
    // Only documents that still count. An expired one isn't offered as proof.
    compliance: complianceRows(data, isNGO, now).filter((d) => d.state !== "expired"),
    accreditations: items(data.operationsOverview?.industryAccreditations),
    contact: [
      ["Contact", [clean(cd.contactName), clean(cd.position)].filter(Boolean).join(", ")], ["Phone", clean(cd.businessPhone)], ["Email", clean(cd.email)],
      ["Website", clean(cd.website)], ["Address", clean(cd.physicalAddress)],
    ].filter(([, v]) => v),
  }
}

/** What the owner sees as well: every client, expired documents and turnover. */
export function ownerExtras(data = {}, isNGO = false, now = Date.now()) {
  const f = data.financialOverview || {}
  const current = moneyNumber(f.incomeTurnoverCurrent) ?? moneyNumber(f.annualRevenue)
  const money = (v) => (/^(|ZAR|R)$/i.test(clean(f.incomeCurrency)) ? formatMoney(v) : `${clean(f.incomeCurrency)} ${Math.round(v).toLocaleString()}`)
  return {
    clients: clients(data.productsServices || {}),
    compliance: complianceRows(data, isNGO, now),
    turnover: [["Last year", moneyNumber(f.incomeTurnoverPrevious)], ["This year", current]].filter(([, v]) => v !== null && v > 0).map(([label, value]) => ({ label, value, text: money(value) })),
  }
}

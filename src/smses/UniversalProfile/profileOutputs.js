/* ════════════════════════════════════════════════════════════════════════════
   Company documents typeset from the Universal Profile (upgrade, 14 Dec 2026)

   Company Profile (for customers and partners), Full Universal Profile (owner
   only) and Company Registers (PDF and Excel). Each has a cover, the logo, page
   numbers and the date it was made. Registers say they were prepared from the
   information supplied, until legal confirms the statutory format.
   Generated in the browser; nothing is sent anywhere.
   ════════════════════════════════════════════════════════════════════════ */
import { formatYearEnd } from "./fyEnd"

const INK = [28, 28, 28]
const MUTE = [107, 107, 107]
const BROWN = [117, 74, 45]
const LINE = [228, 228, 228]
const SOFT = [246, 245, 242]

export const REGISTER_NOTE = "Prepared from the information you supplied on BIG Marketplace. Check it against your records before you rely on it."

const clean = (v) => (v === null || v === undefined ? "" : String(v).trim())
const has = (v) => clean(v) !== ""
const list = (v) => (Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : x?.label || x?.name || x?.value || "")).filter(Boolean).join(", ") : clean(v))
const named = (rows) => (Array.isArray(rows) ? rows.filter((r) => r && has(r.name)) : [])
const fmtDate = (v) => {
  const m = clean(v).match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return clean(v)
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  return Number.isNaN(d.getTime()) ? clean(v) : d.toLocaleDateString("en-ZA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
}
const today = () => new Date().toLocaleDateString("en-ZA", { day: "numeric", month: "long", year: "numeric" })
const fileSafe = (s) => clean(s).replace(/[^\p{L}\p{N} ._-]/gu, "").replace(/\s+/g, " ").trim() || "Company"
const position = (r) => (r?.position === "Other" ? r?.customPosition : r?.position) || (Array.isArray(r?.roles) && r.roles.filter((x) => x !== "Other").concat(r.customRole ? [r.customRole] : []).join(", ")) || ""

async function loadImage(url) {
  if (!url || typeof url !== "string") return null
  try {
    const res = await fetch(url, { mode: "cors" })
    if (!res.ok) return null
    const blob = await res.blob()
    const dataUrl = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(blob) })
    const dims = await new Promise((resolve) => { const i = new Image(); i.onload = () => resolve({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => resolve(null); i.src = dataUrl })
    if (!dims) return null
    const fmt = /png/i.test(blob.type) ? "PNG" : /webp/i.test(blob.type) ? "WEBP" : "JPEG"
    return { dataUrl, fmt, ...dims }
  } catch {
    return null // A logo the browser cannot read (for example blocked by the file host) falls back to initials.
  }
}

async function libs() {
  const [{ jsPDF }, at] = await Promise.all([import("jspdf"), import("jspdf-autotable")])
  return { jsPDF, autoTable: at.default || at.autoTable }
}

/* Shared page furniture */
function makeDoc(jsPDF) {
  const doc = new jsPDF({ unit: "pt", format: "a4" })
  doc.setFont("helvetica", "normal")
  return doc
}
const W = 595.28
const H = 841.89
const M = 56

function cover(doc, { title, subtitle, company, logo, note }) {
  doc.setFillColor(...INK)
  doc.rect(0, 0, W, 300, "F")
  if (logo) {
    const box = 84
    const scale = Math.min(box / logo.w, box / logo.h)
    doc.setFillColor(255, 255, 255)
    doc.roundedRect(M, 64, box + 24, box + 24, 12, 12, "F")
    doc.addImage(logo.dataUrl, logo.fmt, M + 12 + (box - logo.w * scale) / 2, 76 + (box - logo.h * scale) / 2, logo.w * scale, logo.h * scale)
  } else {
    const initials = company.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase()
    doc.setFillColor(255, 255, 255)
    doc.roundedRect(M, 64, 108, 108, 12, 12, "F")
    doc.setFont("helvetica", "bold"); doc.setFontSize(32); doc.setTextColor(...BROWN)
    doc.text(initials || "BIG", M + 54, 128, { align: "center" })
  }
  doc.setTextColor(255, 255, 255)
  doc.setFont("helvetica", "bold"); doc.setFontSize(28)
  doc.text(doc.splitTextToSize(company, W - 2 * M), M, 222)
  doc.setFont("helvetica", "normal"); doc.setFontSize(13); doc.setTextColor(207, 203, 196)
  doc.text(title, M, 270)
  doc.setTextColor(...INK)
  let y = 350
  if (subtitle) {
    doc.setFontSize(12); doc.setTextColor(...MUTE)
    const lines = doc.splitTextToSize(subtitle, W - 2 * M)
    doc.text(lines, M, y)
    y += lines.length * 16 + 12
  }
  doc.setFontSize(10); doc.setTextColor(...MUTE)
  doc.text(`Made on ${today()} from the Universal Profile on BIG Marketplace.`, M, H - 90)
  if (note) doc.text(doc.splitTextToSize(note, W - 2 * M), M, H - 72)
}

function footers(doc, company, label) {
  const n = doc.getNumberOfPages()
  for (let i = 2; i <= n; i++) {
    doc.setPage(i)
    doc.setDrawColor(...LINE); doc.setLineWidth(0.6); doc.line(M, H - 44, W - M, H - 44)
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...MUTE)
    doc.text(`${company} | ${label} | ${today()}`, M, H - 30)
    doc.text(`Page ${i} of ${n}`, W - M, H - 30, { align: "right" })
  }
}

function heading(doc, text, y) {
  if (y > H - 140) { doc.addPage(); y = M + 10 }
  doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.setTextColor(...INK)
  doc.text(text, M, y)
  doc.setDrawColor(...BROWN); doc.setLineWidth(1.5); doc.line(M, y + 8, M + 36, y + 8)
  return y + 28
}

function para(doc, text, y, size = 10.5) {
  if (!has(text)) return y
  doc.setFont("helvetica", "normal"); doc.setFontSize(size); doc.setTextColor(...INK)
  const lines = doc.splitTextToSize(clean(text), W - 2 * M)
  lines.forEach((line) => {
    if (y > H - 70) { doc.addPage(); y = M + 10 }
    doc.text(line, M, y)
    y += size * 1.45
  })
  return y + 6
}

function facts(doc, autoTable, rows, y) {
  const body = rows.filter(([, v]) => has(v)).map(([k, v]) => [k, clean(v)])
  if (!body.length) return y
  autoTable(doc, {
    startY: y, body, theme: "plain", margin: { left: M, right: M, bottom: 60 },
    styles: { font: "helvetica", fontSize: 10, cellPadding: { top: 5, bottom: 5, left: 0, right: 8 }, textColor: INK, lineColor: LINE, lineWidth: { bottom: 0.5 } },
    columnStyles: { 0: { cellWidth: 170, textColor: MUTE } },
  })
  return doc.lastAutoTable.finalY + 22
}

function table(doc, autoTable, head, body, y, opts = {}) {
  if (!body.length) return y
  autoTable(doc, {
    startY: y, head: [head], body, theme: "grid", margin: { left: M, right: M, bottom: 60 },
    styles: { font: "helvetica", fontSize: opts.size || 9.5, cellPadding: 6, textColor: INK, lineColor: LINE, lineWidth: 0.5, overflow: "linebreak", valign: "top" },
    headStyles: { fillColor: SOFT, textColor: INK, fontStyle: "bold" },
    ...opts.extra,
  })
  return doc.lastAutoTable.finalY + 22
}

const companyOf = (fd) => clean(fd.entityOverview?.registeredName) || clean(fd.entityOverview?.tradingName) || "Your company"

/* 1. Company Profile: for customers and partners. Nothing sensitive (no IDs, demographics or financials). */
export async function downloadCompanyProfile(fd = {}, { isNGO = false } = {}) {
  const { jsPDF, autoTable } = await libs()
  const eo = fd.entityOverview || {}, cd = fd.contactDetails || {}, ps = fd.productsServices || {}, om = fd.ownershipManagement || {}, lc = fd.legalCompliance || {}, ops = fd.operationsOverview || {}
  const company = companyOf(fd)
  const logo = await loadImage(fd.brandAssets?.companyLogo)
  const doc = makeDoc(jsPDF)
  cover(doc, { title: isNGO ? "Organisation Profile" : "Company Profile", subtitle: clean(eo.businessDescription || fd.brandAssets?.mission), company, logo })

  doc.addPage()
  let y = heading(doc, isNGO ? "About the organisation" : "About us", M + 10)
  y = para(doc, eo.businessDescription || fd.brandAssets?.mission, y)
  y = facts(doc, autoTable, [
    ["Registered name", eo.registeredName],
    ["Trading as", eo.tradingName && eo.tradingName !== eo.registeredName ? eo.tradingName : ""],
    ["Registration number", eo.registrationNumber],
    ["Years in operation", eo.yearsInOperation],
    ["Sectors", list(eo.economicSectors)],
    ["Countries", list(eo.operatingCountries)],
    ["Provinces", list(eo.operatingProvinces)],
    ["B-BBEE level", isNGO ? "" : lc.bbbeeLevel],
    ["Accreditations", list(ops.industryAccreditations)],
  ], y)

  const offerings = Array.isArray(ps.offerings) ? ps.offerings.filter((o) => has(o?.name)) : []
  if (offerings.length) {
    y = heading(doc, isNGO ? "Programmes and services" : "Products and services", y)
    const sorted = [...offerings].sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0))
    y = table(doc, autoTable, ["Offering", "What it is", "Industries"], sorted.map((o) => [`${o.name}${o.isPrimary ? " (main offering)" : ""}`, clean(o.description), list(o.industries)]), y, { extra: { columnStyles: { 0: { cellWidth: 130, fontStyle: "bold" }, 2: { cellWidth: 120 } } } })
  }

  // One line per person, with every role they hold.
  const byName = new Map()
  ;[...named(om.directors).map((d) => [d.name.trim(), position(d) || "Director"]), ...named(om.executives).map((e) => [e.name.trim(), position(e)])]
    .forEach(([n, r]) => { const roles = byName.get(n) || []; if (r && !roles.includes(r)) roles.push(r); byName.set(n, roles) })
  const leaders = [...byName.entries()].map(([n, roles]) => [n, roles.join(", ")])
  if (leaders.length) {
    y = heading(doc, "Leadership", y)
    y = table(doc, autoTable, ["Name", "Role"], leaders, y)
  }

  y = heading(doc, "Contact us", y)
  y = facts(doc, autoTable, [
    ["Contact person", [cd.contactName, cd.position].filter(has).join(", ")],
    ["Phone", cd.businessPhone],
    ["Email", cd.email],
    ["Website", cd.website],
    ["Address", cd.physicalAddress],
    ["LinkedIn", cd.linkedin],
  ], y)

  footers(doc, company, isNGO ? "Organisation Profile" : "Company Profile")
  doc.save(`${fileSafe(company)} ${isNGO ? "Organisation" : "Company"} Profile.pdf`)
}

/* 2. Full Universal Profile: every section, for the owner only. */
const SKIP = /(^id$|^personId$|^hasIdNumber$|^hasAddress$|UpdatedAt$|_updated$|_count$|^collapsed$|^linkedShareholderId$|^directorId$|^cv$|^idDocument$|Count$|^trigger)/
const human = (k) => k.replace(/_multiple$/, "").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase()).replace(/\bId\b/g, "ID").replace(/\bVat\b/g, "VAT").replace(/\bUif\b/g, "UIF").replace(/\bBbbee\b/g, "B-BBEE").replace(/\bCoida\b/g, "COIDA").replace(/\bPaye\b/g, "PAYE")
const scalar = (v) => {
  if (v === true) return "Yes"
  if (v === false) return "No"
  if (Array.isArray(v)) return v.every((x) => typeof x !== "object" || x === null) ? v.filter((x) => x !== "" && x !== null).join(", ") : null
  if (v && typeof v === "object") return null
  if (typeof v === "string" && /^https?:\/\//.test(v)) return "File on record"
  return clean(v)
}

export async function downloadFullProfile(fd = {}, { sections = [] } = {}) {
  const { jsPDF, autoTable } = await libs()
  const company = companyOf(fd)
  const logo = await loadImage(fd.brandAssets?.companyLogo)
  const doc = makeDoc(jsPDF)
  cover(doc, { title: "Full Universal Profile", subtitle: "Confidential. Everything recorded in your Universal Profile, section by section.", company, logo, note: "Contains personal information. Share it only with people who need it." })

  doc.addPage()
  let y = M + 10
  const order = sections.filter((s) => !["instructions", "documents"].includes(s.id))
  order.forEach((s) => {
    const data = fd[s.id]
    if (!data || typeof data !== "object") return
    const label = String(s.label || s.id).replace(/\n/g, " ")
    y = heading(doc, label, y)
    const before = y
    const rows = []
    const nested = []
    Object.entries(data).forEach(([k, v]) => {
      if (SKIP.test(k)) return
      if (s.id === "entityOverview" && k === "financialYearEnd") { rows.push(["Financial year end", formatYearEnd(v)]); return }
      const sv = scalar(v)
      if (sv === null) nested.push([k, v])
      else if (has(sv)) rows.push([human(k), sv])
    })
    y = facts(doc, autoTable, rows, y)
    nested.forEach(([k, v]) => {
      if (Array.isArray(v)) {
        const items = v.filter((x) => x && typeof x === "object").filter((x) => !("name" in x) || has(x.name))
        if (!items.length) return
        const keys = [...new Set(items.flatMap((x) => Object.keys(x)))].filter((key) => !SKIP.test(key) && items.some((x) => { const sv = scalar(x[key]); return sv !== null && has(sv) }))
        if (!keys.length) return
        doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...INK)
        if (y > H - 120) { doc.addPage(); y = M + 10 }
        doc.text(human(k), M, y); y += 10
        const cols = keys.slice(0, 7)
        y = table(doc, autoTable, cols.map(human), items.map((x) => cols.map((key) => scalar(x[key]) ?? "")), y, { size: 8 })
      } else if (v && typeof v === "object") {
        const sub = Object.entries(v).map(([kk, vv]) => [human(kk), scalar(vv)]).filter(([, vv]) => vv !== null && has(vv))
        if (!sub.length) return
        doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...INK)
        if (y > H - 120) { doc.addPage(); y = M + 10 }
        doc.text(human(k), M, y); y += 8
        y = facts(doc, autoTable, sub, y)
      }
    })
    if (y === before) y = para(doc, "Nothing recorded yet.", y) + 10
  })

  footers(doc, company, "Full Universal Profile (confidential)")
  doc.save(`${fileSafe(company)} Full Universal Profile.pdf`)
}

/* 3. Company Registers: shareholders, directors, executives. */
function registerRows(fd = {}) {
  const om = fd.ownershipManagement || {}
  const shareholders = named(om.shareholders).map((s) => ({
    Name: s.name.trim(), "ID or passport": clean(s.idNumber), Address: clean(s.address), Nationality: clean(s.country),
    "Class of shares": clean(s.securityClass), Shares: clean(s.issuedShares), "Shareholding %": clean(s.shareholding),
    "Date acquired": fmtDate(s.dateAcquired), Consideration: clean(s.consideration), Transfers: clean(s.transfers),
  }))
  const directors = named(om.directors).map((d) => ({
    Name: d.name.trim(), "ID or passport": clean(d.idNumber), Address: clean(d.address), Nationality: clean(d.nationality),
    Role: position(d), Appointed: fmtDate(d.doa), Resigned: fmtDate(d.resignationDate),
  }))
  const executives = named(om.executives).map((e) => ({
    Name: e.name.trim(), Position: position(e), "Start date": fmtDate(e.startDate || e.doa), "Reports to": clean(e.reportsTo),
  }))
  return { shareholders, directors, executives }
}

export async function downloadRegistersPdf(fd = {}) {
  const { jsPDF, autoTable } = await libs()
  const company = companyOf(fd)
  const logo = await loadImage(fd.brandAssets?.companyLogo)
  const { shareholders, directors, executives } = registerRows(fd)
  const doc = makeDoc(jsPDF)
  cover(doc, { title: "Company Registers", subtitle: "Register of shareholders, register of directors and executive team.", company, logo, note: REGISTER_NOTE })
  const omTotals = fd.ownershipManagement || {}

  const section = (title, rows, intro) => {
    doc.addPage("a4", "landscape")
    const LW = 841.89
    doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.setTextColor(...INK)
    doc.text(title, M, M + 10)
    doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...MUTE)
    doc.text(doc.splitTextToSize(intro ? `${intro} ${REGISTER_NOTE}` : REGISTER_NOTE, LW - 2 * M), M, M + 30)
    if (!rows.length) { doc.setTextColor(...INK); doc.text("No entries recorded.", M, M + 64); return }
    const head = Object.keys(rows[0])
    autoTable(doc, {
      startY: M + 50, head: [head], body: rows.map((r) => head.map((k) => r[k] || "")), theme: "grid", margin: { left: M, right: M, bottom: 60 },
      styles: { font: "helvetica", fontSize: 8.5, cellPadding: 5, textColor: INK, lineColor: LINE, lineWidth: 0.5, overflow: "linebreak", valign: "top" },
      headStyles: { fillColor: SOFT, textColor: INK, fontStyle: "bold" },
    })
  }
  section("Register of shareholders", shareholders, [has(omTotals.totalAuthorisedShares) && `Authorised shares: ${omTotals.totalAuthorisedShares}.`, has(omTotals.totalIssuedShares) && `Issued shares: ${omTotals.totalIssuedShares}.`].filter(Boolean).join(" "))
  section("Register of directors", directors)
  section("Executive team", executives)

  // Footers sized for landscape pages.
  const n = doc.getNumberOfPages()
  for (let i = 2; i <= n; i++) {
    doc.setPage(i)
    const pw = doc.internal.pageSize.getWidth(), ph = doc.internal.pageSize.getHeight()
    doc.setDrawColor(...LINE); doc.setLineWidth(0.6); doc.line(M, ph - 44, pw - M, ph - 44)
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...MUTE)
    doc.text(`${company} | Company Registers | ${today()}`, M, ph - 30)
    doc.text(`Page ${i} of ${n}`, pw - M, ph - 30, { align: "right" })
  }
  doc.save(`${fileSafe(company)} Company Registers.pdf`)
}

export async function downloadRegistersXlsx(fd = {}) {
  const XLSX = await import("xlsx")
  const company = companyOf(fd)
  const { shareholders, directors, executives } = registerRows(fd)
  const wb = XLSX.utils.book_new()
  const sheet = (rows, headers) => {
    const aoa = [[company], [REGISTER_NOTE], [`Made on ${today()}`], [], headers, ...rows.map((r) => headers.map((h) => r[h] || ""))]
    const ws = XLSX.utils.aoa_to_sheet(aoa)
    ws["!cols"] = headers.map((h) => ({ wch: Math.max(14, h.length + 2, ...rows.map((r) => Math.min(48, String(r[h] || "").length + 2))) }))
    return ws
  }
  const H1 = ["Name", "ID or passport", "Address", "Nationality", "Class of shares", "Shares", "Shareholding %", "Date acquired", "Consideration", "Transfers"]
  const H2 = ["Name", "ID or passport", "Address", "Nationality", "Role", "Appointed", "Resigned"]
  const H3 = ["Name", "Position", "Start date", "Reports to"]
  XLSX.utils.book_append_sheet(wb, sheet(shareholders, H1), "Shareholders")
  XLSX.utils.book_append_sheet(wb, sheet(directors, H2), "Directors")
  XLSX.utils.book_append_sheet(wb, sheet(executives, H3), "Executives")
  XLSX.writeFile(wb, `${fileSafe(company)} Company Registers.xlsx`)
}

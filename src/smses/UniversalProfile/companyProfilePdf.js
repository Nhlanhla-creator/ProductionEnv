/**
 * The Company Profile as an A4 document: a cover band, then one section after another (design approved 27 Dec 2026).
 * It draws `sharedProfile`, the same content My Profile shows as the version you send.
 */
const W = 595.28, H = 841.89, M = 36, SIDE = 112, X = M + SIDE, WIDE = W - M - X
const BIRCH = [55, 44, 39], BAND = [74, 59, 52], INK = [28, 28, 28], BODY = [66, 66, 66], MUTED = [107, 107, 107], LINE = [208, 208, 208], COPPER = [117, 74, 45], SOFT = [246, 245, 242]
const TOPS = [[140, 74, 47], [47, 122, 140], [94, 125, 69], [94, 90, 140], [176, 104, 58], [42, 128, 119]]
// The built-in PDF font has Latin letters only, so anything else is swapped or dropped rather than printed wrongly.
export const plain = (v) => String(v ?? "").replace(/[\u00A0\u202F\u2009]/g, " ").replace(/[\u2010\u2011\u2012\u2212]/g, "-").replace(/[\u2192\u2794]/g, "to").replace(/[^\n\u0020-\u007E\u00A1-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026\u20AC]/g, "")

export function drawCompanyProfile(doc, p, { logo = null, isNGO = false, date }) {
  const font = (size, colour = INK, bold = false) => { doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(size); doc.setTextColor(...colour) }
  const wrap = (text, width) => doc.splitTextToSize(plain(text), width)
  let y = 0

  // Cover band
  font(25, INK, true); const title = wrap(p.name, W - 2 * M - 98)
  font(11.5); const about = wrap(p.about, W - 2 * M - 98).slice(0, 5)
  const band = Math.max(136, 52 + title.length * 29 + about.length * 16)
  doc.setFillColor(...BIRCH); doc.rect(0, 0, W, band, "F")
  doc.setFillColor(255, 255, 255); doc.roundedRect(M, 32, 78, 78, 12, 12, "F")
  if (logo) { const k = Math.min(60 / logo.w, 60 / logo.h); doc.addImage(logo.dataUrl, logo.fmt, M + 39 - (logo.w * k) / 2, 71 - (logo.h * k) / 2, logo.w * k, logo.h * k) }
  else { font(24, COPPER, true); doc.text(plain(p.name).split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase(), M + 39, 79, { align: "center" }) }
  font(25, [255, 255, 255], true); doc.text(title, M + 98, 52)
  font(11.5, [241, 241, 241]); doc.text(about, M + 98, 52 + title.length * 29 - 6, { lineHeightFactor: 1.4 })
  y = band
  if (p.facts.length) {
    const each = (W - 2 * M) / p.facts.length
    font(10.5, INK, true); const cells = p.facts.map((f) => wrap(f.value, each - 10).slice(0, 3))
    const tall = 34 + Math.max(...cells.map((c) => c.length)) * 13
    doc.setFillColor(...BAND); doc.rect(0, y, W, tall, "F")
    p.facts.forEach((f, i) => { font(9, [241, 241, 241]); doc.text(plain(f.label), M + i * each, y + 18); font(10.5, [255, 255, 255], true); doc.text(cells[i], M + i * each, y + 32, { lineHeightFactor: 1.24 }) })
    y += tall
  }
  y += 8

  const room = (need) => { if (y + need > H - 46) { doc.addPage(); y = M + 6; return true } return false }
  let started = false
  /** One section: its name on the left, blocks on the right. A block is { height, draw(top) }. */
  const section = (name, blocks) => {
    if (!blocks.length) return
    const total = blocks.reduce((n, b) => n + b.height, 0)
    if (!room((total < 260 ? total : blocks[0].height) + 24) && started) { doc.setDrawColor(...LINE); doc.setLineWidth(0.7); doc.line(M, y, W - M, y) }
    started = true
    y += 16
    font(11.5, COPPER, true); doc.text(wrap(name, SIDE - 14), M, y + 9)
    blocks.forEach((b) => { room(b.height); b.draw(y); y += b.height })
    y += 5
  }
  const lines = (text, size = 10.5, colour = BODY) => { font(size, colour); return wrap(text, WIDE).map((t) => ({ height: size * 1.5, draw: (top) => { font(size, colour); doc.text(t, X, top + size) } })) }
  /** Cards or people side by side, `n` to a row. */
  const rows = (list, n, gap, make) => {
    const width = (WIDE - gap * (n - 1)) / n, out = []
    for (let i = 0; i < list.length; i += n) {
      const cells = list.slice(i, i + n).map((x, j) => make(x, width, i + j)), height = Math.max(...cells.map((c) => c.height))
      out.push({ height: height + gap, draw: (top) => cells.forEach((c, j) => c.draw(X + j * (width + gap), top, height)) })
    }
    return out
  }

  section(isNGO ? "Programmes and services" : "What we do", rows(p.offerings, 3, 10, (o, width, i) => {
    font(11, INK, true); const head = wrap(o.name, width - 20)
    font(9.5); const all = wrap(o.text, width - 20), text = all.slice(0, 7)
    if (all.length > 7) text[6] = `${text[6].slice(0, -3)}...`
    return {
      height: 24 + head.length * 14 + (o.text ? text.length * 12.5 + 4 : 0),
      draw: (left, top, tall) => {
        doc.setFillColor(...SOFT); doc.rect(left, top, width, tall, "F"); doc.setFillColor(...TOPS[i % TOPS.length]); doc.rect(left, top, width, 4, "F")
        font(11, INK, true); doc.text(head, left + 10, top + 21, { lineHeightFactor: 1.25 })
        if (o.text) { font(9.5, BODY); doc.text(text, left + 10, top + 23 + head.length * 14, { lineHeightFactor: 1.3 }) }
      },
    }
  }))
  section(isNGO ? "Who we serve" : "Who we work with", [...(p.clients.length ? lines(p.clients.join(", "), 11, INK) : []), ...(p.audience ? lines(p.audience) : [])])
  section("Leadership", rows(p.people, 2, 10, (x, width, i) => {
    font(9.5); const role = wrap(x.role, width - 48).slice(0, 3)
    return { height: Math.max(36, 16 + role.length * 12), draw: (left, top) => {
      doc.setFillColor(...TOPS[(i + 3) % TOPS.length]); doc.roundedRect(left, top, 34, 34, 7, 7, "F")
      font(11, [255, 255, 255], true); doc.text(plain(x.name).split(/\s+/).filter(Boolean).slice(0, 2).map((n) => n[0]).join("").toUpperCase(), left + 17, top + 21, { align: "center" })
      font(10.5, INK, true); doc.text(wrap(x.name, width - 48)[0] || "", left + 44, top + 12); font(9.5, BODY); doc.text(role, left + 44, top + 25, { lineHeightFactor: 1.25 })
    } }
  }))
  section("Compliance", [
    ...rows(p.compliance, 2, 8, (d, width) => ({ height: 27, draw: (left, top) => {
      doc.setFillColor(46, 125, 91); doc.circle(left + 7, top + 12, 7, "F"); doc.setDrawColor(255, 255, 255); doc.setLineWidth(1.5); doc.line(left + 4, top + 12.3, left + 6.2, top + 14.6); doc.line(left + 6.2, top + 14.6, left + 10.4, top + 9.4)
      font(10, INK, true); doc.text(wrap(d.label, width - 24)[0] || "", left + 22, top + 10); font(9, BODY); doc.text(d.text, left + 22, top + 22)
    } })),
    ...(p.accreditations.length ? lines(`Accreditations: ${p.accreditations.join(", ")}`) : []),
  ])
  section("Contact", [
    ...rows(p.contact, 2, 6, ([, v], width) => {
      font(10.5); const text = wrap(v, width)
      return { height: text.length * 14, draw: (left, top) => { font(10.5, INK); doc.text(text, left, top + 10, { lineHeightFactor: 1.33 }) } }
    }),
    ...(p.registeredName || p.registrationNumber ? lines([p.registeredName, p.registrationNumber && `Registration number ${p.registrationNumber}`].filter(Boolean).join(". "), 9.5, MUTED) : []),
  ])

  const n = doc.getNumberOfPages()
  for (let i = 1; i <= n; i++) { doc.setPage(i); font(8.5, MUTED); doc.text(`Made on BIG Marketplace, ${date}`, M, H - 26); doc.text(`Page ${i} of ${n}`, W - M, H - 26, { align: "right" }) }
  return doc
}

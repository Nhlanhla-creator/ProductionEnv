/* Makes the free Capital appeal templates (agreed 14 Dec 2026):
     public/templates/BIG-Business-Plan-Template.docx
     public/templates/BIG-Pitch-Deck-Template.pptx
   Run: node scripts/templates/make-capital-templates.js   (needs the "docx" and "pptxgenjs" packages)
   Edit the content here and re-run; don't edit the generated files by hand. */
const fs = require("fs")
const path = require("path")
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, ShadingType,
  AlignmentType, Footer, PageNumber, LevelFormat, BorderStyle, PageBreak,
} = require("docx")
const pptxgen = require("pptxgenjs")

const OUT = path.join(__dirname, "..", "..", "public", "templates")
fs.mkdirSync(OUT, { recursive: true })

const INK = "1C1C1C", MUTE = "6B6B6B", ACCENT = "754A2D", SOFT = "F6F5F2", LINE = "D3D2CE"
const NOTE = "Template from BIG Marketplace. A best-practice starting point, not financial or legal advice. Have your accountant or advisor check the final document before you send it to a funder."

/* ── Business plan (Word) ─────────────────────────────────────────────── */
const SECTIONS = [
  ["Executive summary", "Write this last, on one page. A funder should understand the whole plan from it.", [
    "What the business does and for whom, in two sentences.",
    "The problem you solve and why customers pay you to solve it.",
    "Where you are now: years trading, revenue, customers, team size.",
    "How much funding you need, what it is for and what it will achieve.",
    "Why this team will make it work.",
  ]],
  ["Company overview", "The facts a funder checks first. Keep them consistent with your CIPC and SARS records.", [
    "Registered name, trading name, registration number and date registered.",
    "Legal structure, financial year end and VAT status.",
    "Where you operate (provinces and countries) and your premises.",
    "Ownership: shareholders and percentages, and B-BBEE level.",
    "Mission and the stage the business is at (start-up, growth, scaling).",
  ]],
  ["Problem and opportunity", "Show the need is real and big enough to fund.", [
    "The problem your customers have, with evidence (quotes, data, lost revenue).",
    "What they do today instead, and why that falls short.",
    "Why now: a change in regulation, technology, demand or supply.",
  ]],
  ["Products and services", "Describe what you sell in plain words a non-expert follows.", [
    "Each main product or service: what it is, who buys it, the price.",
    "What makes it better or different for the customer.",
    "Licences, accreditations, certifications or intellectual property you hold.",
  ]],
  ["Market and customers", "Size the market you can realistically reach, not the whole industry.", [
    "Target customers: sector, size, location, who decides to buy.",
    "Market size: total market, the part you can serve, the share you aim for in 3 years. Name your sources.",
    "Your current key customers and the share of revenue each brings (concentration risk).",
  ]],
  ["Competition", "Every business has competition. Funders worry when a plan says it has none.", [
    "Your main competitors and alternatives, in a short comparison table.",
    "Where you win (price, quality, speed, location, relationships) and where you don't.",
    "What stops a competitor copying you.",
  ]],
  ["Marketing and sales", "How customers find you, and how a lead becomes revenue.", [
    "Channels: tenders, direct sales, referrals, online, partners.",
    "Your sales process and typical sales cycle.",
    "Pipeline: signed contracts, tenders submitted, deals in negotiation, with values.",
  ]],
  ["Operations", "Show you can deliver at the scale the funding allows.", [
    "How you deliver: premises, equipment, suppliers, subcontractors.",
    "Capacity today, and what changes with the funding.",
    "Quality, health and safety, and environmental controls.",
    "Systems you use: accounting software, CRM, operations tools.",
  ]],
  ["Management, ownership and governance", "Funders back people. Show the team has done this before.", [
    "Each key person: role, experience, track record. Put CVs in the appendix.",
    "Directors and any board or advisors.",
    "Gaps in the team and how you will fill them.",
    "Governance: how decisions are made, policies in place, how often the board meets.",
  ]],
  ["Financials", "Use the numbers in your management accounts and financial statements. Explain every big change.", [
    "Historical results: the last 2 to 3 years (use the table below).",
    "Projections for 3 years, monthly for the first year, with the key assumptions stated.",
    "Cash flow: when cash comes in and goes out, and the lowest point.",
    "Existing debt: lender, balance, repayment terms, security.",
  ]],
  ["Funding request and use of funds", "Be exact. A precise ask is more credible than a round number.", [
    "Amount and type of funding (loan, equity, grant, blended).",
    "Use of funds, line by line (use the table below).",
    "What the funding achieves: revenue, jobs, capacity, by when.",
    "How the funder is repaid or exits, and what security you can offer.",
  ]],
  ["Risks and how you manage them", "Naming risks shows you understand the business.", [
    "Key risks: customer concentration, contract loss, input costs, regulation, key people.",
    "For each: how likely, how serious and what you do about it.",
  ]],
]

const cellBorders = { top: { style: BorderStyle.SINGLE, size: 4, color: LINE }, bottom: { style: BorderStyle.SINGLE, size: 4, color: LINE }, left: { style: BorderStyle.SINGLE, size: 4, color: LINE }, right: { style: BorderStyle.SINGLE, size: 4, color: LINE } }
const W = 9026 // A4 text width in DXA with 1-inch margins
function table(head, rows, widths) {
  const cell = (text, w, header) => new TableCell({
    width: { size: w, type: WidthType.DXA }, borders: cellBorders,
    shading: header ? { type: ShadingType.CLEAR, color: "auto", fill: SOFT } : undefined,
    margins: { top: 80, bottom: 80, left: 100, right: 100 },
    children: [new Paragraph({ children: [new TextRun({ text, bold: !!header, size: 20, color: INK })] })],
  })
  return new Table({
    width: { size: W, type: WidthType.DXA }, columnWidths: widths,
    rows: [new TableRow({ tableHeader: true, children: head.map((h, i) => cell(h, widths[i], true)) }), ...rows.map((r) => new TableRow({ children: r.map((c, i) => cell(c, widths[i])) }))],
  })
}
const guidance = (text) => new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text, italics: true, color: MUTE, size: 21 })] })
const prompt = (text) => new Paragraph({ numbering: { reference: "prompts", level: 0 }, spacing: { after: 60 }, children: [new TextRun({ text, color: MUTE, size: 21 })] })
const write = () => new Paragraph({ spacing: { before: 120, after: 240 }, children: [new TextRun({ text: "[Write here]", color: ACCENT, size: 22 })] })

const body = []
body.push(
  new Paragraph({ spacing: { before: 2400, after: 200 }, children: [new TextRun({ text: "[Company name]", bold: true, size: 56, color: INK, font: "Arial" })] }),
  new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: "Business plan", size: 36, color: ACCENT, font: "Arial" })] }),
  new Paragraph({ spacing: { after: 600 }, children: [new TextRun({ text: "[Month and year]  |  Prepared for [funder or programme]", size: 22, color: MUTE })] }),
  new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: "Contact: [name, role, phone, email]", size: 22, color: INK })] }),
  new Paragraph({ spacing: { before: 1200 }, children: [new TextRun({ text: "Confidential. Please do not share without the company's permission.", size: 18, color: MUTE })] }),
  new Paragraph({ spacing: { before: 200 }, children: [new TextRun({ text: "How to use this template: the grey text explains what each section needs. Replace every [Write here] with your own words, then delete the grey guidance. Aim for 15 to 25 pages plus appendices.", size: 18, color: MUTE, italics: true })] }),
  new Paragraph({ children: [new PageBreak()] }),
)
SECTIONS.forEach(([title, lead, prompts], i) => {
  body.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: `${i + 1}. ${title}` })] }))
  body.push(guidance(lead))
  prompts.forEach((p) => body.push(prompt(p)))
  if (title === "Financials") {
    body.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: "Historical and projected results (R)" })] }))
    body.push(table(["", "Year -2", "Last year", "Year 1", "Year 2", "Year 3"], [
      ["Revenue", "", "", "", "", ""], ["Cost of sales", "", "", "", "", ""], ["Gross profit", "", "", "", "", ""],
      ["Operating expenses", "", "", "", "", ""], ["Operating profit (EBITDA)", "", "", "", "", ""], ["Net profit after tax", "", "", "", "", ""],
      ["Cash at year end", "", "", "", "", ""],
    ], [2526, 1300, 1300, 1300, 1300, 1300]))
    body.push(new Paragraph({ spacing: { before: 120 }, children: [new TextRun({ text: "Key assumptions behind the projections:", size: 21, color: MUTE, italics: true })] }))
  }
  if (title === "Funding request and use of funds") {
    body.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: "Use of funds" })] }))
    body.push(table(["Item", "Amount (R)", "Timing", "What it achieves"], [["", "", "", ""], ["", "", "", ""], ["", "", "", ""], ["Total", "", "", ""]], [2626, 1600, 1600, 3200]))
  }
  if (title === "Risks and how you manage them") {
    body.push(table(["Risk", "Likelihood", "Impact", "What we do about it"], [["", "", "", ""], ["", "", "", ""], ["", "", "", ""]], [2626, 1300, 1300, 3800]))
  }
  body.push(write())
})
body.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: "Appendices" })] }))
body.push(guidance("Attach what supports your claims. Funders often ask for these:"))
;["CIPC registration documents and share register", "Tax compliance status (TCS) PIN or tax clearance", "B-BBEE certificate or sworn affidavit", "Last 2 to 3 years of financial statements and recent management accounts", "Detailed financial projections (spreadsheet)", "CVs of directors and key managers", "Key contracts, letters of intent or purchase orders", "Licences, accreditations and certifications"].forEach((p) => body.push(prompt(p)))

const docFile = new Document({
  creator: "BIG Marketplace", title: "Business plan template",
  styles: {
    default: { document: { run: { font: "Arial", size: 22, color: INK } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: "Arial", size: 32, bold: true, color: INK }, paragraph: { spacing: { before: 360, after: 120 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: "Arial", size: 24, bold: true, color: ACCENT }, paragraph: { spacing: { before: 240, after: 100 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: { config: [{ reference: "prompts", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] }] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.LEFT, children: [new TextRun({ text: "[Company name]  |  Business plan  |  Page ", size: 16, color: MUTE }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: MUTE })] }), new Paragraph({ children: [new TextRun({ text: NOTE, size: 14, color: MUTE })] })] }) },
    children: body,
  }],
})

/* ── Pitch deck (PowerPoint) ──────────────────────────────────────────── */
const SLIDES = [
  ["[Company name]", "One line: what you do, for whom.", ["[Your name], [role]", "[Month and year]", "[email]  |  [phone]"]],
  ["The problem", "Who has the problem, how painful and how costly it is. Use one number that makes it real.", ["[Customer] struggles with [problem]", "It costs them [R or hours] every [period]", "Evidence: [quote, data or source]"]],
  ["Our solution", "What you do and why it works better than today's alternatives.", ["[Product or service] does [outcome]", "Customers get [benefit 1] and [benefit 2]", "A picture or short demo works best here"]],
  ["Why now", "The change that makes this the right moment.", ["[Regulation, technology, demand or supply change]", "[What it opens up for you]"]],
  ["Market", "The part of the market you can realistically reach, with sources.", ["Total market: R[ ]", "The part we can serve: R[ ]", "Our 3-year target: R[ ] ([ ]% share)"]],
  ["Traction", "Proof that customers want this. Lead with your strongest number.", ["Revenue: R[ ] last year, growing [ ]%", "[ ] customers, including [names, with permission]", "Contracts, tenders won or letters of intent"]],
  ["Business model", "How you make money and what each sale is worth.", ["Pricing: [how you charge]", "Gross margin: [ ]%", "Typical contract: R[ ] over [months]"]],
  ["Go to market", "How you win customers and grow.", ["Channels: [tenders, direct, partners]", "Sales cycle: [weeks]", "Pipeline: R[ ] in active deals"]],
  ["Competition", "Be honest. Show where you win.", ["[Competitor A]: [their strength], [where you beat them]", "[Competitor B]: ...", "Our edge: [price, quality, speed, relationships]"]],
  ["Team", "Why this team will make it work.", ["[Name], [role]: [relevant track record]", "[Name], [role]: ...", "Board or advisors: [names]"]],
  ["Financials", "3 years: history and projections. Keep the detail in the appendix.", ["Revenue: R[ ] → R[ ] → R[ ]", "Operating profit: R[ ] → R[ ] → R[ ]", "Break-even: [month and year]"]],
  ["The ask", "Exactly how much, what for, and what it achieves.", ["We are raising R[ ] as [loan, equity, grant]", "Use of funds: [ ]% equipment, [ ]% working capital, [ ]% people", "It will deliver: [revenue, jobs, capacity] by [date]"]],
]
const pres = new pptxgen()
pres.layout = "LAYOUT_16x9"
pres.author = "BIG Marketplace"
pres.title = "Pitch deck template"
SLIDES.forEach(([title, guide, points], i) => {
  const s = pres.addSlide()
  s.background = { color: i === 0 ? INK : "FFFFFF" }
  if (i === 0) {
    s.addText(title, { x: 0.6, y: 1.7, w: 8.8, h: 0.9, fontFace: "Arial", fontSize: 40, bold: true, color: "FFFFFF", isTextBox: true, margin: 0 })
    s.addText(guide, { x: 0.6, y: 2.6, w: 8.8, h: 0.5, fontFace: "Arial", fontSize: 18, color: "CFCBC4", isTextBox: true, margin: 0 })
    s.addText(points.map((p, k) => ({ text: p, options: { breakLine: k < points.length - 1 } })), { x: 0.6, y: 3.6, w: 8.8, h: 1.1, fontFace: "Arial", fontSize: 13, color: "CFCBC4", isTextBox: true, margin: 0, paraSpaceAfter: 4 })
    s.addShape(pres.shapes.RECTANGLE, { x: 0.6, y: 1.45, w: 0.8, h: 0.06, fill: { color: "9E6E3C" }, line: { color: "9E6E3C" } })
  } else {
    s.addShape(pres.shapes.RECTANGLE, { x: 0.6, y: 0.5, w: 0.6, h: 0.05, fill: { color: ACCENT }, line: { color: ACCENT } })
    s.addText(title, { x: 0.6, y: 0.65, w: 8.8, h: 0.7, fontFace: "Arial", fontSize: 30, bold: true, color: INK, isTextBox: true, margin: 0 })
    s.addText(guide, { x: 0.6, y: 1.35, w: 8.8, h: 0.5, fontFace: "Arial", fontSize: 13, italic: true, color: MUTE, isTextBox: true, margin: 0 })
    s.addText(points.map((p, k) => ({ text: p, options: { bullet: true, breakLine: k < points.length - 1 } })), { x: 0.6, y: 2.05, w: 8.8, h: 2.6, fontFace: "Arial", fontSize: 18, color: INK, isTextBox: true, margin: 0, paraSpaceAfter: 10, valign: "top" })
    s.addText(`${i + 1}`, { x: 9.0, y: 5.1, w: 0.4, h: 0.3, fontFace: "Arial", fontSize: 10, color: MUTE, align: "right", isTextBox: true, margin: 0 })
  }
  s.addNotes(`${guide} Replace the text in brackets, then delete the grey guidance line. ${NOTE}`)
})

;(async () => {
  fs.writeFileSync(path.join(OUT, "BIG-Business-Plan-Template.docx"), await Packer.toBuffer(docFile))
  await pres.writeFile({ fileName: path.join(OUT, "BIG-Pitch-Deck-Template.pptx") })
  console.log("Templates written to", OUT)
  console.log("Then run: zip -dq public/templates/BIG-Pitch-Deck-Template.pptx '*/' (folder entries break some cloud viewers)")
})()

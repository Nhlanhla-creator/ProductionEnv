import { scoreNgoDonorReadiness, NGO_GATE_DOCUMENT } from "../ngoScore"
import { NGO_GAP_ROUTES, NGO_SERVICE_TABS, ngoGaps } from "../ngoGapRoutes"
import { itemBySku, BUNDLES } from "../../MyGrowthTools/catalogue"

describe("Improve Your BIG Score for NGOs", () => {
  const empty = scoreNgoDonorReadiness({})

  test("every gap the donor-readiness score can raise has its own route", () => {
    const labels = empty.lenses.flatMap((l) => l.items.map((i) => i.label))
    expect(labels.filter((l) => !NGO_GAP_ROUTES[l])).toEqual([])
  })

  test("the gaps follow the score's order, NPO registration first", () => {
    const gaps = ngoGaps(empty)
    expect(gaps).toHaveLength(empty.nextSteps.length)
    expect(gaps[0].label).toBe(NGO_GATE_DOCUMENT)
    expect(gaps[0].route.diy[1]).toBe("https://www.npo.gov.za")
  })

  test("only services already in the catalogue, with real tiers, and no SME-only ones", () => {
    const skus = [
      ...Object.values(NGO_GAP_ROUTES).filter((r) => r.sku).map((r) => r.sku),
      ...NGO_SERVICE_TABS.flatMap((t) => t.groups.flatMap(([, s]) => s)),
    ]
    skus.forEach((sku) => expect(itemBySku[sku]).toBeDefined())
    Object.values(NGO_GAP_ROUTES).filter((r) => r.tier).forEach((r) => expect(itemBySku[r.sku].tiers.some((t) => t.tier === r.tier)).toBe(true))
    expect(skus.filter((s) => ["CMP-CIPC", "CMP-BEE", "CMP-OWN", "CMP-DIR"].includes(s))).toEqual([])
    NGO_SERVICE_TABS.flatMap((t) => t.bundles || []).forEach((id) => expect(BUNDLES.some((b) => b.id === id)).toBe(true))
  })

  test("a finished gap drops off the list", () => {
    const withSite = scoreNgoDonorReadiness({ contactDetails: { website: "https://example.org" } })
    expect(ngoGaps(withSite).some((g) => g.label === "Website")).toBe(false)
    expect(ngoGaps(empty).some((g) => g.label === "Website")).toBe(true)
  })
})

describe("NGO-only services (agreed 23 Dec 2026)", () => {
  const { ITEMS, nearBundles, priceCart } = require("../../MyGrowthTools/catalogue")
  const NGO_SKUS = ["NGO-NPO", "NGO-PBO", "NGO-DSD", "NGO-POL-FIN", "NGO-POL-SAFE", "NGO-ME"]

  test("agreed prices, excl. VAT", () => {
    const price = (sku, tier) => itemBySku[sku].tiers.find((t) => t.tier === tier).price
    expect([price("NGO-NPO", "Basic"), price("NGO-NPO", "Standard"), price("NGO-PBO", "Standard"), price("NGO-DSD", "Basic"), price("NGO-DSD", "Standard")]).toEqual([950, 1450, 2950, 950, 1750])
    expect([price("NGO-POL-FIN", "Standard"), price("NGO-POL-SAFE", "Standard"), price("NGO-ME", "Template"), price("NGO-ME", "Facilitated")]).toEqual([450, 600, 650, 3500])
  })

  test("SME pages never list them: they sit outside the SME toolkits and SME bundles", () => {
    NGO_SKUS.forEach((sku) => {
      expect(itemBySku[sku].ngoOnly).toBe(true)
      expect(["compliance", "legitimacy", "governance"]).not.toContain(itemBySku[sku].toolkit)
      expect(itemBySku[sku].sub).not.toBe("policy")
    })
    BUNDLES.filter((b) => !b.ngoOnly).forEach((b) => b.parts.forEach((p) => expect(NGO_SKUS).not.toContain(p.sku)))
    expect(ITEMS.filter((i) => i.sub === "policy")).toHaveLength(13)
  })

  test("SMEs get no NGO bundle hints; NGOs do", () => {
    const picks = { "GOV-POL-COI": "Standard", "GOV-POL-PRIV": "Standard" }
    expect(nearBundles(picks).some(({ b }) => b.ngoOnly)).toBe(false)
    expect(nearBundles(picks, { ngo: true }).some(({ b }) => b.id === "BND-NGO-POL")).toBe(true)
  })

  test("bundles apply at the agreed prices", () => {
    const reg = priceCart({ "NGO-NPO": "Standard", "NGO-PBO": "Standard" })
    expect(reg.lines.map((l) => l.id)).toEqual(["BND-NGO-REG"])
    expect([reg.subtotal, reg.savings]).toEqual([3950, 450])
    const pol = priceCart({ "GOV-POL-COI": "Standard", "NGO-POL-FIN": "Standard", "NGO-POL-SAFE": "Standard", "GOV-POL-PRIV": "Standard" })
    expect(pol.lines.map((l) => l.id)).toEqual(["BND-NGO-POL"])
    expect([pol.subtotal, pol.savings]).toEqual([1650, 300])
  })

  test("the NGO gaps offer them", () => {
    expect(NGO_GAP_ROUTES["NPO Registration Certificate"].sku).toBe("NGO-NPO")
    expect(NGO_GAP_ROUTES["SARS Section 18A Approval Letter"].sku).toBe("NGO-PBO")
    expect(NGO_GAP_ROUTES["Annual NPO Report to DSD"].sku).toBe("NGO-DSD")
    expect(NGO_GAP_ROUTES["Beneficiary Safeguarding & Protection Policy"].sku).toBe("NGO-POL-SAFE")
  })
})

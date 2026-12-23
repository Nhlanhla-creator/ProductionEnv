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

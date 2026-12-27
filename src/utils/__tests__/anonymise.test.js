import { anonymise, anonymousProfile, scrubLinkedRecord, roundMoney, roundHeadcount, FORMER_MEMBER } from "../anonymise"

const profile = {
  entityOverview: {
    registeredName: "Test Mining (Pty) Ltd",
    tradingName: "TM",
    registrationNumber: "2017/000000/07",
    economicSectors: ["Mining", "Manufacturing"],
    province: "Limpopo",
    entitySize: "Medium (R10M - R50M annual turnover)",
    operationStage: "Scaling",
    yearsInOperation: 9,
    businessDescription: "We mine things for clients across the region.",
    capacity: "High",
  },
  contactDetails: { email: "a@b.co.za", phone: "082 000 0000", website: "https://x.co.za", address: "1 Main Road" },
  ownershipManagement: {
    directors: [{ name: "Jane Doe", idNumber: "8001015009087", race: "Black", gender: "Female" }],
    blackOwnershipPercent: 51,
  },
  financialOverview: { annualRevenue: 23456789, employees: 37, bankName: "Bank" },
  legalCompliance: { bbbeeLevel: "Level 2", vatNumber: "4000000000", taxClearancePin: "ABC" },
  brandAssets: { companyLogo: "https://firebasestorage/x.png" },
  bigScore: { total: 62, pillars: { governance: 70, compliance: 55 } },
}

describe("anonymise", () => {
  const out = anonymousProfile(profile, { roles: ["SME"], at: "2027-01-23T00:00:00.000Z" })

  it("keeps market data", () => {
    expect(out.entityOverview.economicSectors).toEqual(["Mining", "Manufacturing"])
    expect(out.entityOverview.province).toBe("Limpopo")
    expect(out.entityOverview.operationStage).toBe("Scaling")
    expect(out.entityOverview.yearsInOperation).toBe(9)
    expect(out.legalCompliance.bbbeeLevel).toBe("Level 2")
    expect(out.ownershipManagement.blackOwnershipPercent).toBe(51)
    expect(out.bigScore).toEqual({ total: 62, pillars: { governance: 70, compliance: 55 } })
  })

  it("rounds exact figures", () => {
    expect(out.financialOverview.annualRevenue).toBe(20000000)
    expect(out.financialOverview.employees).toBe(35)
  })

  it("removes names, contacts, IDs, documents and free text", () => {
    const text = JSON.stringify(out)
    for (const s of ["Test Mining", "TM\"", "2017/000000/07", "a@b.co.za", "082 000 0000", "x.co.za", "Main Road", "Jane", "8001015009087", "Female", "Bank", "4000000000", "ABC", "firebasestorage", "We mine"]) {
      expect(text).not.toContain(s)
    }
    expect(out.contactDetails).toBeUndefined()
    expect(out.brandAssets).toBeUndefined()
  })

  it("marks the record and shows Former member", () => {
    expect(out.anonymised).toBe(true)
    expect(out.displayName).toBe(FORMER_MEMBER)
    expect(out.entityOverview.registeredName).toBe(FORMER_MEMBER)
    expect(out.formerRoles).toEqual(["SME"])
  })

  it("drops strings that look like a phone, email or link even under a market key", () => {
    expect(anonymise({ status: "call 082 123 4567" })).toEqual({})
    expect(anonymise({ category: "info@x.org" })).toEqual({})
  })
})

describe("rounding", () => {
  it("rounds money to one significant figure", () => {
    expect(roundMoney(3456789)).toBe(3000000)
    expect(roundMoney(750000)).toBe(800000)
    expect(roundMoney(0)).toBe(0)
    expect(roundMoney(-1234)).toBe(-1000)
  })
  it("rounds head counts to the nearest 5", () => {
    expect(roundHeadcount(37)).toBe(35)
    expect(roundHeadcount(3)).toBe(5)
  })
})

describe("scrubLinkedRecord", () => {
  it("replaces the removed member's name in another member's record, keeping the deal", () => {
    const deal = { smeId: "u1", smeName: "Test Mining", contactEmail: "a@b.co.za", funderName: "Fund A", amount: 1500000, status: "Funded" }
    expect(scrubLinkedRecord(deal, "applicant")).toEqual({ smeName: FORMER_MEMBER, contactEmail: null, formerMember: "applicant" })
  })
  it("leaves the other side's name alone", () => {
    const deal = { funderId: "u2", funderName: "Fund A", smeName: "Test Mining" }
    expect(scrubLinkedRecord(deal, "funder")).toEqual({ funderName: FORMER_MEMBER, formerMember: "funder" })
  })
  it("anonymises a copied profile inside the record", () => {
    const app = { smeId: "u1", smeProfile: { entityOverview: { registeredName: "X", province: "Gauteng" } } }
    const changes = scrubLinkedRecord(app, "applicant")
    expect(changes.smeProfile.entityOverview).toEqual({ province: "Gauteng", registeredName: FORMER_MEMBER })
  })
  it("returns null when nothing names them", () => {
    expect(scrubLinkedRecord({ amount: 5 }, "applicant")).toBeNull()
  })
})

describe("lists", () => {
  it("drops plain lists under keys that aren't market data", () => {
    expect(anonymise({ tags: ["Jane", "Joe"], sectors: ["Mining"] })).toEqual({ sectors: ["Mining"] })
  })
})

describe("tenders at day 30", () => {
  const { anonymousTender, bidFromFormerSupplier, bidToFormerCorporate } = require("../anonymise")
  const tender = {
    type: "tender", source_channel: "big_prism", issuer_id: "corp1", issuer_name: "Acme Mining", title: "Acme haul road repairs",
    tender_number: "ACME-2027-01", description_short: "Call Thabo on 082 555 1234", category_name: "Civil works", province: "Limpopo",
    estimated_value_max: 3456789, submission_email: "bids@acme.example", submission_url: "", source_url: "https://acme.example/pack",
    briefing_location: "Acme gate 2", status: "published", saved_by: "corp1", returnables: ["Tax Clearance Certificate"],
  }
  it("keeps what was bought, where and roughly for how much", () => {
    const out = anonymousTender(tender, { bids: 4, invites: 9, at: "2027-01-23" })
    expect(out).toMatchObject({ category_name: "Civil works", province: "Limpopo", estimated_value_max: 3000000, bid_count: 4, invite_count: 9, returnables: ["Tax Clearance Certificate"] })
    expect(out.status).toBe("removed")
    expect(out.issuer_name).toBe("Former member")
  })
  it("drops the name, number, title, description and contact details", () => {
    const text = JSON.stringify(anonymousTender(tender))
    for (const s of ["Acme", "ACME", "Thabo", "082", "bids@", "gate 2"]) expect(text).not.toContain(s)
    expect(anonymousTender(tender)).not.toHaveProperty("saved_by")
  })
  it("treats a missing value as none", () => {
    expect(anonymousTender({ ...tender, estimated_value_max: null }).estimated_value_max).toBeNull()
  })
  it("keeps a bid's price but not who sent it, and drops the corporate's name from bids sent to it", () => {
    expect(bidFromFormerSupplier()).toEqual({ bidderName: "Former member", message: "", documents: [], anonymised: true })
    expect(Object.keys(bidFromFormerSupplier())).not.toContain("price")
    expect(bidToFormerCorporate().issuerName).toBe("Former member")
  })
})

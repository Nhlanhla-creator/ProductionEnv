// Catalyst profiles: old sample entries are dropped, and saved codes show as words (28 Dec 2026).
import { withoutSamples, isSampleDocument, labelFor, plainWords } from "../CatalystUniversalProfile/profileCleanup"

const SAVED = {
  entityOverview: { registeredName: "Innovate SA Accelerator (Pty) Ltd", tradingName: "Ubuntu Catalyst Hub", companySize: "medium_enterprise" },
  contactDetails: { primaryName: "Nomsa", primarySurname: "Dlamini", businessEmail: "programs@innovatesa.org" },
  documentUpload: {
    identity_evidence: { fileName: "CIPC_Registration_Ubuntu_Catalyst.pdf", fileSize: "1.42 MB", status: "accepted" },
    tax_clearance: { taxPin: "9876543210", fileName: "SARS_Tax_Compliance_PIN_2026.pdf", status: "accepted" },
    bbbee_evidence: { fileName: "BBBEE_Sworn_Affidavit_EME_2026.pdf", status: "uploaded" },
    capability_statement: { fileName: "Ubuntu_Catalyst_Hub_Capability_Deck_2026.pdf", status: "uploaded" },
    authority_representation: { name: "Real letter.pdf", url: "https://storage/real.pdf" },
    accreditations: [],
  },
}

test("the old sample documents and contacts go; what the catalyst entered stays", () => {
  const out = withoutSamples(SAVED)
  expect(Object.keys(out.documentUpload).sort()).toEqual(["accreditations", "authority_representation"])
  expect(out.entityOverview).toEqual({ registeredName: "Innovate SA Accelerator (Pty) Ltd", tradingName: "", companySize: "medium_enterprise" })
  expect(out.contactDetails).toEqual({ primaryName: "", primarySurname: "", businessEmail: "programs@innovatesa.org" })
  expect(SAVED.documentUpload.identity_evidence).toBeTruthy() // the input is not changed
})

test("a real upload with a sample's file name is kept", () => {
  expect(isSampleDocument({ fileName: "SARS_Tax_Compliance_PIN_2026.pdf", url: "https://storage/x.pdf" })).toBe(false)
  expect(isSampleDocument({ fileName: "SARS_Tax_Compliance_PIN_2026.pdf" })).toBe(true)
  expect(isSampleDocument([{ fileName: "SARS_Tax_Compliance_PIN_2026.pdf" }])).toBe(false)
  expect(withoutSamples(null)).toBe(null)
})

test("codes show as words", () => {
  expect(labelFor("companySize", "medium_enterprise")).toBe("Medium enterprise")
  expect(labelFor("companySize", "11-50")).toBe("11–50 staff")
  expect(labelFor("programmeType", "sd")).toBe("Supplier Development")
  expect(labelFor("lifecycle", ["early_trading", "established"])).toEqual(["Early Trading", "Established"])
  expect(labelFor("programmeFormat", "fixed_cohort")).toBe("Fixed Cohort")
  expect(labelFor("participationCost", "free_sponsored")).toBe("Free / Fully Sponsored")
  expect(labelFor("legalEntityType", "pty_ltd")).toBe("Private company ((Pty) Ltd)")
  expect(labelFor("referralSource", "referral")).toBe("Referral / Word of mouth")
  expect(labelFor("applicationWindow", "tba")).toBe("Dates to be announced")
  expect(labelFor("geographicScope", "national")).toBe("National (all of South Africa)")
  expect(labelFor("sector", "logistics_supply_chain")).toBe("Logistics & Supply Chain")
  expect(labelFor("sector", "agriculture")).toBe("Agriculture, Forestry & Agribusiness")
  expect(labelFor("sector", "space_tourism")).toBe("Space tourism")
})

test("text a catalyst typed comes back unchanged", () => {
  expect(labelFor("primaryMandate", "Grow women-owned suppliers in Limpopo")).toBe("Grow women-owned suppliers in Limpopo")
  expect(labelFor("industrySector", "Banking, Finance & Insurance")).toBe("Banking, Finance & Insurance")
  expect(labelFor("companySize", "")).toBe("")
  expect(plainWords("prototype_pre_launch")).toBe("Prototype pre launch")
})

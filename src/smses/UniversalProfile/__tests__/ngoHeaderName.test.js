import { isNgoProfileData, organisationName } from "../ngoTaxonomy"

// Header name (NGO mode, 22 Dec 2026): NGOs are welcomed by their organisation's name.
test("header recognises an NGO from its saved profile and uses the organisation name", () => {
  const ngo = { entityOverview: { entityType: "NGO / Non-profit organisation", registeredName: "Thrive Community Trust (TEST)" } }
  expect(isNgoProfileData(ngo)).toBe(true)
  expect(organisationName(ngo)).toBe("Thrive Community Trust (TEST)")
  expect(isNgoProfileData({ formData: { entityOverview: { legalStructure: "Trust" } } })).toBe(true)
  expect(isNgoProfileData({ entityOverview: { entityType: "Private Company", legalStructure: "PTY" } })).toBe(false)
  expect(isNgoProfileData({})).toBe(false)
  expect(organisationName({ entityOverview: { tradingName: "Thrive", registeredName: "Thrive Trust" } })).toBe("Thrive")
})

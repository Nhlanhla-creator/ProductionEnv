/** @jest-environment node */
// Association round, 28 Dec 2026 (ASC-08, ASC-09): "Other" matches nobody, and people are shared without contact details.
const { associationName, peopleFor, personFor } = require("../../../backend/association/people")

const NAME = "Example Association"
const contact = { businessTel: "0820000000", businessEmail: "fund@member.example", physicalAddress: "1 Test Road", primaryContactName: "Zanele", primaryContactEmail: "z@member.example", name: "Thabo", surname: "Test", phone: "0831112222", province: "gauteng", linkedin: "in/thabo" }
const chose = (names = [NAME], yes = "yes") => ({ memberOfAssociation: yes, industryAssociations: names })
const investor = (x = {}, top = {}) => ({ formData: { contactDetails: contact, documentUpload: { id: "secret.pdf" }, generalInvestmentPreference: { investmentStage: ["seed"] }, fundManageOverview: { registeredName: "Test Fund", firmType: "Family Office", valueDeployed: "R9 000 000", briefDescription: "We fund farms.", taxNumber: "9999", ...chose(), ...x } }, ...top })
const catalyst = { catalystTypes: ["incubator"], formData: { contactDetails: contact, entityOverview: { tradingName: "Test Hub", industrySector: "Mining", ...chose() } } }
const advisor = (sharing) => ({ formData: { contactDetails: contact, declarationConsent: { dataSharingConsent: sharing }, personalProfessionalOverview: { professionalHeadline: "CFO", functionalExpertise: ["finance"], ...chose() } } })

function fakeDb(data) {
  const asked = []
  const snap = (id, d) => ({ id, exists: !!d, data: () => d })
  return { asked, collection: (c) => ({
    doc: (id) => ({ get: async () => snap(id, (data[c] || {})[id]) }),
    where: (...w) => { asked.push([c, ...w]); return { get: async () => ({ docs: Object.entries(data[c] || {}).map(([id, d]) => snap(id, d)) }) } },
  }) }
}
const own = (name, rest = { isAssociation: true }) => ({ entityOverview: { industryAssociation: name, industryAssociationOther: "Typed" }, ...rest })

test("an association's name comes from its own profile; Other and other roles name none", () => {
  expect(associationName(own(NAME))).toBe(NAME)
  expect(associationName(own("Other"))).toBe("")
  expect(associationName(own(NAME, {}))).toBe("")
  expect(associationName(undefined)).toBe("")
})

test("Other never matches anyone, and nothing is even looked up", async () => {
  const db = fakeDb({ universalProfiles: { a: own("Other") }, MyuniversalProfiles: { i: investor({ industryAssociations: ["Other"] }) } })
  expect(await peopleFor(db, "a", "investor")).toEqual({ name: "", people: [] })
  expect(db.asked).toEqual([])
})

test("no phone, email, address, contact person, amount or file is shared", () => {
  const all = [personFor("investor", NAME, "i", investor()), personFor("catalyst", NAME, "c", catalyst), personFor("advisor", NAME, "v", advisor(true))]
  expect(all[0]).toEqual({ id: "i", name: "Test Fund", type: "Family Office", focus: ["seed"], about: "We fund farms." })
  expect(all[1]).toMatchObject({ name: "Test Hub", type: ["incubator"], province: "gauteng" })
  expect(all[2]).toMatchObject({ name: "Thabo Test", type: "CFO", focus: ["finance"] })
  expect(JSON.stringify(all)).not.toMatch(/0820000000|0831112222|member\.example|Test Road|Zanele|9 000 000|secret|9999|linkedin|in\/thabo/)
})

test("only those who chose this association, aren't being deleted, and for advisors agreed to be shown", async () => {
  const db = fakeDb({ universalProfiles: { a: own(NAME) }, MyuniversalProfiles: {
    b: investor({ registeredName: "Beta" }), a2: investor({ registeredName: "Alpha" }), x: investor({ industryAssociations: ["Another"] }),
    n: investor({ memberOfAssociation: "no" }), d: investor({}, { deletionPending: true }), g: investor({}, { anonymised: true }),
  } })
  const { people } = await peopleFor(db, "a", "investor")
  expect(people.map((p) => p.name)).toEqual(["Alpha", "Beta"])
  expect(db.asked).toEqual([["MyuniversalProfiles", "formData.fundManageOverview.industryAssociations", "array-contains", NAME]])
  expect(personFor("advisor", NAME, "v", advisor(false))).toBeNull()
})

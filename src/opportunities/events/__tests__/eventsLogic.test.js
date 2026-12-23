jest.mock("../../../firebaseConfig", () => ({ auth: { currentUser: null }, db: {}, storage: {} }))

import { relevance, weeklyNote } from "../eventsLogic"

const facts = { offerWords: [], offer: [], province: "Gauteng" }
const education = { id: "e1", title: "Youth education summit", industries: ["Education"], province: "Gauteng", online_in_person: "in_person" }
const finance = { id: "e2", title: "Asset finance for contractors, explained", industries: ["Construction", "Finance"], province: "Gauteng", online_in_person: "in_person" }

describe("event picks (QA NGO-04)", () => {
  test("an NGO's focus areas count as its sector", () => {
    const withFocus = relevance(education, facts, undefined, ["Education", "Youth Development"])
    const without = relevance(education, facts, undefined, [])
    expect(withFocus.pct).toBeGreaterThan(without.pct)
    expect(relevance(finance, facts, undefined, ["Education", "Youth Development"]).pct).toBeLessThan(withFocus.pct)
  })

  test("no strong pick, no 'put … first' note", () => {
    expect(weeklyNote([], undefined)).toBe("")
  })
})

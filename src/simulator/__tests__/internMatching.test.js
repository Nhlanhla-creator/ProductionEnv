import { matchForHost, matchForIntern } from "../../Interns/internMatch"
import { APPLY_RULES } from "../../Interns/internModel"
import { EVERYDAY_INTERN, INTERNS, INTERNSHIPS, RIGHT_INTERN_PAIRS, UNRELATED_INTERNSHIPS } from "../cast"
import { checkInternMatching } from "../matching"

const pairs = checkInternMatching()
const right = pairs.filter((p) => p.right)
const wrong = pairs.filter((p) => !p.right)

test("the right intern and internship match strongly, whoever is looking", () => {
  expect(right).toHaveLength(RIGHT_INTERN_PAIRS.length)
  right.forEach((p) => {
    expect([p.name, p.intern >= 80, p.host >= 80]).toEqual([p.name, true, true])
  })
})

test("a role that doesn't fit stays below the level where an intern can apply", () => {
  wrong.forEach((p) => expect([p.name, p.intern < APPLY_RULES.minMatch]).toEqual([p.name, true]))
})

test("the Simulator page marks every pair as right", () => {
  expect(pairs.filter((p) => !p.ok)).toEqual([])
})

test("the intern and the host always see the same percentage", () => {
  pairs.forEach((p) => expect([p.name, p.host]).toEqual([p.name, p.intern]))
})

test("what only the intern can see doesn't change the percentage", () => {
  const { profile } = INTERNS[2]
  const keen = { formData: { ...profile.formData, skillsInterests: { ...profile.formData.skillsInterests, passionAreas: ["Web Developer"] } } }
  expect(matchForIntern(keen, INTERNSHIPS[1].request).score).toBe(matchForIntern(profile, INTERNSHIPS[1].request).score)
})

test("a perfect match is 100%, and its parts add up to it", () => {
  const { score, breakdown } = matchForHost(INTERNSHIPS[0].request, INTERNS[0].profile)
  expect(score).toBe(100)
  expect(Object.values(breakdown).reduce((sum, part) => sum + part.score, 0)).toBe(100)
  expect(Object.values(breakdown).map((part) => part.description).join(" ")).not.toMatch(/\byour?\b/i) // it speaks to the host
})

test("everyday skills and wide interests don't open unrelated internships, but a real fit still scores high", () => {
  UNRELATED_INTERNSHIPS.forEach((job) => expect([job.title, matchForIntern(EVERYDAY_INTERN.profile, job.request).score < APPLY_RULES.minMatch]).toEqual([job.title, true]))
  expect(matchForIntern(EVERYDAY_INTERN.profile, INTERNSHIPS[0].request).score).toBe(100)
})

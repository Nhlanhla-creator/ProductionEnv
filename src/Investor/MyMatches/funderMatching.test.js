import { calculateAdjustedBigScore } from "./funderMatching"

describe("calculateAdjustedBigScore", () => {
  test("normalizes the investor weighting shares to exactly 100%", () => {
    const result = calculateAdjustedBigScore(
      {
        scores: {
          bigScore: 70,
          compliance: 100,
          legitimacy: 80,
          fundability: 40,
        },
      },
      { compliance: 33.3, legitimacy: 33.3, fundability: 33.4 },
    )

    expect(result.score).toBe(73)
    expect(result.categories.reduce((total, category) => total + category.share, 0)).toBe(100)
  })

  test("keeps adjusted scores within the SME BIG Score 0–100 scale", () => {
    const result = calculateAdjustedBigScore(
      {
        scores: {
          bigScore: 120,
          compliance: -20,
          legitimacy: 120,
        },
      },
      { compliance: 50, legitimacy: 50 },
    )

    expect(result.base).toBe(100)
    expect(result.score).toBe(50)
  })
})

import { aggregate, band, changeSinceBaseline, companyScore, indicatorScore, selfAssessedScore } from "../healthScore";

describe("indicatorScore", () => {
  test("higher is better: 100 at target, 0 at the floor, linear between", () => {
    expect(indicatorScore({ value: 90, target: 85 })).toBe(100);
    expect(indicatorScore({ value: 85, target: 85 })).toBe(100);
    expect(indicatorScore({ value: 59.5, target: 85 })).toBe(0); // floor = 85 * 0.7
    expect(indicatorScore({ value: 72.25, target: 85 })).toBe(50);
  });
  test("lower is better", () => {
    expect(indicatorScore({ value: 4, target: 5, direction: "lower" })).toBe(100);
    expect(indicatorScore({ value: 6.5, target: 5, direction: "lower" })).toBe(0);
    expect(indicatorScore({ value: 5.75, target: 5, direction: "lower" })).toBe(50);
  });
  test("no data, no score", () => {
    expect(indicatorScore({ value: null, target: 5 })).toBeNull();
  });
});

describe("self assessment and bands", () => {
  test("maps 1-5 to 0-100", () => {
    expect(selfAssessedScore(1)).toBe(0);
    expect(selfAssessedScore(4)).toBe(75);
    expect(() => selfAssessedScore(6)).toThrow();
  });
  test("bands match the Growth Suite", () => {
    expect(band(76)).toBe("healthy");
    expect(band(71)).toBe("watch");
    expect(band(48)).toBe("risk");
    expect(band(null)).toBe("unscored");
  });
});

describe("aggregate and company score", () => {
  test("unscored children reduce coverage, not the score", () => {
    const r = aggregate([
      { score: 80, weight: 1, confidence: "live" },
      { score: 60, weight: 1, confidence: "self_assessed" },
      { score: null, weight: 2 },
    ]);
    expect(r.score).toBe(70);
    expect(r.coverage).toBe(0.5);
    expect(r.liveShare).toBe(0.5);
    expect(r.confidence).toBe("mixed");
  });
  test("strategic weights tilt the company score", () => {
    const cats = [
      { id: "equipment", score: 70, confidence: "live" },
      { id: "people", score: 48, confidence: "live" },
    ];
    expect(companyScore(cats).score).toBe(59);
    const weighted = companyScore(cats, { equipment: 3, people: 1 });
    expect(weighted.score).toBe(64.5);
    expect(weighted.band).toBe("watch");
    expect(weighted.scoredCount).toBe(2);
  });
  test("change since baseline, reported and like for like", () => {
    expect(changeSinceBaseline({ baselineScore: 71, currentScore: 74, currentLikeForLikeScore: 72 })).toEqual({ reported: 3, likeForLike: 1 });
  });
});

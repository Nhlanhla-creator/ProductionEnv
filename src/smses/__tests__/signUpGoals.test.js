import { goalsProblem, toggleGoal } from "../signUpGoals";

const none = { selected: [], primary: "" };

test("one goal is the main goal; adding another keeps it", () => {
  const one = toggleGoal(none, "a");
  expect(one).toEqual({ selected: ["a"], primary: "a" });
  expect(toggleGoal(one, "b")).toEqual({ selected: ["a", "b"], primary: "a" });
});

test("dropping the main goal asks again, unless only one goal is left", () => {
  expect(toggleGoal({ selected: ["a", "b", "c"], primary: "a" }, "a")).toEqual({ selected: ["b", "c"], primary: "" });
  expect(toggleGoal({ selected: ["a", "b"], primary: "a" }, "a")).toEqual({ selected: ["b"], primary: "b" });
  expect(toggleGoal({ selected: ["a"], primary: "a" }, "a")).toEqual(none);
});

test("Done says what is missing", () => {
  expect(goalsProblem(none)).toBe("Pick at least one goal");
  expect(goalsProblem({ selected: ["a", "b"], primary: "" })).toBe("Star your main goal");
  expect(goalsProblem({ selected: ["a"], primary: "a" })).toBe("");
});

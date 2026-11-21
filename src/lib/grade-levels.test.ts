import { describe, expect, it } from "vitest";
import { allGrades, gradeLabel, levelOf } from "./grade-levels";

describe("levelOf / gradeLabel", () => {
  it.each([
    [-1, "Preschool", "Nursery"],
    [0, "Preschool", "Kinder"],
    [6, "Elementary", "Grade 6"],
    [7, "Junior High School", "Grade 7"],
    [12, "Senior High School", "Grade 12"],
  ])("grade %i is %s", (grade, level, label) => {
    expect(levelOf(grade)).toBe(level);
    expect(gradeLabel(grade)).toBe(label);
  });

  it("has no level for grades outside -1..12", () => {
    expect(levelOf(13)).toBeUndefined();
  });

  it("lists every grade once, in order", () => {
    expect(allGrades).toEqual([-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });
});

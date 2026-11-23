import { describe, expect, it } from "vitest";
import { generalAverage, learningAreas, quartersOf, roundedAverage } from "./compute";

describe("roundedAverage", () => {
  it("rounds half up to a whole number", () => {
    expect(roundedAverage([84, 85])).toBe(85); // 84.5
    expect(roundedAverage([84, 84, 85])).toBe(84); // 84.33
    expect(roundedAverage([89, 90, 90, 90])).toBe(90); // 89.75
    expect(roundedAverage([74, 75])).toBe(75);
  });

  it("is null without values", () => {
    expect(roundedAverage([])).toBeNull();
  });
});

describe("quartersOf", () => {
  it("gives all four quarters, or the two of a semester", () => {
    expect(quartersOf(null)).toEqual([1, 2, 3, 4]);
    expect(quartersOf(1)).toEqual([1, 2]);
    expect(quartersOf(2)).toEqual([3, 4]);
  });
});

const subject = (id: string, extra: { parent_id?: string; semester?: number } = {}) => ({
  id,
  name: id,
  parent_id: extra.parent_id ?? null,
  semester: extra.semester ?? null,
  sort_order: 0,
});

const g = (subject_id: string, quarter: number, grade: number) => ({ subject_id, quarter, grade });

const area = (rows: ReturnType<typeof learningAreas>, id: string) => {
  const row = rows.find((r) => r.subject.id === id);
  if (!row) throw new Error(`no ${id}`);
  return row;
};

describe("learningAreas", () => {
  const subjects = [
    subject("math"),
    subject("mapeh"),
    subject("music", { parent_id: "mapeh" }),
    subject("pe", { parent_id: "mapeh" }),
  ];

  it("averages the quarters into a final grade with Passed/Failed", () => {
    const math = area(
      learningAreas(subjects, [
        g("math", 1, 80),
        g("math", 2, 81),
        g("math", 3, 82),
        g("math", 4, 82),
      ]),
      "math",
    );
    expect(math.quarterly).toEqual([80, 81, 82, 82]);
    expect(math.final).toBe(81); // 81.25
    expect(math.remarks).toBe("Passed");
  });

  it("leaves the final grade empty until every quarter is in", () => {
    const math = area(learningAreas(subjects, [g("math", 1, 70)]), "math");
    expect(math.quarterly).toEqual([70, null, null, null]);
    expect(math.final).toBeNull();
    expect(math.remarks).toBeNull();
  });

  it("computes MAPEH from its components, quarter by quarter", () => {
    const rows = learningAreas(subjects, [
      g("music", 1, 85),
      g("pe", 1, 90), // MAPEH Q1 = 87.5 -> 88
      g("music", 2, 80),
    ]);
    const mapeh = rows.find((r) => r.subject.id === "mapeh");
    expect(mapeh?.quarterly).toEqual([88, null, null, null]);
    expect(mapeh?.components.map((c) => c.quarterly[0])).toEqual([85, 90]);
  });

  it("marks a final grade below 75 as Failed", () => {
    const math = area(
      learningAreas(
        subjects,
        [1, 2, 3, 4].map((q) => g("math", q, 74)),
      ),
      "math",
    );
    expect(math.remarks).toBe("Failed");
  });

  it("uses only the semester's quarters for senior high subjects", () => {
    const [sem2] = learningAreas(
      [subject("physci", { semester: 2 })],
      [g("physci", 3, 88), g("physci", 4, 91)],
    );
    expect(sem2.quarterly).toEqual([null, null, 88, 91]);
    expect(sem2.final).toBe(90); // 89.5
  });
});

describe("generalAverage", () => {
  const subjects = [subject("a"), subject("b"), subject("s1", { semester: 1 })];

  it("averages the final grades once all are in", () => {
    const rows = learningAreas(subjects.slice(0, 2), [
      ...[1, 2, 3, 4].map((q) => g("a", q, 90)),
      ...[1, 2, 3, 4].map((q) => g("b", q, 85)),
    ]);
    expect(generalAverage(rows)).toBe(88); // 87.5
  });

  it("is empty while a final grade is missing", () => {
    const rows = learningAreas(
      subjects.slice(0, 2),
      [1, 2, 3, 4].map((q) => g("a", q, 90)),
    );
    expect(generalAverage(rows)).toBeNull();
  });

  it("can be limited to one semester", () => {
    const rows = learningAreas(subjects, [g("s1", 1, 80), g("s1", 2, 82)]);
    expect(generalAverage(rows, 1)).toBe(81);
  });
});

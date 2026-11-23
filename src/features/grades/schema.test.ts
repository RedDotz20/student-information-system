import { describe, expect, it } from "vitest";
import { coreValues, parseGradeCell, schoolYearMonths } from "./schema";

describe("parseGradeCell", () => {
  it("accepts whole numbers from 60 to 100 and empty to clear", () => {
    expect(parseGradeCell(" 85 ")).toEqual({ ok: true, grade: 85 });
    expect(parseGradeCell("100")).toEqual({ ok: true, grade: 100 });
    expect(parseGradeCell("")).toEqual({ ok: true, grade: null });
  });

  it("rejects decimals, out-of-range and non-numbers", () => {
    for (const bad of ["59", "101", "85.5", "abc", "-80"]) {
      expect(parseGradeCell(bad)).toEqual({ ok: false });
    }
  });
});

describe("schoolYearMonths", () => {
  it("runs June to May across the two calendar years", () => {
    const months = schoolYearMonths("2026-2027");
    expect(months).toHaveLength(12);
    expect(months[0]).toBe("2026-06-01");
    expect(months[6]).toBe("2026-12-01");
    expect(months[7]).toBe("2027-01-01");
    expect(months[11]).toBe("2027-05-01");
  });
});

describe("coreValues", () => {
  it("numbers the seven SF9 statements 1 to 7, matching the database check", () => {
    expect(coreValues.flatMap((v) => v.statements.map((s) => s.n))).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});

import { describe, expect, it } from "vitest";
import { summarizeEnrollment, summaryRows } from "./summary";

const section = (id: string, grade: number | null, program = "regular") => ({
  id,
  name: id,
  grade,
  program,
  room: null,
  adviser_name: null,
  schedule: null,
});

const enrollment = (
  grade: number,
  sex: string | null,
  extra: Partial<{
    status: string;
    student_type: string;
    strand: string | null;
    section_id: string | null;
    sned_section_id: string | null;
  }> = {},
) => ({
  grade,
  status: "enrolled",
  student_type: "old",
  strand: null,
  section_id: null,
  sned_section_id: null,
  student: { sex },
  ...extra,
});

describe("summarizeEnrollment", () => {
  const sections = [section("clare", 1), section("luke", 5), section("brigette", null, "sned")];

  const summary = summarizeEnrollment(
    [
      enrollment(1, "male", { section_id: "clare", sned_section_id: "brigette" }),
      enrollment(1, "female", { section_id: "clare", student_type: "new" }),
      enrollment(1, "female"),
      enrollment(12, "male", { strand: "stem", status: "for_confirmation" }),
      enrollment(12, "female", { strand: "stem" }),
      enrollment(12, "male", { strand: "abm", status: "cancelled" }),
    ],
    sections,
  );

  it("counts each active learner once, in their homeroom or as unassigned", () => {
    const g1 = summary.byGrade.find((g) => g.grade === 1);
    expect(g1?.sections[0]).toMatchObject({ id: "clare", male: 1, female: 1, total: 2 });
    expect(g1?.unassigned).toEqual({ male: 0, female: 1, total: 1 });
    expect(g1?.total).toEqual({ male: 1, female: 2, total: 3 });
  });

  it("shows SNED as a subset that does not add to the total", () => {
    expect(summary.byGrade.find((g) => g.grade === 1)?.sned.total).toBe(1);
    expect(summary.totals.total).toBe(5);
    expect(summary.sned).toBe(1);
  });

  it("lists empty regular sections and skips cancelled enrollments", () => {
    expect(summary.byGrade.find((g) => g.grade === 5)?.total.total).toBe(0);
    expect(summary.strands).toEqual([{ strand: "stem", male: 1, female: 1, total: 2 }]);
  });

  it("counts new students and those awaiting confirmation", () => {
    expect(summary.newStudents).toBe(1);
    expect(summary.forConfirmation).toBe(1);
    expect(summary.missingSex).toBe(0);
  });

  it("flattens into spreadsheet rows ending with the grand total", () => {
    const rows = summaryRows(
      summary,
      (g) => `G${g}`,
      (s) => s.toUpperCase(),
    );
    expect(rows.map((r) => [r.level, r.section, r.total])).toEqual([
      ["G1", "clare", 2],
      ["G1", "No section assigned", 1],
      ["G1", "of whom in SNED", 1],
      ["G5", "luke", 0],
      ["G12", "No section assigned", 2],
      [null, "SHS strand: STEM", 2],
      ["Total", null, 5],
    ]);
  });
});

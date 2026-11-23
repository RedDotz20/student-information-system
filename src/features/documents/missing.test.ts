import { describe, expect, it } from "vitest";
import { groupMissingByLearner } from "./missing";

const student = (id: string, last: string, grade: number) => ({
  id,
  last_name: last,
  first_name: "A",
  middle_name: null,
  enrollments: [{ grade, student_type: "new", section: { name: "Hope" } }],
});

describe("groupMissingByLearner", () => {
  it("lists each learner once, by grade then surname", () => {
    const b = student("b", "BRAVO", 1);
    const result = groupMissingByLearner([
      { type: "sf10", for_grade: 6, copy: null, notes: null, student: student("c", "CHARLIE", 7) },
      { type: "psa_birth_certificate", for_grade: null, copy: null, notes: null, student: b },
      { type: "sf9", for_grade: null, copy: "original", notes: "3rd quarter", student: b },
      { type: "sf9", for_grade: null, copy: null, notes: null, student: student("a", "ALPHA", 1) },
      { type: "sf9", for_grade: null, copy: null, notes: null, student: null },
    ]);
    expect(result.map((r) => [r.student.last_name, r.documents])).toEqual([
      ["ALPHA", ["SF9 (Report Card)"]],
      ["BRAVO", ["PSA Birth Certificate", "SF9 (Report Card) · Original (3rd quarter)"]],
      ["CHARLIE", ["SF10 (Permanent Record) · Grade 6"]],
    ]);
  });
});

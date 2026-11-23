import { describe, expect, it } from "vitest";
import { countBySex, listName, splitBySex } from "./class-list";

const learner = (last_name: string, first_name: string, sex: string | null) => ({
  student: { last_name, first_name, middle_name: null, sex },
});

describe("listName", () => {
  it("formats SURNAME, First, Middle and skips a missing middle name", () => {
    expect(listName({ last_name: "Dela Cruz", first_name: "Juan", middle_name: "Reyes" })).toBe(
      "DELA CRUZ, Juan, Reyes",
    );
    expect(listName({ last_name: "Abel", first_name: "Alwyn", middle_name: null })).toBe(
      "ABEL, Alwyn",
    );
  });
});

describe("splitBySex", () => {
  it("groups by sex and sorts by surname then first name, ignoring case", () => {
    const { male, female, unspecified } = splitBySex([
      learner("cruz", "Ben", "male"),
      learner("Abel", "Zed", "male"),
      learner("Abel", "Al", "male"),
      learner("Diaz", "Ana", "female"),
      learner("Lim", "Kay", null),
      { student: null },
    ]);
    expect(male.map((r) => `${r.student.last_name} ${r.student.first_name}`)).toEqual([
      "Abel Al",
      "Abel Zed",
      "cruz Ben",
    ]);
    expect(female).toHaveLength(1);
    expect(unspecified.map((r) => r.student.last_name)).toEqual(["Lim"]);
  });
});

describe("countBySex", () => {
  it("counts enrolled and for-confirmation learners only", () => {
    expect(
      countBySex([
        { status: "enrolled", student: { sex: "male" } },
        { status: "for_confirmation", student: { sex: "female" } },
        { status: "cancelled", student: { sex: "female" } },
        { status: "enrolled", student: { sex: null } },
      ]),
    ).toEqual({ male: 1, female: 1, total: 3 });
  });
});

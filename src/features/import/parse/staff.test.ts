import { describe, expect, it } from "vitest";
import type { Sheet } from "./sheets";
import { mergePersonnel, parsePersonnelSheet, possibleDuplicates } from "./staff";

// Synthetic people only.
const emailList: Sheet = {
  sheet: "EMAIL LIST OF TEACHERS ",
  data: [
    ["SOME SCHOOL"],
    ["TEACHERS"],
    [
      "NO",
      "SURNAME",
      "FIRST NAME",
      "MIDDLE NAME",
      "GMAIL",
      "MOBILE #",
      "HOME ADDRESS",
      "DATE OF BIRTH",
      "DATE OF EMPLOYMENT",
      "DESIGNATION / SUBJECT TAUGHT",
    ],
    [
      1,
      "REYES",
      "Ana",
      "Mendoza",
      "ana@example.test",
      "0917-000-0000",
      "Somewhere",
      "March 2, 1990",
      new Date(Date.UTC(2020, 5, 1)),
      "Grade 1 Teacher",
    ],
    ["PART TIME TEACHERS"],
    [1, "CRUZ", "Ben", null, "not-an-email", null, null, null, null, "SHS Teacher"],
    ["OFFICE PERSONNEL / MAINTENANCE"],
    [1, "SANTOS", "Cora", "L", null, null, null, null, null, "Cashier"],
    [2, "LOPEZ", "Dan", "M", null, null, null, null, null, "Guard"],
    ["ADMINISTRATORS / PRINCIPAL"],
    [1, "DIAZ", "Eva", "R", null, null, null, null, null, "Principal"],
    ["Prepared by: Someone"],
    [null, "Resigned Teacher/Personnel"],
    [null, "GARCIA", "Fe", "T", null, null, null, null, null, "Grade 2 Teacher"],
  ],
};

const memo: Sheet = {
  sheet: "MEMO SIGNATURE",
  data: [
    ["K.P./ELEM./JHS /SHS Teachers / Personnel / Maintenance"],
    ["NO", "SURNAME", "FIRST NAME", "MIDDLE NAME", "Signature", "Designation", "License Teacher"],
    [1, "REYES", "Ana", "Mendoza", null, "Grade 1 Teacher", "LPT"],
    [2, "NEW", "Gail", null, null, "Grade 3 Teacher", null],
  ],
};

const recognition: Sheet = {
  sheet: "REQUIREMENTS OF shs RECOGNITION",
  data: [
    ["PERSONNEL PROFILE"],
    [
      "ADMINISTRATIVE",
      null,
      null,
      null,
      "Degree/Major",
      "PRC",
      "Teaching Load /Load/Designation",
      "Average Working Days/Week",
      "Salary Range",
    ],
    ["NO", "SURNAME", "FIRST NAME", "MIDDLE NAME"],
    [1, "DIAZ", "Eva", "R", "MAEd", 1234567, "School Principal", 5],
    ["TEACHING"],
    [1, "REYES", "Ana", "Mendoza", "BEEd", null, "Grade 1 Adviser", 5],
  ],
};

describe("parsePersonnelSheet", () => {
  const people = parsePersonnelSheet(emailList, 2026);
  const find = (last: string) => people.find((p) => p.last_name === last);

  it("reads groups, contact details and dates", () => {
    expect(find("REYES")).toMatchObject({
      category: "teaching",
      email: "ana@example.test",
      mobile: "0917-000-0000",
      date_of_birth: "1990-03-02",
      date_hired: "2020-06-01",
      designation: "Grade 1 Teacher",
      employment_status: "active",
    });
    expect(find("CRUZ")).toMatchObject({ category: "part_time", email: null });
    expect(find("SANTOS")?.category).toBe("office");
    expect(find("LOPEZ")?.category).toBe("maintenance");
    expect(find("DIAZ")?.category).toBe("administrative");
    expect(find("GARCIA")).toMatchObject({ category: "teaching", employment_status: "resigned" });
    expect(people).toHaveLength(6);
  });

  it("does not take the memo title as a group heading", () => {
    expect(
      parsePersonnelSheet(memo, 2026).map((p) => [p.last_name, p.category, p.is_licensed]),
    ).toEqual([
      ["REYES", "teaching", true],
      ["NEW", "teaching", false],
    ]);
  });

  it("reads a header split over two rows", () => {
    expect(parsePersonnelSheet(recognition, 2026)[0]).toMatchObject({
      last_name: "DIAZ",
      category: "administrative",
      degree: "MAEd",
      prc_license_no: "1234567",
      designation: "School Principal",
      teaching_load: "School Principal",
      average_working_days: "5",
    });
  });
});

describe("mergePersonnel", () => {
  it("merges the same person across sheets, keeping the first value for each field", () => {
    const merged = mergePersonnel([
      parsePersonnelSheet(emailList, 2026),
      parsePersonnelSheet(memo, 2026),
      parsePersonnelSheet(recognition, 2026),
    ]);
    expect(merged).toHaveLength(7);
    expect(merged.find((p) => p.last_name === "REYES")).toMatchObject({
      designation: "Grade 1 Teacher",
      degree: "BEEd",
      teaching_load: "Grade 1 Adviser",
      is_licensed: true,
      email: "ana@example.test",
    });
  });
});

describe("possibleDuplicates", () => {
  const person = (first_name: string, middle_name: string | null) => ({
    ...parsePersonnelSheet(memo, 2026)[0],
    first_name,
    middle_name,
  });

  it("flags the same surname on different sheets with a shared middle name or first name", () => {
    const pairs = possibleDuplicates([
      [person("Ana", "Mendoza"), person("Bea", "Mendoza")],
      [person("Anna", "Mendoza"), person("Ana Liza", null), person("Carl", "Cruz")],
    ]);
    expect(pairs.map(([a, b]) => [a.first_name, b.first_name])).toEqual([
      ["Ana", "Anna"],
      ["Ana", "Ana Liza"],
      ["Bea", "Anna"],
    ]);
  });
});

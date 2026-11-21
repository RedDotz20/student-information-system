import { describe, expect, it } from "vitest";
import {
  ageFrom,
  documentsToSubmit,
  gradeLabel,
  levelOf,
  type StudentFormValues,
  studentFormSchema,
} from "./schema";

describe("ageFrom", () => {
  const dob = "2012-03-14";

  it("counts the birthday itself as a completed year", () => {
    expect(ageFrom(dob, new Date(2026, 2, 14))).toBe(14);
  });

  it("does not count the year before the birthday", () => {
    expect(ageFrom(dob, new Date(2026, 2, 13))).toBe(13);
  });

  it("handles a later month", () => {
    expect(ageFrom(dob, new Date(2026, 10, 1))).toBe(14);
  });
});

describe("levelOf / gradeLabel", () => {
  it.each([
    [0, "Kindergarten", "Kinder"],
    [6, "Elementary", "Grade 6"],
    [7, "Junior High School", "Grade 7"],
    [12, "Senior High School", "Grade 12"],
  ])("grade %i is %s", (grade, level, label) => {
    expect(levelOf(grade)).toBe(level);
    expect(gradeLabel(grade)).toBe(label);
  });
});

describe("documentsToSubmit", () => {
  it("lists every document not yet submitted", () => {
    expect(documentsToSubmit(["form_138", "id_photo"])).toEqual([
      "psa_birth_certificate",
      "form_137",
      "good_moral",
    ]);
  });

  it("is empty when everything is submitted", () => {
    expect(
      documentsToSubmit([
        "psa_birth_certificate",
        "form_138",
        "form_137",
        "good_moral",
        "id_photo",
      ]),
    ).toEqual([]);
  });
});

describe("studentFormSchema", () => {
  const valid: StudentFormValues = {
    registration_number: "2025-0001",
    lrn: "",
    last_name: "Santos",
    first_name: "Maria",
    middle_name: "",
    grade: 0,
    section: "",
    date_of_birth: "2020-01-30",
    contact_number: "",
    address: "",
    father_name: "",
    father_occupation: "",
    mother_name: "",
    mother_occupation: "",
    is_new: true,
    previous_school: "",
    submitted_documents: [],
    remarks: "",
  };

  it("accepts a minimal Kinder student", () => {
    expect(studentFormSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ["LRN with 11 digits", { lrn: "12345678901" }],
    ["grade above 12", { grade: 13 }],
    ["missing date of birth", { date_of_birth: "" }],
    ["unknown document", { submitted_documents: ["passport"] }],
    ["letters in contact number", { contact_number: "call me" }],
  ])("rejects %s", (_, override) => {
    expect(studentFormSchema.safeParse({ ...valid, ...override }).success).toBe(false);
  });

  it("accepts a 12-digit LRN", () => {
    expect(studentFormSchema.safeParse({ ...valid, lrn: "123456789012" }).success).toBe(true);
  });
});

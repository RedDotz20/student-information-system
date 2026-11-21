import { describe, expect, it } from "vitest";
import { ageFrom, documentsToSubmit, type StudentFormValues, studentFormSchema } from "./schema";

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
    lrn: "",
    last_name: "Santos",
    first_name: "Maria",
    middle_name: "",
    sex: "female",
    date_of_birth: "2020-01-30",
    contact_number: "",
    address: "",
    father_name: "",
    father_occupation: "",
    mother_name: "",
    mother_occupation: "",
    previous_school: "",
    submitted_documents: [],
    remarks: "",
  };

  it("accepts a minimal student", () => {
    expect(studentFormSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ["LRN with 11 digits", { lrn: "12345678901" }],
    ["missing sex", { sex: "" }],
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

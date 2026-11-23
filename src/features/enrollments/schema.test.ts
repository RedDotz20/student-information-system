import { describe, expect, it } from "vitest";
import { type EnrollmentFormValues, enrollmentFormSchema } from "./schema";

const valid: EnrollmentFormValues = {
  grade: 7,
  section_id: "",
  sned_section_id: "",
  strand: "",
  registration_number: "036-2026",
  student_type: "new",
  status: "enrolled",
  enrolled_on: "2026-06-15",
  cancelled_on: "",
  remarks: "",
  subsidy: "",
  subsidy_status: "",
  subsidy_origin: "",
  subsidy_application_submitted: false,
  subsidy_encoded: false,
  lis_status: "",
  lis_remarks: "",
};

describe("enrollmentFormSchema", () => {
  it("accepts a minimal enrollment", () => {
    expect(enrollmentFormSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ["Nursery", { grade: -1 }],
    ["a blank registration number", { registration_number: "" }],
    ["a 4-digit registration number", { registration_number: "1234-2026" }],
    ["a grade 12 strand", { grade: 12, strand: "stem" }],
    ["a cancellation with a date", { status: "cancelled", cancelled_on: "2026-07-08" }],
    ["an ESC grantee in grade 7", { subsidy: "esc", subsidy_status: "grantee" }],
    ["a voucher in grade 11", { grade: 11, subsidy: "shs_vp", subsidy_status: "qvr" }],
  ])("accepts %s", (_, override) => {
    expect(enrollmentFormSchema.safeParse({ ...valid, ...override }).success).toBe(true);
  });

  it.each([
    ["no grade", { grade: Number.NaN }, "grade"],
    ["grade 13", { grade: 13 }, "grade"],
    ["the old YYYY-NNNN number", { registration_number: "2026-0001" }, "registration_number"],
    ["a strand below grade 11", { strand: "abm" }, "strand"],
    ["a cancellation without a date", { status: "cancelled" }, "cancelled_on"],
    ["ESC in grade 3", { grade: 3, subsidy: "esc", subsidy_status: "grantee" }, "subsidy"],
    [
      "a voucher in grade 10",
      { grade: 10, subsidy: "shs_vp", subsidy_status: "grantee" },
      "subsidy",
    ],
    ["a subsidy without a status", { subsidy: "esc" }, "subsidy_status"],
  ])("rejects %s", (_, override, path) => {
    const result = enrollmentFormSchema.safeParse({ ...valid, ...override });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual([path]);
  });
});

import { z } from "zod";
import { isSeniorHigh, type Strand, strands } from "@/lib/grade-levels";

/** Keep in sync with the enrollments.status check. */
export const enrollmentStatuses = {
  for_confirmation: "For confirmation",
  enrolled: "Enrolled",
  cancelled: "Cancelled",
  transferred_out: "Transferred out",
  dropped: "Dropped",
  completed: "Completed",
} as const;
export type EnrollmentStatus = keyof typeof enrollmentStatuses;

/** Keep in sync with the enrollments.student_type check. */
export const studentTypes = { new: "New", old: "Old", transferee: "Transferee" } as const;
export type StudentType = keyof typeof studentTypes;

/** Keep in sync with the enrollments subsidy checks. */
export const subsidies = { esc: "ESC", shs_vp: "SHS Voucher (VMS)" } as const;
export const subsidyStatuses = {
  grantee: "Grantee",
  applicant: "Applicant",
  for_verification: "For verification",
  qvr: "QVR",
  not_qualified: "Not qualified",
} as const;
export const subsidyOrigins = {
  private: "From private school",
  public: "From public school",
} as const;
export const lisStatuses = {
  enrolled: "Enrolled in LIS",
  not_enrolled: "Not yet enrolled in LIS",
  issue: "LIS issue",
} as const;

/** The grades each subsidy covers: ESC for Grades 7-10, the SHS voucher for 11-12. */
export const subsidyFitsGrade = (subsidy: keyof typeof subsidies, grade: number) =>
  subsidy === "esc" ? grade >= 7 && grade <= 10 : grade >= 11 && grade <= 12;

const keys = <T extends object>(o: T) =>
  Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

const optionalDate = z.union([z.iso.date({ error: "Enter a valid date" }), z.literal("")]);
const optionalId = z.union([z.uuid(), z.literal("")]);

export const enrollmentFormSchema = z
  .object({
    grade: z.number({ error: "Select a grade" }).int().min(-1).max(12),
    section_id: optionalId,
    sned_section_id: optionalId,
    strand: z.union([z.enum(keys(strands)), z.literal("")]),
    // The registrar's numbering, e.g. 036-2026 (number-school year).
    registration_number: z.union([
      z
        .string()
        .trim()
        .regex(/^\d{3,4}-20\d{2}$/, "Use the format 036-2026"),
      z.literal(""),
    ]),
    student_type: z.enum(keys(studentTypes)),
    status: z.enum(keys(enrollmentStatuses)),
    enrolled_on: z.iso.date({ error: "Enter a valid date" }),
    cancelled_on: optionalDate,
    remarks: z.string().trim().max(1000, "Keep it under 1000 characters"),
    subsidy: z.union([z.enum(keys(subsidies)), z.literal("")]),
    subsidy_status: z.union([z.enum(keys(subsidyStatuses)), z.literal("")]),
    subsidy_origin: z.union([z.enum(keys(subsidyOrigins)), z.literal("")]),
    subsidy_application_submitted: z.boolean(),
    subsidy_encoded: z.boolean(),
    lis_status: z.union([z.enum(keys(lisStatuses)), z.literal("")]),
    lis_remarks: z.string().trim().max(500, "Keep it under 500 characters"),
  })
  .refine((v) => v.status !== "cancelled" || v.cancelled_on !== "", {
    path: ["cancelled_on"],
    message: "Enter the date the enrollment was cancelled",
  })
  .refine((v) => v.strand === "" || isSeniorHigh(v.grade), {
    path: ["strand"],
    message: "Only Grades 11-12 have a strand",
  })
  .refine((v) => v.subsidy === "" || subsidyFitsGrade(v.subsidy, v.grade), {
    path: ["subsidy"],
    message: "ESC is for Grades 7-10 and the SHS voucher for Grades 11-12",
  })
  .refine((v) => (v.subsidy === "") === (v.subsidy_status === ""), {
    path: ["subsidy_status"],
    message: "Choose a status for the subsidy",
  });

export type EnrollmentFormValues = z.infer<typeof enrollmentFormSchema>;

export const isStrand = (value: string | null): value is Strand => !!value && value in strands;

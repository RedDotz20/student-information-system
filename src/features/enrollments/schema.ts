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
  })
  .refine((v) => v.status !== "cancelled" || v.cancelled_on !== "", {
    path: ["cancelled_on"],
    message: "Enter the date the enrollment was cancelled",
  })
  .refine((v) => v.strand === "" || isSeniorHigh(v.grade), {
    path: ["strand"],
    message: "Only Grades 11-12 have a strand",
  });

export type EnrollmentFormValues = z.infer<typeof enrollmentFormSchema>;

export const isStrand = (value: string | null): value is Strand => !!value && value in strands;

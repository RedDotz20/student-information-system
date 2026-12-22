import { z } from "zod";

export const enrollmentStatuses = ["enrolled", "dropped", "completed"] as const;
export type EnrollmentStatus = (typeof enrollmentStatuses)[number];

export const enrollmentFormSchema = z
  .object({
    student_id: z.uuid("Select a student"),
    course_id: z.uuid("Select a course"),
    term: z.string().trim().min(1, "Term is required"),
    status: z.enum(enrollmentStatuses),
    grade: z.number().nullish(),
  })
  // Other statuses drop the grade when saved, so whatever is left in the disabled input is fine.
  .refine((v) => v.status !== "completed" || v.grade == null || (v.grade >= 0 && v.grade <= 100), {
    message: "Grade must be 0–100",
    path: ["grade"],
  });

export type EnrollmentFormValues = z.infer<typeof enrollmentFormSchema>;

import { z } from "zod";

export const enrollmentStatuses = ["enrolled", "dropped", "completed"] as const;
export type EnrollmentStatus = (typeof enrollmentStatuses)[number];

export const enrollmentFormSchema = z
  .object({
    student_id: z.uuid("Select a student"),
    course_id: z.uuid("Select a course"),
    term: z.string().trim().min(1, "Term is required"),
    status: z.enum(enrollmentStatuses),
    grade: z.number().min(0, "Grade must be 0–100").max(100, "Grade must be 0–100").nullish(),
  })
  .refine((v) => v.status === "completed" || v.grade == null, {
    message: "Only completed enrollments can have a grade",
    path: ["grade"],
  });

export type EnrollmentFormValues = z.infer<typeof enrollmentFormSchema>;

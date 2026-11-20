import { z } from "zod";

export const courseFormSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2,6}\d{2,4}[A-Z]?$/, "Use a code like CS101 or MATH201"),
  title: z.string().trim().min(1, "Title is required"),
  description: z.string().trim().max(1000, "Keep it under 1000 characters"),
  units: z
    .number({ error: "Units are required" })
    .int()
    .min(1, "Units must be 1–10")
    .max(10, "Units must be 1–10"),
});

export type CourseFormValues = z.infer<typeof courseFormSchema>;

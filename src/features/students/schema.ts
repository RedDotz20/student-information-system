import { z } from "zod";

export const studentFormSchema = z.object({
  student_number: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{4}$/, "Use the format YYYY-NNNN (e.g. 2025-0001)"),
  first_name: z.string().trim().min(1, "First name is required"),
  last_name: z.string().trim().min(1, "Last name is required"),
  email: z.email("Enter a valid email"),
  date_of_birth: z.union([z.iso.date("Enter a valid date"), z.literal("")]),
  program: z.string().trim().min(1, "Program is required"),
  year_level: z
    .number({ error: "Year level is required" })
    .int()
    .min(1, "Year level must be 1–6")
    .max(6, "Year level must be 1–6"),
});

export type StudentFormValues = z.infer<typeof studentFormSchema>;

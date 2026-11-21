import { z } from "zod";

export const programs = { regular: "Regular", sned: "SNED" } as const;
export type Program = keyof typeof programs;

const optionalText = z.string().trim().max(120, "Keep it under 120 characters");

export const sectionFormSchema = z
  .object({
    name: z.string().trim().min(1, "Section name is required").max(80),
    program: z.enum(["regular", "sned"]),
    grade: z.number().int().min(-1).max(12).nullable(),
    room: optionalText,
    adviser_id: z.union([z.uuid(), z.literal("")]),
    adviser_name: optionalText,
    schedule: optionalText,
  })
  .refine((v) => v.program === "sned" || v.grade !== null, {
    path: ["grade"],
    message: "Select a grade",
  });

export type SectionFormValues = z.infer<typeof sectionFormSchema>;

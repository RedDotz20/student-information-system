import { z } from "zod";

const optionalDate = z.union([z.iso.date({ error: "Enter a valid date" }), z.literal("")]);

export const schoolYearFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{4}$/, "Use the format 2026-2027")
      .refine((name) => {
        const [start, end] = name.split("-").map(Number);
        return end === start + 1;
      }, "The second year must follow the first, e.g. 2026-2027"),
    start_date: optionalDate,
    end_date: optionalDate,
  })
  .refine((v) => !v.start_date || !v.end_date || v.end_date > v.start_date, {
    path: ["end_date"],
    message: "End date must be after the start date",
  });

export type SchoolYearFormValues = z.infer<typeof schoolYearFormSchema>;

/** The school year that follows `name`, e.g. 2026-2027 → 2027-2028. */
export function nextSchoolYearName(name: string): string {
  const end = Number(name.split("-")[1]);
  return `${end}-${end + 1}`;
}

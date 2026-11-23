import { z } from "zod";

export const sexes = { male: "Male", female: "Female" } as const;

export type Sex = keyof typeof sexes;

/** Whole years between a YYYY-MM-DD birth date and `today` (local calendar date). */
export function ageFrom(dateOfBirth: string, today: Date) {
  const [year, month, day] = dateOfBirth.split("-").map(Number);
  const hadBirthday =
    today.getMonth() + 1 > month || (today.getMonth() + 1 === month && today.getDate() >= day);
  return today.getFullYear() - year - (hadBirthday ? 0 : 1);
}

const optionalText = z.string().trim().max(200, "Keep it under 200 characters");

export const studentFormSchema = z.object({
  lrn: z.union([
    z
      .string()
      .trim()
      .regex(/^\d{12}$/, "LRN must be exactly 12 digits"),
    z.literal(""),
  ]),
  last_name: z.string().trim().min(1, "Surname is required"),
  first_name: z.string().trim().min(1, "First name is required"),
  middle_name: optionalText,
  sex: z.enum(["male", "female"], { error: "Select male or female" }),
  date_of_birth: z.iso.date("Enter a valid date"),
  contact_number: z.union([
    z
      .string()
      .trim()
      .regex(/^[0-9+()\-\s]{7,20}$/, "Enter a valid phone number"),
    z.literal(""),
  ]),
  address: optionalText,
  father_name: optionalText,
  father_occupation: optionalText,
  mother_name: optionalText,
  mother_occupation: optionalText,
  previous_school: optionalText,
  remarks: z.string().trim().max(1000, "Keep it under 1000 characters"),
});

export type StudentFormValues = z.infer<typeof studentFormSchema>;

import { z } from "zod";

/** Keep in sync with the submitted_documents CHECK in the students migration. */
export const studentDocuments = {
  psa_birth_certificate: "PSA Birth Certificate",
  form_138: "Form 138 (Report Card)",
  form_137: "Form 137 (SF10)",
  good_moral: "Good Moral Certificate",
  id_photo: "2x2 ID Photo",
} as const;

export type StudentDocument = keyof typeof studentDocuments;

const documentKeys = Object.keys(studentDocuments) as [StudentDocument, ...StudentDocument[]];

/** Grades grouped by level; mirrors the generated `level` column. Grade 0 = Kinder. */
export const gradesByLevel = {
  Kindergarten: [0],
  Elementary: [1, 2, 3, 4, 5, 6],
  "Junior High School": [7, 8, 9, 10],
  "Senior High School": [11, 12],
} as const;

export function levelOf(grade: number) {
  return Object.entries(gradesByLevel).find(([, grades]) =>
    (grades as readonly number[]).includes(grade),
  )?.[0];
}

export function gradeLabel(grade: number) {
  return grade === 0 ? "Kinder" : `Grade ${grade}`;
}

/** Documents still missing; every listed document is required. */
export function documentsToSubmit(submitted: readonly string[]) {
  return documentKeys.filter((doc) => !submitted.includes(doc));
}

/** Whole years between a YYYY-MM-DD birth date and `today` (local calendar date). */
export function ageFrom(dateOfBirth: string, today: Date) {
  const [year, month, day] = dateOfBirth.split("-").map(Number);
  const hadBirthday =
    today.getMonth() + 1 > month || (today.getMonth() + 1 === month && today.getDate() >= day);
  return today.getFullYear() - year - (hadBirthday ? 0 : 1);
}

const optionalText = z.string().trim().max(200, "Keep it under 200 characters");

export const studentFormSchema = z.object({
  registration_number: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{4}$/, "Use the format YYYY-NNNN (e.g. 2025-0001)"),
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
  grade: z
    .number({ error: "Grade is required" })
    .int()
    .min(0, "Select a grade")
    .max(12, "Select a grade"),
  section: optionalText,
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
  is_new: z.boolean(),
  previous_school: optionalText,
  submitted_documents: z.array(z.enum(documentKeys)),
  remarks: z.string().trim().max(1000, "Keep it under 1000 characters"),
});

export type StudentFormValues = z.infer<typeof studentFormSchema>;

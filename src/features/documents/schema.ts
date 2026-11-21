import { z } from "zod";
import { gradeLabel } from "@/lib/grade-levels";

/** Keep in sync with the student_documents.type CHECK. */
export const documentTypes = {
  psa_birth_certificate: "PSA Birth Certificate",
  sf9: "SF9 (Report Card)",
  sf10: "SF10 (Permanent Record)",
  good_moral: "Good Moral Certificate",
  developmental_assessment: "Developmental Assessment",
  behavioral_report: "Behavioral Report",
  diploma: "Diploma",
  id_photo: "2x2 ID Photo",
} as const;
export type DocumentType = keyof typeof documentTypes;

export const documentStatuses = { submitted: "Submitted", missing: "To submit" } as const;
export const documentCopies = { original: "Original", photocopy: "Photocopy" } as const;

export const allowedFileTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
export const maxFileBytes = 10 * 1024 * 1024;

const keys = <T extends Record<string, string>>(o: T) =>
  Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export const documentFormSchema = z
  .object({
    type: z.enum(keys(documentTypes), "Choose a document"),
    status: z.enum(keys(documentStatuses)),
    copy: z.enum(keys(documentCopies)).nullable(),
    for_grade: z.number().int().min(-1).max(12).nullable(),
    received_on: z.union([z.iso.date("Enter a valid date"), z.literal("")]),
    notes: z.string().trim().max(200, "Keep it under 200 characters"),
  })
  .refine((v) => v.status === "submitted" || v.received_on === "", {
    path: ["received_on"],
    message: "Only submitted documents have a received date",
  });

export type DocumentFormValues = z.infer<typeof documentFormSchema>;

/** Reason a file cannot be attached, or null when it is fine. */
export function fileProblem(file: File): string | null {
  if (!allowedFileTypes.includes(file.type)) return "Attach a PDF, JPG, PNG or WebP file.";
  if (file.size > maxFileBytes) return "The file is larger than 10 MB.";
  return null;
}

/** "SF10 (Permanent Record) · Grade 6 · Original" */
export const documentLabel = (d: { type: string; for_grade: number | null; copy: string | null }) =>
  [
    documentTypes[d.type as DocumentType] ?? d.type,
    d.for_grade === null ? null : gradeLabel(d.for_grade),
    d.copy ? documentCopies[d.copy as keyof typeof documentCopies] : null,
  ]
    .filter(Boolean)
    .join(" · ");

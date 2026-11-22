import { z } from "zod";
import { isStrand } from "@/features/enrollments/schema";

/** SF9 "Report on Learner's Observed Values": statement numbers match core_value_ratings.statement. */
export const coreValues = [
  {
    value: "Maka-Diyos",
    statements: [
      {
        n: 1,
        text: "Expresses one's spiritual beliefs while respecting the spiritual beliefs of others.",
      },
      { n: 2, text: "Shows adherence to ethical principles by upholding truth." },
    ],
  },
  {
    value: "Makatao",
    statements: [
      { n: 3, text: "Is sensitive to individual, social, and cultural differences." },
      { n: 4, text: "Demonstrates contributions toward solidarity." },
    ],
  },
  {
    value: "Makakalikasan",
    statements: [
      {
        n: 5,
        text: "Cares for the environment and utilizes resources wisely, judiciously, and economically.",
      },
    ],
  },
  {
    value: "Makabansa",
    statements: [
      {
        n: 6,
        text: "Demonstrates pride in being a Filipino; exercises the rights and responsibilities of a Filipino citizen.",
      },
      {
        n: 7,
        text: "Demonstrates appropriate behavior in carrying out activities in the school, community, and country.",
      },
    ],
  },
] as const;

/** Keep in sync with the core_value_ratings.rating check. */
export const ratings = {
  AO: "Always observed",
  SO: "Sometimes observed",
  RO: "Rarely observed",
  NO: "Not observed",
} as const;
export type Rating = keyof typeof ratings;
export const isRating = (v: string): v is Rating => Object.hasOwn(ratings, v);

/** A typed cell in the grade sheet: empty clears the grade, otherwise a whole number 60-100. */
export function parseGradeCell(input: string): { ok: true; grade: number | null } | { ok: false } {
  const v = input.trim();
  if (v === "") return { ok: true, grade: null };
  if (!/^\d{2,3}$/.test(v)) return { ok: false };
  const grade = Number(v);
  return grade >= 60 && grade <= 100 ? { ok: true, grade } : { ok: false };
}

/** Months of a school year, June to May, as the first day of each month ("2026-06-01"). */
export function schoolYearMonths(schoolYearName: string) {
  const start = Number(schoolYearName.slice(0, 4));
  return Array.from({ length: 12 }, (_, i) => {
    const month = ((5 + i) % 12) + 1;
    const year = start + (5 + i >= 12 ? 1 : 0);
    return `${year}-${String(month).padStart(2, "0")}-01`;
  });
}

const monthFormat = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });
export const monthLabel = (month: string) => monthFormat.format(new Date(`${month}T00:00:00Z`));

export const subjectFormSchema = z.object({
  name: z.string().trim().min(1, "Enter the subject name").max(120),
  parent_id: z.union([z.uuid(), z.literal("")]),
  // `: boolean` stops TypeScript inferring a type predicate, which would narrow the output type.
  strand: z.string().refine((v): boolean => v === "" || isStrand(v), "Pick a strand"),
  semester: z.enum(["1", "2", ""]),
  sort_order: z.string().regex(/^\d{1,3}$/, "Enter a number from 0 to 999"),
});

export type SubjectFormValues = z.infer<typeof subjectFormSchema>;

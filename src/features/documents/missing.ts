import { documentLabel } from "./schema";

type Row = {
  type: string;
  for_grade: number | null;
  copy: string | null;
  notes: string | null;
  student: {
    id: string;
    last_name: string;
    first_name: string;
    middle_name: string | null;
    enrollments: { grade: number; student_type: string; section: { name: string } | null }[];
  } | null;
};

export type MissingByLearner = {
  student: NonNullable<Row["student"]>;
  grade: number;
  section: string | null;
  studentType: string;
  documents: string[];
};

/** One line per learner, ordered by grade, then surname, as on the workbook sheet. */
export function groupMissingByLearner(rows: readonly Row[]): MissingByLearner[] {
  const byStudent = new Map<string, MissingByLearner>();
  for (const row of rows) {
    const enrollment = row.student?.enrollments[0];
    if (!row.student || !enrollment) continue;
    const entry = byStudent.get(row.student.id) ?? {
      student: row.student,
      grade: enrollment.grade,
      section: enrollment.section?.name ?? null,
      studentType: enrollment.student_type,
      documents: [],
    };
    entry.documents.push(documentLabel(row) + (row.notes ? ` (${row.notes})` : ""));
    byStudent.set(row.student.id, entry);
  }
  return [...byStudent.values()].sort(
    (a, b) =>
      a.grade - b.grade ||
      a.student.last_name.localeCompare(b.student.last_name) ||
      a.student.first_name.localeCompare(b.student.first_name),
  );
}

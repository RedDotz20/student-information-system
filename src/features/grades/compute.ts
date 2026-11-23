/**
 * SF9 grade computation (DepEd Order No. 8, s. 2015): the registrar enters transmuted
 * quarterly grades; final grades and general averages are whole numbers, .5 rounds up.
 */

export type GradeSubject = {
  id: string;
  name: string;
  parent_id: string | null;
  semester: number | null;
  sort_order: number;
};

export type GradeEntry = { subject_id: string; quarter: number; grade: number };

export type Quarterly = [number | null, number | null, number | null, number | null];

export type LearningArea = {
  subject: GradeSubject;
  quarterly: Quarterly;
  final: number | null;
  remarks: "Passed" | "Failed" | null;
  components: LearningArea[];
};

export const PASSING_GRADE = 75;

/** Average of whole numbers rounded half up, without floating-point surprises. */
export function roundedAverage(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sum = values.reduce((a, b) => a + b, 0);
  return Math.floor((2 * sum + values.length) / (2 * values.length));
}

/** Quarters a subject is graded in: all four, or the two of its senior high semester. */
export const quartersOf = (semester: number | null) =>
  semester === null ? [1, 2, 3, 4] : [semester * 2 - 1, semester * 2];

const bySortOrder = (a: GradeSubject, b: GradeSubject) =>
  a.sort_order - b.sort_order || a.name.localeCompare(b.name);

function finish(subject: GradeSubject, quarterly: Quarterly, components: LearningArea[]) {
  const values = quartersOf(subject.semester).map((q) => quarterly[q - 1]);
  const final = values.every((v) => v !== null) ? roundedAverage(values as number[]) : null;
  const remarks = final === null ? null : final >= PASSING_GRADE ? "Passed" : "Failed";
  return { subject, quarterly, final, remarks, components } satisfies LearningArea;
}

/** One learner's learning areas, in subject order, with components (MAPEH) nested. */
export function learningAreas(
  subjects: readonly GradeSubject[],
  grades: readonly GradeEntry[],
): LearningArea[] {
  const gradeOf = (subjectId: string, quarter: number) =>
    grades.find((g) => g.subject_id === subjectId && g.quarter === quarter)?.grade ?? null;
  const entered = (s: GradeSubject): Quarterly =>
    [1, 2, 3, 4].map((q) =>
      quartersOf(s.semester).includes(q) ? gradeOf(s.id, q) : null,
    ) as Quarterly;

  return subjects
    .filter((s) => s.parent_id === null)
    .toSorted(bySortOrder)
    .map((parent) => {
      const components = subjects
        .filter((s) => s.parent_id === parent.id)
        .toSorted(bySortOrder)
        .map((c) => finish(c, entered(c), []));
      if (components.length === 0) return finish(parent, entered(parent), []);
      // MAPEH's quarterly grade is the rounded average of its components' quarterly grades,
      // once all are in; its final grade averages those rounded quarterly grades.
      const quarterly = [0, 1, 2, 3].map((i) => {
        const values = components.map((c) => c.quarterly[i]);
        return values.every((v) => v !== null) ? roundedAverage(values as number[]) : null;
      }) as Quarterly;
      return finish(parent, quarterly, components);
    });
}

/** Average of the final grades (each learning area once), or null until all are in. */
export function generalAverage(areas: readonly LearningArea[], semester?: number) {
  const counted =
    semester === undefined ? areas : areas.filter((a) => a.subject.semester === semester);
  const finals = counted.map((a) => a.final);
  if (finals.length === 0 || finals.some((f) => f === null)) return null;
  return roundedAverage(finals as number[]);
}

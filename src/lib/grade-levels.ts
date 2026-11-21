/** Grades grouped by level. -1 = Nursery, 0 = Kinder. Matches the DB check `grade between -1 and 12`. */
export const gradesByLevel = {
  Preschool: [-1, 0],
  Elementary: [1, 2, 3, 4, 5, 6],
  "Junior High School": [7, 8, 9, 10],
  "Senior High School": [11, 12],
} as const;

export type Level = keyof typeof gradesByLevel;

export const allGrades: readonly number[] = Object.values(gradesByLevel).flat();

export function levelOf(grade: number): Level | undefined {
  return (Object.keys(gradesByLevel) as Level[]).find((level) =>
    (gradesByLevel[level] as readonly number[]).includes(grade),
  );
}

export function gradeLabel(grade: number) {
  if (grade === -1) return "Nursery";
  if (grade === 0) return "Kinder";
  return `Grade ${grade}`;
}

export const isSeniorHigh = (grade: number) => grade >= 11;

/** SHS strands. Keep in sync with the enrollments.strand check. */
export const strands = {
  stem: "STEM",
  abm: "ABM",
  humss: "HUMSS",
  gas: "GAS",
  tvl: "TVL",
} as const;

export type Strand = keyof typeof strands;

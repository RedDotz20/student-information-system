import { activeStatuses } from "@/features/sections/class-list";

type Counts = { male: number; female: number; total: number };

type SummaryEnrollment = {
  grade: number;
  status: string;
  student_type: string;
  strand: string | null;
  section_id: string | null;
  sned_section_id: string | null;
  student: { sex: string | null } | null;
};

type SummarySection = {
  id: string;
  name: string;
  grade: number | null;
  program: string;
  room: string | null;
  adviser_name: string | null;
  schedule: string | null;
};

export type GradeSummary = {
  grade: number;
  sections: (SummarySection & Counts)[];
  unassigned: Counts;
  /** Learners of this grade who are also in a SNED section (already counted in `total`). */
  sned: Counts;
  total: Counts;
};

const zero = (): Counts => ({ male: 0, female: 0, total: 0 });

function add(counts: Counts, sex: string | null | undefined) {
  counts.total += 1;
  if (sex === "male") counts.male += 1;
  if (sex === "female") counts.female += 1;
}

/**
 * The registrar's "summary of enrollment": per grade and section, male/female/total of
 * active enrollments. Each learner is counted once, in their homeroom; SNED is shown as a
 * subset so it never inflates the total (the workbook's TOTAL double-counted it).
 */
export function summarizeEnrollment(
  enrollments: readonly SummaryEnrollment[],
  sections: readonly SummarySection[],
) {
  const active = enrollments.filter((e) => activeStatuses.includes(e.status));
  const regular = sections.filter((s) => s.program === "regular" && s.grade !== null);
  const grades = [
    ...new Set([...active.map((e) => e.grade), ...regular.map((s) => s.grade as number)]),
  ].sort((a, b) => a - b);

  const byGrade: GradeSummary[] = grades.map((grade) => {
    const rows = regular.filter((s) => s.grade === grade).map((s) => ({ ...s, ...zero() }));
    const unassigned = zero();
    const sned = zero();
    const total = zero();
    for (const e of active.filter((x) => x.grade === grade)) {
      const sex = e.student?.sex;
      add(total, sex);
      const row = rows.find((r) => r.id === e.section_id);
      add(row ?? unassigned, sex);
      if (e.sned_section_id) add(sned, sex);
    }
    return { grade, sections: rows, unassigned, sned, total };
  });

  const totals = zero();
  const strands = new Map<string, Counts>();
  for (const e of active) {
    add(totals, e.student?.sex);
    if (e.strand) {
      const counts = strands.get(e.strand) ?? zero();
      add(counts, e.student?.sex);
      strands.set(e.strand, counts);
    }
  }

  const countWhere = (predicate: (e: SummaryEnrollment) => boolean) =>
    active.filter(predicate).length;

  return {
    byGrade,
    totals,
    strands: [...strands.entries()].map(([strand, counts]) => ({ strand, ...counts })),
    newStudents: countWhere((e) => e.student_type === "new"),
    transferees: countWhere((e) => e.student_type === "transferee"),
    forConfirmation: countWhere((e) => e.status === "for_confirmation"),
    sned: countWhere((e) => e.sned_section_id !== null),
    missingSex: countWhere((e) => e.student?.sex !== "male" && e.student?.sex !== "female"),
  };
}

export type SummaryRow = {
  level: string | null;
  section: string | null;
  room: string | null;
  adviser: string | null;
  time: string | null;
  male: number;
  female: number;
  total: number;
};

/** The summary flattened into spreadsheet rows, in the same order as the printed table. */
export function summaryRows(
  summary: ReturnType<typeof summarizeEnrollment>,
  gradeName: (grade: number) => string,
  strandName: (strand: string) => string,
): SummaryRow[] {
  const blank = { room: null, adviser: null, time: null };
  return [
    ...summary.byGrade.flatMap((g) => [
      ...g.sections.map((s) => ({
        level: gradeName(g.grade),
        section: s.name,
        room: s.room,
        adviser: s.adviser_name,
        time: s.schedule,
        male: s.male,
        female: s.female,
        total: s.total,
      })),
      ...(g.unassigned.total > 0 || g.sections.length === 0
        ? [{ level: gradeName(g.grade), section: "No section assigned", ...blank, ...g.unassigned }]
        : []),
      ...(g.sned.total > 0
        ? [{ level: gradeName(g.grade), section: "of whom in SNED", ...blank, ...g.sned }]
        : []),
    ]),
    ...summary.strands.map((s) => ({
      level: null,
      section: `SHS strand: ${strandName(s.strand)}`,
      ...blank,
      male: s.male,
      female: s.female,
      total: s.total,
    })),
    { level: "Total", section: null, ...blank, ...summary.totals },
  ];
}
